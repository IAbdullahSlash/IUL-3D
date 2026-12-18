import assert from 'node:assert/strict'
import test from 'node:test'
import { campusNpcs } from '../src/campus-npcs.js'
import { arrivalLine, companionChatter, dialogues, landmarkLines } from '../src/campus-dialogue.js'
import { placeById, places } from '../src/places.js'
import { chooseActivity, createNpcSimulation, escortSpacing, routineAt, updateEscort } from '../src/walk-npcs.js'
import { createEscortTalk } from '../src/walk-escort.js'
import { createWalkSpace } from '../src/walk-space.js'

test('every NPC has a dialogue whose choices all lead somewhere real', () => {
  for (const npc of campusNpcs) {
    const tree = dialogues[npc.id]
    assert.ok(tree?.start, `${npc.id} has a dialogue`)
    for (const [id, node] of Object.entries(tree)) {
      assert.ok(node.line.length > 10, `${npc.id}.${id} says something`)
      assert.ok(node.options.length >= 1, `${npc.id}.${id} offers a choice`)
      for (const option of node.options) {
        const kinds = ['next', 'about', 'go', 'route', 'tour', 'join'].filter((kind) => option[kind] !== undefined)
        assert.equal(kinds.length, 1, `${npc.id}.${id} "${option.label}" does one thing`)
        if (option.next) assert.ok(tree[option.next], `${npc.id}.${id} → ${option.next}`)
        for (const place of [option.about, option.go, option.route].filter(Boolean)) assert.ok(placeById.has(place), `${npc.id} knows ${place}`)
        if (option.join) assert.ok(npc.companion, `${npc.id} offers to walk along only as a companion`)
      }
    }
    // Every node can be reached from the start.
    const seen = new Set(['start']), queue = ['start']
    while (queue.length) for (const option of tree[queue.shift()].options) if (option.next && !seen.has(option.next)) { seen.add(option.next); queue.push(option.next) }
    assert.deepEqual([...seen].sort(), Object.keys(tree).sort(), `${npc.id} has no stranded nodes`)
  }
  assert.ok(campusNpcs.some((npc) => npc.guide) && campusNpcs.some((npc) => npc.companion), 'someone guides and someone walks along')
})

test('landmark lines and small talk belong to real places and companions', () => {
  for (const id of Object.keys(landmarkLines)) assert.ok(placeById.has(id), `${id} is a place`)
  for (const id of Object.keys(companionChatter)) assert.ok(campusNpcs.find((npc) => npc.id === id)?.companion, `${id} is a companion`)
  assert.match(arrivalLine(placeById.get('library')), /^Here we are, Central Library\./)
})

const flat = (point) => ({ x: point[0], y: 0, z: point[1] })

test('a guide walks the route ahead, waits for a walker who falls behind, and says when it arrives', () => {
  const sim = createNpcSimulation([campusNpcs[0]], { snap: flat, groundAt: () => 0 })
  const npc = sim.npcs[0]
  Object.assign(npc, { x: 0, z: 0 })
  sim.startGuide(npc.id, [[0, 0], [0, 20]], 'library')
  const walker = { x: 0, y: 0, z: -1 }
  for (let i = 0; i < 60; i++) sim.update(1 / 10, walker)
  assert.ok(npc.z > escortSpacing.guideWait - 1 && npc.z <= escortSpacing.guideWait + .5, `waits about ${escortSpacing.guideWait} m ahead (${npc.z.toFixed(1)})`)
  assert.equal(npc.state, 'wait')
  for (let i = 0; i < 400 && !npc.escort.arrived; i++) { walker.z = npc.z - 2; sim.update(1 / 10, walker) }
  assert.ok(npc.escort.arrived && Math.abs(npc.z - 20) < .01, 'reaches the end of the route')
  assert.deepEqual(sim.drainEvents().map((event) => event.type), ['arrived'])
  assert.equal(sim.escort, npc)
})

