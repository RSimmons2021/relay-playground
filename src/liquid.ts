// OrbField's shared pigment buffer + optical glass refraction + interactive spring physics,
// adapted from minimalist-mobile-design/field.js for Relay's streaming policy field.

export interface RefractRect {
  left: number
  top: number
  width: number
  height: number
  radius?: number
  circle?: boolean
  dispersion?: number
}

export class OrbField {
  private light: Float32Array
  width: number
  height: number

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.light = new Float32Array(width * height * 4)
  }

  splat(
    cx: number,
    cy: number,
    r: number,
    angle: number,
    stretch: number,
    color: number[],
    weight: number,
    softness: number,
  ) {
    if (r < 0.4) return
    const w = this.width,
      h = this.height
    const reach = r * stretch * 1.6
    const left = Math.max(0, Math.floor(cx - reach)),
      right = Math.min(w, Math.ceil(cx + reach))
    const top = Math.max(0, Math.floor(cy - reach)),
      bottom = Math.min(h, Math.ceil(cy + reach))
    const sine = Math.sin(angle) / r,
      cosine = Math.cos(angle) / r
    const pixels = this.light
    for (let y = top; y < bottom; y++) {
      const dy = y - cy
      for (let x = left; x < right; x++) {
        const dx = x - cx
        const u = (dx * cosine + dy * sine) / stretch,
          v = (dy * cosine - dx * sine) * stretch
        const d = u * u + v * v
        if (d >= 2.56) continue
        const strength = (weight * (1 - d / 2.56) ** 2) / (1 + softness * d * d)
        const p = (y * w + x) * 4
        pixels[p] += strength * color[0]
        pixels[p + 1] += strength * color[1]
        pixels[p + 2] += strength * color[2]
        pixels[p + 3] += strength
      }
    }
  }

  resolve(output: Uint8ClampedArray) {
    for (let i = 0; i < output.length; i += 4) {
      const mass = this.light[i + 3]
      const blend = Math.min(1, mass * 0.83)
      // The browser composites the original smoothstep against the theme's paper.
      output[i + 3] = 255 * blend * blend * (3 - 2 * blend) * 0.94
      for (let k = 0; k < 3; k++) output[i + k] = this.light[i + k] / Math.max(0.001, mass)
    }
    this.light.fill(0)
  }

  // Optical bevel refraction with subtle prismatic RGB dispersion for floating glass panels & lenses.
  refract(output: Uint8ClampedArray, source: Uint8ClampedArray, rect: RefractRect, scale: number) {
    const x0 = rect.left * scale
    const y0 = rect.top * scale
    const w = rect.width * scale
    const h = rect.height * scale
    if (w < 2 || h < 2) return
    const radius = rect.circle
      ? Math.min(w, h) / 2
      : Math.min(w / 2, h / 2, (rect.radius ?? 30) * scale)
    const edge = Math.max(3, (rect.circle ? Math.min(w, h) * 0.42 : 34 * scale))
    const disp = (rect.dispersion ?? 1.15) * Math.max(0.55, Math.min(1.5, scale * 2.2))

    const yStart = Math.max(0, Math.ceil(y0))
    const yEnd = Math.min(this.height, Math.floor(y0 + h))
    const xStart = Math.max(0, Math.ceil(x0))
    const xEnd = Math.min(this.width, Math.floor(x0 + w))
    const maxW = this.width - 1
    const maxH = this.height - 1

    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const u = x - x0 - w / 2
        const v = y - y0 - h / 2
        let depth: number
        if (rect.circle) {
          depth = radius - Math.hypot(u, v)
        } else {
          const dx = Math.abs(u) - w / 2 + radius
          const dy = Math.abs(v) - h / 2 + radius
          depth = radius - Math.min(0, Math.max(dx, dy)) - Math.hypot(Math.max(0, dx), Math.max(0, dy))
        }
        if (depth < 0) continue

        const rim = Math.max(0, 1 - depth / edge)
        const rim2 = rim * rim
        const bend = (rect.circle ? 0.11 : 0.065) + (rect.circle ? 0.28 : 0.22) * rim2
        const bx = x - u * bend
        const by = y - v * bend

        const len = Math.max(1, Math.hypot(u, v))
        const nx = (u / len) * disp * rim2
        const ny = (v / len) * disp * rim2

        const rx = Math.max(0, Math.min(maxW, Math.round(bx - nx)))
        const ry = Math.max(0, Math.min(maxH, Math.round(by - ny)))
        const gx = Math.max(0, Math.min(maxW, Math.round(bx)))
        const gy = Math.max(0, Math.min(maxH, Math.round(by)))
        const bx2 = Math.max(0, Math.min(maxW, Math.round(bx + nx)))
        const by2 = Math.max(0, Math.min(maxH, Math.round(by + ny)))

        const dest = (y * this.width + x) * 4
        const srcR = (ry * this.width + rx) * 4
        const srcG = (gy * this.width + gx) * 4
        const srcB = (by2 * this.width + bx2) * 4

        // Blend chromatic channels with a subtle edge caustic lift when light is present
        const alpha = Math.max(source[srcG + 3], (source[srcR + 3] + source[srcB + 3]) * 0.5)
        const lift = rim2 * (alpha > 12 ? 16 : 0)
        output[dest] = Math.min(255, source[srcR] + lift)
        output[dest + 1] = Math.min(255, source[srcG] + lift * 0.92)
        output[dest + 2] = Math.min(255, source[srcB] + lift * 1.1)
        output[dest + 3] = Math.min(255, alpha + rim2 * (alpha > 12 ? 20 : 0))
      }
    }
  }
}

