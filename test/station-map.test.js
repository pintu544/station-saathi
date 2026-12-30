import test from 'node:test'
import assert from 'node:assert/strict'
import { technicians } from '../fixtures/technicians.js'
import { createBoard, reducer, start } from '../lib/simulator.js'
import { mapLayout, mapSize } from '../lib/station-map.js'

test('Delhi overview covers every distinct station and filters without moving pins', () => {
  const board = createBoard()
  const { pins, tiles, route } = mapLayout(board)
  assert.equal(route, null)
  assert.equal(tiles.length, 4)
  assert.equal(pins.length, 9)
  for (const pin of pins) {
    assert.ok(pin.x > 30 && pin.x < mapSize - 30 && pin.y > 45 && pin.y < mapSize - 30)
    for (const other of pins) {
      if (pin !== other) assert.ok(Math.hypot(pin.x - other.x, pin.y - other.y) > 41)
    }
    assert.deepEqual(mapLayout([pin.station]).pins, [pin])
  }
})

test('every simulated dispatch fits both maps and ends at the right pin', () => {
  const board = createBoard()
  for (const [index, station] of board.entries()) {
    for (const technician of technicians) {
      const job = { name: technician.name, distance: technician.km[index] }
      const incident = { stationId: station.id, job, state: 'Verifying' }
      for (const zoom of [true, false]) {
        const { route, tiles, pins } = mapLayout(board, incident, zoom)
        assert.equal(route.distance, job.distance)
        assert.equal(pins.length, zoom ? 1 : 9)
        const { x, y } = pins.find(p => p.station === station)
        assert.deepEqual(route.to, { x, y })
        for (const point of [route.from, route.to]) {
          assert.ok(point.x > 10 && point.x < mapSize - 10 && point.y > 10 && point.y < mapSize - 30)
          assert.ok(tiles.some(t => point.x >= t.x && point.x < t.x + 256 && point.y >= t.y && point.y < t.y + 256))
        }
      }
      assert.equal(mapLayout(board, { ...incident, state: 'Closed' }).route, null)
    }
  }
})

test('only approved technician is shown and a hazard removes the route', () => {
  let board = createBoard()
  const incident = () => board[5].slots[4].incident
  function act(type, extra) {
    board = reducer(board, { type, stationId: 'DL-006', slot: 5, incident: incident(), at: start, ...extra })
  }
  act('step')
  act('escalate')
  assert.equal(mapLayout(board, incident()).route, null)
  act('approve', { technician: 'T03' })
  assert.equal(mapLayout(board, incident()).route.name, 'Nisha')
  act('inject', { fault: 'smoke' })
  assert.equal(mapLayout(board, incident()).route, null)
})
