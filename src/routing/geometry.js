// Plane geometry shared by the routing modules. Points are [x, z] world metres.

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Node identity: coordinates rounded to a millimetre. */
export const keyOf = p => p.map(n => Math.round(n * 1000) / 1000).join(',')

export const pointOf = key => key.split(',').map(Number)

export function projectOntoSegment(point, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], lengthSq = dx * dx + dz * dz
  const t = lengthSq ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSq)) : 0
  return { point: [a[0] + t * dx, a[1] + t * dz], t }
}

/** Drops consecutive points closer than 4 cm. */
export const tidy = points => points.filter((p, i, all) => !i || dist(p, all[i - 1]) > 0.04)

export function polylineLength(points) {
  let total = 0
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i])
  return total
}
