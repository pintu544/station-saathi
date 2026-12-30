import { initialFaults, stations, start } from '../fixtures/stations.js'
import { faults } from './simulator.js'

const earliest = Math.min(...initialFaults.map(fault => fault.at))
const latest = start + 366 * 86400000
const stages = ['Safety', 'Diagnosing', 'RemoteFix', 'Escalated', 'OnSite', 'Verifying', 'Reopened', 'Closed']
const labels = Object.values(faults).map(fault => fault.label)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function summary(incident, id) {
  const { stationId, slot, symptoms, state, history } = incident
  return { id, stationId, slot, symptoms, state, openedAt: history[0].at,
    updatedAt: history.at(-1).at, revision: history.length }
}

export function validSummary(row) {
  if (!row || Object.keys(row).length !== 8) return false
  const { id, revision } = row
  return typeof id === 'string' && uuid.test(id) && validRecord(row) &&
    Number.isInteger(revision) && revision >= (row.state === 'Closed' ? 10 : 2) && revision <= 2147483647
}

export function validRecord(row) {
  if (!row) return false
  const { stationId, slot, symptoms, state, openedAt, updatedAt } = row
  const parts = typeof symptoms === 'string' ? symptoms.split(', ') : []
  const hazard = parts.some(label => ['Smoke', 'Overheating', 'Swelling'].includes(label))
  return stations.some(([code]) => code === stationId) &&
    Number.isInteger(slot) && slot >= 1 && slot <= 8 &&
    parts.length > 0 && parts.length === new Set(parts).size && parts.every(label => labels.includes(label)) &&
    stages.includes(state) && (!hazard || state === 'Safety') &&
    Number.isSafeInteger(openedAt) && openedAt >= earliest &&
    Number.isSafeInteger(updatedAt) && updatedAt >= openedAt && updatedAt <= latest &&
    (state !== 'Closed' || updatedAt >= Math.max(start, openedAt) + 120000)
}

export function localHistory(incidents) {
  const closed = incidents.filter(row => row.state === 'Closed')
  const total = closed.reduce((sum, row) => sum + (row.updatedAt - row.openedAt), 0)
  return { incidents, closed: closed.length, mttrMs: closed.length ? Math.round(total / closed.length) : null }
}
