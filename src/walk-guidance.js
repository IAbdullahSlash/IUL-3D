// Route progress for drawing: walk-mode navigation itself lives in
// navigation-session.js.

/** The fraction of a route segment already walked. */
export function walkedFraction(station, start, length) {
  return Math.min(1, Math.max(0, (station - start) / length))
}