test('a companion follows the walker\'s footsteps, keeps its distance and catches up after a jump', () => {
  const companion = campusNpcs.find((npc) => npc.companion)
  const sim = createNpcSimulation([companion], { snap: flat, snapBehind: (pose) => ({ x: pose.x, y: pose.y, z: pose.z - 2 }) })
  const npc = sim.npcs[0]
  Object.assign(npc, { x: 0, z: 0 })
  sim.startCompanion(npc.id)
  // The walker goes round a corner; the companion must take the corner too.
  const walker = { x: 0, y: 0, z: 0, heading: 0 }
  for (let i = 0; i < 100; i++) { if (i < 50) walker.z += .1; else walker.x += .1; sim.update(1 / 10, walker) }
  for (let i = 0; i < 40; i++) sim.update(1 / 10, walker)
  const gap = Math.hypot(walker.x - npc.x, walker.z - npc.z)
  assert.ok(gap <= escortSpacing.follow + .3 && gap > 1, `keeps about ${escortSpacing.follow} m (${gap.toFixed(2)})`)
  assert.ok(npc.z > 4, 'went up the first leg rather than cutting the corner')
  walker.x += 100
  sim.update(1 / 10, walker)
  assert.deepEqual(sim.drainEvents().map((event) => event.type), ['caught-up'])
  assert.ok(Math.hypot(walker.x - npc.x, walker.z - npc.z) < 3)
  assert.deepEqual(sim.obstaclesNear(walker), [], 'never blocks the walker')
})

test('the four time windows influence routines without interrupting a visitor', () => {
  const sim = createNpcSimulation(campusNpcs, { snap: flat })
  const npc = sim.beginConversation('rohan')
  const { x, y, z, stop, timer } = npc
  const hours = [8, 12, 16, 20]
  assert.deepEqual(hours.map(h => routineAt(h).name), ['morning', 'midday', 'afternoon', 'evening'])
  assert.equal(chooseActivity(npc, () => .6, 8).state, 'wait')
  assert.equal(chooseActivity(npc, () => .6, 16).state, 'read')
  for (const hour of hours) sim.update(3, { x, y, z: z + 1 }, { hour })
  assert.deepEqual([npc.x, npc.z, npc.stop, npc.timer], [x, z, stop, timer])
  sim.endConversation(npc.id)
  for (let i = 0; i < 25; i++) sim.update(.1, null, { hour: 16 })
  assert.notEqual(npc.stop, stop)
})

test('a companion walks alongside in the open and falls behind before a narrow path', () => {
  const sim = createNpcSimulation([campusNpcs.find(n => n.companion)], {
    snap: flat, canPair: (_, spot, ahead) => ahead.z < 7 || spot.z > 13,
  })
  const npc = sim.npcs[0], walker = { x: 0, y: 0, z: 0 }
  Object.assign(npc, { x: 0, z: -1.7 })
  sim.startCompanion(npc.id)
  for (let i = 0; i < 190; i++) {
    walker.z += .1
    sim.update(.05, walker)
    if (i === 55 || i === 180) assert.ok(npc.x > 1 && walker.z - npc.z < 1)
    if (i === 110) assert.ok(Math.abs(npc.x) < .1 && walker.z - npc.z > 1.4)
    assert.ok(Math.hypot(npc.x, npc.z - walker.z) > .65)
  }
})

test('only one person escorts at a time, and a sent-home escort walks back to its stop', () => {
  const [guide, companion] = [campusNpcs.find((npc) => npc.guide), campusNpcs.find((npc) => npc.companion && !npc.guide)]
  const sim = createNpcSimulation([guide, companion], { snap: flat, plan: (from, to) => [from, to] })
  const [a, b] = sim.npcs
  sim.startCompanion(b.id)
  sim.startGuide(a.id, [[a.x, a.z + 5]], 'library')
  assert.equal(b.escort.kind, 'home', 'the companion heads home when a guide takes over')
  const walker = { x: 1e4, y: 0, z: 1e4 }
  for (let i = 0; i < 2000 && b.escort; i++) sim.update(1 / 10, walker)
  assert.equal(b.escort, null)
  assert.deepEqual([b.x, b.z], [b.anchors[b.stop][0], b.anchors[b.stop][2]])
  sim.resetEscorts()
  assert.equal(a.escort, null)
})

