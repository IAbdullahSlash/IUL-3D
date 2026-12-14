import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { animationFile, characterFile, characterRig } from '../src/character-pack.js'
import { createAnimatedCharacter } from '../src/walk-character.js'
import { chooseActivity, createNpcSimulation } from '../src/walk-npcs.js'

const snap = ([x, z]) => ({ x, y: 0, z })

test('Block D partners take turns, include a visitor, then resume their exchange', () => {
  const sim = createNpcSimulation(campusNpcs.filter(n => n.partner), { snap })
  const a = sim.byId.get('imran'), b = sim.byId.get('zoya')
  const visitor = { x: a.x, y: 0, z: a.z + 2 }
  function watch() {
    const cues = []
    for (let i = 0; i < 80; i++) {
      sim.update(.1, visitor)
      assert.ok(!(a.gesture && b.gesture))
      const cue = a.gesture ? 'a ' + a.gesture : b.gesture ? 'b ' + b.gesture : null
      if (cue && cues.at(-1) !== cue) cues.push(cue)
    }
    return cues
  }
  for (let i = 0; i < 80; i++) sim.update(.1, visitor)
  const sequence = ['a explain', 'b nod', 'b explain', 'a nod']
  assert.deepEqual(watch(), sequence)
  sim.beginConversation(b.id)
  assert.deepEqual(watch(), ['b explain', 'b nod', 'b explain'])
  assert.ok(Math.cos(a.yaw) > .99, 'Imran turns to the visitor')
  sim.endConversation(b.id)
  assert.deepEqual(watch(), sequence)
  for (let i = 0; i < 80; i++) {
    sim.update(.1, visitor, { escortsOnly: true })
    assert.equal(a.gesture, null)
    assert.equal(b.gesture, null)
  }
})

test('the daily routine applies at its designated stop and leaves other stops free', () => {
  const sim = createNpcSimulation(campusNpcs, { snap })
  for (const [id, stop, hour, state, roll] of [
    ['rohan', 1, 16, 'read', .01], ['aisha', 0, 9, 'wait', .99], ['kabir', 0, 12, 'wait', .99],
  ]) {
    const npc = sim.byId.get(id)
    npc.stop = stop
    assert.equal(chooseActivity(npc, () => roll, hour).state, state)
    npc.stop = 1 - stop
    assert.notEqual(chooseActivity(npc, () => roll, hour).state, state)
  }
})

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(path) {
  const bytes = await readFile(new URL('../public/' + path, import.meta.url))
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}

for (const id of ['imran', 'zoya']) {
  test(id + ' gestures with one hand and can return to reading or walking', async t => {
    const rig = characterRig(id)
    const { scene } = await load(characterFile(id))
    const { animations } = await load(animationFile(rig))
    const actor = createAnimatedCharacter({ scene, animations, rig })
    t.after(() => actor.dispose())
    const advance = options => {
      for (let i = 0; i < 30; i++) actor.update(1 / 60, options)
    }
    const at = bone => actor.group.getObjectByName(bone).getWorldPosition(new Vector3())
    advance({ activity: 'idle' })
    const left = at('WristL'), right = at('WristR')
    advance({ activity: 'talk', gesture: 'explain' })
    assert.equal(actor.clip, 'explain')
    assert.ok(at('WristR').y - right.y > .15 && at('WristR').z - right.z > .15)
    assert.ok(at('WristL').distanceTo(left) < .04)
    assert.equal(actor.group.getObjectByName('Book').visible, false)
    advance({ activity: 'talk', gesture: 'nod' })
    assert.equal(actor.clip, 'emote-yes')
    advance({ activity: 'read' })
    assert.equal(actor.group.getObjectByName('Book').visible, true)
    advance({ speed: 2.75, activity: 'talk', gesture: 'explain' })
    assert.equal(actor.clip, 'walk')
    assert.equal(actor.group.getObjectByName('Book').visible, false)
  })
}
