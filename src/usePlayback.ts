import { useCallback, useEffect, useReducer, useState } from 'react'
import { scenarios, readStream, type Scenario } from './stream'

type Player = { id: Scenario; ms: number; playing: boolean; speed: number; generation: number }
type Action =
  | { type: 'start'; id: Scenario }
  | { type: 'pause' | 'toggle' }
  | { type: 'seek' | 'speed'; value: number }
  | { type: 'tick'; value: number; generation: number }

const length = (id: Scenario) => scenarios[id].at(-1)!.at
export function player(state: Player, action: Action): Player {
  const end = length(state.id)
  const generation = state.generation + 1
  switch (action.type) {
    case 'start':
      return { ...state, id: action.id, ms: 0, playing: true, generation }
    case 'pause':
      return { ...state, playing: false, generation }
    case 'toggle':
      return { ...state, playing: !state.playing, ms: state.ms === end ? 0 : state.ms, generation }
    case 'speed':
      return { ...state, speed: action.value, generation }
    case 'seek':
      return { ...state, ms: Math.max(0, Math.min(end, action.value)), playing: false, generation }
    case 'tick': {
      if (!state.playing || action.generation !== state.generation) return state
      const ms = Math.min(end, state.ms + action.value * state.speed)
      return { ...state, ms, playing: ms < end }
    }
  }
}

function fromLink(): Scenario {
  const key = location.hash.slice(1)
  return key === 'timeout' || key === 'flagged' || key === 'empty' ? key : 'safe'
}

export function usePlayback() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [state, dispatch] = useReducer(player, {
    id: fromLink(),
    ms: reduced ? length(fromLink()) : 0,
    playing: !reduced,
    speed: 1,
    generation: 0,
  })
  const send = useCallback((action: Action) => {
    if (action.type === 'start' && fromLink() !== action.id) {
      history.pushState(null, '', '#' + action.id)
    }
    dispatch(action)
  }, [])
  useEffect(() => {
    function restore() {
      const id = fromLink()
      dispatch({ type: 'start', id })
      if (reduced) dispatch({ type: 'seek', value: length(id) })
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [reduced])
  const { playing, generation, ms, id } = state
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    function change() {
      setReduced(preference.matches)
      if (preference.matches) send({ type: 'pause' })
    }
    function hide() {
      if (document.hidden) send({ type: 'pause' })
    }
    preference.addEventListener('change', change)
    document.addEventListener('visibilitychange', hide)
    return () => {
      preference.removeEventListener('change', change)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      send({ type: 'tick', value: now - last, generation })
      last = now
    }, 50)
    return () => clearInterval(timer)
  }, [playing, generation])
  const timeline = scenarios[id]
  const events = timeline.filter((e) => e.at <= ms)
  const stream = readStream(events.map((e) => e.frame))
  return { state, send, events, timeline, stream, reduced, duration: length(id) }
}
export type Playback = ReturnType<typeof usePlayback>
