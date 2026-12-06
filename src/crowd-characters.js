import { createAnimatedCharacter } from './walk-character.js'

// Animated stand-ins for the nearest campus crowd students in Walk mode. Each
// student keeps the look its instanced figure has (crowd-figures.js); the
// nearest `limit()` within 30 m are drawn as full animated characters instead,
// kept until they pass 36 m so figures do not swap back and forth at the edge.
// Characters are pooled per look and reused as students come and go.
// `groundAt(x, z)` gives the walkable height there (or undefined); the crowd's
// lanes use one fixed height, which would leave real feet a few centimetres
// off the paving, so each stand-in samples the ground about five times a second.
// A student riding a motorbike (`ride` set, actors.js) sits at its bike's height.
export function createCrowdCharacters(world, models, { limit, groundAt = () => undefined, ground = 0.24, enter = 30, leave = 36 }) {
  const pools = new Map(), assigned = new Map(), last = new Map(), heights = new Map(), chosen = new Set()
  let created = 0

  function acquire(look) {
    const pool = pools.get(look) ?? []
    pools.set(look, pool)
    if (pool.length) return pool.pop()
    const gltf = models.get(look)
    if (!gltf) return null
    const character = createAnimatedCharacter(gltf, { name: `Crowd ${look} ${++created}` })
    world.add(character.group)
    return character
  }
  function release(actor) {
    const character = assigned.get(actor)
    assigned.delete(actor)
    last.delete(actor)
    heights.delete(actor)
    actor.hidden = false
    if (!character) return
    character.group.visible = false
    pools.get(actor.look).push(character)
  }

  return {
    get active() { return assigned.size },
    /**
     * `near` is [{ actor, distance }] nearest first (actors.studentsNear).
     * Returns true when a student was handed to or back from a stand-in.
     */
    update(near, dt) {
      let changed = false
      chosen.clear()
      for (const { actor, distance } of near) {
        if (chosen.size >= limit()) break
        if (distance <= (assigned.has(actor) ? leave : enter)) chosen.add(actor)
      }
      for (const actor of assigned.keys()) if (!chosen.has(actor)) { release(actor); changed = true }
      for (const actor of chosen) {
        let character = assigned.get(actor)
        if (!character) {
          character = acquire(actor.look)
          if (!character) continue
          assigned.set(actor, character)
          changed = true
        }
        actor.hidden = true
        character.group.visible = true
        let previous = last.get(actor)
        const step = previous ? Math.hypot(actor.x - previous.x, actor.z - previous.z) : 0
        const speed = dt > 0 && step < 2 ? step / dt : 0
        if (!previous) last.set(actor, previous = { x: 0, z: 0 })
        previous.x = actor.x
        previous.z = actor.z
        let height = heights.get(actor)
        if (!height || (height.wait -= dt) <= 0) {
          const target = (actor.ride ? undefined : groundAt(actor.x, actor.z)) ?? actor.y ?? ground
          height = { y: height?.y ?? target, target, wait: .2 }
          heights.set(actor, height)
        }
        height.y += (height.target - height.y) * Math.min(1, dt * 10)
        character.setPose({ x: actor.x, y: height.y, z: actor.z }, actor.yaw)
        character.update(dt, { speed, ride: actor.ride })
      }
      return changed
    },
    /** Hands every student back to the instanced crowd. */
    clear() { for (const actor of [...assigned.keys()]) release(actor) },
    dispose() {
      this.clear()
      for (const pool of pools.values()) for (const character of pool) character.dispose()
      pools.clear()
    },
  }
}
