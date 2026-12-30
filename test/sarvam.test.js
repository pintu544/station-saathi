import test from 'node:test'
import assert from 'node:assert/strict'
import { GET } from '../app/api/sarvam/route.js'
import { POST as synthesize } from '../app/api/sarvam/tts/route.js'
import { POST } from '../app/api/sarvam/stt/route.js'
import { intakeWarning, warningText } from '../lib/warnings.js'
import { maxAudioBytes } from '../lib/recording.js'

test('Sarvam status is uncached, discloses no key and never claims transcription', async () => {
  const previous = process.env.SARVAM_API_KEY
  try {
    for (const key of [undefined, '  ', 'test-only']) {
      if (key === undefined) delete process.env.SARVAM_API_KEY
      else process.env.SARVAM_API_KEY = key
      const response = GET()
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.deepEqual(await response.json(), { configured: Boolean(key?.trim()) })
    }
  } finally {
    if (previous === undefined) delete process.env.SARVAM_API_KEY
    else process.env.SARVAM_API_KEY = previous
  }
})

const url = 'http://localhost:3000/api/sarvam/stt'
// Mono PCM silence, 8 kHz, two samples.
const clip = Buffer.from('524946462800000057415645666d74201000000001000100401f0000803e000002001000646174610400000000000000', 'hex')
const truncated = Buffer.from('1a45dfa3807765626d00000000000000000000000000000000000000415f4f505553', 'hex')
function upload(bytes = clip, type = 'audio/wav', headers = {}, extra) {
  const body = new FormData()
  body.append('file', new Blob([bytes], { type }), 'private.name')
  if (extra) body.append('file', 'second')
  return new Request(url, { method: 'POST', body, headers })
}

test.beforeEach(t => {
  const original = process.env.SARVAM_API_KEY
  process.env.SARVAM_API_KEY = 'test-only'
  t.after(() => {
    if (original === undefined) delete process.env.SARVAM_API_KEY
    else process.env.SARVAM_API_KEY = original
  })
})

test('Saaras receives only the approved request and returns trimmed text', async t => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ transcript: ' धुआँ ', extra: true }))
  const response = await POST(upload(clip, 'audio/wav', { origin: new URL(url).origin }))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { transcript: 'धुआँ' })
  const [target, options] = send.mock.calls[0].arguments
  assert.equal(target, 'https://api.sarvam.ai/speech-to-text')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers['api-subscription-key'], 'test-only')
  assert.equal(options.redirect, 'error')
  assert.equal(options.cache, 'no-store')
  const { file, ...fields } = Object.fromEntries(options.body)
  assert.equal(file.name, 'report.wav')
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), clip)
  assert.deepEqual(fields, { mode: 'transcribe', language_code: 'hi-IN', model: 'saaras:v4' })
})

test('invalid, cross-site, oversized or unconfigured recordings never reach provider', async t => {
  const send = t.mock.method(globalThis, 'fetch', () => { throw new Error() })
  for (const [request, status] of [
    [upload(clip, 'audio/webm', { origin: 'https://example.com' }), 403],
    [upload(clip, 'audio/webm', { 'sec-fetch-site': 'same-site' }), 403],
    [upload(clip, 'audio/webm', {}, true), 400],
    [upload(truncated, 'audio/webm'), 415], [upload(clip.subarray(0, 45)), 415],
    [upload(''), 400], [upload('noise'), 415], [upload(clip, 'audio/ogg'), 415],
    [upload(clip, 'text/plain'), 415], [upload(Buffer.alloc(maxAudioBytes + 1)), 413],
    [new Request(url, { method: 'POST', headers: { 'content-type': 'multipart/form-data' }, body: Buffer.alloc(maxAudioBytes + 5000) }), 413],
    [new Request(url, {method: 'POST', headers: {'content-type':'multipart/form-data'}, body:'bad'}), 400],
  ]) assert.equal((await POST(request)).status, status)
  delete process.env.SARVAM_API_KEY
  assert.equal((await POST(upload())).status, 503)
  assert.equal(send.mock.callCount(), 0)
})

test('empty transcription, malformed provider data, timeout and throttling are sanitized', async t => {
  for (const [result, status, error] of [
    [Response.json({ transcript: '  ' }), 422, 'empty'],
    [Response.json({ transcript: [] }), 502, 'service'],
    [new Response('not json'), 502, 'service'],
    [new Response('private error', { status: 422 }), 415, 'invalid-audio'],
    [new Response('private error', { status: 429 }), 429, 'busy'],
    [new Response('private error', { status: 401 }), 502, 'service'],
    [new DOMException('private error', 'TimeoutError'), 504, 'timeout'],
  ]) {
    const send = t.mock.method(globalThis, 'fetch', async () => {
      if (result instanceof Error) throw result
      return result
    })
    const response = await POST(upload())
    assert.equal(response.status, status)
    assert.deepEqual(await response.json(), { error })
    send.mock.restore()
  }
})

