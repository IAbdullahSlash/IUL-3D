// One owner for the rendered camera at a time. The map camera owns `overview`;
// the walker's camera rig owns arrival, exploring, pause, a seated view and a
// conversation; quick-travel flights, place previews and walk replays use their
// own cameras.
export const cameraOwner = {
  overview: 'map',
  arriving: 'walk',
  exploring: 'walk',
  paused: 'walk',
  seated: 'walk',
  conversation: 'walk',
  traveling: 'flight',
  previewing: 'flight',
  replaying: 'replay',
}

const walking = ['arriving', 'exploring', 'paused', 'seated', 'conversation']
const allowed = {
  overview: ['arriving', 'exploring'],
  arriving: [...walking, 'traveling', 'previewing', 'replaying', 'overview'],
  exploring: [...walking, 'traveling', 'previewing', 'replaying', 'overview'],
  paused: [...walking, 'traveling', 'previewing', 'replaying', 'overview'],
  seated: [...walking, 'traveling', 'previewing', 'overview'],
  conversation: [...walking, 'previewing', 'overview'],
  traveling: ['arriving', 'exploring', 'paused', 'overview'],
  previewing: ['exploring', 'paused', 'seated', 'overview'],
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
