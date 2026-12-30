import { faults } from './simulator.js'

export const intakeWarning = 'इस स्लॉट का इस्तेमाल न करें। इससे दूर रहें।'

export function warningText(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const { warning, slot, hazard } = input
  const count = Object.keys(input).length
  if (warning === 'intake' && count === 1) return intakeWarning
  if (warning !== 'isolation' || count !== 3 || !Number.isInteger(slot) || slot < 1 || slot > 8 ||
      !['heat', 'smoke', 'swelling'].includes(hazard)) return null
  return faults[hazard].hi + ' स्लॉट ' + String(slot).padStart(2, '0') +
    ' का इस्तेमाल न करें। इससे दूर रहें। टीम को सूचना दे दी गई है।'
}
