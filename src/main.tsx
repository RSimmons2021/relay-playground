import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, BookOpen, FlaskConical, Moon, PenTool, Sun, X } from 'lucide-react'
import { Player, Picker } from './Player'
import { Conversation, Inspector } from './Details'
import { Walkthrough, type InspectorTab } from './Walkthrough'
import { sound } from './sound'
import { usePlayback } from './usePlayback'
import './style.css'

const repo = 'https://github.com/RSimmons2021/relay-playground'

function statusIconHref(color: string | null) {
  if (!color) return '/relay.svg'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#171920"/><path d="M9 11v10M15 8v16M21 12v8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="25" cy="7" r="5" fill="${color}"/></svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

function Guide({
  open,
  onOpenChange,
  pause,
  onStartTour,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pause: () => void
  onStartTour: () => void
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) pause()
      }}
    >
      <Dialog.Trigger className="guide" title="How it works (?)">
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
          <h3>Keyboard shortcuts</h3>
          <div className="shortcuts-grid">
            <span><kbd>Space</kbd> Play / pause</span>
            <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Scenarios</span>
            <span><kbd>R</kbd> Restart</span>
            <span><kbd>T</kbd> Theme</span>
            <span><kbd>M</kbd> Sound</span>
            <span><kbd>F</kbd> Expand</span>
          </div>
          <div className="modal-links">
            <button
              className="tour-next"
              onClick={() => {
                onOpenChange(false)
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
  const [guideOpen, setGuideOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(() => sound.isEnabled())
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

  // Reflect live stream outcome in document title and favicon status dot
  const { flags, outcome } = pb.stream
  useEffect(() => {
    const label = flags.length
      ? 'Blocked'
      : outcome === 'timeout'
        ? 'Interrupted'
        : outcome === 'finish'
          ? 'Completed'
          : 'Stream playground'
    document.title = `Relay — ${label}`
    const dot = flags.length ? '#fb4e92' : outcome === 'timeout' ? '#ff9f43' : outcome === 'finish' ? '#18cdb0' : null
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (link) link.href = statusIconHref(dot)
  }, [flags.length, outcome])

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev
      sound.setEnabled(next)
      if (next) sound.play('pass')
      return next
    })
  }, [])

  const toggleTheme = useCallback(() => {
    const next = !dark
    const root = document.documentElement
    sound.play('theme')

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
  }, [dark, pb.reduced])

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && !e.defaultPrevented) {
        setExpanded(false)
        return
      }
      if (guideOpen) return
      const target = e.target as HTMLElement | null
      if (target && (target.matches('input, textarea, select, [contenteditable]') || target.isContentEditable)) {
        return
      }
      if (e.code === 'Space' && !e.repeat && target === document.body) {
        e.preventDefault()
        pb.send({ type: 'toggle' })
        return
      }
      if (e.repeat) return
      const k = e.key.toLowerCase()
      if (k === '1') pb.send({ type: 'start', id: 'safe' })
      else if (k === '2') pb.send({ type: 'start', id: 'flagged' })
      else if (k === '3') pb.send({ type: 'start', id: 'timeout' })
      else if (k === 'r') pb.send({ type: 'seek', value: 0 })
      else if (k === 't') toggleTheme()
      else if (k === 'm') toggleSound()
      else if (k === 'f') setExpanded((v) => !v)
      else if (e.key === '?') setGuideOpen((v) => !v)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [pb.send, guideOpen, toggleTheme, toggleSound])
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
              title="Guided tour"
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
              open={guideOpen}
              onOpenChange={setGuideOpen}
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
              title={dark ? 'Use light theme (T)' : 'Use dark theme (T)'}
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
        <Player
          {...pb}
          expanded={expanded}
          onExpand={() => setExpanded(!expanded)}
          soundOn={soundOn}
          onToggleSound={toggleSound}
        />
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
