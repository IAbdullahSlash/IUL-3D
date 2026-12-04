import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoute, paths, placeById, places } from '../src/places.js'
import { laundryLayout } from '../src/service-buildings.js'
import { hospitalSideParking, parkingBayLine } from '../src/site-details.js'

function local(place, [x, z]) {
  const a = place.rotation, dx = x - place.x, dz = z - place.z
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]
}
const corners = p => [-1, 1].flatMap(i => [-1, 1].map(j => {
  const a = p.rotation, u = i * p.w / 2, v = j * p.d / 2
  return [p.x + u * Math.cos(a) + v * Math.sin(a), p.z - u * Math.sin(a) + v * Math.cos(a)]
}))

test('the laundry follows its mapped shed and stays clear of the gym', () => {
  const laundry = placeById.get('laundry'), gym = placeById.get('gym')
  assert.deepEqual([laundry.x, laundry.z], laundryLayout.center)
  assert.ok(laundryLayout.eaves < laundryLayout.size[2])
  for (const corner of corners(gym)) {
    const [u, v] = local(laundry, corner)
    assert.ok(Math.abs(u) > laundry.w / 2 || Math.abs(v) > laundry.d / 2)
  }
  assert.ok(getRoute('gate', 'laundry'))
})

test('the directory keeps the published Phase 3 Architecture address', async () => {
  const { universityUnits } = await import('../src/campus-directory.js')
  assert.equal(placeById.has('architecture'), false)
  const architecture = universityUnits.find(unit => unit.name === 'Faculty of Architecture, Planning and Design')
  assert.equal(architecture?.location, 'Academic Block B · Phase 3')
  assert.match(architecture.source, /Prospectus\.pdf#page=82$/)
})

test('published department addresses retain their blocks, floors and citations', async () => {
  const { buildingProfiles, universityUnits } = await import('../src/campus-directory.js')
  const unit = (id, name) => buildingProfiles[id].units.find(item => item.name === name)
  assert.equal(placeById.get('block-n').name, 'Medical Academic Block N')
  assert.equal(unit('block-n', 'Department of Anatomy')?.location, 'First floor')
  assert.match(unit('block-n', 'Department of Anatomy').source, /Prospectus\.pdf#page=98$/)
  assert.equal(unit('block-b', 'Department of Computer Application')?.location, 'First floor')
  assert.ok(buildingProfiles['block-b'].aliases.includes('Block I'))
  assert.match(unit('block-d', 'Directorate of International Affairs').source, /Admissioninfointernational\/Contact\.aspx$/)
  assert.equal(unit('examination-cell', 'Examinations Office').location, 'Sixth floor')
  const nursing = universityUnits.find(item => item.name === 'Integral College of Nursing')
  assert.match(nursing.location, /^Block G/)
  assert.equal(nursing.placeId, undefined)
  assert.ok(getRoute('gate', 'examination-cell'))
})

test('the hospital-side parking bay lies between the ground and the hospital', () => {
  const [a, b] = parkingBayLine()
  const ground = placeById.get('ground'), buildings = places.filter(p => !['ground', 'garden', 'spot', 'parking', 'gate'].includes(p.kind))
  for (let t = 0; t <= 1; t += 0.05) {
    const point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const [gu, gv] = local(ground, point)
    assert.ok(Math.abs(gu) > ground.w / 2 - 1 || Math.abs(gv) > ground.d / 2 - 1, 'bay off the pitch')
    for (const p of buildings) {
      const [u, v] = local(p, point)
      assert.ok(Math.abs(u) > p.w / 2 || Math.abs(v) > p.d / 2 - hospitalSideParking.width / 2, `bay clear of ${p.id}`)
    }
  }
})

test('the Administration Block replaces the separate mosque and faces the lawn', async () => {
  const { buildingProfiles } = await import('../src/campus-directory.js')
  const admin = placeById.get('admin-block'), lawn = placeById.get('garden')
  assert.equal(placeById.get('mosque'), undefined)
  assert.equal(admin.footprintId, '1fcf6b71-eee6-4577-979c-b3a6ada42b6c')
  const [u] = local(admin, admin.entrance), [lu] = local(admin, [lawn.x, lawn.z])
  assert.ok(u > admin.w / 2 && lu > 0, 'entrance on the lawn side')
  assert.ok(getRoute('gate', 'admin-block'))
  assert.ok(buildingProfiles['admin-block'].aliases.includes('Masjid'))
  assert.ok(buildingProfiles['block-f'].aliases.includes('Civil Block'))
})

test('the canteen and the Administration Block routes end at their avenue doors', () => {
  const cafeteria = placeById.get('cafeteria')
  const admin = placeById.get('admin-block')
  for (const [id, building, lane] of [['cafeteria', cafeteria, 'Central Canteen approach'], ['admin-block', admin, 'Admin Block avenue approach']]) {
    const route = getRoute('gate', id)
    const [x, z] = local(building, route.points.at(-1))
    assert.ok(Math.abs(x) < 0.01)
    assert.ok(z < -building.d / 2 && z > -building.d / 2 - 1)
    const approach = paths.find(path => path.name === lane)
    const [apronX, apronZ] = local(building, approach.points.at(-2))
    assert.ok(Math.abs(apronX - x) < 0.01 && z - apronZ > 4)
  }
})

test('Block A has its own door on the court side, separate from the Administration Block', async () => {
  const { blockALayout } = await import('../src/teaching-layouts.js')
  const blockA = placeById.get('block-a')
  const route = getRoute('gate', 'block-a')
  const [x, z] = local(blockA, route.points.at(-1))
  assert.ok(Math.abs(x - (blockALayout.size[0] / 2 + 1.2)) < 0.01 && Math.abs(z - blockALayout.door.lz) < 0.01)
  const adminDoors = placeById.get('admin-block').entrances.map(e => e.point)
  assert.ok(adminDoors.every(p => Math.hypot(p[0] - route.points.at(-1)[0], p[1] - route.points.at(-1)[1]) > 10))
})

test('both gates sit on the railing line, aligned with Kursi Road', async () => {
  const { gateTwoStations } = await import('../src/architecture.js')
  const road = [[-204.2, -38.8], [-140.0, -106.3], [-128.5, -119.2], [-120.3, -128.3], [-96.9, -154.4]]
  const offset = ([x, z]) => Math.min(...road.slice(1).map((b, i) => {
    const a = road[i], dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len))
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
  }))
  for (const id of ['gate', 'gate-2']) {
    const g = placeById.get(id)
    assert.ok(Math.abs(offset([g.x, g.z]) - 9.4) < 0.6, `${id} on the railing line`)
  }
  // Gate 2's main opening is centred on the Medical drive.
  const g = placeById.get('gate-2'), { mainCenter } = gateTwoStations()
  const c = Math.cos(g.rotation), s = Math.sin(g.rotation)
  const opening = [g.x + mainCenter * c, g.z - mainCenter * s]
  const [a, b] = [[-120.3, -128.3], [-2.9, -68.2]]
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const miss = Math.abs((opening[0] - a[0]) * dz - (opening[1] - a[1]) * dx) / Math.hypot(dx, dz)
  assert.ok(miss < 0.8, `main opening ${miss.toFixed(2)} m off the drive`)
})