export interface PointerPoint {
  x: number
  y: number
}

export interface InteractiveNode {
  id: string
  homeX: number
  homeY: number
  radius: number
  ox: number
  oy: number
  vx: number
  vy: number
  trail: [number, number][]
}

export interface GrabState {
  node: InteractiveNode
  x: number
  y: number
  vx: number
  vy: number
  time: number
}

// Spring-coupled interactive orb rig matching minimalist-mobile-design/field.js feel:
// cursor attraction, soft orb-to-orb repulsion, click-and-grab flinging, velocity stretch, and trails.
export class InteractiveRig {
  nodes: InteractiveNode[]
  cursor: PointerPoint | null = null
  grab: GrabState | null = null
  aspect = 1.6

  constructor() {
    this.nodes = [
      { id: 'model', homeX: 0.181, homeY: 0.5, radius: 0.145, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
      { id: 'user', homeX: 0.819, homeY: 0.5, radius: 0.145, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
      { id: 'model-mote-a', homeX: 0.11, homeY: 0.36, radius: 0.052, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
      { id: 'model-mote-b', homeX: 0.25, homeY: 0.64, radius: 0.052, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
      { id: 'user-mote-a', homeX: 0.75, homeY: 0.36, radius: 0.052, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
      { id: 'user-mote-b', homeX: 0.89, homeY: 0.64, radius: 0.052, ox: 0, oy: 0, vx: 0, vy: 0, trail: [] },
    ]
  }

  byId(id: string): InteractiveNode {
    return this.nodes.find((n) => n.id === id) ?? this.nodes[0]
  }

  hit(x: number, y: number): InteractiveNode | null {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i]
      const nx = n.homeX + n.ox
      const ny = n.homeY + n.oy
      const dist = Math.hypot((nx - x) * this.aspect, ny - y)
      if (dist < Math.max(0.08, n.radius * 1.25)) return n
    }
    return null
  }

  startGrab(x: number, y: number, time: number): InteractiveNode | null {
    const node = this.hit(x, y)
    if (!node) return null
    this.grab = { node, x, y, vx: 0, vy: 0, time }
    return node
  }

  moveGrab(x: number, y: number, time: number) {
    if (!this.grab) return
    const dt = Math.max(0.008, Math.min(0.06, (time - this.grab.time) / 1000))
    const vx = Math.max(-2.6, Math.min(2.6, (x - this.grab.x) / dt))
    const vy = Math.max(-2.6, Math.min(2.6, (y - this.grab.y) / dt))
    this.grab.vx = this.grab.vx * 0.45 + vx * 0.55
    this.grab.vy = this.grab.vy * 0.45 + vy * 0.55
    this.grab.x = x
    this.grab.y = y
    this.grab.time = time
  }

  releaseGrab() {
    if (!this.grab) return
    const { node, vx, vy } = this.grab
    node.vx = vx * 0.52
    node.vy = vy * 0.52
    this.grab = null
  }

  reset() {
    this.cursor = null
    this.grab = null
    for (const n of this.nodes) {
      n.ox = 0
      n.oy = 0
      n.vx = 0
      n.vy = 0
      n.trail.length = 0
    }
  }

  isSettled(): boolean {
    if (this.cursor || this.grab) return false
    for (const n of this.nodes) {
      if (Math.abs(n.ox) > 0.0004 || Math.abs(n.oy) > 0.0004 || Math.abs(n.vx) > 0.001 || Math.abs(n.vy) > 0.001) {
        return false
      }
    }
    return true
  }

  step(dt: number, still: boolean) {
    if (still) {
      for (const n of this.nodes) n.trail.length = 0
      return
    }
    const clampedDt = Math.min(0.05, Math.max(0.001, dt))
    const aspect = this.aspect

    for (const n of this.nodes) {
      const px = n.homeX + n.ox
      const py = n.homeY + n.oy
      // Restoring spring back toward lane anchor
      let ax = -n.ox * 6.4
      let ay = -n.oy * 6.4

      if (this.grab?.node === n) {
        ax = (this.grab.x - px) * 210
        ay = (this.grab.y - py) * 210
      } else {
        if (this.cursor) {
          const dx = this.cursor.x - px
          const dy = this.cursor.y - py
          const d2 = dx * dx * aspect * aspect + dy * dy
          const pull = (n.radius > 0.1 ? 11.5 : 16.0) / (1 + 6 * d2)
          ax += dx * pull
          ay += dy * pull
        }
        // Soft repulsion between neighboring nodes so orbs deflect organically
        for (const other of this.nodes) {
          if (other === n) continue
          const ox = other.homeX + other.ox
          const oy = other.homeY + other.oy
          const dx = px - ox
          const dy = py - oy
          const dist = Math.max(0.001, Math.hypot(dx * aspect, dy))
          const overlap = (n.radius + other.radius) * 0.72 - dist
          if (overlap > 0) {
            ax += (dx * overlap * 8) / dist
            ay += (dy * overlap * 8) / dist
          }
        }
      }

      const drag = Math.exp(-(this.grab?.node === n ? 18 : 3.2) * clampedDt)
      n.vx = (n.vx + ax * clampedDt) * drag
      n.vy = (n.vy + ay * clampedDt) * drag
      n.ox += n.vx * clampedDt
      n.oy += n.vy * clampedDt

      // Keep orbs comfortably inside the stage bounds
      const maxX = n.radius > 0.1 ? 0.24 : 0.34
      const maxY = 0.34
      if (Math.abs(n.ox) > maxX) {
        n.ox = Math.sign(n.ox) * maxX
        n.vx *= -0.5
      }
      if (Math.abs(n.oy) > maxY) {
        n.oy = Math.sign(n.oy) * maxY
        n.vy *= -0.5
      }

      const speed = Math.hypot(n.vx * aspect, n.vy)
      if (speed > 0.06 || this.grab?.node === n) {
        n.trail.unshift([n.homeX + n.ox, n.homeY + n.oy])
        if (n.trail.length > 8) n.trail.pop()
      } else if (n.trail.length) {
        n.trail.pop()
      }

      // Snap tiny residuals to exact zero when idle so paused seeks stay deterministic
      if (!this.cursor && !this.grab && Math.abs(n.ox) < 0.0004 && Math.abs(n.oy) < 0.0004 && speed < 0.002) {
        n.ox = 0
        n.oy = 0
        n.vx = 0
        n.vy = 0
      }
    }
  }
}
