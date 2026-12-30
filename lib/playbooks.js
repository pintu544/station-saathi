// Simulator controls only. No provider output, transcript or hardware procedures.
const playbooks = {
  voltage: {
    hypothesis: 'Temporary voltage drop',
    steps: ['सिम्युलेटर से वोल्टेज की नई रीडिंग लें।', 'अगली रीडिंग में देखें कि वोल्टेज सामान्य हुआ या नहीं।'],
  },
  current: {
    hypothesis: 'Charging session stalled',
    steps: ['सिम्युलेटर से करंट की नई रीडिंग लें।', 'अगली रीडिंग में देखें कि करंट वापस आया या नहीं।'],
  },
}

export function readings({ code, voltage, current, temperature }) {
  return { code, voltage, current, temperature }
}

// These ranges describe only the fictional slots in fixtures/stations.js.
function validSample(slot) {
  return [slot.voltage, slot.current, slot.temperature].every(Number.isFinite) &&
    slot.temperature >= 30 && slot.temperature <= 37
}

export function recovered(slot) {
  return validSample(slot) && slot.code === null &&
    slot.voltage >= 52 && slot.voltage < 53 && slot.current >= 12 && slot.current < 13
}

export function diagnose(slot) {
  if (!slot.incident || slot.incident.hazard || slot.isolated) return null
  const evidence = readings(slot)
  if (validSample(slot)) {
    const voltage = slot.code === 'E-201' && slot.voltage > 0 && slot.voltage < 52 &&
      slot.current >= 12 && slot.current < 13
    const current = slot.code === 'E-202' && slot.current === 0 &&
      slot.voltage >= 52 && slot.voltage < 53
    if (voltage || current) {
      const id = voltage ? 'voltage' : 'current'
      return { id, hypothesis: playbooks[id].hypothesis, confidence: 'High', evidence }
    }
  }
  return { id: null, hypothesis: 'No matching fault pattern', confidence: 'Low', evidence }
}

export function guidance(slot) {
  const incident = slot.incident
  if (!incident || !['Diagnosing', 'RemoteFix'].includes(incident.state)) return null
  const diagnosis = diagnose(slot)
  if (!diagnosis?.id || diagnosis.id !== incident.diagnosis?.id) return null
  const steps = playbooks[diagnosis.id].steps
  const index = incident.checkCount
  if (!Number.isInteger(index) || index < 0 || index >= steps.length) return null
  return { index, total: steps.length, text: steps[index] }
}
