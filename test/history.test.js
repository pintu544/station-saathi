import test from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '../app/api/incidents/route.js'
import { localHistory, summary, validSummary } from '../lib/history.js'
import { createBoard, start } from '../lib/simulator.js'

const row = summary(createBoard()[0].slots[1].incident, crypto.randomUUID())
const closed = { ...row, revision: 12, state: 'Closed', updatedAt: start + 120000 }
const request = (data, headers) => new Request('https://board.test/api/incidents', data && {
  method: 'POST', body: JSON.stringify(data), headers: { 'content-type': 'application/json', ...headers },
})
test.beforeEach(t => {
  const previous = process.env.NEON_DB_URL
  process.env.NEON_DB_URL = 'postgresql://demo:placeholder@ep-test.neon.tech/db?sslmode=require'
  t.after(() => {
    if (previous === undefined) delete process.env.NEON_DB_URL
    else process.env.NEON_DB_URL = previous
  })
})

test('summary excludes report text, photos and event payloads', () => {
  const incident = createBoard()[0].slots[1].incident
  incident.history[0].transcript = 'private'
  incident.job = { before: 'private' }
  assert.deepEqual(summary(incident, row.id), row)
  assert.ok(validSummary(row))
  assert.ok(validSummary(summary(createBoard()[1].slots[2].incident, crypto.randomUUID())))
})

test('mean repair time counts verified closures only, including the full span of retries', () => {
  const empty = localHistory([row])
  assert.equal(empty.closed, 0)
  assert.equal(empty.mttrMs, null)
  const stats = localHistory([closed, { ...closed, updatedAt: start + 180000 },
    { ...row, state: 'Reopened' }, { ...row, state: 'Verifying' }])
  assert.equal(stats.closed, 2)
  assert.equal(stats.mttrMs, 630000)
})

test('absent, blank or invalid server configuration never sends SQL', async t => {
  const provider = t.mock.method(globalThis, 'fetch', () => {})
  for (const value of [undefined, '  ', 'invalid', 'postgres://demo:placeholder@ep.neon.tech.example.com/db']) {
    if (value === undefined) delete process.env.NEON_DB_URL
    else process.env.NEON_DB_URL = value
    for (const response of [await GET(request()), await POST(request(row))]) {
      assert.deepEqual(await response.json(), { mode: 'fallback', reason: value?.trim() ? 'unavailable' : 'missing-url' })
      assert.equal(response.headers.get('cache-control'), 'no-store')
    }
  }
  assert.equal(provider.mock.callCount(), 0)
})

test('reject foreign, oversized, malformed or unrecognized records before contacting Neon', async t => {
  const provider = t.mock.method(globalThis, 'fetch', () => {})
  for (const patch of [{ state: 'Bogus' }, { stationId: 'DL-010' }, { symptoms: 'Smoke', state: 'Closed' },
    { symptoms: 'private' }, { transcript: 'private' }, { id: 'x' }, { slot: 9 }, { slot: 1.5 },
    { updatedAt: 8639999999999999 }, { ...closed, revision: 2 },
    { ...closed, openedAt: start, updatedAt: start + 119999 }, { revision: 0 }, { updatedAt: row.openedAt - 1 }, { openedAt: null }]) {
    assert.equal((await POST(request({ ...row, ...patch }))).status, 400)
  }
  assert.equal((await POST(request(row, { origin: 'https://remote.test' }))).status, 403)
  assert.equal((await POST(request('x'.repeat(1500)))).status, 413)
  assert.equal(provider.mock.callCount(), 0)
})

test('Neon batch creates incidents and binds values, stale writes cannot claim success', async t => {
  for (const saved of [true, false]) {
    const provider = t.mock.method(globalThis, 'fetch', () => Response.json({
      results: [{ rows: [] }, { rows: saved ? [[String(row.revision)]] : [] }],
    }))
    assert.deepEqual(await (await POST(request(row))).json(), { mode: 'neon', saved })
    const [url, init] = provider.mock.calls[0].arguments
    assert.equal(url, 'https://ep-test.neon.tech/sql')
    assert.ok(init.headers['Neon-Connection-String'] === process.env.NEON_DB_URL)
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    const [schema, write] = JSON.parse(init.body).queries
    assert.match(schema.query, /CREATE TABLE IF NOT EXISTS incidents/)
    assert.match(write.query, /ON CONFLICT/)
    assert.ok(!write.query.includes(row.id))
    assert.deepEqual(write.params, Object.values(row).map(String))
    provider.mock.restore()
  }
})

test('Neon returns recent history and the aggregate across all closed incidents', async t => {
  const values = Object.values(closed).slice(1, -1).map(String)
  const provider = t.mock.method(globalThis, 'fetch', () => Response.json({
    results: [{ rows: [] }, { rows: [values] }, { rows: [['73', '480000']] }],
  }))
  const result = await (await GET(request())).json()
  const { id, revision, ...display } = closed
  assert.deepEqual(result, { mode: 'neon', incidents: [display], closed: 73, mttrMs: 480000 })
  const [, list, metric] = JSON.parse(provider.mock.calls[0].arguments[1].body).queries
  assert.match(list.query, /LIMIT 50/)
  assert.match(metric.query, /WHERE state = 'Closed'/)
})

test('database errors, timeouts and malformed replies are sanitized', async t => {
  for (const fail of [
    () => new Response('private', { status: 403 }), () => { throw new Error('private') },
    () => Response.json({}), () => new Response('x'.repeat(65537)),
  ]) {
    const provider = t.mock.method(globalThis, 'fetch', fail)
    for (const response of [await GET(request()), await POST(request(row))]) {
      assert.deepEqual(await response.json(), { mode: 'fallback', reason: 'unavailable' })
    }
    provider.mock.restore()
  }
})

test('malformed persisted fields cannot break the history renderer', async t => {
  for (const values of [
    [row.stationId, '2', null, 'Safety', start, start],
    [row.stationId, '2', row.symptoms, 'Diagnosing', 8639999999999999, 8639999999999999],
  ]) {
    const provider = t.mock.method(globalThis, 'fetch', () => Response.json({
      results: [{ rows: [] }, { rows: [values] }, { rows: [['0', null]] }],
    }))
    assert.deepEqual(await (await GET(request())).json(), { mode: 'fallback', reason: 'unavailable' })
    provider.mock.restore()
  }
})
