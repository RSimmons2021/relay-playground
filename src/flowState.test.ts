import { OrbField } from './liquid'
import { expect, test } from 'vitest'
import { flowState } from './flowState'
import { readStream, scenarios, type Scenario } from './stream'

function at(id: Scenario, ms: number, reduced = false) {
  const events = scenarios[id].filter((e) => e.at <= ms)
  return flowState(events, readStream(events.map((e) => e.frame)), ms, reduced)
}

test('only a passed check can launch a pulse into the user view', () => {
  expect(at('safe', 1449).pulses).toEqual([])
  expect(at('safe', 1450).pulses).toEqual([0])
  const moving = at('safe', 2100)
  expect(moving.pulses[0]).toBeGreaterThan(0)
  expect(moving.pulses[0]).toBeLessThan(1)
  expect(at('safe', 3100).pulses).toEqual([])
  expect(at('safe', 2100)).toEqual(moving)
  expect(at('flagged', 4950).pulses).toEqual([])
  expect(at('flagged', 4950).verdict).toBe('blocked')
})
test('an interrupted stream keeps only previously released color', () => {
  expect(at('timeout', 5750)).toMatchObject({ released: true, verdict: 'timeout', pulses: [] })
  expect(at('empty', 4000)).toMatchObject({ released: false, verdict: 'timeout', pulses: [] })
})
test('reduced motion settles the field and preserves the verdict', () => {
  expect(at('safe', 1500, true)).toEqual(at('safe', 2300, true))
  expect(at('safe', 1500, true).pulses).toEqual([])
  expect(at('flagged', 5200, true).verdict).toBe('blocked')
})

test('the frosted field mixes overlapping sources and clears between frames', () => {
  const field = new OrbField(8, 8)
  const pixels = new Uint8ClampedArray(8 * 8 * 4)
  for (const color of [
    [255, 0, 0],
    [0, 0, 255],
  ])
    field.splat(4, 4, 2, 0, 1, color, 1, 2)
  field.resolve(pixels)
  expect([...pixels.slice(144, 148)]).toEqual([128, 0, 128, 240])
  field.resolve(pixels)
  expect(pixels.every((v) => v === 0)).toBe(true)
})
