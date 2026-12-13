import { describe, expect, it } from 'vitest'
import { seedFrom, sketchArrow, sketchBox, sketchCircle, sketchUnderline } from './sketch'

describe('hand-drawn sketch engine', () => {
  it('produces identical deterministic geometry for the same id and cel', () => {
    const r1 = seedFrom('checkpoint-ring', 0)
    const r2 = seedFrom('checkpoint-ring', 0)
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()])

    const a = sketchCircle('ring', 200, 150, 60, 60, 0)
    const b = sketchCircle('ring', 200, 150, 60, 60, 0)
    const c = sketchCircle('ring', 200, 150, 60, 60, 1)
    expect(a).toEqual(b)
    expect(a[0].points).not.toEqual(c[0].points)
  })

  it('generates double-pass boxes, curved arrows with tips, and underlines with valid reveal windows', () => {
    const box = sketchBox('sdk', 100, 200, 300, 40)
    const arrow = sketchArrow('lead', 100, 100, 280, 240)
    const under = sketchUnderline('sub', 50, 250, 300)

    expect(box).toHaveLength(2)
    expect(arrow).toHaveLength(3)
    expect(under).toHaveLength(2)
    for (const stroke of [...box, ...arrow, ...under]) {
      expect(stroke.points.length).toBeGreaterThanOrEqual(2)
      expect(stroke.window[0]).toBeGreaterThanOrEqual(0)
      expect(stroke.window[1]).toBeLessThanOrEqual(1)
      expect(stroke.window[1]).toBeGreaterThan(stroke.window[0])
    }
  })
})
