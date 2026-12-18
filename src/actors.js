import * as THREE from 'three';
import { createFigureBatch } from './crowd-figures.js';
import { porchCars } from './block-b-layout.js';
import { blockDParkedBikes } from './block-d-layout.js';
import { hospitalAmbulanceBays, hospitalParking } from './clinical-layouts.js';
import { frontageLine, parkingBayLine } from './site-details.js';
import { actorFootprint, bikePace, steerPastWalker, obstacleRange } from './walk-traffic.js';
import { createWalkingGroup, groupWalks } from './walk-groups.js';
import { busBay } from './campus-amenities.js';
import { adminCourtSlots, gateOneParkingSlots } from './onsite-spots.js';

export const GROUND = 0.24;
// Walk-mode footprints: a radius plus the straight half-length along the heading.
const BIKE_SIZE = { radius: .33, halfLength: .75 };
const CAR_SIZE = { radius: .9, halfLength: 1.22 };
const AMBULANCE_SIZE = { radius: 1.08, halfLength: 1.37 };
const BUS_SIZE = { radius: 1.23, halfLength: 2.88 };
const BROAD_COLORS = [0xc28053, 0x417a84, 0xac5a58, 0xd6ae62, 0x586683, 0x769578, 0x8d7091, 0xe2d1b2];
const SKIN = [0xbc8561, 0x986349, 0xce976e, 0x86593f];
const PAINT = [0xe6dfce, 0xc55d4a, 0x829da3, 0xece8d9, 0xafb4a8, 0x4b6774, 0xc5a668];
const RUBBER = 0x303333;
const GLASS = 0x587781;
const HAIR = 0x37302b;

function transform(x, y, z, w, h, d) {
  const matrix = new THREE.Matrix4().makeScale(w, h, d);
  matrix.setPosition(x, y, z);
  return matrix;
}

// Every figure shares these instanced meshes, including figures with different clothes and poses.
export function batchActors(scene, actors) {
  const group = new THREE.Group();
  const geometry = {
    box: new THREE.BoxGeometry(1, 1, 1),
    round: new THREE.SphereGeometry(0.5, 8, 6),
    wheel: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateZ(Math.PI / 2),
  };
  const surface = new THREE.MeshStandardMaterial({ roughness: 0.87, metalness: 0.03 });
  const counts = { box: 0, round: 0, wheel: 0 };
  // Moving figures take the low instance indices so later updates upload only
  // that range; parked figures follow and are written once.
  for (const actor of [...actors.filter(a => !a.parked), ...actors.filter(a => a.parked)]) {
    for (const part of actor.parts) part.index = counts[part.shape]++;
  }
  const movingEnd = { box: 0, round: 0, wheel: 0 };
  for (const actor of actors) {
    if (actor.parked) continue;
    for (const part of actor.parts) movingEnd[part.shape] = Math.max(movingEnd[part.shape], part.index + 1);
  }
  const batches = {};
  for (const shape of Object.keys(counts)) {
    if (!counts[shape]) continue;
    const batch = new THREE.InstancedMesh(geometry[shape], surface, counts[shape]);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    // The terrain uses a baked shadow map. Moving agents receive its shadows.
    batch.castShadow = false;
    batch.receiveShadow = true;
    group.add(batch);
    batches[shape] = batch;
  }
  const color = new THREE.Color();
  for (const actor of actors) {
    for (const part of actor.parts) {
      const batch = batches[part.shape];
      batch.setColorAt(part.index, color.setHex(part.color));
      if (actor.placeId) {
        batch.userData.owners ??= [];
        batch.userData.owners[part.index] = actor.placeId;
      }
    }
  }
  scene.add(group);

  const base = new THREE.Matrix4();
  const joint = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let initial = true, count = actors.length;
  return {
    get count() { return count; },
    setPopulation(fraction) {
      count = Math.ceil(actors.length * fraction);
      const visible = { box: 0, round: 0, wheel: 0 };
      for (let i = 0; i < count; i++) for (const part of actors[i].parts) visible[part.shape]++;
      for (const [shape, batch] of Object.entries(batches)) batch.count = visible[shape];
    },
    group,
    update(time, place = actor => actor.locate(time)) {
      if (!group.visible) return;
      for (let i = 0; i < count; i++) {
        const actor = actors[i];
        if (actor.parked && !initial) continue;
        place(actor);
        // A figure drawn by an animated character instead collapses to nothing.
        if (actor.hidden) {
          for (const part of actor.parts) batches[part.shape].setMatrixAt(part.index, hidden);
          continue;
        }
        base.makeRotationY(actor.yaw);
        // `sit` (0–1) lowers the hips 0.22 m onto a 0.6 m seat and raises the legs.
        const sit = actor.sit ?? 0;
        base.setPosition(actor.x, (actor.y ?? GROUND) + actor.bob - sit * .22, actor.z);
        for (const part of actor.parts) {
          if (part.limb) {
            const angle = actor.swing * part.limb.sign - sit * (part.limb.y < 1 ? 1.35 : .35);
            joint.makeRotationX(angle);
            joint.setPosition(part.limb.x, part.limb.y, part.limb.z);
            world.multiplyMatrices(base, joint).multiply(part.matrix);
          } else {
            world.multiplyMatrices(base, part.matrix);
          }
          batches[part.shape].setMatrixAt(part.index, world);
        }
      }
      for (const [shape, batch] of Object.entries(batches)) {
        const matrices = batch.instanceMatrix;
        matrices.clearUpdateRanges();
        if (!initial) {
          if (!movingEnd[shape]) continue;
          matrices.addUpdateRange(0, movingEnd[shape] * 16);
        }
        matrices.needsUpdate = true;
      }
      initial = false;
    },
    dispose() {
      scene.remove(group);
      for (const batch of Object.values(batches)) batch.dispose();
      for (const shape of Object.values(geometry)) shape.dispose();
      surface.dispose();
    },
  };
}

