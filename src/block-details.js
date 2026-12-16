import { roofFinish } from './roof-details.js'

const white = '#f0eee6'
const trim = '#5997b8'
const sash = '#7caaba'
const slab = '#b8b6aa'

export function windowBay(b, x, y, w, h, columns = 3, glass = '#426673', outline = sash) {
  b.box(x, y, 0.025, w + 0.12, h + 0.12, 0.10, '#c7d2d0')
  b.box(x, y, 0.09, w, h, 0.055, glass)
  for (let i = 0; i <= columns; i++)
    b.box(x + (i / columns - 0.5) * w, y, 0.13, 0.061, h + 0.06, 0.085, outline)
  for (const t of [-0.5, -0.19, 0.17, 0.5])
    b.box(x, y + t * h, 0.137, w + 0.055, 0.05, 0.075, outline)
  b.box(x, y - h / 2 - 0.08, 0.13, w + 0.21, 0.09, 0.32, white)
}

export function roofSlab(b, w, d, y) {
  b.box(0, y - 0.16, 0, w, 0.32, d, slab)
  roofFinish(b, w - 0.18, d - 0.18, y + 0.019)
}

export function roofEdge(b, w, deck, height = 0.58, line = trim, surface = white) {
  b.box(0, deck + height / 2, 0, w, height, 0.29, surface)
  b.box(0, deck + height - 0.075, 0.153, w, 0.071, 0.05, line)
  b.box(0, deck + height + 0.018, 0, w + 0.025, 0.12, 0.37, '#dddacf')
}

export function edges(b, w, d) {
  return [
    [b.at(0, d / 2), w], [b.at(w / 2, 0, Math.PI / 2), d],
    [b.at(0, -d / 2, Math.PI), w], [b.at(-w / 2, 0, -Math.PI / 2), d],
  ]
}

export function entryGlazing(b, width, sill = 0.32, height = 2.76) {
  const y = sill + height / 2
  b.box(0, y, 0.11, width, height, 0.16, '#354d58')
  b.box(0, y + height * 0.26, 0.207, width + 0.10, 0.092, 0.10, '#a4b8b7')
  for (const x of [-0.5, -0.24, 0, 0.24, 0.5])
    b.box(x * width, y, 0.215, 0.075, height + 0.1, 0.09, '#a4b8b7')
  for (const x of [-0.08, 0.08])
    b.box(x * width, sill + 1.05, 0.28, 0.04, 0.35, 0.078, '#c7c9bc')
}

export function openEntryGlazing(b, width, sill, height = 2.76) {
  const y = sill + height / 2
  const frame = '#a4b8b7'
  b.box(0, sill + height, 0.11, width + 0.16, 0.11, 0.18, frame)
  for (const side of [-1, 1]) {
    const x = side * width / 2
    b.box(x, y, 0.11, 0.09, height, 0.18, frame)
    b.box(x - side * 0.07, y - 0.02, -0.63, 0.065, height - 0.1, 1.3, '#567576')
    b.box(x - side * 0.07, y + 0.58, -0.63, 0.11, 0.075, 1.32, frame)
    b.box(x - side * 0.12, sill + 1.05, -1.13, 0.08, 0.31, 0.06, '#c7c9bc')
  }
}

// Retain the wing's envelope and upper floors around ground-level passages.
// Openings are ordered from left to right in the wing's local frame.
export function wingWithPassages(b, width, depth, base, top, color, openings) {
  let edge = -width / 2
  const wall = (left, right, bottom) =>
    b.box((left + right) / 2, (bottom + top) / 2, 0, right - left, top - bottom, depth, color)
  for (const gap of openings) {
    const left = gap.x - gap.width / 2, right = gap.x + gap.width / 2
    wall(edge, left, base)
    wall(left, right, gap.head)
    edge = right
  }
  wall(edge, width / 2, base)
}

export function wingWithVestibule(b, width, depth, base, top, color, opening) {
  b.box(0, (base + top) / 2, -opening.depth / 2, width, top - base, depth - opening.depth, color)
  wingWithPassages(b.at(0, (depth - opening.depth) / 2), width, opening.depth, base, top, color, [opening])
}

export function passageFloor(b, width, minZ, maxZ, top, color = '#d9d3c3') {
  const depth = maxZ - minZ, center = (maxZ + minZ) / 2
  b.box(0, top / 2, center, width, top, depth, color)
  for (const side of [-1, 1]) b.box(side * (width / 2 - .14), top - .005, center, .24, .01, depth, '#9b9f96')
}

export function entranceSteps(b, width, rise, count = 3) {
  const tread = 0.43
  for (let i = 0; i < count; i++) {
    const top = rise * (count - i) / count
    b.part('stair', 0, top / 2, (i + 0.5) * tread, width, top, tread + 0.028, '#b6b2a8')
    b.box(0, top - 0.03, (i + 1) * tread, width, 0.055, 0.067, '#8b8f89')
  }
}

export function waterTank(b, base, diameter = 1.55) {
  b.box(0, base + 0.11, 0, diameter * 1.23, 0.22, diameter * 1.23, '#afada1')
  b.cylinder(0, base + 0.83, 0, diameter, 1.24, diameter, '#324049')
  for (let i = 0; i < 4; i++)
    b.cylinder(0, base + 0.38 + i * 0.29, 0, diameter + 0.045, 0.064, diameter + 0.045, '#46515a')
  b.cylinder(-0.14, base + 1.51, 0, diameter * 0.29, 0.14, diameter * 0.29, '#46515a')
}
