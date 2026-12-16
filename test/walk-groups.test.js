import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createWalkingGroup } from '../src/walk-groups.js'
import { createActors } from '../src/actors.js'
import { campusPaths } from '../src/campus-site.js'
import { places } from '../src/places.js'

for (const size of [2, 3]) for (const hz of [10, 30, 60]) {
  test(size + ' students narrow, pass, regroup and return at ' + hz + ' Hz', () => {
    for (const door of [true, false]) {
      const members = Array.from({ length: size }, () => ({}))
      const group = createWalkingGroup(members, [0, -12], [0, 12], .15)
      const visitor = { x: 0, z: 0, radius: .28 }
      const clear = p => !door || Math.abs(p.z) > 1 || Math.abs(p.x) < .14
      let together = false, narrow = false, back = false
      for (let i = 0; i < 32 * hz; i++) {
        const previous = members.map(p => [p.x, p.z])
        group.update(1 / hz, door ? [] : [visitor], clear)
        for (const [j, p] of members.entries()) {
          assert.ok(clear(p))
          assert.ok(Math.hypot(p.x - previous[j][0], p.z - previous[j][1]) < 2.6 / hz)
          if (!door) assert.ok(Math.hypot(p.x, p.z) >= visitor.radius + p.radius)
          for (const other of members) if (other !== p)
            assert.ok(Math.hypot(p.x - other.x, p.z - other.z) >= p.radius + other.radius)
        }
        const width = Math.max(...members.map(p => p.x)) - Math.min(...members.map(p => p.x))
        if (members.some(p => Math.abs(p.z) < .1) && width < .1) narrow = true
        if (members.every(p => p.z > 6) && width > .9) together = true
        if (together && members.every(p => p.z < -5)) back = true
      }
      assert.ok(narrow && together && back, door ? 'door' : 'visitor')
    }
  })
}

test('quality changes keep whole groups within the existing student budget', t => {
  const actors = createActors(new Scene(), { paths: campusPaths, places })
  t.after(() => actors.dispose())
  const members = () => actors.studentsNear({ x: 0, z: 0 }, 1000).map(s => s.actor).filter(p => p.grouped)
  const all = members()
  assert.equal(all.length, 10)
  for (const [fraction, expected] of [[.36, 260], [.66, 296], [1, 336]]) {
    actors.setStudentPopulation(fraction)
    assert.equal(actors.drawnCount, expected)
    const visible = members()
    assert.ok(visible.some(p => p.x < 0) && visible.some(p => p.x > 0))
    for (const p of visible) assert.ok(all.every(q => q.groupRank !== p.groupRank || visible.includes(q)))
    const a = visible[0], start = [a.x, a.z]
    for (let i = 0; i < 15; i++) actors.update(.1)
    assert.ok(Math.hypot(a.x - start[0], a.z - start[1]) > 1)
    const near = actors.obstaclesNear(a)
    assert.ok(near.some(p => p.x === a.x && p.z === a.z))
    actors.setLayer('students', false)
    assert.equal(members().length, 0)
    actors.setLayer('students', true)
  }
})