function addPart(parts, shape, color, x, y, z, w, h, d, limb) {
  parts.push({ shape, color, matrix: transform(x, y, z, w, h, d), limb });
}

export function student(index) {
  const parts = [];
  const shirt = BROAD_COLORS[index % BROAD_COLORS.length];
  const skin = SKIN[index % SKIN.length];
  const pants = index % 3 === 0 ? 0x5b6158 : 0x444d59;
  const backpack = [0x635448, 0x456761, 0x834b41][index % 3];
  const add = (shape, color, ...args) => addPart(parts, shape, color, ...args);
  add('box', shirt, 0, 1.08, 0, 0.42, 0.55, 0.27);
  add('round', skin, 0, 1.54, 0, 0.31, 0.38, 0.3);
  add('round', HAIR, 0, 1.65, -0.025, 0.32, 0.21, 0.31);
  if (index % 4 === 0) add('round', HAIR, 0, 1.48, -0.15, 0.2, 0.31, 0.15);
  if (index % 4 !== 1) {
    add('box', backpack, 0, 1.06, -0.19, 0.31, 0.38, 0.15);
    for (const x of [-0.13, 0.13]) add('box', backpack, x, 1.17, 0.139, 0.037, 0.3, 0.025);
  }
  for (const side of [-1, 1]) {
    const leg = { x: side * 0.105, y: 0.84, z: 0, sign: side };
    const arm = { x: side * 0.25, y: 1.29, z: 0, sign: -side * 0.8 };
    add('box', pants, 0, -0.37, 0, 0.155, 0.73, 0.18, leg);
    add('box', RUBBER, 0, -0.765, 0.045, 0.17, 0.12, 0.29, leg);
    add('box', shirt, 0, -0.12, 0, 0.135, 0.24, 0.155, arm);
    add('box', skin, 0, -0.34, 0.01, 0.099, 0.24, 0.12, arm);
  }
  return parts;
}

export function createWalkAvatar(scene) {
  // Both figures carry a full pose from the start; batchActors reads x, z, yaw,
  // swing and bob for every update.
  const pose = () => ({ x: 0, z: 0, yaw: 0, swing: 0, bob: 0, sit: 0, locate() {} });
  const player = { ...pose(), parts: student(6) };
  // The bike and its box rider are separate figures, so an animated character
  // can take the rider's place.
  const ridden = { ...pose(), parts: motorbike(1) };
  const rider = { ...pose(), parts: motorbikeRider(1) };
  const avatar = batchActors(scene, [player]);
  const bike = batchActors(scene, [ridden, rider]);
  for (const actor of [avatar, bike]) {
    actor.group.name = actor === avatar ? 'Walk avatar' : 'Walk bike';
    actor.group.userData.excludeFromExport = true;
    actor.group.visible = false;
  }
  // An animated character (walk-character.js) can stand in for the walking figure.
  let character = null;
  return {
    useCharacter(next) {
      if (character === next) return;
      character?.dispose();
      character = next;
    },
    update(position, yaw, stride, visible, cycling = false, sit = 0, dt = 0) {
      const animated = !!character;
      avatar.group.visible = visible && !cycling && !animated;
      bike.group.visible = visible && cycling;
      rider.hidden = animated;
      if (character) character.group.visible = visible;
      if (!visible) return;
      if (animated) {
        character.setPose(position, yaw);
        character.update(dt, { speed: stride.speed, sprinting: stride.sprinting, sit, ride: cycling });
      }
      if (cycling) {
        Object.assign(ridden, position, { yaw });
        Object.assign(rider, position, { yaw });
        bike.update(0);
      }
      if (animated || cycling) return;
      Object.assign(player, position, {
        yaw, sit,
        swing: Math.sin(stride.phase) * stride.amount,
        bob: (1 - Math.cos(stride.phase * 2)) * stride.amount * 0.035,
      });
      avatar.update(0);
    },
    dispose() { avatar.dispose(); bike.dispose(); character?.dispose(); },
  };
}

