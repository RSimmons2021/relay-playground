import { useLayoutEffect, useRef } from 'react'
import { InteractiveRig, OrbField, type RefractRect } from './liquid'
import { flowState, travelMs, ignitionMs, type Field } from './flowState'
import type { Playback } from './usePlayback'

const { sin, cos, PI, hypot, atan2, min, max } = Math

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

function paint(surface: OrbField, field: Field, rig: InteractiveRig, stageHeight: number, reduced: boolean) {
  const { time: t, verdict, released, pulses, ignition, ignitionBloom, arrival } = field
  const { width: w, height: h } = surface
  const yCenter = h / 2
  const r = min(w * 0.16, stageHeight * 0.4)
  const incoming = verdict === 'blocked' ? rose : verdict === 'timeout' ? orange : violet

  for (const side of [-1, 1]) {
    const right = side > 0
    const node = rig.byId(right ? 'user' : 'model')
    const x = w * (node.homeX + node.ox)
    const y = yCenter + node.oy * h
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

    const speed = reduced ? 0 : hypot(node.vx * rig.aspect, node.vy)
    const stretch = reduced ? 1 : 1 + min(0.55, speed * 0.52)
    const dir = speed > 0.01 ? atan2(node.vy, node.vx * rig.aspect) : phase * 0.2

    // Chromatic motion echoes when dragged or flung by the pointer (from minimalist-mobile-design)
    if (!reduced && node.trail.length >= 6) {
      const [tx, ty] = node.trail[node.trail.length - 1]
      const tcx = w * tx
      const tcy = yCenter + (ty - 0.5) * h
      const intensity = min(0.38, (hypot(tcx - x, tcy - y) / max(1, r)) * 0.42) * power
      if (intensity > 0.03) {
        const [cr, cg, cb] = core
        surface.splat(tcx, tcy, r * 0.88 * scale, dir, stretch, [cg, cb, cr], intensity, 2)
        const [mx, my] = node.trail[Math.floor(node.trail.length / 2)]
        surface.splat(
          w * mx,
          yCenter + (my - 0.5) * h,
          r * 0.96 * scale,
          dir,
          stretch,
          [cb, cr, cg],
          intensity * 0.85,
          2,
        )
      }
    }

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

    surface.splat(x, y, r * 1.52 * scale, dir, max(1.08, stretch), halo, 0.68 * power, 1)
    surface.splat(
      x + r * 0.28 * scale * sin(phase),
      y + r * 0.19 * scale * cos(phase),
      r * 0.9 * scale,
      speed > 0.05 ? dir : phase * 0.76,
      max(1.1, stretch),
      core,
      1.6 * power,
      2.4,
    )
    surface.splat(
      x + r * 0.49 * scale * cos(phase),
      y + r * 0.36 * scale * sin(phase),
      r * 0.61 * scale,
      speed > 0.05 ? dir : -phase,
      max(1.15, stretch),
      edge,
      1.6 * power,
      2.4,
    )

    // Orbiting satellites smoothly unfurl outward as User View wakes up and respond to cursor springs
    const orbitSpread = right ? 0.52 + 0.66 * wake + 0.12 * bloom : 1.18
    const moteA = rig.byId(right ? 'user-mote-a' : 'model-mote-a')
    const moteB = rig.byId(right ? 'user-mote-b' : 'model-mote-b')
    for (let i = 0; i < 4; i++) {
      const m = i % 2 === 0 ? moteA : moteB
      const a = i * 1.7 + phase * (right ? 0.4 + 0.22 * bloom : 0.4)
      const mx = x + r * orbitSpread * cos(a) + m.ox * w * 0.65
      const my = y + r * (0.74 * (orbitSpread / 1.18)) * sin(a) + m.oy * h * 0.65
      const ms = reduced ? 1 : 1 + min(0.45, hypot(m.vx * rig.aspect, m.vy) * 0.5)
      const ma = !reduced && hypot(m.vx, m.vy) > 0.04 ? atan2(m.vy, m.vx * rig.aspect) : a
      surface.splat(
        mx,
        my,
        r * (0.08 + 0.023 * i) * (0.75 + 0.25 * wake),
        ma,
        max(1.1, ms),
        i % 2 ? core : edge,
        power * 1.55,
        3.8,
      )
    }
  }

  function stream(p: number, side: number, size: number, phase: number) {
    let x = w * (0.5 + side * 0.316 * p)
    let cy = yCenter + r * 0.18 * sin(PI * p) * cos(phase)
    // Subtle cursor ripple bends passing droplets toward the pointer
    if (!reduced && rig.cursor) {
      const cx = rig.cursor.x * w
      const cyCursor = yCenter + (rig.cursor.y - 0.5) * h
      const dx = cx - x
      const dy = cyCursor - cy
      const d2 = (dx * dx + dy * dy) / max(1, r * r * 3.5)
      const pull = 0.24 / (1 + d2)
      x += dx * pull
      cy += dy * pull
    }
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
    // Skip elements completely outside the canvas bounds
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
  const rigRef = useRef<InteractiveRig | null>(null)
  if (!rigRef.current) rigRef.current = new InteractiveRig()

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
    const rig = rigRef.current!
    let frame = 0
    let lastNow = performance.now()
    let surface: OrbField
    let pixels: ImageData
    let refractBuf: Uint8ClampedArray
    let stageHeight = 0
    let scale = 1
    let glassRects: RefractRect[] = []

    const refreshGlass = () => {
      glassRects = collectGlassRects(el)
    }

    const draw = (now: number) => {
      if (!surface) return
      const { field: f, at, rate } = sample.current
      const stepSec = min(0.05, max(0.001, (now - lastNow) / 1000))
      lastNow = now
      const dtMs = min(50, max(0, now - at)) * rate

      rig.step(stepSec, reduced)

      // Smoothly interpolate ignition/arrival/pulses between React state ticks during playback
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
        rig,
        stageHeight,
        reduced,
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

    const wake = () => {
      if (frame) return
      lastNow = performance.now()
      frame = requestAnimationFrame(loop)
    }

    const loop = (now: number) => {
      frame = 0
      draw(now)
      if (animate || (!reduced && !rig.isSettled())) {
        frame = requestAnimationFrame(loop)
      }
    }

    const toNorm = (e: PointerEvent) => {
      const sr = stage.getBoundingClientRect()
      if (sr.width <= 0 || sr.height <= 0) return null
      return {
        x: (e.clientX - sr.left) / sr.width,
        y: (e.clientY - sr.top) / sr.height,
        inside:
          e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom,
      }
    }

    const updateSpecular = (e: PointerEvent) => {
      const nodes = document.querySelectorAll<HTMLElement>('[data-refract]')
      for (const node of nodes) {
        if (node.offsetParent === null) continue
        const br = node.getBoundingClientRect()
        if (br.width <= 0 || br.height <= 0) continue
        const px = ((e.clientX - br.left) / br.width) * 100
        const py = ((e.clientY - br.top) / br.height) * 100
        node.style.setProperty('--gx', `${max(-25, min(125, px)).toFixed(1)}%`)
        node.style.setProperty('--gy', `${max(-25, min(125, py)).toFixed(1)}%`)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (reduced) return
      updateSpecular(e)
      const p = toNorm(e)
      if (!p) return
      if (rig.grab) {
        rig.moveGrab(p.x, p.y, e.timeStamp)
        rig.cursor = { x: p.x, y: p.y }
        wake()
        return
      }
      if (p.inside) {
        rig.cursor = { x: p.x, y: p.y }
        stage.classList.toggle('can-grab', Boolean(rig.hit(p.x, p.y)))
        wake()
      } else if (rig.cursor) {
        rig.cursor = null
        stage.classList.remove('can-grab')
        wake()
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (reduced || e.button !== 0) return
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, input, [role="slider"], [role="combobox"], [role="tab"]')) return
      const p = toNorm(e)
      if (!p || !p.inside) return
      const grabbed = rig.startGrab(p.x, p.y, e.timeStamp)
      if (grabbed) {
        stage.classList.add('grabbing')
        stage.setPointerCapture?.(e.pointerId)
        wake()
      }
    }

    const onPointerUp = () => {
      if (!rig.grab) return
      rig.releaseGrab()
      stage.classList.remove('grabbing')
      wake()
    }

    const onPointerLeave = () => {
      if (rig.grab) return
      if (rig.cursor) {
        rig.cursor = null
        stage.classList.remove('can-grab')
        wake()
      }
    }

    const resize = new ResizeObserver(() => {
      const ratio = min(1, 360 / max(1, max(el.clientWidth, el.clientHeight)))
      scale = ratio
      el.width = max(1, Math.round(el.clientWidth * ratio))
      el.height = max(1, Math.round(el.clientHeight * ratio))
      surface = new OrbField(el.width, el.height)
      pixels = ctx.createImageData(el.width, el.height)
      refractBuf = new Uint8ClampedArray(pixels.data.length)
      stageHeight = stage.clientHeight * ratio
      rig.aspect = stage.clientWidth / max(1, stage.clientHeight)
      refreshGlass()
      draw(performance.now())
    })
    resize.observe(el)
    window.addEventListener('resize', refreshGlass, { passive: true })
    window.addEventListener('scroll', refreshGlass, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    window.addEventListener('pointercancel', onPointerUp, { passive: true })
    stage.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointerleave', onPointerLeave)

    if (animate || (!reduced && !rig.isSettled())) wake()

    return () => {
      resize.disconnect()
      window.removeEventListener('resize', refreshGlass)
      window.removeEventListener('scroll', refreshGlass)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      stage.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerleave', onPointerLeave)
      stage.classList.remove('grabbing', 'can-grab')
      cancelAnimationFrame(frame)
    }
  }, [animate, still, field.verdict, field.released, reduced])

  return <canvas aria-hidden="true" ref={canvas} />
}
