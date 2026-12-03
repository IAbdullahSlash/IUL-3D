import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { Matrix4, Scene } from 'three'
import { batchActors, student } from '../src/actors.js'
import { characterFile, characterIds, characterPack } from '../src/character-pack.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { clipTimeScale, locomotionClip } from '../src/walk-character.js'
import { qualityProfile } from '../src/walk-quality.js'

const publicFile = (path) => new URL(`../public/${path}`, import.meta.url)
function glbJson(path) {
  const buffer = readFileSync(publicFile(path))
  return JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString('utf8'))
}

test('every character model the walk uses ships with its texture, clips and licence', () => {
  assert.ok(existsSync(publicFile(characterPack.licenseFile)), 'licence file')
  assert.match(readFileSync(publicFile(characterPack.licenseFile), 'utf8'), /Creative Commons Zero/)
  let bytes = 0
  for (const id of characterIds) {
    const json = glbJson(characterFile(id))
    bytes += statSync(publicFile(characterFile(id))).size
    for (const clip of Object.keys(characterPack.clips))
      assert.ok(json.animations.some((animation) => animation.name === clip), `${id} has ${clip}`)
    const triangles = json.meshes.flatMap((mesh) => mesh.primitives).reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0)
    assert.equal(triangles, characterPack.trianglesPerModel)
    for (const image of json.images) {
      assert.ok(existsSync(publicFile(characterPack.baseUrl + image.uri)), `${id} texture ${image.uri}`)
      bytes += statSync(publicFile(characterPack.baseUrl + image.uri)).size
    }
  }
  assert.ok(bytes < 2e6, `character download stays under 2 MB (${bytes} bytes)`)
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