function vehicle(type, index) {
  const parts = [];
  const box = (color, ...args) => addPart(parts, 'box', color, ...args);
  const wheel = (x, z, radius) => addPart(parts, 'wheel', RUBBER, x, radius, z, 0.18, radius * 2, radius * 2);
  const coach = type === 'bus';
  const auto = type === 'auto';
  const w = coach ? 2.45 : auto ? 1.38 : 1.8;
  const l = coach ? 8.2 : auto ? 2.75 : 4.25;
  const paint = coach ? 0xe2b453 : auto ? 0x438461 : PAINT[index % PAINT.length];
  const radius = coach ? 0.44 : auto ? 0.24 : 0.32;
  const zAxle = l * 0.325;
  const bumper = 0x626b68;
  if (auto) {
    box(paint, 0, 0.62, 0, w, 0.52, l * 0.84);
    box(0xd89f42, 0, 1.65, -0.11, w + 0.06, 0.14, l * 0.78);
    box(0xcda645, 0, 1.2, l * 0.32, w * 0.85, 0.77, 0.09);
    box(GLASS, 0, 1.28, l * 0.345, w * 0.68, 0.46, 0.045);
    box(0x62594a, 0, 0.99, -l * 0.31, w * 0.91, 0.25, 0.2);
    for (const side of [-1, 1]) {
      box(0x504c42, side * w * 0.45, 1.22, -l * 0.35, 0.06, 0.86, 0.09);
    }
    wheel(0, zAxle, radius);
  } else if (coach) {
    box(paint, 0, 1.45, 0, w, 1.95, l);
    box(0xf0db9b, 0, 2.48, 0, w + 0.03, 0.19, l - 0.06);
    box(GLASS, 0, 1.89, l / 2 + 0.01, w * 0.88, 0.89, 0.04);
    box(GLASS, 0, 1.9, -l / 2 - 0.01, w * 0.78, 0.73, 0.04);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) box(GLASS, side * (w / 2 + 0.015), 1.9, -3.23 + i * 1.07, 0.04, 0.81, 0.92);
      box(0xb96d44, side * (w / 2 + 0.018), 0.98, 0, 0.045, 0.13, l - 0.12);
    }
    box(0xb9b39f, 0, 2.67, -0.8, 1.25, 0.18, 1.65);
  } else {
    box(paint, 0, 0.68, 0, w, 0.66, l);
    box(GLASS, 0, 1.15, -0.15, w - 0.2, 0.53, l * 0.55);
    box(paint, 0, 1.447, -0.21, w - 0.25, 0.12, l * 0.405);
    for (const side of [-1, 1]) {
      box(0x535b5c, side * (w / 2 - 0.08), 1.16, -0.08, 0.04, 0.47, 0.08);
      box(paint, side * (w / 2 + 0.07), 1.02, 0.7, 0.17, 0.12, 0.22);
    }
  }
  const lampY = coach ? 0.95 : 0.7;
  const nose = auto ? l * 0.425 : l / 2 + 0.012;
  for (const side of [-1, 1]) {
    wheel(side * w * 0.474, -zAxle, radius);
    if (!auto) wheel(side * w * 0.474, zAxle, radius);
    box(0xf4e8c0, side * w * 0.32, lampY, nose, w * 0.18, 0.13, 0.05);
    box(0xc5574d, side * w * 0.33, lampY, -nose, w * 0.15, 0.13, 0.05);
  }
  box(bumper, 0, coach ? 0.63 : 0.44, nose, w * 0.88, 0.13, 0.08);
  return parts;
}

