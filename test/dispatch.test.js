import test from 'node:test'
import assert from 'node:assert/strict'
import { closureReport, draft, tasks } from '../lib/dispatch.js'
import { lostSwapEstimate } from '../lib/lost-swaps.js'
import { decodePhoto } from '../lib/photos.js'
import { createBoard, reducer, simulateStep, start, status } from '../lib/simulator.js'

const target = { stationId: 'DL-006', slot: 5, at: start }
const get = (board, { stationId, slot } = target) => board.find(s => s.id === stationId).slots[slot - 1]
const event = (board, type, extra = {}, where = target) =>
  ({ ...where, type, incident: get(board, where).incident, ...extra })
const run = (board, type, extra, where) => reducer(board, event(board, type, extra, where))
const escalate = (board = createBoard(), where = target) =>
  run(run(board, 'step', {}, where), 'escalate', {}, where)
const approve = (board = escalate(), technician = 'T02') => run(board, 'approve', { technician })

// Only the browser implements image decoding. Chromium exercises actual files.
async function photo(t, name) {
  t.after(() => { delete globalThis.Image })
  globalThis.Image = class { async decode() {} }
  return decodePhoto(new File([name], name, { type: 'image/png' }))
}

async function completed(t, board = approve(), where = target) {
  for (const task of tasks) board = run(board, 'task', { task, checked: true }, where)
  for (const kind of ['before', 'after']) {
    board = run(board, 'photo', { kind, photo: await photo(t, kind) }, where)
  }
  return run(board, 'complete', {}, where)
}

test('draft ranks by station distance and excludes missing skills, parts and unavailable people', () => {
  const board = escalate()
  const proposal = draft(board, get(board).incident)
  assert.equal(proposal.recommended.id, 'T02')
  assert.deepEqual(proposal.roster.map(p => p.blocker), ['Off duty', 'Part missing', null, null, null])
  const karol = { ...target, stationId: 'DL-001', slot: 2 }
  const other = escalate(board, karol)
  const voltage = draft(other, get(other, karol).incident)
  assert.equal(voltage.recommended.id, 'T01')
  assert.equal(voltage.roster.find(p => p.id === 'T03').blocker, 'Skill mismatch')
  assert.equal(run(other, 'approve', { technician: 'T03' }, karol), other)
  for (const id of [undefined, 'T04', 'T05', 'constructor']) assert.equal(run(board, 'approve', { technician: id }), board)
  assert.equal(get(approve(board, 'T03')).incident.job.name, 'Nisha')
})

test('approval rechecks conflicts across slots and reserves the technician through verification', async t => {
  const other = { ...target, slot: 6 }
  const board = escalate(run(escalate(), 'inject', { fault: 'current' }, other), other)
  const pending = event(board, 'approve', { technician: 'T02' }, other)
  const assigned = approve(board)
  assert.equal(reducer(assigned, pending), assigned)
  assert.equal(draft(assigned, get(assigned, other).incident).recommended.id, 'T03')
  const verifying = await completed(t, assigned)
  assert.equal(get(verifying).incident.state, 'Verifying')
  assert.equal(reducer(verifying, pending), verifying)
  const interrupted = run(verifying, 'inject', { fault: 'smoke' })
  assert.equal(get(interrupted).incident.job, null)
  assert.equal(get(reducer(interrupted, pending), other).incident.state, 'OnSite')
})

test('only a checked card with decoded before and after photos restores the baseline', async t => {
  const board = escalate()
  const assigned = approve(board)
  for (const b of [board, assigned]) {
    assert.throws(() => simulateStep(b, target))
    for (const type of ['step', 'check', 'complete']) assert.equal(run(b, type), b)
  }
  assert.equal(approve(assigned), assigned)
  for (const invalid of [true, {}, { file: 'x' }, 'data:image/png;base64,abc']) {
    assert.equal(run(assigned, 'photo', { kind: 'before', photo: invalid }), assigned)
  }
  const before = await photo(t, 'a')
  const first = run(assigned, 'photo', { kind: 'before', photo: before })
  assert.equal(run(first, 'photo', { kind: 'after', photo: before }), first)
  const both = run(first, 'photo', { kind: 'after', photo: await photo(t, 'b') })
  let checked = both
  for (const task of tasks) {
    assert.equal(run(checked, 'complete'), checked)
    checked = run(checked, 'task', { task, checked: true })
  }
  for (const incomplete of [run(checked, 'task', { task: tasks[0], checked: false }),
    ...['before', 'after'].map(kind => run(checked, 'photo', { kind, photo: null }))]) {
    assert.equal(run(incomplete, 'complete'), incomplete)
  }
  const recovered = get(run(checked, 'complete'))
  assert.equal(recovered.incident.state, 'Verifying')
  assert.equal(recovered.current, 12.1)
  assert.equal(recovered.code, null)
  assert.equal(status(recovered), 'Warning')
  assert.equal(get(assigned).current, 0)
})

