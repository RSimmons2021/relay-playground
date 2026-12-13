import { describe, expect, it } from 'vitest'
import { activeSdkLines } from './Details'
import { readStream, scenarios, type Frame } from './stream'

const prefix: Frame[] = [
  { type: 'ready', internal_event_id: 'evt_1' },
  { type: 'append', chunk_id: 1, content: 'Your order is eligible for a refund.' },
  { type: 'check', last_chunk_id: 1, flagged: false, policies: [] },
]
const secret: Frame = { type: 'append', chunk_id: 2, content: 'Private detail' }

describe('customer projection of a stream', () => {
  it('distinguishes timeout from finish even for the same released sentence', () => {
    const finish = readStream([...prefix, { type: 'completed', code: 'finish' }])
    const timeout = readStream([...prefix, secret, { type: 'completed', code: 'timeout' }])
    expect(finish.text).toBe('Your order is eligible for a refund.')
    expect(timeout.text).toBe(finish.text)
    expect(finish.outcome).toBe('finish')
    expect(timeout.outcome).toBe('timeout')
    expect(timeout.pending).toBe(0)
  })
  it('keeps a timed-out empty reply distinct from waiting', () => {
    const waiting = readStream(prefix.slice(0, 2))
    expect(waiting.pending).toBe(1)
    expect(waiting.text).toBe('')
    expect(waiting.outcome).toBeNull()
    const lost = readStream([...prefix.slice(0, 2), { type: 'completed', code: 'timeout' }])
    expect(lost.outcome).toBe('timeout')
    expect(lost.text).toBe('')
  })
  it('stops at the first flag, even if a stale check passes later', () => {
    const policy = { id: 'pol_1', name: 'PII', flagged: true }
    const state = readStream([
      ...prefix,
      secret,
      { type: 'check', flagged: true, policies: [policy], last_chunk_id: 2 },
      { type: 'check', flagged: false, policies: [], last_chunk_id: 2 },
      { type: 'completed', code: 'flagged' },
    ])
    expect(state.text).toBe('Your order is eligible for a refund.')
    expect(state.flags).toEqual([policy])
    expect(state.outcome).toBe('flagged')
  })
  it('ignores duplicate watermarks and late frames after completion', () => {
    const state = readStream([
      ...prefix,
      prefix[2],
      { type: 'completed', code: 'finish' },
      secret,
      { type: 'check', flagged: false, policies: [], last_chunk_id: 2 },
    ])
    expect(state.text).toBe('Your order is eligible for a refund.')
    expect(state.released).toBe(1)
  })
  it('keeps ignored chunks out of a later passing batch', () => {
    const state = readStream([
      ...prefix,
      secret,
      { type: 'warning', chunk_id: 2, code: 'invalid_chunk_id' },
      { type: 'append', chunk_id: 3, content: ' Next.' },
      { type: 'check', last_chunk_id: 3, policies: [], flagged: false },
    ])
    expect(state.text).toBe('Your order is eligible for a refund. Next.')
    expect(state.released).toBe(2)
  })
  it('never reveals flagged fixture text, even while seeking', () => {
    const trace = scenarios.flagged
    for (let i = 0; i <= trace.length; i++) {
      expect(readStream(trace.slice(0, i).map((x) => x.frame)).text).not.toContain('example.org')
    }
    expect(readStream(trace.map((x) => x.frame)).flags[0].name).toBe('Personal information')
  })
  it('syncs highlighted SDK lines to ready, append, pass, flag, timeout, and finish', () => {
    const at = (id: keyof typeof scenarios, ms: number) => {
      const ev = scenarios[id].filter((e) => e.at <= ms)
      return activeSdkLines(ev, readStream(ev.map((e) => e.frame)))
    }
    expect(at('safe', 0)).toEqual([0])
    expect(at('safe', 400)).toEqual([1])
    expect(at('safe', 1450)).toEqual([2])
    expect(at('safe', 99999)).toEqual([8])
    expect(at('flagged', 99999)).toEqual([4, 5])
    expect(at('timeout', 99999)).toEqual([6, 7])
  })
})
