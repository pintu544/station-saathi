import { diagnose, guidance, readings, recovered } from './playbooks.js'
import { draft, tasks } from './dispatch.js'
import { isPhoto } from './photos.js'
import { isHazard } from './hazards.js'
export { isHazard }

const route = {
  Reported: 'Safety',
  Safety: 'Diagnosing',
  Diagnosing: 'RemoteFix',
  RemoteFix: 'Escalated',
  Reopened: 'Safety',
}

export function report({ stationId, slot, symptoms, at, transcript }) {
  if (!stationId || !Number.isInteger(slot) || slot < 1 || !symptoms?.trim() || !Number.isFinite(at)) {
    throw new Error('Invalid incident report')
  }
  return {
    stationId, slot, symptoms,
    hazard: isHazard(symptoms),
    state: 'Reported',
    history: [{ state: 'Reported', at, symptoms, transcript }],
  }
}

// New hazard signals interrupt any open stage. A routine fault cannot clear a hold.
export function safetyInterrupt(incident, symptoms, at, transcript) {
  if (incident.state === 'Closed' || !isHazard(symptoms)) throw new Error('Invalid safety interrupt')
  return record({ ...incident, symptoms, hazard: true, diagnosis: null,
    job: null, verification: null }, 'Safety', at, transcript,
    incident.job ? { detail: 'Job cancelled · ' + incident.job.name } : undefined)
}

function record(incident, state, at, transcript, details) {
  if (!Number.isFinite(at) || at < incident.history.at(-1).at) throw new Error('Invalid event time')
  const event = { state, at, symptoms: incident.symptoms, hazard: incident.hazard, ...details }
  if (transcript) event.transcript = transcript
  return { ...incident, state, history: [...incident.history, event] }
}

// Generic transitions end at escalation. Only dedicated actions can assign, verify or close.
export function nextState(incident) {
  if (incident.hazard && incident.state !== 'Reported') return null
  return Object.hasOwn(route, incident.state) ? route[incident.state] : null
}

export function transition(incident, state, at) {
  if (!state || state !== nextState(incident)) throw new Error('Transition blocked')
  return record(incident, state, at)
}

export function jobReady(job) {
  return job && tasks.every(task => job.done.includes(task)) &&
    isPhoto(job.before) && isPhoto(job.after) && job.before.file !== job.after.file
}

export function fieldAction(board, incident, action) {
  const { type, at, technician, task, checked, kind, photo } = action
  if (incident.hazard) return incident
  if (type === 'approve') {
    const proposal = draft(board, incident)
    const person = proposal?.roster.find(p => p.id === technician && !p.blocker)
    if (!person) return incident
    const { id, name, distance } = person
    const job = { id, name, distance, part: proposal.part, skill: proposal.skill, done: [] }
    return record({ ...incident, job }, 'OnSite', at, undefined, {
      detail: 'Dispatch approved · ' + name + ' · ' + job.part,
    })
  }
  const { job } = incident
  if (incident.state !== 'OnSite' || !job) return incident
  if (type === 'task' && tasks.includes(task) && typeof checked === 'boolean') {
    const done = job.done.filter(item => item !== task)
    if (checked) done.push(task)
    return { ...incident, job: { ...job, done } }
  }
  if (type === 'photo' && ['before', 'after'].includes(kind) && (photo === null || isPhoto(photo))) {
    if (photo && photo.file === job[kind === 'before' ? 'after' : 'before']?.file) return incident
    return { ...incident, job: { ...job, [kind]: photo } }
  }
  if (type === 'complete' && jobReady(job)) {
    return record({ ...incident, verification: {} }, 'Verifying', at, undefined, {
      detail: 'Job completed · Checklist and both photos received',
    })
  }
  return incident
}

