// Builds the Walk-mode characters from Quaternius' "Ultimate Modular Men" and
// "Ultimate Modular Women" packs (CC0, quaternius.com). The source .gltf files
// are kept out of git under assets-src/characters/quaternius/{men,women}/.
//
//   node scripts/build-characters.mjs
//
// For each cast member in src/character-pack.js it writes one small GLB:
// the chosen outfit parts (a backpack only comes from `parts`), recoloured (skin, hair, clothes), with every flat
// colour material baked into vertex colours so a figure is one draw call per
// body part. The animations go in one GLB per rig (men, women), shared by
// every figure on that rig: idle, walk and sprint from the pack, plus sit,
// nod, reading and motorbike-riding poses built here on the same skeleton.
//
// Student props (bags, lanyards, folders; character-props.mjs) are bound
// rigidly to bones and merged into the body. For the campus crowd and distant
// NPCs it also writes crowd-lod.glb: each figure simplified to under a
// thousand triangles, with its walk cycle baked into morph targets (six
// frames, then an idle frame and a riding frame) so a whole look draws as one
// instanced mesh.
import { mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { cloneDocument, dedup, joinPrimitives, meshopt, prune, quantize, resample, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { buildProps, measureBody } from './character-props.mjs'
import { characterPack } from '../src/character-pack.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = join(root, 'assets-src/characters/quaternius')
const outDir = join(root, 'public', characterPack.baseUrl)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const parts = ['Head', 'Body', 'Legs', 'Feet']
const sources = new Map()

async function source(rig, outfit) {
  const key = `${rig}/${outfit}`
  if (!sources.has(key)) sources.set(key, await io.read(join(sourceDir, `${key}.gltf`)))
  return sources.get(key)
}

/** The outfit part a mesh node holds ("Casual2_Body" → "Body"); "Backpack" is an extra. */
function partOf(node) {
  const name = node.getName()
  if (name === 'Backpack') return 'Backpack'
  return parts.find((part) => name.endsWith('_' + part)) ?? null
}

const linear = (hex) => new THREE.Color(hex).toArray() // sRGB hex → linear (Color management on)

// --- Characters ---------------------------------------------------------------

async function buildCharacter(id, cast) {
  const base = await source(cast.rig, cast.outfit)
  // Copy the base file whole, then drop what is not wanted: easier than
  // rebuilding the skeleton and skin by hand.
  const doc = cloneDocument(base)
  const rootDoc = doc.getRoot()
  for (const animation of rootDoc.listAnimations()) disposeAnimation(animation)
  const scene = rootDoc.listScenes()[0]
  const armature = scene.listChildren()[0]
  const skin = rootDoc.listSkins()[0]

  // Swap in parts from other outfits on the same rig, then keep only the
  // four body parts (plus a backpack if asked for).
  for (const [part, outfit] of Object.entries(cast.parts ?? {})) {
    const donor = await source(cast.rig, outfit)
    const donorNode = donor.getRoot().listNodes().find((node) => node.getMesh() && partOf(node) === part)
    if (!donorNode) throw new Error(`${cast.rig}/${outfit} has no ${part}`)
    const copied = copyMesh(doc, donorNode.getMesh())
    const mine = armature.listChildren().find((node) => node.getMesh() && partOf(node) === part)
    if (mine) { mine.getMesh().dispose(); mine.setMesh(copied) }
    else armature.addChild(doc.createNode(donorNode.getName()).setMesh(copied).setSkin(skin))
  }
  for (const node of armature.listChildren()) {
    if (!node.getMesh()) continue
    const part = partOf(node)
    if (!part || (part === 'Backpack' && cast.backpack === false)) { node.getMesh().dispose(); node.dispose() }
  }

  // No textures: drop texture coordinates.
  for (const mesh of rootDoc.listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('TEXCOORD_0', null)

  // Student props, bound to the same skin and merged into the body below.
  const buffer = rootDoc.listBuffers()[0]
  if (cast.props?.length) {
    const joints = skin.listJoints().map((joint) => joint.getName())
    const ibm = skin.getInverseBindMatrices().getArray()
    const bones = new Map(joints.map((name, i) => [name, new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(ibm, i * 16).invert())]))
    const bodyNodes = armature.listChildren().filter((node) => ['Body', 'Legs'].includes(partOf(node)))
    const prims = bodyNodes.flatMap((node) => node.getMesh().listPrimitives())
    const points = Float32Array.from(prims.flatMap((prim) => [...prim.getAttribute('POSITION').getArray()]))
    const skinJoints = prims.flatMap((prim) => [...prim.getAttribute('JOINTS_0').getArray()])
    const skinWeights = prims.flatMap((prim) => [...prim.getAttribute('WEIGHTS_0').getArray()])
    // The skin weights of the body vertex nearest a point (torso only, not arms).
    const skinAt = ([x, y, z]) => {
      let best = -1, bestDistance = Infinity
      for (let i = 0; i < points.length / 3; i++) {
        if (Math.abs(points[i * 3]) > .2) continue
        const d = (points[i * 3] - x) ** 2 + (points[i * 3 + 1] - y) ** 2 + (points[i * 3 + 2] - z) ** 2
        if (d < bestDistance) { bestDistance = d; best = i }
      }
      return { joints: skinJoints.slice(best * 4, best * 4 + 4), weights: skinWeights.slice(best * 4, best * 4 + 4) }
    }
    const jointIndex = (name) => { const i = joints.indexOf(name); if (i < 0) throw new Error(`No bone ${name}`); return i }
    const body = measureBody(points, bones)
    if (process.env.DEBUG_PROPS) console.log(id, JSON.stringify({ ...body, bones: undefined }))
    const props = buildProps(cast.props, body, jointIndex, cast.propColors, skinAt)
    const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', props.positions)).setAttribute('NORMAL', accessor('VEC3', props.normals))
      .setAttribute('COLOR_0', accessor('VEC3', props.colors)).setAttribute('JOINTS_0', accessor('VEC4', props.joints))
      .setAttribute('WEIGHTS_0', accessor('VEC4', props.weights)).setIndices(accessor('SCALAR', props.indices))
    prim.setExtras({ props: true })
    armature.listChildren().find((node) => partOf(node) === 'Body').getMesh().addPrimitive(prim)
  }

  // Bake each material's colour (or the cast's override) into COLOR_0 and
  // share one plain material.
  const material = doc.createMaterial('Character').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(.85).setMetallicFactor(0)
  for (const mesh of rootDoc.listMeshes()) {
    const prims = mesh.listPrimitives()
    for (const prim of prims) {
      if (prim.getExtras().props) { prim.setMaterial(material); continue }
      const old = prim.getMaterial()
      const name = old?.getName() ?? ''
      const override = cast.colors?.[name] ?? cast.colors?.[name.replace(/[_\d]+$/, '')]
      const rgb = override ? linear(override) : (old?.getBaseColorFactor() ?? [1, 1, 1]).slice(0, 3)
      const count = prim.getAttribute('POSITION').getCount()
      const colors = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) colors.set(rgb, i * 3)
      prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(colors).setBuffer(buffer))
      prim.setMaterial(material)
    }
    if (prims.length > 1) {
      const joined = joinPrimitives(prims)
      for (const prim of prims) { mesh.removePrimitive(prim); prim.dispose() }
      mesh.addPrimitive(joined)
    }
  }
  for (const old of rootDoc.listMaterials()) if (old !== material) old.dispose()
  if (id !== characterPack.player) await addLod(id, cast, doc)

  await doc.transform(
    prune(),
    weld(),
    dedup(),
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeWeight: 8 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  )
  for (const node of rootDoc.listNodes()) node.setExtras({})
  scene.setName(id)
  await io.write(join(outDir, characterFile(id)), doc)
}

