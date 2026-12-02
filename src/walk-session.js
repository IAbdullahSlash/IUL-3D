// One owner for the rendered camera at a time. The map camera owns `overview`;
// the walker's camera rig owns arrival, exploring and pause; quick-travel
// flights and walk replays use their own cameras.
export const cameraOwner = {
  overview: 'map',
  arriving: 'walk',
  exploring: 'walk',
  paused: 'walk',
  traveling: 'flight',
  replaying: 'replay',
}

const allowed = {
  overview: ['arriving', 'exploring'],
  arriving: ['exploring', 'paused', 'traveling', 'replaying', 'overview'],
  exploring: ['arriving', 'paused', 'traveling', 'replaying', 'overview'],
  paused: ['arriving', 'exploring', 'traveling', 'replaying', 'overview'],
  traveling: ['arriving', 'exploring', 'paused', 'overview'],
  replaying: ['exploring', 'paused', 'overview'],
}

export function createWalkSession(onChange = () => {}) {
  let state = 'overview'
  return {
    get state() { return state },
    get owner() { return cameraOwner[state] },
    /** Moves to `next` if the transition is allowed; returns whether it did. */
    transition(next) {
      if (next === state) return true
      if (!allowed[state]?.includes(next)) return false
      const previous = state
      state = next
      onChange(state, previous)
      return true
    },
  }
}
