import { parseReport } from './intake.js'
import { stations, initialFaults, messyReports, start } from '../fixtures/stations.js'
import { guidance, readings } from './playbooks.js'
import { fieldAction, verify, assess, checks, recordCheck, report, safetyInterrupt, transition, nextState, isHazard } from './incident.js'

export const faults = {
  heat: { label: 'Overheating', code: 'E-101', temperature: 68, hi: 'बैटरी बहुत गर्म है।' },
  smoke: { label: 'Smoke', code: 'E-102', temperature: 61, hi: 'धुआँ दिखा है।' },
  swelling: { label: 'Swelling', code: 'E-103', hi: 'बैटरी फूल गई है।' },
  voltage: { label: 'Low voltage', code: 'E-201', voltage: 39.2, hi: 'वोल्टेज कम है।' },
  current: { label: 'No current', code: 'E-202', current: 0, hi: 'करंट नहीं आ रहा है।' },
}

export function status(slot) {
  if (!slot.incident || slot.incident.state === 'Closed') return 'Healthy'
  return slot.incident.hazard ? 'Critical' : 'Warning'
}

export function prioritySlot(station) {
  return station.slots.find(s => status(s) === 'Critical') ??
    station.slots.find(s => status(s) === 'Warning') ?? station.slots[0]
}

function healthySlot(index, i) {
  const temp = stations[index][2] + (i % 3)
  // Deterministic sample history. Never sourced from equipment.
  const samples = Array.from({ length: 24 }, (_, t) =>
    temp + Math.sin(t * (0.51 + index * 0.03) + index) * 0.75 +
    Math.cos(t * 1.64 + index * 3) * 0.43 + Math.sin(t * 4.36 + index) * 0.38)
  samples.push(temp)
  return {
    number: i + 1, temperature: temp, samples, code: null, incident: null,
    voltage: 52 + (index % 6) / 10, current: 12 + ((index + i) % 8) / 10,
  }
}

export function createBoard() {
  const board = stations.map(([id, name], index) => ({
    id, name,
    slots: Array.from({ length: 8 }, (_, i) => healthySlot(index, i)),
  }))
  return initialFaults.reduce(inject, board)
}

function updateSlot(board, stationId, number, update) {
  const station = board.find(s => s.id === stationId)
  const slot = station?.slots.find(s => s.number === number)
  if (!slot) throw new Error('Unknown station or slot')
  const changed = update(slot)
  if (changed === slot) return board
  return board.map(s => s === station
    ? { ...s, slots: s.slots.map(item => item === slot ? changed : item) }
    : s)
}

export function canInject(slot, fault) {
  if (!Object.hasOwn(faults, fault)) return false
  return status(slot) === 'Healthy' || (isHazard(faults[fault].label) && slot.fault !== fault)
}

// An already active hazard must not hide a new one later in the report.
export function reportFault(slot, symptoms) {
  return symptoms.find(key => canInject(slot, key))
}

export function inject(board, { stationId, slot, fault, at }) {
  return applyFault(board, { stationId, slot, fault, at })
}

function applyFault(board, { stationId, slot, fault, at, transcript, symptoms = faults[fault]?.label }) {
  return updateSlot(board, stationId, slot, current => {
    if (!canInject(current, fault)) throw new Error('Fault blocked')
    const { code, temperature, voltage, current: amps } = faults[fault]
    if (current.incident?.state === 'Closed') {
      current = healthySlot(stations.findIndex(([id]) => id === stationId), slot - 1)
    }
    let incident
    if (current.incident) {
      incident = safetyInterrupt(current.incident, symptoms, at, transcript)
    } else {
      incident = transition(report({ stationId, slot, symptoms, at, transcript }), 'Safety', at)
      if (!incident.hazard) incident = transition(incident, 'Diagnosing', at)
    }
    const temp = temperature ?? current.temperature
    const samples = temperature
      ? [...current.samples.slice(8), ...[.12, .28, .21, .48, .72, .63, .92, 1]
          .map(f => current.temperature + f * (temp - current.temperature))]
      : [...current.samples.slice(1), temp]
    const changed = {
      ...current, incident, fault, code, temperature: temp,
      samples,
      voltage: voltage ?? current.voltage,
      current: incident.hazard ? 0 : amps ?? current.current,
      isolated: incident.hazard, opsAlert: incident.hazard,
    }
    if (!incident.hazard) changed.incident = assess(changed)
    return changed
  })
}