/** Copies a mesh (with its accessors and materials) from another document. */
function copyMesh(doc, mesh) {
  const buffer = doc.getRoot().listBuffers()[0]
  const out = doc.createMesh(mesh.getName())
  for (const prim of mesh.listPrimitives()) {
    const copy = doc.createPrimitive().setMode(prim.getMode())
    for (const semantic of prim.listSemantics()) {
      const a = prim.getAttribute(semantic)
      copy.setAttribute(semantic, doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice())
        .setNormalized(a.getNormalized()).setBuffer(buffer))
    }
    const indices = prim.getIndices()
    if (indices) copy.setIndices(doc.createAccessor().setType('SCALAR').setArray(indices.getArray().slice()).setBuffer(buffer))
    const m = prim.getMaterial()
    if (m) copy.setMaterial(doc.createMaterial(m.getName()).setBaseColorFactor(m.getBaseColorFactor()))
    out.addPrimitive(copy)
  }
  return out
}

const characterFile = (id) => `${id}.glb`

// --- Crowd level of detail -----------------------------------------------------

const lodDoc = new Document()
lodDoc.createBuffer()
const lodScene = lodDoc.createScene('Crowd looks')
const lodFrames = 6, lodTriangles = 800
let rigSpeeds = {}

/** Samples a clip at time t (linear keys, slerped rotations) onto the skeleton. */
function sampleClip(skeleton, animation, t) {
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion()
  for (const channel of animation.listChannels()) {
    const object = skeleton.objects.get(channel.getTargetNode())
    if (!object) continue
    const sampler = channel.getSampler(), times = sampler.getInput().getArray(), values = sampler.getOutput().getArray()
    let i = 0
    while (i < times.length - 2 && times[i + 1] < t) i++
    const f = times.length > 1 ? THREE.MathUtils.clamp((t - times[i]) / (times[i + 1] - times[i]), 0, 1) : 0
    const j = Math.min(i + 1, times.length - 1)
    const path = channel.getTargetPath()
    if (path === 'rotation') object.quaternion.copy(q.fromArray(values, i * 4).slerp(q2.fromArray(values, j * 4), f))
    else if (path === 'translation') object.position.fromArray(values, i * 3).lerp(new THREE.Vector3().fromArray(values, j * 3), f)
  }
  skeleton.top.updateMatrixWorld(true)
}

