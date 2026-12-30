import { bounded, failure, json, readJson } from '../http.js'
import { validRecord, validSummary } from '../../../lib/history.js'

const schema = `CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY,
  station_id text NOT NULL,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 8),
  symptoms text NOT NULL,
  state text NOT NULL,
  opened_at bigint NOT NULL,
  updated_at bigint NOT NULL CHECK (updated_at >= opened_at),
  revision integer NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp()
)`

// Simulator time can stand still across multiple actions. Order writes by history length.
const save = `INSERT INTO incidents
  (id, station_id, slot, symptoms, state, opened_at, updated_at, revision)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
  ON CONFLICT (id) DO UPDATE SET
    symptoms = excluded.symptoms, state = excluded.state, updated_at = excluded.updated_at,
    revision = excluded.revision, saved_at = clock_timestamp()
  WHERE incidents.state <> 'Closed' AND incidents.revision < excluded.revision
    AND incidents.updated_at <= excluded.updated_at AND incidents.opened_at = excluded.opened_at
    AND incidents.station_id = excluded.station_id AND incidents.slot = excluded.slot
  RETURNING revision`

const list = `SELECT station_id, slot, symptoms, state, opened_at, updated_at
  FROM incidents ORDER BY saved_at DESC, id LIMIT 50`
const metrics = `SELECT count(*), round(avg(updated_at - opened_at))
  FROM incidents WHERE state = 'Closed'`

async function query(request, incident) {
  const connection = process.env.NEON_DB_URL?.trim()
  if (!connection) return json({ mode: 'fallback', reason: 'missing-url' })
  try {
    const url = new URL(connection)
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
        !url.username || !url.password || url.pathname.length < 2) throw new Error()
    const queries = [{ query: schema, params: [] }]
    if (incident) {
      const { id, stationId, slot, symptoms, state, openedAt, updatedAt, revision } = incident
      queries.push({ query: save, params: [id, stationId, slot, symptoms, state, openedAt, updatedAt, revision].map(String) })
      // A retry can arrive after a committed write whose HTTP acknowledgement was lost.
      queries.push({ query: 'SELECT revision FROM incidents WHERE id = $1', params: [id] })
    } else {
      queries.push({ query: list, params: [] }, { query: metrics, params: [] })
    }
    const response = await fetch('https://' + url.hostname + '/sql', {
      method: 'POST', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': connection,
        'Neon-Array-Mode': 'true', 'Neon-Raw-Text-Output': 'true' },
      body: JSON.stringify({ queries }),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error()
    }
    const { results } = JSON.parse(await bounded(response, 65536))
    const rows = results[1].rows
    if (incident) {
      if (!Array.isArray(rows)) throw new Error()
      const revision = rows[0]?.[0] ?? results[2]?.rows[0]?.[0]
      return json({ mode: 'neon', saved: revision === String(incident.revision) })
    }
    const incidents = rows.map(([stationId, slot, symptoms, state, openedAt, updatedAt]) =>
      ({ stationId, slot: Number(slot), symptoms, state, openedAt: Number(openedAt), updatedAt: Number(updatedAt) }))
    if (incidents.length > 50 || !incidents.every(validRecord)) throw new Error()
    const [count, mean] = results[2].rows[0]
    const closed = Number(count)
    const mttrMs = mean === null ? null : Number(mean)
    if (!Number.isSafeInteger(closed) || closed < 0 ||
        (closed === 0 ? mttrMs !== null : !Number.isSafeInteger(mttrMs) || mttrMs < 120000)) throw new Error()
    return json({ mode: 'neon', incidents, closed, mttrMs })
  } catch {
    return json({ mode: 'fallback', reason: 'unavailable' })
  }
}

export function GET(request) {
  return query(request)
}

export async function POST(request) {
  const row = await readJson(request)
  if (row instanceof Response) return row
  if (!validSummary(row)) return failure('invalid-incident', 400)
  return query(request, row)
}
