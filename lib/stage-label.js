const stages = {
  Reported: 'Fault reported', Diagnosing: 'Diagnosing',
  RemoteFix: 'Remote fix', Escalated: 'Escalated', OnSite: 'On site',
  Verifying: 'Verifying', Reopened: 'Reopened', Closed: 'Closed',
}

export function stageLabel({ state, hazard }) {
  if (state === 'Safety') return hazard ? 'Safety gate triggered' : 'Safety check passed'
  return stages[state]
}