async function addLod(id, cast, doc) {
  const skin = doc.getRoot().listSkins()[0]
  const joints = skin.listJoints().map((joint) => joint.getName())
  const ibm = skin.getInverseBindMatrices().getArray()
  // Gather every part into one welded list (position + colour) for the simplifier.
  const keyOf = new Map(), pos = [], col = [], jnt = [], wgt = [], tri = []
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const P = prim.getAttribute('POSITION').getArray(), C = prim.getAttribute('COLOR_0').getArray()
    const J = prim.getAttribute('JOINTS_0').getArray(), W = prim.getAttribute('WEIGHTS_0').getArray()
    const remap = []
    for (let v = 0; v < P.length / 3; v++) {
      const key = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2], C[v * 3], C[v * 3 + 1], C[v * 3 + 2]].map((n) => n.toFixed(5)).join()
      if (!keyOf.has(key)) {
        keyOf.set(key, pos.length / 3)
        pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); col.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2])
        jnt.push(...J.slice(v * 4, v * 4 + 4)); wgt.push(...W.slice(v * 4, v * 4 + 4))
      }
      remap[v] = keyOf.get(key)
    }
    for (const index of prim.getIndices().getArray()) tri.push(remap[index])
  }
  const [simplified] = MeshoptSimplifier.simplify(Uint32Array.from(tri), Float32Array.from(pos), 3, lodTriangles * 3, .02, [])

  // Keep only the vertices the simplified triangles use.
  const used = new Map(), order = []
  const indices = Uint16Array.from(simplified, (index) => {
    if (!used.has(index)) { used.set(index, order.length); order.push(index) }
    return used.get(index)
  })

  // Skin those vertices for each frame: six through the walk cycle, idle, then riding.
  // No normals: GLTFLoader shades a mesh without them flat, as the pack is.
  const animSource = await source(cast.rig, characterPack.animationSource[cast.rig])
  const skeleton = skeletonOf(animSource)
  const clip = (name) => animSource.getRoot().listAnimations().find((a) => a.getName() === name)
  const walk = clip('Walk'), idle = clip('Idle_Neutral')
  const duration = walk.listSamplers()[0].getInput().getMax([])[0]
  const frames = []
  const matrices = joints.map(() => new THREE.Matrix4()), bind = joints.map((_, i) => new THREE.Matrix4().fromArray(ibm, i * 16))
  const v = new THREE.Vector3(), out = new THREE.Vector3(), acc = new THREE.Vector3()
  for (let f = 0; f <= lodFrames + 1; f++) {
    if (f < lodFrames) sampleClip(skeleton, walk, duration * f / lodFrames)
    else sampleClip(skeleton, idle, 0)
    if (f > lodFrames) ridePose(skeleton)
    joints.forEach((name, i) => matrices[i].multiplyMatrices(skeleton.byName.get(name).matrixWorld, bind[i]))
    const positions = new Float32Array(order.length * 3)
    order.forEach((index, k) => {
      v.fromArray(pos, index * 3)
      acc.set(0, 0, 0)
      for (let w = 0; w < 4; w++) {
        const weight = wgt[index * 4 + w]
        if (weight) acc.addScaledVector(out.copy(v).applyMatrix4(matrices[jnt[index * 4 + w]]), weight)
      }
      acc.toArray(positions, k * 3)
    })
    frames.push(positions)
  }
  const colors = new Float32Array(order.length * 3)
  order.forEach((index, k) => colors.set(col.slice(index * 3, index * 3 + 3), k * 3))

  const buffer = lodDoc.getRoot().listBuffers()[0]
  const accessor = (array, type = 'VEC3') => lodDoc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  const prim = lodDoc.createPrimitive().setAttribute('POSITION', accessor(frames[0])).setAttribute('COLOR_0', accessor(colors))
    .setIndices(accessor(indices, 'SCALAR'))
  for (const frame of frames.slice(1))
    prim.addTarget(lodDoc.createPrimitiveTarget().setAttribute('POSITION', accessor(frame.map((value, i) => value - frames[0][i]))))
  const mesh = lodDoc.createMesh(id).addPrimitive(prim).setWeights(new Array(lodFrames + 1).fill(0))
  const material = lodDoc.getRoot().listMaterials()[0] ?? lodDoc.createMaterial('Crowd').setRoughnessFactor(.85).setMetallicFactor(0)
  prim.setMaterial(material)
  // A full walk cycle covers this many metres at the rig's authored speed.
  const cycle = +(rigSpeeds[cast.rig].walk * duration).toFixed(3)
  lodScene.addChild(lodDoc.createNode(id).setMesh(mesh).setExtras({ frames: lodFrames, cycle }))
}

