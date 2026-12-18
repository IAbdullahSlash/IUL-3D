import * as THREE from 'three'
import { batchActors, student } from './actors.js'
import { createFigureBatch } from './crowd-figures.js'
import { stopPoint } from './campus-npcs.js'
import { actorFootprint, obstacleRange, overlapsWalker } from './walk-traffic.js'
import { passingLane } from './walk-navigation.js'

// Campus NPCs for Walk mode: a simulation that is plain data (testable without a
// renderer) and a presenter that draws the figures and their name plates.
//
// Each NPC cycles walk → activity → walk between its stops. Activities are wait,
// idle, read or talk (facing a partner); durations are seeded. NPCs step aside
// for nobody but stop to let the walker pass, and turn to face the walker during
// a conversation. Far from the walker they update less often.
//
// An NPC can also leave its stops to escort the walker (updateEscort): a guide
// walks a route ahead and waits for the walker to keep up, a companion follows
// the walker's own footsteps, and either walks home again afterwards.

export const activityDurations = { wait: [3, 12], idle: [3, 8], read: [15, 45], talk: [15, 45] }
const yieldDistance = 1.1
const farDistance = 60

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Fictional routines use the same verified public stops throughout the day.
// Sample the clock only at a stop. Changing time never interrupts a conversation,
// an escort or a walk between two stops.
const dayParts = [
  { name: 'morning', wait: 3, idle: 1, read: 1, talk: 1 },
  { name: 'midday', wait: 1, idle: 2, read: 1, talk: 3 },
  { name: 'afternoon', wait: 1, idle: 1, read: 4, talk: 1 },
  { name: 'evening', wait: 1, idle: 3, read: 1, talk: 2 },
]
export function routineAt(hour) {
  if (!Number.isFinite(hour)) return null
  return dayParts[hour < 6 || hour >= 18 ? 3 : hour < 11 ? 0 : hour < 14 ? 1 : 2]
}

/** Picks the next activity at a stop from the NPC's weights, with its duration. */
export function chooseActivity(npc, random, hour) {
  const routine = routineAt(hour)
  const weights = Object.entries(npc.def.activities).map(([kind, weight]) => [kind, weight * (routine?.[kind] ?? 1)])
  const usable = weights.filter(([kind]) => kind !== 'talk' || npc.partner)
  const total = usable.reduce((sum, [, weight]) => sum + weight, 0)
  let pick = random() * total, kind = usable[0]?.[0] ?? 'wait'
  for (const [name, weight] of usable) {
    if ((pick -= weight) <= 0) { kind = name; break }
  }
  const scheduled = routine && npc.def.stops?.[npc.stop]?.routine?.[routine.name]
  if (scheduled && usable.some(([name]) => name === scheduled)) kind = scheduled
  const [low, high] = activityDurations[kind]
  return { state: kind, timer: low + random() * (high - low) }
}

// Paired students share a clock. One gestures, the other nods in reply,
// then the roles reverse. Talking to a visitor takes priority over the pair.
function conversationGesture(npc, time) {
  if (npc.talkingTo === 'walker') {
    const beat = (time - npc.conversationStart) % 6
    if (beat < 1.05) return 'explain'
    return beat >= 3 && beat < 3.67 ? 'nod' : null
  }
  const peer = npc.partner
  if (npc.state !== 'talk' || peer?.state !== 'talk' || peer.talkingTo || peer.escort ||
      Math.hypot(npc.x - peer.x, npc.y - peer.y, npc.z - peer.z) > 2.5) return null
  const beat = (time + (npc.id < peer.id ? 0 : 4)) % 8
  if (beat >= .4 && beat < 1.45) return 'explain'
  return beat >= 6 && beat < 6.67 ? 'nod' : null
}

const angleTo = (from, x, z) => Math.atan2(x - from.x, z - from.z)
function turn(current, target, rate, dt) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * (1 - Math.exp(-rate * dt))
}