export function motorbike(index) {
  const parts = [];
  const add = (shape, color, ...args) => addPart(parts, shape, color, ...args);
  const paint = [0x6a3338, 0x405e69, 0x4d5251, 0x9e4d43][index % 4];
  for (const z of [-0.68, 0.69]) {
    add('wheel', RUBBER, 0, 0.32, z, 0.155, 0.64, 0.64);
    add('wheel', 0x9ea49a, 0, 0.32, z, 0.161, 0.43, 0.43);
    add('round', paint, 0, 0.59, z, 0.23, 0.15, 0.48);
  }
  add('box', 0x50575a, 0, 0.45, 0.11, 0.34, 0.27, 0.38);
  add('box', RUBBER, 0, 0.79, -0.3, 0.31, 0.13, 0.61);
  add('round', paint, 0, 0.76, 0.12, 0.37, 0.31, 0.65);
  add('box', 0x9da4a0, 0.14, 0.42, -0.42, 0.07, 0.09, 0.63);
  for (const side of [-1, 1])
    add('box', 0x858f8d, side * 0.12, 0.64, 0.60, 0.061, 0.64, 0.072);
  add('box', RUBBER, 0, 1.02, 0.50, 0.67, 0.07, 0.09);
  add('round', 0xe1dbc8, 0, 0.89, 0.70, 0.22, 0.17, 0.12);
  add('box', 0xb74639, 0, 0.71, -0.86, 0.2, 0.09, 0.09);
  return parts;
}

/** A box rider in the bike's frame, until the student figures load (crowd-figures.js). */
function motorbikeRider(index) {
  const parts = [];
  const add = (shape, color, ...args) => addPart(parts, shape, color, ...args);
  const shirt = BROAD_COLORS[index % BROAD_COLORS.length];
  const skin = SKIN[index % SKIN.length];
  add('box', shirt, 0, 1.2, -0.16, 0.4, 0.55, 0.28);
  add('round', RUBBER, 0, 1.65, -0.08, 0.34, 0.34, 0.36);
  add('round', 0x59686a, 0, 1.63, 0.06, 0.31, 0.18, 0.16);
  for (const side of [-1, 1]) {
    add('box', 0x444d59, side * 0.19, 0.86, -0.08, 0.15, 0.16, 0.44);
    add('box', 0x444d59, side * 0.21, 0.66, 0.10, 0.14, 0.38, 0.14);
    add('box', RUBBER, side * 0.21, 0.47, 0.15, 0.15, 0.09, 0.24);
    add('box', shirt, side * 0.24, 1.15, -0.01, 0.15, 0.34, 0.17);
    add('box', skin, side * 0.28, 1.04, 0.26, 0.10, 0.11, 0.49);
  }
  return parts;
}

// Distances are in metres. A single polyline handles both directions without a visible
// teleport when an actor reaches a path end. Curbs and opposing lanes use opposite offsets.
function track(points) {
  const segments = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1];
    const dx = points[i][0] - x;
    const dz = points[i][1] - z;
    const size = Math.hypot(dx, dz);
    if (size < 0.01) continue;
    segments.push({ x, z, dx: dx / size, dz: dz / size, start: length, size });
    length += size;
  }
  return {
    length,
    place(actor, distance, offset, heading = 1) {
      if (!segments.length) return;
      const s = segments.find(segment => distance <= segment.start + segment.size) || segments.at(-1);
      const along = Math.max(0, Math.min(s.size, distance - s.start));
      actor.x = s.x + s.dx * along + s.dz * offset;
      actor.z = s.z + s.dz * along - s.dx * offset;
      actor.yaw = Math.atan2(s.dx * heading, s.dz * heading);
    },
  };
}

function mobile(parts, lane, start, speed, offset, walker, seed) {
  return {
    parts, x: 0, z: 0, yaw: 0, swing: 0, bob: 0, delay: 0,
    locate(time) {
      const inset = walker ? 0 : Math.min(6, lane.length * 0.12);
      const straight = lane.length - inset * 2;
      const arc = walker ? 0 : offset * Math.PI;
      const lap = (straight + arc) * 2;
      const travel = (start * lap + speed * time) % lap;
      const heading = travel < straight + arc ? 1 : -1;
      const leg = heading === 1 ? travel : travel - straight - arc;
      const along = Math.min(straight, leg);
      const station = heading === 1 ? inset + along : lane.length - inset - along;
      const angle = leg > straight && arc ? (leg - straight) / offset : 0;
      lane.place(this, station, walker ? offset : heading * offset * Math.cos(angle), heading);
      if (angle) {
        const forward = offset * Math.sin(angle);
        this.x += Math.sin(this.yaw) * forward;
        this.z += Math.cos(this.yaw) * forward;
        this.yaw -= angle;
      }
      if (walker) {
        const phase = speed * time * 5.2 + seed;
        this.swing = Math.sin(phase) * 0.41;
        this.bob = 0.035 * Math.abs(Math.cos(phase));
      }
    },
  };
}

