import { bounded, checkRequest, failure, headers } from '../http.js'
export { failure }

export async function handle(request, { type, limit, prepare, endpoint, outputLimit, render }) {
  const error = checkRequest(request, type)
  if (error) return error
  const key = process.env.SARVAM_API_KEY?.trim()
  if (!key) return failure('missing-key', 503)

  let body
  try {
    const bytes = await bounded(request, limit)
    body = await prepare(new Response(bytes, { headers: { 'Content-Type': request.headers.get('content-type') } }))
    if (body instanceof Response) return body
  } catch (error) {
    return error instanceof RangeError ? failure('too-large', 413) : failure('invalid-request', 400)
  }

  const timeout = AbortSignal.timeout(15000)
  const signal = AbortSignal.any([request.signal, timeout])
  try {
    const response = await fetch('https://api.sarvam.ai/' + endpoint, {
      method: 'POST', body, signal, cache: 'no-store', redirect: 'error',
      headers: { 'api-subscription-key': key, ...(typeof body === 'string' && { 'Content-Type': 'application/json' }) },
    })
    if (!response.ok) {
      await response.body?.cancel()
      if (endpoint === 'speech-to-text' && response.status === 422) return failure('invalid-audio', 415)
      return response.status === 429 ? failure('busy', 429) : failure('service', 502)
    }
    const bytes = await bounded(response, outputLimit)
    return render(JSON.parse(bytes.toString('utf8')), headers)
  } catch (error) {
    return timeout.aborted || error.name === 'TimeoutError' ? failure('timeout', 504) : failure('service', 502)
  }
}
