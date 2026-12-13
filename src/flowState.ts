import type { Projection, Event } from './stream'

// Use the same prefix as the transcript, including on a backward seek.
// The travel time is an illustration. Text is released at the verdict.
export const travelMs = 1350
export const ignitionMs = 950

export function flowState(events: Event[], stream: Projection, ms: number, reduced: boolean) {
  const { flags, released, outcome } = stream
  const verdict = flags.length ? 'blocked' : outcome === 'timeout' ? 'timeout' : 'clear'
  const passing = events.filter(({ frame }) => frame.type === 'check' && !frame.flagged)
  const pulses = reduced
    ? []
    : passing.flatMap(({ at }) => {
        const progress = (ms - at) / travelMs
        return progress >= 0 && progress < 1 ? [progress] : []
      })

  // Smooth, reversible awakening curve for the User View orb as the first released batch arrives.
  const firstReleaseAt = passing.length ? passing[0].at : null
  let ignition = 0
  let ignitionBloom = 0
  let arrival = 0

  if (released > 0) {
    if (reduced || firstReleaseAt === null) {
      ignition = 1
    } else {
      // Begin softly brightening as the first passing pulse crosses the lens, blooming smoothly on arrival.
      const start = firstReleaseAt + travelMs * 0.35
      const raw = Math.max(0, Math.min(1, (ms - start) / ignitionMs))
      ignition = 1 - (1 - raw) ** 3
      ignitionBloom = Math.sin(Math.PI * raw)
    }
  }

  if (!reduced && passing.length) {
    for (const { at } of passing) {
      const p = (ms - at) / travelMs
      if (p >= 0.72 && p <= 1.32) {
        const u = (p - 0.72) / 0.6
        arrival = Math.max(arrival, Math.sin(Math.PI * u))
      }
    }
  }

  return {
    time: reduced ? 1.7 : ms / 1000,
    verdict,
    released: released > 0,
    pulses,
    ignition,
    ignitionBloom,
    arrival,
  }
}
export type Field = ReturnType<typeof flowState>
