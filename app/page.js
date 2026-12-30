'use client'

import { useEffect, useReducer, useRef, useState } from 'react'
import {
  Activity, ArrowLeft, ArrowRight, BatteryCharging, BellRing, ChevronDown,
  CircleAlert, CircleCheck, Clock3, CloudFog, Expand, FlaskConical,
  Gauge, Layers, LayoutGrid, ListTree, Map as MapIcon, MapPin, MessageSquareText, Mic, PlugZap,
  Radio, RotateCcw, ShieldAlert, ShieldCheck, Thermometer, ThermometerSun,
  TriangleAlert, Zap,
} from 'lucide-react'
import History, { useHistory } from './history.js'
import Guide, { sampleText } from './guide.js'
import WarningPlayer from './warning-player.js'
import { warningText } from '../lib/warnings.js'
import Sms, { useSms } from './sms.js'
import Intake from './intake.js'
import StationMap from './station-map.js'
import Station3D from './station-3d.js'
import { swapRates } from '../fixtures/stations.js'
import { lostSwapEstimate } from '../lib/lost-swaps.js'
import { activeJob } from '../lib/station-map.js'
import Recovery from './recovery.js'
import { stageLabel } from '../lib/stage-label.js'
import { availableReports, canInject, createBoard, faults, prioritySlot, reducer, start, status } from '../lib/simulator.js'

const two = n => String(n).padStart(2, '0')
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})
const clock = at => timeFormat.format(at)
const filters = { All: Layers, Healthy: CircleCheck, Warning: TriangleAlert, Critical: CircleAlert }
const intakeView = 'हिंदी रिपोर्ट'
const icons = { heat: ThermometerSun, smoke: CloudFog, swelling: Expand, voltage: Zap, current: PlugZap }
function Health({ value }) {
  return <span className={'health ' + value}><i />{value}</span>
}

function Trace({ slot, id }) {
  const low = Math.min(...slot.samples)
  const span = Math.max(...slot.samples) - low || 1
  const points = slot.samples.map((v, i) => [i * 5, 28 - (v - low) / span * 22])
  const line = points.map(([x, y], i) => {
    if (!i) return 'M0 ' + y
    const [px, py] = points[i - 1]
    return `C${px + 2.5} ${py}, ${x - 2.5} ${y}, ${x} ${y}`
  }).join(' ')
  return <svg className="trace" viewBox="-1 0 126 38" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <stop stopColor="currentColor" stopOpacity=".34" />
      <stop offset="1" stopColor="currentColor" stopOpacity="0" />
    </linearGradient></defs>
    <path d={line + ' L120 38 H0 Z'} fill={`url(#${id})`} />
    <path d={line} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinecap="round" />
    <circle cx="120" cy={points.at(-1)[1]} r="3" fill="currentColor" />
  </svg>
}

