import { useEffect, useRef } from 'react'

// Seeded beads keep their positions when a trace is paused or revisited.
function field() {
  let seed = 37
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 1850 }, () => ({
    x: random(),
    angle: random() * Math.PI * 2,
    depth: random() ** 0.65,
    size: 0.35 + random() ** 3 * 1.15,
    drift: random() * 0.038 + 0.048,
  }))
}
const points = field()

function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  halt: boolean,
  waiting: boolean,
) {
  ctx.clearRect(0, 0, w, h)
  const half = w / 2
  for (const side of [-1, 1]) {
    const right = side === 1
    const color = right ? '101,242,213' : '172,144,255'
    ctx.save()
    ctx.translate(half, h * 0.5)
    ctx.scale(side, 1)
    ctx.globalCompositeOperation = 'lighter'
    const alpha = right && waiting ? 0.24 : 1
    const spread = Math.min(w * 0.095, h * 0.32)
    function y(x: number, a: number, depth: number) {
      const envelope = Math.min(1, x * 2.9)
      const bend = Math.sin(x * 6.5 - 0.7) * Math.sin(x * 3.14) * side
      const helix = Math.sin(a + 5 * x + 0.48 * t * side) * (0.66 + 0.24 * Math.cos(9 * x + side))
      return spread * (bend * 0.43 + envelope * depth * helix)
    }
    for (let i = 0; i < 39; i++) {
      ctx.beginPath()
      for (let step = 0; step <= 100; step++) {
        const x = step / 100
        ctx.lineTo(x * half, y(x, i * 0.105 + 0.8, 0.6 + i * 0.012))
      }
      ctx.lineWidth = 0.87
      ctx.strokeStyle = 'rgba(' + color + ',' + alpha * (0.14 + 0.19 * Math.sin(i * 0.22) ** 2) + ')'
      ctx.stroke()
    }
    for (const p of points) {
      const x = (p.x + 1 + ((side * t * p.drift) % 1)) % 1
      const yy = y(x, p.angle, p.depth * 1.28)
      const strength = alpha * (0.45 + 0.65 * p.depth)
      ctx.fillStyle = 'rgba(' + color + ',' + strength + ')'
      const s = p.size * (w < 600 ? 0.74 : 1)
      ctx.fillRect(x * half, yy, s * 1.32, s)
    }
    if (!halt && (!right || !waiting)) {
      for (let i = 0; i < 9; i++) {
        const x = (i / 9 + 1 + ((side * t * 0.21) % 1)) % 1
        const a = i * 0.37 + 1
        const yy = y(x, a, 0.8)
        ctx.beginPath()
        ctx.arc(x * half, yy, 1.7, 0, Math.PI * 2)
        ctx.fillStyle = 'white'
        ctx.shadowColor = 'rgb(' + color + ')'
        ctx.shadowBlur = 7
        ctx.fill()
      }
    }
    ctx.restore()
  }
}

export function Flow({
  playing,
  halt,
  waiting,
  speed,
}: {
  playing: boolean
  halt: boolean
  waiting: boolean
  speed: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const time = useRef(0)
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    let frame = 0
    let last = performance.now()
    function draw(now: number) {
      if (playing) time.current += (Math.min(70, now - last) / 1000) * speed
      last = now
      paint(ctx!, el.clientWidth, el.clientHeight, time.current, halt, waiting)
    }
    function loop(now: number) {
      if (now - last >= 32) draw(now)
      frame = requestAnimationFrame(loop)
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2)
      el.width = el.clientWidth * ratio
      el.height = el.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw(performance.now())
    })
    resize.observe(el)
    if (playing) frame = requestAnimationFrame(loop)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [playing, halt, waiting, speed])
  return <canvas aria-hidden="true" ref={canvas} />
}
