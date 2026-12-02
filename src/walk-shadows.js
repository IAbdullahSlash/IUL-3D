import * as THREE from 'three'

// Soft contact shadows under the walker and the nearest campus figures. Moving
// people and vehicles cast no sun shadows (their batches skip the shadow pass),
// so these blobs ground them. Each blob lies on the figure's own support height.

/** Up to `max` figures within `radius` of `pose`, nearest first. */
export function nearestFigures(pose, figures, max, radius = 28) {
  return figures
    .map(figure => ({ figure, distance: Math.hypot(figure.x - pose.x, figure.z - pose.z) }))
    .filter(entry => entry.distance <= radius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, max)
    .map(entry => entry.figure)
}

function blobTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  fade.addColorStop(0, 'rgba(0,0,0,1)')
  fade.addColorStop(.55, 'rgba(0,0,0,.55)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

export function createContactShadows(world, capacity = 24) {
  const texture = blobTexture()
  const material = new THREE.MeshBasicMaterial({
    map: texture, color: '#000000', transparent: true, opacity: .4, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.name = 'Walk contact shadows'
  mesh.userData.excludeFromExport = true
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.renderOrder = 1
  world.add(mesh)
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3(), position = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  let limit = capacity
  return {
    /** Shadows drawn at most, by graphics tier. */
    setLimit(count) { limit = Math.max(0, Math.min(capacity, count)) },
    /** `figures`: { x, y, z, radius, halfLength?, yaw? }. `strength` follows daylight. */
    update(figures, strength = 1) {
      const count = Math.min(limit, figures.length)
      for (let i = 0; i < count; i++) {
        const { x, y, z, radius, halfLength = 0, yaw = 0 } = figures[i]
        position.set(x, y + .012, z)
        rotation.setFromAxisAngle(up, yaw)
        scale.set(radius * 2.4, 1, (radius + halfLength) * 2.4)
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale))
      }
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      material.opacity = .42 * (.35 + .65 * strength)
      mesh.visible = count > 0
    },
    hide() { mesh.visible = false },
    dispose() {
      world.remove(mesh)
      mesh.dispose()
      geometry.dispose()
      material.dispose()
      texture.dispose()
    },
  }
}
