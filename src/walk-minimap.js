import { campusPaths, siteOutline } from './campus-site.js'
import { places } from './places.js'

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

export function drawWalkMinimap(canvas, pose, route, expanded) {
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
    trace(path.points)
    ctx.strokeStyle = path.kind === 'walk' ? '#a9b5a4' : '#c3ccbe'
    ctx.lineWidth = Math.max(2, path.width * scale * .42)
    ctx.stroke()
  }
  if (route?.length) {
    trace(route)
    ctx.strokeStyle = '#f6d474'
    ctx.lineWidth = expanded ? 5 : 8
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
