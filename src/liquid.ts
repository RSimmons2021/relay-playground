type Brush = CanvasRenderingContext2D
const { cos, sin, PI } = Math
const turn = 2 * PI

// Sample one silhouette for the meniscus, reflected light and interior folds.
// The same low frequencies reach each layer with a slight phase lag.
function outline(t: number, depth: number, from = 0, to = turn, density = 24) {
  const path = new Path2D()
  const steps = Math.ceil(density * (to - from))
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps
    const r =
      depth * (1 + 0.087 * sin(3 * a + t) + 0.058 * cos(2 * a - 0.8 * t) + 0.036 * sin(5 * a - 0.6 * t))
    path.lineTo(cos(a) * r, sin(a) * r)
  }
  return path
}

export function drop(
  c: Brush,
  x: number,
  y: number,
  radius: number,
  t: number,
  hue: number,
  stretch = 1,
  reservoir = false,
) {
  if (radius < 0.5) return
  c.save()
  c.translate(x, y)
  c.scale(radius * stretch, radius)
  const paint = (offset: number, light: number, alpha = 1) =>
    `hsla(${hue + offset}, 97%, ${light}%, ${alpha})`
  // Reserve the folded surface for the two reservoirs, even on a narrow screen.
  if (!reservoir) {
    const lens = c.createRadialGradient(-0.36, -0.62, 0.03, 0, 0, 1.1)
    lens.addColorStop(0, '#ffffff')
    lens.addColorStop(0.28, paint(31, 79))
    lens.addColorStop(0.61, paint(0, 57))
    lens.addColorStop(0.85, paint(-33, 69))
    lens.addColorStop(1, '#ffffff')
    c.fillStyle = lens
    const path = outline(t, 1, 0, turn, 7)
    c.fill(path)
    c.strokeStyle = '#ffffffb5'
    c.lineWidth = 0.048
    c.stroke(path)
    c.restore()
    return
  }
  function glow(x: number, y: number, r: number, offset: number, light: number, alpha = 1) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r)
    // Fade to the same hue at zero alpha to avoid a muddy black fringe.
    gradient.addColorStop(0, paint(offset, light, alpha))
    gradient.addColorStop(1, paint(offset, light, 0))
    c.fillStyle = gradient
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const shell = outline(t, 1)
  c.clip(shell)
  const pool = c.createLinearGradient(-0.5, -1, 0.6, 1)
  ;['#ffffff', paint(-28, 77), paint(0, 57), paint(40, 69), paint(72, 90), '#fff'].forEach((color, i) =>
    pool.addColorStop(i / 5, color),
  )
  c.fillStyle = pool
  c.fillRect(-1.3, -1.3, 2.6, 2.6)
  glow(-0.47, 0.42, 1, -22, 46)
  glow(0.51, -0.34, 0.86, 46, 61)
  glow(0.32 * sin(t), -0.47, 0.89, 0, 100, 0.91)
  glow(0.38, 0.45, 0.66, 98, 76)
  for (const sign of [-1, 1]) {
    c.save()
    c.translate(0.17 * sin(0.9 * t), sign * (0.49 + 0.11 * cos(t)))
    c.rotate(0.58 * sin(t * 0.68 + sign))
    const fold = outline(t + sign, 0.97)
    const glaze = c.createRadialGradient(0, 0, 0.24, 0, 0, 1.05)
    glaze.addColorStop(0, paint(sign * 25, 54, 0))
    glaze.addColorStop(0.55, paint(sign * 25, 54, 0.12))
    glaze.addColorStop(0.88, paint(sign * 49, 83, 0.52))
    glaze.addColorStop(1, '#ffffffb0')
    c.fillStyle = glaze
    c.fill(fold)
    c.restore()
  }
  glow(0.16 * cos(t), 0.18 * sin(t), 0.75, 0, 54, 0.42)
  glow(-0.29, -0.44, 0.5, 0, 100, 0.68)
  glow(0.49, 0.46, 0.5, 46 - hue, 93, 0.78)
  glow(-0.03, 0.72, 0.37, -48, 65, 0.86)
  glow(-0.55, 0.26, 0.45, -12, 48, 0.61)
  // Several nested strokes give the edge thickness without a blur filter.
  for (const [width, color] of [
    [0.18, '#ffffff21'],
    [0.12, paint(-24, 41, 0.25)],
    [0.068, '#ffffff9a'],
    [0.018, '#ffffffea'],
  ] as const) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke(shell)
  }
  c.lineCap = 'round'
  for (const [start, end, depth, width] of [
    [3.53, 4.56, 0.92, 0.032],
    [4.69, 4.8, 0.92, 0.025],
    [0.34, 1.27, 0.94, 0.032],
    [1.39, 2.54, 0.86, 0.012],
    [5, 6.13, 0.975, 0.018],
  ]) {
    c.lineWidth = width
    c.strokeStyle = '#ffffffed'
    c.stroke(outline(t, depth, start, end))
  }
  c.restore()
}
