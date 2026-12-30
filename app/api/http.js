export const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

export function failure(error, status) {
  return Response.json({ error }, { status, headers })
}

// Cap the stream itself. Content-Length can be missing on a chunked upload.
export async function bounded(message, limit) {
  if (Number(message.headers.get('content-length')) > limit) throw new RangeError()
  const reader = message.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return Buffer.concat(chunks, size)
      size += value.byteLength
      if (size > limit) {
        reader.cancel().catch(() => {})
        throw new RangeError()
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers })
}

export function checkRequest(request, type = 'application/json') {
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  const url = new URL(request.url)
  const host = request.headers.get('host') || url.host
  if ((site && site !== 'same-origin') || (origin !== null && origin !== url.protocol + '//' + host)) {
    return failure('forbidden', 403)
  }
  const contentType = request.headers.get('content-type') || ''
  if (contentType.split(';')[0].trim().toLowerCase() !== type) return failure('invalid-format', 415)
}

export async function readJson(request, limit = 1024) {
  const error = checkRequest(request)
  if (error) return error
  try {
    return JSON.parse(await bounded(request, limit))
  } catch (error) {
    return error instanceof RangeError ? failure('too-large', 413) : failure('invalid-request', 400)
  }
}
