// Measure longitudinal foot slip in the shipped rigs, in a flat, straight walk.
// No GPU or source character pack required. The ankle is the rig's Foot bone.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { animationFile, characterFile } from '../src/character-pack.js'
import { createAnimatedCharacter } from '../src/walk-character.js'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(file) {
  const bytes = await readFile(new URL('../public/' + file, import.meta.url))
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}

function sample(character, speed, sprinting) {
  const dt = 1 / 120, contact = new Vector3(), spans = []
  const feet = ['FootL', 'FootR'].map(name => ({ bone: character.group.getObjectByName(name), planted: false }))
  for (let i = 0; spans.length < 40 && i < 3600; i++) {
    character.setPose({ x: 0, y: 0, z: i * dt * speed }, 0)
    character.update(dt, { speed, sprinting })
    if (i < 120) continue // let the start blend finish
    for (const foot of feet) {
      foot.bone.getWorldPosition(contact)
      // These rigs bottom out at 22 mm. Track the flat part of each stance
      // until the heel lifts. Discard the first, potentially partial stance.
      if (contact.y <= .04) {
        if (!foot.planted) foot.min = foot.max = contact.z
        foot.min = Math.min(foot.min, contact.z)
        foot.max = Math.max(foot.max, contact.z)
        foot.planted = true
      } else {
        if (foot.planted && foot.ready) spans.push(foot.max - foot.min)
        foot.planted = false
        foot.ready = true
      }
    }
  }
  assert.equal(spans.length, 40, 'Expected 20 complete strides')
  spans.sort((a, b) => a - b)
  const median = (spans[19] + spans[20]) / 2
  return { speed, clip: character.clip, 'median cm': +(median * 100).toFixed(2), 'max cm': +(spans.at(-1) * 100).toFixed(2) }
}

const rows = []
for (const [rig, id] of [['men', 'player'], ['women', 'aisha']]) {
  const { scene } = await load(characterFile(id))
  const { animations } = await load(animationFile(rig))
  const character = createAnimatedCharacter({ scene, animations, rig })
  for (const speed of [1.3, 2.75, 4.7]) rows.push({ rig, ...sample(character, speed, speed > 4) })
  character.dispose()
}
console.table(rows)

for (const row of rows) assert.ok(row['median cm'] <= 5, row.rig + ' at ' + row.speed + ' m/s exceeded 5 cm')
