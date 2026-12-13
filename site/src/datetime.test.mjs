import test from 'node:test'
import assert from 'node:assert/strict'
import { isoToZonedInput, zonedInputToIso } from './datetime.js'

test('timezone input converts a Denver wall time to UTC and back', () => {
  const instant = zonedInputToIso('2026-12-02T12:00', 'America/Denver')
  assert.equal(instant, '2026-12-02T19:00:00.000Z')
  assert.equal(isoToZonedInput(instant, 'America/Denver'), '2026-12-02T12:00')
})

test('timezone input rejects a wall time skipped by daylight saving', () => {
  assert.throws(
    () => zonedInputToIso('2026-03-08T02:30', 'America/Denver'),
    /daylight-saving transition/,
  )
})
