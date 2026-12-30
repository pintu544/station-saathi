import test from 'node:test'
import assert from 'node:assert/strict'
import { createBoard, reducer, start } from '../lib/simulator.js'
import { lostSwapEstimate } from '../lib/lost-swaps.js'

const incident = board => board[1].slots[2].incident

test('per-slot estimates use the simulator clock and fractional hours before rounding', () => {
  const board = createBoard()
  assert.equal(lostSwapEstimate(board[1].slots[0].incident, start), null)
  assert.deepEqual(lostSwapEstimate(incident(board), start), { downtimeMs: 120000, rupees: 20 })
  assert.equal(lostSwapEstimate(board[5].slots[4].incident, start).rupees, 120)
  const rates = { swapsPerHour: 4, rupeesPerSwap: 75 }
  assert.equal(lostSwapEstimate(incident(board), start + 30000, rates).rupees, 12.5)
  assert.equal(lostSwapEstimate(incident(board), start + 3480000, rates).rupees, 300)
  assert.equal(lostSwapEstimate(incident(board), start - 121000).rupees, 0)
})

test('a safety interruption keeps the original start and reset restores fixture downtime', () => {
  const board = reducer(createBoard(), {
    type: 'inject', stationId: 'DL-002', slot: 3, fault: 'smoke', at: start + 30000,
  })
  assert.equal(lostSwapEstimate(incident(board), start + 60000).rupees, 30)
  const reset = reducer(board, { type: 'reset' })
  assert.equal(lostSwapEstimate(incident(reset), start).rupees, 20)
})
