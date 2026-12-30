import { validWav } from '../wav.js'
import { failure, handle } from '../provider.js'
import { maxAudioBytes, recordingTypes } from '../../../../lib/recording.js'

// Check both the declared type and container before sending the clip for decoding.
function matches(type, bytes) {
  if (bytes.length < 32) return false
  switch (type) {
    case 'audio/webm': return bytes.readUInt32BE() === 0x1a45dfa3 && bytes.includes('webm') && bytes.includes('A_OPUS') &&
      bytes.includes('OpusHead') && bytes.includes(Buffer.from('1f43b675', 'hex')) && !bytes.includes('V_VP')
    case 'audio/mp4': return bytes.toString('latin1', 4, 8) === 'ftyp' && bytes.includes('soun') && bytes.includes('mdat') && !bytes.includes('vide')
    case 'audio/ogg': return bytes.toString('latin1', 0, 4) === 'OggS' && bytes.includes('OpusHead') && bytes.includes('OggS', 4)
    case 'audio/wav': return validWav(bytes)
    default: return false
  }
}

async function prepare(input) {
  const fields = await input.formData()
  const file = fields.get('file')
  if ([...fields].length !== 1 || !(file instanceof File) || !file.size) return failure('invalid-request', 400)
  if (file.size > maxAudioBytes) return failure('too-large', 413)
  const type = file.type.split(';')[0].trim()
  if (!recordingTypes.includes(type) || !matches(type, Buffer.from(await file.arrayBuffer()))) {
    return failure('invalid-audio', 415)
  }
  const body = new FormData()
  body.set('file', file.slice(0, file.size, type), 'report.' + type.slice(6))
  body.set('model', 'saaras:v4')
  body.set('mode', 'transcribe')
  body.set('language_code', 'hi-IN')
  return body
}

function render(data, headers) {
  if (typeof data?.transcript !== 'string') return failure('service', 502)
  const transcript = data.transcript.trim()
  return transcript ? Response.json({ transcript }, { headers }) : failure('empty', 422)
}

export function POST(request) {
  return handle(request, {
    type: 'multipart/form-data', limit: maxAudioBytes + 4096, prepare,
    endpoint: 'speech-to-text', outputLimit: 128_000, render,
  })
}
