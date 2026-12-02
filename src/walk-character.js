import * as THREE from 'three'
import { characterFile, characterPack } from './character-pack.js'

// Animated characters (see character-pack.js). Loading is lazy and optional:
// Walk mode starts with the procedural figures and switches each figure over
// once its model has loaded; a failed load simply keeps the procedural figure.

let loaderPromise = null
const packs = new Map()

/** Loads the given character models once; resolves to Map(id → gltf | null). */
export function loadCharacterPack(ids, baseUrl = import.meta.env?.BASE_URL ?? '/') {
  loaderPromise ??= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader())
  return Promise.all(ids.map((id) => {
    if (!packs.has(id)) packs.set(id, loaderPromise
      .then((loader) => loader.loadAsync(baseUrl + characterFile(id)))
      .then((gltf) => {
        // The textures are small pixel art: keep their edges crisp.
        gltf.scene.traverse((node) => {
          const map = node.material?.map
          if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestMipmapLinearFilter; map.needsUpdate = true }
        })
        return gltf
      })
      .catch((error) => { console.warn(`Character ${id} could not load`, error); return null }))
    return packs.get(id).then((gltf) => [id, gltf])
  })).then((entries) => new Map(entries))
}

const walkFrom = .35, walkTo = .2
/**
 * The locomotion clip for a ground speed (m/s). Hysteresis keeps a figure from
 * flickering between idle and walking at a standstill, and between walking and
 * sprinting near the jog speed; `sprinting` comes from the walker's input.
 */
export function locomotionClip(speed, previous, sprinting = false) {
  const moving = previous === 'idle' ? speed > walkFrom : speed > walkTo
  if (!moving) return 'idle'
  return sprinting && speed > 3.2 ? 'sprint' : 'walk'
}

/** Playback rate so feet keep pace with the ground: 0.7–1.8 times the authored speed. */
export function clipTimeScale(clip, speed) {
  const nominal = characterPack.clips[clip]
  return nominal ? THREE.MathUtils.clamp(speed / nominal, .7, 1.8) : 1
}

/** What an NPC activity looks like (walk-npcs.js states). */
export const activityClip = { wait: 'idle', idle: 'idle', read: 'holding-both', talk: 'idle' }

export function createAnimatedCharacter(gltf, { name = 'Character' } = {}) {
  const group = new THREE.Group()
  group.name = name
  group.userData.excludeFromExport = true
  const model = gltf.scene.clone(true)
  model.scale.setScalar(characterPack.height / characterPack.unitHeight)
  model.traverse((node) => { if (node.isMesh) { node.castShadow = false; node.receiveShadow = true } })
  group.add(model)
  const mixer = new THREE.AnimationMixer(model)
  const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  for (const name of ['sit', 'holding-both']) {
    const action = actions.get(name)
    if (action) { action.setLoop(THREE.LoopOnce); action.clampWhenFinished = true }
  }
  let current = null, nextGesture = 2 + Math.random() * 3, gesture = 0
  function play(name, fade = .2) {
    const action = actions.get(name) ?? actions.get('idle')
    if (!action || action === current) return
    action.reset().setEffectiveWeight(1).fadeIn(fade).play()
    current?.fadeOut(fade)
    current = action
  }
  play('idle', 0)
  return {
    group,
    get clip() { return current?.getClip().name },
    /** Places the figure; `yaw` uses the atan2(dx, dz) facing of the crowd figures. */
    setPose({ x, y, z }, yaw) {
      group.position.set(x, y, z)
      group.rotation.y = yaw
    },
    /**
     * Advances the animation. `speed` is the ground speed (m/s); `sit` (0–1)
     * blends into the seated pose; `activity` is an NPC state; `talking` adds
     * a nod now and then.
     */
    update(dt, { speed = 0, sprinting = false, sit = 0, activity = null, talking = false } = {}) {
      let name
      if (sit > .5) name = 'sit'
      else if (activity && activity !== 'walk' && speed < walkTo) name = activityClip[activity] ?? 'idle'
      else name = locomotionClip(speed, this.clip, sprinting)
      // While talking, nod for one cycle every 3–6 s.
      if (talking && name === 'idle') {
        if (gesture > 0) gesture -= dt
        else if ((nextGesture -= dt) <= 0) { nextGesture = 3 + Math.random() * 3; gesture = .67 }
        if (gesture > 0) name = 'emote-yes'
      } else gesture = 0
      play(name)
      if (current) current.timeScale = clipTimeScale(name, speed)
      mixer.update(dt)
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(model)
      group.removeFromParent()
    },
  }
}
