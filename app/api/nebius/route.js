import { bounded, failure, json, readJson } from '../http.js'
import { diagnose } from '../../../lib/playbooks.js'
import { hypotheses, validRanking } from '../../../lib/hypotheses.js'

const fallback = reason => json({ mode: 'fallback', reason })

export function GET() {
  return json({ configured: Boolean(process.env.NEBIUS_API_KEY?.trim()) })
}

export async function POST(request) {
  const input = await readJson(request)
  if (input instanceof Response) return input
  const diagnosis = input && Object.keys(input).length === 4 &&
    diagnose({ ...input, incident: {} })
  if (!diagnosis?.id) return failure('invalid-telemetry', 400)
  const key = process.env.NEBIUS_API_KEY?.trim()
  if (!key) return fallback('missing-key')

  const { id, evidence } = diagnosis
  try {
    const response = await fetch('https://api.studio.nebius.com/v1/chat/completions', {
      method: 'POST', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'Qwen/Qwen3-30B-A3B-Instruct-2507',
        temperature: 0, max_tokens: 128, response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Diagnose a simulated battery swap slot. Voltage is in V, current in A and temperature in Celsius. Rank all candidate IDs by likelihood given the telemetry. Only return JSON {"ranking":["id1","id2","id3"]}. No steps or advice.' },
          { role: 'user', content: JSON.stringify({ evidence, candidates: hypotheses[id] }) },
        ],
      }),
    })
    if (!response.ok) {
      await response.body?.cancel()
      return fallback('unavailable')
    }
    const result = JSON.parse(await bounded(response, 32768))
    const choice = result.choices[0]
    if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') {
      return fallback('invalid-response')
    }
    const { ranking } = JSON.parse(choice.message.content)
    if (!validRanking(id, ranking)) return fallback('invalid-response')
    return json({ mode: 'nebius', ranking })
  } catch {
    return fallback('unavailable')
  }
}
