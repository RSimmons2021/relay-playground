import { it, expect } from 'vitest'
import { player } from './usePlayback'
const initial = { id: 'timeout', ms: 100, playing: true, speed: 1, generation: 0 } as const
it('discards stale ticks on retry and clears the previous reply', () => {
  const retry = player(initial, { type: 'start', id: 'safe' })
  expect(player(retry, { type: 'tick', generation: 0, value: 8000 })).toMatchObject({
    ms: 0,
    playing: true,
    id: 'safe',
  })
})
it('seeks stop playback and clamp to the trace', () => {
  const past = player(initial, { type: 'seek', value: 1e5 })
  expect(past.ms).toBe(5750)
  expect(past.playing).toBe(false)
  expect(player(past, { type: 'toggle' })).toMatchObject({ ms: 0, playing: true })
  expect(player(initial, { type: 'seek', value: -1 }).ms).toBe(0)
})