test('an escort remarks on each place once as they pass it, and a companion makes small talk', () => {
  const library = placeById.get('library'), canteen = placeById.get('cafeteria')
  const talk = createEscortTalk(places, { random: () => 0 })
  const npc = { id: 'yusuf', x: library.x + 500, z: library.z, state: 'walk', escort: { kind: 'follow' } }
  talk.begin(npc)
  const said = []
  const walkFor = (seconds) => { for (let t = 0; t < seconds; t += .5) { const line = talk.update(npc, .5); if (line) said.push(line) } }
  walkFor(10)
  Object.assign(npc, { x: library.x, z: library.z })
  walkFor(10)
  assert.equal(said.filter((line) => line === landmarkLines.library).length, 1, 'mentions the library once')
  walkFor(20)
  assert.equal(said.filter((line) => line === landmarkLines.library).length, 1, 'and not again')
  Object.assign(npc, { x: canteen.x + 900, z: canteen.z + 900 })
  walkFor(80)
  assert.ok(said.some((line) => companionChatter.yusuf.includes(line)), 'small talk on a quiet stretch')
  assert.equal(talk.update({ ...npc }, 100), null, 'only the escort talks')
})

test('updateEscort heads home straight away once the walker is far, without a path', () => {
  const npc = { x: 5, y: 0, z: 5, yaw: 0, phase: 0, anchors: [[0, 0, 0]], stop: 0, escort: { kind: 'home', path: null, index: 0 } }
  assert.equal(updateEscort(npc, .1, { x: 5, y: 0, z: 7 }), null, 'waits while the walker is near')
  assert.equal(updateEscort(npc, .1, { x: 50, y: 0, z: 50 }), 'home')
  assert.deepEqual([npc.x, npc.z, npc.escort], [0, 0, null])
})

test('a guide left behind gives up and heads home, by time or by distance', () => {
  const sim = createNpcSimulation([campusNpcs[0]], { snap: flat, plan: (from, to) => [from, to] })
  const npc = sim.npcs[0]
  sim.startGuide(npc.id, [[npc.x, npc.z + 30]], 'library')
  const walker = { x: npc.x + 10, y: 0, z: npc.z }
  for (let t = 0; t < escortSpacing.giveUp - 1; t += .1) sim.update(.1, walker)
  assert.equal(npc.escort.kind, 'guide', 'still waiting within the minute')
  for (let t = 0; t < 2; t += .1) sim.update(.1, walker)
  assert.notEqual(npc.escort?.kind, 'guide', 'heading home (or already there)')
  assert.deepEqual(sim.drainEvents().map((event) => event.type).slice(0, 1), ['gave-up'])
  sim.resetEscorts()
  sim.startGuide(npc.id, [[npc.x, npc.z + 30]], 'library')
  sim.update(.1, { x: npc.x + escortSpacing.abandon + 5, y: 0, z: npc.z })
  assert.notEqual(npc.escort?.kind, 'guide', 'a walker who rides or travels away is abandoned at once')
})

test('with reduced motion only the escort moves', () => {
  const [guide, other] = [campusNpcs.find((npc) => npc.guide), campusNpcs.find((npc) => !npc.guide && !npc.companion)]
  const sim = createNpcSimulation([guide, other], { snap: flat })
  const [a, b] = sim.npcs
  const before = { x: b.x, z: b.z, state: b.state, timer: b.timer }
  sim.startGuide(a.id, [[a.x, a.z + 10]], 'library')
  const walker = { x: a.x, y: 0, z: a.z - 1 }
  for (let i = 0; i < 30; i++) sim.update(.1, walker, { escortsOnly: true })
  assert.ok(a.z > a.anchors[0][2] + 2, 'the guide walks')
  assert.deepEqual({ x: b.x, z: b.z, state: b.state, timer: b.timer }, before, 'everyone else holds still')
})

