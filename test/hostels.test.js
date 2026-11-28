import assert from 'node:assert/strict'
import test from 'node:test'
import {
  barrelHall, boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel,
} from '../src/hostel-layouts.js'
import { getRoute, paths, placeById, places } from '../src/places.js'

const hostels = { boysHostelSouth, boysHostelNorth, boysHall4, girlsHostel, girlsOldHostel }
const residential = ['girls-hostel', 'girls-old-hostel', 'barrel-hall', 'boys-hostel-south',
  'boys-hostel-north', 'boys-hall-4', 'gate-3']

function local(place, [x, z]) {
  const a = place.rotation, dx = x - place.x, dz = z - place.z
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]
}

test('hostel wings, towers and domes stay inside each building envelope', () => {
  for (const [name, layout] of Object.entries(hostels)) {
    const [w, d] = layout.size
    for (const wing of layout.wings) {
      assert.ok(Math.abs(wing.x) + wing.w / 2 <= w / 2 + 0.01, `${name} wing x`)
      assert.ok(Math.abs(wing.z) + wing.d / 2 <= d / 2 + 0.01, `${name} wing z`)
    }
    for (const [x, z] of layout.towers) assert.ok(Math.abs(x) <= w / 2 + 3.3 && Math.abs(z) <= d / 2 + 3.3, `${name} tower`)
    if (layout.dome) assert.ok(layout.wings.some(o => Math.abs(layout.dome.x - o.x) < o.w / 2 && Math.abs(layout.dome.z - o.z) < o.d / 2),
      `${name} dome rests on a wing`)
  }
  assert.ok(barrelHall.eaves < barrelHall.size[2])
})

test('every residential place is reachable from Gate 1', () => {
  for (const id of residential) {
    const route = getRoute('gate', id)
    assert.ok(route, `route to ${id}`)
    assert.ok(route.distance > 300 && route.distance < 1400, `${id} distance ${route.distance}`)
  }
})

test('residential roads and approaches stay clear of other buildings', () => {
  const buildings = places.filter(p => !['ground', 'garden', 'parking', 'spot', 'gate'].includes(p.kind))
  const lanes = paths.filter(p => ['Hostel road', 'Hall road', 'Girls hostel road', 'Hostel east lane', 'East gate road'].includes(p.name)
    || residential.some(id => p.name === `${placeById.get(id).shortName} approach`))
  for (const lane of lanes) {
    const own = places.find(p => lane.name === `${p.shortName} approach`)
    for (let i = 1; i < lane.points.length; i++) {
      const [a, b] = [lane.points[i - 1], lane.points[i]]
      for (let t = 0; t <= 1; t += 0.02) {
        const point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        for (const p of buildings) {
          if (p === own) continue
          const [u, v] = local(p, point)
          assert.ok(Math.abs(u) > p.w / 2 || Math.abs(v) > p.d / 2, `${lane.name} crosses ${p.id}`)
        }
      }
    }
  }
})
