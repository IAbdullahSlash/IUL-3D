import * as THREE from 'three'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { Font } from 'three/addons/loaders/FontLoader.js'
import helvetikerBold from 'three/examples/fonts/helvetiker_bold.typeface.json' with { type: 'json' }
import { canteenLayout } from './canteen-layout.js'
import { gateOneLayout, gateThreeLayout, gateTwoLayout, gateTwoStations } from './architecture.js'
import { gymLayout } from './service-buildings.js'
import { balconyFloor, frontEdge, frontWing } from './block-b-layout.js'
import { blockDFront, blockDPortico, blockDTower, blockDYaw } from './block-d-layout.js'
import { adminLayout } from './admin-block.js'
import { blockELayout, blockFLayout, blockNLayout } from './teaching-layouts.js'
import { examinationCell, libraryLayout } from './library-layout.js'
import { sportsBoard, trussHall } from './site-details.js'
import { blockAFacade } from './teaching-blocks.js'
import { foodCourt } from './onsite-spots.js'
import { cafeNoticeBoard, directorySign, foodLeCafe, sportsGantry, stopFrameYaw, trafficControls, yubaCafe } from './campus-amenities.js'
import { hospitalAnnex, hospitalLayout, medicalLayout, outpatientLayout } from './clinical-layouts.js'

// Building-local metres, with +Z facing the lawn-side elevation of Block B.
export const facadeViews = {
  'block-a': {
    x: 0, z: -13.9, y: 4.1, yaw: Math.PI - 0.71, pitch: 0.45, width: 57, height: 40,
    keyRotation: Math.PI - 0.6,
    roof: { x: 0, z: 0, y: 3.8, yaw: Math.PI - 0.57, pitch: 1.18, width: 61, height: 66 },
  },
  'block-b': {
    x: frontWing.x, z: frontEdge - 3, y: 5.5, yaw: -0.52, pitch: 0.40, width: 66,
    courtyard: {x: 5.2, z: 25.7, y: 5.4, yaw: -0.38, pitch: 0.75, width: 48},
  },
  'block-d': {
    x: -blockDFront + 4.5, z: 0, y: 8.1, yaw: blockDYaw + 0.39, pitch: 0.33, width: 58,
    roof: { x: -4.7, z: 0, y: 9.2, yaw: blockDYaw + 0.35, pitch: 1.24, width: 73, height: 79 },
    keyRotation: blockDYaw - 0.93,
  },
  'block-e': {
    x: blockELayout.front - 5.1, z: 0, y: 10.2, yaw: blockELayout.yaw - 0.37,
    pitch: 0.30, width: 63, height: 40, keyRotation: blockELayout.yaw - 0.61,
    roof: { x: 0, z: 0, y: 10, yaw: blockELayout.yaw - 0.31, pitch: 1.21, width: 88, height: 90 },
    rear: { x: -blockELayout.front + 5.3, z: 0, y: 14.1, yaw: -1.89, pitch: 0.43, width: 64, height: 43, keyRotation: -1.86 },
    courtyard: { x: blockELayout.court.z, z: 0, y: 9, yaw: -0.35, pitch: 1.2, width: 46, height: 42 },
  },
  'block-f': {
    x: 0, z: blockFLayout.d / 2 - 3.2, y: 11.5, yaw: 0.58, pitch: 0.37, width: 102, height: 55,
    courtyard: { x: 0, z: blockFLayout.court.z, y: 13.9, yaw: -0.42, pitch: 1.05, width: 50, height: 35 },
  },
  'block-n': {
    x: 0, z: blockNLayout.d / 2 - 1.6, y: 15.6, yaw: -0.53, pitch: 0.30, width: 79, height: 48,
  },
  library: {
    x: -2.2, z: 10.4, y: 13.9, yaw: -0.66, pitch: 0.30, width: 82, height: 57, keyRotation: -0.43,
    roof: { x: 0, z: 0, y: 14.1, yaw: -0.53, pitch: 1.18, width: 79, height: 79 },
  },
  auditorium: {
    building: 'library',
    x: libraryLayout.auditorium.x,
    z: libraryLayout.auditorium.z + 2,
    y: 6.2,
    yaw: 0.12,
    pitch: 0.16,
    width: 32,
    height: 22,
    // Looking from behind the stage up the tiers, as the campus film does.
    interior: { x: 0, z: 12.5, y: 3.6, yaw: Math.PI, pitch: 0.34, width: 28, height: 16, section: 4.2 },
  },
  medical: {
    x: 0, z: medicalLayout.wing.z, y: 14.8, yaw: -0.31, pitch: 0.34, width: 104, height: 54,
    roof: { x: 0, z: 0, y: 13.7, yaw: -0.23, pitch: 1.17, width: 105, height: 89 },
  },
  hospital: {
    x: -0.4, z: 19.7, y: 12.2, yaw: -0.16, pitch: 0.25, width: 150, height: 62,
    roof: { x: 0, z: 1.8, y: 12.2, yaw: -0.37, pitch: 1.17, width: 165, height: 114 },
    emergency: { x: hospitalLayout.emergency.x - 7.2, z: 25.4, y: 8.8, yaw: 0.08, pitch: 0.24, width: 58, height: 34 },
    forecourt: { x: hospitalAnnex.x - 12, z: 0, y: 6, yaw: -1.05, pitch: 0.42, width: 74, height: 52, keyRotation: -1.3 },
  },
  opd: {
    x: -7, z: outpatientLayout.front + 4.5, y: 9.55, yaw: Math.PI - 0.29,
    pitch: 0.30, width: 97, height: 52, keyRotation: Math.PI - 0.56,
    atrium: { x: outpatientLayout.atrium.x, z: outpatientLayout.atrium.z, y: 8.6, yaw: Math.PI - 0.22, pitch: 0.28, width: 34, height: 27, section: 2 },
  },
  gate: { x: 0, z: 0, y: 3.8, yaw: -Math.PI + 0.1, width: 30 },
}

