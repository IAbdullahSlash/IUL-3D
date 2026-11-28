import * as THREE from 'three'
import { copyInstances } from './model-kit.js'

export function createBuildingView(building, meshes, signs, keyRotation = 0) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e9eee6')
  const parts = new THREE.Group()
  const matches = id => id === building.id || (building.id === 'library' && id === 'auditorium')
  const batches = []
  for (const mesh of meshes) {
    const indices = []
    mesh.userData.owners.forEach((owner, i) => {
      if (matches(owner)) indices.push(i)
    })
    if (!indices.length) continue
    const batch = copyInstances(mesh, indices)
    parts.add(batch)
    batches.push(batch)
  }
  for (const sign of signs) {
    if (matches(sign.userData.placeId)) parts.add(sign.clone())
  }
  scene.add(parts)

  const bounds = new THREE.Box3().setFromObject(parts)
  const center = bounds.getCenter(new THREE.Vector3())
  const dimensions = bounds.getSize(new THREE.Vector3())
  const inset = new THREE.Mesh(
    new THREE.BoxGeometry(dimensions.x + 6, 0.72, dimensions.z + 6),
    new THREE.MeshLambertMaterial({ color: '#c6c7b6' }),
  )
  inset.position.set(center.x, -0.57, center.z)
  inset.receiveShadow = true
  scene.add(inset, new THREE.HemisphereLight(0xf7fbff, 0xcacfc1, 1.65))

  const key = new THREE.DirectionalLight(0xfff9ed, 2.1)
  const up = new THREE.Vector3(0, 1, 0)
  const lightOffset = new THREE.Vector3()
  let rotation
  function setKeyRotation(value) {
    if (rotation === value) return false
    rotation = value
    key.position.copy(center).add(lightOffset.set(40, 95, 84).applyAxisAngle(up, value))
    return true
  }
  setKeyRotation(keyRotation)
  key.target.position.copy(center)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  const span = Math.max(dimensions.x, dimensions.z) * 0.83
  Object.assign(key.shadow.camera, {
    left: -span, right: span, top: span, bottom: -span, near: 1, far: 340,
  })
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.07
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key, key.target)

  return {
    building: building.id,
    scene,
    setKeyRotation,
    dispose() {
      batches.forEach(batch => batch.dispose())
      inset.geometry.dispose()
      inset.material.dispose()
      key.shadow.dispose()
    },
  }
}
