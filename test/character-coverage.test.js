import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { campusNpcs } from '../src/campus-npcs.js'
import { dialogues } from '../src/campus-dialogue.js'
import { getRouteFromPoint, placeById } from '../src/places.js'
import { chooseActivity, createNpcSimulation, routineAt } from '../src/walk-npcs.js'
import { createWalkingView } from '../src/walking.js'
import { campusWalkSpace } from '../scripts/campus-walk-space.mjs'

// One place for the cast, the dialogue and the public register to agree.
function castRegister() {
  const [, ...lines] = readFileSync(new URL('../docs/remaining-work/registers/cast.csv', import.meta.url), 'utf8').trim().split(/\r?\n/)
  return lines.map(line => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))
    return { name: cells[0], role: cells[1], base: cells[2], destination: cells[3] }
  })
}
const goesTo = npc => [...new Set(Object.values(dialogues[npc.id] ?? {}).flatMap(node => node.options.map(o => o.go)).filter(Boolean))]

test('the cast register lists every character, role, base and guide destination', () => {
  const rows = castRegister()
  for (const npc of campusNpcs) {
    const mine = rows.filter(r => r.name === npc.name)
    assert.ok(mine.length, `${npc.name} is in cast.csv`)
    const base = placeById.get(npc.place)
    for (const row of mine) {
      assert.equal(row.role, npc.role, `${npc.name}'s role`)
      assert.ok([base.name, base.shortName].some(n => n.replace(/\.$/, '') === row.base.replace(/\.$/, '')), `${npc.name}'s base: ${row.base} vs ${base.name}`)
    }
    const listed = mine.map(r => r.destination).filter(Boolean)
    const offered = goesTo(npc).map(id => placeById.get(id).name)
    if (npc.guide) assert.deepEqual([...listed].sort(), [...offered].sort(), `${npc.name}'s guide destinations`)
  }
  assert.deepEqual([...new Set(rows.map(r => r.name))].sort(), campusNpcs.map(n => n.name).sort(), 'no one extra in the register')
})

test('every place a character mentions, points to or guides to exists', () => {
  for (const npc of campusNpcs) for (const [nodeId, node] of Object.entries(dialogues[npc.id])) for (const option of node.options) {
    for (const key of ['go', 'route', 'about']) if (option[key]) assert.ok(placeById.get(option[key]), `${npc.id}.${nodeId} "${option.label}" → ${option[key]}`)
  }
})

test('every guide destination is walkable from each of the guide’s stops', () => {
  const space = campusWalkSpace()
  globalThis.window ??= new EventTarget()
  globalThis.document ??= new EventTarget()
  const view = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
    createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus() {},
  })
  const sim = createNpcSimulation(campusNpcs, { space, snap: p => space.spawn(p, 3) })
  const canReach = (to, from) => view.canReach(to, from)
  const missing = []
  let checked = 0
  for (const npc of sim.npcs) for (const [x, , z] of npc.anchors) {
    // Stand where the guide stands; routes are planned from the walker's position.
    assert.ok(view.start([x, z], 0, 1), `${npc.id} stop is standable`)
    const from = [view.pose.x, view.pose.z]
    for (const to of goesTo(npc.def)) {
      checked++
      if (!getRouteFromPoint(from, to, canReach)) missing.push(`${npc.id} → ${to}`)
    }
  }
  assert.deepEqual(missing, [])
  assert.ok(checked >= 40, `${checked} routes checked`)
})

test('at every quarter hour each character picks an activity it can do', () => {
  const sim = createNpcSimulation(campusNpcs, { snap: ([x, z]) => ({ x, y: 0, z }) })
  let n = 0
  const random = () => (n = (n * 9301 + 49297) % 233280) / 233280
  for (let hour = 0; hour < 24; hour += .25) {
    assert.ok(routineAt(hour), `a routine at ${hour}`)
    for (const npc of sim.npcs) for (let stop = 0; stop < npc.anchors.length; stop++) {
      npc.stop = stop
      const { state, timer } = chooseActivity(npc, random, hour)
      assert.ok(Object.hasOwn(npc.def.activities, state), `${npc.id} at ${hour}: ${state}`)
      assert.ok(state !== 'talk' || npc.partner, `${npc.id} talks only with a partner`)
      assert.ok(timer > 0, `${npc.id} at ${hour}: a duration`)
    }
  }
})
