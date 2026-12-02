// Animated characters for Walk mode: Kenney "Blocky Characters" 2.0
// (www.kenney.nl, CC0 1.0; credit appreciated, not required). The original
// pack is kept out of git under assets-src/; only the models used here are
// served from public/models/characters with their textures and licence.
//
// Each model is 72 triangles in six rigid parts (two legs, torso, two arms,
// head) animated by node transforms, so there is no skinning cost. Models
// stand 2.7 units tall with their feet at the origin.
export const characterPack = {
  name: 'Blocky Characters 2.0',
  author: 'Kenney',
  source: 'https://kenney.nl/assets/blocky-characters',
  license: 'CC0 1.0',
  licenseFile: 'models/characters/LICENSE-kenney.txt',
  baseUrl: 'models/characters/',
  unitHeight: 2.7,
  height: 1.75,
  trianglesPerModel: 72,
  // Clips used, with the ground speed (m/s) each plays at a time scale of 1.
  clips: { idle: 0, walk: 1.6, sprint: 4.2, sit: 0, 'emote-yes': 0, 'holding-both': 0 },
  player: 'b',
  // Campus NPCs (see campus-npcs.js) and the model each wears.
  npcs: { aisha: 'e', rohan: 'c', zoya: 'n', imran: 'k', kabir: 'a', sana: 'f', meera: 'e', farhan: 'q' },
}

export const characterIds = [...new Set([characterPack.player, ...Object.values(characterPack.npcs)])]
export const characterFile = (id) => `${characterPack.baseUrl}character-${id}.glb`
