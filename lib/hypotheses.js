// The model can order these labels. Only playbooks.js provides actions.
export const hypotheses = {
  voltage: {
    dip: 'Temporary voltage drop',
    supply: 'Unstable supply voltage',
    sensor: 'Voltage sensor error',
  },
  current: {
    stalled: 'Charging session stalled',
    connection: 'Interrupted charging connection',
    sensor: 'Current sensor error',
  },
}

export function validRanking(id, ranking) {
  return Array.isArray(ranking) && ranking.length === Object.keys(hypotheses[id]).length &&
    new Set(ranking).size === ranking.length &&
    ranking.every(key => typeof key === 'string' && Object.hasOwn(hypotheses[id], key))
}
