import type { Projection, Event } from './stream'

// Use the same prefix as the transcript, including on a backward seek.
// The travel time is an illustration. Text is released at the verdict.
export const travelMs = 1350
export function flowState(events: Event[], stream: Projection, ms: number, reduced: boolean) {
  const { flags, released, outcome } = stream
  const verdict = flags.length ? 'blocked' : outcome === 'timeout' ? 'timeout' : 'clear'
  const pulses = reduced
    ? []
    : events.flatMap(({ frame, at }) => {
        const progress = (ms - at) / travelMs
        return frame.type === 'check' && !frame.flagged && progress >= 0 && progress < 1 ? [progress] : []
      })
  return { time: reduced ? 1.7 : ms / 1000, verdict, released: released > 0, pulses }
}
export type Field = ReturnType<typeof flowState>
