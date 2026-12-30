import { bounded, checkRequest, failure, json } from '../http.js'
import { visionLimit } from '../../../lib/photos.js'

function endpoint(mode) {
  const base = new URL(process.env.AZURE_VISION_ENDPOINT.trim())
  if (base.protocol !== 'https:' || base.username || base.password || base.port ||
      base.search || base.hash || base.pathname !== '/' ||
      !/^[a-z0-9-]+\.(?:cognitiveservices\.azure\.com|api\.cognitive\.microsoft\.com|services\.ai\.azure\.com)$/.test(base.hostname)) {
    throw new Error()
  }
  const url = new URL('/computervision/imageanalysis:analyze', base)
  url.searchParams.set('api-version', '2024-02-01')
  url.searchParams.set('features', mode === 'ocr' ? 'read' : 'tags')
  return url
}

function imageType(bytes) {
  // Reject truncated containers before making a billable call. The browser
  // decodes the selected file, and Azure validates the actual image content.
  if (bytes.length < 32) return
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.toString('latin1', 12, 16) === 'IHDR' && bytes.includes('IDAT') &&
      bytes.subarray(-8).toString('hex') === '49454e44ae426082') return 'image/png'
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff' && bytes.includes(Buffer.from([0xff, 0xda])) &&
      bytes.readUInt16BE(bytes.length - 2) === 0xffd9) return 'image/jpeg'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.readUInt32LE(4) === bytes.length - 8 &&
      ['WEBPVP8 ', 'WEBPVP8L', 'WEBPVP8X'].includes(bytes.toString('latin1', 8, 16)) &&
      bytes.readUInt32LE(16) <= bytes.length - 20) return 'image/webp'
}

function extract({ readResult }) {
  const lines = readResult.blocks.flatMap(block => block.lines.map(line => {
    if (typeof line.text !== 'string') throw new Error()
    return line.text.trim()
  }))
  const text = lines.filter(Boolean).join('\n')
  // Truncation could hide a hazard at the bottom of the page.
  if (text.length > 4000) return failure('too-much-text', 422)
  return text ? json({ text }) : failure('empty-text', 422)
}

function review({ tagsResult }) {
  const related = /\b(batter(?:y|ies)|charg(?:er|ing)|electrical|electronics|cable|wiring|connector|switchboard|power supply|multimeter)\b/i
  const tags = tagsResult.values.filter(tag => {
    if (typeof tag.name !== 'string' || !tag.name.trim() || tag.name.length > 80 ||
        !Number.isFinite(tag.confidence) || tag.confidence < 0 || tag.confidence > 1) throw new Error()
    return tag.confidence >= 0.6
  }).map(tag => tag.name.trim())
  const match = tags.find(tag => related.test(tag))
  return json({ related: !!match, tags: [...new Set([match, ...tags].filter(Boolean))].slice(0, 5) })
}

export async function POST(request) {
  const mode = new URL(request.url).searchParams.get('mode')
  if (!['evidence', 'ocr'].includes(mode)) return failure('invalid-mode', 400)
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) return failure('invalid-image', 415)
  const invalid = checkRequest(request, type)
  if (invalid) return invalid
  let body
  try {
    body = await bounded(request, visionLimit)
    if (imageType(body) !== type) return failure('invalid-image', 415)
  } catch (error) {
    return error instanceof RangeError ? failure('too-large', 413) : failure('invalid-image', 415)
  }
  const key = process.env.AZURE_VISION_API_KEY?.trim()
  if (!key || !process.env.AZURE_VISION_ENDPOINT?.trim()) return failure('not-configured', 503)
  try {
    const response = await fetch(endpoint(mode), {
      method: 'POST', body, cache: 'no-store', redirect: 'error',
      headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/octet-stream' },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
    })
    if (!response.ok) {
      await response.body?.cancel()
      return response.status === 400 ? failure('invalid-image', 415) : failure('unavailable', 502)
    }
    const data = JSON.parse(await bounded(response, 1024 * 1024))
    return mode === 'ocr' ? extract(data) : review(data)
  } catch {
    return failure('unavailable', 502)
  }
}
