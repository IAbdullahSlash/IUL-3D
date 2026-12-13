import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { Matrix4, Scene } from 'three'
import { batchActors, student } from '../src/actors.js'
import { animationFile, characterFile, characterIds, characterPack, characterRig, figureLodFile } from '../src/character-pack.js'
import { createFigureBatch } from '../src/crowd-figures.js'
import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from 'three'
import { campusNpcs } from '../src/campus-npcs.js'
import { clipTimeScale, locomotionClip } from '../src/walk-character.js'
import { qualityProfile } from '../src/walk-quality.js'

const publicFile = (path) => new URL(`../public/${path}`, import.meta.url)
function glbJson(path) {
  const buffer = readFileSync(publicFile(path))
  return JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString('utf8'))
}

test('every character the walk uses ships with its rig clips, a modest mesh and its licence', () => {
  assert.ok(existsSync(publicFile(characterPack.licenseFile)), 'licence file')
  assert.match(readFileSync(publicFile(characterPack.licenseFile), 'utf8'), /CC0 1\.0/)
  let bytes = 0
  const rigs = new Set(characterIds.map(characterRig))
  for (const rig of rigs) {
    const json = glbJson(animationFile(rig))
    bytes += statSync(publicFile(animationFile(rig))).size
    for (const clip of Object.keys(characterPack.clips))
      assert.ok(json.animations.some((animation) => animation.name === clip), `${rig} rig has ${clip}`)
  }
  for (const id of characterIds) {
    const json = glbJson(characterFile(id))
    bytes += statSync(publicFile(characterFile(id))).size
    assert.ok(json.skins?.length >= 1, `${id} is skinned`)
    assert.ok(!json.images?.length, `${id} needs no textures`)
    const triangles = json.meshes.flatMap((mesh) => mesh.primitives).reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0)
    assert.ok(triangles > 2000 && triangles <= characterPack.maxTrianglesPerModel, `${id} has ${triangles} triangles`)
    assert.ok(json.meshes.every((mesh) => mesh.primitives.length === 1), `${id} draws each part in one call`)
  }
  assert.ok(bytes < 2.5e6, `character download stays under 2.5 MB (${bytes} bytes)`)
})

test('the crowd ships its student looks and their instanced walk-cycle figures', () => {
  let bytes = statSync(publicFile(figureLodFile)).size
  for (const id of characterPack.crowd) {
    assert.ok(characterPack.cast[id], `${id} is cast`)
    bytes += statSync(publicFile(characterFile(id))).size
  }
  const json = glbJson(figureLodFile)
  const looks = new Map(json.nodes.filter((node) => node.mesh !== undefined).map((node) => [node.name, node]))
  for (const id of [...characterPack.crowd, ...Object.values(characterPack.npcs)]) {
    const node = looks.get(id)
    assert.ok(node, `${id} has a distant figure`)
    assert.equal(node.extras.frames, 6)
    const prim = json.meshes[node.mesh].primitives[0]
    assert.equal(prim.targets.length, 7, 'five more walk frames, an idle pose and a riding pose')
    assert.ok(json.accessors[prim.indices].count / 3 <= 900, `${id} distant figure stays light`)
  }
  assert.ok(bytes < 2e6, `crowd download stays under 2 MB (${bytes} bytes)`)
})

test('every cast member carries student props', () => {
  for (const [id, cast] of Object.entries(characterPack.cast)) assert.ok(cast.props?.length, `${id} has props`)
})

