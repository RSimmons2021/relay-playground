// OrbField's shared pigment buffer. Resolve once after all sources have mixed.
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
}
