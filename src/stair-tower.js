import { roofEdge, roofSlab, windowBay } from './block-details.js'

const white = '#f0eee6'
const trim = '#5997b8'

export function stairTower(court, x, { z, w, d, h }, levels) {
  const t = court.at(x, z)
  const face = t.at(0, d / 2)
  t.box(0, h / 2, -d / 2 + 0.09, w, h, 0.72, '#68706f')
  for (const side of [-1, 1]) {
    t.box(side * (w / 2 - 0.26), h / 2, 0, 0.52, h, d, white)
    t.box(side * (w / 2 - 0.53), h * 0.5, -0.35, 0.04, h - 0.2, d - 1.1, '#777e7d')
    face.box(side * (w / 2 - 0.36), h / 2, 0.05, 0.72, h, 0.64, white)
    const cheek = t.at(side * w / 2, 1.13, side * Math.PI / 2)
    cheek.cylinder(0, h - 1.43, 0.03, 0.59, 0.11, 0.59, '#c1c2b9', 0, Math.PI / 2)
    cheek.cylinder(0, h - 1.43, 0.09, 0.4, 0.08, 0.4, '#747d7b', 0, Math.PI / 2)
  }
  face.box(0, 1.48, -0.22, w - 0.88, 2.95, 0.37, '#b3b4a8')
  windowBay(face, 0, 1.59, w - 1.6, 2.42, 4, '#496474')

  for (const [i, y] of levels.entries()) {
    const top = y + 2.89
    t.box(0, y - 0.16, 2.46, w - 0.82, 0.29, 1.56, '#7c817d')
    face.box(0, y + 0.29, -0.09, w, 0.78, 0.55, white)
    face.box(0, y + 0.64, 0.195, w - 0.02, 0.06, 0.043, trim)
    if (i < levels.length - 1) {
      const next = levels[i + 1]
      face.box(0, (top + next) / 2, -0.11, w - 0.62, next - top, 0.51, white)
    } else {
      const bottom = y + 0.66
      face.part('pointedOpening', 0, (bottom + h) / 2, 0.032, w - 0.40, h - bottom, 0.52, white)
    }

    // Open landings reveal a dark, returning stair flight in each level.
    const run = d * 3.85 / 6.65, rise = (levels[1] - levels[0]) / 2, count = 10
    const hasUpperLanding = i < levels.length - 1
    t.box(0, y + rise - 0.11, -2.42, w - 1.04, 0.29, 0.93, '#767874')
    for (let step = 0; step < count; step++) {
      const q = (step + 0.5) / count
      const stepZ = 1.85 - run * q
      t.box(-1.24, y + q * rise, stepZ, 2.36, 0.22, run / count + 0.04, '#626a69')
      if (hasUpperLanding)
        t.box(1.24, y + rise * (2 - q), stepZ, 2.36, 0.22, run / count + 0.04, '#626a69')
    }
    const pitch = -Math.atan2(rise, run)
    t.box(-0.09, y + rise / 2 + 0.95, -0.10, 0.063, 0.063, Math.hypot(run, rise), '#515d61', 0, -pitch)
    if (hasUpperLanding)
      t.box(0.09, y + rise * 1.5 + 0.95, -0.10, 0.063, 0.063, Math.hypot(run, rise), '#515d61', 0, pitch)
    face.box(0, y + 0.98, -0.25, w - 1.2, 0.067, 0.075, '#606d71')
    for (const railPost of [-2.31, 0, 2.31])
      face.box(railPost, y + 0.78, -0.25, 0.065, 0.46, 0.075, '#636d71')
  }

  roofSlab(t, w, d, h)
  roofEdge(face, w, h, 0.63)
  roofEdge(t.at(0, -d / 2, Math.PI), w, h, 0.63)
  for (const side of [-1, 1]) roofEdge(t.at(side * w / 2, 0, side * Math.PI / 2), d, h, 0.63)
  for (let i = -3; i <= 3; i++)
    face.box(i * 0.77, h + 0.31, 0.15, 0.13, 0.17, 0.046, '#cfcec2')
}
