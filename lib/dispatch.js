import { technicians, requirements } from '../fixtures/technicians.js'
import { stations } from '../fixtures/stations.js'

export const tasks = ['Confirm station and slot', 'Match the part to the fault', 'Complete simulated repair']

export function originalFault(incident) {
  // Reassessment after a failed swap may have no live error code.
  return incident.history.find(event => event.diagnosis?.id)?.diagnosis
}

export function draft(board, incident) {
  const fault = originalFault(incident)
  const requirement = requirements[fault?.id]
  const index = stations.findIndex(([id]) => id === incident.stationId)
  if (!requirement || index < 0 || incident.hazard || incident.state !== 'Escalated') return null

  const busy = new Set()
  for (const station of board) {
    for (const { incident: other } of station.slots) {
      if (other?.job && ['OnSite', 'Verifying'].includes(other.state)) busy.add(other.job.id)
    }
  }
  const roster = technicians.map(({ id, name, skills, parts, offDuty, km }) => {
    const blocker = offDuty ? 'Off duty' : busy.has(id) ? 'Assigned'
      : !skills.includes(requirement.skill) ? 'Skill mismatch'
      : !parts.includes(requirement.part) ? 'Part missing' : null
    return { id, name, blocker, distance: km[index] }
  }).sort((a, b) => a.distance - b.distance)
  return { ...requirement, roster, recommended: roster.find(person => !person.blocker) }
}

export function closureReport(incident) {
  if (incident.state !== 'Closed') return null
  const { history, job, verification, stationId, slot } = incident
  return {
    stationId, slot, fault: history[0].symptoms, code: originalFault(incident).evidence.code,
    resolution: job ? 'On-site repair · ' + job.name + ' · ' + job.part : 'Remote recovery',
    reportedAt: history[0].at, closedAt: history.at(-1).at,
    finalSample: verification.finalSample, samples: verification.samples, swapAt: verification.swapAt, partnerAt: verification.partnerAt,
    photos: job ? { before: job.before, after: job.after } : { recovery: verification.recovery },
  }
}
