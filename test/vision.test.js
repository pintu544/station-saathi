import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/vision/route.js'
import { visionLimit } from '../lib/photos.js'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYdQAAAAASUVORK5CYII=', 'base64')
const request = (mode, body = png, headers = {}) => new Request('https://board.test/api/vision?mode=' + mode, {
  method: 'POST', headers: { 'Content-Type': 'image/png', ...headers }, body,
})
const base = 'https://example.cognitiveservices.azure.com/'
function setup(t, response) {
  const original = process.env
  process.env = { ...original, AZURE_VISION_API_KEY: 'stub', AZURE_VISION_ENDPOINT: base }
  t.after(() => { process.env = original })
  return t.mock.method(globalThis, 'fetch', async () => response)
}

test('Azure tags are bounded, uncertainty is explicit and the binary request stays server-side', async t => {
  const fetch = setup(t, Response.json({ tagsResult: { values: [
    { name: 'Battery charger', confidence: 0.8 }, { name: 'car', confidence: 0.3 },
  ] } }))
  const response = await POST(request('evidence'))
  assert.deepEqual(await response.json(), { related: true, tags: ['Battery charger'] })
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(String(url), base + 'computervision/imageanalysis:analyze?api-version=2024-02-01&features=tags')
  assert.equal(options.headers['Content-Type'], 'application/octet-stream')
  assert.ok(options.headers['Ocp-Apim-Subscription-Key'])
  assert.equal(options.redirect, 'error')
  assert.deepEqual(options.body, png)
  fetch.mock.mockImplementation(async () => Response.json({ tagsResult: { values: [{ name: 'tree', confidence: 1 }] } }))
  assert.deepEqual(await (await POST(request('evidence'))).json(), { related: false, tags: ['tree'] })
})

test('OCR preserves multilingual lines and rejects empty, truncated or malformed results', async t => {
  const reply = (...lines) => Response.json({ readResult: { blocks: lines.map(text => ({ lines: [{ text }] })) } })
  const fetch = setup(t, reply(' DL-003 ', 'स्लॉट ३ धुआँ'))
  assert.deepEqual(await (await POST(request('ocr'))).json(), { text: 'DL-003\nस्लॉट ३ धुआँ' })
  assert.equal(fetch.mock.calls[0].arguments[0].searchParams.get('features'), 'read')
  for (const [value, status] of [[' ', 422], ['a'.repeat(4001), 422], [null, 502]]) {
    fetch.mock.mockImplementation(async () => reply(value))
    assert.equal((await POST(request('ocr'))).status, status)
  }
})

test('unsupported, oversized, cross-site and missing-config uploads never call Azure', async t => {
  const fetch = setup(t)
  assert.equal((await POST(request('unknown'))).status, 400)
  assert.equal((await POST(request('ocr', png, { origin: 'https://evil.test' }))).status, 403)
  assert.equal((await POST(request('ocr', png, { 'Content-Type': 'image/jpeg' }))).status, 415)
  assert.equal((await POST(request('evidence', Buffer.from('svg')))).status, 415)
  const truncated = Buffer.concat([Buffer.from('ffd8ff', 'hex'), Buffer.alloc(100)])
  assert.equal((await POST(request('ocr', truncated, { 'Content-Type': 'image/jpeg' }))).status, 415)
  assert.equal((await POST(request('ocr', png.subarray(0, -1)))).status, 415)
  assert.equal((await POST(request('ocr', Buffer.alloc(visionLimit + 1)))).status, 413)
  process.env.AZURE_VISION_ENDPOINT = 'https://example.cognitiveservices.azure.com.evil.test'
  assert.equal((await POST(request('ocr'))).status, 502)
  process.env.AZURE_VISION_API_KEY = ' '
  assert.equal((await POST(request('evidence'))).status, 503)
  assert.equal(fetch.mock.callCount(), 0)
})

test('bad Azure response, timeout and failure details remain private', async t => {
  const fetch = setup(t)
  for (const value of [new Response('private', { status: 401 }), Response.json({ tagsResult: { values: [
    { name: 'battery', confidence: 9 },
  ] } }), null]) {
    fetch.mock.mockImplementation(async () => {
      if (!value) throw new DOMException('private', 'TimeoutError')
      return value
    })
    const response = await POST(request('evidence'))
    assert.equal(response.status, 502)
    assert.deepEqual(await response.json(), { error: 'unavailable' })
  }
})
