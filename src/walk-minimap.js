import { campusPaths, siteOutline } from './campus-site.js'
import { places } from './places.js'
import {
  CORRIDORS,
  COUNSELLING_HALL,
  COUNSELLING_PASSAGE,
  COURTYARD_BOUNDS,
  COURTYARD_STAIR,
  ELEVATED_GALLERY,
  INTERIOR_DIMS,
  RECEPTION_AREA,
  SECONDARY_ROOMS,
  TIERED_CLASSROOM,
} from './block-b-interior-layout.js'

const landmarks = new Set(['gate', 'gate-2', 'gate-3', 'block-a', 'block-b', 'block-d', 'block-e',
  'library', 'cafeteria', 'garden', 'ground', 'admin-block', 'hospital', 'opd'])

function corners(place) {
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const x = i * place.w / 2, z = j * place.d / 2
    return [place.x + x * c + z * s, place.z - x * s + z * c]
  })
}

const footprints = places.filter(place => place.kind !== 'spot').map(place => ({
  place, polygon: corners(place),
}))

export function drawBlockBInteriorMinimap(canvas, pose, expanded, route) {
  const ctx = canvas.getContext('2d')
  if (!ctx || !pose) return
  const size = canvas.width, center = size / 2
  const scale = size / (expanded ? 74 : 48)
  const level1 = pose.y >= INTERIOR_DIMS.floorHeight - 0.8
  const xy = ([x, z]) => [center + (x - pose.x) * scale, center + (z - pose.z) * scale]
  const rect = (x0, x1, z0, z1, fill, stroke) => {
    const [ax, az] = xy([x0, z0])
    const [bx, bz] = xy([x1, z1])
    if (fill) {
      ctx.fillStyle = fill
      ctx.fillRect(ax, az, bx - ax, bz - az)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = 2
      ctx.strokeRect(ax, az, bx - ax, bz - az)
    }
  }

  ctx.fillStyle = '#182b24'
  ctx.fillRect(0, 0, size, size)

  // Courtyard & court
  rect(COURTYARD_BOUNDS.x0, COURTYARD_BOUNDS.x1, COURTYARD_BOUNDS.z0, COURTYARD_BOUNDS.z1, level1 ? '#1e352c' : '#9aa396', '#678073')
  if (!level1) {
    const c = COURTYARD_BOUNDS.court
    rect(c.x0, c.x1, c.z0, c.z1, '#265b9c', '#dde7f2')
  }

  // Circulation corridors / galleries
  for (const cor of Object.values(CORRIDORS)) {
    rect(cor.x0, cor.x1, cor.z0, cor.z1, '#c5cfc5', '#5a7064')
  }

  // Courtyard Staircase
  rect(COURTYARD_STAIR.x0, COURTYARD_STAIR.x1, COURTYARD_STAIR.topLanding.z0, COURTYARD_STAIR.bottomZ, '#3e6fa8', '#d7e3ef')

  if (level1) {
    rect(ELEVATED_GALLERY.x0, ELEVATED_GALLERY.x1, ELEVATED_GALLERY.z0, ELEVATED_GALLERY.z1, '#aeb7be', '#c9433d')
    rect(TIERED_CLASSROOM.x0, TIERED_CLASSROOM.x1, TIERED_CLASSROOM.z0, TIERED_CLASSROOM.z1, '#8ea4b8', '#dbe6f0')
    for (const r of [SECONDARY_ROOMS.B139, SECONDARY_ROOMS.B115]) {
      rect(r.x0, r.x1, r.z0, r.z1, '#8fa69d', '#dbe6f0')
    }
  } else {
    rect(RECEPTION_AREA.x0, RECEPTION_AREA.x1, RECEPTION_AREA.z0, RECEPTION_AREA.z1, '#d9d6c7', '#5a7064')
    rect(COUNSELLING_PASSAGE.x0, COUNSELLING_PASSAGE.x1, COUNSELLING_PASSAGE.z0, COUNSELLING_PASSAGE.z1, '#c5cfc5', '#5a7064')
    rect(COUNSELLING_HALL.x0, COUNSELLING_HALL.x1, COUNSELLING_HALL.z0, COUNSELLING_HALL.z1, '#9fb6ad', '#dbe6f0')
    // The curved desk, drawn as its arc.
    const desk = RECEPTION_AREA.desk
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) {
      const a = desk.a0 + ((desk.a1 - desk.a0) * i) / 12
      const [px, pz] = xy([desk.cx + Math.sin(a) * (desk.r - desk.depth / 2), desk.cz + Math.cos(a) * (desk.r - desk.depth / 2)])
      i ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz)
    }
    ctx.strokeStyle = '#b8844c'
    ctx.lineWidth = 4
    ctx.stroke()
    const sofaFill = { navy: '#1c3768', orange: '#c26f3d' }
    for (const s of RECEPTION_AREA.sofas) {
      rect(s.x - s.w / 2, s.x + s.w / 2, s.z - s.d / 2, s.z + s.d / 2, sofaFill[s.color] ?? '#8a8a80', null)
    }
    for (const r of [SECONDARY_ROOMS.B017, SECONDARY_ROOMS.B008, SECONDARY_ROOMS.B009]) {
      rect(r.x0, r.x1, r.z0, r.z1, '#8fa69d', '#dbe6f0')
    }
  }

  if (route?.length > 1) {
    ctx.beginPath()
    for (const [index, point] of route.entries()) {
      const [x, z] = xy(point)
      if (index) ctx.lineTo(x, z)
      else ctx.moveTo(x, z)
    }
    ctx.lineWidth = 12
    ctx.strokeStyle = '#153e36'
    ctx.stroke()
    ctx.lineWidth = 6
    ctx.strokeStyle = '#87fadd'
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(center, center)
  ctx.rotate(pose.heading)
  ctx.beginPath()
  ctx.moveTo(0, -17)
  ctx.lineTo(13, 12)
  ctx.lineTo(0, 6)
  ctx.lineTo(-13, 12)
  ctx.closePath()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#143a30'
  ctx.fillStyle = '#abefd0'
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  ctx.font = 'bold 21px sans-serif'
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(level1 ? 'L1 · B' : 'GF · B', 12, 10)
}