export function localPosition(place, x, y, z) {
  const c = Math.cos(place.rotation),
    s = Math.sin(place.rotation)
  return new THREE.Vector3(place.x + c * x + s * z, y, place.z - s * x + c * z)
}

export function addCampusSigns(world, places) {
  const boards = []
  const materials = []
  const textures = []
  const byId = new Map(places.map((p) => [p.id, p]))
  function board(
    id,
    text,
    x,
    y,
    z,
    width,
    height,
    ink,
    background,
    yaw = 0,
    building = id,
  ) {
    const place = byId.get(building)
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = Math.max(48, Math.round((canvas.width * height) / width))
    const ctx = canvas.getContext('2d')
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold ' + Math.round(canvas.height * 0.83) + 'px sans-serif'
    ctx.fillText(
      text,
      canvas.width / 2,
      canvas.height * 0.54,
      canvas.width * 0.95,
    )
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      alphaTest: background ? 0 : 0.3,
    })
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      material,
    )
    mesh.name = text
    mesh.userData.placeId = id
    mesh.position.copy(localPosition(place, x, y, z))
    mesh.rotation.y = place.rotation + yaw
    world.add(mesh)
    boards.push(mesh)
    materials.push(material)
    textures.push(texture)
  }
  board(
    'block-b',
    'INTEGRAL UNIVERSITY',
    frontWing.x - 0.6,
    frontWing.h + 0.16,
    frontEdge + 0.33,
    8.4,
    0.68,
    '#f8f8f1',
    '#1f6d78',
  )
  board(
    'block-b',
    'ACADEMIC BLOCK - B',
    frontWing.x - 0.6,
    balconyFloor + 0.52,
    frontEdge + 2.05,
    5.85,
    0.62,
    '#faf9f1',
    '#1f6d78',
  )
  // Gate 1 carries raised dark-green block letters across the road face of its
  // beam (campus film, 0:01-0:03), not a painted board.
  let font
  function raisedLetters(id, text, x, y, z, width, height, color, yaw = 0, depth = 0.22) {
    const place = byId.get(id)
    font ??= new Font(helvetikerBold)
    const geometry = new TextGeometry(text, { font, size: 1, depth: 1, curveSegments: 3, bevelEnabled: false })
    geometry.computeBoundingBox()
    const box = geometry.boundingBox
    const scale = Math.min(width / (box.max.x - box.min.x), height / (box.max.y - box.min.y))
    geometry.translate(-(box.max.x + box.min.x) / 2, -(box.max.y + box.min.y) / 2, 0)
    geometry.scale(scale, scale, depth)
    const material = new THREE.MeshLambertMaterial({ color })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = text
    mesh.userData.placeId = id
    mesh.castShadow = true
    mesh.position.copy(localPosition(place, x, y, z))
    mesh.rotation.y = place.rotation + yaw
    world.add(mesh)
    boards.push(mesh)
    materials.push(material)
  }
  {
    const { opening, pillar, beamBottom, beamHeight, beamDepth, house } = gateOneLayout
    const beamA = opening / 2 + pillar, beamB = -(opening / 2 + house[0]) + 0.6
    raisedLetters('gate', 'INTEGRAL UNIVERSITY', (beamA + beamB) / 2, beamBottom + beamHeight / 2,
      -beamDepth / 2, (beamA - beamB) * 0.9, beamHeight * 0.76, '#17643a', Math.PI)
  }
  {
    // Gate 2 (photographs from a campus member): red raised letters on the grey
    // gantry and on the island's hospital panel.
    const { beamBottom, beamHeight, beamDepth } = gateTwoLayout
    const { length, islandCenter } = gateTwoStations()
    raisedLetters('gate-2', 'INTEGRAL INSTITUTE OF MEDICAL SCIENCES & RESEARCH', 0, beamBottom + beamHeight / 2,
      -beamDepth / 2, length * 0.94, beamHeight * 0.66, '#c7262d', Math.PI, 0.12)
    raisedLetters('gate-2', 'INTEGRAL', islandCenter, 2.86, -0.47, 3.6, 0.5, '#d12a2f', Math.PI, 0.06)
    raisedLetters('gate-2', 'HOSPITAL', islandCenter, 2.2, -0.47, 3.6, 0.5, '#d12a2f', Math.PI, 0.06)
  }
  {
    // Gate 3 (2026 campus reels): raised green letters across the pale beam,
    // clear of the round emblem at the left end.
    const { opening, pillar, beamBottom, beamHeight, beamDepth, beamZ } = gateThreeLayout
    raisedLetters('gate-3', 'INTEGRAL UNIVERSITY', -0.45, beamBottom + beamHeight / 2,
      beamZ - beamDepth / 2, opening + pillar * 2 - 2.2, beamHeight * 0.7, '#1f8a4c', Math.PI, 0.16)
  }
  {
    // Truss hall on University Ground (2026 reels): blue letters on white bands.
    const { x, z, length, span, eave } = trussHall
    const blue = '#2f3f93'
    raisedLetters('ground', 'INTEGRAL UNIVERSITY', x, eave - 0.5, z - span / 2 - 0.38, 23, 0.7, blue, Math.PI, 0.06)
    raisedLetters('ground', 'INTEGRAL UNIVERSITY', x + length / 2 + 0.31, eave + 0.35, z, 13.5, 0.72, blue, Math.PI / 2, 0.06)
    raisedLetters('ground', 'INTEGRAL UNIVERSITY', x - length / 2 - 0.31, eave + 0.35, z, 13.5, 0.72, blue, -Math.PI / 2, 0.06)
  }
  {
    // Block D (2026 reels): INTEGRAL UNIVERSITY / ACADEMIC BLOCK D in white on
    // navy over the portico door. Court-frame z maps to place-local -x.
    const z = blockDFront - blockDPortico.margin + 0.2
    board('block-d', 'INTEGRAL UNIVERSITY', -z, 3.99, 0, 4.0, 0.33, '#ffffff', '#1f3463', blockDYaw)
    board('block-d', 'ACADEMIC BLOCK D', -z, 3.62, 0, 4.0, 0.3, '#ffffff', '#1f3463', blockDYaw)
    // A purple board low on the stair tower beside the portico reads DIRECTORATE OF
    // ADMISSIONS AND ACADEMICS (Cnr7aRDMx-D). The tower side is interpreted.
    const towerFace = blockDTower.z + blockDTower.d / 2 + 0.42
    ;['DIRECTORATE OF', 'ADMISSIONS', 'AND ACADEMICS'].forEach((line, i) =>
      board('block-d', line, -towerFace, 3.75 - i * 0.45, -blockDTower.x, 4.8, 0.45, '#ffffff', '#4b2f7d', blockDYaw))
  }
  {
    // Administration Block (2026 reels): maroon lettering on the cream bands of
    // the curved entrance canopy facing the lawn.
    const { size: [w], centre, canopy, floorHeight } = adminLayout
    const face = w / 2 + centre.proud, cy = 0.3 + 2 * floorHeight
    board('admin-block', 'INTEGRAL UNIVERSITY', face + canopy.depth + 0.1, cy + 0.2, 0, 7.2, 0.44, '#8e2f36', '#f2ead6', Math.PI / 2)
    board('admin-block', 'ADMINISTRATIVE BLOCK', face + canopy.depth + 0.06, cy - 0.32, 0, 7.6, 0.5, '#8e2f36', '#f2ead6', Math.PI / 2)
  }
  {
    // Finger signs on the lamp post north of the canteen.
    const [fx, fz] = canteenLayout.fingerPost
    for (const s of [-1, 1]) {
      board('cafeteria', 'CANTEEN ▸', fx + s * 0.04, 4.05, fz + 0.75, 1.4, 0.3, '#ffffff', '#26386e', s * Math.PI / 2)
      board('cafeteria', 'WORKSHOP', fx - 0.75, 3.6, fz + s * 0.04, 1.4, 0.3, '#ffffff', '#26386e', s > 0 ? 0 : Math.PI)
    }
  }
  {
    // Sports Academy games board on the ground: white on navy, one game per line.
    const x = sportsBoard.x - 0.04
    board('ground', 'INTEGRAL UNIVERSITY SPORTS ACADEMY', x, 2.86, sportsBoard.z, 2.0, 0.14, '#ffffff', '#1f2f63', -Math.PI / 2)
    ;['CRICKET', 'FOOTBALL', 'ATHLETICS', 'VOLLEYBALL', 'BASKETBALL', 'LAWN TENNIS'].forEach((game, i) =>
      board('ground', game, x, 2.62 - i * 0.27, sportsBoard.z, 2.0, 0.23, '#ffffff', '#24398a', -Math.PI / 2))
  }
  {
    // Kiosks, gantry and directory sign from the 2026 reels (see campus-amenities.js).
    // These boards are placed in world metres.
    byId.set('__world', { x: 0, z: 0, rotation: 0 })
    const at = (x, z, yaw, u, v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v]
    const worldBoard = (id, text, [x, z], y, width, height, ink, background, yaw) =>
      board(id, text, x, y, z, width, height, ink, background, yaw, '__world')
    {
      const { x, z, yaw, length, plinth } = foodLeCafe
      worldBoard('cafeteria', 'Food Le Cafe', at(x, z, yaw, length / 2 + 0.07, 0), plinth + 2.72, 3.4, 0.6, '#c8202f', '#f7f4ec', yaw + Math.PI / 2)
      worldBoard('cafeteria', 'INTEGRAL UNIVERSITY, LUCKNOW', at(x, z, yaw, cafeNoticeBoard.u, cafeNoticeBoard.v), 1.7, 1.5, 0.16, '#1d1d1d', '#f4f3ee', yaw + Math.PI / 2)
    }
    // Red STOP lettering on both faces of each barricade disc (Cgdh98rKLhQ).
    for (const stop of trafficControls.stops) {
      const yaw = stopFrameYaw(stop)
      for (const face of [-1, 1])
        worldBoard('garden', 'STOP', at(stop.x, stop.z, yaw, 0, face * 0.03), stop.top + 0.68, 0.42, 0.16, '#c7262c', null, face > 0 ? yaw : yaw + Math.PI)
    }
    {
      // Yuba Coffee fascia boards (video WA0020): Coffee Day and the university
      // panel over the front, YUBA COFFEE along the side facing the Library walk.
      const { x, z, yaw, width: w, depth: d, canopy: ch } = yubaCafe
      const front = d / 2 + 1.08, side = w / 2 + 0.98
      worldBoard('block-b', 'coffee day', at(x, z, yaw, -1.2, front), ch + 0.44, 1.2, 0.42, '#ffffff', '#c8202f', yaw)
      worldBoard('block-b', 'INTEGRAL UNIVERSITY', at(x, z, yaw, 0.6, front), ch + 0.44, 1.7, 0.3, '#2b2f6b', '#f4f1ea', yaw)
      worldBoard('block-b', 'YNCC', at(x, z, yaw, 2.2, front), ch + 0.44, 0.62, 0.42, '#ffffff', '#3a2a22', yaw)
      worldBoard('block-b', 'YUBA COFFEE', at(x, z, yaw, side, 0.5), ch + 0.44, 2.8, 0.42, '#6b3313', null, yaw + Math.PI / 2)
    }
    const { u, v, span, height } = sportsGantry
    board('ground', 'UNIVERSITY SPORTS ACADEMY', u - 0.27, height + 0.45, v, span * 0.92, 0.5, '#1f2f63', '#f6f6f1', -Math.PI / 2)
    board('ground', 'INTEGRAL UNIVERSITY', u + 0.27, height + 0.45, v, span * 0.7, 0.5, '#1f2f63', '#f6f6f1', Math.PI / 2)
    {
      // Swad Nation and Fooster boards over their units of the Ground Food Court (video WA0021).
      const fc = foodCourt, { u0, unit, front, roof } = fc.shops
      const su = u0 + (fc.swad + 0.5) * unit
      worldBoard('ground', 'SWAD NATION', at(fc.x, fc.z, fc.yaw, su, front - 0.09), roof + 1.38, 2.6, 0.5, '#fff1b8', null, fc.yaw)
      worldBoard('ground', 'Shop No. 2, Ground Food Court, Integral University', at(fc.x, fc.z, fc.yaw, su, front - 0.09), roof + 0.32, 2.8, 0.13, '#ffe08a', null, fc.yaw)
      const fu = u0 + (fc.fooster + 0.5) * unit
      worldBoard('ground', 'FOOSTER', at(fc.x, fc.z, fc.yaw, fu, front - 0.09), roof + 0.86, 2.5, 0.52, '#f0a12a', null, fc.yaw)
      worldBoard('ground', 'CAFE', at(fc.x, fc.z, fc.yaw, fu, front - 0.09), roof + 0.47, 1.2, 0.18, '#ffffff', null, fc.yaw)
    }
    const { x, z, yaw, rows } = directorySign
    worldBoard('gate', 'INTEGRAL UNIVERSITY', at(x, z, yaw, 0, 0.03), 3.66, 1.2, 0.2, '#ffffff', '#2b2b78', yaw)
    rows.forEach((row, i) =>
      worldBoard('gate', row, at(x, z, yaw, 0, 0.03), 3.33 - i * 0.31, 1.2, 0.24, '#ffffff', '#3a3a8c', yaw))
  }
  {
    // OPD signs from the 2024 campus tour: a green bilingual board over the
    // entrance and yellow department boards inside.
    const { front, entrance, atrium, wing } = outpatientLayout
    board('opd', 'बाह्य रोगी विभाग  O.P.D.', entrance[0], 4.35, front - 0.09, 6.4, 0.7, '#ffffff', '#1f6b3a', Math.PI)
    const back = wing.z + wing.d / 2 - 0.45 - 0.08
    board('opd', 'GENERAL SURGERY  OPD', -20, 2.95, back, 3.2, 0.42, '#1b1b1b', '#f2d22e', Math.PI)
    board('opd', 'AYUSHMAN BHARAT DESK', 16, 2.95, back, 3.2, 0.42, '#1b1b1b', '#f2d22e', Math.PI)
    board('opd', 'SUPER SPECIALITY OPD', atrium.x, 3.1, atrium.z + atrium.ring - 0.12, 4.2, 0.55, '#1b1b1b', '#f2d22e', Math.PI)
  }
  {
    // University Gymnasium boards from the university's exterior photograph.
    const gym = byId.get('gym')
    if (gym) {
      const { entryX } = gymLayout
      board('gym', 'INTEGRAL UNIVERSITY SPORTS ACADEMY (I.U.S.A.)', entryX, 3.80, gym.d / 2 + .16, 3.35, .22, '#ffffff', '#25334e')
      board('gym', 'UNIVERSITY GYMNASIUM', entryX, 3.37, gym.d / 2 + .16, 3.32, .35, '#67383d', '#f2eee5')
    }
  }
  {
    // Central Canteen board (2026 campus reels): white letters on navy over the door.
    const cafe = byId.get('cafeteria')
    if (cafe) {
      const bx = cafe.w / 2 + 0.13
      board('cafeteria', 'INTEGRAL UNIVERSITY', bx, 3.52, canteenLayout.sideDoor.z, 2.3, 0.42, '#ffffff', '#1e2e5c', Math.PI / 2)
      board('cafeteria', 'CENTRAL CANTEEN', bx, 3.12, canteenLayout.sideDoor.z, 2.3, 0.25, '#ffffff', '#1e2e5c', Math.PI / 2)
      // North gable (on-site photograph, December 2026): white lettering on the teal
      // fascia, a TLC badge, and Coca-Cola on the red step risers. The last word of
      // the tagline is cut off in the photograph by a tree and is interpreted.
      const nz = -cafe.d / 2
      board('cafeteria', 'THE LUCKNOW CANTEEN', 0.7, 3.86, nz - 0.3, 11.6, 0.5, '#ffffff', null, Math.PI)
      board('cafeteria', 'BAKERY • SNACKS • ICE CREAMS • SHAKES', 0.7, 3.46, nz - 0.3, 9.4, 0.25, '#ffffff', null, Math.PI)
      board('cafeteria', 'TLC', -cafe.w / 2 + 1.25, 3.72, nz - 0.39, 0.62, 0.3, '#1d1d1d', null, Math.PI)
      const riser = 'Coca-Cola    Coca-Cola    Coca-Cola    Coca-Cola'
      board('cafeteria', riser, 0, 0.115, nz - 1.53, 4.2, 0.16, '#ffffff', null, Math.PI)
      board('cafeteria', riser, 0, 0.058, nz - 2.05, 4.2, 0.08, '#ffffff', null, Math.PI)
    }
  }
  {
    // Block A: SCHOLARSHIP CELL board over the court-side door (photograph 04).
    const blockA = byId.get('block-a')
    if (blockA) {
      const { floor, plinth, door } = blockAFacade
      board('block-a', 'SCHOLARSHIP CELL', blockA.w / 2 + 0.7, plinth + floor - 0.55, door.lz, 5.4, 0.78, '#ffffff', '#2d2a6b', Math.PI / 2)
    }
    // Administration Block annex fascia facing the court.
    const { annex, floorHeight } = adminLayout
    const fz = annex.z0 - annex.bay.r - 0.22, fy = 0.3 + floorHeight - 0.45
    board('admin-block', 'INTEGRAL UNIVERSITY', annex.bay.x, fy + 0.25, fz, 5.4, 0.42, '#2b2b2b', null, Math.PI)
    board('admin-block', 'ADMINISTRATIVE BLOCK', annex.bay.x, fy - 0.27, fz, 5.6, 0.32, '#2b2b2b', null, Math.PI)
  }
  board(
    'auditorium',
    'CENTRAL AUDITORIUM',
    libraryLayout.auditorium.x,
    5.25,
    libraryLayout.auditorium.z + 0.86,
    4.45,
    0.78,
    '#fff8e5',
    '#8e3f38',
    0,
    'library',
  )
  // The 2024 campus tour (21:09) shows both boards on the west stair tower.
  board('library', 'INTEGRAL UNIVERSITY EXAMINATION CELL', examinationCell.x, 3.78, examinationCell.z + .12,
    3.85, .39, '#f6f6f0', '#1d3a5f')
  board('library', 'SIXTH FLOOR', examinationCell.x, 3.48, examinationCell.z + .12,
    1.52, .22, '#f6f6f0', '#1d3a5f')
  const { sign, emergency } = hospitalLayout
  board(
    'hospital',
    'INTEGRAL INSTITUTE OF MEDICAL SCIENCES & RESEARCH',
    sign.x,
    sign.y,
    sign.z + 0.06,
    sign.w,
    1.25,
    '#c7262d',
  )
  board(
    'hospital',
    '+ INTEGRAL HOSPITAL +',
    sign.x,
    sign.y - 1.02,
    sign.z + 0.06,
    23,
    0.93,
    '#c7262d',
  )
  board('hospital', 'EMERGENCY', emergency.x, emergency.y, emergency.z, 7.7, 0.49, '#943f46', '#eee7dc')
  board('hospital', 'BLOOD BANK', emergency.bloodBankX, emergency.y, emergency.z, 7.45, 0.49, '#943f46', '#eee7dc')
  return {
    boards,
    dispose() {
      for (const mesh of boards) {
        world.remove(mesh)
        mesh.geometry.dispose()
      }
      for (const material of materials) material.dispose()
      for (const texture of textures) texture.dispose()
    },
  }
}
