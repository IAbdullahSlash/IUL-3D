import { Box3, Frustum, Matrix4 } from 'three'

// Distance culling for Walk mode. Heavy batches are split into 80 or 160 m cells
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

// A single campus batch can contain e.g. all dome roofs, even when the
// walker's view only intersects empty space between them. Use smaller boxes
// to reject the whole batch without splitting draws or reordering instances.
// Only the static model kit belongs here. People and bikes move every frame.
function clusterBounds(meshes) {
  const matrix = new Matrix4(), bounds = new Box3()
  return meshes.map(mesh => {
    mesh.updateWorldMatrix(true, false)
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const tiles = new Map()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      matrix.premultiply(mesh.matrixWorld)
      const x = Math.floor(matrix.elements[12] / 32), z = Math.floor(matrix.elements[14] / 32)
      const key = x + ',' + z
      if (!tiles.has(key)) tiles.set(key, new Box3())
      tiles.get(key).union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix))
    }
    return { mesh, boxes: [...tiles.values()] }
  })
}

/** Conservative visibility test for the campus camera only. */
export function createWalkRenderer(renderer, scene, meshes) {
  const projection = new Matrix4(), frustum = new Frustum()
  const hidden = []
  let clusters
  const inView = box => frustum.intersectsBox(box)
  return camera => {
    // The sun sees different parts of the campus. Off-camera buildings must
    // still cast shadows whenever the shadow texture is refreshed.
    if (renderer.shadowMap.needsUpdate || renderer.shadowMap.autoUpdate) {
      renderer.render(scene, camera)
      return
    }
    clusters ??= clusterBounds(meshes)
    camera.updateWorldMatrix(true, false)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    try {
      for (const { mesh, boxes } of clusters) {
        if (!mesh.visible || boxes.some(inView)) continue
        hidden.push(mesh)
        mesh.visible = false
      }
      renderer.render(scene, camera)
    } finally {
      // Preserve distance culling, layer choices, picking and model exports.
      for (const mesh of hidden) mesh.visible = true
      hidden.length = 0
    }
  }
}
