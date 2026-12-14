import * as THREE from 'three'
import { animationFile, characterFile, characterPack, characterRig, figureLodFile } from './character-pack.js'
import { figureLooks } from './crowd-figures.js'

// Animated characters (see character-pack.js). Loading is lazy and optional:
// Walk mode starts with the procedural figures and switches each figure over
// once its model has loaded; a failed load simply keeps the procedural figure.

let toolsPromise = null, cloneSkinned = null
const packs = new Map(), rigs = new Map()
// The standalone preview (scripts/export-preview.mjs) carries every character file
// as a data URL here, keyed by its path under the site; the site itself serves them.
const embeddedFiles = {}
const fileUrl = (path, baseUrl) => embeddedFiles[path] ?? baseUrl + path

function tools() {
  toolsPromise ??= Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/utils/SkeletonUtils.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }, { clone }]) => {
    cloneSkinned = clone
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  })
  return toolsPromise
}

/**
 * Loads the given characters once, each with its rig's shared animations;
 * resolves to Map(id → { scene, animations, rig } | null).
 */
export function loadCharacterPack(ids, baseUrl = import.meta.env?.BASE_URL ?? '/') {
  const rigClips = (rig) => {
    if (!rigs.has(rig)) rigs.set(rig, tools().then((loader) => loader.loadAsync(fileUrl(animationFile(rig), baseUrl))).then((gltf) => gltf.animations))
    return rigs.get(rig)
  }
  return Promise.all(ids.map((id) => {
    if (!packs.has(id)) packs.set(id, tools()
      .then((loader) => Promise.all([loader.loadAsync(fileUrl(characterFile(id), baseUrl)), rigClips(characterRig(id))]))
      .then(([gltf, animations]) => ({ scene: gltf.scene, animations, rig: characterRig(id) }))
      .catch((error) => { console.warn(`Character ${id} could not load`, error); return null }))
    return packs.get(id).then((gltf) => [id, gltf])
  })).then((entries) => new Map(entries))
}

