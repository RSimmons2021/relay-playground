// Deterministic hand-drawn Canvas 2D stroke engine inspired by cel animation principles:
// seeded per-stroke variation (no per-frame random static), variable-pressure tapered marks,
// double-pass sketchy ovals/frames, curved arrows, underlines, and smooth pen-draw reveal.

export type Point = [number, number]

export interface SketchStroke {
  id: string
  points: Point[]
  width: number
  opacity: number
  /** Normalized progress [start, end] within the step reveal [0..1] */
  window: [number, number]
}

// Fast deterministic PRNG (Mulberry32) seeded from a stable string id + cel index
export function seedFrom(id: string, cel = 0): () => number {
  let h = 2166136261 ^ cel
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let a = h >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Subdivide a polyline with subtle, seeded hand tremor while preserving endpoints */
function wobblePath(raw: Point[], id: string, cel: number, amp = 1.6, stepsPerSeg = 6): Point[] {
  if (raw.length < 2) return raw
  const rand = seedFrom(id, cel)
  const out: Point[] = []
  for (let i = 0; i < raw.length - 1; i++) {
    const [x0, y0] = raw[i]
    const [x1, y1] = raw[i + 1]
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const bow = (rand() - 0.5) * amp * 1.4
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg
      const arch = Math.sin(Math.PI * t) * bow
      const micro = (rand() - 0.5) * amp * 0.45
      out.push([x0 + dx * t + nx * (arch + micro), y0 + dy * t + ny * (arch + micro)])
    }
  }
  out.push(raw[raw.length - 1])
  return out
}

/** Generate a hand-drawn double-pass oval circling a target rectangle */
export function sketchCircle(
  id: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  cel = 0,
  window: [number, number] = [0, 0.55],
): SketchStroke[] {
  const rand = seedFrom(id, cel)
  const strokes: SketchStroke[] = []
  const passes = [
    { suffix: 'a', start: -Math.PI * 0.72, sweep: Math.PI * 2.16, scale: 1, width: 2.6, opacity: 0.92, win: window },
    {
      suffix: 'b',
      start: -Math.PI * 0.66,
      sweep: Math.PI * 1.92,
      scale: 1.045,
      width: 1.5,
      opacity: 0.48,
      win: [window[0] + 0.08, Math.min(1, window[1] + 0.1)] as [number, number],
    },
  ]
  for (const p of passes) {
    const pts: Point[] = []
    const steps = 42
    const tilt = (rand() - 0.5) * 0.12
    const cosT = Math.cos(tilt)
    const sinT = Math.sin(tilt)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const a = p.start + p.sweep * u
      const drift = 1 + (rand() - 0.5) * 0.035 + Math.sin(a * 3 + cel) * 0.022
      const lx = Math.cos(a) * rx * p.scale * drift
      const ly = Math.sin(a) * ry * p.scale * drift
      pts.push([cx + lx * cosT - ly * sinT, cy + lx * sinT + ly * cosT])
    }
    strokes.push({ id: `${id}-${p.suffix}`, points: pts, width: p.width, opacity: p.opacity, window: p.win })
  }
  return strokes
}

/** Generate a hand-drawn sketchy rounded rectangle highlighting a panel/row */
export function sketchBox(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cel = 0,
  window: [number, number] = [0, 0.52],
): SketchStroke[] {
  const pad = 6
  const x0 = x - pad
  const y0 = y - pad
  const x1 = x + w + pad
  const y1 = y + h + pad
  const over = 5
  const primary = wobblePath(
    [
      [x0 - over * 0.4, y0],
      [x1 + over * 0.5, y0 + 1],
      [x1 - 1, y1 + over * 0.4],
      [x0 - over * 0.5, y1 - 1],
      [x0 + 1, y0 - over * 0.3],
    ],
    `${id}-main`,
    cel,
    1.8,
    10,
  )
  const accent = wobblePath(
    [
      [x0 + 3, y1 + 3],
      [x1 - 2, y1 + 2],
    ],
    `${id}-under`,
    cel,
    1.2,
    8,
  )
  return [
    { id: `${id}-main`, points: primary, width: 2.3, opacity: 0.9, window },
    {
      id: `${id}-under`,
      points: accent,
      width: 1.5,
      opacity: 0.48,
      window: [window[0] + 0.14, Math.min(1, window[1] + 0.1)],
    },
  ]
}

