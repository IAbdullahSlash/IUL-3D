import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { places } from './places.js'
import { copyInstances } from './model-kit.js'

const probe = new THREE.Matrix4()
/**
 * Whether an instance transform can be written to glTF: finite, and not
 * collapsed (a zero or near-zero scale has no rotation to decompose).
 */
export function usableTransform(matrix) {
  return matrix.elements.every(Number.isFinite) && Math.abs(matrix.determinant()) > 1e-12
}

/** Freeze a portable snapshot. Each named landmark can be selected independently in a 3D editor. */
export async function exportCampusModel(world, { sourceHash } = {}) {
  const result = new THREE.Scene()
  result.name = 'Integral University Phase 1'
  result.userData = {
    units: 'metres',
    originWGS84: [81.00008, 26.95803],
    attribution:
      'Overture Maps Foundation, © OpenStreetMap contributors, Google Open Buildings and Microsoft ML Building Footprints. Geographic database: ODbL 1.0. Google Open Buildings and 2.5D height estimates: CC BY 4.0. Brick Wall 08 by Amal Kumar and Concrete Floor 02 by Rob Tuytel, Poly Haven, CC0. Sources: https://github.com/IAbdullahSlash/IUL-3D/blob/main/SOURCES.md.',
    accuracy:
      'Public-source reconstruction with interpreted architecture and simulated activity.',
    // Written by `npm run export:model`; test/model-file.test.js compares it with the sources.
    ...(sourceHash ? { sourceHash } : {}),
  }
  world.updateMatrixWorld(true)
  const groups = new Map()
  const materials = new Map()
  function group(name) {
    if (!groups.has(name)) {
      const container = new THREE.Group()
      container.name = name
      groups.set(name, container)
      result.add(container)
    }
    return groups.get(name)
  }
  function portableMaterial(source) {
    if (!materials.has(source)) {
      const Material = source.isMeshBasicMaterial
        ? THREE.MeshBasicMaterial
        : THREE.MeshStandardMaterial
      materials.set(
        source,
        new Material({
          color: source.color,
          map: source.map,
          vertexColors: source.vertexColors,
          side: source.side,
          transparent: source.transparent,
          opacity: source.opacity,
          depthWrite: source.depthWrite,
          alphaTest: source.alphaTest,
          ...(source.isMeshBasicMaterial
            ? {}
            : { roughness: 0.9, metalness: 0 }),
        }),
      )
    }
    return materials.get(source)
  }
  const batches = []
  // Walk-only objects (characters, NPCs, shadows, overlays) mark their root;
  // anything beneath such a root, at any depth, stays out of the model.
  const excluded = (obj) => {
    for (let node = obj; node; node = node.parent) if (node.userData.excludeFromExport) return true
    return false
  }
  world.traverse((obj) => {
    if (!obj.isMesh || excluded(obj)) return
    const material = portableMaterial(obj.material)
    if (!obj.isInstancedMesh) {
      const mesh = new THREE.Mesh(obj.geometry, material)
      mesh.name = obj.name
      obj.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
      const owner = places.find((p) => p.id === obj.userData.placeId)
      group(owner?.name || obj.name || 'Campus grounds').add(mesh)
      return
    }
    const sets = new Map()
    for (let i = 0; i < obj.count; i++) {
      // A figure hidden at runtime (a crowd student drawn by an animated stand-in)
      // has a zero-scale matrix: it has no valid rotation, so it stays out.
      obj.getMatrixAt(i, probe)
      if (!usableTransform(probe)) continue
      const owner = obj.userData.owners?.[i]
      const name =
        places.find((p) => p.id === owner)?.name ||
        obj.parent.name ||
        obj.userData.layer ||
        'Campus'
      if (!sets.has(name)) sets.set(name, [])
      sets.get(name).push(i)
    }
    for (const [name, indices] of sets) {
      const batch = copyInstances(obj, indices, material)
      group(name).add(batch)
      batches.push(batch)
    }
  })
  try {
    const bytes = await new GLTFExporter().parseAsync(result, {
      binary: true,
      maxTextureSize: 1024,
    })
    return new Blob([bytes], { type: 'model/gltf-binary' })
  } finally {
    for (const batch of batches) batch.dispose()
    for (const material of materials.values()) material.dispose()
  }
}