test('unreadable, empty, unsupported and duplicate images cannot produce evidence', async t => {
  const file = (type, data) => new File([data], 'a', { type })
  for (const bad of [null, file('image/svg+xml', 'x'), file('image/png', '')]) {
    await assert.rejects(decodePhoto(bad), /Choose/)
  }
  const other = await photo(t, 'same')
  await assert.rejects(decodePhoto(file('image/png', 'same'), other), /different/)
  globalThis.Image = class { async decode() { throw new Error() } }
  await assert.rejects(decodePhoto(file('image/jpeg', 'bad')), /Cannot read/)
})

const remote = { ...target, stationId: 'DL-001', slot: 2 }
const remoteRecovery = () => ['step', 'check', 'check'].reduce((b, type) => run(b, type, {}, remote), createBoard())
const end = start + 120000

async function collect(t, board, where, omit) {
  if (omit !== 'photo' && !get(board, where).incident.job) {
    board = run(board, 'photo', { kind: 'recovery', photo: await photo(t, 'recovery') }, where)
  }
  if (omit !== 'window') board = run(board, 'window', { samples: [] }, where)
  if (omit !== 'swap') board = run(board, 'passSwap', { at: end }, where)
  if (omit !== 'partner') board = run(board, 'partner', { at: end + 10, checked: true }, where)
  return board
}

for (const missing of ['photo', 'window', 'swap', 'partner']) {
  test('remote closure rejects missing ' + missing + ' even with caller-supplied flags', async t => {
    const board = await collect(t, remoteRecovery(), remote, missing)
    // The other three gates trigger a window. Remove it and use a current timestamp
    // so this exercises the closure guard independently of stale-event rejection.
    if (missing === 'window') delete get(board, remote).incident.verification.samples
    const evidence = { photo: true, healthyWindow: true, testSwap: true, partnerVoice: true }
    assert.equal(run(board, 'close', { at: end + 120015, evidence }, remote), board)
    assert.equal(status(get(board, remote)), 'Warning')
  })
}

for (const field of [true, false]) {
  test((field ? 'field' : 'remote') + ' closure records exact signals for the slot and survives navigation until replacement', async t => {
    const where = field ? target : remote
    const board = await collect(t, field ? await completed(t) : remoteRecovery(), where)
    const closed = run(board, 'close', { at: end + 20 }, where)
    const slot = get(closed, where)
    assert.equal(status(slot), 'Healthy')
    const report = closureReport(slot.incident)
    assert.equal(report.stationId, where.stationId)
    assert.equal(report.slot, where.slot)
    assert.equal(report.code, field ? 'E-202' : 'E-201')
    assert.equal(report.fault, field ? 'No current' : 'Low voltage')
    assert.equal(report.resolution, field ? 'On-site repair · Kabir · Charging module' : 'Remote recovery')
    assert.equal(report.reportedAt, start - (field ? 720000 : 480000))
    assert.equal(report.closedAt, end + 20)
    const frozen = lostSwapEstimate(slot.incident, end + 3600000)
    assert.equal(frozen.downtimeMs, report.closedAt - report.reportedAt)
    assert.deepEqual(frozen, lostSwapEstimate(slot.incident, report.closedAt))
    const next = run(closed, 'inject', { fault: 'voltage', at: end + 40 }, where)
    assert.equal(lostSwapEstimate(get(next, where).incident, end + 40).rupees, 0)
    assert.equal(report.swapAt, end)
    assert.equal(report.partnerAt, end + 10)
    assert.deepEqual(report.samples.map(s => s.at), [start, start + 60000, end])
    assert.ok(report.samples.every(s => s.code === null && s.current === slot.current && s.voltage === slot.voltage))
    assert.deepEqual(Object.keys(report.photos), field ? ['before', 'after'] : ['recovery'])
    assert.equal(run(closed, 'failSwap', { at: end + 30 }, where), closed)
    assert.equal(get(next, where).incident.verification, undefined)
    assert.equal(closureReport(get(board, where).incident), null)
  })
}

