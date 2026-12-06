// Student props for the Walk-mode characters (see build-characters.mjs): a
// school backpack, a sling bag, an ID card on a lanyard and a folder of papers
// tucked under the left arm. Each prop is a few low-poly boxes placed in the
// figure's bind pose (a T-pose, facing +Z, left along +X) and bound rigidly to
// one bone, so it moves with the body without any runtime cost.
import * as THREE from 'three'

/**
 * Where the props sit on this body, measured from its bind-pose vertices
 * (`points`, flat xyz) and bone positions (`bones`, name → Vector3).
 */
export function measureBody(points, bones) {
  const pick = (test) => { const out = []; for (let i = 0; i < points.length; i += 3) if (test(points[i], points[i + 1], points[i + 2])) out.push(points.subarray(i, i + 3)); return out }
  const extreme = (list, axis, fn, fallback) => list.length ? fn(...list.map((p) => p[axis])) : fallback
  const back = extreme(pick((x, y) => Math.abs(x) < .1 && y > 1.08 && y < 1.36), 2, Math.min, -.03)
  const chest = extreme(pick((x, y) => Math.abs(x) > .04 && Math.abs(x) < .11 && y > 1.15 && y < 1.45), 2, Math.max, .17)
  const sternum = extreme(pick((x, y) => Math.abs(x) < .03 && y > 1.2 && y < 1.32), 2, Math.max, .16)
  const belly = extreme(pick((x, y) => Math.abs(x) < .12 && y > .95 && y < 1.1), 2, Math.max, .16)
  const seat = extreme(pick((x, y) => Math.abs(x) < .15 && y > .82 && y < 1.0), 2, Math.min, -.05)
  const shoulder = extreme(pick((x, y) => Math.abs(x) > .08 && Math.abs(x) < .13 && y > 1.36 && y < 1.5), 1, Math.max, 1.46)
  // The body surface near a point: front and back depth, and the shoulder top.
  const near = (X, Y, r = .025) => pick((x, y) => Math.abs(x - X) < r && Math.abs(y - Y) < r)
  const frontAt = (x, y) => extreme(near(x, y), 2, Math.max, chest)
  const backAt = (x, y) => extreme(near(x, y), 2, Math.min, back)
  const topAt = (X) => extreme(pick((x, y, z) => Math.abs(x - X) < .015 && y > 1.36 && y < 1.52 && z > back && z < chest), 1, Math.max, shoulder)
  return { back, chest, sternum, belly, seat, shoulder, bones, frontAt, backAt, topAt }
}

/**
 * Builds the props a cast member carries as one skinned primitive. A part on
 * bone 'skin' takes the skin weights of the body point nearest its anchor
 * (`skinAt(point)` → { joints, weights }), so it moves exactly as the clothes
 * under it do; other parts are bound rigidly to the named bone.
 */
