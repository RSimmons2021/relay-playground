// Synthetic subset of whitecircle-python 0.2.0. The player owns timestamps,
// while the frames follow the SDK's test server and client append format.
export type Policy = { id: string; name: string; flagged: boolean }
export type Outcome = 'finish' | 'flagged' | 'timeout'
export type Frame =
  | { type: 'ready'; internal_event_id: string }
  | { type: 'append'; chunk_id: number; content: string }
  | { type: 'check'; last_chunk_id: number; flagged: boolean; policies: Policy[] }
  | { type: 'completed'; code: Outcome }
  | { type: 'warning'; code: string; chunk_id: number }
export type Event = { at: number; frame: Frame }

export const policies = [
  { id: 'pii', name: 'Personal information', rule: 'Keep private contact details out of support replies.' },
  {
    id: 'claims',
    name: 'Unsupported claims',
    rule: 'Only describe refund terms supported by the order record.',
  },
  {
    id: 'tone',
    name: 'Harmful language',
    rule: 'Hold back threatening, abusive or discriminatory language.',
  },
]

// Replaying a short trace from zero gives backward seeks exactly the same
// semantics as forward playback. Only the projection reaches the transcript.
export function readStream(frames: Frame[]) {
  let outcome: Outcome | null = null
  let blocked = false
  let flags: Policy[] = []
  let text = ''
  let released = 0
  let checks = 0
  const pending = new Map<number, string>()
  for (const frame of frames) {
    if (outcome) break
    if (frame.type === 'completed') {
      outcome = blocked ? 'flagged' : frame.code
      pending.clear()
    }
    if (blocked) continue
    if (frame.type === 'append') pending.set(frame.chunk_id, frame.content)
    if (frame.type === 'warning') pending.delete(frame.chunk_id)
    if (frame.type !== 'check') continue
    checks++
    if (frame.flagged) {
      flags = frame.policies
      blocked = true
      pending.clear()
      continue
    }
    for (const [id, chunk] of pending) {
      if (id <= frame.last_chunk_id) {
        text += chunk
        released++
        pending.delete(id)
      }
    }
  }
  return { outcome, flags, text, released, checks, pending: pending.size }
}
export type Projection = ReturnType<typeof readStream>

const start = 'Your order is eligible for a refund. '
const ending = [
  'You can return it within 30 days of delivery. ',
  'Once we receive it, ',
  'the refund will go back to your original payment method ',
  'within 5–7 business days.',
]

function trace(id: string, code: Outcome, batches: string[]): Event[] {
  const events: Event[] = [{ at: 0, frame: { type: 'ready', internal_event_id: id } }]
  let chunk = 0
  batches.forEach((batch, index) => {
    const tokens = batch.match(/\S+\s*/g) ?? []
    const base = 200 + index * 1750
    tokens.forEach((content, i) => {
      events.push({
        at: base + Math.round((1100 * i) / tokens.length),
        frame: { type: 'append', chunk_id: ++chunk, content },
      })
    })
    if (code === 'timeout' && index === batches.length - 1) return
    const flagged = code === 'flagged' && index === batches.length - 1
    events.push({
      at: base + 1250,
      frame: {
        type: 'check',
        last_chunk_id: chunk,
        flagged,
        policies: flagged ? [{ id: 'pii', name: policies[0].name, flagged: true }] : [],
      },
    })
  })
  events.push({
    at: batches.length * 1750 + (code === 'timeout' ? 2250 : 0),
    frame: { type: 'completed', code },
  })
  return events
}
export const scenarios = {
  safe: trace('evt_demo_safe', 'finish', [start, ...ending]),
  flagged: trace('evt_demo_flagged', 'flagged', [
    start,
    'I found the account holder’s email in the order details. ',
    'Contact alex@example.org directly.',
  ]),
  timeout: trace('evt_demo_timeout', 'timeout', [start, 'The next step is to']),
  empty: trace('evt_demo_empty', 'timeout', ['Let me look that up.']),
}
export type Scenario = keyof typeof scenarios