function ambulance() {
  const parts = [];
  const box = (color, ...args) => addPart(parts, 'box', color, ...args);
  const white = 0xe6e0d5, red = 0xb64745;
  box(white, 0, 1.26, -0.38, 2.15, 1.87, 4.38);
  box(white, 0, 0.81, 1.96, 2.09, 0.97, 1.19);
  box(GLASS, 0, 1.76, 1.819, 1.79, 0.61, 0.083);
  box(GLASS, 0, 1.58, -2.58, 1.58, 0.65, 0.1);
  box(red, 0, 2.232, 1.36, 1.35, 0.18, 0.25);
  for (const side of [-1, 1]) {
    box(red, side * 1.085, 0.94, -0.12, 0.062, 0.195, 4.74);
    box(GLASS, side * 1.085, 1.63, 0.52, 0.061, 0.56, 1.54);
    box(red, side * 1.083, 1.54, -1.23, 0.06, 0.14, 0.65);
    box(red, side * 1.084, 1.54, -1.23, 0.06, 0.6, 0.14);
    box(0xf4e9cc, side * 0.77, 0.85, 2.57, 0.36, 0.17, 0.068);
    for (const z of [-1.53, 1.51])
      addPart(parts, 'wheel', RUBBER, side * 0.96, 0.34, z, 0.24, 0.68, 0.68);
  }
  return parts;
}

function stopped(parts, x, z, yaw) {
  return { parts, x, z, yaw, parked: true, bob: 0, swing: 0, locate() {} };
}

