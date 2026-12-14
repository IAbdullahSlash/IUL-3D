// Animated characters for Walk mode, built from Quaternius' "Ultimate Modular
// Men" and "Ultimate Modular Women" packs (quaternius.com, CC0 1.0; credit
// appreciated, not required). The source packs are kept out of git under
// assets-src/characters/quaternius/; scripts/build-characters.mjs builds the
// files served from public/models/characters from the cast below.
//
// Each figure is a skinned low-poly human (about 5–7k triangles, 62 bones)
// with flat colours baked into vertex colours, so it is one draw call per
// body part. Figures stand at real height in metres with their feet at the
// origin. One animation file per rig serves every figure on it.
// Walk settings use looks from the existing CC0 pack. Both body rigs use
// the same walker, collision body, camera and distance-driven animation.
export const walkOutfits = [
  { id: 'player', label: 'Navy hoodie · Olive pack' },
  { id: 'crowd-3', label: 'Maroon hoodie · Black pack' },
  { id: 'crowd-6', label: 'Blue shirt · Teal pack' },
  { id: 'crowd-8', label: 'Lilac top · Violet pack' },
  { id: 'crowd-2', label: 'Gold top · Sling bag' },
]
const hair = '#1b1512'
export const characterPack = {
  name: 'Ultimate Modular Men & Women',
  author: 'Quaternius',
  source: 'https://quaternius.com/packs/ultimatemodularcharacters.html',
  license: 'CC0 1.0',
  licenseFile: 'models/characters/LICENSE-quaternius.txt',
  baseUrl: 'models/characters/',
  scale: 1,
  maxTrianglesPerModel: 12000,
  // Clips used, with the ground speed (m/s) each plays at a time scale of 1
  // on each rig (printed by the build script).
  clips: { idle: 0, walk: 1.32, sprint: 2.6, sit: 0, ride: 0, 'emote-yes': 0, 'holding-both': 0 },
  clipSpeeds: { women: { walk: 1.06, sprint: 2.08 } },
  // Which outfit file each rig's animations are taken from.
  animationSource: { men: 'Casual_2', women: 'Casual' },
  player: 'player',
  // Campus NPCs (see campus-npcs.js) and the figure each one is.
  npcs: { aisha: 'aisha', rohan: 'rohan', zoya: 'zoya', imran: 'imran', kabir: 'kabir', sana: 'sana', meera: 'meera', farhan: 'farhan', faizan: 'faizan', nandini: 'nandini', yusuf: 'yusuf' },
  // The campus crowd's looks; crowd students cycle through them.
  crowd: ['crowd-1', 'crowd-2', 'crowd-3', 'crowd-4', 'crowd-5', 'crowd-6', 'crowd-7', 'crowd-8'],
  // Build-time casting: rig, base outfit, parts swapped in from other outfits
  // of the same rig, colours (sRGB) by the pack's material names, and the
  // student props each one carries (scripts/character-props.mjs): backpack,
  // sling (bag), lanyard (ID card) and folder (papers under the left arm).
  cast: {
    player: { rig: 'men', outfit: 'Casual_Hoodie', parts: { Legs: 'Casual_2', Feet: 'Casual_2' }, props: ['backpack'], propColors: { bag: '#3d4a3a' }, colors: { Skin: '#a87250', Hair: hair, Eyebrows: hair, Purple: '#34425e' } },
    aisha: { rig: 'women', outfit: 'Casual', props: ['lanyard', 'folder', 'sling'], propColors: { sling: '#8a5a3c', folder: '#1f6f8b' }, colors: { Skin: '#b07a55', Hair_Brown: hair, Hair_Blond: hair, White: '#1f8a84', Orange: '#2b3446' } },
    rohan: { rig: 'men', outfit: 'Casual_2', props: ['lanyard', 'folder'], propColors: { folder: '#8b2f2f' }, colors: { Skin: '#9a6644', Skin_Darker: '#87573a', Hair: hair, Eyebrows: hair } },
    zoya: { rig: 'women', outfit: 'Formal', props: ['backpack'], propColors: { bag: '#5a3b5e' }, colors: { Skin: '#c38e68', Brown: hair, Red: hair, LimeGreen: '#7a2e4a', Gold: '#c9a227' } },
    imran: { rig: 'men', outfit: 'Casual_Hoodie', parts: { Legs: 'Suit', Feet: 'Casual_2' }, props: ['backpack'], propColors: { bag: '#24282f' }, colors: { Skin: '#875737', Hair: hair, Eyebrows: hair, Purple: '#5b6b3a', LightBlue: '#2a2f38' } },
    kabir: { rig: 'men', outfit: 'Beach', parts: { Legs: 'Casual_2', Feet: 'Casual_2' }, props: ['sling', 'folder'], propColors: { sling: '#4b3a2a', folder: '#c8a12a' }, colors: { Skin: '#b98462', Hair: hair, Eyebrows: hair, Red_Dark: '#3b5f8a' } },
    sana: { rig: 'women', outfit: 'Suit', props: ['sling', 'lanyard'], propColors: { sling: '#7a4a2e', lanyard: '#b0302c' }, colors: { Skin: '#a06a48', Hair_Brown: hair, Hair_Blond: hair, Black: '#3a3f58' } },
    meera: { rig: 'women', outfit: 'Casual', props: ['backpack'], propColors: { bag: '#c0392b' }, colors: { Skin: '#8f5c3d', Hair_Brown: hair, Hair_Blond: hair, White: '#f0ece2', Orange: '#22262e' } },
    farhan: { rig: 'men', outfit: 'Worker', parts: { Head: 'Casual_2' }, props: ['lanyard', 'folder'], propColors: { folder: '#2f4f8b', lanyard: '#e07b1f' }, colors: { Skin: '#7d5034', Hair: hair, Eyebrows: hair, Worker_Vest: '#2f6fb5' } },
    faizan: { rig: 'men', outfit: 'Casual_2', props: ['lanyard', 'sling'], propColors: { sling: '#3b2f24', lanyard: '#2f8f5b' }, colors: { Skin: '#9c6a48', Skin_Darker: '#8a5a3c', Hair: hair, Eyebrows: hair, Red_Dark: '#2f6f4f' } },
    nandini: { rig: 'women', outfit: 'Formal', props: ['folder', 'lanyard'], propColors: { folder: '#6b2f3a', lanyard: '#1f3f7f' }, colors: { Skin: '#b5815e', Brown: hair, Red: hair, LimeGreen: '#34466e', Gold: '#d8c9a8' } },
    yusuf: { rig: 'men', outfit: 'Casual_Hoodie', parts: { Legs: 'Casual_2', Feet: 'Casual_2' }, props: ['backpack'], propColors: { bag: '#2b2b30' }, colors: { Skin: '#a26e4c', Hair: hair, Eyebrows: hair, Purple: '#c46a1f' } },
    'crowd-1': { rig: 'men', outfit: 'Casual_2', props: ['backpack'], propColors: { bag: '#2e5c8a' }, colors: { Skin: '#a46b47', Hair: hair, Eyebrows: hair, Red_Dark: '#33475e' } },
    'crowd-2': { rig: 'women', outfit: 'Casual', props: ['sling', 'lanyard'], propColors: { sling: '#5b3b29' }, colors: { Skin: '#b88660', Hair_Brown: hair, Hair_Blond: hair, White: '#d8a32b', Orange: '#3a3a40' } },
    'crowd-3': { rig: 'men', outfit: 'Casual_Hoodie', parts: { Legs: 'Casual_2', Feet: 'Casual_2' }, props: ['backpack'], propColors: { bag: '#1f1f22' }, colors: { Skin: '#8c5a3a', Hair: hair, Eyebrows: hair, Purple: '#7a2733' } },
    'crowd-4': { rig: 'women', outfit: 'Suit', props: ['folder', 'lanyard'], propColors: { folder: '#b33a3a' }, colors: { Skin: '#c08b67', Hair_Brown: hair, Hair_Blond: hair, Black: '#5c5f66' } },
    'crowd-5': { rig: 'men', outfit: 'Beach', parts: { Legs: 'Casual_2', Feet: 'Casual_2' }, props: ['folder', 'lanyard'], propColors: { folder: '#2f7d5b' }, colors: { Skin: '#976341', Hair: hair, Eyebrows: hair, Red_Dark: '#9fb8cf' } },
    'crowd-6': { rig: 'women', outfit: 'Formal', props: ['backpack'], propColors: { bag: '#2a6f6b' }, colors: { Skin: '#9b6646', Brown: hair, Red: hair, LimeGreen: '#2d6e8a', Gold: '#e0c070' } },
    'crowd-7': { rig: 'men', outfit: 'Suit', parts: { Head: 'Casual_2' }, props: ['folder'], propColors: { folder: '#3a3a3a' }, colors: { Skin: '#b07850', Hair: hair, Eyebrows: hair, Suit: '#4a4f5a' } },
    'crowd-8': { rig: 'women', outfit: 'Casual', props: ['backpack'], propColors: { bag: '#6d4c8a' }, colors: { Skin: '#86563a', Hair_Brown: hair, Hair_Blond: hair, White: '#8e6fb0', Orange: '#2b3446' } },
  },
}

export const characterIds = [...new Set([characterPack.player, ...Object.values(characterPack.npcs)])]
export const characterFile = (id) => `${characterPack.baseUrl}${id}.glb`
export const characterRig = (id) => characterPack.cast[id].rig
export const animationFile = (rig) => `${characterPack.baseUrl}anim-${rig}.glb`
export const figureLodFile = `${characterPack.baseUrl}crowd-lod.glb`