test('failure clears evidence and routes back through Safety with original dispatch requirements', async t => {
  const board = await collect(t, remoteRecovery(), remote)
  const late = event(board, 'close', { at: end + 100 }, remote)
  const failed = run(board, 'failSwap', { at: end + 20 }, remote)
  const incident = get(failed, remote).incident
  assert.equal(incident.state, 'Reopened')
  assert.match(incident.history.at(-1).detail, /swap failed/)
  assert.equal(lostSwapEstimate(incident, end + 60000).rupees, 110)
  assert.equal(incident.verification, null)
  assert.equal(reducer(failed, late), failed)
  const safety = run(failed, 'step', { at: end + 21 }, remote)
  assert.equal(get(safety, remote).incident.state, 'Safety')
  const retry = { ...remote, at: end + 22 }
  const next = run(safety, 'step', {}, retry)
  assert.equal(draft(next, get(next, retry).incident).part, 'Sensor kit')
  const assigned = run(next, 'approve', { technician: 'T01' }, retry)
  assert.equal(run(assigned, 'complete', {}, retry), assigned)
  const again = await completed(t, assigned, retry)
  assert.deepEqual(get(again, retry).incident.verification, {})
  assert.equal(reducer(again, late), again)
  assert.equal(run(again, 'close', {}, retry), again)
})

test('partner attestation must be explicit and revocable, refusal releases the job', async t => {
  let board = await collect(t, await completed(t), target)
  board = run(board, 'partner', { checked: false, at: end + 20 })
  for (const checked of [null, 'true', 1]) assert.equal(run(board, 'partner', { checked, at: end + 21 }), board)
  assert.equal(run(board, 'close', { at: end + 21 }), board)
  const failed = get(run(board, 'decline', { at: end + 22 })).incident
  assert.equal(failed.state, 'Reopened')
  assert.equal(failed.job, null)
  assert.equal(failed.verification, null)
})

test('unhealthy telemetry fails the window or the final recheck', async t => {
  for (const ready of [true, false]) {
    const board = ready ? await collect(t, remoteRecovery(), remote) : remoteRecovery()
    get(board, remote).current = 0
    const failed = run(board, ready ? 'close' : 'window', { at: end + 20 }, remote)
    assert.equal(get(failed, remote).incident.state, 'Reopened')
    assert.match(get(failed, remote).incident.history.at(-1).detail, /Telemetry/)
  }
})

test('old, cross-slot, reset and out-of-order work actions are ignored', async t => {
  const board = approve()
  const action = event(board, 'photo', { kind: 'before', photo: await photo(t, 'late') })
  for (const changed of [approve(), createBoard(), run(board, 'task', { task: tasks[0], checked: true })]) {
    assert.equal(reducer(changed, action), changed)
  }
  for (const extra of [{ slot: 4 }, { at: NaN }, { at: start - 1 }]) {
    assert.equal(reducer(board, { ...action, ...extra }), board)
  }
})

for (const fault of ['heat', 'smoke', 'swelling']) {
  test(fault + ' holds every field stage and interrupts a fully verified slot', async t => {
    for (const board of [escalate(), approve(), await collect(t, await completed(t), target)]) {
      const at = end + 30
      const stopped = run(board, 'inject', { at, fault })
      const slot = get(stopped)
      assert.equal(slot.incident.state, 'Safety')
      assert.ok(slot.opsAlert && slot.isolated)
      assert.equal(slot.incident.job, null)
      assert.equal(slot.incident.verification, null)
      for (const type of ['step', 'approve', 'task', 'photo', 'complete', 'window', 'passSwap', 'partner', 'close']) {
        assert.equal(run(stopped, type, { at }), stopped)
        assert.equal(reducer(stopped, event(board, type, { at })), stopped)
      }
    }
  })
}

test('last human check triggers the window once and close samples the current slot again', async t => {
  for (const where of [remote, target]) {
    const recovered = where === remote ? remoteRecovery() : await completed(t)
    const board = await collect(t, recovered, where, 'window')
    const proof = get(board, where).incident.verification
    assert.deepEqual(proof.samples.map(s => s.at), [end + 10, end + 60010, end + 120010])
    const at = end + 120100
    assert.equal(run(board, 'window', { at }, where), board)
    get(board, where).voltage = 52.9
    const closed = run(board, 'close', { at, finalSample: { voltage: 0 } }, where)
    const report = closureReport(get(closed, where).incident)
    assert.equal(report.finalSample.at, at)
    assert.equal(report.finalSample.voltage, 52.9)
    assert.notEqual(report.samples.at(-1).voltage, 52.9)
  }
})

test('automatic window fails closed when the last human check coincides with a regression', async t => {
  const board = await collect(t, remoteRecovery(), remote, 'window')
  const retry = remoteRecovery()
  const changed = run(run(retry, 'passSwap', {}, remote), 'partner', { checked: true }, remote)
  get(changed, remote).current = 0
  const failed = run(changed, 'photo', { kind: 'recovery', photo: get(board, remote).incident.verification.recovery }, remote)
  assert.equal(get(failed, remote).incident.state, 'Reopened')
  assert.equal(get(failed, remote).incident.verification, null)
})
