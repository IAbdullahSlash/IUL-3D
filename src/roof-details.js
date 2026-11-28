export function roofFinish(b, w, d, h) {
  const columns = Math.ceil(w / 5.5)
  const rows = Math.ceil(d / 5.5)
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      b.part('roofFinish', (i + 0.5 - columns / 2) * w / columns, h,
        (j + 0.5 - rows / 2) * d / rows, w / columns, 1, d / rows, '#eee8dd')
    }
  }
}

export function solarRow(b, w, deck, count, depth, tilt) {
  const pitch = w / count
  const top = deck + 0.64
  b.box(0, top - 0.075, 0, w, 0.12, depth, '#b4bbc1', 0, tilt)
  for (let i = 0; i < count; i++) {
    b.part('pvModule', (i + 0.5 - count / 2) * pitch, top, 0,
      pitch - 0.035, 1, depth - 0.03, '#ffffff', 0, tilt)
  }
  const legs = Math.max(2, Math.ceil(w / 5.2))
  for (let i = 0; i < legs; i++) {
    const x = (i / (legs - 1) - 0.5) * (w - 0.64)
    for (const side of [-1, 1]) {
      const z = side * 0.65
      const h = 0.54 - z * Math.tan(tilt)
      b.box(x, deck + 0.06, z, 0.45, 0.12, 0.4, '#c6c4b9')
      b.box(x, deck + h / 2, z, 0.075, h, 0.09, '#8d9490')
    }
  }
}
