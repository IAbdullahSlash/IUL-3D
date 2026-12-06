// What a guide or companion says while walking with the visitor (walk-npcs.js
// escorts): a line about each place they pass, once per outing, and for a
// companion some small talk now and then. Lines come from campus-dialogue.js.
import { companionChatter, landmarkLines } from './campus-dialogue.js'

const nearPlace = 24 // metres from a place's centre or entrance
const gap = 9 // seconds at least between two lines
const chatterEvery = [35, 70] // seconds of quiet before a companion makes small talk

/**
 * `places` are { id, x, z, entrance } (places.js). `update(npc, dt)` returns a
 * line to say, or null; `begin(npc, avoid)` starts an outing, where `avoid`
 * is a place not to remark on (a guide's destination gets its own line).
 */
export function createEscortTalk(places, { random = Math.random, lines = landmarkLines, chatter = companionChatter } = {}) {
  const spoken = places.filter((place) => lines[place.id])
  let who = null, mentioned = new Set(), quiet = 0, nextChatter = 0, chatterIndex = 0
  const pickChatter = () => chatterEvery[0] + random() * (chatterEvery[1] - chatterEvery[0])
  return {
    begin(npc, avoid = null) {
      who = npc
      mentioned = new Set(avoid ? [avoid] : [])
      // A place they are already standing at is not news.
      for (const place of spoken) if (distance(npc, place) < nearPlace) mentioned.add(place.id)
      quiet = 0
      nextChatter = pickChatter()
      chatterIndex = Math.floor(random() * 8)
    },
    end() { who = null },
    get speaker() { return who },
    update(npc, dt) {
      if (npc !== who) return null
      quiet += dt
      if (quiet < gap) return null
      const moving = npc.state === 'walk'
      if (moving) {
        let best = null, bestDistance = nearPlace
        for (const place of spoken) {
          if (mentioned.has(place.id)) continue
          const d = distance(npc, place)
          if (d < bestDistance) { best = place; bestDistance = d }
        }
        if (best) {
          mentioned.add(best.id)
          quiet = 0
          return lines[best.id]
        }
      }
      const small = chatter[npc.id]
      if (npc.escort?.kind === 'follow' && small?.length && quiet >= nextChatter) {
        quiet = 0
        nextChatter = pickChatter()
        return small[chatterIndex++ % small.length]
      }
      return null
    },
  }
}

function distance(npc, place) {
  const centre = Math.hypot(npc.x - place.x, npc.z - place.z)
  const door = place.entrance ? Math.hypot(npc.x - place.entrance[0], npc.z - place.entrance[1]) : Infinity
  return Math.min(centre, door)
}
