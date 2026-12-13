import { useLayoutEffect, useRef } from 'react'
import { OrbField, type RefractRect } from './liquid'
import { flowState, travelMs, ignitionMs, type Field } from './flowState'
import type { Playback } from './usePlayback'

const { sin, cos, PI, min, max } = Math

const violet = [80, 69, 247],
  sky = [119, 216, 255],
  mint = [24, 205, 176],
  rose = [251, 78, 146],
  orange = [255, 118, 60],
  gold = [255, 189, 99],
  mist = [150, 158, 198]

function mixColor(a: number[], b: number[], t: number): number[] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function paint(surface: OrbField, field: Field, stageHeight: number) {
  const { time: t, verdict, released, pulses, ignition, ignitionBloom, arrival } = field
  const { width: w, height: h } = surface
  const yCenter = h / 2
  const r = min(w * 0.16, stageHeight * 0.4)
  const incoming = verdict === 'blocked' ? rose : verdict === 'timeout' ? orange : violet

  for (const side of [-1, 1]) {
    const right = side > 0
    const x = w * (0.5 + side * 0.319)
    const y = yCenter
    const phase = t * 0.92 + side * 2

    // Smooth, organic awakening on the User View orb instead of a hard 0.19 -> 1 snap.
    const wake = right ? ignition : 1
    const bloom = right ? ignitionBloom : 0
    const ripple = right ? arrival : 0
    const power = right ? 0.15 + 0.85 * wake + 0.12 * bloom + 0.08 * ripple : 1
    const scale = right ? 0.76 + 0.24 * wake + 0.1 * bloom + 0.05 * ripple : 1

    const core = right ? mixColor(mist, sky, wake) : incoming
    const halo = right ? mixColor(mist, gold, wake) : sky
    const edge = right ? mixColor(sky, mint, wake) : verdict === 'clear' ? rose : gold

    // Luminous awakening crest expanding smoothly when User View turns on
    if (right && bloom > 0.01) {
      const crestR = r * (1.15 + 0.75 * wake)
      surface.splat(x, y, crestR, phase * 0.35, 1.06, mixColor(gold, sky, 0.55), 0.72 * bloom, 1.35)
      surface.splat(x, y, crestR * 0.78, -phase * 0.4, 1.12, mint, 0.55 * bloom, 2.0)
    }

    // Sympathetic pulse halo whenever a subsequent passing batch arrives
    if (right && ripple > 0.01 && bloom < 0.25) {
      surface.splat(x, y, r * (1.35 + 0.22 * ripple), phase * 0.25, 1.08, mint, 0.48 * ripple, 1.6)
    }

    surface.splat(x, y, r * 1.52 * scale, phase * 0.2, 1.08, halo, 0.68 * power, 1)
    surface.splat(
      x + r * 0.28 * scale * sin(phase),
      y + r * 0.19 * scale * cos(phase),
      r * 0.9 * scale,
      phase * 0.76,
      1.1,
      core,
      1.6 * power,
      2.4,
    )
    surface.splat(
      x + r * 0.49 * scale * cos(phase),
      y + r * 0.36 * scale * sin(phase),
      r * 0.61 * scale,
      -phase,
      1.15,
      edge,
      1.6 * power,
      2.4,
    )

    // Orbiting satellites smoothly unfurl outward as User View wakes up
    const orbitSpread = right ? 0.52 + 0.66 * wake + 0.12 * bloom : 1.18
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + phase * (right ? 0.4 + 0.22 * bloom : 0.4)
      const mx = x + r * orbitSpread * cos(a)
      const my = y + r * (0.74 * (orbitSpread / 1.18)) * sin(a)
      surface.splat(
        mx,
        my,
        r * (0.08 + 0.023 * i) * (0.75 + 0.25 * wake),
        a,
        1.1,
        i % 2 ? core : edge,
        power * 1.55,
        3.8,
      )
    }
  }

  function stream(p: number, side: number, size: number, phase: number) {
    const x = w * (0.5 + side * 0.316 * p)
    const cy = yCenter + r * 0.18 * sin(PI * p) * cos(phase)
    const color = side < 0 ? incoming : sky
    surface.splat(x, cy, size, 0, 1.24, color, 1.6, 3.8)
    surface.splat(x - size * 0.58, cy, size * 0.86, 0, 1.25, side < 0 ? rose : [26, 205, 181], 0.65, 2)
  }

  for (let i = 0; i < 6; i++) {
    const p = 1 - ((t * 0.42 + i / 6) % 1)
    stream(p, -1, r * (0.12 + 0.06 * cos(i * 3)) * sin(PI * p) ** 0.5, t + i)
  }
  if (released && ignition > 0.08) {
    for (let i = 1; i <= 4; i++) {
      stream(i / 5, 1, r * (0.065 + 0.025 * sin(i * 4)) * (0.4 + 0.6 * ignition), i * 0.8)
    }
  }
  for (const p of pulses) stream(p, 1, r * 0.21 * sin(PI * p) ** 0.5, t)
}

