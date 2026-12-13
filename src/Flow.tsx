import { useLayoutEffect, useRef } from 'react'
import { OrbField } from './liquid'
import { flowState, travelMs, type Field } from './flowState'
import type { Playback } from './usePlayback'

const { sin, cos, PI } = Math

const violet = [80, 69, 247],
  sky = [119, 216, 255],
  rose = [251, 78, 146],
  orange = [255, 118, 60],
  gold = [255, 189, 99]
function paint(surface: OrbField, field: Field, stageHeight: number) {
  const { time: t, verdict, released, pulses } = field
  const { width: w, height: h } = surface
  const y = h / 2
  const r = Math.min(w * 0.16, stageHeight * 0.4)
  const incoming = verdict === 'blocked' ? rose : verdict === 'timeout' ? orange : violet
  for (const side of [-1, 1]) {
    const right = side > 0
    const x = w * (0.5 + side * 0.319)
    const phase = t * 0.92 + side * 2
    const power = right && !released ? 0.19 : 1
    const core = right ? sky : incoming
    const halo = right ? gold : sky
    const edge = right ? [24, 205, 176] : verdict === 'clear' ? rose : gold
    surface.splat(x, y, r * 1.52, phase * 0.2, 1.08, halo, 0.68 * power, 1)
    surface.splat(
      x + r * 0.28 * sin(phase),
      y + r * 0.19 * cos(phase),
      r * 0.9,
      phase * 0.76,
      1.1,
      core,
      1.6 * power,
      2.4,
    )
    surface.splat(
      x + r * 0.49 * cos(phase),
      y + r * 0.36 * sin(phase),
      r * 0.61,
      -phase,
      1.15,
      edge,
      1.6 * power,
      2.4,
    )
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + phase * 0.4
      surface.splat(
        x + r * 1.18 * cos(a),
        y + r * 0.74 * sin(a),
        r * (0.08 + 0.023 * i),
        a,
        1.1,
        i % 2 ? core : edge,
        power * 1.6,
        3.8,
      )
    }
  }
  function stream(p: number, side: number, size: number, phase: number) {
    const x = w * (0.5 + side * 0.316 * p)
    const cy = y + r * 0.18 * sin(PI * p) * cos(phase)
    const color = side < 0 ? incoming : sky
    surface.splat(x, cy, size, 0, 1.24, color, 1.6, 3.8)
    surface.splat(x - size * 0.58, cy, size * 0.86, 0, 1.25, side < 0 ? rose : [26, 205, 181], 0.65, 2)
  }
  for (let i = 0; i < 6; i++) {
    const p = 1 - ((t * 0.42 + i / 6) % 1)
    stream(p, -1, r * (0.12 + 0.06 * cos(i * 3)) * sin(PI * p) ** 0.5, t + i)
  }
  if (released) for (let i = 1; i <= 4; i++) stream(i / 5, 1, r * (0.065 + 0.025 * sin(i * 4)), i * 0.8)
  for (const p of pulses) stream(p, 1, r * 0.21 * sin(PI * p) ** 0.5, t)
}

export function Flow({
  state,
  events,
  stream,
  reduced,
}: Pick<Playback, 'state' | 'events' | 'stream' | 'reduced'>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const field = flowState(events, stream, state.ms, reduced)
  const sample = useRef({ field, at: 0, rate: 0 })
  const animate = state.playing && !reduced
  useLayoutEffect(() => {
    sample.current = {
      field,
      at: performance.now(),
      rate: animate ? state.speed : 0,
    }
  }, [field, state.speed, animate])
  const still = animate ? null : field.time
  useLayoutEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    let frame = 0
    let surface: OrbField
    let pixels: ImageData
    let stageHeight = 0
    const draw = (now: number) => {
      const { field, at, rate } = sample.current
      const dt = Math.min(50, Math.max(0, now - at)) * rate
      if (!surface) return
      paint(
        surface,
        {
          ...field,
          time: field.time + dt / 1000,
          pulses: field.pulses.map((p) => Math.min(1, p + dt / travelMs)),
        },
        stageHeight,
      )
      surface.resolve(pixels.data)
      ctx.putImageData(pixels, 0, 0)
    }
    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(1, 360 / Math.max(el.clientWidth, el.clientHeight))
      el.width = Math.max(1, Math.round(el.clientWidth * ratio))
      el.height = Math.max(1, Math.round(el.clientHeight * ratio))
      surface = new OrbField(el.width, el.height)
      pixels = ctx.createImageData(el.width, el.height)
      stageHeight = el.parentElement!.clientHeight * ratio
      draw(performance.now())
    })
    resize.observe(el)
    if (animate) frame = requestAnimationFrame(loop)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [animate, still, field.verdict, field.released, reduced])
  return <canvas aria-hidden="true" ref={canvas} />
}
