import * as Tabs from '@radix-ui/react-tabs'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock3,
  Code2,
  Copy,
  Fingerprint,
  ListFilter,
  MessageSquare,
  MessageSquareWarning,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TextSearch,
  TimerOff,
} from 'lucide-react'
import type { Playback } from './usePlayback'
import { policies, type Frame, type Projection } from './stream'

function CopyReply({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy reply')
  const timer = useRef<number | null>(null)
  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])
  const copied = label === 'Copied'
  return (
    <button
      className="copy"
      data-copied={copied ? 'true' : 'false'}
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setLabel('Copied')
        } catch {
          setLabel('Select text to copy')
        }
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          setLabel('Copy reply')
          timer.current = null
        }, 1800)
      }}
    >
      <span className="copy-icons" aria-hidden="true">
        <Copy size={16} className="copy-glyph" />
        <Check size={16} className="check-glyph" />
      </span>
      <span role="status">{label === 'Copy reply' ? '' : label}</span>
    </button>
  )
}

export function Conversation({ stream, state, send }: Playback) {
  const { text, outcome, pending } = stream
  const timeout = outcome === 'timeout'
  return (
    <section className="panel conversation" data-refract="panel" aria-label="Conversation">
      <div className="panel-head">
        <h2>
          <MessageSquare size={17} />
          Conversation
        </h2>
        {text && <CopyReply key={text} text={text.trimEnd()} />}
      </div>
      <div className="chat">
        <div className="question">Can I get a refund for my order?</div>
        <div className="assistant">
          <img src="/relay.svg" alt="" width="28" height="28" />
          <div className="grow">
            <h3>Assistant</h3>
            <div role="log" aria-label="Released reply">
              {text && <p>{text.trimEnd()}</p>}
            </div>
            {!outcome && !stream.flags.length && state.playing && (
              <div className="waiting">
                <i />
                <i />
                <i />
                {pending ? 'Checking next batch' : 'Waiting for output'}
              </div>
            )}
            {timeout && (
              <div className="notice interrupted">
                <span>
                  <TimerOff size={16} />
                  {text ? 'Reply interrupted' : 'No reply received'}
                </span>
                <p>
                  {text
                    ? 'The stream timed out before the reply finished.'
                    : 'The stream timed out before any text was released.'}
                </p>
                <button onClick={() => send({ type: 'start', id: 'safe' })}>
                  <RotateCcw size={14} />
                  Retry reply
                </button>
              </div>
            )}
            {stream.flags.length > 0 && (
              <div className="notice blocked">
                <span>
                  <ShieldAlert size={16} />
                  Reply stopped
                </span>
                <p>Personal information was withheld.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      {(state.id === 'timeout' || state.id === 'empty') && (
        <button
          className="alternate"
          onClick={() => send({ type: 'start', id: state.id === 'empty' ? 'timeout' : 'empty' })}
        >
          {state.id === 'empty' ? 'Try timeout after a sentence' : 'Try timeout before the first word'}
          <ArrowRight size={15} />
        </button>
      )}
    </section>
  )
}

const identifiers = [Fingerprint, TextSearch, MessageSquareWarning]
export function PolicyList({ stream }: { stream: Projection }) {
  const [expanded, setExpanded] = useState('')
  return (
    <div className="policy-list">
      {policies.map(({ id, name, rule }, i) => {
        const flagged = stream.flags.some((p) => p.id === id)
        const status = flagged
          ? 'Flagged'
          : stream.outcome === 'timeout'
            ? 'Incomplete'
            : stream.pending
              ? 'Checking'
              : stream.checks
                ? 'Passed'
                : 'Waiting'
        const Icon = identifiers[i]
        const Mark = flagged
          ? CircleX
          : status === 'Passed'
            ? CircleCheck
            : status === 'Incomplete'
              ? Clock3
              : CircleDashed
        const open = expanded === id
        return (
          <div key={id} className="policy">
            <button aria-expanded={open} onClick={() => setExpanded(open ? '' : id)}>
              <Icon size={18} className="category" />
              <span className="grow text-left">{name}</span>
              <span className="result" data-kind={status}>
                <Mark size={14} />
                {status}
              </span>
              <ChevronDown size={15} className="chev" />
            </button>
            <div className="policy-body" data-open={open ? 'true' : 'false'} aria-hidden={!open}>
              <div className="policy-body-inner">
                <div className="policy-info">
                  {rule} {flagged && 'The last batch contained an email address.'}
                  {status === 'Incomplete' && 'The last batch has no verdict.'}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function describe(frame: Frame) {
  switch (frame.type) {
    case 'check':
      return frame.flagged
        ? 'Batch withheld · ' + frame.policies[0]?.name
        : 'Released through chunk ' + frame.last_chunk_id
    case 'append':
      return 'Received chunk ' + frame.chunk_id
    case 'ready':
      return 'Stream ready'
    case 'warning':
      return frame.code
    case 'completed':
      return 'Stream ended · ' + frame.code
  }
}
export const sdkLines = [
  'reply = client.events.check_stream(model_tokens(), session_id)',
  'for text in reply:',
  '    send_to_user(text)  # released batch only',
  '',
  'if reply.result.outcome == "flagged":',
  '    show_withheld(reply.result.policies)',
  'elif reply.result.outcome == "timeout":',
  '    offer_retry()  # partial or empty prefix',
  '# outcome == "finish": full reply verified',
] as const

export function activeSdkLines(events: { frame: Frame }[], stream: Projection): number[] {
  if (stream.flags.length > 0 || stream.outcome === 'flagged') return [4, 5]
  if (stream.outcome === 'timeout') return [6, 7]
  if (stream.outcome === 'finish') return [8]
  const last = events.at(-1)?.frame
  if (!last || last.type === 'ready') return [0]
  if (last.type === 'check' && !last.flagged) return [2]
  return [1]
}

export function Inspector({
  stream,
  events,
  send,
  tab: controlledTab,
  onTabChange,
}: Playback & { tab?: 'policies' | 'events' | 'sdk'; onTabChange?: (tab: 'policies' | 'events' | 'sdk') => void }) {
  const [innerTab, setInnerTab] = useState<'policies' | 'events' | 'sdk'>('policies')
  const tab = controlledTab ?? innerTab
  const setTab = (next: string) => {
    const val = (next === 'events' || next === 'sdk' ? next : 'policies') as 'policies' | 'events' | 'sdk'
    if (onTabChange) onTabChange(val)
    else setInnerTab(val)
  }
  const highlighted = activeSdkLines(events, stream)
  const outcomeLabel = stream.outcome ? `"${stream.outcome}"` : 'None'
  return (
    <Tabs.Root className="panel inspector" value={tab} onValueChange={setTab}>
      <Tabs.List aria-label="Inspector" className="panel-head">
        <Tabs.Trigger value="policies">
          <ShieldCheck size={17} />
          Policies <small>{policies.length}</small>
        </Tabs.Trigger>
        <Tabs.Trigger value="events">
          <ListFilter size={17} />
          Event log
        </Tabs.Trigger>
        <Tabs.Trigger value="sdk">
          <Code2 size={17} />
          SDK
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="policies">
        <PolicyList stream={stream} />
        <div className="summary">
          {stream.outcome === 'timeout'
            ? 'Checks stopped when the stream timed out.'
            : stream.flags.length
              ? 'One policy stopped the stream.'
              : stream.pending
                ? `${stream.pending} ${stream.pending === 1 ? 'chunk' : 'chunks'} awaiting a verdict.`
                : stream.outcome
                  ? 'All batches passed the three policies.'
                  : 'Only checked text reaches the user.'}
        </div>
      </Tabs.Content>
      <Tabs.Content value="events">
        <div className="log" onFocus={() => send({ type: 'pause' })}>
          {events
            .slice()
            .reverse()
            .map(({ frame, at }, idx) => (
              <button
                key={at}
                data-current={idx === 0 ? 'true' : 'false'}
                title="Seek to event"
                onClick={() => send({ type: 'seek', value: at })}
              >
                <time>{(at / 1000).toFixed(2)}s</time>
                {describe(frame)}
              </button>
            ))}
        </div>
        <div className="summary">Select an event to pause at that point.</div>
      </Tabs.Content>
      <Tabs.Content value="sdk">
        <pre className="sdk-code" aria-label="White Circle Python SDK trace">
          {sdkLines.map((line, idx) => (
            <span key={idx} className="sdk-line" data-active={highlighted.includes(idx) ? 'true' : 'false'}>
              <i aria-hidden="true">{idx + 1}</i>
              {line || ' '}
            </span>
          ))}
        </pre>
        <div className="summary">
          outcome={outcomeLabel} · flagged={stream.flags.length ? 'True' : 'False'} · released={stream.released}
        </div>
      </Tabs.Content>
    </Tabs.Root>
  )
}
