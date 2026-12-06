import * as THREE from 'three'

// Instanced student figures for the campus crowd and distant NPCs, drawn from
// crowd-lod.glb (scripts/build-characters.mjs): each look is a simplified
// figure with its walk cycle baked into morph targets (frames 0–5), an idle
// pose and a motorbike-riding pose (actors with `ride` set). One instanced mesh draws every figure of a look; each
// instance blends between two neighbouring frames by the distance it has walked.
// It has the same interface as actors.js batchActors for walking figures.

const GROUND = 0.24
const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0)

/** The looks in a loaded crowd-lod.glb: Map(id → { geometry, material, matrix, frames, cycle }). */
export function figureLooks(gltf) {
  const looks = new Map()
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return
    const owner = node.userData.frames ? node : node.parent
    looks.set(owner.name, {
      geometry: node.geometry, material: node.material,
      // Quantized positions are scaled back by the node's transform.
      matrix: node.matrixWorld.clone(),
      frames: owner.userData.frames ?? 6, cycle: owner.userData.cycle ?? 1.7,
    })
  })
  return looks
}

/**
 * Draws `actors` (each with x, z, yaw, optional y, `hidden` and `look`) with the
 * looks' instanced figures. `update(time, place)` moves them like batchActors.
 */
export function createFigureBatch(scene, actors, looks, { name = 'Figures' } = {}) {
  const group = new THREE.Group()
  group.name = name
  const fallback = looks.keys().next().value
  const byLook = new Map()
  for (const actor of actors) {
    const look = looks.has(actor.look) ? actor.look : fallback
    if (!byLook.has(look)) byLook.set(look, [])
    byLook.get(look).push(actor)
  }
  const meshes = []
  const state = new Map()
  for (const [look, members] of byLook) {
    const { geometry, material, matrix, frames, cycle } = looks.get(look)
    // Target `frames - 1` is idle; a riding pose follows it in newer files.
    const ride = (geometry.morphAttributes.position?.length ?? 0) > frames ? frames : frames - 1
    const mesh = new THREE.InstancedMesh(geometry, material, members.length)
    mesh.name = `${name}: ${look}`
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = false
    mesh.receiveShadow = true
    group.add(mesh)
    const weights = new Array(geometry.morphAttributes.position?.length ?? 0).fill(0)
    // Every instance starts in the idle pose, so the per-instance morph texture
    // exists before the first update (the renderer needs it to draw at all).
    members.forEach((actor, i) => {
      weights.fill(0)
      weights[actor.ride ? ride : frames - 1] = 1
      mesh.setMorphAt(i, { morphTargetInfluences: weights })
    })
    weights.fill(0)
    if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true
    meshes.push({ mesh, members, matrix, frames, cycle, ride, weights, influences: { morphTargetInfluences: weights } })
    members.forEach((actor, index) => state.set(actor, {
      index, travelled: 0, idle: 1, lastX: NaN, lastZ: NaN,
      seed: (Math.imul(actors.indexOf(actor) + 1, 0x9e3779b1) >>> 0) / 2 ** 32,
    }))
  }
  scene.add(group)

  const base = new THREE.Matrix4(), world = new THREE.Matrix4()
  let count = actors.length, lastTime = null
  const drawn = new Set(actors)
  function setPopulation(fraction) {
    count = Math.ceil(actors.length * fraction)
    drawn.clear()
    for (let i = 0; i < count; i++) drawn.add(actors[i])
    for (const entry of meshes) {
      // Members keep the global order, so the drawn ones are a prefix.
      let visible = 0
      while (visible < entry.members.length && drawn.has(entry.members[visible])) visible++
      entry.mesh.count = visible
    }
  }

  return {
    group,
    get count() { return count },
    setPopulation,
    update(time, place = (actor) => actor.locate(time)) {
      if (!group.visible) return
      const dt = lastTime === null ? 0 : Math.max(0, time - lastTime)
      lastTime = time
      for (let i = 0; i < count; i++) place(actors[i])
      for (const { mesh, members, matrix, frames, cycle, ride, weights, influences } of meshes) {
        for (let k = 0; k < mesh.count; k++) {
          const actor = members[k], s = state.get(actor)
          if (actor.hidden) { mesh.setMatrixAt(s.index, hiddenMatrix); continue }
          if (actor.ride) {
            // Seated on a bike: the riding pose holds whatever the bike does.
            weights.fill(0)
            weights[ride] = 1
          } else {
            // Walked distance drives the cycle; standing eases into the idle pose.
            const step = Number.isNaN(s.lastX) ? 0 : Math.hypot(actor.x - s.lastX, actor.z - s.lastZ)
            s.lastX = actor.x
            s.lastZ = actor.z
            const moving = step < 2 && dt > 0 && step / dt > .25
            if (step < 2) s.travelled += step
            s.idle = THREE.MathUtils.clamp(s.idle + (moving ? -dt : dt) * 4, 0, 1)
            const phase = ((s.travelled / cycle + s.seed) % 1) * frames
            const a = Math.floor(phase) % frames, b = (a + 1) % frames, t = phase - Math.floor(phase)
            weights.fill(0)
            const walk = 1 - s.idle
            // Frame 0 is the base shape, frames 1… are targets 0…, idle is the last target.
            if (a) weights[a - 1] += (1 - t) * walk
            if (b) weights[b - 1] += t * walk
            weights[frames - 1] = s.idle
          }
          mesh.setMorphAt(s.index, influences)
          base.makeRotationY(actor.yaw)
          base.setPosition(actor.x, actor.y ?? GROUND, actor.z)
          mesh.setMatrixAt(s.index, world.multiplyMatrices(base, matrix))
        }
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true
      }
    },
    dispose() {
      scene.remove(group)
      for (const { mesh } of meshes) mesh.dispose()
    },
  }
}
