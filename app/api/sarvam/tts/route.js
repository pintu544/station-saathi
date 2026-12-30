import { failure, handle } from '../provider.js'
import { validWav } from '../wav.js'
import { warningText } from '../../../../lib/warnings.js'

async function prepare(input) {
  const text = warningText(await input.json())
  if (!text) return failure('invalid-warning', 400)
  return JSON.stringify({ text, language_code: 'hi-IN', model: 'bulbul:v3', speaker: 'shubh', output_audio_codec: 'wav' })
}

function render(data, headers) {
  const encoded = Array.isArray(data?.audios) && data.audios[0]
  if (typeof encoded !== 'string' || !encoded) return failure('invalid-audio', 502)
  const bytes = Buffer.from(encoded, 'base64')
  if (bytes.toString('base64') !== encoded || !validWav(bytes, { warning: true })) return failure('invalid-audio', 502)
  return new Response(bytes, { headers: { ...headers, 'Content-Type': 'audio/wav' } })
}

export function POST(request) {
  return handle(request, {
    type: 'application/json', limit: 512, prepare,
    endpoint: 'text-to-speech', outputLimit: 4_000_000, render,
  })
}