/** Generate a sweeping curved hand-drawn arrow from (x0, y0) to (x1, y1) */
export function sketchArrow(
  id: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bend = 0.24,
  cel = 0,
  window: [number, number] = [0.32, 0.92],
): SketchStroke[] {
  const rand = seedFrom(id, cel)
  const dx = x1 - x0
  const dy = y1 - y0
  const dist = Math.hypot(dx, dy) || 1
  const nx = -dy / dist
  const ny = dx / dist
  const cx = (x0 + x1) / 2 + nx * dist * bend
  const cy = (y0 + y1) / 2 + ny * dist * bend

  const shaft: Point[] = []
  const steps = 28
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const inv = 1 - t
    const jx = (rand() - 0.5) * 1.1 * Math.sin(Math.PI * t)
    const jy = (rand() - 0.5) * 1.1 * Math.sin(Math.PI * t)
    shaft.push([
      inv * inv * x0 + 2 * inv * t * cx + t * t * x1 + jx,
      inv * inv * y0 + 2 * inv * t * cy + t * t * y1 + jy,
    ])
  }

  // Tangent at tip for a hand-sketched two-stroke chevron arrowhead
  const prev = shaft[shaft.length - 3] ?? [cx, cy]
  const tipAngle = Math.atan2(y1 - prev[1], x1 - prev[0])
  const headLen = Math.max(11, Math.min(16, dist * 0.14))
  const leftWing: Point = [
    x1 - Math.cos(tipAngle - 0.52) * headLen,
    y1 - Math.sin(tipAngle - 0.52) * headLen,
  ]
  const rightWing: Point = [
    x1 - Math.cos(tipAngle + 0.54) * headLen * 0.95,
    y1 - Math.sin(tipAngle + 0.54) * headLen * 0.95,
  ]

  const headStart = Math.max(window[0], window[1] - 0.18)
  return [
    { id: `${id}-shaft`, points: shaft, width: 2.35, opacity: 0.92, window: [window[0], window[1] - 0.08] },
    {
      id: `${id}-head-l`,
      points: wobblePath([leftWing, [x1, y1]], `${id}-hl`, cel, 0.8, 4),
      width: 2.3,
      opacity: 0.95,
      window: [headStart, window[1]],
    },
    {
      id: `${id}-head-r`,
      points: wobblePath([[x1, y1], rightWing], `${id}-hr`, cel, 0.8, 4),
      width: 2.1,
      opacity: 0.9,
      window: [headStart + 0.04, Math.min(1, window[1] + 0.05)],
    },
  ]
}

/** Generate an expressive double-stroke underline below a horizontal span */
export function sketchUnderline(
  id: string,
  x0: number,
  x1: number,
  y: number,
  cel = 0,
  window: [number, number] = [0.45, 0.96],
): SketchStroke[] {
  return [
    {
      id: `${id}-1`,
      points: wobblePath(
        [
          [x0, y],
          [(x0 + x1) / 2, y - 1.5],
          [x1, y + 0.8],
        ],
        `${id}-1`,
        cel,
        1.5,
        8,
      ),
      width: 2.4,
      opacity: 0.88,
      window,
    },
    {
      id: `${id}-2`,
      points: wobblePath(
        [
          [x0 + (x1 - x0) * 0.08, y + 4.5],
          [x1 - (x1 - x0) * 0.06, y + 3.2],
        ],
        `${id}-2`,
        cel,
        1.1,
        7,
      ),
      width: 1.4,
      opacity: 0.5,
      window: [Math.min(0.95, window[0] + 0.12), Math.min(1, window[1] + 0.04)],
    },
  ]
}

/** Draw a variable-pressure tapered ink stroke revealed up to global progress [0..1] */
export function drawSketchStroke(
  ctx: CanvasRenderingContext2D,
  stroke: SketchStroke,
  progress: number,
  color: string,
) {
  const [start, end] = stroke.window
  const local = end <= start ? 1 : Math.max(0, Math.min(1, (progress - start) / (end - start)))
  if (local <= 0.001 || stroke.points.length < 2) return

  // Ease out the pen travel so strokes accelerate briskly and land gently
  const eased = 1 - (1 - local) ** 2.4
  const totalSegs = stroke.points.length - 1
  const exact = eased * totalSegs
  const full = Math.floor(exact)
  const rem = exact - full

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color

  for (let i = 0; i <= full && i < totalSegs; i++) {
    const [x0, y0] = stroke.points[i]
    const [nx, ny] = stroke.points[i + 1]
    const x1 = i === full ? x0 + (nx - x0) * rem : nx
    const y1 = i === full ? y0 + (ny - y0) * rem : ny
    const u = (i + 0.5) / totalSegs
    // Taper gently at entry and exit like a real fountain pen / marker nib
    const taper = Math.sin(Math.PI * Math.min(1, Math.max(0.05, u))) ** 0.45
    ctx.lineWidth = Math.max(0.8, stroke.width * (0.55 + 0.55 * taper))
    ctx.globalAlpha = stroke.opacity * (0.72 + 0.28 * taper)
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  ctx.restore()
}
