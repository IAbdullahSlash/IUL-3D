import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { modelSourceHash } from '../scripts/model-source-hash.mjs'

const modelPath = new URL('../public/models/integral-university-phase-1.glb', import.meta.url)

function readGlbJson(bytes) {
  assert.equal(bytes.toString('utf8', 0, 4), 'glTF', 'the model file is a binary glTF')
  const length = bytes.readUInt32LE(12)
  assert.equal(bytes.toString('utf8', 16, 20), 'JSON')
  return JSON.parse(bytes.subarray(20, 20 + length))
}

test('the downloadable campus model matches the current sources', () => {
  const extras = readGlbJson(readFileSync(modelPath)).scenes[0].extras ?? {}
  assert.equal(extras.sourceHash, modelSourceHash(),
    'public/models/integral-university-phase-1.glb is out of date. Run `npm run export:model` and commit the file.')
})

test('the downloadable campus model keeps its landmarks and activity', () => {
  const json = readGlbJson(readFileSync(modelPath))
  const names = new Set(json.nodes.map((node) => node.name))
  for (const name of ['Central Library · Block C', 'Integral Hospital · Block H', 'Students', 'Traffic'])
    assert.ok(names.has(name), `${name} is in the model`)
  assert.ok(json.extensionsUsed.includes('EXT_mesh_gpu_instancing'))
})