test('the hospital forecourt sits clear of drives and the building', async () => {
  const { hospitalAnnex, hospitalForecourt: f, hospitalWest } = await import('../src/clinical-layouts.js')
  const hospital = placeById.get('hospital')
  // Forecourt lies west of the annex, and the garden overlaps its western edge only.
  assert.ok(f.x1 <= hospitalAnnex.x - hospitalAnnex.w / 2 + 0.01)
  assert.ok(hospitalAnnex.x + hospitalAnnex.w / 2 <= hospitalWest[0].x - hospitalWest[0].w / 2 + 0.1)
  const toWorld = ([u, v]) => [hospital.x + u * Math.cos(hospital.rotation) + v * Math.sin(hospital.rotation),
    hospital.z - u * Math.sin(hospital.rotation) + v * Math.cos(hospital.rotation)]
  const samples = []
  for (let u = f.x0; u <= f.x1; u += 1) for (let v = f.z0; v <= f.z1; v += 1) samples.push(toWorld([u, v]))
  for (const path of paths.filter(p => p.kind !== 'walk')) {
    for (let i = 1; i < path.points.length; i++) {
      const [a, b] = [path.points[i - 1], path.points[i]]
      const dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz
      for (const [x, z] of samples) {
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len))
        assert.ok(Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) > path.width / 2, `forecourt clear of ${path.name}`)
      }
    }
  }
})

test('teaching-block courtyards leave room for galleries and a badminton court', async () => {
  const { blockELayout, blockFLayout } = await import('../src/teaching-layouts.js')
  const { courtGalleryDepth } = await import('../src/teaching-blocks.js')
  for (const { court } of [blockELayout, blockFLayout]) {
    const inner = [court.w, court.d].map(n => n - 2 * (courtGalleryDepth + 0.9)).sort((a, b) => a - b)
    assert.ok(inner[1] >= 13.4 && inner[0] >= 6.1, `court ${court.w} x ${court.d} fits badminton lines`)
  }
})
