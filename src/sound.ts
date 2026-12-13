// Subtle, opt-in UI soundscape backed by pre-generated static ElevenLabs clips in /sfx/*.mp3.
// Zero runtime API calls; muted by default to respect every user's environment.

export type SoundCue = 'pass' | 'complete' | 'block' | 'timeout' | 'theme'

const volumes: Record<SoundCue, number> = {
  pass: 0.24,
  complete: 0.28,
  block: 0.3,
  timeout: 0.24,
  theme: 0.22,
}

const storageKey = 'relay-sound'

class SoundEngine {
  private enabled = false
  private cache = new Map<SoundCue, HTMLAudioElement>()

  constructor() {
    try {
      this.enabled = localStorage.getItem(storageKey) === 'on'
    } catch {
      this.enabled = false
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  setEnabled(next: boolean) {
    this.enabled = next
    try {
      localStorage.setItem(storageKey, next ? 'on' : 'off')
    } catch {
      // Ignore storage errors in private browsing
    }
    if (next) this.warm()
  }

  warm() {
    if (typeof Audio === 'undefined') return
    for (const cue of Object.keys(volumes) as SoundCue[]) {
      if (!this.cache.has(cue)) {
        const audio = new Audio(`/sfx/${cue}.mp3`)
        audio.preload = 'auto'
        audio.volume = volumes[cue]
        this.cache.set(cue, audio)
      }
    }
  }

  play(cue: SoundCue) {
    if (!this.enabled || typeof Audio === 'undefined') return
    let audio = this.cache.get(cue)
    if (!audio) {
      audio = new Audio(`/sfx/${cue}.mp3`)
      audio.volume = volumes[cue]
      this.cache.set(cue, audio)
    }
    try {
      audio.currentTime = 0
      const p = audio.play()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    } catch {
      // Autoplay policy or headless runtime without audio output
    }
  }
}

export const sound = new SoundEngine()
