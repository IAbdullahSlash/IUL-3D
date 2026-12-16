import { Scene } from 'three'
import { assembleCampus } from '../src/campus-model.js'
import { siteOutline } from '../src/campus-site.js'
import { modelParts } from '../src/model-kit.js'
import { placeById } from '../src/places.js'
import { walkSpaceFromScene } from '../src/walk-space.js'

// Use the same per-instance transforms as the renderer without needing WebGL.
export function campusWalkSpace() {
  const parts = modelParts()
  const grounds = assembleCampus(parts, new Scene())
  try {
    const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
      userData: { layer, shape }, count: instances.length,
      getMatrixAt(index, out) { out.copy(instances[index][0]) },
    }))
    return walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
  } finally {
    grounds.dispose()
  }
}