// Escorts: a guide waits once the walker is this far behind and hurries a
// little when they are close; it gives up and walks home after `giveUp`
// seconds of waiting, or at once if the walker goes `abandon` metres away. A
// companion keeps the `follow` gap and jumps back behind the walker when left
// `catchUp` metres behind, on another floor, or after the walker is moved
// (quick travel, a new start, leaving a building): any move of more than
// `jump` metres between two updates. A shorter move of more than `slide` metres
// (beyond a cyclist's 10 m/s over the 0.24 s frame clamp) is a jump too when no
// straight walk joins its ends: it went through a wall, so its footprints can't be followed.
export const escortSpacing = { guideWait: 6, guideClose: 2.5, giveUp: 60, abandon: 45, follow: 1.6, catchUp: 28, floor: 1.5, jump: 4, slide: 2.5 }

function stepTowards(npc, tx, tz, speed, dt) {
  const dx = tx - npc.x, dz = tz - npc.z, gap = Math.hypot(dx, dz)
  if (gap < 1e-4) return 0
  const step = Math.min(gap, speed * dt)
  npc.x += dx / gap * step
  npc.z += dz / gap * step
  npc.yaw = turn(npc.yaw, Math.atan2(dx, dz), 10, dt)
  npc.phase += speed * dt * 5.2
  npc.swing = Math.sin(npc.phase) * .41
  npc.bob = .035 * Math.abs(Math.cos(npc.phase))
  return gap - step
}
function standStill(npc, faceX, faceZ, dt) {
  if (faceX !== undefined) npc.yaw = turn(npc.yaw, angleTo(npc, faceX, faceZ), 5, dt)
  npc.swing = 0
  npc.bob = 0
}
/** Walks along `path` ([[x, z]…]) from `escort.index`; true once at its end. */
function walkPath(npc, escort, speed, dt) {
  let budget = speed * dt
  while (escort.index < escort.path.length && budget > 0) {
    const [tx, tz] = escort.path[escort.index]
    const gap = Math.hypot(tx - npc.x, tz - npc.z)
    const step = Math.min(gap, budget)
    stepTowards(npc, tx, tz, speed, step / speed)
    budget -= step
    if (gap <= step + 1e-6) escort.index++
  }
  return escort.index >= escort.path.length
}
// Walk a guide's actual body through the same collision space as the visitor.
// Keep the original waypoint during a pass. A moving obstruction can clear
// before the next check, and the path must remain valid on every step.
function walkGuide(npc, escort, dt, space, obstacles) {
  const corner = escort.path[escort.index]
  if (!corner) return true
  const next = escort.pass?.[0]
  const tx = next?.x ?? corner[0], tz = next?.z ?? corner[1]
  const gap = Math.hypot(tx - npc.x, tz - npc.z)
  const speed = next ? Math.min(escort.speed, 2.2) : escort.speed
  const t = gap ? Math.min(1, speed * dt / gap) : 1
  const target = [npc.x + (tx - npc.x) * t, npc.z + (tz - npc.z) * t]
  // The physical floor changes at a step before the visual height eases up.
  const y = escort.floor ?? npc.y
  const floor = space.traverse([npc.x, npc.z], target, y, obstacles, npc.radius)
  if (floor === null) {
    standStill(npc)
    npc.state = 'wait'
    escort.blocked = (escort.blocked ?? 0) + dt
    // If someone is standing on the destination, stop beside them. Only
    // accept the last metre on the same landing with no wall in between.
    if (!next && escort.index === escort.path.length - 1 && gap <= 1 && escort.blocked >= .6) {
      const landing = space.traverse([npc.x, npc.z], corner, y, undefined, npc.radius)
      if (landing !== null && Math.abs(landing - y) <= .11) return true
    }
    if (escort.blocked >= (escort.retryAt ?? .35)) {
      escort.retryAt = escort.blocked + .35
      const pose = { x: npc.x, z: npc.z, y }
      const lane = passingLane(pose, corner, points => space.clearPassage(pose, points, obstacles, npc.radius))
      if (lane) escort.pass = lane
    }
    if (escort.blocked > 1) stepOutOfLane(npc, escort, dt, space, obstacles, y)
    return false
  }
  escort.floor = floor
  escort.blocked = 0
  escort.retryAt = undefined
  escort.aside = 0
  stepTowards(npc, tx, tz, speed, dt)
  if (t === 1) {
    if (next) escort.pass.shift()
    else escort.index++
  }
  return escort.index >= escort.path.length
}

