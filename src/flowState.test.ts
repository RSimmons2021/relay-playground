import { InteractiveRig, OrbField } from './liquid'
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

test('user view orb awakens smoothly instead of snapping on first release', () => {
  const before = at('safe', 1449)
  const atCheck = at('safe', 1450)
  const waking = at('safe', 2250)
  const lit = at('safe', 3400)
  expect(before.ignition).toBe(0)
  expect(atCheck.ignition).toBe(0)
  expect(waking.ignition).toBeGreaterThan(0.1)
  expect(waking.ignition).toBeLessThan(0.95)
  expect(waking.ignitionBloom).toBeGreaterThan(0.2)
  expect(lit.ignition).toBe(1)
  expect(lit.ignitionBloom).toBeCloseTo(0, 5)
  // Reduced motion settles immediately without bloom
  expect(at('safe', 1500, true)).toMatchObject({ ignition: 1, ignitionBloom: 0, arrival: 0 })
})

test('optical glass refraction bends light inside the lens while preserving pixels outside', () => {
  const field = new OrbField(32, 32)
  const pixels = new Uint8ClampedArray(32 * 32 * 4)
  field.splat(12, 16, 8, 0, 1, [255, 110, 40], 1.5, 1.5)
  field.resolve(pixels)
  const source = new Uint8ClampedArray(pixels)

  field.refract(pixels, source, { left: 8, top: 8, width: 16, height: 16, circle: true, dispersion: 1.5 }, 1)

  // Pixels outside the circular lens stay byte-identical
  expect([...pixels.slice(0, 16)]).toEqual([...source.slice(0, 16)])
  // Pixels inside the refractive rim bend & shift relative to the unrefracted source
  let changed = 0
  for (let y = 9; y < 23; y++) {
    for (let x = 9; x < 23; x++) {
      const i = (y * 32 + x) * 4
      if (pixels[i] !== source[i] || pixels[i + 1] !== source[i + 1] || pixels[i + 2] !== source[i + 2]) {
        changed++
      }
    }
  }
  expect(changed).toBeGreaterThan(20)
})

test('interactive orb rig responds to cursor pull, grab-and-fling, and settles cleanly when idle', () => {
  const rig = new InteractiveRig()
  expect(rig.isSettled()).toBe(true)

  // Hover near the model orb pulls it smoothly toward the pointer
  rig.cursor = { x: 0.34, y: 0.32 }
  for (let i = 0; i < 12; i++) rig.step(0.016, false)
  const model = rig.byId('model')
  expect(model.ox).toBeGreaterThan(0.01)
  expect(model.oy).toBeLessThan(-0.01)
  expect(rig.isSettled()).toBe(false)

  // Grab and fling transfers velocity to the node
  const grabbed = rig.startGrab(model.homeX + model.ox, model.homeY + model.oy, 100)
  expect(grabbed?.id).toBe('model')
  rig.moveGrab(0.45, 0.42, 132)
  rig.step(0.016, false)
  rig.releaseGrab()
  expect(Math.hypot(model.vx, model.vy)).toBeGreaterThan(0.1)

  // Leaving the stage allows the spring rig to settle back to exact zero
  rig.cursor = null
  for (let i = 0; i < 400; i++) rig.step(0.02, false)
  expect(rig.isSettled()).toBe(true)
  expect(model.ox).toBe(0)
  expect(model.oy).toBe(0)
})