function StationOverview({ board, selected, slot, choose, filter, setFilter, mode, setMode }) {
  const matches = (station, value) => value === 'All' || status(prioritySlot(station)) === value
  const stations = board.filter(s => matches(s, filter))
  return <>
    <div className="section-head">
      <div className="pair">
        <h1>Station overview</h1>
        <span className="region"><MapPin size={15} />Delhi</span>
      </div>
      <div className="view-toggle" role="group" aria-label="Station view">
        <button aria-pressed={mode === 'grid'} onClick={() => setMode('grid')}><LayoutGrid size={16} />Grid</button>
        <button aria-pressed={mode !== 'grid'} onClick={() => setMode('map')}><MapIcon size={16} />Map</button>
      </div>
    </div>
    <div className="filters" role="group" aria-label="Filter stations by health">
      {Object.entries(filters).map(([value, Icon]) =>
        <button className={value} key={value} aria-pressed={filter === value} onClick={() => {
          if (mode === 'route') setMode('map')
          setFilter(value)
          const first = board.find(s => matches(s, value))
          if (first && !matches(selected, value)) choose(first, prioritySlot(first), false)
        }}>
          <Icon size={18} /><span className="filter-label">{value}</span>
          <span>{board.filter(s => matches(s, value)).length}</span>
        </button>)}
    </div>
    {!stations.length ? <p className="empty" role="status">No stations match this filter. Select All to see the network.</p> : mode !== 'grid' ?
      <StationMap {...{ stations, selected, slot, choose, mode, setMode }} /> :
      <div className="stations">
      {stations.map(station => {
        const slot = prioritySlot(station)
        return <button key={station.id} className={'station ' + status(slot)}
          aria-pressed={station === selected} onClick={() => choose(station, slot)}>
          <strong>{station.name}</strong>
          <Health value={status(slot)} />
          <span className="station-id"><span translate="no">{station.id}</span> · Slot {two(slot.number)}
            {slot.fault && <span className="fault-name">{faults[slot.fault].label}</span>}
          </span>
          <span className="reading"><Thermometer size={17} />{slot.temperature}°C</span>
          <Trace slot={slot} id={station.id} />
        </button>
      })}
    </div>}
  </>
}

function IncidentList({ incidents, choose, history, selectedSlot }) {
  return <>
    <h1>Incidents</h1>
    <div className="list">
      {incidents.map(({ station, slot }) =>
        <button key={station.id + slot.number} aria-pressed={slot === selectedSlot} onClick={() => choose(station, slot)}>
          <span><strong>{station.name}</strong><small>{station.id} · Slot {two(slot.number)}</small></span>
          <span>{slot.incident.symptoms}<small>{stageLabel(slot.incident)}</small></span>
          <Health value={status(slot)} /><ArrowRight size={16} />
        </button>)}
    </div>
    <History history={history} clock={clock} />
  </>
}

function SlotPicker({ station, slot, select }) {
  return <label className="picker">
    Slot {two(slot.number)} <ChevronDown size={15} />
    <select name="slot" autoComplete="off" aria-label="Selected slot" value={slot.number} onChange={e => select(Number(e.target.value))}>
      {station.slots.map(item => <option key={item.number} value={item.number}>
        Slot {two(item.number)} · {status(item)}
      </option>)}
    </select>
  </label>
}

function Injector({ board, station, slot, select, send }) {
  const count = availableReports(board).length
  return <section className="injector panel">
    <div className="pair">
      <h2><FlaskConical />Fault injector</h2>
      <div className="target"><MapPin size={15} />{station.name}<SlotPicker {...{ station, slot, select }} /></div>
    </div>
    <div className="faults">
      {Object.entries(faults).map(([key, fault]) => {
        const Icon = icons[key]
        return <button key={key} disabled={!canInject(slot, key)} onClick={() => send('inject', { fault: key })}>
          <Icon size={20} />{fault.label}
        </button>
      })}
    </div>
    <p>{status(slot) !== 'Healthy' ? 'Only new hazards can interrupt this incident.' : 'Select a fault to simulate an incident.'} No hardware is connected.</p>
    <div className="batch">
      <button disabled={!count} onClick={() => send('seed')}>Seed messy faults</button>
      <p role="status">{count ? `Add ${count} mixed Hindi and English reports to empty slots.` : 'All demo slots are occupied. Reset to start again.'}</p>
    </div>
  </section>
}

function Partner({ slot }) {
  const prompt = { warning: 'isolation', slot: slot.number, hazard: slot.fault }
  return <section className={'partner ' + status(slot)} lang="hi">
    <h3>{slot.isolated ? <ShieldAlert size={20} /> : <MessageSquareText size={18} />}पार्टनर के लिए संदेश <span>डेमो</span></h3>
    {slot.isolated ? <>
      <p>{warningText(prompt)}</p>
      <WarningPlayer prompt={prompt} />
    </> : <p>{slot.fault ? faults[slot.fault].hi : 'सब ठीक है।'}{' '}
      {slot.incident ? 'टीम को सूचना मिल गई है। कृपया इंतज़ार करें।' : 'इस स्लॉट में कोई खराबी नहीं मिली।'}
    </p>}
  </section>
}