function collectGlassRects(canvasEl: HTMLCanvasElement): RefractRect[] {
  const cr = canvasEl.getBoundingClientRect()
  if (cr.width <= 0 || cr.height <= 0) return []
  const rects: RefractRect[] = []
  const nodes = document.querySelectorAll<HTMLElement>('[data-refract]')
  for (const node of nodes) {
    if (node.offsetParent === null) continue
    const br = node.getBoundingClientRect()
    if (br.width < 8 || br.height < 8) continue
    if (br.bottom <= cr.top || br.top >= cr.bottom || br.right <= cr.left || br.left >= cr.right) continue
    const kind = node.dataset.refract
    rects.push({
      left: br.left - cr.left,
      top: br.top - cr.top,
      width: br.width,
      height: br.height,
      circle: kind === 'circle',
      radius: kind === 'pill' ? br.height / 2 : 26,
      dispersion: kind === 'circle' ? 1.55 : 1.05,
    })
  }
  return rects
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
    const stage = el.parentElement!
    const ctx = el.getContext('2d')
    if (!ctx) return
    let frame = 0
    let surface: OrbField
    let pixels: ImageData
    let refractBuf: Uint8ClampedArray
    let stageHeight = 0
    let scale = 1
    let glassRects: RefractRect[] = []

    const refreshGlass = () => {
      glassRects = collectGlassRects(el)
      if (!animate && surface) draw(performance.now())
    }

    const draw = (now: number) => {
      if (!surface) return
      const { field: f, at, rate } = sample.current
      const dtMs = min(50, max(0, now - at)) * rate
      const liveMs = dtMs > 0 ? dtMs : 0
      const livePulses = f.pulses.map((p) => min(1, p + liveMs / travelMs))
      const liveIgnition =
        liveMs > 0 && f.released && f.ignition < 1 && !reduced
          ? min(1, f.ignition + (liveMs / ignitionMs) * 0.9)
          : f.ignition

      paint(
        surface,
        {
          ...f,
          time: f.time + liveMs / 1000,
          pulses: livePulses,
          ignition: liveIgnition,
        },
        stageHeight,
      )
      surface.resolve(pixels.data)

      if (glassRects.length && refractBuf) {
        refractBuf.set(pixels.data)
        for (const rect of glassRects) {
          surface.refract(pixels.data, refractBuf, rect, scale)
        }
      }
      ctx.putImageData(pixels, 0, 0)
    }

    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }

    const syncAndDraw = () => {
      const cw = el.clientWidth
      const ch = el.clientHeight
      if (cw <= 0 || ch <= 0) return
      const ratio = min(1, 360 / max(1, max(cw, ch)))
      const nextW = max(1, Math.round(cw * ratio))
      const nextH = max(1, Math.round(ch * ratio))
      scale = ratio
      if (!surface || el.width !== nextW || el.height !== nextH) {
        el.width = nextW
        el.height = nextH
        surface = new OrbField(nextW, nextH)
        pixels = ctx.createImageData(nextW, nextH)
        refractBuf = new Uint8ClampedArray(pixels.data.length)
      }
      stageHeight = stage.clientHeight * ratio
      glassRects = collectGlassRects(el)
      draw(performance.now())
    }

    syncAndDraw()
    const resize = new ResizeObserver(syncAndDraw)
    resize.observe(el)
    window.addEventListener('resize', refreshGlass, { passive: true })
    window.addEventListener('scroll', refreshGlass, { passive: true })

    if (animate) frame = requestAnimationFrame(loop)

    return () => {
      resize.disconnect()
      window.removeEventListener('resize', refreshGlass)
      window.removeEventListener('scroll', refreshGlass)
      cancelAnimationFrame(frame)
    }
  }, [animate, still, field.verdict, field.released, reduced])

  return <canvas aria-hidden="true" ref={canvas} />
}