/** Disposes an animation with its samplers, so prune can drop their data. */
function disposeAnimation(animation) {
  for (const channel of animation.listChannels()) channel.dispose()
  for (const sampler of animation.listSamplers()) sampler.dispose()
  animation.dispose()
}

// --- Animations ---------------------------------------------------------------

/** A three.js copy of the skeleton, to pose bones in world space. */
function skeletonOf(doc) {
  const objects = new Map()
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh()) continue
    const object = new THREE.Object3D()
    object.name = node.getName()
    object.position.fromArray(node.getTranslation())
    object.quaternion.fromArray(node.getRotation())
    object.scale.fromArray(node.getScale())
    objects.set(node, object)
  }
  for (const [node, object] of objects)
    for (const child of node.listChildren()) if (objects.has(child)) object.add(objects.get(child))
  const top = objects.get(doc.getRoot().listScenes()[0].listChildren()[0])
  const byName = new Map([...objects.values()].map((object) => [object.name, object]))
  return { top, objects, byName }
}

/** Sets the skeleton to a clip's first frame. */
function applyFirstFrame(skeleton, animation) {
  for (const channel of animation.listChannels()) {
    const object = skeleton.objects.get(channel.getTargetNode())
    const values = channel.getSampler().getOutput().getArray()
    const path = channel.getTargetPath()
    if (path === 'rotation') object.quaternion.fromArray(values, 0)
    else if (path === 'translation') object.position.fromArray(values, 0)
  }
  skeleton.top.updateMatrixWorld(true)
}

