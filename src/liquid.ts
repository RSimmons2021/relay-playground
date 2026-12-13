// OrbField's shared pigment buffer + optical glass refraction,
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
    const edge = Math.max(3, rect.circle ? Math.min(w, h) * 0.42 : 34 * scale)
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
