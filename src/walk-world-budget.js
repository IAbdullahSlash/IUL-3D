// Distance culling for Walk mode. Heavy model batches are split into 80 m cells
// (see modelKit.finish); while walking, cells whose nearest edge lies beyond the
// tier's draw range are not drawn. Haze already hides almost everything that far
// (about 98% at 380 m by day), so the view does not change, but the renderer
// submits far fewer triangles. Collision never depends on this: the walk space
// uses each mesh's walkSolid flag, not its visibility.

/** Horizontal distance from a point to a cell mesh's bounding box. */
export function cellDistance(mesh, x, z) {
  const { min, max } = mesh.boundingBox
  const dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z)
  return Math.hypot(dx, dz)
}

/**
 * Shows each cell mesh only if its layer is on and it lies within `range` of
 * `center` ({ x, z }), or `detailRange` for cells of thin parts; with no center,
 * every cell whose layer is on is shown. Returns how many cells are drawn.
 */
export function selectVisibleCells(meshes, center, range, detailRange = range) {
  let drawn = 0
  for (const mesh of meshes) {
    if (mesh.userData.cell === undefined) continue
    const layerOn = mesh.userData.layerOn !== false
    const reach = mesh.userData.detail ? detailRange : range
    mesh.visible = layerOn && (!center || cellDistance(mesh, center.x, center.z) <= reach)
    if (mesh.visible) drawn++
  }
  return drawn
}
