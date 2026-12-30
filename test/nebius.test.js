import test from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '../app/api/nebius/route.js'

const voltage = { code: 'E-201', voltage: 39.2, current: 12.1, temperature: 33 }
const current = { code: 'E-202', voltage: 52.5, current: 0, temperature: 35 }
const request = (sample = voltage, headers) => new Request('https://board.test/api/nebius', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(sample),
})
const completion = ranking => Response.json({ choices: [{ finish_reason: 'stop',
  message: { content: JSON.stringify({ ranking, steps: ['untrusted'] }) } }] })

function configure(t) {
  const previous = process.env.NEBIUS_API_KEY
  t.after(() => {
    if (previous === undefined) delete process.env.NEBIUS_API_KEY
    else process.env.NEBIUS_API_KEY = previous
  })
  process.env.NEBIUS_API_KEY = 'test-only'
}

test('uncached status and absent or blank credentials never send a request', async t => {
  configure(t)
  const provider = t.mock.method(globalThis, 'fetch', () => {})
  assert.deepEqual(await GET().json(), { configured: true })
  for (const blank of [undefined, '', '   ']) {
    if (blank === undefined) delete process.env.NEBIUS_API_KEY
    else process.env.NEBIUS_API_KEY = blank
    assert.deepEqual(await GET().json(), { configured: false })
    const response = await POST(request())
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { mode: 'fallback', reason: 'missing-key' })
  }
  assert.equal(provider.mock.callCount(), 0)
})

test('validate browser request and routine telemetry before spending provider quota', async t => {
  configure(t)
  const provider = t.mock.method(globalThis, 'fetch', () => {})
  for (const sample of [null, [], {}, { ...voltage, code: 'E-101' }, { ...voltage, current: 0 },
    { ...voltage, temperature: 61 }, { ...current, transcript: 'private' }]) {
    assert.equal((await POST(request(sample))).status, 400)
  }
  assert.equal((await POST(request('a'.repeat(1025)))).status, 413)
  assert.equal((await POST(request(current, { Origin: 'https://other.test' }))).status, 403)
  assert.equal((await POST(request(current, { 'Content-Type': 'text/plain' }))).status, 415)
  assert.equal(provider.mock.callCount(), 0)
})

test('OpenAI-compatible chat ranks approved hypotheses and strips all free text', async t => {
  configure(t)
  for (const [sample, ranking] of [[voltage, ['sensor', 'dip', 'supply']], [current, ['connection', 'sensor', 'stalled']]]) {
    const provider = t.mock.method(globalThis, 'fetch', () => completion(ranking))
    const response = await POST(request(sample))
    assert.deepEqual(await response.json(), { mode: 'nebius', ranking })
    const [url, init] = provider.mock.calls[0].arguments
    assert.equal(url, 'https://api.studio.nebius.com/v1/chat/completions')
    assert.equal(init.redirect, 'error')
    assert.ok(init.headers.Authorization === 'Bearer ' + process.env.NEBIUS_API_KEY)
    const body = JSON.parse(init.body)
    assert.equal(body.response_format.type, 'json_object')
    assert.deepEqual(JSON.parse(body.messages[1].content).evidence, sample)
    provider.mock.restore()
  }
})

test('malformed, oversized, duplicate, unrelated, failed and timed out responses fall back safely', async t => {
  configure(t)
  for (const upstream of [
    ...[null, false, 0, 'length', 'stop'].map(finish_reason => () => {
      const text = JSON.stringify({ ranking: ['sensor', 'dip', 'supply'] })
      return Response.json({ choices: [{ finish_reason, message: { content: finish_reason === 'stop' ? [text] : text } }] })
    }),
    () => completion(['dip', 'dip', 'sensor']), () => completion(['dip', 'supply', 'action']),
    () => completion(['stalled', 'sensor', 'connection']), () => completion(null),
    () => new Response('a'.repeat(32769)), () => Response.json({ choices: [] }),
    () => new Response('private', { status: 429 }), () => { throw new DOMException('private', 'TimeoutError') },
  ]) {
    const provider = t.mock.method(globalThis, 'fetch', upstream)
    const result = await (await POST(request())).json()
    assert.equal(result.mode, 'fallback')
    assert.match(result.reason, /^(unavailable|invalid-response)$/)
    assert.deepEqual(Object.keys(result), ['mode', 'reason'])
    provider.mock.restore()
  }
})
