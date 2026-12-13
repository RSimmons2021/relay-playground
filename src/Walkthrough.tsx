import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, PenTool, X } from 'lucide-react'
import { scenarios, type Scenario } from './stream'
import type { Playback } from './usePlayback'
import {
  drawSketchStroke,
  sketchArrow,
  sketchBox,
  sketchCircle,
  sketchUnderline,
  type SketchStroke,
} from './sketch'

export type InspectorTab = 'policies' | 'events' | 'sdk'

interface TourStep {
  id: string
  scenario: Scenario
  ms: number | null
  tab: InspectorTab
  selector: string
  fallbackSelector: string
  shape: 'circle' | 'box' | 'underline'
  preferSlot: 'top-right' | 'top-left' | 'bottom-right'
  title: string
  body: string
}

const endOf = (id: Scenario) => scenarios[id].at(-1)!.at

export const tourSteps: TourStep[] = [
  {
    id: 'checkpoint',
    scenario: 'safe',
    ms: null,
    tab: 'policies',
    selector: '.checkpoint',
    fallbackSelector: '.stage',
    shape: 'circle',
    preferSlot: 'top-right',
    title: 'Every token clears this checkpoint',
    body: 'Model output streams in from the left, but nothing reaches the user until a batch passes all active policies.',
  },
  {
    id: 'flagged',
    scenario: 'flagged',
    ms: endOf('flagged'),
    tab: 'policies',
    selector: '.notice.blocked',
    fallbackSelector: '.conversation',
    shape: 'box',
    preferSlot: 'top-left',
    title: 'Violations halt before the customer',
    body: 'When batch 3 leaks an email address, the stream stops cold. Only the earlier verified prefix ever reaches the transcript.',
  },
  {
    id: 'sdk',
    scenario: 'timeout',
    ms: endOf('timeout'),
    tab: 'sdk',
    selector: '.inspector',
    fallbackSelector: '.inspector',
    shape: 'box',
    preferSlot: 'top-right',
    title: 'Only outcome distinguishes timeout',
    body: 'From whitecircle-python #9: a timeout can share the exact same passing prefix as a finished reply. Checking reply.result.outcome tells the UI to offer retry.',
  },
  {
    id: 'scrubber',
    scenario: 'safe',
    ms: endOf('safe'),
    tab: 'policies',
    selector: '.scrubber',
    fallbackSelector: '.transport',
    shape: 'underline',
    preferSlot: 'top-right',
    title: 'Scrub every decision boundary',
    body: 'Each tick marks a check or timeout. Drag the playhead, inspect any event in the CRT panel, or press Space to replay.',
  },
]

interface Props {
  open: boolean
  autoFocus: boolean
  dark: boolean
  reduced: boolean
  scenario: Scenario
  send: Playback['send']
  onTabChange: (tab: InspectorTab) => void
  onClose: () => void
}

function pickCardPosition(
  prefer: TourStep['preferSlot'],
  vw: number,
  vh: number,
): { left: number; top: number; width: number } {
  if (vw <= 760) {
    const width = Math.min(360, vw - 24)
    return { left: Math.round((vw - width) / 2), top: Math.max(88, vh - 216), width }
  }
  const width = 332
  const margin = 28
  if (prefer === 'top-left') return { left: margin, top: 104, width }
  if (prefer === 'bottom-right') return { left: vw - width - margin, top: Math.max(104, vh - 244), width }
  return { left: vw - width - margin, top: 104, width }
}

function buildStepStrokes(
  step: TourStep,
  targetRect: DOMRect,
  cardRect: DOMRect,
  cel: number,
): SketchStroke[] {
  const strokes: SketchStroke[] = []
  const tcx = targetRect.left + targetRect.width / 2
  const tcy = targetRect.top + targetRect.height / 2

  if (step.shape === 'circle') {
    const rx = targetRect.width / 2 + 12
    const ry = targetRect.height / 2 + 12
    strokes.push(...sketchCircle(step.id, tcx, tcy, rx, ry, cel, [0, 0.52]))
  } else if (step.shape === 'underline') {
    strokes.push(
      ...sketchUnderline(
        step.id,
        targetRect.left + 4,
        targetRect.right - 4,
        targetRect.bottom + 4,
        cel,
        [0, 0.5],
      ),
    )
  } else {
    strokes.push(
      ...sketchBox(step.id, targetRect.left, targetRect.top, targetRect.width, targetRect.height, cel, [0, 0.52]),
    )
  }

  // Pick nearest edge of the sketch card as arrow origin and nearest edge of target as destination
  const ccx = cardRect.left + cardRect.width / 2
  const ccy = cardRect.top + cardRect.height / 2
  const dx = tcx - ccx
  const dy = tcy - ccy

  let startX = ccx
  let startY = ccy
  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    startX = dx < 0 ? cardRect.left - 8 : cardRect.right + 8
    startY = ccy
  } else {
    startX = ccx + Math.max(-cardRect.width * 0.25, Math.min(cardRect.width * 0.25, dx * 0.2))
    startY = dy < 0 ? cardRect.top - 8 : cardRect.bottom + 8
  }

  let endX = tcx
  let endY = tcy
  const pad = step.shape === 'circle' ? targetRect.width / 2 + 18 : 14
  if (step.shape === 'circle') {
    const ang = Math.atan2(startY - tcy, startX - tcx)
    endX = tcx + Math.cos(ang) * pad
    endY = tcy + Math.sin(ang) * pad
  } else if (Math.abs(dx) > Math.abs(dy) * 1.2) {
    endX = dx < 0 ? targetRect.right + 12 : targetRect.left - 12
    endY = tcy
  } else {
    endX = tcx
    endY = dy < 0 ? targetRect.bottom + 12 : targetRect.top - 12
  }

  const dist = Math.hypot(endX - startX, endY - startY)
  if (dist > 36) {
    const bend = dx < 0 ? -0.22 : 0.22
    strokes.push(...sketchArrow(`${step.id}-arrow`, startX, startY, endX, endY, bend, cel, [0.34, 0.96]))
  }
  return strokes
}

