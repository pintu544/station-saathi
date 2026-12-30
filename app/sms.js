import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { originalFault } from '../lib/dispatch.js'
import { phonePattern, pending, statuses } from '../lib/sms.js'

const issues = {
  'not-configured': 'Twilio is not configured. No SMS sent.',
  'sender-required': 'Configure a Twilio sender. No SMS sent.',
  'invalid-request': 'Check the international number and try again.',
  'rate-limit': 'Send limit reached. Wait one minute before trying again.',
  forbidden: 'Request blocked. No SMS sent.',
  rejected: 'Twilio rejected this message. Check the sender and recipient.',
  unavailable: 'Twilio unavailable. No SMS sent.',
  unknown: 'Send outcome unknown. Check Twilio before trying again.',
}

async function requestSms(body) {
  try {
    const response = await fetch('/api/sms', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    })
    const data = await response.json()
    if (response.ok && statuses.includes(data.status) && typeof data.receipt === 'string' && data.receipt) {
      return { status: data.status, receipt: data.receipt }
    }
    if (!response.ok && Object.hasOwn(issues, data.error)) return { error: issues[data.error] }
  } catch { /* A lost response must never trigger a second send. */ }
  return { error: issues.unknown }
}

// Keep receipts scoped to their escalation across navigation and dispatch.
// Reset creates new history events, so old receipts cannot follow the next incident.
export function useSms() {
  const [records] = useState(() => new WeakMap())
  const [, update] = useState(0)
  async function submit(event, body) {
    const last = records.get(event)
    if (last?.busy || (last?.receipt && !body.receipt)) return
    const suffix = body.receipt ? last.suffix : body.to.slice(-4)
    function save(record) {
      records.set(event, { suffix, ...record })
      update(value => value + 1)
    }
    save({ ...last, busy: true, error: null })
    const result = await requestSms(body)
    if (body.receipt && result.error) {
      save({ ...last, error: 'Refresh failed. Last known status shown.' })
    } else save(result)
  }
  return { records, submit }
}

export default function Sms({ slot, sms }) {
  const { incident } = slot
  const events = incident.history.filter(item => item.state === 'Escalated' || (item.state === 'Safety' && item.hazard))
  const event = events.at(-1)
  if (!event) return null
  const record = sms.records.get(event)
  const eligible = incident.state === 'Escalated' || incident.hazard
  const sent = events.filter(item => sms.records.has(item))
  if (!eligible && !sent.length) return null
  const { stationId, slot: number } = incident
  const fault = incident.hazard ? slot.fault : originalFault(incident)?.id
  function send(e) {
    e.preventDefault()
    const form = e.currentTarget
    const to = form.elements.namedItem('to').value
    if (!phonePattern.test(to) || !form.elements.namedItem('consent').checked) return
    sms.submit(event, { to, stationId, slot: number, fault, consent: true })
    form.reset()
  }

  return <section className="sms" aria-labelledby="sms-title">
    <h3 id="sms-title"><MessageSquareText size={18} />Twilio SMS escalation</h3>
    {eligible && !record?.receipt && <form method="post" action="/api/sms" onSubmit={send} aria-labelledby="sms-title">
      <p>Real SMS about a simulated fault. Messaging charges may apply.</p>
      <fieldset disabled={record?.busy}>
        <legend>Recipient</legend>
        <label htmlFor="sms-to">Mobile number with country code</label>
        <input name="to" id="sms-to" type="tel" autoComplete="off" required pattern={phonePattern.source}
          aria-describedby="sms-format" />
        <small id="sms-format">Start with + and enter 8–15 digits without spaces.</small>
        <label className="check">
          <input type="checkbox" name="consent" required />
          I have permission to send a real SMS to this number.
        </label>
        <button type="submit">Send real SMS</button>
      </fieldset>
    </form>}
    {sent.map((item, index) => <Delivery key={index} event={item} sms={sms} />)}
  </section>
}

function Delivery({ event, sms }) {
  const record = sms.records.get(event)
  return <div>
    <div role="status">
      <p>{event.symptoms} · ••••{record.suffix}</p>
      {record.status && <p>Delivery status · <b>{record.status}</b>
        {record.status === 'sent' && ' · Delivery unconfirmed'}</p>}
      {record.busy && <p>{record.receipt ? 'Checking delivery…' : 'Sending SMS…'}</p>}
      {record.error && <p className="sms-error">{record.error}</p>}
    </div>
    {pending.includes(record.status) && <button type="button" disabled={record.busy}
      onClick={() => sms.submit(event, { receipt: record.receipt })}>Refresh delivery status</button>}
  </div>
}
