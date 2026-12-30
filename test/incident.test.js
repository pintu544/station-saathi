import test from 'node:test'
import assert from 'node:assert/strict'
import { isHazard, report, transition, safetyInterrupt } from '../lib/incident.js'

const input = { stationId: 'DL-001', slot: 1, symptoms: 'Low voltage', at: 1 }
const path = ['Safety', 'Diagnosing', 'RemoteFix', 'Escalated', 'OnSite', 'Verifying']
const escalate = () => path.slice(0, 4).reduce((i, stage) => transition(i, stage, 2), report(input))
const evidence = { healthyWindow: true, testSwap: true, photo: true, partnerVoice: true }

test('preserves original report and appends the exact history', () => {
  const first = report(input)
  const last = escalate()
  assert.deepEqual(last.history.map(e => e.state), ['Reported', ...path.slice(0, 4)])
  assert.deepEqual(first.history, last.history.slice(0, 1))
  assert.throws(() => transition(last, 'Reopened', 4))
})

test('rejects jumps, manual closure, backwards time and invalid reports', () => {
  const first = report(input)
  for (const stage of ['Diagnosing', 'Closed', 'Reported', 'Unknown', null]) {
    assert.throws(() => transition(first, stage, 2, evidence))
  }
  assert.throws(() => transition(first, 'Safety', 0))
  for (const change of [{ slot: 0 }, { symptoms: ' ' }, { stationId: '' }, { at: NaN }]) {
    assert.throws(() => report({ ...input, ...change }))
  }
})

test('generic transitions cannot skip dispatch, job completion or verification', () => {
  for (const [from, to] of [['Escalated', 'OnSite'], ['OnSite', 'Verifying'], ['Verifying', 'Closed'],
    ['Verifying', 'Reopened']]) {
    for (const supplied of [null, {}, evidence, Object.create(evidence)]) {
      assert.throws(() => transition({ ...escalate(), state: from }, to, 3, supplied))
    }
  }
})

for (const symptoms of ['HEAT', 'overheating', 'Smoke', 'swelling', 'swollen battery', 'बहुत गर्म', 'धुआँ', 'बैटरी फूल गई']) {
  test(symptoms + ' holds at Safety', () => {
    assert.ok(isHazard(symptoms))
    const hold = transition(report({ ...input, symptoms }), 'Safety', 2)
    for (const state of [...path, 'Closed', 'Reopened']) {
      assert.throws(() => transition(hold, state, 3, evidence))
    }
  })
}

test('a hazard during verification prevents a late closure', () => {
  const alert = safetyInterrupt({ ...escalate(), state: 'Verifying' }, 'Smoke', 4)
  assert.throws(() => transition(alert, 'Closed', 5, evidence))
  assert.equal(alert.history[0].symptoms, 'Low voltage')
})

test('negations and similar words are not hazard reports', () => {
  for (const text of ['no smoke', 'without any heat', 'not hot', 'no swelling', 'बिना धुआँ',
    'बिना धुआं', 'धुआँ नहीं है', 'धुआं नहीं निकल रहा', 'बैटरी गर्म नहीं है', 'धुआँ दिख नहीं रहा',
    'bina dhuaan', 'garam nahi hai', 'shot', 'chot', 'wheat', 'phoolon', 'फूलों']) {
    assert.equal(isHazard(text), false, text)
  }
})

test('positive symptoms survive nearby negations and punctuation', () => {
  for (const text of ['dhuaan', 'garam hai', 'battery phool gayi', 'धुंआ', 'धुआं', 'बैटरी में सूजन',
    'no smoke but hot', 'not hot, smoke', 'गर्म नहीं है लेकिन धुआँ है', 'no current, swelling']) {
    assert.equal(isHazard(text), true, text)
  }
})

test('scopes negation to a list or phrase and avoids full-charge near words', () => {
  for (const text of ['no smoke or heat', 'not hot or swollen', 'no signs of smoke', 'धुआँ नहीं है और करंट बंद है',
    'not getting hot', 'बैटरी नहीं फूल रही', 'बैटरी फुल चार्ज है']) {
    assert.equal(isHazard(text), false, text)
  }
  assert.ok(isHazard('no smoke or swelling but hot'))
})
