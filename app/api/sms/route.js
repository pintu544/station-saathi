import { createHmac, timingSafeEqual } from 'node:crypto'
import { stations } from '../../../fixtures/stations.js'
import { faults } from '../../../lib/simulator.js'
import { phonePattern, statuses } from '../../../lib/sms.js'
import { bounded, failure, json, readJson } from '../http.js'

const sent = new Map()
const isPhone = value => typeof value === 'string' && phonePattern.test(value)
const isMessage = value => typeof value === 'string' && /^SM[a-fA-F0-9]{32}$/.test(value)

function validAlert(data) {
  const { to, stationId, slot, fault } = data
  return Object.keys(data).length === 5 && data.consent === true && isPhone(to) &&
    stations.some(([id]) => id === stationId) && Number.isInteger(slot) && slot >= 1 && slot <= 8 &&
    typeof fault === 'string' && Object.hasOwn(faults, fault)
}

// Local simulator guard. Keep only keyed digests for the one-minute window.
function reserve(recipient) {
  const now = Date.now()
  for (const [id, at] of sent) if (now - at >= 60000) sent.delete(id)
  if (sent.has(recipient) || sent.size >= 5) return false
  sent.set(recipient, now)
  return true
}

async function sender(call) {
  const from = process.env.TWILIO_FROM_NUMBER?.trim()
  const service = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim()
  if (service) return /^MG[a-fA-F0-9]{32}$/.test(service) ? { MessagingServiceSid: service } : null
  if (from) return isPhone(from) ? { From: from } : null
  const page = await call('IncomingPhoneNumbers.json?PageSize=50')
  if (page.next_page_uri !== null || !Array.isArray(page.incoming_phone_numbers)) return null
  const capable = page.incoming_phone_numbers.filter(row => row.capabilities?.sms === true)
  if (capable.length !== 1 || !isPhone(capable[0].phone_number)) return null
  return { From: capable[0].phone_number }
}

export async function POST(request) {
  const data = await readJson(request)
  if (data instanceof Response) return data
  if (!request.headers.get('origin')) return failure('forbidden', 403)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return failure('invalid-request', 400)
  const checking = Object.hasOwn(data, 'receipt')
  if (checking ? Object.keys(data).length !== 1 || typeof data.receipt !== 'string' : !validAlert(data)) {
    return failure('invalid-request', 400)
  }

  const account = process.env.TWILIO_ACCOUNT_SID?.trim()
  const token = process.env.TWILIO_AUTH_TOKEN?.trim()
  if (!/^AC[a-fA-F0-9]{32}$/.test(account) || !token) return failure('not-configured', 503)
  const sign = value => createHmac('sha256', token).update(account + ':' + value).digest('hex')
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12000)])
  async function call(path, fields) {
    const response = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + account + '/' + path, {
      signal, cache: 'no-store', redirect: 'error',
      headers: { Authorization: 'Basic ' + Buffer.from(account + ':' + token).toString('base64') },
      ...(fields ? { method: 'POST', body: new URLSearchParams(fields) } : {}),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error('provider', { cause: response.status })
    }
    return JSON.parse(await bounded(response, 131072))
  }

  let submitting = false
  try {
    let message
    if (checking) {
      const [id, signature] = data.receipt.split('.')
      if (!isMessage(id) || !/^[a-f0-9]{64}$/.test(signature) || data.receipt !== id + '.' + signature ||
          !timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id)))) return failure('invalid-receipt', 400)
      message = await call('Messages/' + id + '.json')
      if (message.sid !== id) return failure('unavailable', 502)
    } else {
      const { to, stationId, slot, fault } = data
      if (!reserve(sign(to))) return failure('rate-limit', 429)
      const source = await sender(call)
      if (!source) return failure('sender-required', 503)
      const body = 'Station Saathi DEMO: simulated escalation at ' + stationId +
        ', slot ' + slot + ' - ' + faults[fault].label + '. No real dispatch.'
      submitting = true
      message = await call('Messages.json', { ...source, To: to, Body: body })
      if (message.to !== to) return failure('unknown', 502)
    }
    if (!isMessage(message.sid) || !statuses.includes(message.status)) throw new Error()
    return json({ status: message.status, receipt: message.sid + '.' + sign(message.sid) })
  } catch (error) {
    if (!submitting) return failure('unavailable', 502)
    // A timeout after sending may mean the provider accepted the SMS.
    return failure(error.cause >= 400 && error.cause < 500 ? 'rejected' : 'unknown', 502)
  }
}
