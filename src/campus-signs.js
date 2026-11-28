import * as THREE from 'three'
import { balconyFloor, frontEdge, frontWing } from './block-b-layout.js'
import { blockDFront, blockDYaw } from './block-d-layout.js'

// Building-local metres, with +Z facing the lawn-side elevation of Block B.
export const facadeViews = {
  'block-b': {
    x: frontWing.x, z: frontEdge - 3, y: 5.5, yaw: -0.52, pitch: 0.40, width: 66,
    courtyard: {x: 5.2, z: 25.7, y: 5.4, yaw: -0.38, pitch: 0.75, width: 48},
  },
  'block-d': {
    x: -blockDFront + 4.5, z: 0, y: 8.1, yaw: blockDYaw + 0.39, pitch: 0.33, width: 58,
    roof: { x: -4.7, z: 0, y: 9.2, yaw: blockDYaw + 0.35, pitch: 1.24, width: 73, height: 79 },
    keyRotation: blockDYaw - 0.93,
  },
  'block-e': { x: 24, z: 0, y: 9, yaw: 1.35, width: 66 },
  'block-f': { x: 0, z: 12, y: 8.3, yaw: 0.38, width: 87 },
  'block-n': { x: 0, z: 7, y: 12.2, yaw: 0.26, width: 72 },
  library: { x: 0, z: 12, y: 13, yaw: 0.43, width: 72 },
  auditorium: {
    building: 'library',
    x: -3.5,
    z: 22,
    y: 4.9,
    yaw: 0.12,
    width: 26,
  },
  medical: { x: 0, z: 5, y: 14, yaw: 0.21, width: 95 },
  hospital: { x: 0, z: 4, y: 14, yaw: 0.13, width: 144 },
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
    '#234668',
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
    '#264565',
  )
  board(
    'gate',
    'INTEGRAL UNIVERSITY',
    0,
    5.72,
    -0.828,
    15.5,
    1.03,
    '#176742',
    null,
    Math.PI,
  )
  const library = byId.get('library')
  board(
    'auditorium',
    'CENTRAL AUDITORIUM',
    -3.5,
    4.25,
    library.d / 2 - 1.99,
    5.49,
    0.67,
    '#fff8e5',
    '#9b4b43',
    0,
    'library',
  )
  const hospital = byId.get('hospital')
  const signZ = hospital.d * 0.24 - 0.926
  board(
    'hospital',
    'INTEGRAL INSTITUTE OF MEDICAL SCIENCES & RESEARCH',
    0,
    hospital.h + 2.55,
    signZ,
    58,
    1.55,
    '#214788',
  )
  board(
    'hospital',
    '+ INTEGRAL HOSPITAL +',
    0,
    hospital.h + 1.27,
    signZ,
    32,
    1.31,
    '#214788',
  )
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
