// Service buildings on the north strip of the academic core, in building-local
// metres. OpenStreetMap way 1095686055 tags this footprint as a laundry
// (shop=laundry); Esri World Imagery shows a multi-ridge corrugated roof whose
// ridges run along the building's long axis. Wall details are interpreted.

export const laundryLayout = {
  center: [52, -72.8], yaw: -0.451, size: [22.7, 38.5, 7.6],
  eaves: 4.6, ridges: 5,
}

const blockwork = '#dcd8cc'
const sheet = ['#a7b9c5', '#b7c6cf']
const steel = '#6f7a7c'

export function buildLaundry(b, layout = laundryLayout) {
  const [w, d, h] = layout.size
  const { eaves, ridges } = layout
  b.box(0, 0.15, 0, w + 1.2, 0.3, d + 1.2, '#bdb9ad')
  b.box(0, eaves / 2 + 0.3, 0, w, eaves, d, blockwork)
  // Plinth band, high louvred clerestory and sill line on the long walls.
  b.box(0, 0.75, 0, w + 0.06, 0.9, d + 0.06, '#c4bfb2')
  for (const side of [-1, 1]) {
    const bays = Math.round(d / 3.2)
    for (let i = 0; i < bays; i++) {
      const z = -d / 2 + (i + 0.5) * d / bays
      b.box(side * (w / 2 + 0.04), eaves - 0.55, z, 0.1, 0.9, d / bays * 0.7, '#5f7279')
      for (let s = 0; s < 4; s++) b.box(side * (w / 2 + 0.1), eaves - 0.9 + s * 0.24, z, 0.06, 0.05, d / bays * 0.7, '#c9ccc5')
      if (i % 3 === 1) b.box(side * (w / 2 + 0.04), 1.65, z, 0.1, 2.7, d / bays * 0.82, '#8a9497')
    }
  }
  // Roller shutters and a canopy on the drive-facing end.
  const front = d / 2 + 0.06
  for (const x of [-w * 0.27, w * 0.27]) {
    b.box(x, 1.9, front, 4.2, 3.2, 0.1, '#9aa3a3')
    for (let s = 0; s < 12; s++) b.box(x, 0.45 + s * 0.26, front + 0.06, 4.2, 0.04, 0.04, '#7f898a')
  }
  b.box(0, 3.75, front + 1.2, w * 0.9, 0.16, 2.4, sheet[0], 0, -0.08)
  for (const x of [-w * 0.42, w * 0.42]) b.box(x, 1.85, front + 2.2, 0.16, 3.7, 0.16, steel)
  // Corrugated sheet roof: parallel gable ridges with valley gutters.
  const span = w / ridges, rise = (h - eaves) * 0.8, pitch = Math.atan2(rise, span / 2)
  const slope = Math.hypot(rise, span / 2)
  for (let i = 0; i < ridges; i++) {
    const cx = -w / 2 + (i + 0.5) * span
    for (const side of [-1, 1]) {
      b.box(cx + side * span / 4, eaves + 0.3 + rise / 2, 0, slope + 0.08, 0.1, d + 0.7, sheet[(i + (side > 0)) % 2], 0, 0, -side * pitch)
    }
    b.box(cx, eaves + 0.3 + rise + 0.05, 0, 0.3, 0.1, d + 0.7, '#8fa2ad')
    for (const z of [-d * 0.3, 0, d * 0.3]) {
      b.cylinder(cx, eaves + 0.3 + rise + 0.3, z, 0.5, 0.5, 0.5, '#bcc4c6')
      b.part('dome', cx, eaves + 0.3 + rise + 0.55, z, 0.62, 0.4, 0.62, '#aab3b5')
    }
    if (i > 0) b.box(cx - span / 2, eaves + 0.32, 0, 0.32, 0.18, d + 0.7, steel)
    // Gable infill at both ends.
    for (const end of [-1, 1]) b.box(cx, eaves + 0.3 + rise * 0.35, end * (d / 2), span * 0.62, rise * 0.7, 0.14, blockwork)
  }
}