export function createActors(scene, { paths, places }) {
  const pedestrians = [], groups = [];
  const crowdRank = index => Math.imul(index + 1, 0x9e3779b1) >>> 0;
  const vehicles = [];
  // Students riding the campus drives' motorbikes; each follows its bike.
  const riders = [];
  for (const path of paths) {
    const lane = track(path.points);
    if (lane.length < 9) continue;
    const external = path.kind === 'external';
    const roadway = external || path.kind === 'drive';
    const count = Math.min(12, Math.max(1, Math.round(lane.length / (external ? 52 : 34))));
    for (let i = 0; i < count; i++) {
      const k = pedestrians.length;
      const side = k % 2 ? 1 : -1;
      const offset = side * (roadway ? path.width * 0.5 - 0.38 : Math.min(path.width * 0.22, 0.65));
      const phase = ((i + 0.34 + (k % 5) * 0.09) / count + (k % 2) * 0.5) % 1;
      pedestrians.push(Object.assign(mobile(student(k), lane, phase, 0.95 + 0.09 * (k % 5), offset, true, k), { radius: .3, halfLength: 0 }));
    }
    // Assign existing pedestrians to a pair or trio. Keep each group together
    // in the population budget so low graphics still has social walking.
    let first = pedestrians.length - count;
    for (const [name, index, inset, size] of groupWalks) {
      if (path.name !== name || first + size > pedestrians.length) continue;
      const start = path.points[index], end = path.points[index + 1];
      if (!start || !end) continue;
      const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
      if (length - inset < 12) continue;
      const a = start.map((v, axis) => v + (end[axis] - v) * inset / length);
      const members = pedestrians.slice(first, first + size);
      const group = createWalkingGroup(members, a, end, .28 + .12 * (groups.length % 4), 1.14 + .05 * (groups.length % 4));
      const rank = Math.min(...members.map((_, i) => crowdRank(first + i)));
      members.forEach(member => { member.groupRank = rank; });
      groups.push(group);
      first += size;
    }
    if (!roadway || lane.length < 34) continue;
    // Kursi Road is busy. Campus drives carry about one bike per 150 m.
    const trafficCount = external
      ? Math.min(10, Math.max(1, Math.round(lane.length / 33)))
      : Math.min(4, Math.round(lane.length / 150));
    for (let i = 0; i < trafficCount; i++) {
      const k = vehicles.length;
      const type = i % 7 === 0 ? 'bus' : k % 4 === 1 ? 'auto' : 'car';
      const parts = external ? vehicle(type, k) : motorbike(k);
      const actor = mobile(parts, lane, (i + 0.26) / trafficCount, external ? 6.8 : 2.8, path.width * 0.215, false, k);
      if (!external) {
        Object.assign(actor, BIKE_SIZE);
        riders.push({ parts: motorbikeRider(k), bike: actor, ride: true, x: 0, z: 0, yaw: 0, swing: 0, bob: 0 });
      }
      vehicles.push(actor);
    }
    if (external && lane.length > 90 && path.width >= 10) {
      for (const [i, fraction] of [0.19, 0.74].entries()) {
        const actor = stopped(vehicle(i ? 'auto' : 'car', i + 3), 0, 0, 0);
        lane.place(actor, lane.length * fraction, path.width * 0.5 - 1.28);
        vehicles.push(actor);
      }
    }
  }

  // Parked cars stay; only moving traffic inside the campus is limited to bikes.
  const lot = places.find(place => place.id === 'parking');
  if (lot) {
    const bay = 3.05; // spacing between the parking-lot stripes
    const columns = Math.floor((lot.w - 2) / bay);
    const yaw = lot.rotation || 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < columns; i++) {
      for (const side of [-1, 1]) {
        if ((i + side + 1) % 4 === 1) continue;
        const k = vehicles.length;
        const dx = -lot.w / 2 + 1 + (i + 0.5) * bay;
        const dz = side * (lot.d / 2 - 3.2);
        const x = lot.x + c * dx + s * dz;
        const z = lot.z - s * dx + c * dz;
        vehicles.push(Object.assign(stopped(vehicle('car', k), x, z, yaw + (side === -1 ? Math.PI : 0)), CAR_SIZE));
      }
    }
  }
  function parkAtBuilding(place, [x, z], localYaw, parts, size = BIKE_SIZE) {
    const c = Math.cos(place.rotation), s = Math.sin(place.rotation);
    const actor = stopped(parts, place.x + c * x + s * z,
      place.z - s * x + c * z, place.rotation + localYaw);
    Object.assign(actor, { placeId: place.id }, size);
    vehicles.push(actor);
  }
  const blockB = places.find(place => place.id === 'block-b');
  if (blockB) {
    for (const offset of porchCars) parkAtBuilding(blockB, offset, 0, vehicle('car', 3), CAR_SIZE);
  }
  const blockD = places.find(place => place.id === 'block-d');
  if (blockD) {
    blockDParkedBikes.forEach(({ offset, yaw }, i) => parkAtBuilding(blockD, offset, yaw, motorbike(i)));
  }
  const hospital = places.find(place => place.id === 'hospital');
  if (hospital) {
    for (const bay of hospitalAmbulanceBays) parkAtBuilding(hospital, bay, Math.PI / 2, ambulance(), AMBULANCE_SIZE);
    // Reel aerials show the west forecourt bays nearly full.
    hospitalParking.forEach(({ x, z, yaw }, i) => {
      if (i % 6 !== 4) parkAtBuilding(hospital, [x, z], yaw, vehicle('car', i + 5), CAR_SIZE);
    });
  }
  // On-site photographs (December 2026): cars and a motorbike row in the Gate 1
  // parking, and cars along both sides of the Administration court.
  {
    const { cars, bikes } = gateOneParkingSlots();
    cars.forEach(({ position: [x, z], yaw }, i) =>
      vehicles.push(Object.assign(stopped(vehicle('car', i + 7), x, z, yaw), CAR_SIZE)));
    bikes.forEach(({ position: [x, z], yaw }, i) =>
      vehicles.push(Object.assign(stopped(motorbike(i + 3), x, z, yaw), { radius: .33, halfLength: .75 })));
    const admin = places.find(place => place.id === 'admin-block');
    if (admin) adminCourtSlots(admin).forEach(({ position: [x, z], yaw }, i) =>
      vehicles.push(Object.assign(stopped(vehicle('car', i + 11), x, z, yaw), CAR_SIZE)));
  }
  // Yellow university buses wait beside Gate 3 (see campus-amenities.js).
  busBay.slots.forEach(({ position: [x, z], yaw }, i) =>
    vehicles.push(Object.assign(stopped(vehicle('bus', i), x, z, yaw), BUS_SIZE)));
  // The official aerial of the Gate 1 frontage shows rows of motorbikes, cars and
  // autos parked between Kursi Road and the railing on both sides of the gate.
  {
    const line = frontageLine(paths).parking;
    const gates = places.filter(place => place.kind === 'gate');
    const drives = paths.filter(path => path.kind !== 'external' && path.kind !== 'walk');
    const clear = (x, z) => gates.every(g => Math.hypot(x - g.x, z - g.z) > 11) &&
      drives.every(d => d.points.every((p, i) => !i || segmentDistance(x, z, d.points[i - 1], p) > d.width / 2 + 2));
    let k = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      for (let t = 1; t < len - 1; k++) {
        const x = a[0] + dx * t / len, z = a[1] + dz * t / len;
        const near = gates.some(g => Math.hypot(x - g.x, z - g.z) < 45);
        if (!clear(x, z) || !near) { t += 2; continue; }
        const pick = k % 11;
        if (pick === 4 || pick === 9) {
          vehicles.push(stopped(vehicle(pick === 4 ? 'car' : 'auto', k), x, z, yaw));
          t += 5.2;
        } else {
          vehicles.push(Object.assign(stopped(motorbike(k), x, z, yaw + Math.PI / 2 - 0.35), { radius: .33, halfLength: .75 }));
          t += 0.95;
        }
      }
    }
  }
  // The Commons view west from IIMS&R (Gen View-5, CC BY 3.0) shows cars in angled
  // bays on the hospital side of the drive along the ground's north edge.
  {
    const [a, b] = parkingBayLine();
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz);
    for (let t = 9, k = 0; t < len - 9; t += 2.75, k++) {
      if (k % 5 === 3) continue;
      vehicles.push(Object.assign(stopped(vehicle('car', k + 2), a[0] + ux * t, a[1] + uz * t, yaw + Math.PI / 3), CAR_SIZE));
    }
  }
  // Spread the budget across the whole campus. The remaining students keep their lanes and phase.
  const studentOrder = pedestrians.map((actor, index) => ({ actor, order: actor.groupRank ?? crowdRank(index) }))
    .sort((a, b) => a.order - b.order).map(({ actor }) => actor);
  for (const group of groups) group.first = studentOrder.indexOf(group.members[0]);
  // Instanced box figures until the student figures (crowd-figures.js) load.
  let students = batchActors(scene, studentOrder), population = 1;
  const traffic = batchActors(scene, vehicles);
  let mounted = batchActors(scene, riders);
  students.group.name = 'Students';
  traffic.group.name = 'Traffic';
  mounted.group.name = 'Riders';
  const follow = rider => Object.assign(rider, { x: rider.bike.x, y: rider.bike.y, z: rider.bike.z, yaw: rider.bike.yaw });
  let time = 0;
  students.update(time);
  traffic.update(time);
  mounted.update(time, follow);
  let lastWalker = null;
  const lastPeople = new WeakMap();
  const collidableVehicles = vehicles.filter(actor => actor.radius);
  function nearbyActors(collection, count, pose) {
    const nearby = [];
    for (let i = 0; i < count; i++) {
      const actor = collection[i];
      if (Math.abs(actor.x - pose.x) < obstacleRange && Math.abs(actor.z - pose.z) < obstacleRange)
        nearby.push({ ...actorFootprint(actor), base: GROUND, top: GROUND + 1.8 });
    }
    return nearby;
  }
  return {
    buildingMeshes: traffic.group.children.filter(mesh => mesh.userData.owners),
    setStudentPopulation(fraction) { population = fraction; students.setPopulation(fraction); },
    /** Redraws the crowd with student figures, cycling through `lookIds`. */
    useFigureLooks(looks, lookIds) {
      pedestrians.forEach((actor, i) => { actor.look = lookIds[i % lookIds.length]; });
      riders.forEach((rider, i) => { rider.look = lookIds[(i * 3 + 1) % lookIds.length]; });
      const next = createFigureBatch(scene, studentOrder, looks, { name: 'Students' });
      next.group.visible = students.group.visible;
      next.setPopulation(population);
      students.dispose();
      students = next;
      students.update(time);
      if (riders.length) {
        const seated = createFigureBatch(scene, riders, looks, { name: 'Riders' });
        seated.group.visible = mounted.group.visible;
        mounted.dispose();
        mounted = seated;
        mounted.update(time, follow);
      }
    },
    /** Drawn crowd students, walking or riding, within `range` of `pose`, nearest first. */
    studentsNear(pose, range) {
      if (!pose) return [];
      const near = [];
      const add = (actor) => {
        const distance = Math.hypot(actor.x - pose.x, actor.z - pose.z);
        if (distance <= range) near.push({ actor, distance });
      };
      if (students.group.visible) for (let i = 0; i < students.count; i++) add(studentOrder[i]);
      if (mounted.group.visible) riders.forEach(add);
      return near.sort((a, b) => a.distance - b.distance);
    },
    /** Drawn figures with a walk footprint within `range` of `pose`, for contact shadows. */
    figures(pose, range = 28) {
      const list = [];
      const add = (actor) => {
        if (Math.abs(actor.x - pose.x) > range || Math.abs(actor.z - pose.z) > range) return;
        list.push({ x: actor.x, y: actor.y ?? GROUND, z: actor.z, radius: actor.radius, halfLength: actor.halfLength ?? 0, yaw: actor.yaw });
      };
      if (students.group.visible) for (let i = 0; i < students.count; i++) add(studentOrder[i]);
      if (traffic.group.visible) for (const actor of collidableVehicles) add(actor);
      return list;
    },
    /** Figures currently drawn, for frame metrics. */
    get drawnCount() {
      return (students.group.visible ? students.count : 0) + (traffic.group.visible ? traffic.count + riders.length : 0);
    },
    obstaclesNear(pose) {
      if (!pose) return [];
      return [
        ...(students.group.visible ? nearbyActors(studentOrder, students.count, pose) : []),
        ...(traffic.group.visible ? nearbyActors(collidableVehicles, collidableVehicles.length, pose) : []),
      ];
    },
    update(deltaSeconds, walker, canStand, escort, people = []) {
      const dt = Math.max(0, Math.min(0.12, deltaSeconds));
      time += dt;
      // Each frame starts a new set of passing claims. Stable drawing order
      // gives the first arrival priority without leaving a doorway reserved.
      const claims = [], occupied = [];
      // The guide moves immediately after the traffic update. Reserve their
      // current footprint so a passing bike or pedestrian cannot take it.
      if (escort && Math.abs(escort.y - GROUND) < 1.5) claims.push(escort);
      // The eleven named characters (walk-npcs.js) are people too, wherever they
      // are: bikes brake for them and students step round them, as for the visitor.
      if (walker) for (const person of people) {
        if (Math.abs(person.y - GROUND) >= 1.5) continue;
        // Their velocity lets a bike see that someone crossing will be clear in time.
        const last = lastPeople.get(person);
        Object.assign(person, last && dt ? { vx: (person.x - last.x) / dt, vz: (person.z - last.z) / dt } : { vx: 0, vz: 0 });
        lastPeople.set(person, { x: person.x, z: person.z });
        if (person === escort) continue;
        claims.push(person);
        occupied.push(person);
      }
      if (walker && students.group.visible) for (let i = 0; i < students.count; i++) {
        const peer = studentOrder[i];
        if (Math.abs(peer.x - walker.x) < 7 && Math.abs(peer.z - walker.z) < 7) occupied.push(peer);
      }
      if (students.group.visible && groups.length) {
        // The visitor upstairs is not in a group's way; everyone else still is.
        const local = walker ? [...(walker.y <= GROUND + 1.8 ? [walker] : []), ...claims, ...occupied] : [];
        for (const group of groups) {
          if (group.first >= students.count) continue;
          const lead = group.members[0];
          const near = walker && Math.hypot(lead.x - walker.x, lead.z - walker.z) < 16;
          // Away from the visitor a group still makes way for named characters.
          const others = near ? local : people.filter(p => Math.abs(p.y - GROUND) < 1.5 &&
            Math.abs(p.x - lead.x) < 16 && Math.abs(p.z - lead.z) < 16);
          group.update(dt, others, near ? canStand : undefined);
          if (near) for (let i = 0; i < group.members.length && group.first + i < students.count; i++)
            claims.push(group.members[i]);
        }
      }
      const vx = lastWalker && walker && dt ? (walker.x - lastWalker.x) / dt : 0;
      const vz = lastWalker && walker && dt ? (walker.z - lastWalker.z) / dt : 0;
      const motion = Math.hypot(vx, vz) < 12 ? { x: vx, z: vz } : { x: 0, z: 0 };
      lastWalker = walker ? { x: walker.x, z: walker.z } : null;
      let crossing = null;
      // A visitor upstairs or indoors is not in the traffic's way, but the
      // named characters outdoors still are.
      const ground = walker && (walker.y <= GROUND + 1.8 ? walker : { x: 1e9, y: GROUND, z: 1e9, radius: 0 });
      const place = actor => {
        if (actor.grouped) return;
        if (!ground || !actor.radius || (ground !== walker && !claims.length)) {
          actor.sideShift = 0;
          actor.pace = 1;
          actor.brakingForVisitor = false;
          actor.locate(time - (actor.delay ?? 0));
          return;
        }
        const previous = { x: actor.x, z: actor.z, yaw: actor.yaw, swing: 0, bob: 0 };
        const braking = actor.brakingForVisitor;
        const pace = actor.halfLength ? bikePace(actor, ground, motion, dt, claims) : 1;
        if (!braking && actor.brakingForVisitor && traffic.group.visible && !actor.parked) crossing = actor;
        actor.delay += dt * (1 - pace);
        actor.locate(time - actor.delay);
        if (!steerPastWalker(actor, previous, ground, dt, canStand, claims, occupied)) actor.delay += dt * pace;
        if (!actor.halfLength && Math.hypot(actor.x - ground.x, actor.z - ground.z) < 6) claims.push(actor);
      };
      students.update(time, place);
      traffic.update(time, place);
      mounted.update(time, follow);
      return crossing && { x: crossing.x, y: crossing.y ?? GROUND, z: crossing.z };
    },
    /** Rewrites the students' and riders' instances where they stand (after a stand-in handoff). */
    redraw() {
      students.update(time, () => {});
      mounted.update(time, () => {});
    },
    setLayer(key, enabled) {
      if (key === 'students') students.group.visible = enabled;
      if (key === 'traffic' || key === 'vehicles') traffic.group.visible = mounted.group.visible = enabled;
    },
    dispose() {
      students.dispose();
      traffic.dispose();
      mounted.dispose();
    },
  };
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz;
  const t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
