import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReport } from '../lib/intake.js'
import { createBoard, reducer, start } from '../lib/simulator.js'

test('Hindi locality and spoken or typed slot numbers', () => {
  for (const input of ['द्वारका स्लॉट नंबर तीन से धुआँ आ रहा है', 'डी एल ००३ स्लॉट ०३ धुआं', 'स्टेशन तीन स्लॉट तीन धुआँ']) {
    assert.deepEqual(parseReport(input), { stationId: 'DL-003', slot: 3, symptoms: ['smoke'], hazard: true })
  }
})

test('English, Hindi and transliterated routine symptoms', () => {
  for (const input of ['DL-001 slot 5 low voltage', 'करोल बाग स्लॉट पाँच वोल्टेज कम है',
    'Karol Bagh slot five voltage kam hai', 'station 1 slot no. 05 voltage is low, no smoke']) {
    assert.deepEqual(parseReport(input), { stationId: 'DL-001', slot: 5, symptoms: ['voltage'], hazard: false })
  }
  for (const input of ['no current', 'करंट नहीं आ रहा', 'बैटरी चार्ज नहीं हो रही', 'not charging']) {
    assert.deepEqual(parseReport('Saket slot 8 ' + input).symptoms, ['current'])
  }
})

test('mixed reports prioritize hazards and preserve other recognized symptoms', () => {
  assert.deepEqual(parseReport('DL002 Slot3 no current, bina dhuaan, battery garam aur phool gayi'), {
    stationId: 'DL-002', slot: 3, symptoms: ['heat', 'swelling', 'current'], hazard: true,
  })
})

test('missing, conflicting or invalid targets do not mutate a slot or suppress warnings', () => {
  const board = createBoard()
  for (const input of ['', 'Delhi slot 1', 'DL-010 slot 1', 'Dwarka', 'Dwarka slot 9',
    'Saket slot 0', 'Saket slot 1.5', 'Saket slot 1 or 2', 'DL-001 DL-002 slot 3',
    'Saket slot 3 slot 1', 'Saket Rohini slot 2']) {
    const transcript = input + ' smoke'
    const parsed = parseReport(transcript)
    assert.ok(parsed.hazard && !(parsed.stationId && parsed.slot), input)
    assert.equal(reducer(board, { type: 'report', at: start, transcript }), board)
  }
})

test('the incident machine records partner reports and latches later hazards', () => {
  const send = (board, transcript) => reducer(board, { type: 'report', at: start, transcript })
  const board = createBoard()
  const selected = board => board[2].slots[0]
  assert.equal(send(board, 'Dwarka slot 1 no smoke'), board)
  const routine = send(board, 'Dwarka slot 1 low voltage')
  assert.equal(selected(routine).incident.state, 'Diagnosing')
  const text = 'द्वारका स्लॉट एक बैटरी गर्म है'
  const changed = send(routine, text)
  const slot = selected(changed)
  assert.equal(slot.incident.state, 'Safety')
  assert.equal(slot.incident.history.at(-1).transcript, text)
  assert.equal(slot.incident.history[0].transcript, 'Dwarka slot 1 low voltage')
  assert.ok(slot.opsAlert && slot.isolated && slot.current === 0)
  assert.equal(send(changed, 'Dwarka slot 1 no current'), changed)
  assert.equal(send(changed, text), changed)
})

test('negating the end of smoke never clears the safety gate', () => {
  for (const phrase of ['धुआँ नहीं रुक रहा है', 'धुआं रुक नहीं रहा', 'dhuaan nahi ruk raha', 'धुआँ कम नहीं हुआ']) {
    const transcript = 'द्वारका स्लॉट दो ' + phrase + ', करंट नहीं आ रहा'
    const board = reducer(createBoard(), { type: 'report', transcript, at: start })
    const slot = board[2].slots[1]
    assert.equal(slot.incident.state, 'Safety', transcript)
    assert.ok(slot.isolated && slot.opsAlert)
    assert.equal(slot.fault, 'smoke')
  }
})

test('rejects ranges and negative slot numbers', () => {
  for (const input of ['slot 2 to 4', 'स्लॉट २ से ४', 'slot -3', 'slot 2-4']) {
    assert.equal(parseReport('Dwarka ' + input + ' smoke').slot, null)
  }
})

test('a repeated hazard does not hide a different new hazard', () => {
  const board = reducer(createBoard(), {
    type: 'report', at: start, transcript: 'Lajpat Nagar slot 3 hot and smoking',
  })
  const slot = board[1].slots[2]
  assert.equal(slot.fault, 'smoke')
  assert.equal(slot.incident.state, 'Safety')
  assert.equal(slot.incident.symptoms, 'Overheating, Smoke')
})
