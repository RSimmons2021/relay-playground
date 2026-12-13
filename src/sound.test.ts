import { describe, expect, it } from 'vitest'
import { sound } from './sound'

describe('sound engine', () => {
  it('defaults to muted and toggles cleanly without throwing in headless node', () => {
    expect(sound.isEnabled()).toBe(false)
    sound.play('pass')
    sound.setEnabled(true)
    expect(sound.isEnabled()).toBe(true)
    sound.play('complete')
    sound.setEnabled(false)
    expect(sound.isEnabled()).toBe(false)
  })
})