test('instanced student figures walk by distance, idle when still, ride and hide for stand-ins', () => {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
  geometry.morphAttributes.position = Array.from({ length: 7 }, () => new BufferAttribute(new Float32Array(9), 3))
  geometry.morphTargetsRelative = true
  const fresh = createFigureBatch(new Scene(), [{ x: 0, z: 0, yaw: 0, look: 'a' }], new Map([['a', { geometry, material: new MeshStandardMaterial(), matrix: new Matrix4(), frames: 6, cycle: 1 }]]))
  assert.ok(fresh.group.children[0].morphTexture, 'drawable before its first update')
  fresh.dispose()
  const looks = new Map([['a', { geometry, material: new MeshStandardMaterial(), matrix: new Matrix4(), frames: 6, cycle: 1.2 }]])
  const walker = { x: 0, z: 0, yaw: 0, look: 'a' }, still = { x: 5, z: 0, yaw: 0, look: 'a' }, rider = { x: 9, z: 0, yaw: 0, look: 'a', ride: true }
  const scene = new Scene()
  const batch = createFigureBatch(scene, [walker, still, rider], looks)
  for (let i = 0; i <= 30; i++) { walker.z = rider.z = i * .04; batch.update(i / 30, () => {}) }
  const mesh = batch.group.children[0]
  const weights = (index) => Array.from(mesh.morphTexture.source.data.data.slice(index * 8 + 1, index * 8 + 8))
  assert.ok(weights(0)[5] < .01, 'a walking figure leaves the idle pose')
  assert.ok(Math.abs(weights(0).reduce((a, b) => a + b, 0) - 1) < .5, 'blends at most two frames')
  assert.ok(weights(1)[5] > .99, 'a still figure stands idle')
  assert.deepEqual(weights(2), [0, 0, 0, 0, 0, 0, 1], 'a rider keeps the riding pose while its bike moves')
  still.hidden = true
  batch.update(2, () => {})
  const matrix = new Matrix4()
  mesh.getMatrixAt(1, matrix)
  assert.ok(matrix.elements.slice(0, 11).every((value) => value === 0), 'hidden figure collapses')
  batch.dispose()
})

test('each campus NPC has a model assigned', () => {
  for (const npc of campusNpcs) assert.ok(characterPack.npcs[npc.id], `${npc.id} has a character`)
})

test('locomotion switches clips with hysteresis and keeps feet in step', () => {
  assert.equal(locomotionClip(.3, 'idle'), 'idle', 'a slow drift stays idle')
  assert.equal(locomotionClip(.5, 'idle'), 'walk')
  assert.equal(locomotionClip(.3, 'walk'), 'walk', 'slowing past the start threshold keeps walking')
  assert.equal(locomotionClip(.1, 'walk'), 'idle')
  assert.equal(locomotionClip(4.5, 'walk', true), 'sprint')
  assert.equal(locomotionClip(4.5, 'walk', false), 'walk', 'fast without sprinting is a brisk walk')
  assert.equal(clipTimeScale('walk', characterPack.clips.walk), 1)
  assert.equal(clipTimeScale('walk', 10), 1.8)
  assert.equal(clipTimeScale('idle', 3), 1)
  assert.equal(clipTimeScale('walk', characterPack.clipSpeeds.women.walk, 'women'), 1, 'each rig keeps its own stride')
})

test('a figure drawn by an animated character collapses in the crowd batch', () => {
  const scene = new Scene()
  const actor = { parts: student(3), x: 1, z: 2, yaw: 0, swing: 0, bob: 0, locate() {} }
  const batch = batchActors(scene, [actor])
  actor.hidden = true
  batch.update(0, () => {})
  const matrix = new Matrix4()
  for (const mesh of batch.group.children) {
    mesh.getMatrixAt(0, matrix)
    assert.ok(matrix.elements.slice(0, 11).every((value) => value === 0), 'scaled to nothing')
  }
  batch.dispose()
})

test('graphics tiers set how many NPCs are animated', () => {
  assert.equal(qualityProfile('low', 2).animatedNpcs, 2)
  assert.equal(qualityProfile('standard', 2).animatedNpcs, 6)
  assert.equal(qualityProfile('high', 0).animatedNpcs, 8)
})

test('the same distance advances both rigs through the same fraction of a stride', () => {
  for (const [clip, metres, men, women] of [['walk', 1.8, 4 / 3, 5 / 3], ['sprint', 2.38, .8, 1]]) {
    for (const [rig, duration] of [['men', men], ['women', women]]) {
      for (const speed of [.55, 1.3, 2.75, clip === 'walk' ? 3.3 : 5.64]) {
        const rate = clipTimeScale(clip, speed, rig, duration)
        assert.ok(Math.abs(metres * rate / duration - speed) < 1e-6)
      }
    }
  }
})
