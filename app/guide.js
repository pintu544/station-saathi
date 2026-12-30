import { useEffect, useState } from 'react'
import { Activity, ArrowRight, MessageSquareText } from 'lucide-react'
import { hypotheses, validRanking } from '../lib/hypotheses.js'
import { guidance } from '../lib/playbooks.js'

export function sampleText(sample) {
  return [sample.code ?? 'No error', sample.voltage.toFixed(1) + ' V',
    sample.current.toFixed(1) + ' A', sample.temperature + '°C'].join(' · ')
}

const rankings = new WeakMap()

function Diagnosis({ diagnosis }) {
  const { id, evidence } = diagnosis
  const [result, setResult] = useState(() => rankings.get(evidence) ?? null)
  useEffect(() => {
    if (rankings.has(evidence)) return
    const controller = new AbortController()
    async function rank() {
      let data
      try {
        const response = await fetch('/api/nebius', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(evidence),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (response.ok) data = await response.json()
      } catch { /* Keep the local diagnosis available. */ }
      if (controller.signal.aborted) return
      if (data?.mode === 'nebius' && validRanking(id, data.ranking)) rankings.set(evidence, data)
      setResult(data ?? { mode: 'fallback' })
    }
    rank()
    return () => controller.abort()
  }, [evidence, id])
  const ranked = result?.mode === 'nebius' && validRanking(id, result.ranking)
  return <section className="diagnosis">
    <div className="pair">
      <h3><Activity size={18} />Diagnosis</h3>
      <span>{ranked ? 'Nebius ranked' : diagnosis.confidence + ' confidence'}</span>
    </div>
    <div role="status" aria-atomic="true">
      {ranked ? <ol aria-label="Nebius hypotheses in order of likelihood">
        {result.ranking.map(key => <li key={key}>{hypotheses[id][key]}</li>)}
      </ol> : <>
        <p>{diagnosis.hypothesis}</p>
        <small>{!result ? 'Local playbook · Checking Nebius…'
          : 'Local playbook fallback · ' + (result.reason === 'missing-key' ? 'Nebius key missing' : 'Nebius unavailable')}</small>
      </>}
    </div>
    <small>Evidence · {sampleText(evidence)}</small>
  </section>
}

const outcomes = {
  Escalated: 'मामला आगे की जाँच के लिए टीम को भेज दिया गया है।',
  Verifying: 'पुष्टि के लिए टीम की जाँच बाकी है।',
  Reopened: 'पुष्टि नहीं हुई। मामला दोबारा खोला गया है।',
  Safety: 'सुरक्षा जाँच के बाद टीम फिर से रीडिंग देखेगी।',
  Closed: 'सभी जाँच पूरी हो गई हैं। स्लॉट फिर से चालू है।',
  OnSite: 'तकनीशियन मौके पर हैं।',
}

export default function Guide({ slot, send }) {
  const { diagnosis, state, history, checkCount } = slot.incident
  const step = guidance(slot)
  const latest = history.at(-1)
  const recovered = latest.check && state === 'Verifying'
  return <>
    {step && <Diagnosis key={JSON.stringify(diagnosis.evidence)} diagnosis={diagnosis} />}
    <section className={'partner guide ' + (state === 'Closed' ? 'Healthy' : 'Warning')} lang="hi">
      <h3><MessageSquareText size={18} />{step ? 'रिमोट जाँच' : 'जाँच का नतीजा'} <span>डेमो</span></h3>
      <div aria-live="polite" aria-atomic="true">
        {latest.check && <small>जाँच {checkCount} · {slot.voltage.toFixed(1)} V · {slot.current.toFixed(1)} A · {slot.code ?? 'कोई त्रुटि नहीं'}</small>}
        {step ? <p>{state === 'Diagnosing'
          ? 'सिम्युलेटर में दो रीडिंग लेकर स्लॉट की जाँच करें।'
          : <><b>चरण {step.index + 1}/{step.total}</b> · {step.text}</>}</p>
          : <p>{recovered ? 'रीडिंग सामान्य है। ' : latest.check ? 'खराबी अभी भी है। ' : ''}{outcomes[state]}</p>}
      </div>
      {step && <div className="guide-actions">
        <button onClick={() => send(state === 'Diagnosing' ? 'step' : 'check')}>
          {state === 'Diagnosing' ? 'जाँच शुरू करें' : 'रीडिंग लें'} <ArrowRight size={16} />
        </button>
        {state === 'RemoteFix' && <button onClick={() => send('escalate')}>टीम को भेजें</button>}
      </div>}
    </section>
  </>
}