// A bike braking for a guide in its lane waits for them, while the guide may be
// waiting for the bike or for the visitor. Step sideways off the bike's
// centreline (up to 1.2 m, on level, clear ground) so it can pass.
function stepOutOfLane(npc, escort, dt, space, obstacles, y = npc.y) {
  if (!space || (escort.aside ?? 0) >= 1.2) return
  const bike = obstacles?.find(body => (body.dx || body.dz) && Math.hypot(body.x - npc.x, body.z - npc.z) < 2.5)
  if (!bike) return
  const length = Math.hypot(bike.dx, bike.dz), lx = -bike.dz / length, lz = bike.dx / length
  const across = (npc.x - (bike.ax + bike.dx / 2)) * lx + (npc.z - (bike.az + bike.dz / 2)) * lz
  if (Math.abs(across) >= bike.radius + npc.radius + .1) return // already clear of its lane
  const side = Math.sign(across) || 1
  const move = Math.min(1.2 * dt, 1.2 - (escort.aside ?? 0))
  const aside = [npc.x + lx * side * move, npc.z + lz * side * move]
  const floor = space.traverse([npc.x, npc.z], aside, y, obstacles, npc.radius)
  if (floor === null || Math.abs(floor - y) > .11) return
  npc.x = aside[0]
  npc.z = aside[1]
  escort.aside = (escort.aside ?? 0) + move
}

/**
 * Keeps a walking NPC on the ground it is crossing: `groundAt(x, z, y)` is
 * the walkable height near y there (or undefined), sampled five times a
 * second and eased, so steps and kerbs between route corners or stops are
 * followed. `track` holds the sampling state: the escort's, or the NPC's own
 * `ground` while it roams between its stops.
 */
function followGround(npc, dt, groundAt, track = npc.escort) {
  if ((track.sample = (track.sample ?? 0) - dt) <= 0) {
    track.sample = .2
    const y = groundAt?.(npc.x, npc.z, npc.y)
    if (Number.isFinite(y)) track.groundY = y
  }
  if (Number.isFinite(track.groundY)) npc.y += (track.groundY - npc.y) * Math.min(1, dt * 10)
}

/**
 * Advances an escorting NPC (npc.escort set). Returns an event name when
 * something happens: 'arrived' (a guide reached the place), 'gave-up' (a guide
 * left behind), 'home' (back at its stop) or 'caught-up' (a companion jumped
 * back to the walker). `snapBehind(walker)` finds a spot behind the walker on
 * their floor, or null.
 */
