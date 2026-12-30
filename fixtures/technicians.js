// Fictional roster at the station fixture start time. Kilometres follow station ID order.
export const requirements = {
  voltage: { skill: 'Voltage diagnosis', part: 'Sensor kit' },
  current: { skill: 'Charging systems', part: 'Charging module' },
}

const bothSkills = Object.values(requirements).map(r => r.skill)
const bothParts = Object.values(requirements).map(r => r.part)
export const technicians = [
  { id: 'T01', name: 'Meera', skills: bothSkills, parts: bothParts,
    km: [1.4, 3.2, 6.1, 2.3, 4.5, 3.7, 1.6, 3.4, 4.2] },
  { id: 'T02', name: 'Kabir', skills: bothSkills, parts: bothParts,
    km: [3.5, 1.7, 3.2, 4.8, 2.1, 1.8, 3.9, 1.5, 2.6] },
  { id: 'T03', name: 'Nisha', skills: [requirements.current.skill], parts: bothParts,
    km: [2.1, 2.6, 1.8, 3.7, 3.4, 2.6, 3.2, 3.6, 2.3] },
  { id: 'T04', name: 'Arun', skills: bothSkills, parts: [requirements.voltage.part],
    km: [2.2, 3.3, 2.9, 1.6, 3.3, 1.2, 2.4, 2.7, 3.4] },
  { id: 'T05', name: 'Isha', skills: bothSkills, parts: bothParts, offDuty: true,
    km: [0.6, 1.1, 1.4, 1.3, 0.5, 0.8, 0.9, 1.2, 1.4] },
]