test('a guide follows the ground between route corners', () => {
  const sim = createNpcSimulation([campusNpcs[0]], { snap: flat, groundAt: (x, z) => (z > 5 ? .3 : 0) })
  const npc = sim.npcs[0]
  Object.assign(npc, { x: 0, y: 0, z: 0 })
  sim.startGuide(npc.id, [[0, 0], [0, 10]], 'library')
  const walker = { x: 0, y: 0, z: -1 }
  for (let i = 0; i < 80 && npc.z < 8; i++) { walker.z = npc.z - 1.5; sim.update(.1, walker) }
  assert.ok(npc.z > 7 && Math.abs(npc.y - .3) < .02, `up the step halfway along a straight leg (y ${npc.y.toFixed(3)})`)
})

test('a companion jumps behind a walker who was moved, but never onto another floor', () => {
  const companion = campusNpcs.find((npc) => npc.companion)
  let floor = 0
  const sim = createNpcSimulation([companion], { snap: flat, snapBehind: (pose) => ({ x: pose.x, y: floor, z: pose.z - 2 }) })
  const npc = sim.npcs[0]
  Object.assign(npc, { x: 0, y: 0, z: 0 })
  sim.startCompanion(npc.id)
  const walker = { x: 0, y: 0, z: 2, heading: 0 }
  sim.update(.1, walker)
  // Quick travel 10 m across a wall: no straight walk along the gap.
  walker.x += 10
  sim.update(.1, walker)
  assert.deepEqual(sim.drainEvents().map((event) => event.type), ['caught-up'])
  assert.ok(Math.abs(npc.x - walker.x) < .01 && Math.abs(npc.yaw - Math.PI) < 1e-6, 'behind the walker, facing their way')
  // On a balcony 4 m up with no spot on that floor: wait, retrying once a second.
  walker.y = 4
  floor = 0
  for (let i = 0; i < 10; i++) sim.update(.1, walker)
  assert.equal(sim.drainEvents().length, 0)
  assert.equal(npc.y, 0, 'stays on its own floor')
  floor = 4
  for (let i = 0; i < 11; i++) sim.update(.1, walker)
  assert.deepEqual(sim.drainEvents().map((event) => event.type), ['caught-up'])
  assert.equal(npc.y, 4)
})

test('an arrived guide settles onto the ground, and a companion follows footsteps up a stair', () => {
  const sim = createNpcSimulation([campusNpcs[0]], { snap: flat, groundAt: (x, z) => (z > 9.9 ? .3 : 0) })
  const npc = sim.npcs[0]
  Object.assign(npc, { x: 0, y: 0, z: 0 })
  sim.startGuide(npc.id, [[0, 10]], 'library')
  const walker = { x: 0, y: 0, z: -1 }
  for (let i = 0; i < 120 && !npc.escort.arrived; i++) { walker.z = npc.z - 1.5; sim.update(.1, walker) }
  for (let i = 0; i < 10; i++) sim.update(.1, walker)
  assert.ok(Math.abs(npc.y - .3) < .02, `standing on the platform (${npc.y.toFixed(3)})`)

  const companion = campusNpcs.find((n) => n.companion)
  const stairs = createNpcSimulation([companion], { snap: flat, snapBehind: () => null })
  const friend = stairs.npcs[0]
  Object.assign(friend, { x: 0, y: 0, z: 0 })
  stairs.startCompanion(friend.id)
  // Up a straight flight: 0.6 m higher per metre walked, to a floor 3 m up.
  const climber = { x: 0, y: 0, z: 0, heading: 0 }
  for (let i = 0; i < 80; i++) { climber.z = Math.min(8, climber.z + .1); climber.y = Math.min(3, climber.z * .6); stairs.update(.1, climber) }
  for (let i = 0; i < 40; i++) stairs.update(.1, climber)
  assert.ok(friend.y > 2.5 && Math.hypot(climber.x - friend.x, climber.z - friend.z) < 2, `followed up the stairs (y ${friend.y.toFixed(2)})`)
})