export function Walkthrough({ open, autoFocus, dark, reduced, scenario, send, onTabChange, onClose }: Props) {
  const [index, setIndex] = useState(0)
  const [viewport, setViewport] = useState({ w: 1280, h: 800 })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const scenarioRef = useRef(scenario)
  scenarioRef.current = scenario

  const step = tourSteps[index]

  // Reset to step 0 whenever reopened
  useEffect(() => {
    if (open) setIndex(0)
  }, [open])

  // Drive the live playground to match the active tour step
  useEffect(() => {
    if (!open) return
    if (step.ms === null) {
      if (reduced) {
        send({ type: 'start', id: step.scenario })
        send({ type: 'seek', value: 2350 })
      } else if (scenarioRef.current !== step.scenario) {
        send({ type: 'start', id: step.scenario })
      }
    } else {
      send({ type: 'start', id: step.scenario })
      send({ type: 'seek', value: step.ms })
    }
    onTabChange(step.tab)
  }, [open, step, reduced, send, onTabChange])

  // Focus the primary action when manually opened and support keyboard stepping
  useEffect(() => {
    if (!open) return
    if (autoFocus) nextRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setIndex((i) => (i < tourSteps.length - 1 ? i + 1 : i))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setIndex((i) => (i > 0 ? i - 1 : i))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Track viewport size for smart non-overlapping card placement
  useLayoutEffect(() => {
    if (!open) return
    const sync = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    sync()
    window.addEventListener('resize', sync, { passive: true })
    return () => window.removeEventListener('resize', sync)
  }, [open])

  // Draw hand-drawn strokes on Canvas 2D with smooth pen reveal + subtle 2-cel hold boil
  useLayoutEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let frame = 0
    let startAt = performance.now()
    let cels: [SketchStroke[], SketchStroke[]] = [[], []]
    const ink = dark ? '#7af3e3' : '#4335b8'
    const drawMs = 680

    const measure = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const target =
        document.querySelector<HTMLElement>(step.selector) ??
        document.querySelector<HTMLElement>(step.fallbackSelector)
      const card = cardRef.current
      if (!target || !card) {
        cels = [[], []]
        return
      }
      const tr = target.getBoundingClientRect()
      const pos = pickCardPosition(step.preferSlot, w, h)
      const ch = card.offsetHeight || 180
      const cr = new DOMRect(pos.left, pos.top, pos.width, ch)
      cels = [buildStepStrokes(step, tr, cr, 0), buildStepStrokes(step, tr, cr, 1)]
    }

    const render = (now: number) => {
      const elapsed = now - startAt
      const progress = reduced ? 1 : Math.min(1, elapsed / drawMs)
      // Hold cel 0 during pen reveal; switch cleanly at 3.5 Hz once settled for living-ink feel
      const celIndex = reduced || progress < 1 ? 0 : Math.floor((elapsed - drawMs) / 285) % 2
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (const stroke of cels[celIndex]) {
        drawSketchStroke(ctx, stroke, progress, ink)
      }
      if (!reduced) {
        frame = requestAnimationFrame(render)
      }
    }

    // Measure after layout/tab paint so target rect (e.g. active SDK line or blocked notice) exists
    const kick = () => {
      measure()
      startAt = performance.now()
      render(startAt)
    }
    const raf = requestAnimationFrame(kick)
    const onReflow = () => {
      measure()
      if (reduced) render(performance.now())
    }
    window.addEventListener('resize', onReflow, { passive: true })
    window.addEventListener('scroll', onReflow, { passive: true })

    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onReflow)
      window.removeEventListener('scroll', onReflow)
    }
  }, [open, step, dark, reduced, viewport])

  if (!open) return null

  const pos = pickCardPosition(step.preferSlot, viewport.w, viewport.h)
  const isLast = index === tourSteps.length - 1

  return (
    <div className="tour-layer" data-step={step.id}>
      <canvas ref={canvasRef} className="tour-canvas" aria-hidden="true" />
      <div
        ref={cardRef}
        className="tour-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        style={{
          width: pos.width,
          transform: `translate3d(${pos.left}px, ${pos.top}px, 0)`,
        }}
      >
        <div className="tour-head">
          <span className="tour-badge">
            <PenTool size={13} />
            Step {index + 1} of {tourSteps.length}
          </span>
          <button className="tour-close" aria-label="Close guided tour" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.body}</p>
        <div className="tour-foot">
          <div className="tour-dots" aria-hidden="true">
            {tourSteps.map((s, i) => (
              <span key={s.id} data-active={i === index ? 'true' : 'false'} />
            ))}
          </div>
          <div className="tour-actions">
            {index > 0 && (
              <button className="tour-back" onClick={() => setIndex((i) => i - 1)}>
                <ArrowLeft size={14} />
                Back
              </button>
            )}
            <button
              ref={nextRef}
              className="tour-next"
              onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
            >
              {isLast ? (
                <>
                  <Check size={14} />
                  Start exploring
                </>
              ) : (
                <>
                  Next
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
