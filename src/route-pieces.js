// Splits a route polyline into drawable pieces. Without a height function, pieces
// are at most `maxPiece` metres. With one (walk mode), the surface is sampled every
// half metre and a new piece starts wherever its height changes by more than
// `heightStep`, so each piece can sit just above the highest point under it.

export function routePieces(points, heightAt = null, { maxPiece = 12, heightStep = 0.04, sample = 0.5 } = {}) {
  const pieces = []
  let station = 0
  const add = (a, b, top) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 0.02) return
    pieces.push({ a, b, length, station, top })
    station += length
  }
  const ground = p => heightAt?.(p) ?? 0.24
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 0.04) continue
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    if (!heightAt) {
      const count = Math.max(1, Math.ceil(length / maxPiece))
      for (let j = 0; j < count; j++) add(at(j / count), at((j + 1) / count), null)
      continue
    }
    const samples = Math.max(1, Math.ceil(length / sample))
    let start = a, startT = 0, low = ground(a), high = low
    for (let k = 1; k <= samples; k++) {
      const t = k / samples, h = ground(at(t))
      const tooLong = (t - startT) * length >= maxPiece
      if (Math.max(high, h) - Math.min(low, h) > heightStep || tooLong) {
        // Close the piece at the previous sample; the change starts a new one.
        const previous = (k - 1) / samples
        if (previous > startT) { add(start, at(previous), high); start = at(previous); startT = previous }
        low = Math.min(ground(start), h); high = Math.max(ground(start), h)
      } else { low = Math.min(low, h); high = Math.max(high, h) }
    }
    add(start, b, high)
  }
  return pieces
}