const v = (x, y, z) => new THREE.Vector3(x, y, z).normalize()
const worldPos = (o) => o.getWorldPosition(new THREE.Vector3())
const worldQuat = (o) => o.getWorldQuaternion(new THREE.Quaternion())

/** Turns a bone so that its local direction `local` points along world `target`. */
function aim(bone, local, target) {
  const q = worldQuat(bone)
  const current = local.clone().applyQuaternion(q).normalize()
  const turned = new THREE.Quaternion().setFromUnitVectors(current, target).multiply(q)
  const parent = worldQuat(bone.parent).invert()
  bone.quaternion.copy(parent.multiply(turned))
  bone.updateMatrixWorld(true)
}

/** Rotates a bone about a world axis (radians), keeping its children attached. */
function turn(bone, axis, angle) {
  const q = worldQuat(bone)
  const turned = new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(q)
  bone.quaternion.copy(worldQuat(bone.parent).invert().multiply(turned))
  bone.updateMatrixWorld(true)
}

/** A bone's local direction towards a world point. */
function localTowards(bone, point) {
  return point.clone().sub(worldPos(bone)).applyQuaternion(worldQuat(bone).invert()).normalize()
}

/** Moves an IK target (a child of Root) to a world point, keeping its world rotation. */
function placeTarget(target, point, rotation = worldQuat(target)) {
  target.position.copy(target.parent.worldToLocal(point.clone()))
  target.quaternion.copy(worldQuat(target.parent).invert().multiply(rotation))
  target.updateMatrixWorld(true)
}

function legChain(s, side) {
  const upper = s.byName.get(`UpperLeg.${side}`), lower = s.byName.get(`LowerLeg.${side}`), foot = s.byName.get(`Foot.${side}`)
  const sign = Math.sign(worldPos(upper).x) || 1
  return { upper, lower, foot, sign, upperDir: localTowards(upper, worldPos(lower)), lowerDir: localTowards(lower, worldPos(foot)),
    thigh: worldPos(upper).distanceTo(worldPos(lower)), shin: worldPos(lower).distanceTo(worldPos(foot)) }
}
function armChain(s, side) {
  const upper = s.byName.get(`UpperArm.${side}`), lower = s.byName.get(`LowerArm.${side}`), wrist = s.byName.get(`Wrist.${side}`)
  const sign = Math.sign(worldPos(upper).x) || 1
  return { upper, lower, wrist, sign, upperDir: localTowards(upper, worldPos(lower)), lowerDir: localTowards(lower, worldPos(wrist)) }
}

/** Seated on a bench: hips lowered, thighs forward, shins down, hands on the knees. */
function sitPose(s) {
  const legs = ['L', 'R'].map((side) => legChain(s, side))
  const arms = ['L', 'R'].map((side) => armChain(s, side))
  const body = s.byName.get('Body')
  // The walker puts a seated figure's origin 0.6 m below the seat; the hip
  // joints sit about 0.08 m above the seat surface.
  const hipTarget = .68
  const hipNow = worldPos(legs[0].upper).y
  body.position.y -= hipNow - hipTarget
  body.updateMatrixWorld(true)
  turn(s.byName.get('Abdomen'), new THREE.Vector3(1, 0, 0), .08)
  for (const leg of legs) {
    const footRotation = worldQuat(leg.foot)
    aim(leg.upper, leg.upperDir, v(leg.sign * .1, -.1, 1))
    const knee = worldPos(leg.lower)
    const ankle = knee.clone().add(v(leg.sign * .03, -1, .12).multiplyScalar(leg.shin))
    aim(leg.lower, leg.lowerDir, ankle.clone().sub(knee).normalize())
    placeTarget(leg.foot, ankle, footRotation)
  }
  for (const arm of arms) {
    aim(arm.upper, arm.upperDir, v(arm.sign * .1, -.95, .3))
    aim(arm.lower, arm.lowerDir, v(arm.sign * .02, -.75, 1))
  }
}

