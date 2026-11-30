import * as THREE from 'three'

const signDistance = 35
const fullOpacityDistance = 17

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
  return sprite
}

export function createWalkSignposts(world, places) {
  const group = new THREE.Group()
  group.name = 'Walk entrance signs'
  group.userData.excludeFromExport = true
  world.add(group)
  const ring = new THREE.RingGeometry(.51, .66, 32).rotateX(-Math.PI / 2)
  const points = places.filter(place => place.id !== 'architecture')
  const drawn = new Map()
  let active = []
  let previous, previousDestination

  function hide() {
    previous = null
    for (const entry of active) entry.root.visible = false
    active = []
  }

  function update(pose, destination, heightAt) {
    if (!pose) { hide(); return }
    if (previous && destination === previousDestination &&
      Math.hypot(pose.x - previous.x, pose.z - previous.z) < .25) return
    previous = pose
    previousDestination = destination
    const nearby = points.map(place => {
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
      entry.label.material.opacity = opacity
      entry.marker.material.opacity = opacity
      entry.marker.material.color.set(place.id === destination ? '#f5d66f' : '#9beac6')
      return entry
    })
  }

  return {
    update, hide,
    get labels() { return active.filter(entry => entry.label.material.opacity >= .35).map(entry => entry.label) },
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