export function updateEscort(npc, dt, walker, { snapBehind, groundAt, walkerSpeed = 0, motion, canPair, space, obstacles, holding = false } = {}) {
  const escort = npc.escort
  const gap = walker ? Math.hypot(walker.x - npc.x, walker.z - npc.z) : Infinity
  if (escort.kind === 'guide') {
    // While the visitor talks to someone else the guide waits where they are.
    // No waiting time counts toward giving up or heading home.
    if (holding) {
      if (!escort.arrived) npc.state = 'wait'
      standStill(npc, walker?.x, walker?.z, dt)
      followGround(npc, dt, groundAt)
      return null
    }
    if (escort.arrived) {
      standStill(npc, walker?.x, walker?.z, dt)
      // Keep settling onto the ground: the last step may have come between samples.
      followGround(npc, dt, groundAt)
      escort.wait -= dt
      return null
    }
    // A visitor who has overtaken the guide (past a bike, say) is ahead, not
    // behind: catch up to lead again rather than wait for them.
    // Judge along the route: the first corner more than a metre away.
    const corner = escort.path.slice(escort.index).find(([x, z]) => Math.hypot(x - npc.x, z - npc.z) > 1)
    const overtaken = !!corner && !!walker && (walker.x - npc.x) * (corner[0] - npc.x) + (walker.z - npc.z) * (corner[1] - npc.z) > 0
    if (overtaken && gap > escortSpacing.abandon) return 'gave-up'
    if (!overtaken && gap > escortSpacing.guideWait) {
      escort.speed = 0
      escort.behind = (escort.behind ?? 0) + dt
      if (gap > escortSpacing.abandon || escort.behind > escortSpacing.giveUp) return 'gave-up'
      npc.state = 'wait'
      standStill(npc, walker?.x, walker?.z, dt)
      escort.waitingFor = (escort.waitingFor ?? 0) + dt
      if (escort.waitingFor > 1) stepOutOfLane(npc, escort, dt, space, obstacles)
      followGround(npc, dt, groundAt)
      return null
    }
    escort.waitingFor = 0
    escort.behind = 0
    npc.state = 'walk'
    // Keep a short lead at the player's pace, slowing as the gap opens.
    // A stop or detour should leave a guide waiting nearby.
    const base = gap < escortSpacing.guideClose ? 1.6 : 1.3
    const lead = overtaken ? -gap : gap
    const target = Math.max(base, Math.min(5, walkerSpeed + (escortSpacing.guideClose - lead) * .8))
    escort.speed = target + ((escort.speed ?? base) - target) * Math.exp(-10 * dt)
    const done = space ? walkGuide(npc, escort, dt, space, obstacles) : walkPath(npc, escort, escort.speed, dt)
    if (space) npc.y += ((escort.floor ?? npc.y) - npc.y) * Math.min(1, dt * 10)
    else followGround(npc, dt, groundAt)
    if (escort.blocked >= 8) return 'gave-up'
    if (!done) return null
    escort.arrived = true
    escort.wait = 20
    npc.state = 'wait'
    return 'arrived'
  }
  if (escort.kind === 'follow') {
    if (!walker) return null
    const trail = escort.trail, last = trail.at(-1)
    if (!last || Math.hypot(walker.x - last[0], walker.z - last[2]) > .35) {
      trail.push([walker.x, walker.y, walker.z])
      if (trail.length > 400) trail.shift()
    }
    escort.retry = Math.max(0, (escort.retry ?? 0) - dt)
    // Another floor with footsteps leading there (stairs) is followed; without them, catch up.
    const lostFloor = Math.abs(walker.y - npc.y) > escortSpacing.floor && trail.length < 2
    if ((escort.jumped || gap > escortSpacing.catchUp || lostFloor) && !escort.retry) {
      const spot = snapBehind?.(walker)
      if (spot && Math.abs(spot.y - walker.y) <= escortSpacing.floor) {
        // Face the way the walker looks (walking.js heading → NPC yaw).
        const yaw = walker.heading !== undefined ? Math.PI - walker.heading : npc.yaw
        Object.assign(npc, { x: spot.x, y: spot.y, z: spot.z, yaw })
        trail.length = 0
        escort.jumped = false
        return 'caught-up'
      }
      // Nowhere to stand on the walker's floor yet: wait, and look again in a second.
      escort.retry = 1
    }
    // A jump whose trail cannot be walked, or the walker on another floor with no
    // footsteps leading there: wait for the catch-up rather than walk through walls.
    const otherFloor = Math.abs(walker.y - npc.y) > escortSpacing.floor && trail.length < 2
    escort.singleFile = Math.max(0, (escort.singleFile ?? 0) - dt)
    if (canPair && !escort.jumped && !escort.singleFile && motion && gap < 3 &&
        Math.abs(walker.y - npc.y) < .12 && walkerSpeed > .25 && walkerSpeed < 3.4) {
      // Follow travel, independent of camera yaw. Commit to one side until
      // the path narrows. Check the join, the lane ahead and the way back.
      const { x: fx, z: fz } = motion
      const side = escort.side ?? (Math.sign((npc.x - walker.x) * fz - (npc.z - walker.z) * fx) || 1)
      const spot = { x: walker.x - fx * .55 + fz * side * 1.14, z: walker.z - fz * .55 - fx * side * 1.14 }
      if (canPair(npc, spot, { x: spot.x + fx * 1.35, z: spot.z + fz * 1.35 }, walker)) {
        escort.side = side
        trail.length = 0
        trail.push([walker.x, walker.y, walker.z])
        npc.state = 'walk'
        stepTowards(npc, spot.x, spot.z, walkerSpeed + .95, dt)
        followGround(npc, dt, groundAt)
        return null
      }
      escort.side = null
      escort.singleFile = .7
    }
    if (escort.jumped || otherFloor || gap <= escortSpacing.follow) { npc.state = 'idle'; standStill(npc, walker.x, walker.z, dt); return null }
    npc.state = 'walk'
    // Follow the walker's footsteps, dropping those already passed.
    while (trail.length > 1 && Math.hypot(trail[0][0] - npc.x, trail[0][2] - npc.z) < .3) trail.shift()
    const [tx, ty, tz] = trail[0] ?? [walker.x, walker.y, walker.z]
    const speed = gap > 6 ? 4.2 : gap > 3 ? 2.2 : 1.4
    stepTowards(npc, tx, tz, Math.min(speed, (gap - escortSpacing.follow) / Math.max(dt, 1e-3) + .2), dt)
    npc.y += (ty - npc.y) * Math.min(1, dt * 8)
    return null
  }
  // Home: along the planned path, or straight back while the walker is far away.
  npc.state = 'walk'
  if (escort.path ? walkPath(npc, escort, 1.25, dt) : gap > 20) {
    const [x, y, z] = npc.anchors[npc.stop]
    Object.assign(npc, { x, y, z, escort: null, state: 'idle', timer: 2, swing: 0, bob: 0 })
    return 'home'
  }
  if (escort.path) followGround(npc, dt, groundAt)
  else { npc.state = 'wait'; standStill(npc) }
  return null
}

