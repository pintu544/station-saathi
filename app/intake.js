import { useState } from 'react'
import { ArrowRight, ShieldAlert } from 'lucide-react'
import { parseReport } from '../lib/intake.js'
import { reportFault, faults } from '../lib/simulator.js'
import { intakeWarning } from '../lib/warnings.js'
import WarningPlayer from './warning-player.js'
import { OcrInput } from './vision.js'
import SpeechInput from './speech-input.js'

export default function Intake({ board, onReport, text, setText }) {
  const [reading, setReading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const { stationId, slot, symptoms, hazard } = parseReport(text)
  const station = board.find(item => item.id === stationId)
  const target = station?.slots[slot - 1]
  const held = target?.isolated
  const blocked = target && symptoms.length > 0 && !reportFault(target, symptoms)

  function edit(value) {
    setText(value)
    setError('')
  }

  function submit(event) {
    event.preventDefault()
    if (listening || reading || blocked) return
    if (!target) return setError('एक स्टेशन का नाम या आईडी और एक स्लॉट नंबर (1–8) लिखें।')
    if (!symptoms.length) return setError('समस्या समझ नहीं आई। ऊपर दिए गए लक्षणों में से कोई एक लिखें।')
    onReport(text.trim(), station, target)
  }

  return <form className="intake" lang="hi" aria-labelledby="report-title" onSubmit={submit}>
    <section className="panel">
      <h1 id="report-title">समस्या दर्ज करें</h1>
      <p id="guide">स्टेशन का नाम या आईडी, स्लॉट नंबर और समस्या हिंदी या अंग्रेज़ी में लिखें।</p>
      <SpeechInput disabled={playing || reading} onResult={value => edit(previous => previous + (previous && !/\s$/.test(previous) ? ' ' : '') + value)}
        setListening={setListening} />
      <OcrInput disabled={listening} busy={reading} setBusy={setReading}
        onText={value => edit(previous => previous ? previous + '\n' + value : value)} />
      <label htmlFor="report">आपकी रिपोर्ट</label>
      <textarea id="report" rows={4} value={text} onChange={e => edit(e.target.value)}
        aria-describedby="guide example validation" aria-invalid={Boolean(error)}
        placeholder="द्वारका स्लॉट तीन से धुआँ आ रहा है" />
      <div className={hazard || held ? 'danger' : undefined}>
        <div role="alert">{(hazard || held) && <><ShieldAlert size={21} />{intakeWarning}</>}</div>
        {(hazard || held) && <WarningPlayer prompt={{ warning: 'intake' }} disabled={listening} onBusy={setPlaying} />}
      </div>
      <p id="example">लक्षणों में धुआँ, गर्म या फूली हुई बैटरी, कम वोल्टेज या करंट नहीं आना लिख सकते हैं।</p>
      <p id="validation" role="alert">{error}</p>
    </section>
    <section className="panel preview">
      <h2>रिपोर्ट जाँचें</h2>
      <dl>
        <div><dt>स्टेशन</dt><dd>{station ? station.name + ' · ' + station.id : '—'}</dd></div>
        <div><dt>स्लॉट</dt><dd>{slot ? String(slot).padStart(2, '0') : '—'}</dd></div>
        <div><dt>लक्षण</dt><dd>{symptoms.map(key => faults[key].hi).join(' ') || '—'}</dd></div>
        <div><dt>सुरक्षा</dt><dd>{hazard || held ? 'खतरा' : symptoms.length ? 'खतरे का संकेत नहीं मिला' : '—'}</dd></div>
      </dl>
      {blocked && <p role="status">इस स्लॉट की रिपोर्ट पहले से दर्ज है। केवल नया खतरा जोड़ा जा सकता है।</p>}
      <button type="submit" disabled={listening || reading || blocked}>रिपोर्ट दर्ज करें <ArrowRight size={18} /></button>
    </section>
  </form>
}
