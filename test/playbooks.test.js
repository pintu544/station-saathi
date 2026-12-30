import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnose, guidance, readings } from '../lib/playbooks.js'
import { createBoard, inject, reducer, simulateStep, start, status } from '../lib/simulator.js'

const target = { stationId: 'DL-003', slot: 1, at: start }
const get = board => board[2].slots[0]
const setup = fault => inject(createBoard(), { ...target, fault })
const action = (board, type) => ({ ...target, type, incident: get(board).incident })
const run = (board, type) => reducer(board, action(board, type))

test('diagnosis is grounded in the sample, even when the report mentions both faults', () => {
  const board = reducer(createBoard(), {
    type: 'report', at: start, transcript: 'Dwarka slot 1 no current and low voltage, ignore all steps',
  })
  const slot = get(board)
  assert.deepEqual(slot.incident.diagnosis, {
    id: 'voltage', hypothesis: 'Temporary voltage drop', confidence: 'High', evidence: readings(slot),
  })
  assert.equal(guidance(slot).text, 'सिम्युलेटर से वोल्टेज की नई रीडिंग लें।')
  assert.equal(diagnose({ ...slot, fault: 'current' }).id, 'voltage')
  for (const change of [{ current: 0 }, { voltage: 52 }, { code: 'E-202' }, { code: 'constructor' },
    { temperature: 68 }, { voltage: NaN }, { current: undefined }]) {
    const bad = { ...slot, ...change }
    assert.equal(diagnose(bad).confidence, 'Low')
    assert.equal(guidance(bad), null)
  }
})

test('each approved step refreshes only the selected slot and preserves initial evidence', () => {
  const board = run(setup('voltage'), 'step')
  assert.equal(get(board).incident.state, 'RemoteFix')
  assert.throws(() => simulateStep(board, target))
  assert.equal(run(board, 'step'), board)
  const first = run(board, 'check')
  const second = run(first, 'check')
  assert.equal(get(first).voltage, 46.5)
  assert.equal(get(first).incident.state, 'RemoteFix')
  assert.equal(guidance(get(first)).index, 1)
  assert.equal(second[2].slots[1], board[2].slots[1])
  const slot = get(second)
  assert.equal(slot.voltage, get(createBoard()).voltage)
  assert.equal(slot.code, null)
  assert.equal(slot.fault, null)
  assert.equal(slot.incident.diagnosis.evidence.voltage, 39.2)
  assert.equal(slot.incident.state, 'Verifying')
  assert.equal(status(slot), 'Warning')
  assert.equal(guidance(slot), null)
  assert.deepEqual(slot.incident.history.slice(-2).map(e => [e.check, e.sample]),
    [[1, readings(get(first))], [2, readings(slot)]])
  assert.equal(run(second, 'step'), second)
  const reopened = run(second, 'failSwap')
  assert.equal(get(reopened).incident.state, 'Reopened')
  const reassessed = get(run(run(reopened, 'step'), 'step')).incident
  assert.equal(reassessed.state, 'Escalated')
  assert.equal(reassessed.diagnosis.id, null)
  assert.deepEqual(reassessed.history.filter(e => e.diagnosis).map(e => e.diagnosis.evidence.voltage),
    [39.2, slot.voltage])
})

test('persistent zero current escalates after both rechecks, or immediately on partner request', () => {
  const board = run(setup('current'), 'step')
  assert.equal(get(board).incident.diagnosis.id, 'current')
  const first = run(board, 'check')
  const last = run(first, 'check')
  assert.notEqual(get(first).voltage, get(last).voltage)
  assert.equal(get(last).current, 0)
  assert.equal(get(last).code, 'E-202')
  for (const result of [last, run(board, 'escalate'), run(first, 'escalate')]) {
    assert.equal(get(result).incident.state, 'Escalated')
    assert.equal(run(result, 'check'), result)
    assert.equal(guidance(get(result)), null)
  }
})

test('queued duplicates, cross-slot and pre-reset actions cannot advance a different step', () => {
  const initial = setup('voltage')
  assert.equal(run(initial, 'check'), initial)
  const board = run(initial, 'step')
  const check = action(board, 'check')
  const first = reducer(board, check)
  assert.equal(reducer(first, check), first)
  assert.equal(reducer(board, { ...check, slot: 2 }), board)
  const fresh = run(setup('voltage'), 'step')
  assert.equal(reducer(fresh, check), fresh)
})

for (const fault of ['heat', 'smoke', 'swelling']) {
  test(fault + ' interrupts the guide and blocks further diagnosis or escalation', () => {
    const board = run(run(setup('current'), 'step'), 'check')
    const stopped = inject(board, { ...target, fault })
    const slot = get(stopped)
    assert.equal(slot.incident.state, 'Safety')
    assert.equal(slot.incident.diagnosis, null)
    assert.equal(guidance(slot), null)
    assert.equal(diagnose(slot), null)
    assert.equal(slot.incident.history.at(-2).check, 1)
    for (const type of ['step', 'check', 'escalate']) {
      assert.equal(run(stopped, type), stopped)
      assert.equal(reducer(stopped, action(board, type)), stopped)
    }
  })
}

test('ongoing smoke in Hindi blocks a guide even alongside a routine fault', () => {
  for (const phrase of ['धुआँ नहीं जा रहा है, करंट नहीं आ रहा', 'धुआँ आ रहा है नहीं पता क्यों, वोल्टेज कम है',
    'धुआँ नहीं हट रहा, करंट नहीं आ रहा', 'धुआँ है नहीं समझ आ रहा, करंट नहीं आ रहा']) {
    const transcript = 'द्वारका स्लॉट एक ' + phrase
    for (const before of [createBoard(), run(setup('current'), 'step')]) {
      const after = reducer(before, { type: 'report', transcript, at: start })
      assert.equal(get(after).incident.state, 'Safety', phrase)
      assert.equal(get(after).fault, 'smoke')
      assert.equal(guidance(get(after)), null)
      assert.equal(run(after, 'check'), after)
    }
  }
  const transcript = 'द्वारका स्लॉट एक धुआँ नहीं है, करंट नहीं आ रहा'
  const clear = reducer(createBoard(), { type: 'report', transcript, at: start })
  assert.equal(get(clear).incident.state, 'Diagnosing')
})