/**
 * Advances one NPC by `dt` seconds. `walker` is the visitor's pose or null;
 * `groundAt(x, z, y)` (as for followGround) keeps a roaming NPC on the ground.
 */
export function updateNpcState(npc, dt, walker, random, time, groundAt, hour, escort, traffic = []) {
  if (npc.talkingTo === 'walker' && walker) {
    npc.yaw = turn(npc.yaw, angleTo(npc, walker.x, walker.z), 6, dt)
    npc.swing = .12 * Math.sin(time * 2.3 + npc.phase)
    npc.bob = 0
    return
  }
  if (npc.state === 'walk') {
    const [tx, , tz] = npc.anchors[npc.stop]
    const dx = tx - npc.x, dz = tz - npc.z, gap = Math.hypot(dx, dz)
    // A regular crossing an approach gives the visitor and their escort
    // room. Check the next step too, even when the guide moves first.
    const yielding = person => person && person !== npc &&
      Math.abs((person.y ?? npc.y) - npc.y) < 1.5 &&
      Math.hypot(person.x - npc.x, person.z - npc.z) < Math.max(yieldDistance, npc.speed * dt + .65) &&
      (person.x - npc.x) * dx + (person.z - npc.z) * dz > 0
    const step = gap > 1e-6 ? Math.min(gap, npc.speed * dt) / gap : 0
    const next = { x: npc.x + dx * step, z: npc.z + dz * step, radius: npc.radius }
    // Bikes and students (`traffic`, footprints near the NPC) brake or step
    // aside for a named character, and the character waits for one in its path.
    // A bike braking for someone in its lane waits for them, so after a second
    // the character steps aside (up to 1.2 m, away from the blocking body) to
    // let it pass, and stays aside until the way to the stop is clear.
    const away = npc.giveWay
    const ahead = away && gap > 1e-6
      ? [.4, .8, 1.2, 1.6].map(d => ({ x: npc.x + dx / gap * d, z: npc.z + dz / gap * d, radius: npc.radius }))
      : []
    const blocker = traffic.find(body => (overlapsWalker(body, next, .02) && !overlapsWalker(body, npc, .02)) ||
      ahead.some(point => overlapsWalker(body, point, .02)))
    const inWay = !!blocker
    const blocked = yielding(walker) || yielding(escort) || inWay
    // A bike whose lane this character stands in, ahead of it: it brakes and
    // waits for them, whatever they are waiting for themselves.
    const laneBike = traffic.find(body => {
      if (body.ax === undefined || !(body.dx || body.dz)) return false
      const length = Math.hypot(body.dx, body.dz), fx = body.dx / length, fz = body.dz / length
      const ox = npc.x - (body.ax + body.dx / 2), oz = npc.z - (body.az + body.dz / 2)
      const ahead = ox * fx + oz * fz, across = ox * fz - oz * fx
      return ahead > -length / 2 && ahead < 7 && Math.abs(across) < body.radius + npc.radius + .1
    })
    npc.trafficWait = blocked && (inWay || laneBike) ? (npc.trafficWait ?? 0) + dt : 0
    if (!inWay && !laneBike) npc.giveWay = null
    const cause = laneBike ?? blocker
    // Step aside at once when the bike blocking this step is the one waiting for
    // them; otherwise after a second of waiting.
    if (cause && (blocker === laneBike || npc.trafficWait > 1) && gap > 1e-6 && (npc.giveWay?.moved ?? 0) < 1.2) {
      // Sideways off a bike's centreline, or across the way to the stop for a
      // student. Away from the blocker first, the other way if that is blocked.
      let lx = -dz / gap, lz = dx / gap, cx = cause.x, cz = cause.z
      if (cause.ax !== undefined && (cause.dx || cause.dz)) {
        const length = Math.hypot(cause.dx, cause.dz)
        lx = -cause.dz / length
        lz = cause.dx / length
        cx = cause.ax + cause.dx / 2
        cz = cause.az + cause.dz / 2
      }
      const preferred = Math.sign((npc.x - cx) * lx + (npc.z - cz) * lz) || 1
      const move = Math.min(npc.speed * dt, 1.2 - (npc.giveWay?.moved ?? 0))
      for (const side of npc.giveWay?.side ? [npc.giveWay.side] : [preferred, -preferred]) {
        const aside = { x: npc.x + lx * side * move, z: npc.z + lz * side * move, radius: npc.radius }
        const ground = groundAt?.(aside.x, aside.z, npc.y)
        if (groundAt && (ground === undefined || Math.abs(ground - npc.y) >= .12)) continue
        if (traffic.some(body => overlapsWalker(body, aside, .02))) continue
        npc.x = aside.x
        npc.z = aside.z
        npc.giveWay = { side, moved: (npc.giveWay?.moved ?? 0) + move }
        npc.yaw = turn(npc.yaw, Math.atan2(dx, dz), 10, dt)
        break
      }
      npc.giveWay ??= { side: 0, moved: 0 }
    }
    if (gap < .05) {
      npc.x = tx
      npc.z = tz
      npc.y = npc.anchors[npc.stop][1]
      npc.ground = null
      Object.assign(npc, chooseActivity(npc, random, hour))
    } else if (!blocked) {
      const step = Math.min(gap, npc.speed * dt)
      npc.x += dx / gap * step
      npc.z += dz / gap * step
      npc.yaw = turn(npc.yaw, Math.atan2(dx, dz), 10, dt)
      npc.phase += npc.speed * dt * 5.2
      // Between stops the ground rises and falls (kerbs, ramps, steps): follow it.
      if (groundAt) followGround(npc, dt, groundAt, npc.ground ??= {})
    }
    npc.swing = blocked ? 0 : Math.sin(npc.phase) * .41
    npc.bob = blocked ? 0 : .035 * Math.abs(Math.cos(npc.phase))
    return
  }
  npc.timer -= dt
  if (npc.state === 'talk' && npc.partner) {
    const listening = npc.partner.talkingTo === 'walker' && walker
    const target = listening || npc.partner
    npc.yaw = turn(npc.yaw, angleTo(npc, target.x, target.z), 5, dt)
    npc.swing = listening ? 0 : .12 * Math.sin(time * 2.3 + npc.phase)
  } else npc.swing = 0
  npc.bob = 0
  if (npc.timer > 0) return
  if (npc.anchors.length > 1) {
    npc.stop = (npc.stop + 1) % npc.anchors.length
    npc.state = 'walk'
  } else Object.assign(npc, chooseActivity(npc, random, hour))
}