// Where a rider sits on the walk-mode motorbike (actors.js motorbike), in the
// bike's frame, which is also the rider figure's: seat top 0.855 m at z -0.3,
// handlebar grips at x ±0.33, y 1.02, z 0.5, footrests at x ±0.21, y 0.47.
const bikeSeat = { hip: new THREE.Vector3(0, .935, -.2), grip: new THREE.Vector3(.31, 1.03, .47), rest: new THREE.Vector3(.2, .5, .14) }

/** Where the middle joint of a two-bone limb goes, bending towards `hint`; and the reachable end. */
function bend(start, end, a, b, hint) {
  const toEnd = end.clone().sub(start), d = THREE.MathUtils.clamp(toEnd.length(), .01, a + b - .002)
  const dir = toEnd.normalize()
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along))
  const side = hint.clone().addScaledVector(dir, -hint.dot(dir)).normalize()
  return { joint: start.clone().addScaledVector(dir, along).addScaledVector(side, out), end: start.clone().addScaledVector(dir, d) }
}

/** Astride a motorbike: on the seat, leaning in, hands on the grips, feet on the rests. */
function ridePose(s) {
  const legs = ['L', 'R'].map((side) => legChain(s, side))
  const arms = ['L', 'R'].map((side) => armChain(s, side))
  const body = s.byName.get('Body')
  const hips = worldPos(legs[0].upper).add(worldPos(legs[1].upper)).multiplyScalar(.5)
  body.position.add(body.parent.worldToLocal(bikeSeat.hip.clone()).sub(body.parent.worldToLocal(hips)))
  body.updateMatrixWorld(true)
  turn(s.byName.get('Abdomen'), new THREE.Vector3(1, 0, 0), .2)
  turn(s.byName.get('Chest'), new THREE.Vector3(1, 0, 0), .12)
  turn(s.byName.get('Head'), new THREE.Vector3(1, 0, 0), -.2)
  for (const leg of legs) {
    const footRotation = worldQuat(leg.foot), hip = worldPos(leg.upper)
    const { joint: knee, end: ankle } = bend(hip, bikeSeat.rest.clone().setX(leg.sign * bikeSeat.rest.x), leg.thigh, leg.shin, v(leg.sign * .3, .4, 1))
    aim(leg.upper, leg.upperDir, knee.clone().sub(hip).normalize())
    aim(leg.lower, leg.lowerDir, ankle.clone().sub(knee).normalize())
    placeTarget(leg.foot, ankle, footRotation)
  }
  for (const arm of arms) {
    const shoulder = worldPos(arm.upper), elbow = worldPos(arm.lower), wrist = worldPos(arm.wrist)
    const { joint, end } = bend(shoulder, bikeSeat.grip.clone().setX(arm.sign * bikeSeat.grip.x), shoulder.distanceTo(elbow), elbow.distanceTo(wrist), v(arm.sign, -1, -.3))
    aim(arm.upper, arm.upperDir, joint.clone().sub(shoulder).normalize())
    aim(arm.lower, arm.lowerDir, end.clone().sub(joint).normalize())
  }
}

/** Holding a book in both hands and looking down at it (walk-character.js adds the book). */
function readPose(s) {
  for (const arm of ['L', 'R'].map((side) => armChain(s, side))) {
    aim(arm.upper, arm.upperDir, v(arm.sign * .2, -1, .22))
    aim(arm.lower, arm.lowerDir, v(-arm.sign * .22, .12, 1))
  }
  turn(s.byName.get('Neck'), new THREE.Vector3(1, 0, 0), .2)
  turn(s.byName.get('Head'), new THREE.Vector3(1, 0, 0), .25)
}

