import { useEffect, useRef, useState } from 'react'
import { CircleCheck, ClipboardCheck, MapPin, ShieldCheck, RotateCcw } from 'lucide-react'
import { checks, jobReady } from '../lib/incident.js'
import { closureReport, draft, originalFault, tasks } from '../lib/dispatch.js'
import { EvidenceCheck } from './vision.js'
import { decodePhoto } from '../lib/photos.js'
import { sampleText } from './guide.js'

function Dispatch({ board, incident, send }) {
  const [choice, setChoice] = useState(null)
  const proposal = draft(board, incident)
  if (!proposal) return <p>No matching dispatch plan for this fault.</p>
  const { roster, recommended, skill, part } = proposal
  const selected = roster.find(p => p.id === choice && !p.blocker) ?? recommended
  return <form onSubmit={e => {
    e.preventDefault()
    if (selected) send('approve', { technician: selected.id })
  }}>
    <h3><MapPin size={19} />Dispatch draft</h3>
    <p>{originalFault(incident).evidence.code} · {skill} · {part}</p>
    <fieldset>
      <legend>Simulated roster</legend>
      {roster.map(person => <label className="candidate" key={person.id}>
        <input name="technician" type="radio" value={person.id} disabled={!!person.blocker}
          checked={selected === person} onChange={() => setChoice(person.id)} />
        <span>{person.name}<small>{person.blocker ?? (person === recommended ? 'Recommended' : 'Available')}</small></span>
        <span>{person.distance.toFixed(1)} km</span>
      </label>)}
    </fieldset>
    {selected ? <button type="submit" className="primary">Approve dispatch · {selected.name}</button>
      : <p role="status">All matching technicians are assigned. Finish an open job to free one.</p>}
  </form>
}

const labels = { before: 'Before', after: 'After', recovery: 'Recovery' }

function Preview({ photo, kind, setBusy }) {
  const ref = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(photo.file)
    ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [photo])
  return <figure>
    <img ref={ref} width="320" height="110" alt={labels[kind] + ' photo preview'} />
    <figcaption>{labels[kind]} · {photo.file.name}</figcaption>
    <EvidenceCheck photo={photo} label={labels[kind] + ' photo'} setBusy={setBusy} />
  </figure>
}

function Gallery({ photos }) {
  return <div className="gallery">{Object.entries(photos).map(([kind, photo]) =>
    <Preview key={kind} {...{ kind, photo }} />)}</div>
}

function PhotoInput({ kind, photo, other, send, setBusy }) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const label = labels[kind] + ' photo'
  async function select(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    setError('')
    setLoading(true)
    setBusy(true)
    try {
      const decoded = await decodePhoto(file, other)
      send('photo', { kind, photo: decoded })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      setLoading(false)
    }
  }
  return <div className="photo-input">
    {photo ? <>
      <Preview {...{ photo, kind, setBusy }} />
      <button type="button" onClick={() => send('photo', { kind, photo: null })}>Remove {label.toLowerCase()}</button>
    </> : <>
      <label htmlFor={kind}>{label}</label>
      <input id={kind} name={kind} type="file" accept="image/jpeg,image/png,image/webp"
        onChange={select} aria-invalid={!!error} aria-describedby={error ? kind + '-error' : 'formats'} />
      {loading && <small role="status">Checking image…</small>}
      {error && <small id={kind + '-error'} role="alert">{error}</small>}
    </>}
  </div>
}

function Evidence({ job, verification, ...props }) {
  return <>
    <small id="formats">JPEG, PNG or WebP · Local preview. Optional checks send the selected photo to Azure Vision (4 MB max).</small>
    {job ? <>
      <PhotoInput kind="before" photo={job.before} other={job.after} {...props} />
      <PhotoInput kind="after" photo={job.after} other={job.before} {...props} />
    </> : <PhotoInput kind="recovery" photo={verification.recovery} {...props} />}
  </>
}

function Job({ incident, send, showRoute }) {
  const [busy, setBusy] = useState(false)
  const { job } = incident
  return <>
    <h3><ClipboardCheck size={19} />On-site job card</h3>
    <p>{job.name} · {job.skill} · {job.part}</p>
    <button type="button" className="decline" onClick={showRoute}>View technician route</button>
    <fieldset disabled={busy}>
      <legend>Repair checklist · {job.done.length}/{tasks.length}</legend>
      {tasks.map(task => <label className="check" key={task}>
        <input type="checkbox" name={task} checked={job.done.includes(task)}
          onChange={e => send('task', { task, checked: e.target.checked })} />
        <span>{task}</span>
      </label>)}
      <Evidence {...{ job, send, setBusy }} />
      <button className="primary" disabled={!jobReady(job)} onClick={() => send('complete')}>Complete job and verify</button>
    </fieldset>
  </>
}