function recheck(board, { stationId, slot, at }) {
  return updateSlot(board, stationId, slot, current => {
    const { id } = current.incident.diagnosis
    const baseline = healthySlot(stations.findIndex(([id]) => id === stationId), slot - 1)
    // Low voltage improves over two polls. No current persists despite a fresh voltage reading.
    const sample = readings(current)
    if (id === 'voltage') {
      sample.voltage = current.incident.checkCount === 0 ? 46.5 : baseline.voltage
      if (sample.voltage === baseline.voltage) sample.code = null
    } else {
      sample.voltage = Number((baseline.voltage + (current.incident.checkCount + 1) / 10).toFixed(1))
    }
    return {
      ...current, ...sample, fault: sample.code ? current.fault : null,
      samples: [...current.samples.slice(1), sample.temperature],
      incident: recordCheck(current, sample, at),
    }
  })
}

export function simulateStep(board, { stationId, slot, at }) {
  return updateSlot(board, stationId, slot, current => {
    const incident = current.incident
    if (!incident) throw new Error('No incident')
    if (incident.state === 'RemoteFix' || (incident.state === 'Diagnosing' && !guidance(current))) {
      throw new Error('Guided action required')
    }
    const changed = { ...current, incident: transition(incident, nextState(incident), at) }
    if (changed.incident.state === 'Diagnosing') changed.incident = assess(changed)
    return changed
  })
}

const batch = messyReports.map(transcript => ({ transcript, ...parseReport(transcript) }))

export function availableReports(board) {
  return batch.filter(({ stationId, slot }) =>
    board.find(s => s.id === stationId)?.slots[slot - 1]?.incident === null)
}

export function reducer(board, action) {
  if (action.type === 'seed') {
    if (!Number.isFinite(action.at) || action.at < start) return board
    return availableReports(board).reduce((next, { transcript }) =>
      reducer(next, { type: 'report', at: action.at, transcript }), board)
  }
  // A queued UI action can outlive its enabled button.
  const slot = board.find(s => s.id === action.stationId)?.slots[action.slot - 1]
  if (action.type === 'inject' && (!slot || !Number.isInteger(action.slot) || !canInject(slot, action.fault) ||
      !Number.isFinite(action.at) || action.at < slot.incident?.history.at(-1).at)) return board
  if (['step', 'check', 'escalate', 'approve', 'task', 'photo', 'complete',
    'window', 'passSwap', 'failSwap', 'partner', 'decline', 'close'].includes(action.type)) {
    const incident = slot?.incident
    if (!Number.isInteger(action.slot) || !incident || incident.hazard || slot.isolated || action.incident !== incident ||
        !Number.isFinite(action.at) || action.at < incident.history.at(-1).at) return board
    if (!['step', 'check', 'escalate'].includes(action.type)) {
      const baseline = healthySlot(stations.findIndex(([id]) => id === action.stationId), action.slot - 1)
      let updated = incident.state === 'Verifying'
        ? verify(slot, action, baseline) : fieldAction(board, incident, action)
      if (updated === incident) return board
      if (updated.state === 'Verifying') {
        const { healthyWindow, testSwap, photo, partnerVoice } = checks(updated)
        if (!healthyWindow && testSwap && photo && partnerVoice) {
          updated = verify({ ...slot, incident: updated }, { type: 'window', at: action.at }, baseline)
        }
      }
      return updateSlot(board, action.stationId, action.slot, current =>
        ({ ...(action.type === 'complete' ? baseline : current), incident: updated }))
    }
    if (!nextState(incident)) return board
    if (incident.state === 'RemoteFix') {
      if (action.type === 'check' && guidance(slot)) return recheck(board, action)
      if (action.type === 'escalate') return updateSlot(board, action.stationId, action.slot, current =>
        ({ ...current, incident: transition(incident, 'Escalated', action.at) }))
      return board
    }
    if (action.type !== 'step' || (incident.state === 'Diagnosing' && !guidance(slot))) return board
    return simulateStep(board, action)
  }
  switch (action.type) {
    case 'report': {
      const { stationId, slot, symptoms } = parseReport(action.transcript)
      const target = board.find(s => s.id === stationId)?.slots[slot - 1]
      const fault = target && reportFault(target, symptoms)
      if (!fault || !Number.isFinite(action.at) || action.at < target.incident?.history.at(-1).at) return board
      return applyFault(board, {
        stationId, slot, fault, at: action.at, transcript: action.transcript,
        symptoms: symptoms.map(key => faults[key].label).join(', '),
      })
    }
    case 'inject': return inject(board, action)
    case 'reset': return createBoard()
    default: throw new Error('Unknown action')
  }
}

export { start }
