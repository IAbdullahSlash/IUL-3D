import * as THREE from 'three'
import { batchActors, student } from './actors.js'
import { createFigureBatch } from './crowd-figures.js'
import { stopPoint } from './campus-npcs.js'
import { actorFootprint } from './walk-traffic.js'

// Campus NPCs for Walk mode: a simulation that is plain data (testable without a
// renderer) and a presenter that draws the figures and their name plates.
//
// Each NPC cycles walk → activity → walk between its stops. Activities are wait,
// idle, read or talk (facing a partner); durations are seeded. NPCs step aside
// for nobody but stop to let the walker pass, and turn to face the walker during
// a conversation. Far from the walker they update less often.

export const activityDurations = { wait: [3, 12], idle: [3, 8], read: [15, 45], talk: [15, 45] }
const yieldDistance = 1.1
const farDistance = 60

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Picks the next activity at a stop from the NPC's weights, with its duration. */
export function chooseActivity(npc, random) {
  const weights = Object.entries(npc.def.activities)
  const usable = weights.filter(([kind]) => kind !== 'talk' || npc.partner)
  const total = usable.reduce((sum, [, weight]) => sum + weight, 0)
  let pick = random() * total, kind = usable[0]?.[0] ?? 'wait'
  for (const [name, weight] of usable) {
    if ((pick -= weight) <= 0) { kind = name; break }
  }
  const [low, high] = activityDurations[kind]
  return { state: kind, timer: low + random() * (high - low) }
}

const angleTo = (from, x, z) => Math.atan2(x - from.x, z - from.z)
function turn(current, target, rate, dt) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * (1 - Math.exp(-rate * dt))
}

/** Advances one NPC by `dt` seconds. `walker` is the visitor's pose or null. */
export function updateNpcState(npc, dt, walker, random, time) {
  if (npc.talkingTo === 'walker' && walker) {
    npc.yaw = turn(npc.yaw, angleTo(npc, walker.x, walker.z), 6, dt)
    npc.swing = .12 * Math.sin(time * 2.3 + npc.phase)
    npc.bob = 0
    return
  }
  if (npc.state === 'walk') {
    const [tx, , tz] = npc.anchors[npc.stop]
    const dx = tx - npc.x, dz = tz - npc.z, gap = Math.hypot(dx, dz)
    // Wait for the walker to pass rather than walking into them.
    const blocked = walker && Math.hypot(walker.x - npc.x, walker.z - npc.z) < yieldDistance &&
      (walker.x - npc.x) * dx + (walker.z - npc.z) * dz > 0
    if (gap < .05) {
      npc.x = tx
      npc.z = tz
      npc.y = npc.anchors[npc.stop][1]
      Object.assign(npc, chooseActivity(npc, random))
    } else if (!blocked) {
      const step = Math.min(gap, npc.speed * dt)
      npc.x += dx / gap * step
      npc.z += dz / gap * step
      npc.yaw = turn(npc.yaw, Math.atan2(dx, dz), 10, dt)
      npc.phase += npc.speed * dt * 5.2
    }
    npc.swing = blocked ? 0 : Math.sin(npc.phase) * .41
    npc.bob = blocked ? 0 : .035 * Math.abs(Math.cos(npc.phase))
    return
  }
  npc.timer -= dt
  if (npc.state === 'talk' && npc.partner) {
    npc.yaw = turn(npc.yaw, angleTo(npc, npc.partner.x, npc.partner.z), 5, dt)
    npc.swing = .12 * Math.sin(time * 2.3 + npc.phase)
  } else npc.swing = 0
  npc.bob = 0
  if (npc.timer > 0) return
  if (npc.anchors.length > 1) {
    npc.stop = (npc.stop + 1) % npc.anchors.length
    npc.state = 'walk'
  } else Object.assign(npc, chooseActivity(npc, random))
}

