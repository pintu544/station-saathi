import test from 'node:test'
import { stageLabel } from '../lib/stage-label.js'
import assert from 'node:assert/strict'
import { createBoard, inject, prioritySlot, reducer, simulateStep, start, status } from '../lib/simulator.js'

const target = { stationId: 'DL-003', slot: 1, at: start }
const selected = board => board[2].slots[0]

test('stable fixtures cover all health levels and reset discards only simulation changes', () => {
  const board = createBoard()
  assert.equal(new Set(board.map(s => s.id)).size, board.length)
  assert.deepEqual(new Set(board.map(s => status(prioritySlot(s)))), new Set(['Healthy', 'Warning', 'Critical']))
  const changed = inject(board, { ...target, fault: 'heat' })
  assert.deepEqual(reducer(changed, { type: 'reset' }), board)
  assert.equal(status(selected(board)), 'Healthy')
  assert.equal(board[0], changed[0])
  assert.equal(board[2].slots[1], changed[2].slots[1])
})

for (const fault of ['heat', 'smoke', 'swelling']) {
  test(fault + ' isolates immediately, alerts ops and blocks overrides', () => {
    const board = inject(createBoard(), { ...target, fault })
    const slot = selected(board)
    assert.equal(status(slot), 'Critical')
    assert.equal(slot.current, 0)
    assert.ok(slot.isolated && slot.opsAlert && slot.code)
    assert.equal(slot.incident.state, 'Safety')
    assert.throws(() => simulateStep(board, target))
    assert.throws(() => inject(board, { ...target, fault: 'voltage' }))
  })
}

test('warnings affect their named signal and a new hazard interrupts diagnosis', () => {
  const one = inject(createBoard(), { ...target, fault: 'voltage' })
  assert.equal(selected(one).voltage, 39.2)
  assert.equal(selected(one).incident.state, 'Diagnosing')
  assert.equal(status(selected(one)), 'Warning')
  const two = inject(one, { ...target, fault: 'heat' })
  assert.equal(selected(two).temperature, 68)
  assert.equal(selected(two).incident.state, 'Safety')
  const three = inject(two, { ...target, slot: 2, fault: 'current' })
  assert.equal(three[2].slots[1].current, 0)
  assert.equal(status(prioritySlot(three[2])), 'Critical')
})

test('simulated steps cannot resolve an incident', () => {
  let board = inject(createBoard(), { ...target, fault: 'current' })
  for (const state of ['RemoteFix', 'Escalated']) {
    board = state === 'Escalated'
      ? reducer(board, { ...target, type: 'escalate', incident: selected(board).incident })
      : simulateStep(board, target)
    assert.equal(selected(board).incident.state, state)
  }
  assert.throws(() => simulateStep(board, target))
})

test('rejects unsupported actions, missing slots, unknown faults and duplicate reports', () => {
  const board = createBoard()
  assert.throws(() => reducer(board, { type: 'resolve' }))
  assert.throws(() => simulateStep(board, target))
  for (const change of [{ fault: 'toString' }, { stationId: 'unknown' }, { slot: 9 }]) {
    assert.throws(() => inject(board, { ...target, fault: 'current', ...change }))
  }
  assert.throws(() => inject(board, { ...target, stationId: 'DL-001', slot: 2, fault: 'voltage' }))
})

test('successive hazards retain earlier safety holds and readings match chart endpoints', () => {
  let board = createBoard()
  for (const fault of ['heat', 'smoke', 'swelling']) {
    board = inject(board, { ...target, fault })
    const slot = selected(board)
    assert.equal(slot.samples.at(-1), slot.temperature)
    assert.equal(slot.samples.length, 25)
    assert.ok(slot.incident.history.filter(e => e.state === 'Safety').every(e => e.hazard))
    assert.ok(slot.opsAlert && slot.isolated)
  }
})

test('incident list and timeline agree on safety outcomes even after escalation', () => {
  const board = inject(createBoard(), { ...target, fault: 'current' })
  const { incident } = selected(inject(board, { ...target, fault: 'smoke' }))
  assert.equal(stageLabel(incident), 'Safety gate triggered')
  assert.equal(stageLabel(incident.history.at(-1)), stageLabel(incident))
  assert.equal(stageLabel(incident.history[1]), 'Safety check passed')
})

test('a new hazard after closure starts fresh with nominal prior readings', () => {
  const board = inject(createBoard(), { ...target, fault: 'voltage' })
  const old = selected(board)
  old.incident = { ...old.incident, state: 'Closed' }
  const fresh = selected(reducer(board, { ...target, type: 'inject', fault: 'smoke' }))
  assert.equal(fresh.voltage, selected(createBoard()).voltage)
  assert.deepEqual(fresh.incident.history.map(event => event.state), ['Reported', 'Safety'])
  assert.ok(fresh.isolated && fresh.opsAlert)
  assert.equal(old.incident.state, 'Closed')
})

test('queued duplicates and blocked steps leave the board intact', () => {
  const action = { ...target, type: 'inject', fault: 'heat' }
  const board = reducer(createBoard(), action)
  assert.equal(reducer(board, action), board)
  assert.equal(reducer(board, { ...target, type: 'step' }), board)
})

test('messy seed respects holds, transcripts, existing and closed incidents and reset', () => {
  const board = createBoard()
  const action = { type: 'seed', at: start }
  const seeded = reducer(board, action)
  const added = seeded.flatMap(s => s.slots.filter(slot => slot.incident?.history[0].transcript))
  assert.deepEqual(added.map(s => s.fault), ['smoke', 'voltage', 'current', 'swelling', 'current'])
  assert.equal(added[0].isolated, true)
  assert.equal(added[0].current, 0)
  assert.equal(added[3].incident.state, 'Safety')
  assert.equal(seeded[1], board[1])
  assert.equal(reducer(seeded, action), seeded)
  assert.deepEqual(reducer(seeded, { type: 'reset' }), board)
  board[2].slots[2].incident = { state: 'Closed' }
  assert.equal(reducer(board, action)[2], board[2])
  assert.equal(reducer(board, { ...action, at: NaN }), board)
})
