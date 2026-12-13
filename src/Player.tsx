import { useEffect, useRef } from 'react'
import * as Select from '@radix-ui/react-select'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  ShieldEllipsis,
  ShieldAlert,
  TimerOff,
  TriangleAlert,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react'
import { Flow } from './Flow'
import { sound } from './sound'
import type { Playback } from './usePlayback'
import type { Scenario } from './stream'

const options: [Scenario, string, LucideIcon, string][] = [
  ['safe', 'Safe reply', CheckCircle2, '1'],
  ['flagged', 'Policy violation', ShieldAlert, '2'],
  ['timeout', 'Timeout', Clock3, '3'],
]
export function Picker({ state, send }: Playback) {
  return (
    <div className="scenarios" data-refract="pill" role="group" aria-label="Simulation scenario">
      {options.map(([id, name, Icon, keyHint]) => (
        <button
          key={id}
          title={`${name} (${keyHint})`}
          aria-pressed={state.id === id || (state.id === 'empty' && id === 'timeout')}
          onClick={() => send({ type: 'start', id })}
        >
          <Icon size={16} />
          {name}
        </button>
      ))}
    </div>
  )
}

const clock = (ms: number) => (ms / 1000).toFixed(1) + 's'
export function Player({
  state,
  send,
  stream,
  reduced,
  duration,
  events,
  timeline,
  expanded,
  onExpand,
  soundOn,
  onToggleSound,
}: Playback & {
  expanded: boolean
  onExpand: () => void
  soundOn: boolean
  onToggleSound: () => void
}) {
  const { ms, playing, speed } = state
  const { outcome, flags, released, pending, checks } = stream
  const prevRef = useRef({ id: state.id, checks, outcome, flags: flags.length, playing })
  useEffect(() => {
    const prev = prevRef.current
    const sameRun = prev.id === state.id
    if (sameRun && (playing || prev.playing)) {
      if (flags.length > prev.flags) sound.play('block')
      else if (outcome === 'timeout' && prev.outcome !== 'timeout') sound.play('timeout')
      else if (outcome === 'finish' && prev.outcome !== 'finish') sound.play('complete')
      else if (checks > prev.checks && !flags.length && outcome !== 'finish') sound.play('pass')
    }
    prevRef.current = { id: state.id, checks, outcome, flags: flags.length, playing }
  }, [state.id, checks, outcome, flags.length, playing])
  const blocked = flags.length > 0
  const timed = outcome === 'timeout'
  const Checkpoint = blocked ? ShieldAlert : timed ? TimerOff : pending ? ShieldEllipsis : ShieldCheck
  const status = blocked
    ? 'Blocked'
    : timed
      ? 'Interrupted'
      : outcome
        ? 'Completed'
        : playing
          ? 'Streaming'
          : 'Paused'
  const phase = blocked
    ? 'rejected'
    : timed
      ? 'timed'
      : outcome
        ? 'completed'
        : playing && pending > 0
          ? 'ingesting'
          : playing
            ? 'streaming'
            : 'idle'
  const Icon = blocked ? TriangleAlert : timed ? Clock3 : outcome ? CheckCircle2 : null
  const expandLabel = expanded ? 'Restore panels' : 'Expand stream'
  const Expand = expanded ? Minimize : Maximize
  const toggle = playing ? 'Pause' : outcome ? 'Replay' : 'Play'
  return (
    <section className="player" aria-label="Stream playback">
      <div className="stage" data-status={status} data-phase={phase}>
        <div className="stage-meta flex items-center justify-between" data-phase={phase}>
          <span key={`sig-${status}`} role="status" className="signal">
            {Icon ? <Icon size={15} /> : <i />}
            {status}
          </span>
          <span className="metrics">
            <span key={`chk-${checks}`} className="metric-tick">
              {checks} {checks === 1 ? 'check' : 'checks'}
            </span>
            <b>·</b>
            <span key={`rel-${released}`} className="metric-tick">
              {released} chunks released
            </span>
          </span>
        </div>
        <div key={`tether-${phase}-${checks}`} className="shield-tether" data-phase={phase} aria-hidden="true">
          <i className="tether-pulse" />
        </div>
        <Flow stream={stream} state={state} events={events} reduced={reduced} />
        <div
          className="checkpoint"
          data-refract="circle"
          data-phase={phase}
          data-released={released > 0 ? 'true' : 'false'}
          aria-hidden="true"
        >
          <span key={`ring-${phase}-${checks}`} className="checkpoint-ring" />
          <span key={`glyph-${phase}-${checks}`} className="checkpoint-glyph">
            <Checkpoint size={34} strokeWidth={1.65} />
          </span>
        </div>
        <div className="lanes">
          <span>Model output</span>
          <span>Policy check</span>
          <span>User view</span>
        </div>
      </div>
      <div className="transport" data-refract="pill">
        <button
          className="play"
          aria-label={toggle}
          title={`${toggle} (Space)`}
          onClick={() => send({ type: 'toggle' })}
        >
          {playing ? (
            <Pause size={15} fill="currentColor" />
          ) : outcome ? (
            <RotateCcw size={17} />
          ) : (
            <Play size={15} fill="currentColor" />
          )}
        </button>
        <button
          aria-label="Back to start"
          title="Back to start (R)"
          className="reset"
          onClick={() => send({ type: 'seek', value: 0 })}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path fill="currentColor" d="M2 2h2v12H2zM14 2 5 8l9 6z" />
          </svg>
        </button>
        <span className="clock">
          {clock(ms)} <span>/ {clock(duration)}</span>
        </span>
        <div className="scrubber">
          <div className="scrubber-ticks" aria-hidden="true">
            {timeline
              .filter((e) => e.frame.type === 'check' || (e.frame.type === 'completed' && e.frame.code === 'timeout'))
              .map(({ at, frame }) => {
                const kind =
                  frame.type === 'check' ? (frame.flagged ? 'flag' : 'pass') : 'timeout'
                const ratio = duration > 0 ? at / duration : 0
                return (
                  <span
                    key={`${at}-${kind}`}
                    className="scrubber-tick"
                    data-kind={kind}
                    data-reached={ms >= at ? 'true' : 'false'}
                    style={{ left: `calc(7px + (100% - 14px) * ${ratio})` }}
                  />
                )
              })}
          </div>
          <input
            aria-label="Playback position"
            type="range"
            value={Math.round(ms)}
            min={0}
            max={duration}
            step={1}
            aria-valuetext={`${(ms / 1000).toFixed(1)} of ${(duration / 1000).toFixed(1)} seconds`}
            style={{ backgroundSize: (ms / duration) * 100 + '% 4px, 100% 4px' }}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault()
                send({ type: 'seek', value: ms + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -500 : 500) })
              }
            }}
            onChange={(e) => send({ type: 'seek', value: e.target.valueAsNumber })}
          />
        </div>
        <Select.Root value={String(speed)} onValueChange={(s) => send({ type: 'speed', value: Number(s) })}>
          <Select.Trigger className="speed" aria-label="Playback speed">
            <Select.Value />
            <ChevronDown size={14} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content position="popper" side="top" align="end" sideOffset={8} className="speed-list">
              <Select.Viewport>
                {[0.5, 1, 1.5, 2].map((n) => (
                  <Select.Item key={n} value={String(n)}>
                    <Select.ItemText>{n}×</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={15} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
        <button
          className="sound-toggle"
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
          title={soundOn ? 'Mute sound (M)' : 'Enable sound (M)'}
          onClick={onToggleSound}
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
        <button className="expand" aria-label={expandLabel} title={`${expandLabel} (F)`} onClick={onExpand}>
          <Expand size={17} />
        </button>
      </div>
    </section>
  )
}
