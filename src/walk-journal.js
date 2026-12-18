// Two-stop walks offered by fictional students. The player chooses when to
// continue each leg, just as on the first-day tour.
export const outings = [
  {
    host: 'kabir', title: 'Lunch break',
    invite: 'I like a bit of shade after lunch. Find the central lawn, then head back to the canteen for a snack.',
    stops: ['garden', 'cafeteria'],
    notes: ['Look for a seat in the shade. When you’re ready, head back for a snack.', 'Back at the canteen! That’s my lunch break loop.'],
  },
  {
    host: 'sana', title: 'Reading spots',
    invite: 'Where would you rather read? Try the library entrance and then the lawn.',
    stops: ['library', 'garden'],
    notes: ['This is my rainy-day spot. Let’s find somewhere outdoors too.', 'A patch of grass and a book. I could spend the whole afternoon here.'],
  },
  {
    host: 'meera', title: 'Warm-up lap',
    invite: 'Up for a warm-up? Walk to the gym and finish by the ground. Take it at your own pace.',
    stops: ['gym', 'ground'],
    notes: ['Halfway there. Head back towards the open ground for the final stretch.', 'That’s one warm-up done. Thanks for coming along!'],
  },
]

const storageKey = 'iul.walk.journal.v1'
const known = new Set(['met-aisha', ...outings.map(o => o.host), ...outings.flatMap(o => o.stops.map(id => o.host + '/' + id))])

// Storage contains only known check-in IDs. A restored journal can suggest a
// next stop, but has no position, destination, live route or permission to move.
export function createWalkJournal(storage = () => globalThis.localStorage) {
  let saved = false
  const recorded = new Set()
  try {
    const ids = JSON.parse(storage().getItem(storageKey))
    if (Array.isArray(ids)) {
      saved = true
      for (const id of ids) if (known.has(id)) recorded.add(id)
      // Check-ins happen in order. Drop any after a gap (an edited or partly
      // written save) so no stop of an outing is skipped.
      for (const outing of outings) {
        // Check-ins without the activity having been started are not progress.
        if (!recorded.has(outing.host)) for (const stop of outing.stops) recorded.delete(outing.host + '/' + stop)
        const first = outing.stops.findIndex(stop => !recorded.has(outing.host + '/' + stop))
        if (first !== -1) for (const stop of outing.stops.slice(first)) recorded.delete(outing.host + '/' + stop)
      }
    }
  } catch { /* Device storage can be unavailable even on the first read. */ }

  function remember(value) {
    try {
      if (value) storage().setItem(storageKey, JSON.stringify([...recorded]))
      else storage().removeItem(storageKey)
      saved = value
      return true
    } catch {
      if (value) saved = false
      return false
    }
  }
  function add(id) {
    if (!known.has(id) || recorded.has(id)) return false
    recorded.add(id)
    if (saved) remember(true)
    return true
  }
  function progress(outing) {
    const index = outing.stops.findIndex(stop => !recorded.has(outing.host + '/' + stop))
    return index === -1 ? outing.stops.length : index
  }
  return {
    get saved() { return saved },
    remember, progress,
    start(outing) { if (outings.includes(outing)) add(outing.host) },
    started(outing) { return recorded.has(outing.host) },
    get metAisha() { return recorded.has('met-aisha') },
    meetAisha() { add('met-aisha') },
    arrive(outing, stop) {
      if (!outings.includes(outing) || outing.stops[progress(outing)] !== stop) return false
      return add(outing.host + '/' + stop)
    },
    reset() {
      recorded.clear()
      return remember(false)
    },
  }
}
