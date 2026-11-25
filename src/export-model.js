import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { places } from './places.js'

/** Freeze a portable snapshot. Each named landmark can be selected independently in a 3D editor. */
export async function exportCampusModel(world) {
  const result = new THREE.Scene()
  result.name = 'Integral University Phase 1'
  result.userData = {
    units: 'metres',
    originWGS84: [81.00008, 26.95803],
    attribution:
      'Overture Maps Foundation, © OpenStreetMap contributors, Google Open Buildings and Microsoft ML Building Footprints. Geographic database: ODbL 1.0. Google Open Buildings and 2.5D height estimates: CC BY 4.0. Photographic masonry texture: Amal Kumar / Poly Haven, CC0. Sources: https://github.com/IAbdullahSlash/IUL-3D/blob/main/SOURCES.md.',
    accuracy:
      'Public-source reconstruction with interpreted architecture and simulated activity.',
  }
  world.updateMatrixWorld(true)
  const groups = new Map()
  const materials = new Map()
  const matrix = new THREE.Matrix4()
  const color = new THREE.Color()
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
      materials.set(
        source,
        new THREE.MeshStandardMaterial({
          color: source.color,
          map: source.map,
          vertexColors: source.vertexColors,
          side: source.side,
          roughness: 0.9,
          metalness: 0,
        }),
      )
    }
    return materials.get(source)
  }
  const batches = []
  const clippedGeometry = new THREE.PlaneGeometry(780, 580)
  world.traverse((obj) => {
    if (!obj.isMesh || obj.parent.name === 'Walking route') return
    const material = portableMaterial(obj.material)
    if (!obj.isInstancedMesh) {
      // The viewer extends the turf for panning. Frame the exported site more closely.
      const isTerrain =
        obj.geometry.type === 'PlaneGeometry' &&
        obj.geometry.parameters.width > 2000
      const mesh = new THREE.Mesh(
        isTerrain ? clippedGeometry : obj.geometry,
        material,
      )
      obj.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
      group(obj.name || 'Site and surroundings').add(mesh)
      return
    }
    const sets = new Map()
    for (let i = 0; i < obj.count; i++) {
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
      const batch = new THREE.InstancedMesh(
        obj.geometry,
        material,
        indices.length,
      )
      indices.forEach((sourceIndex, targetIndex) => {
        obj.getMatrixAt(sourceIndex, matrix)
        batch.setMatrixAt(targetIndex, matrix.premultiply(obj.matrixWorld))
        if (obj.instanceColor) {
          obj.getColorAt(sourceIndex, color)
          batch.setColorAt(targetIndex, color)
        }
      })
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
    clippedGeometry.dispose()
    for (const batch of batches) batch.dispose()
    for (const material of materials.values()) material.dispose()
  }
}