function Timeline({ slot }) {
  const [expanded, setExpanded] = useState(false)
  const { incident } = slot
  const events = []
  for (const event of incident?.history ?? []) {
    const { state, at, symptoms, transcript } = event
    const title = stageLabel(event)
    if (state === 'Reported') {
      events.push([CircleAlert, title, symptoms + ' in slot ' + two(slot.number), at, transcript])
    } else if (state === 'Safety' && event.hazard) {
      events.push([ShieldAlert, title, symptoms + ' · Slot ' + two(slot.number) + ' isolated', at, transcript])
      events.push([BellRing, 'Ops alerted', event.detail ?? 'Remote fix blocked', at])
    } else if (state === 'Safety') {
      events.push([ShieldCheck, title, 'No hazard detected', at])
    } else if (event.diagnosis) {
      const { hypothesis, confidence, evidence } = event.diagnosis
      events.push([Activity, title, hypothesis + ' · ' + confidence + ' confidence · ' + sampleText(evidence), at])
    } else if (event.check) {
      const result = state === 'RemoteFix' ? 'Fault persists' : title
      events.push([Activity, 'Recheck ' + event.check + ' · ' + result, sampleText(event.sample), at])
    } else {
      const detail = event.detail ?? (state === 'Escalated' ? 'Awaiting dispatch approval' : 'Simulated incident stage')
      events.push([Activity, title, detail, at])
    }
  }
  const visibleEvents = expanded ? events : events.slice(-3)
  return <section className="timeline">
    <h3><ListTree size={19} />Incident timeline</h3>
    {!incident && <div className="empty"><CircleCheck />No active incident for this slot</div>}
    {events.length > 3 && <button className="history" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Hide earlier events' : 'Show earlier events (' + (events.length - 3) + ')'}
    </button>}
    <ol>
      {visibleEvents.map(([Icon, title, detail, at, transcript], i) =>
        <li key={i} className={i === visibleEvents.length - 1 ? status(slot) : ''}>
          <span className="node"><Icon size={16} /></span>
          <div><b>{title}</b><small>{detail}</small>{transcript && <small lang="hi">“{transcript}”</small>}</div>
          <time>{clock(at)}</time>
        </li>)}
    </ol>
  </section>
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

function LostSwaps({ incident, now }) {
  const estimate = lostSwapEstimate(incident, now)
  if (!estimate) return null
  const seconds = Math.floor(estimate.downtimeMs / 1000)
  return <div className="lost-swaps">
    <div className="pair">
      <span>Lost-swap estimate</span>
      <strong>{inr.format(estimate.rupees)}</strong>
    </div>
    <small>
      {Math.floor(seconds / 60)}m {two(seconds % 60)}s {incident.state === 'Closed' ? 'total downtime' : 'down'}
      {' · '}{swapRates.swapsPerHour} swaps/hr × ₹{swapRates.rupeesPerSwap}/swap
    </small>
  </div>
}

function SlotBank({ station, slot, select }) {
  return <div className="slot-bank" role="radiogroup" aria-label={station.name + ' slots'}>
    {station.slots.map(item => {
      const health = status(item)
      const label = 'Slot ' + two(item.number) + ' · ' + health
      const Icon = filters[health]
      return <label key={item.number} className={health} title={label}>
        <input type="radio" name="station-slot" value={item.number} checked={slot === item}
          aria-label={label} onChange={() => select(item.number)} />
        {health === 'Healthy' ? <i /> : <Icon size={14} />}
        {two(item.number)}
      </label>
    })}
  </div>
}

function Details({ sms, context, board, station, slot, select, now, send, showRoute, back, focusRef }) {
  const measures = [
    [Thermometer, 'Temp', slot.temperature, '°C', slot.temperature > 60],
    [Zap, 'Voltage', slot.voltage.toFixed(1), 'V', slot.voltage < 52],
    [Gauge, 'Current', slot.current.toFixed(1), 'A', slot.current === 0],
    [TriangleAlert, 'Error code', slot.code ?? 'None', '', slot.code],
  ]
  return <aside className="panel details" tabIndex={-1} ref={focusRef} aria-label="Station details">
    <button className="back" onClick={back}><ArrowLeft size={16} />Station overview</button>
    <div className="detail-heading">
      <div className="pair"><h2>{station.name}</h2><Health value={status(slot)} /></div>
      <div className="location"><MapPin size={15} />{station.id} <span>·</span> Slot {two(slot.number)} <span>·</span> Simulated</div>
      <SlotBank {...{ station, slot, select }} />
      {slot.isolated && <div className="isolation"><ShieldAlert size={17} />{faults[slot.fault].label} · Slot isolated</div>}
    </div>
    {!slot.incident?.diagnosis && <Partner key={[context, station.id, slot.number, slot.fault].join('|')} slot={slot} />}
    <Station3D station={station} slot={slot} />
    <section className="telemetry">
      <h3><Activity size={19} />Slot telemetry</h3>
      <dl>{measures.map(([Icon, key, value, unit, affected]) =>
        <div key={key} className={key === 'Error code' ? 'error-code' : undefined}>
          <dt><Icon size={15} />{key}</dt>
          <dd className={affected ? status(slot) : ''}>
            {value}{unit && <span>{unit}</span>}
            {key === 'Error code' && slot.fault && <span> · {faults[slot.fault].label}</span>}
          </dd>
        </div>)}</dl>
      <LostSwaps incident={slot.incident} now={now} />
    </section>
    {slot.incident?.diagnosis && <Guide {...{ slot, send }} />}
    {slot.incident && <Recovery key={station.id + slot.number} {...{ board, station, incident: slot.incident, send, clock, showRoute }} />}
    <Timeline key={station.id + slot.number + slot.incident?.history[0].at} slot={slot} />
    {slot.incident && <Sms key={[context, station.id, slot.number, slot.fault, slot.incident.history.length].join('|')} {...{ slot, sms }} />}
  </aside>
}

export default function Board() {
  const [board, dispatch] = useReducer(reducer, undefined, createBoard)
  const [stationId, setStation] = useState('DL-002')
  const [slotNumber, select] = useState(3)
  const [draft, setDraft] = useState('')
  const [view, setView] = useState('Ops board')
  const [mode, setMode] = useState('grid')
  const [filter, setFilter] = useState('All')
  const [tick, setTick] = useState(start)
  const [resetKey, resetClock] = useState(0)
  const sms = useSms()
  const history = useHistory(board, resetKey, view === 'Incidents')
  const details = useRef(null)
  const overview = useRef(null)
  const dialog = useRef(null)
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1000), 1000)
    return () => clearInterval(timer)
  }, [resetKey])

  const station = board.find(s => s.id === stationId)
  const slot = station.slots[slotNumber - 1]
  const incidents = board.flatMap(station => station.slots.filter(s => s.incident)
    .map(slot => ({ station, slot })))
    .sort((a, b) => b.slot.incident.history.at(-1).at - a.slot.incident.history.at(-1).at)

  // A completed telemetry window advances the whole simulator by two minutes.
  const now = Math.max(tick, incidents[0]?.slot.incident.history.at(-1).at ?? start)
  useEffect(() => {
    if (now > tick) setTick(now)
  }, [now, tick])

  function choose(target, item, focus = true) {
    if (mode === 'route' && target !== station) setMode('map')
    setStation(target.id)
    select(item.number)
    if (view !== 'Ops board') {
      setView('Ops board')
      setFilter('All')
    }
    if (focus && (view !== 'Ops board' || window.matchMedia('(max-width: 960px)').matches)) {
      requestAnimationFrame(() => {
        details.current.focus({ preventScroll: true })
        details.current.scrollIntoView({ block: 'start' })
      })
    }
  }
  function showRoute() {
    setFilter('All')
    setView('Ops board')
    setMode('route')
    requestAnimationFrame(() => {
      overview.current.focus({ preventScroll: true })
      overview.current.scrollIntoView({ block: 'start' })
    })
  }
  function send(type, data) {
    dispatch({ ...data, type, incident: slot.incident, at: now, stationId, slot: slotNumber })
    if (type === 'seed') {
      const first = availableReports(board)[0]
      if (!first) return
      const target = board.find(s => s.id === first.stationId)
      setFilter('All')
      setMode('grid')
      choose(target, target.slots[first.slot - 1])
    }
    if (type === 'inject') {
      setFilter('All')
      choose(station, slot)
    }
  }
  function reset() {
    setDraft('')
    dispatch({ type: 'reset' })
    setView('Ops board')
    setMode('grid')
    setStation('DL-002')
    select(3)
    setFilter('All')
    resetClock(k => k + 1)
    setTick(start)
    dialog.current.close()
  }
  return <>
    <a className="skip" href="#workspace">Skip to main content</a>
    <header><div className="wrap bar">
      <div className="brand" translate="no"><span><BatteryCharging size={27} strokeWidth={2.4} /></span>Station Saathi</div>
      <nav>
        {['Ops board', 'Incidents', intakeView].map(name => <button key={name} lang={name === intakeView ? 'hi' : 'en'} onClick={() => setView(name)}
          aria-current={name === view ? 'page' : undefined}>
          {name === 'Ops board' ? <LayoutGrid size={17} /> : name === 'Incidents' ? <BellRing size={17} /> : <Mic size={17} />}
          {name}{name === 'Incidents' && <span>{incidents.length}</span>}
        </button>)}
      </nav>
      <div className="utilities">
        <span className="mode"><Radio size={16} />Simulator</span>
        <span className="clock"><Clock3 size={15} />{clock(now)} IST</span>
        <button className="reset" aria-label="Reset simulation" onClick={() => dialog.current.showModal()}>
          <RotateCcw size={16} /><span>Reset</span>
        </button>
      </div>
    </div></header>
    <main id="workspace" className="wrap" tabIndex={-1}>
      {view === intakeView ? <Intake board={board} text={draft} setText={setDraft} onReport={(transcript, target, item) => {
        setDraft('')
        dispatch({ type: 'report', at: now, transcript })
        choose(target, item)
      }} /> : <>
        <div className="workspace" ref={overview} tabIndex={-1}>
          {view === 'Ops board' ? <StationOverview {...{ board, selected: station, slot, choose, filter, setFilter, setMode }}
            mode={mode === 'route' && !activeJob(slot.incident) ? 'map' : mode} />
            : <IncidentList selectedSlot={slot} {...{ incidents, choose, history }} />}
          <Injector {...{ board, station, slot, select, send }} />
        </div>
        <Details sms={sms} context={view + resetKey} {...{ board, station, slot, select, now, send, showRoute }} focusRef={details} back={() => { setView('Ops board'); overview.current.focus({ preventScroll: true }); window.scrollTo(0, 0) }} />
        <div role="status" className="sr-only">{station.name} slot {slotNumber}, {status(slot)}. {slot.incident?.symptoms} {slot.incident?.state}. {slot.isolated && 'Slot isolated. Ops alerted.'}</div>
      </>}
    </main>
    <dialog ref={dialog} aria-labelledby="confirm">
      <h2 id="confirm">Reset simulation?</h2>
      <p>This restores the original simulated incidents. Saved incident history stays available.</p>
      <div><button onClick={() => dialog.current.close()}>Cancel</button><button onClick={reset}>Reset simulation</button></div>
    </dialog>
  </>
}
