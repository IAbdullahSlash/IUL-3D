import test from 'node:test'
import assert from 'node:assert/strict'
import { campusNpcs } from '../src/campus-npcs.js'
import { outings, createWalkJournal } from '../src/walk-journal.js'
import { getRoute } from '../src/places.js'
import { characterPack, characterRig, walkOutfits } from '../src/character-pack.js'
import { createWalkAudio } from '../src/walk-audio.js'

const device = () => {
  let value = null
  return { getItem: () => value, setItem: (_, text) => { value = text }, removeItem: () => { value = null } }
}

test('each voluntary walk has two routable stops and two distinct check-ins', () => {
  for (const outing of outings) {
    const storage = device(), journal = createWalkJournal(() => storage)
    const host = campusNpcs.find(npc => npc.id === outing.host)
    const [first, last] = outing.stops
    assert.ok(getRoute(host.place, first))
    assert.ok(getRoute(first, last))
    assert.equal(new Set(outing.notes).size, 2)
    assert.equal(journal.started(outing), false)
    journal.start(outing)
    assert.ok(journal.started(outing))
    assert.equal(journal.arrive(outing, last), false)
    assert.ok(journal.arrive(outing, first))
    assert.equal(journal.arrive(outing, first), false)
    assert.equal(journal.progress(outing), 1)
    assert.ok(journal.arrive(outing, last))
    assert.equal(journal.progress(outing), 2)
    assert.equal(storage.getItem(), null)
  }
})

test('opt-in stores known IDs, restores progress without starting guidance and resets', () => {
  const storage = device(), start = () => createWalkJournal(() => storage)
  const journal = start(), activity = outings[1]
  journal.meetAisha()
  journal.start(activity)
  journal.arrive(activity, activity.stops[0])
  assert.equal(start().metAisha, false)
  assert.ok(journal.remember(true))
  assert.deepEqual(JSON.parse(storage.getItem()), ['met-aisha', 'sana', 'sana/library'])
  const restored = start()
  assert.ok(restored.metAisha && restored.saved)
  assert.equal(restored.progress(activity), 1)
  assert.ok(restored.remember(false))
  assert.equal(storage.getItem(), null)
  assert.ok(restored.metAisha)
  restored.reset()
  assert.equal(restored.progress(activity), 0)
  assert.equal(restored.metAisha, false)
})

test('storage denial, corrupt progress and silent audio preserve the activity', () => {
  const journal = createWalkJournal(() => { throw Error('denied') })
  assert.equal(journal.remember(true), false)
  journal.start(outings[0])
  assert.ok(journal.started(outings[0]))
  assert.ok(!journal.saved)
  const storage = device()
  for (const value of ['{}', '{', '["fake",null,"sana/garden"]']) {
    storage.setItem('', value)
    assert.equal(createWalkJournal(() => storage).progress(outings[1]), 0)
  }
  assert.doesNotThrow(() => createWalkAudio([], null).checkIn())
})

test('both rigs have backpack choices using the existing animation sets', () => {
  const rigs = new Set()
  for (const { id } of walkOutfits) {
    assert.ok(id === characterPack.player || characterPack.crowd.includes(id))
    if (characterPack.cast[id].props.includes('backpack')) rigs.add(characterRig(id))
  }
  assert.deepEqual([...rigs].sort(), ['men', 'women'])
})

test('restored progress with a gap does not skip a stop', () => {
  // Reproduction from the Codex review: a saved lawn check-in without the library.
  const store = new Map([['iul.walk.journal.v1', JSON.stringify(['sana', 'sana/garden'])]])
  const storage = () => ({ getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) })
  const journal = createWalkJournal(storage)
  const reading = outings.find(o => o.host === 'sana')
  assert.equal(journal.progress(reading), 0)
  assert.ok(journal.arrive(reading, 'library'))
  assert.equal(journal.progress(reading), 1, 'the lawn still needs a visit')
  assert.ok(journal.arrive(reading, 'garden'))
  assert.equal(journal.progress(reading), 2)
})

test('check-ins for an activity that was never started are not restored', () => {
  const store = new Map([['iul.walk.journal.v1', JSON.stringify(['sana/library'])]])
  const storage = () => ({ getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) })
  const journal = createWalkJournal(storage)
  const reading = outings.find(o => o.host === 'sana')
  assert.equal(journal.started(reading), false)
  assert.equal(journal.progress(reading), 0)
})
