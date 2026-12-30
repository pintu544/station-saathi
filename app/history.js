import { useEffect, useRef, useState } from 'react'
import { localHistory, summary, validRecord, validSummary } from '../lib/history.js'
import { stageLabel } from '../lib/stage-label.js'
import { isHazard } from '../lib/hazards.js'

const storageKey = 'station-saathi.history.v1'
const fallback = { mode: 'fallback', reason: 'unavailable' }

async function historyRequest(row) {
  try {
    const response = await fetch('/api/incidents', {
      signal: AbortSignal.timeout(15000), cache: 'no-store',
      ...(row && { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row), keepalive: true }),
    })
    if (response.ok) return await response.json()
  } catch { /* A local copy remains available during an outage. */ }
  return fallback
}

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function readLocal(memory) {
  if (memory.current) return memory.current
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return entries.filter(item => validSummary(item?.row)).slice(0, 100)
  } catch {
    return []
  }
}

function writeLocal(memory, entries) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(entries))
    memory.current = null
  } catch {
    memory.current = entries
  }
}

async function sync(memory, row) {
  const result = await historyRequest(row)
  if (result?.mode !== 'neon' || !result.saved) return false
  const entries = readLocal(memory)
  const entry = entries.find(item => item.row.id === row.id && item.row.revision === row.revision)
  if (entry) {
    entry.synced = true
    writeLocal(memory, entries)
  }
  return true
}

// First event identity survives interruption and retry, but changes on replacement.
export function useHistory(board, resetKey, visible) {
  const previous = useRef({ board, resetKey })
  const ids = useRef(new WeakMap())
  const [retrying, setRetrying] = useState(false)
  const memory = useRef(null)
  const [history, setHistory] = useState(null)
  const [version, refresh] = useState(0)

  useEffect(() => {
    const before = previous.current
    previous.current = { board, resetKey }
    if (before.board === board || before.resetKey !== resetKey) return
    board.forEach((station, index) => station.slots.forEach(({ incident }, i) => {
      const old = before.board[index].slots[i].incident
      if (!incident || incident.history === old?.history) return
      const first = incident.history[0]
      if (!ids.current.has(first)) ids.current.set(first, newId())
      const row = summary(incident, ids.current.get(first))
      const entries = readLocal(memory).filter(item => item.row.id !== row.id)
      writeLocal(memory, [{ row, synced: false }, ...entries.slice(0, 99)])
      sync(memory, row).then(() => refresh(n => n + 1))
    }))
  }, [board, resetKey])

  useEffect(() => {
    if (!visible) {
      setHistory(null)
      return
    }
    let stale = false
    async function load() {
      const result = await historyRequest()
      if (stale) return
      const entries = readLocal(memory)
      const remote = result?.mode === 'neon' && Array.isArray(result.incidents) &&
        result.incidents.every(validRecord) ? result : null
      const pending = entries.filter(entry => !entry.synced).length
      setHistory({ remote, pending, local: {
        ...localHistory(entries.map(item => item.row)), mode: memory.current ? 'Memory' : 'Browser',
        reason: result?.reason === 'missing-url' ? 'Neon not configured' : 'Neon unavailable',
      } })
    }
    load()
    return () => { stale = true }
  }, [visible, version, board])
  async function retry() {
    setRetrying(true)
    for (const entry of readLocal(memory)) {
      if (!entry.synced && !await sync(memory, entry.row)) break
    }
    setRetrying(false)
    refresh(n => n + 1)
  }
  return history && { ...history, retry, retrying }
}

function duration(ms) {
  if (ms === null) return '—'
  const seconds = Math.round(ms / 1000)
  return Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'
}

export default function History({ history: archive, clock }) {
  const [showLocal, setShowLocal] = useState(false)
  const remote = archive?.remote
  const history = remote && !showLocal ? remote : archive?.local
  const source = !remote ? history?.mode + ' fallback · ' + history?.reason
    : showLocal ? history.mode + ' history' : 'Neon · Up to 50 recent incidents'
  return <section className="archive">
    <div className="pair">
      <h2>Incident history</h2>
      {history && <strong>MTTR {duration(history.mttrMs)}</strong>}
    </div>
    <small role="status">{history ? source : 'Loading history…'}</small>
    {remote && <div className="archive-actions">
      <button onClick={() => setShowLocal(value => !value)}>
        {showLocal ? 'View Neon history' : 'View local history'}
      </button>
      {archive.pending > 0 && <button onClick={archive.retry} disabled={archive.retrying}>
        {archive.retrying ? 'Syncing…' : 'Sync ' + archive.pending + ' unsaved to Neon'}
      </button>}
    </div>}
    {history && <>
      <p>Mean time to repair across {history.closed} closed {history.closed === 1 ? 'incident' : 'incidents'} in simulator time.</p>
      {history.incidents.length ? <table>
        <caption className="sr-only">Saved simulated incidents, most recent first</caption>
        <thead><tr><th scope="col">Station</th><th scope="col">Fault</th><th scope="col">Reported <span>IST</span></th><th scope="col">Repair</th></tr></thead>
        <tbody>{history.incidents.map((row, index) =>
          <tr key={index}>
            <th scope="row">{row.stationId}<small>Slot {String(row.slot).padStart(2, '0')}</small></th>
            <td>{row.symptoms}<small>{stageLabel({ state: row.state, hazard: isHazard(row.symptoms) })}</small></td>
            <td>{clock(row.openedAt)}</td>
            <td>{row.state === 'Closed' ? duration(row.updatedAt - row.openedAt) : '—'}</td>
          </tr>)}</tbody>
      </table> : <p>Report a fault or update an incident to save it here.</p>}
    </>}
  </section>
}
