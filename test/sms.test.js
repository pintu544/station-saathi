import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/sms/route.js'

const to = '+12025550101'
const from = '+12025550102'
const sid = 'SM' + 'c'.repeat(32)
const service = 'MG' + 'b'.repeat(32)
const alert = { to, stationId: 'DL-002', slot: 3, fault: 'heat', consent: true }
const origin = 'https://board.test'
const request = (body, headers) => new Request(origin + '/api/sms', {
  method: 'POST', headers: { origin, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
})

// Every route invocation runs with fake credentials and an intercepted transport.
function setup(t, reply) {
  const original = process.env
  process.env = { ...original, TWILIO_ACCOUNT_SID: 'AC' + 'a'.repeat(32),
    TWILIO_AUTH_TOKEN: t.name, TWILIO_FROM_NUMBER: from, TWILIO_MESSAGING_SERVICE_SID: '' }
  t.after(() => { process.env = original })
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  t.mock.timers.tick(testMinute++ * 600000)
  return t.mock.method(globalThis, 'fetch', async (...args) => {
    if (!reply) throw new Error('unexpected call')
    return reply(...args)
  })
}
let testMinute = 1

test('only the typed recipient is sent one fixed simulated alert and refresh only fetches status', async t => {
  const fetch = setup(t, (_, options) => Response.json({
    to, sid, status: options.method === 'POST' ? 'queued' : 'delivered', body: 'private',
  }))
  const response = await POST(request(alert))
  const result = await response.json()
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(Object.keys(result).sort(), ['receipt', 'status'])
  assert.equal(result.status, 'queued')
  const [url, options] = fetch.mock.calls[0].arguments
  assert.ok(url.endsWith('/Messages.json'))
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.ok(options.headers.Authorization.startsWith('Basic '))
  assert.deepEqual([...options.body.keys()].sort(), ['Body', 'From', 'To'])
  assert.deepEqual(options.body.getAll('To'), [to])
  assert.equal(options.body.get('From'), from)
  assert.match(options.body.get('Body'), /DEMO.*DL-002.*slot 3.*Overheating/)
  for (const receipt of ['invalid', result.receipt + '.x', result.receipt.replace('SMc', 'SMd')]) {
    assert.equal((await POST(request({ receipt }))).status, 400)
  }
  const checked = await POST(request({ receipt: result.receipt }))
  assert.deepEqual(await checked.json(), { ...result, status: 'delivered' })
  assert.equal(fetch.mock.callCount(), 2)
  assert.ok(fetch.mock.calls[1].arguments[0].endsWith('/Messages/' + sid + '.json'))
  assert.equal(fetch.mock.calls[1].arguments[1].body, undefined)
  assert.equal((await POST(request(alert))).status, 429)
  assert.equal(fetch.mock.callCount(), 2)
})

test('no recipient fallback, cross-origin requests, multi-recipient, injected body or malformed alerts', async t => {
  const fetch = setup(t)
  for (const extra of [{ consent: false }, { consent: undefined }, { to: undefined }, { to: '' }, { to: [to] }, { to: to + ',' + from }, { to: '123' },
    { to: '+0123456789' }, { to: to + ' ' }, { to: 'whatsapp:' + to }, { slot: 9 }, { stationId: 'unlisted' },
    { fault: 'constructor' }, { fault: ['heat'] }, { Body: 'text' }, { receipt: sid }, { From: from }]) {
    assert.equal((await POST(request({ ...alert, ...extra }))).status, 400)
  }
  for (const headers of [{ origin: '' }, { origin: 'https://other.test' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await POST(request(alert, headers))).status, 403)
  }
  assert.equal((await POST(request({ ...alert, to: 'x'.repeat(1024) }))).status, 413)
  process.env.TWILIO_AUTH_TOKEN = ' '
  assert.equal((await POST(request(alert))).status, 503)
  assert.equal(fetch.mock.callCount(), 0)
})

test('sole SMS-capable sender can be discovered and never used as the destination', async t => {
  const fetch = setup(t, url => url.includes('IncomingPhoneNumbers') ? Response.json({
    next_page_uri: null, incoming_phone_numbers: [
      { phone_number: from, capabilities: { sms: true } }, { phone_number: '+12025550104', capabilities: { sms: false } },
    ],
  }) : Response.json({ to, sid, status: 'sent' }))
  delete process.env.TWILIO_FROM_NUMBER
  assert.equal((await (await POST(request(alert))).json()).status, 'sent')
  const body = fetch.mock.calls[1].arguments[1].body
  assert.equal(body.get('To'), to)
  assert.equal(body.get('From'), from)
})

test('ambiguous or paginated sender discovery blocks sending', async t => {
  const number = { phone_number: from, capabilities: { sms: true } }
  const fetch = setup(t, () => Response.json({ incoming_phone_numbers: [number, number], next_page_uri: null }))
  delete process.env.TWILIO_FROM_NUMBER
  assert.equal((await POST(request(alert))).status, 503)
  fetch.mock.mockImplementation(async () => Response.json({ incoming_phone_numbers: [number], next_page_uri: 'next' }))
  t.mock.timers.tick(61000)
  assert.equal((await POST(request(alert))).status, 503)
  assert.ok(fetch.mock.calls.every(call => !call.arguments[1].body))
})

test('service sender, failed statuses and per-process send ceiling', async t => {
  const fetch = setup(t, (_, options) => Response.json({ to: options.body.get('To'), sid, status: 'undelivered' }))
  process.env.TWILIO_MESSAGING_SERVICE_SID = service
  for (let i = 0; i < 5; i++) {
    const result = await POST(request({ ...alert, to: '+1202555011' + i }))
    assert.equal((await result.json()).status, 'undelivered')
  }
  assert.equal((await POST(request(alert))).status, 429)
  const body = fetch.mock.calls[0].arguments[1].body
  assert.equal(body.get('MessagingServiceSid'), service)
  assert.equal(body.has('From'), false)
})

test('provider timeout, recipient mismatch and malformed success are unknown, never retried or leaked', async t => {
  const fetch = setup(t)
  for (const [value, error] of [[null, 'unknown'], [Response.json({ to: from, sid, status: 'delivered' }), 'unknown'],
    [Response.json({ to, sid, status: 'private' }), 'unknown'], [new Response('private', { status: 400 }), 'rejected']]) {
    t.mock.timers.tick(61000)
    fetch.mock.mockImplementation(async () => {
      if (!value) throw new DOMException('private', 'TimeoutError')
      return value
    })
    const response = await POST(request(alert))
    assert.equal(response.status, 502)
    assert.deepEqual(await response.json(), { error })
  }
  assert.equal(fetch.mock.callCount(), 4)
})
