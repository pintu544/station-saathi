import { swapRates } from '../fixtures/stations.js'

export function lostSwapEstimate(incident, now, rates = swapRates) {
  if (!incident) return null
  const end = incident.state === 'Closed' ? incident.history.at(-1).at : now
  const downtimeMs = Math.max(0, end - incident.history[0].at)
  const rupeesPerHour = rates.swapsPerHour * rates.rupeesPerSwap
  return { downtimeMs, rupees: downtimeMs * rupeesPerHour / 3600000 }
}