/** The part of `route` after `station` metres along it (the part still to walk). */
export function routeAhead(route, station) {
  if (!route?.length || station <= 0) return route
  let walked = 0
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], length = Math.hypot(bx - ax, bz - az)
    if (walked + length >= station) {
      const t = length ? (station - walked) / length : 0
      return [[ax + (bx - ax) * t, az + (bz - az) * t], ...route.slice(i)]
    }
    walked += length
  }
  return [route.at(-1)]
}

export function drawWalkMinimap(canvas, pose, route, expanded, progress = 0) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width, center = size / 2
  const scale = size / (expanded ? 235 : 120)
  function xy([x, z]) {
    return [center + (x - pose.x) * scale, center + (z - pose.z) * scale]
  }
  function trace(points, close = false) {
    ctx.beginPath()
    for (const [index, point] of points.entries()) {
      if (index) ctx.lineTo(...xy(point))
      else ctx.moveTo(...xy(point))
    }
    if (close) ctx.closePath()
  }
  ctx.fillStyle = '#223a30'
  ctx.fillRect(0, 0, size, size)
  trace(siteOutline, true)
  ctx.fillStyle = '#345344'
  ctx.fill()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const { place, polygon } of footprints) {
    trace(polygon, true)
    ctx.fillStyle = ['ground', 'garden'].includes(place.kind) ? '#567557' : '#85998a'
    ctx.fill()
  }
  for (const path of campusPaths) {
    ctx.strokeStyle = path.kind === 'walk' ? '#a9b5a4' : '#c3ccbe'
    // Stretches with their own width (a broad avenue, a wall-to-wall walk) draw at it.
    for (let i = 1; i < path.points.length; i++) {
      trace([path.points[i - 1], path.points[i]])
      ctx.lineWidth = Math.max(2, (path.segmentWidths?.[i - 1] ?? path.width) * scale * .42)
      ctx.stroke()
    }
  }
  if (route?.length) {
    // The walked part fades; the part still ahead is bright.
    trace(route)
    ctx.strokeStyle = 'rgba(246, 212, 116, .3)'
    ctx.lineWidth = expanded ? 5 : 8
    ctx.stroke()
    const ahead = routeAhead(route, progress)
    trace(ahead.length > 1 ? ahead : route.slice(-1))
    ctx.strokeStyle = '#f6d474'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(...xy(route.at(-1)), 8, 0, Math.PI * 2)
    ctx.fillStyle = '#f6d474'
    ctx.fill()
  }
  ctx.font = `600 ${expanded ? 23 : 32}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const labels = []
  const labelHeight = expanded ? 27 : 37
  for (const place of places.filter(p => landmarks.has(p.id) || p.kind === 'academic' || p.kind === 'hostel')
    .sort((a, b) => Math.hypot(a.x - pose.x, a.z - pose.z) - Math.hypot(b.x - pose.x, b.z - pose.z))) {
    const [x, z] = xy([place.x, place.z])
    const halfWidth = ctx.measureText(place.shortName).width / 2 + 6
    if (x < halfWidth || x > size - halfWidth || z < labelHeight || z > size - labelHeight / 2 ||
      Math.hypot(x - center, z - center) < 39 ||
      (x + halfWidth > size * .64 && z < size * .36) ||
      labels.some(l => Math.abs(l.z - z) < labelHeight && Math.abs(l.x - x) < l.halfWidth + halfWidth)) continue
    ctx.fillStyle = '#193027'
    ctx.fillRect(x - halfWidth, z - labelHeight / 2, halfWidth * 2, labelHeight)
    ctx.fillStyle = '#fff'
    ctx.fillText(place.shortName, x, z)
    labels.push({ x, z, halfWidth })
    if (labels.length >= (expanded ? 5 : 2)) break
  }
  ctx.save()
  ctx.translate(center, center)
  ctx.rotate(pose.heading)
  ctx.beginPath()
  ctx.moveTo(0, -17)
  ctx.lineTo(13, 12)
  ctx.lineTo(0, 6)
  ctx.lineTo(-13, 12)
  ctx.closePath()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#143a30'
  ctx.fillStyle = '#abefd0'
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  ctx.font = 'bold 21px sans-serif'
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('N ↑', 12, 10)
}