test('a blocked guide waits at the wall and gives up once without announcing arrival', () => {
  const wall = { x: 0, z: 0, hw: 5, hd: .12, c: 1, s: 0, base: -.2, top: 2.5 }
  const space = createWalkSpace([[-5, -5], [5, -5], [5, 5], [-5, 5]], [wall])
  const sim = createNpcSimulation([campusNpcs[0]], { space, snap: () => space.spawn([0, 3], 0) })
  const guide = sim.npcs[0]
  sim.startGuide(guide.id, [[0, 3], [0, -.5]], 'library')
  const visitor = space.spawn([0, 4], 0)
  for (let i = 0; i < 75; i++) sim.update(.1, visitor)
  assert.equal(guide.state, 'wait')
  assert.ok(guide.z >= wall.hd + guide.radius && guide.z <= .6)
  assert.deepEqual(sim.drainEvents(), [])
  for (let i = 0; i < 60; i++) sim.update(.1, visitor)
  assert.equal(sim.escort, null)
  assert.deepEqual(sim.drainEvents().map(event => event.type), ['gave-up'])
})

test('a companion never walks through a wall after the walker is moved through it', () => {
  // 3.8 m moves are under the 4 m jump threshold, so only the wall check can
  // catch them. The second move goes straight back, right after a catch-up.
  const wall = { x: 0, z: 0, hw: 5, hd: .12, c: 1, s: 0, base: -.2, top: 2.5 }
  const space = createWalkSpace([[-5, -5], [5, -5], [5, 5], [-5, 5]], [wall])
  const companion = campusNpcs.find(npc => npc.id === 'yusuf')
  const sim = createNpcSimulation([companion], {
    space, snap: () => space.spawn([0, 1], 0),
    snapBehind: pose => space.spawn([pose.x, pose.z + Math.sign(pose.z)], 0),
  })
  const friend = sim.npcs[0]
  const walker = { ...space.spawn([0, 1], 0), heading: Math.PI }
  Object.assign(friend, { x: 0, y: walker.y, z: 1 })
  sim.startCompanion(friend.id)
  sim.update(.1, walker)
  sim.drainEvents()
  for (const z of [-2.8, 1]) {
    Object.assign(walker, space.spawn([0, z], 0))
    for (let i = 0; i < 30; i++) {
      const before = { x: friend.x, z: friend.z }
      sim.update(.1, walker)
      const snapped = sim.drainEvents().some(event => event.type === 'caught-up')
      if (!snapped) assert.notEqual(space.traverse([before.x, before.z], [friend.x, friend.z], friend.y), null,
        `walked from z ${before.z.toFixed(2)} to ${friend.z.toFixed(2)} through the wall`)
    }
    assert.equal(Math.sign(friend.z), Math.sign(z), `ended on the walker's side of the wall (z ${friend.z.toFixed(2)})`)
  }
})

test('a companion keeps following a walker who slides around a post', () => {
  const post = { x: 0, z: 0, hw: .3, hd: .3, c: 1, s: 0, base: -.2, top: 2.5, circular: true }
  const space = createWalkSpace([[-8, -8], [8, -8], [8, 8], [-8, 8]], [post])
  const companion = campusNpcs.find(npc => npc.id === 'yusuf')
  const sim = createNpcSimulation([companion], {
    space, snap: () => space.spawn([0, 4], 0), snapBehind: pose => space.spawn([pose.x, pose.z + 1], 0),
  })
  const friend = sim.npcs[0]
  const walker = { ...space.spawn([0, 3], 0), heading: Math.PI }
  Object.assign(friend, { x: 0, y: walker.y, z: 4.6 })
  sim.startCompanion(friend.id)
  // Walk past the post the way the collision solver would: around it, at
  // jogging speed and 10 updates a second.
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * i / 40
    Object.assign(walker, { x: .9 * Math.sin(a), z: 3 * Math.cos(a) })
    sim.update(.1, walker)
  }
  assert.deepEqual(sim.drainEvents(), [], 'no catch-up snap during ordinary walking')
})

