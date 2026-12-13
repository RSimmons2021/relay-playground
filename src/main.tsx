import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, BookOpen, FlaskConical, Moon, PenTool, Sun, X } from 'lucide-react'
import { Player, Picker } from './Player'
import { Conversation, Inspector } from './Details'
import { Walkthrough, type InspectorTab } from './Walkthrough'
import { usePlayback } from './usePlayback'
import './style.css'

const repo = 'https://github.com/RSimmons2021/relay-playground'
function Guide({ pause, onStartTour }: { pause: () => void; onStartTour: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) pause()
      }}
    >
      <Dialog.Trigger className="guide">
        <BookOpen size={16} />
        How it works
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content className="modal">
          <Dialog.Close aria-label="Close guide">
            <X size={18} />
          </Dialog.Close>
          <Dialog.Title>How Relay works</Dialog.Title>
          <Dialog.Description>
            Follow a simulated support reply from the model to the customer. No API key, real customer data or
            live AI calls.
          </Dialog.Description>
          <h3>Watch the handoff</h3>
          <p>
            Incoming chunks collect on the violet side. A passing check releases a batch on the mint side. The
            droplets show the direction of travel. The clock uses simulated time.
          </p>
          <h3>Compare the endings</h3>
          <p>
            A policy violation withholds the flagged batch. A timeout leaves the last checked sentence intact.
            Retry starts a fresh safe reply. The demo compresses a 60-second timeout.
          </p>
          <h3>Inspect a moment</h3>
          <p>
            Choose an event or drag the playhead. Use the arrow keys on the timeline for half-second steps.
            Press Space outside the controls to play or pause.
          </p>
          <div className="modal-links">
            <button
              className="tour-next"
              onClick={() => {
                setOpen(false)
                onStartTour()
              }}
            >
              <PenTool size={14} />
              Start guided tour
            </button>
            <a href={repo + '/blob/main/docs/design.md'} target="_blank" rel="noreferrer">
              Read the design notes <ArrowUpRight size={15} />
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const tourSeenKey = 'relay-tour-seen'
function shouldAutoOpenTour(reduced: boolean) {
  if (reduced || location.hash) return false
  try {
    return sessionStorage.getItem(tourSeenKey) !== '1'
  } catch {
    return true
  }
}

function App() {
  const pb = usePlayback()
  const [expanded, setExpanded] = useState(false)
  const [dark, setDark] = useState(false)
  const [tourOpen, setTourOpen] = useState(() => shouldAutoOpenTour(pb.reduced))
  const [tourManual, setTourManual] = useState(false)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('policies')
  const tourTriggerRef = useRef<HTMLButtonElement>(null)
  const morphTimer = useRef<number | null>(null)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    return () => {
      if (morphTimer.current !== null) window.clearTimeout(morphTimer.current)
    }
  }, [])

  function toggleTheme() {
    const next = !dark
    const root = document.documentElement

    const apply = () => {
      flushSync(() => setDark(next))
      root.classList.toggle('dark', next)
    }

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> }
    }
    if (!pb.reduced && typeof doc.startViewTransition === 'function') {
      root.dataset.themeTransition = 'rise'
      const transition = doc.startViewTransition(apply)
      transition.finished
        .catch(() => {})
        .finally(() => {
          if (root.dataset.themeTransition === 'rise') delete root.dataset.themeTransition
        })
      return
    }

    if (!pb.reduced) {
      root.classList.add('theme-morph')
      if (morphTimer.current !== null) window.clearTimeout(morphTimer.current)
      morphTimer.current = window.setTimeout(() => {
        root.classList.remove('theme-morph')
        morphTimer.current = null
      }, 1250)
    }
    apply()
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) setExpanded(false)
      if (e.code === 'Space' && !e.repeat && e.target === document.body) {
        e.preventDefault()
        pb.send({ type: 'toggle' })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [pb.send])
  return (
    <>
      <header className="mast">
        <div className="wrap">
          <div className="brand">
            <img src="/relay.svg" alt="" />
            Relay
            <h1>Stream playground</h1>
          </div>
          <Picker {...pb} />
          <nav className="flex items-center">
            <button
              ref={tourTriggerRef}
              className="tour-trigger"
              aria-label="Guided tour"
              onClick={() => {
                setExpanded(false)
                setTourManual(true)
                setTourOpen(true)
              }}
            >
              <PenTool size={15} />
              <span className="tour-trigger-label">Tour</span>
            </button>
            <Guide
              pause={() => pb.send({ type: 'pause' })}
              onStartTour={() => {
                setExpanded(false)
                setTourManual(true)
                setTourOpen(true)
              }}
            />
            <a className="github" href={repo} target="_blank" rel="noreferrer">
              GitHub
              <ArrowUpRight size={15} />
            </a>
            <button
              className="theme"
              data-refract="circle"
              data-dark={dark ? 'true' : 'false'}
              onClick={toggleTheme}
              aria-label={dark ? 'Use light theme' : 'Use dark theme'}
            >
              <span className="theme-icons" aria-hidden="true">
                <Sun size={18} className="theme-sun" />
                <Moon size={18} className="theme-moon" />
              </span>
            </button>
          </nav>
        </div>
      </header>
      <main data-expanded={expanded}>
        <Player {...pb} expanded={expanded} onExpand={() => setExpanded(!expanded)} />
        <div className="wrap" hidden={expanded}>
          <div className="panels">
            <Conversation {...pb} />
            <Inspector {...pb} tab={inspectorTab} onTabChange={setInspectorTab} />
          </div>
          <footer>
            <span>
              <FlaskConical size={14} />
              Simulated data
            </span>
            <span>
              Independent study of the{' '}
              <a
                href="https://github.com/whitecircle/whitecircle-python/blob/main/docs/streaming.md"
                target="_blank"
                rel="noreferrer"
              >
                White Circle SDK <ArrowUpRight size={13} />
              </a>
            </span>
          </footer>
        </div>
      </main>
      <Walkthrough
        open={tourOpen}
        autoFocus={tourManual}
        dark={dark}
        reduced={pb.reduced}
        scenario={pb.state.id}
        send={pb.send}
        onTabChange={setInspectorTab}
        onClose={() => {
          try {
            sessionStorage.setItem(tourSeenKey, '1')
          } catch {
            // Ignore storage restrictions in private browsing modes
          }
          setTourOpen(false)
          setTourManual(false)
          tourTriggerRef.current?.focus()
        }}
      />
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