export function assess(slot) {
  const diagnosis = diagnose(slot)
  if (!diagnosis || slot.incident.state !== 'Diagnosing') throw new Error('Diagnosis blocked')
  const history = slot.incident.history.slice()
  history[history.length - 1] = { ...history.at(-1), diagnosis }
  const incident = { ...slot.incident, history, diagnosis, checkCount: 0 }
  return diagnosis.id ? incident : record(incident, 'Escalated', incident.history.at(-1).at)
}

export function recordCheck(slot, sample, at) {
  const step = guidance(slot)
  if (!step || slot.incident.state !== 'RemoteFix') throw new Error('Check blocked')
  const checkCount = step.index + 1
  const incident = { ...slot.incident, checkCount }
  const stillMatches = diagnose({ ...slot, ...sample })?.id === incident.diagnosis.id
  const state = recovered(sample) ? 'Verifying'
    : stillMatches && checkCount < step.total ? 'RemoteFix' : 'Escalated'
  if (state === 'Verifying') incident.verification = {}
  return record(incident, state, at, undefined, { check: checkCount, sample: readings(sample) })
}

function healthyWindow(samples) {
  return Array.isArray(samples) && samples.length === 3 &&
    [0, 1, 2].every(i => recovered(samples[i]) && Number.isFinite(samples[i].at) &&
      samples[i].at === samples[0].at + i * 60000)
}

export function checks(incident) {
  const { job, verification: proof } = incident
  const recorded = key => !!proof && Object.hasOwn(proof, key) && Number.isFinite(proof[key])
  return {
    healthyWindow: !!proof && Object.hasOwn(proof, 'samples') && healthyWindow(proof.samples),
    testSwap: recorded('swapAt'),
    photo: job ? jobReady(job) : !!proof && Object.hasOwn(proof, 'recovery') && isPhoto(proof.recovery),
    partnerVoice: recorded('partnerAt'),
  }
}

export function verify(slot, action, baseline) {
  const { incident } = slot
  const { job, verification: proof } = incident
  if (incident.state !== 'Verifying' || incident.hazard || slot.isolated || !proof) return incident
  const { type, at } = action
  const passed = checks(incident)
  function reopen(detail) {
    return record({ ...incident, job: null, verification: null }, 'Reopened', at, undefined, { detail })
  }
  function save(update, detail, time = at) {
    return record({ ...incident, verification: { ...proof, ...update } }, 'Verifying', time, undefined, { detail })
  }
  switch (type) {
    case 'photo':
      if (job || action.kind !== 'recovery' || !(action.photo === null || isPhoto(action.photo))) return incident
      return { ...incident, verification: { ...proof, recovery: action.photo } }
    case 'window': {
      if (passed.healthyWindow) return incident
      const samples = [slot, baseline, baseline].map((sample, minute) =>
        ({ ...readings(sample), at: at + minute * 60000 }))
      if (!healthyWindow(samples)) return reopen('Telemetry outside the healthy range')
      return save({ samples }, 'Three healthy readings over two simulated minutes', samples[2].at)
    }
    case 'passSwap':
      return passed.testSwap ? incident : save({ swapAt: at }, 'Simulated test swap passed')
    case 'failSwap':
      return reopen('Simulated test swap failed')
    case 'partner':
      if (typeof action.checked !== 'boolean' || action.checked === passed.partnerVoice) return incident
      return save({ partnerAt: action.checked ? at : null },
        action.checked ? 'Partner confirmed recovery verbally' : 'Partner confirmation removed')
    case 'decline':
      return reopen('Partner did not confirm recovery')
    case 'close': {
      if (!Object.values(passed).every(Boolean)) return incident
      const finalSample = { ...readings(slot), at }
      if (!recovered(finalSample)) return reopen('Telemetry changed before closure')
      return record({ ...incident, verification: { ...proof, finalSample } }, 'Closed', at, undefined, {
        detail: job ? 'On-site repair verified · ' + job.name : 'Remote recovery verified',
      })
    }
    default:
      return incident
  }
}
