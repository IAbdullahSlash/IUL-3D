// Display extent follows the modeled site and its entrances. It is a cartographic
// cutline, not a surveyed land-ownership boundary.
import site from '../data/site-geometry.json' with { type: 'json' }
import { paths, places, projectGeo, router } from './places.js'

export const siteGroundY = -0.19

export const campusPaths = paths.map((path) => {
  if (path.kind !== 'external') return path
  // Keep the stretch of Kursi Road serving gates 1 and 2, including room for
  // turning traffic beyond each entrance. These are vertices of the mapped road.
  const points = path.points.filter(([x, z]) => x >= -270 && z >= -156)
  return { ...path, points }
})

function localToWorld(place, x, z) {
  const c = Math.cos(place.rotation || 0),
    s = Math.sin(place.rotation || 0)
  return [place.x + x * c + z * s, place.z - x * s + z * c]
}
const signedArea = (a, b, p) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function chain(points) {
    const result = []
    for (const point of points) {
      while (
        result.length >= 2 &&
        signedArea(result.at(-2), result.at(-1), point) <= 0
      )
        result.pop()
      result.push(point)
    }
    return result.slice(0, -1)
  }
  return [...chain(sorted), ...chain(sorted.reverse())]
}

const mapped = site.buildings.map((b) => ({
  ...b,
  ring: b.ring.map((p) => projectGeo(...p)),
}))
const namedIds = new Set(places.map((p) => p.footprintId).filter(Boolean))
export const namedFootprintsById = new Map(mapped
  .filter((b) => namedIds.has(b.id))
  .map((b) => [b.id, b.ring]))
export const namedFootprints = [...namedFootprintsById.values()]

const outlinePoints = [
  ...namedFootprints.flat(),
  ...places.flatMap((p) =>
    [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => localToWorld(p, (i * p.w) / 2, (j * p.d) / 2)),
    ),
  ),
  ...campusPaths.flatMap((p) => p.points),
]
const margin = 8.5
const campusHull = hull(outlinePoints)
export const siteOutline = hull(
  campusHull.flatMap(([x, z]) =>
    Array.from({ length: 8 }, (_, i) => [
      x + margin * Math.cos((i * Math.PI) / 4),
      z + margin * Math.sin((i * Math.PI) / 4),
    ]),
  ),
)

export function inCampus(x, z) {
  return siteOutline.every(
    (p, i) =>
      signedArea(p, siteOutline[(i + 1) % siteOutline.length], [x, z]) >= -1e-6,
  )
}
// Walking off the paths stays inside the campus. `avoid` lists areas where
// off-path walking is not allowed even inside it (none are known yet).
export const offPathPolicy = { inside: ([x, z]) => inCampus(x, z), avoid: [] }
router.setPolicy(offPathPolicy)

export const campusFootprints = mapped.filter(
  (b) => !namedIds.has(b.id) && b.ring.every((p) => inCampus(...p)),
)

// Clip extra mapped centerlines at the same cutline as the terrain. The core
// campusPaths carry the route graph and are kept intact.
function clipSegment(a, b) {
  let first = 0,
    last = 1
  for (let i = 0; i < siteOutline.length; i++) {
    const p = siteOutline[i],
      q = siteOutline[(i + 1) % siteOutline.length]
    const da = signedArea(p, q, a),
      db = signedArea(p, q, b)
    if (da < 0 && db < 0) return null
    if (da < 0 !== db < 0) {
      const t = da / (da - db)
      if (da < 0) first = Math.max(first, t)
      else last = Math.min(last, t)
    }
  }
  if (last <= first) return null
  return [first, last].map((t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ])
}
export const campusStreets = site.roads.flatMap((road) => {
  const points = road.line.map((point) => projectGeo(...point))
  return points.slice(1).flatMap((b, i) => {
    const segment = clipSegment(points[i], b)
    return segment
      ? [
          {
            points: segment,
            name: road.name,
            kind: road.type,
            width: road.width || 3,
          },
        ]
      : []
  })
})