/**
 * Builds the cast. `snap([x, z])` returns walkable ground { x, y, z } near a
 * point or null; an NPC with any unreachable stop is left out.
 */
export function createNpcSimulation(roster, { snap, seed = 7, groundAt = () => undefined, plan = () => null, snapBehind = () => null, canPair, space, trafficNear = () => [] }) {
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
      partner: null, talkingTo: null, gesture: null, conversationStart: 0, radius: .3, halfLength: 0, sleep: 0, escort: null, ground: null,
    })
  }
  const byId = new Map(npcs.map((npc) => [npc.id, npc]))
  for (const npc of npcs) npc.partner = byId.get(npc.def.partner) ?? null
  let time = 0
  const events = []
  let lastWalker = null
  function sendHome(npc) {
    const [x, , z] = npc.anchors[npc.stop]
    const points = plan([npc.x, npc.z], [x, z])
    npc.escort = { kind: 'home', path: points ? [...points, [x, z]] : null, index: 0 }
    npc.talkingTo = null
  }
  return {
    npcs,
    byId,
    /** Escort events since the last call: [{ type, npc }]. */
    drainEvents() { return events.splice(0) },
    /** The NPC walking with or guiding the walker, if any. */
    get escort() { return npcs.find((npc) => npc.escort && npc.escort.kind !== 'home') ?? null },
    /**
     * Starts a guide along route points [[x, z]…] to `placeId`. `join(from, to)`
     * may plan a short path ([[x, z]…]) for a guide who cannot step straight
     * onto the route, round a wall or a kerb, say.
     */
    startGuide(id, points, placeId, canJoin, join) {
      const npc = byId.get(id)
      if (!npc || points.length < 1) return null
      // Join ahead where possible, or use the walker's first waypoint to
      // get around a wall. A failed request leaves the current escort alone.
      if (canJoin) {
        const from = [npc.x, npc.z]
        if (points.length > 1 && canJoin(points[1], from)) points = points.slice(1)
        else if (!canJoin(points[0], from)) {
          const target = points.length > 1 ? 1 : 0
          const path = join?.(from, points[target])
          if (!path || path.length < 2) return null
          points = [...path, ...points.slice(target + 1)]
        }
      }
      for (const other of npcs) if (other !== npc && other.escort && other.escort.kind !== 'home') sendHome(other)
      npc.escort = { kind: 'guide', path: points.map(([x, z]) => [x, z]), index: 0, placeId, arrived: false, wait: 0 }
      npc.talkingTo = null
      return npc
    },
    startCompanion(id) {
      const npc = byId.get(id)
      if (!npc) return null
      for (const other of npcs) if (other !== npc && other.escort && other.escort.kind !== 'home') sendHome(other)
      npc.escort = { kind: 'follow', trail: [] }
      npc.talkingTo = null
      return npc
    },
    sendHome(id) { const npc = byId.get(id); if (npc?.escort) sendHome(npc) },
    /** Puts an escort straight back at its stop. */
    dismiss(id) {
      const npc = byId.get(id)
      if (!npc?.escort) return
      const [x, y, z] = npc.anchors[npc.stop]
      Object.assign(npc, { x, y, z, escort: null, state: 'idle', timer: 2, swing: 0, bob: 0 })
    },
    /** Puts every escort back at its stop at once (leaving walk mode). */
    resetEscorts() { for (const npc of npcs) this.dismiss(npc.id) },
    /**
     * Advances every NPC by `dt`. With `escortsOnly` (reduced motion) only a
     * guide or companion moves: they are part of what the walker asked for.
     */
    update(dt, walker, { escortsOnly = false, hour } = {}) {
      time += dt
      // The walker was moved rather than walked (quick travel, a new start, a door).
      const distance = walker && lastWalker ? Math.hypot(walker.x - lastWalker.x, walker.z - lastWalker.z) : 0
      // The walker view counts its relocations. Without that count (tests,
      // other callers), a long move that no straight walk explains counts too.
      const relocated = walker?.relocations !== undefined && lastWalker?.relocations !== undefined &&
        walker.relocations !== lastWalker.relocations
      const throughWall = !!space && distance > escortSpacing.slide && distance <= escortSpacing.jump &&
        space.traverse([lastWalker.x, lastWalker.z], [walker.x, walker.z], lastWalker.y) === null
      const jumped = relocated || distance > escortSpacing.jump || throughWall
      const walkerSpeed = jumped || !dt ? 0 : distance / dt
      const motion = distance ? { x: (walker.x - lastWalker.x) / distance, z: (walker.z - lastWalker.z) / distance } : null
      lastWalker = walker ? { x: walker.x, y: walker.y, z: walker.z, relocations: walker.relocations } : null
      const escort = this.escort
      const holding = npcs.some(npc => npc.talkingTo === 'walker')
      for (const npc of npcs) {
        if (npc.escort && npc.talkingTo !== 'walker') {
          if (jumped && npc.escort.kind === 'follow') { npc.escort.trail.length = 0; npc.escort.jumped = true }
          const obstacles = space && npc.escort.kind === 'guide'
            ? [...this.obstaclesNear(npc), ...trafficNear(npc)] : []
          const event = updateEscort(npc, dt, walker, { snapBehind, groundAt, walkerSpeed, motion, canPair, space, obstacles, holding })
          if (event) events.push({ type: event, npc })
          // A guide left behind, or one who has arrived and waited, heads home.
          if (event === 'gave-up' || (npc.escort?.kind === 'guide' && npc.escort.arrived && npc.escort.wait <= 0)) sendHome(npc)
          npc.sleep = 0
          continue
        }
        if (escortsOnly) continue
        // Distant NPCs think twice a second with the time they missed.
        const far = walker && Math.hypot(npc.x - walker.x, npc.z - walker.z) > farDistance
        npc.sleep += dt
        if (far && npc.sleep < .5) continue
        const traffic = npc.state === 'walk' ? trafficNear(npc) : []
        updateNpcState(npc, npc.sleep, walker, random, time, groundAt, hour, escort, traffic)
        npc.sleep = 0
      }
      // Sample both partners after the simulation step so a new activity is
      // visible to each side in the same frame.
      for (const npc of npcs) npc.gesture = escortsOnly ? null : conversationGesture(npc, time)
    },
    /** Walk-collision footprints near the walker, like the campus crowd's. */
    obstaclesNear(pose) {
      if (!pose) return []
      // An escort walks with the walker and never blocks them.
      return npcs.filter((npc) => !npc.escort && Math.abs(npc.x - pose.x) < obstacleRange && Math.abs(npc.z - pose.z) < obstacleRange)
        .map((npc) => ({ ...actorFootprint(npc), base: npc.y, top: npc.y + 1.8 }))
    },
    figures(pose, range = 28) {
      return npcs.filter((npc) => Math.abs(npc.x - pose.x) < range && Math.abs(npc.z - pose.z) < range)
        .map(({ x, y, z, radius }) => ({ x, y, z, radius }))
    },
    beginConversation(id) {
      const npc = byId.get(id)
      if (npc) {
        npc.talkingTo = 'walker'
        npc.conversationStart = time
      }
      return npc
    },
    endConversation(id) {
      const npc = byId.get(id)
      if (!npc) return
      npc.talkingTo = null
      npc.gesture = null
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
  canvas.width = Math.ceil(Math.max(width, ctx.measureText(`${npc.role} · fictional`).width)) + 48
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
  ctx.fillText(`${npc.role} · fictional`, 24, 62)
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
    const escort = sim.escort
    const priority = npc => npc.talkingTo === 'walker' ? 2 : npc === escort ? 1 : 0
    const ranked = [...characters.keys()]
      .map((npc) => ({ npc, distance: Math.hypot(npc.x - pose.x, npc.z - pose.z) }))
      .filter(({ npc, distance }) => distance <= (active.has(npc) ? 45 : 40))
      .sort((a, b) => priority(b.npc) - priority(a.npc) || a.distance - b.distance).slice(0, limit())
    const next = new Set(ranked.map(({ npc }) => npc))
    for (const [npc, character] of characters) {
      const on = next.has(npc)
      npc.hidden = on
      character.group.visible = on
      if (!on) { active.delete(npc); continue }
      active.add(npc)
      const speed = dt > 0 && npc.lastX !== undefined ? Math.hypot(npc.x - npc.lastX, npc.z - npc.lastZ) / dt : 0
      character.setPose(npc, npc.yaw)
      // Put down the book while answering, keeping the original activity
      // and timer available when the conversation ends.
      const activity = npc.talkingTo === 'walker' ? 'talk' : npc.state
      character.update(dt, { speed, sprinting: !!npc.escort, activity, gesture: npc.gesture })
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
      // Place every figure before it can be drawn, even while walking is paused.
      figures.update((lastTime ?? 0) / 1000, () => {})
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