let looksPromise = null
/** Loads the crowd's instanced student figures once; resolves to their looks, or null. */
export function loadFigureLooks(baseUrl = import.meta.env?.BASE_URL ?? '/') {
  looksPromise ??= tools().then((loader) => loader.loadAsync(fileUrl(figureLodFile, baseUrl))).then(figureLooks)
    .catch((error) => { console.warn('Crowd figures could not load', error); return null })
  return looksPromise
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

// Both rigs cover the same distance per cycle but play at different rates.
// Fitted to ankle travel during stance, not the extreme points of the swing.
// Recheck with npm run measure:stride when replacing either animation.
const gait = {
  walk: { metres: 1.8, maxHz: 1.9, leftPlant: .20 },
  sprint: { metres: 2.38, maxHz: 2.4, leftPlant: .58 },
}
export function clipTimeScale(clip, speed, rig = 'men', duration) {
  const stride = gait[clip]
  if (stride && duration > 0) {
    return duration * Math.min(speed / stride.metres, stride.maxHz)
  }
  // Fallback for clips with no usable cycle duration.
  const nominal = characterPack.clipSpeeds[rig]?.[clip] ?? characterPack.clips[clip]
  return nominal ? THREE.MathUtils.clamp(speed / nominal, .7, 1.8) : 1
}

/** What an NPC activity looks like (walk-npcs.js states). */
export const activityClip = { wait: 'idle', idle: 'idle', read: 'holding-both', talk: 'idle' }

// The book a reading figure holds between its hands.
let bookGeometry = null, bookMaterial = null
function createBook() {
  bookGeometry ??= new THREE.BoxGeometry(.16, .025, .22)
  bookMaterial ??= new THREE.MeshStandardMaterial({ color: '#7b2d26', roughness: .8 })
  const book = new THREE.Mesh(bookGeometry, bookMaterial)
  book.name = 'Book'
  book.visible = false
  return book
}
const wristL = new THREE.Vector3(), wristR = new THREE.Vector3()

export function createAnimatedCharacter(gltf, { name = 'Character' } = {}) {
  const group = new THREE.Group()
  group.name = name
  group.userData.excludeFromExport = true
  // Skinned meshes need their skeleton cloned with them.
  const model = cloneSkinned ? cloneSkinned(gltf.scene) : gltf.scene.clone(true)
  model.scale.setScalar(characterPack.scale)
  model.traverse((node) => {
    if (!node.isMesh) return
    node.castShadow = false; node.receiveShadow = true
    // The bind pose is a T-pose; let a figure sitting or reading stay drawn.
    node.frustumCulled = false
  })
  group.add(model)
  const mixer = new THREE.AnimationMixer(model)
  const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  for (const name of ['sit', 'ride', 'holding-both']) {
    const action = actions.get(name)
    if (action) { action.setLoop(THREE.LoopOnce); action.clampWhenFinished = true }
  }
  // Reuse the relaxed elbow bend of the reading pose on just one arm.
  // The other hand, spine and feet keep their idle movement. Build this
  // only for figures who speak, without modifying either shared clip.
  function explain() {
    if (actions.has('explain')) return 'explain'
    const idle = actions.get('idle')?.getClip()
    const arm = actions.get('holding-both')?.getClip().tracks.filter(track => /^(UpperArmR|LowerArmR|WristR)\./.test(track.name))
    if (!idle || !arm?.length) return 'idle'
    const tracks = idle.tracks.map(track => arm.find(pose => pose.name === track.name) ?? track)
    actions.set('explain', mixer.clipAction(new THREE.AnimationClip('explain', idle.duration, tracks)))
    return 'explain'
  }
  let current = null
  function play(name, fade = .2) {
    const action = actions.get(name) ?? (name === 'sprint' ? actions.get('walk') : null) ?? actions.get('idle')
    if (!action || action === current) return
    action.reset().setEffectiveWeight(1).fadeIn(fade).play()
    // Match the planted foot when changing pace. The run clip starts on
    // the opposite leg, so restarting it at frame zero crosses the feet.
    const before = current?.getClip(), after = action.getClip()
    if (gait[before?.name] && gait[after.name] && before.duration > 0) {
      const phase = current.time / before.duration - gait[before.name].leftPlant
      action.time = THREE.MathUtils.euclideanModulo(phase + gait[after.name].leftPlant, 1) * after.duration
    }
    current?.fadeOut(fade)
    current = action
  }
  play('idle', 0)
  // GLTFLoader drops the dots from bone names ("Wrist.L" → "WristL").
  const hands = [model.getObjectByName('WristL'), model.getObjectByName('WristR')]
  const book = hands.every(Boolean) ? createBook() : null
  if (book) group.add(book)
  function placeBook() {
    const reading = current?.getClip().name === 'holding-both' && current.getEffectiveWeight() > .6
    book.visible = reading
    if (!reading) return
    group.updateWorldMatrix(true, true)
    group.worldToLocal(hands[0].getWorldPosition(wristL))
    group.worldToLocal(hands[1].getWorldPosition(wristR))
    book.position.addVectors(wristL, wristR).multiplyScalar(.5)
    book.position.y += .03
    book.position.z += .06
    book.rotation.set(-.55, 0, 0)
  }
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
     * blends into the seated pose; `ride` sits the figure astride a motorbike
     * (actors.js); `activity` is an NPC state; `gesture` follows the conversation.
     */
    update(dt, { speed = 0, sprinting = false, sit = 0, ride = false, activity = null, gesture = null } = {}) {
      let name
      if (ride) name = 'ride'
      else if (sit > .5) name = 'sit'
      else if (activity && activity !== 'walk' && speed < walkTo) name = activityClip[activity] ?? 'idle'
      else name = locomotionClip(speed, this.clip, sprinting)
      if (name === 'idle' && activity === 'talk') {
        if (gesture === 'nod') name = 'emote-yes'
        if (gesture === 'explain') name = explain()
      }
      play(name)
      if (current) {
        const clip = current.getClip()
        current.timeScale = clipTimeScale(clip.name, speed, gltf.rig, clip.duration)
      }
      mixer.update(dt)
      if (book) placeBook()
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(model)
      // Each clone owns its skeleton (and its bone texture); geometry and materials are shared.
      model.traverse((node) => { if (node.isSkinnedMesh) node.skeleton.dispose() })
      book?.removeFromParent()
      group.removeFromParent()
    },
  }
}