/**
 * Builds the cast. `snap([x, z])` returns walkable ground { x, y, z } near a
 * point or null; an NPC with any unreachable stop is left out.
 */
export function createNpcSimulation(roster, { snap, seed = 7 }) {
  const random = seeded(seed)
  const npcs = []
  for (const def of roster) {
    const anchors = def.stops.map((stop) => snap(stopPoint(def, stop)))
    if (anchors.some((anchor) => !anchor)) continue
    const resolved = anchors.map(({ x, y, z }) => [x, y, z])
    const [x, y, z] = resolved[0]
    npcs.push({
      def, id: def.id, name: def.name, role: def.role, anchors: resolved,
      x, y, z, yaw: random() * Math.PI * 2, stop: 0, state: 'idle', timer: 1 + random() * 4,
      speed: .9 + random() * .5, phase: random() * 6, swing: 0, bob: 0,
      partner: null, talkingTo: null, radius: .3, halfLength: 0, sleep: 0,
    })
  }
  const byId = new Map(npcs.map((npc) => [npc.id, npc]))
  for (const npc of npcs) npc.partner = byId.get(npc.def.partner) ?? null
  let time = 0
  return {
    npcs,
    byId,
    update(dt, walker) {
      time += dt
      for (const npc of npcs) {
        // Distant NPCs think twice a second with the time they missed.
        const far = walker && Math.hypot(npc.x - walker.x, npc.z - walker.z) > farDistance
        npc.sleep += dt
        if (far && npc.sleep < .5) continue
        updateNpcState(npc, npc.sleep, walker, random, time)
        npc.sleep = 0
      }
    },
    /** Walk-collision footprints near the walker, like the campus crowd's. */
    obstaclesNear(pose) {
      if (!pose) return []
      return npcs.filter((npc) => Math.abs(npc.x - pose.x) < 6 && Math.abs(npc.z - pose.z) < 6)
        .map((npc) => ({ ...actorFootprint(npc), base: npc.y, top: npc.y + 1.8 }))
    },
    figures(pose, range = 28) {
      return npcs.filter((npc) => Math.abs(npc.x - pose.x) < range && Math.abs(npc.z - pose.z) < range)
        .map(({ x, y, z, radius }) => ({ x, y, z, radius }))
    },
    beginConversation(id) {
      const npc = byId.get(id)
      if (npc) npc.talkingTo = 'walker'
      return npc
    },
    endConversation(id) {
      const npc = byId.get(id)
      if (!npc) return
      npc.talkingTo = null
      if (npc.state === 'walk') return
      npc.timer = Math.min(npc.timer, 2)
    },
  }
}

function plate(npc) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const name = '600 34px sans-serif', role = '500 24px sans-serif'
  ctx.font = name
  const width = ctx.measureText(npc.name).width
  ctx.font = role
  canvas.width = Math.ceil(Math.max(width, ctx.measureText(npc.role).width)) + 48
  canvas.height = 86
  ctx.fillStyle = 'rgba(25,56,46,.88)'
  ctx.beginPath()
  ctx.roundRect(2, 2, canvas.width - 4, 82, 14)
  ctx.fill()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = name
  ctx.fillText(npc.name, 24, 30)
  ctx.fillStyle = '#a5dcc4'
  ctx.font = role
  ctx.fillText(npc.role, 24, 62)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }))
  const height = .5
  sprite.scale.set(height * canvas.width / canvas.height, height, 1)
  sprite.visible = false
  return sprite
}

/**
 * Draws the cast with the campus crowd's instanced figures and shows name plates
 * on the nearest few NPCs in view. `canSee(from, to)` is a line-of-sight test.
 */
