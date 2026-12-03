import * as THREE from 'three'

export function createWalkDebug(world) {
  const group = new THREE.Group()
  group.name = 'Walk collision overlay'
  group.userData.excludeFromExport = true
  group.visible = false
  world.add(group)
  const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))
  const cylinder = new THREE.EdgesGeometry(new THREE.CylinderGeometry(.5, .5, 1, 24))
  const normal = new THREE.LineBasicMaterial({ color: '#7bd7f7', transparent: true, opacity: .58, depthTest: false })
  const hit = new THREE.LineBasicMaterial({ color: '#ff4343', depthTest: false })
  let enabled = false, previous, lastHit
  let drawn = []

  function draw(solid, material, pose) {
    const bottom = Number.isFinite(solid.base) ? solid.base : pose.y - .6
    const top = Number.isFinite(solid.top) ? solid.top : pose.y + 2.8
    let line
    if (solid.ring || solid.nx !== undefined) {
      const ring = solid.ring ?? [
        [solid.x - solid.nz * 600, solid.z + solid.nx * 600],
        [solid.x + solid.nz * 600, solid.z - solid.nx * 600],
      ]
      const vertices = []
      for (let i = 0; i < ring.length; i++) {
        const [x, z] = ring[i], [nx, nz] = ring[(i + 1) % ring.length]
        vertices.push(x, bottom, z, nx, bottom, nz, x, top, z, nx, top, nz, x, bottom, z, x, top, z)
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
      line = new THREE.LineSegments(geometry, material)
      line.userData.owned = true
    } else {
      const height = Math.max(.025, top - bottom)
      line = new THREE.LineSegments(solid.circular || solid.radius !== undefined ? cylinder : box, material)
      line.position.set(solid.x, (bottom + top) / 2, solid.z)
      if (solid.radius !== undefined) {
        line.rotation.y = Math.atan2(solid.dx, solid.dz)
        line.scale.set(solid.radius * 2, height, Math.hypot(solid.dx, solid.dz) + solid.radius * 2)
      } else {
        line.rotation.y = Math.atan2(solid.s, solid.c)
        line.scale.set(solid.hw * 2, height, solid.hd * 2)
      }
    }
    line.renderOrder = 8
    group.add(line)
    drawn.push(line)
  }
  function clear() {
    for (const line of drawn) {
      group.remove(line)
      if (line.userData.owned) line.geometry.dispose()
    }
    drawn = []
  }
  return {
    get enabled() { return enabled },
    setEnabled(value) {
      enabled = value
      previous = undefined
      if (!value) { clear(); group.visible = false }
    },
    hide() { group.visible = false; previous = undefined },
    update(pose, getNearby, contact) {
      if (!enabled || !pose) return
      group.visible = true
      if (previous && contact === lastHit && Math.hypot(pose.x - previous.x, pose.y - previous.y, pose.z - previous.z) < .45) return
      previous = pose
      lastHit = contact
      clear()
      for (const solid of getNearby(pose)) if (solid !== contact) draw(solid, normal, pose)
      if (contact) draw(contact, hit, pose)
    },
    dispose() {
      clear()
      world.remove(group)
      box.dispose(); cylinder.dispose(); normal.dispose(); hit.dispose()
    },
  }
}

/**
 * Rolling walk-frame metrics for profiling: frame interval, CPU time spent in the
 * walk update and in render submission, draw calls, submitted triangles, drawn
 * actors and shadow-map passes. GPU time is not measured.
 */
export function createFrameMetrics(size = 240) {
  const frames = []
  const percentile = (values, p) => {
    if (!values.length) return 0
    const sorted = [...values].sort((a, b) => a - b)
    return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
  }
  const mean = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
  const round = (value, digits = 2) => Number(value.toFixed(digits))
  return {
    record(frame) {
      frames.push(frame)
      if (frames.length > size) frames.shift()
    },
    reset() { frames.length = 0 },
    summary() {
      const pick = (key) => frames.map((frame) => frame[key]).filter(Number.isFinite)
      const intervals = pick('interval')
      return {
        frames: frames.length,
        fps: round(intervals.length ? 1000 / mean(intervals) : 0, 1),
        intervalP95: round(percentile(intervals, .95)),
        updateMs: round(mean(pick('update'))),
        updateP95: round(percentile(pick('update'), .95)),
        submitMs: round(mean(pick('submit'))),
        submitP95: round(percentile(pick('submit'), .95)),
        drawCalls: Math.round(mean(pick('calls'))),
        triangles: Math.round(mean(pick('triangles'))),
        actors: Math.round(mean(pick('actors'))),
        shadowPasses: frames.filter((frame) => frame.shadow).length,
      }
    },
  }
}
