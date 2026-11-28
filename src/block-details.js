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

export function entranceSteps(b, width, rise, count = 3) {
  const tread = 0.43
  for (let i = 0; i < count; i++) {
    const top = rise * (count - i) / count
    b.box(0, top / 2, (i + 0.5) * tread, width, top, tread + 0.028, '#b6b2a8')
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