/** Writes the skeleton's current pose as keyframes at the given times. */
function poseChannels(doc, animation, skeleton, times, poseAt) {
  const buffer = doc.getRoot().listBuffers()[0]
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer)
  const frames = times.map((t, i) => { poseAt(i); return new Map([...skeleton.objects].map(([n, o]) => [n, [o.quaternion.toArray(), o.position.toArray()]])) })
  for (const [node, object] of skeleton.objects) {
    if (object === skeleton.top || node.getName() === 'Root') continue
    for (const [path, index, size] of [['rotation', 0, 4], ['translation', 1, 3]]) {
      const out = new Float32Array(times.length * size)
      frames.forEach((frame, i) => out.set(frame.get(node)[index], i * size))
      const sampler = doc.createAnimationSampler().setInput(input).setInterpolation('LINEAR')
        .setOutput(doc.createAccessor().setType(size === 4 ? 'VEC4' : 'VEC3').setArray(out).setBuffer(buffer))
      animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler))
    }
  }
}

async function buildAnimations(rig, outfit) {
  const doc = cloneDocument(await source(rig, outfit))
  const r = doc.getRoot()
  for (const node of r.listNodes()) if (node.getMesh()) { node.getMesh().dispose(); node.dispose() }
  for (const skin of r.listSkins()) skin.dispose()
  const keep = { Idle_Neutral: 'idle', Walk: 'walk', Run: 'sprint' }
  const idle = r.listAnimations().find((a) => a.getName() === 'Idle_Neutral')
  const speeds = {}
  for (const animation of r.listAnimations()) {
    const name = keep[animation.getName()]
    if (!name) continue
    animation.setName(name)
    // Root holds no motion worth keeping; scale never changes.
    for (const channel of animation.listChannels())
      if (channel.getTargetNode().getName() === 'Root' || channel.getTargetPath() === 'scale') { channel.getSampler().dispose(); channel.dispose() }
    // Ground speed at time scale 1: a planted foot slides back by the stride
    // over half the cycle.
    const foot = animation.listChannels().find((c) => c.getTargetNode().getName() === 'Foot.L' && c.getTargetPath() === 'translation')
    if (foot && name !== 'idle') {
      const z = [...foot.getSampler().getOutput().getArray()].filter((_, i) => i % 3 === 2)
      const duration = foot.getSampler().getInput().getMax([])[0]
      speeds[name] = +(2 * (Math.max(...z) - Math.min(...z)) / duration).toFixed(2)
    }
  }

  const skeleton = skeletonOf(doc)
  const reset = () => applyFirstFrame(skeleton, idle)
  const pose = (name, times, poseAt) => poseChannels(doc, doc.createAnimation(name), skeleton, times, (i) => { reset(); poseAt(i) })
  pose('sit', [0, .4], () => sitPose(skeleton))
  pose('holding-both', [0, .4], () => readPose(skeleton))
  pose('ride', [0, .4], () => ridePose(skeleton))
  const nods = [0, .26, .05, .18, 0]
  pose('emote-yes', [0, .17, .33, .5, .67], (i) => turn(skeleton.byName.get('Head'), new THREE.Vector3(1, 0, 0), nods[i]))
  for (const animation of r.listAnimations()) if (![...Object.values(keep), 'sit', 'holding-both', 'ride', 'emote-yes'].includes(animation.getName())) disposeAnimation(animation)

  await doc.transform(resample({ tolerance: 1e-4 }), prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  await io.write(join(outDir, animationFile(rig)), doc)
  return speeds
}
const animationFile = (rig) => `anim-${rig}.glb`

// --- Main ---------------------------------------------------------------------

mkdirSync(outDir, { recursive: true })
await MeshoptEncoder.ready
await MeshoptSimplifier.ready
const speeds = {}
for (const [rig, outfit] of Object.entries(characterPack.animationSource)) speeds[rig] = await buildAnimations(rig, outfit)
rigSpeeds = speeds
for (const [id, cast] of Object.entries(characterPack.cast)) await buildCharacter(id, cast)
await lodDoc.transform(dedup(), quantize({ quantizePosition: 12, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
await io.write(join(outDir, 'crowd-lod.glb'), lodDoc)
copyFileSync(join(sourceDir, 'License.txt'), join(root, 'public', characterPack.licenseFile))
console.log('Ground speeds (m/s at time scale 1):', JSON.stringify(speeds))