test('a short relocation marked by the walker view also makes a companion catch up', () => {
  // 2 m is within a cyclist's single-update reach, so only the walker's own
  // relocation count can tell this move apart from walking.
  const wall = { x: 0, z: 0, hw: 5, hd: .12, c: 1, s: 0, base: -.2, top: 2.5 }
  const space = createWalkSpace([[-5, -5], [5, -5], [5, 5], [-5, 5]], [wall])
  const companion = campusNpcs.find(npc => npc.id === 'yusuf')
  const sim = createNpcSimulation([companion], {
    space, snap: () => space.spawn([0, 1], 0),
    snapBehind: pose => space.spawn([pose.x, pose.z - .8], 0),
  })
  const friend = sim.npcs[0]
  const walker = { ...space.spawn([0, 1], 0), heading: Math.PI, relocations: 1 }
  Object.assign(friend, { x: 0, y: walker.y, z: 1.6 })
  sim.startCompanion(friend.id)
  sim.update(.1, walker)
  Object.assign(walker, space.spawn([0, -1], 0), { relocations: 2 })
  const events = []
  for (let i = 0; i < 30; i++) {
    const before = { x: friend.x, z: friend.z }
    sim.update(.1, walker)
    const batch = sim.drainEvents()
    events.push(...batch.map(event => event.type))
    if (!batch.some(event => event.type === 'caught-up')) assert.notEqual(space.traverse([before.x, before.z], [friend.x, friend.z], friend.y), null,
      `walked from z ${before.z.toFixed(2)} to ${friend.z.toFixed(2)} through the wall`)
  }
  assert.deepEqual(events, ['caught-up'])
  assert.ok(friend.z < -wall.hd)
})

test('a guide waits, without giving up, while the visitor talks to someone else', () => {
  // Flat ground covering the whole campus, so every stop of both characters exists.
  const space = createWalkSpace([[-600, -600], [600, -600], [600, 600], [-600, 600]], [])
  const roster = ['faizan', 'sana'].map(id => campusNpcs.find(npc => npc.id === id))
  const sim = createNpcSimulation(roster, { space, snap: p => space.spawn(p, 3) })
  const [faizan, sana] = ['faizan', 'sana'].map(id => sim.byId.get(id))
  Object.assign(faizan, { x: 0, y: 0, z: 0 })
  Object.assign(sana, { x: 0, y: 0, z: 2 })
  const visitor = { ...space.spawn([0, 1], 0), heading: 0 }
  assert.ok(sim.startGuide('faizan', [[0, 0], [0, -40]], 'library'))
  // Faizan walks ahead; the visitor stops beside Sana and talks for 90 s.
  for (let i = 0; i < 50; i++) sim.update(.1, visitor)
  assert.ok(sim.beginConversation('sana'))
  for (let i = 0; i < 900; i++) sim.update(.1, visitor)
  assert.deepEqual(sim.drainEvents().map(e => e.type), [], 'no give-up during the conversation')
  assert.equal(sim.escort, faizan, 'still guiding')
  sim.endConversation('sana')
  // Back on the way: the same trip continues.
  for (let i = 0; i < 200; i++) { visitor.z = Math.max(-38, visitor.z - .14); sim.update(.1, visitor) }
  assert.equal(sim.escort, faizan)
  assert.ok(faizan.z < -20, `guide carried on (z ${faizan.z.toFixed(1)})`)
})
