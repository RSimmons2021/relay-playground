import { useLayoutEffect, useRef } from 'react'
import { drop } from './liquid'
import { flowState, travelMs, type Field } from './flowState'
import type { Playback } from './usePlayback'

const { sin, cos, PI } = Math

function paint(c: CanvasRenderingContext2D, w: number, h: number, field: Field) {
  const { time: t, verdict, pulses, released } = field
  const radius = Math.min(0.13 * w, 0.331 * h)
  const axis = h / 2
  const inlet = verdict === 'blocked' ? 341 : verdict === 'timeout' ? 26 : 242 + 20 * sin(0.86 * t)
  const outlet = 177 + 13 * cos(0.9 * t)
  c.clearRect(0, 0, w, h)
  for (const side of [-1, 1]) {
    const right = side > 0
    const hue = right ? outlet : inlet
    const color = (l: number, alpha: number) => `hsla(${hue},96%,${l}%,${alpha})`
    const origin = w * (0.5 + side * 0.318)
    const y = axis + radius * 0.07 * sin(t + side)
    c.save()
    if (right && !released) c.globalAlpha = 0.18
    const reach = radius * 1.74
    c.save()
    c.translate(origin, axis)
    c.scale(1, 0.79)
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, reach)
    halo.addColorStop(0, color(65, 0.7))
    halo.addColorStop(1, color(75, 0))
    c.fillStyle = halo
    c.fillRect(-reach, -reach, 2 * reach, 2 * reach)
    c.restore()
    // Curved filaments connect both reservoirs to the checkpoint.
    for (let i = 0; i < 24; i++) {
      const q = i / 23
      c.beginPath()
      c.moveTo(w * 0.5, axis)
      c.bezierCurveTo(
        w * (0.5 + 0.14 * side),
        axis + radius * (q - 0.5 + 0.24 * sin(t + q * 3)),
        origin,
        y + radius * (0.7 - q),
        w * (0.5 + 0.52 * side),
        axis + radius * (q - 0.5) * 2,
      )
      c.strokeStyle = i % 3 === 0 ? '#ffffffab' : color(67, 0.28)
      c.lineWidth = i % 5 === 0 ? 1.4 : 0.6
      c.stroke()
    }
    const phase = t * 1.22 + 1.9 * side
    drop(c, origin, y, radius, phase, hue, 1.06 + 0.055 * cos(t), true)
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4 + 0.16 * sin(phase + i)
      const distance = (1.1 + (0.41 * (i % 3)) / 2 + 0.08 * sin(phase + i)) * radius
      drop(
        c,
        origin + cos(angle) * distance,
        y + sin(angle) * distance * 0.83,
        radius * (0.035 + 0.014 * (i % 4) ** 2),
        phase + i,
        hue + 20 * sin(i),
      )
    }
    c.restore()
  }
  // Inbound beads recede into the lens. Only a release creates a moving crest beyond it.
  for (let i = 0; i < 7; i++) {
    const p = (i / 7 + t * 0.45) % 1
    const r = radius * (0.13 + 0.085 * sin(i * 4 + 1)) * sin(PI * p) ** 0.5
    drop(c, w * (0.22 + 0.28 * p), axis + radius * 0.19 * sin(5 * p + i + t), r, t + i, inlet + 23 * p, 1.29)
  }
  if (released) {
    // A trail of settled droplets remains visible between releases.
    for (let i = 0; i < 6; i++) {
      const p = (i + 0.8) / 7
      drop(
        c,
        w * (0.54 + 0.22 * p),
        axis + radius * 0.2 * sin(p * 6 + i * 0.22),
        radius * (0.036 + 0.084 * cos(i * 1.3) ** 2),
        t - i,
        211 - 42 * p,
      )
    }
  }
  for (const p of pulses) {
    for (let i = 0; i < 5; i++) {
      const x = Math.max(0, (p - 0.068 * i) / (1 - 0.068 * i))
      drop(
        c,
        w * (0.5 + 0.32 * x),
        axis + radius * 0.21 * sin(PI * x) * cos(i * 4 + t),
        radius * (0.245 - 0.045 * i) * Math.min(1, (1 - x) * 5),
        t + i,
        221 - 49 * x,
        1.25,
      )
    }
  }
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
    const draw = (now: number) => {
      const { field, at, rate } = sample.current
      const dt = Math.min(50, Math.max(0, now - at)) * rate
      paint(ctx, el.clientWidth, el.clientHeight, {
        ...field,
        time: field.time + dt / 1000,
        pulses: field.pulses.map((p) => Math.min(1, p + dt / travelMs)),
      })
    }
    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2, 2400 / el.clientWidth)
      el.width = el.clientWidth * ratio
      el.height = el.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (!animate) draw(performance.now())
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
