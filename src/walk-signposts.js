import * as THREE from 'three'

const signDistance = 35
const fullOpacityDistance = 17
// Close to the camera a label would fill the view: it fades out between these
// camera distances, and never spans more than maxScreenWidth of the view's width.
const nearHidden = 3, nearShown = 7.5
export const maxScreenWidth = .34
const labelPosition = new THREE.Vector3()

/**
 * How a label of `width` metres shows at camera-space `depth` in metres:
 * { opacity, scale } multiply its own. The ground ring is not affected.
 */
export function labelFit(depth, width, camera) {
  const opacity = THREE.MathUtils.smoothstep(depth, nearHidden, nearShown)
  if (!camera?.isPerspectiveCamera) return { opacity, scale: 1 }
  // The horizontal projection includes aspect ratio, zoom and view offsets.
  const viewWidth = 2 * depth / camera.projectionMatrix.elements[0]
  const share = width / Math.max(viewWidth, 1e-3)
  return { opacity, scale: share > maxScreenWidth ? maxScreenWidth / share : 1 }
}

function createLabel(title) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  ctx.font = '600 34px sans-serif'
  canvas.width = Math.ceil(ctx.measureText(title).width) + 82
  canvas.height = 70
  ctx.fillStyle = '#19382e'
  ctx.beginPath()
  ctx.roundRect(2, 2, canvas.width - 4, 66, 14)
  ctx.fill()
  ctx.strokeStyle = '#a5dcc4'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(31, 35, 9, 0, Math.PI * 2)
  ctx.fillStyle = '#a5dcc4'
  ctx.fill()
  ctx.font = '600 34px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(title, 54, 36)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, fog: false,
  }))
  const height = .73
  sprite.scale.set(height * canvas.width / canvas.height, height, 1)
  sprite.userData.size = sprite.scale.clone()
  return sprite
}

export function createWalkSignposts(world, places) {
  const group = new THREE.Group()
  group.name = 'Walk entrance signs'
  group.userData.excludeFromExport = true
  world.add(group)
  const ring = new THREE.RingGeometry(.51, .66, 32).rotateX(-Math.PI / 2)
  const drawn = new Map()
  let active = []
  let previous, previousDestination

  function hide() {
    previous = null
    for (const entry of active) entry.root.visible = false
    active = []
  }

  // Fades and shrinks labels near the camera every frame; the choice of signs
  // below changes only as the walker moves.
  function fit(camera) {
    if (!camera) return
    camera.updateWorldMatrix(true, false)
    for (const entry of active) {
      const { label } = entry
      // Sprites face the camera plane. Radial distance overestimates the
      // available width for a sign near the side of the screen.
      label.getWorldPosition(labelPosition).applyMatrix4(camera.matrixWorldInverse)
      const { opacity, scale } = labelFit(-labelPosition.z, label.userData.size.x, camera)
      label.material.opacity = entry.opacity * opacity
      label.scale.copy(label.userData.size).multiplyScalar(scale)
      label.visible = label.material.opacity > .01
    }
  }

  function update(pose, destination, heightAt, camera) {
    if (!pose) { hide(); return }
    if (previous && destination === previousDestination &&
      Math.hypot(pose.x - previous.x, pose.z - previous.z) < .25) { fit(camera); return }
    previous = pose
    previousDestination = destination
    const nearby = places.map(place => {
      const [x, z] = place.entrance
      return { place, distance: Math.hypot(x - pose.x, z - pose.z) }
    }).filter(entry => entry.distance < signDistance)
      .sort((a, b) => (a.place.id === destination ? -1 : b.place.id === destination ? 1 : a.distance - b.distance))
      .slice(0, 4)

    for (const entry of active) entry.root.visible = false
    active = nearby.map(({ place, distance }) => {
      let entry = drawn.get(place.id)
      if (!entry) {
        const root = new THREE.Group()
        const label = createLabel(place.shortName)
        label.userData.placeId = place.id
        label.position.y = 2.28
        const marker = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({
          color: '#9beac6', transparent: true, depthWrite: false,
        }))
        marker.position.y = .028
        root.add(marker, label)
        group.add(root)
        entry = { root, label, marker }
        drawn.set(place.id, entry)
      }
      const [x, z] = place.entrance
      entry.root.position.set(x, heightAt(place.entrance), z)
      entry.root.visible = true
      const opacity = 1 - THREE.MathUtils.smoothstep(distance, fullOpacityDistance, signDistance)
      entry.opacity = opacity
      entry.label.material.opacity = opacity
      entry.marker.material.opacity = opacity
      entry.marker.material.color.set(place.id === destination ? '#f5d66f' : '#9beac6')
      return entry
    })
    fit(camera)
  }

  return {
    update, hide,
    // A sign faded only for being close to the camera can still be inspected.
    get labels() { return active.filter(entry => entry.opacity >= .35).map(entry => entry.label) },
    dispose() {
      for (const { label, marker } of drawn.values()) {
        label.material.map.dispose()
        label.material.dispose()
        marker.material.dispose()
      }
      ring.dispose()
      world.remove(group)
    },
  }
}
