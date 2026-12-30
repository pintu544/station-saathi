// All names identify localities only. IDs, temperatures and faults are fictional.
export const start = Date.parse('2026-12-30T14:32:00+05:30')
export const stations = [
  ['DL-001', 'Karol Bagh', 32],
  ['DL-002', 'Lajpat Nagar', 34],
  ['DL-003', 'Dwarka', 31],
  ['DL-004', 'Rohini', 33],
  ['DL-005', 'Saket', 30],
  ['DL-006', 'Nehru Place', 35],
  ['DL-007', 'Janakpuri', 32],
  ['DL-008', 'Mayur Vihar', 33],
  ['DL-009', 'Vasant Kunj', 31],
]

export const initialFaults = [
  { stationId: 'DL-006', slot: 5, fault: 'current', at: start - 720000 },
  { stationId: 'DL-001', slot: 2, fault: 'voltage', at: start - 480000 },
  { stationId: 'DL-002', slot: 3, fault: 'heat', at: start - 120000 },
]

// Simulated Delhi stops [latitude, longitude, direction to technician in degrees
// clockwise from east on the map]. A dispatch uses its own roster distance.
export const locations = {
  'DL-001': [28.651, 77.19, 40],
  'DL-002': [28.573, 77.236, 155],
  'DL-003': [28.589, 77.042, 35],
  'DL-004': [28.735, 77.105, 55],
  'DL-005': [28.524, 77.206, 55],
  'DL-006': [28.547, 77.256, 25],
  'DL-007': [28.621, 77.085, 15],
  'DL-008': [28.608, 77.303, 170],
  'DL-009': [28.528, 77.151, 130],
}

// Illustrative assumptions for one unavailable slot, never measured revenue.
export const swapRates = { swapsPerHour: 6, rupeesPerSwap: 100 }

// Repeatable demo batch. Each transcript identifies one slot, relative to simulator start.
// Only empty slots are seeded. Reset restores the original board.
export const messyReports = [
  'भैया, द्वारका स्लॉट ३ में चार्ज नहीं हो रहा, धुआँ भी आ रहा है!',
  'DL-004 / slot #6 ... voltage low AGAIN, please check',
  'साकेत, स्लॉट दो — करंट नहीं आ रहा है।',
  'Janakpuri slot 5, battery phool gayi hai!!',
  'DL-008 slot 1 ... not charging, no smoke.',
]