export function buildProps(list, m, jointIndex, palette = {}, skinAt) {
  const parts = []
  const box = (bone, color, size, center, rotation = [0, 0, 0], anchor) => parts.push({ bone, color, size, center, rotation, anchor })
  const strapColor = palette.strap ?? '#2a2a2c'
  for (const prop of list) {
    if (prop === 'backpack') {
      const bag = palette.bag ?? '#34506b'
      const depth = .13, z = m.back - depth / 2 - .012
      // The whole bag follows the middle of the back.
      const anchor = [0, 1.2, m.back]
      box('skin', bag, [.29, .37, depth], [0, 1.17, z], undefined, anchor)
      box('skin', shade(bag, .78), [.22, .15, .045], [0, 1.07, z - depth / 2 - .02], undefined, anchor)
      box('skin', shade(bag, .78), [.25, .05, depth * .9], [0, 1.36, z], undefined, anchor)
      for (const x of [-.085, .085]) {
        // Over the shoulder, down the chest, and down the back to the bag.
        const top = m.topAt(x), y = top - .035, front = m.frontAt(x, y) + .007, rear = m.backAt(x, y) - .007
        strap('skin', [x, top + .006, front], [x, top + .006, rear], strapColor, .042, .016)
        strap('skin', [x, top, front], [x * 1.25, 1.2, m.frontAt(x * 1.25, 1.2) + .007])
        strap('skin', [x, top, rear], [x, 1.34, m.backAt(x, 1.34) - .007])
      }
    } else if (prop === 'sling') {
      const bag = palette.sling ?? '#6b4a35'
      const anchor = [.1, .95, m.seat]
      box('skin', bag, [.3, .22, .08], [.1, .93, m.seat - .05], undefined, anchor)
      box('skin', shade(bag, .8), [.3, .07, .085], [.1, 1.01, m.seat - .05], undefined, anchor)
      // Across the body from the right shoulder to the bag on the left hip,
      // through points on the chest and belly so it lies on the clothes.
      const top = m.topAt(-.09), y = top - .035
      const path = [[-.09, top, m.frontAt(-.09, y) + .008], [0, 1.24, m.frontAt(0, 1.24) + .01], [.13, 1.06, m.frontAt(.13, 1.06) + .01], [.2, .98, m.frontAt(.17, 1.0) + .01]]
      for (let i = 1; i < path.length; i++) strap('skin', path[i - 1], path[i])
      const rear = [[-.09, top, m.backAt(-.09, y) - .008], [0, 1.2, m.backAt(0, 1.2) - .01], [.12, 1.04, m.seat - .07]]
      for (let i = 1; i < rear.length; i++) strap('skin', rear[i - 1], rear[i])
      strap('skin', [-.09, top + .006, m.frontAt(-.09, y) + .008], [-.09, top + .006, m.backAt(-.09, y) - .008], strapColor, .04, .016)
    } else if (prop === 'lanyard') {
      const z = m.sternum + .008, cord = palette.lanyard ?? '#1f5fbf'
      box('skin', '#f4f4f0', [.058, .082, .006], [0, 1.255, z], undefined, [0, 1.27, z])
      box('skin', cord, [.058, .018, .007], [0, 1.288, z], undefined, [0, 1.27, z])
      for (const side of [-1, 1]) {
        const top = m.topAt(side * .06)
        strap('skin', [side * .06, top + .004, m.frontAt(side * .06, top - .03) - .01], [side * .045, 1.4, m.frontAt(side * .045, 1.4) + .006], cord, .011, .006)
        strap('skin', [side * .045, 1.4, m.frontAt(side * .045, 1.4) + .006], [side * .01, 1.3, z], cord, .011, .006)
      }
    } else if (prop === 'folder') {
      const upper = m.bones.get('UpperArm.L'), lower = m.bones.get('LowerArm.L')
      const dir = lower.clone().sub(upper).normalize()
      const center = upper.clone().addScaledVector(dir, .14).add(new THREE.Vector3(0, -.062, 0))
      const cover = palette.folder ?? '#2f7d5b'
      box('UpperArm.L', cover, [.3, .006, .23], [center.x, center.y + .011, center.z])
      box('UpperArm.L', '#f1efe6', [.285, .016, .215], [center.x + .004, center.y, center.z])
      box('UpperArm.L', cover, [.3, .006, .23], [center.x, center.y - .011, center.z])
    } else throw new Error(`Unknown prop ${prop}`)
  }

  function strap(bone, from, to, color = strapColor, width = .04, depth = .014) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to)
    const d = b.clone().sub(a)
    // A box whose long (Y) axis runs from a to b.
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    parts.push({ bone, color, size: [width, d.length(), depth], center: a.clone().add(b).multiplyScalar(.5).toArray(), quaternion: q })
  }

  const positions = [], normals = [], colors = [], joints = [], weights = [], indices = []
  const matrix = new THREE.Matrix4(), color = new THREE.Color()
  for (const part of parts) {
    const geometry = new THREE.BoxGeometry(...part.size)
    const q = part.quaternion ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(...part.rotation))
    matrix.compose(new THREE.Vector3(...part.center), q, new THREE.Vector3(1, 1, 1))
    geometry.applyMatrix4(matrix)
    const offset = positions.length / 3
    positions.push(...geometry.attributes.position.array)
    normals.push(...geometry.attributes.normal.array)
    color.set(part.color) // linear, as baked colours are
    const bound = part.bone === 'skin' ? skinAt(part.anchor ?? part.center) : { joints: [jointIndex(part.bone), 0, 0, 0], weights: [1, 0, 0, 0] }
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      colors.push(color.r, color.g, color.b); joints.push(...bound.joints); weights.push(...bound.weights)
    }
    for (const index of geometry.index.array) indices.push(index + offset)
    geometry.dispose()
  }
  return {
    positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Float32Array(colors),
    joints: new Uint8Array(joints), weights: new Float32Array(weights), indices: new Uint16Array(indices),
  }
}

function shade(hex, factor) {
  return '#' + new THREE.Color(hex).multiplyScalar(factor).getHexString()
}