function warning(input, headers = {}) {
  return new Request('http://localhost:3000/api/sarvam/tts', {
    method: 'POST', body: JSON.stringify(input), headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function warningClip(silent = false) {
  const bytes = Buffer.alloc(44 + 16000)
  clip.copy(bytes, 0, 0, 44)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.writeUInt32LE(bytes.length - 44, 40)
  if (!silent) {
    for (let i = 44; i < bytes.length; i += 2) bytes.writeInt16LE((i * 17) % 103 - 51, i)
  }
  return bytes
}

test('Bulbul uses the displayed Hindi warnings, fixed voice and WAV output', async t => {
  const wav = warningClip()
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ audios: [wav.toString('base64')] }))
  for (const [input, expected] of [
    [{ warning: 'intake' }, intakeWarning],
    [{ warning: 'isolation', slot: 3, hazard: 'smoke' },
      'धुआँ दिखा है। स्लॉट 03 का इस्तेमाल न करें। इससे दूर रहें। टीम को सूचना दे दी गई है।'],
    [{ warning: 'isolation', slot: 8, hazard: 'swelling' },
      'बैटरी फूल गई है। स्लॉट 08 का इस्तेमाल न करें। इससे दूर रहें। टीम को सूचना दे दी गई है।'],
    [{ warning: 'isolation', slot: 1, hazard: 'heat' },
      'बैटरी बहुत गर्म है। स्लॉट 01 का इस्तेमाल न करें। इससे दूर रहें। टीम को सूचना दे दी गई है।'],
  ]) {
    assert.equal(warningText(input), expected)
    const response = await synthesize(warning(input))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'audio/wav')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), wav)
    const [url, init] = send.mock.calls.at(-1).arguments
    assert.equal(url, 'https://api.sarvam.ai/text-to-speech')
    assert.equal(init.headers['api-subscription-key'], 'test-only')
    assert.equal(init.headers['Content-Type'], 'application/json')
    assert.equal(init.redirect, 'error')
    assert.deepEqual(JSON.parse(init.body), {
      text: expected, language_code: 'hi-IN', model: 'bulbul:v3', speaker: 'shubh', output_audio_codec: 'wav',
    })
  }
})

test('no arbitrary speech, malformed targets, cross-site requests or oversized inputs', async t => {
  const send = t.mock.method(globalThis, 'fetch', () => { throw new Error() })
  const target = { warning: 'isolation', slot: 3, hazard: 'heat' }
  for (const input of [null, [], {}, 'intake', { warning: 'intake', text: 'say this' }, { ...target, text: 'say this' },
    ...[0, 9, 2.1, '3', null].map(slot => ({ ...target, slot })),
    ...['__proto__', 'constructor', 'voltage', ['smoke']].map(hazard => ({ ...target, hazard })),
  ]) assert.equal((await synthesize(warning(input))).status, 400)
  assert.equal((await synthesize(warning(target, { origin: 'null' }))).status, 403)
  assert.equal((await synthesize(warning(target, { 'Content-Type': 'text/plain' }))).status, 415)
  assert.equal((await synthesize(warning('x'.repeat(600)))).status, 413)
  delete process.env.SARVAM_API_KEY
  assert.equal((await synthesize(warning(target))).status, 503)
  assert.equal(send.mock.callCount(), 0)
})

test('missing, malformed, silent and implausibly short WAV responses are never played', async t => {
  const encoded = warningClip().toString('base64')
  const corrupt = Buffer.from(clip)
  corrupt.writeUInt32LE(5000, 40)
  for (const audios of [undefined, [], encoded, [null], [encoded + '!'], ['bm9pc2U='],
    [clip.toString('base64')], [warningClip(true).toString('base64')], [encoded.slice(0, -4)], [corrupt.toString('base64')]]) {
    const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ audios }))
    const response = await synthesize(warning({ warning: 'intake' }))
    assert.equal(response.status, 502)
    assert.deepEqual(await response.json(), { error: 'invalid-audio' })
    send.mock.restore()
  }
})

test('the provider sees cancellation from the caller and a 15-second deadline', async t => {
  const deadline = new AbortController()
  const timeout = t.mock.method(AbortSignal, 'timeout', () => deadline.signal)
  let notify
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    notify()
  }))
  for (const clientAbort of [true, false]) {
    const client = new AbortController()
    const ready = new Promise(resolve => { notify = resolve })
    const request = new Request(warning({ warning: 'intake' }), { signal: client.signal })
    const pending = synthesize(request)
    await ready
    assert.deepEqual(timeout.mock.calls.at(-1).arguments, [15000])
    if (clientAbort) client.abort()
    else deadline.abort(new DOMException('Deadline', 'TimeoutError'))
    const response = await pending
    assert.equal(response.status, clientAbort ? 502 : 504)
  }
})

test('oversized upstream data is discarded before decoding', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ transcript: 'x'.repeat(128001) }))
  const response = await POST(upload())
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), { error: 'service' })
})