function Samples({ samples, clock }) {
  return <ol className="samples">{samples.map(sample => <li key={sample.at}>
    <time>{clock(sample.at)}</time> {sampleText(sample)}
  </li>)}</ol>
}

function Verification({ incident, send, clock }) {
  const [busy, setBusy] = useState(false)
  const { job, verification } = incident
  const passed = checks(incident)
  const count = Object.values(passed).filter(Boolean).length
  return <>
    <div className="pair">
      <h3><ShieldCheck size={19} />Verify recovery</h3>
      <span role="status">{count}/4 passed</span>
    </div>
    <p>{job ? 'On-site repair · ' + job.name : 'Remote recovery'} · {incident.symptoms}</p>
    <fieldset disabled={busy}>
      <legend>Telemetry · 2 simulated minutes</legend>
      {passed.healthyWindow ? <>
        <small className="passed">3 healthy readings · IST</small>
        <Samples samples={verification.samples} clock={clock} />
      </> : <>
        <small>Runs automatically once the other three checks pass.</small>
        <button onClick={() => send('window')}>Run telemetry check</button>
      </>}
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Simulated test swap</legend>
      {passed.testSwap ? <small className="passed">Test swap passed</small> : <div className="swap">
        <button onClick={() => send('passSwap')}>Pass swap</button>
        <button onClick={() => send('failSwap')}>Fail and reopen</button>
      </div>}
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Photo evidence</legend>
      {job ? <Gallery photos={{ before: job.before, after: job.after }} />
        : <Evidence {...{ verification, send, setBusy }} />}
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Partner confirmation</legend>
      <label className="check">
        <input name="partner" type="checkbox" checked={passed.partnerVoice}
          onChange={e => send('partner', { checked: e.target.checked })} />
        <span>The partner verbally confirmed recovery.</span>
      </label>
      <small>No audio is recorded.</small>
      <button className="decline" onClick={() => send('decline')}>Partner declined · Reopen</button>
    </fieldset>
    <small>Closing automatically rechecks the latest simulated reading.</small>
    <button className="primary" disabled={busy || count !== 4} onClick={() => send('close')}>Close incident</button>
  </>
}

function Report({ station, incident, clock }) {
  const report = closureReport(incident)
  return <>
    <h3><CircleCheck size={19} />Closure report</h3>
    <p>{station.name} · {report.stationId} · Slot {String(report.slot).padStart(2, '0')}</p>
    <p>{report.code} · {report.fault}</p>
    <p className="passed">{report.resolution}</p>
    <small>Reported {clock(report.reportedAt)} · Closed {clock(report.closedAt)} IST</small>
    <div className="proof">
      <b>3 healthy readings · 2 simulated minutes</b>
      <Samples samples={report.samples} clock={clock} />
      <b>Automatic recheck passed · {clock(report.finalSample.at)} IST</b>
      <small>{sampleText(report.finalSample)}</small>
      <p>Test swap passed · {clock(report.swapAt)}</p>
      <p>Partner confirmed verbally · {clock(report.partnerAt)}</p>
      <Gallery photos={report.photos} />
    </div>
  </>
}

export default function Recovery(props) {
  const { incident, send } = props
  const { state, history } = incident
  const panel = useRef(null)
  const previous = useRef(state)
  useEffect(() => {
    if (previous.current !== state && panel.current) {
      panel.current.focus({ preventScroll: true })
      panel.current.scrollIntoView({ block: 'nearest' })
    }
    previous.current = state
  }, [state])
  if (incident.hazard || ['Diagnosing', 'RemoteFix'].includes(state)) return null
  return <section className="work" tabIndex={-1} ref={panel} aria-label="Incident work">
    {state === 'Escalated' && <Dispatch {...props} />}
    {state === 'OnSite' && <Job {...props} />}
    {state === 'Verifying' && <Verification {...props} />}
    {state === 'Closed' && <Report {...props} />}
    {state === 'Reopened' && <>
      <h3><RotateCcw size={18} />Incident reopened</h3>
      <p>{history.at(-1).detail}. Collect fresh evidence after the safety check.</p>
      <button className="primary" onClick={() => send('step')}>Run safety check</button>
    </>}
    {state === 'Safety' && <>
      <h3><ShieldCheck size={18} />Safety check passed</h3>
      <button className="primary" onClick={() => send('step')}>Reassess fault</button>
    </>}
  </section>
}