export function createNpcPresenter(world, sim, { canSee, maxPlates = 3, plateRange = 11 }) {
  const actors = sim.npcs.map((npc) => Object.assign(npc, { parts: student(npc.def.seed), locate() {} }))
  let figures = batchActors(world, actors)
  figures.group.name = 'Campus NPCs'
  figures.group.userData.excludeFromExport = true
  const plates = new THREE.Group()
  plates.name = 'NPC name plates'
  plates.userData.excludeFromExport = true
  const sprites = new Map(sim.npcs.map((npc) => [npc, plate(npc)]))
  plates.add(...sprites.values())
  world.add(plates)
  const eye = new THREE.Vector3(), head = new THREE.Vector3()
  let nextPlates = 0, shown = new Set(), lastTime = null
  // Animated stand-ins (walk-character.js): the nearest few NPCs within 40 m,
  // kept until they pass 45 m so figures do not swap back and forth at the edge.
  let characters = new Map(), limit = () => 0
  const active = new Set()
  function updateCharacters(pose, dt) {
    const ranked = [...characters.keys()]
      .map((npc) => ({ npc, distance: Math.hypot(npc.x - pose.x, npc.z - pose.z) }))
      .filter(({ npc, distance }) => distance <= (active.has(npc) ? 45 : 40))
      .sort((a, b) => a.distance - b.distance).slice(0, limit())
    const next = new Set(ranked.map(({ npc }) => npc))
    for (const [npc, character] of characters) {
      const on = next.has(npc)
      npc.hidden = on
      character.group.visible = on
      if (!on) { active.delete(npc); continue }
      active.add(npc)
      const speed = dt > 0 && npc.lastX !== undefined ? Math.hypot(npc.x - npc.lastX, npc.z - npc.lastZ) / dt : 0
      character.setPose(npc, npc.yaw)
      character.update(dt, { speed, activity: npc.state, talking: npc.talkingTo === 'walker' || npc.state === 'talk' })
    }
    for (const npc of characters.keys()) { npc.lastX = npc.x; npc.lastZ = npc.z }
  }
  return {
    /** Gives NPCs animated characters; `maxCount()` is the graphics tier's budget. */
    attachCharacters(byNpc, maxCount) {
      characters = byNpc
      limit = maxCount
      for (const character of characters.values()) {
        character.group.visible = false
        world.add(character.group)
      }
    },
    /** Draws NPCs not given an animated character with their own student figures (crowd-figures.js). */
    useFigureLooks(looks) {
      for (const npc of actors) npc.look = npc.id
      const next = createFigureBatch(world, actors, looks, { name: 'Campus NPCs' })
      next.group.userData.excludeFromExport = true
      next.group.visible = figures.group.visible
      figures.dispose()
      figures = next
    },
    setVisible(visible) {
      figures.group.visible = visible
      plates.visible = visible
      if (!visible) for (const [npc, character] of characters) { character.group.visible = false; npc.hidden = false; active.delete(npc) }
    },
    update(pose, time) {
      const dt = lastTime === null ? 0 : Math.min(.1, (time - lastTime) / 1000)
      lastTime = time
      if (pose && characters.size) updateCharacters(pose, dt)
      figures.update(time / 1000, () => {})
      for (const [npc, sprite] of sprites) sprite.position.set(npc.x, npc.y + 2.15, npc.z)
      if (!pose || time < nextPlates) return
      nextPlates = time + 250
      eye.set(pose.x, pose.y + 1.6, pose.z)
      shown = new Set(sim.npcs
        .map((npc) => ({ npc, distance: Math.hypot(npc.x - pose.x, npc.z - pose.z) }))
        .filter(({ npc, distance }) => distance <= plateRange && canSee(eye, head.set(npc.x, npc.y + 1.6, npc.z)))
        .sort((a, b) => a.distance - b.distance).slice(0, maxPlates).map(({ npc }) => npc))
      for (const [npc, sprite] of sprites) sprite.visible = shown.has(npc)
    },
    dispose() {
      for (const character of characters.values()) character.dispose()
      figures.dispose()
      world.remove(plates)
      for (const sprite of sprites.values()) {
        sprite.material.map.dispose()
        sprite.material.dispose()
      }
    },
  }
}
