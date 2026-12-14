import { BLOCK_B_ROOM_DIRECTORY, INTERIOR_DIMS, getBlockBPortals } from './block-b-interior-layout.js'

// Coordinates are local to Block B. Indoor and campus coordinates meet only
// at the two public portal IDs, never at the closed side door.
export const walkRooms = BLOCK_B_ROOM_DIRECTORY.filter(room => room.status === 'modeled')
const portals = getBlockBPortals()
const level = INTERIOR_DIMS.floorHeight
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y)
const point = node => [node.x, node.z]

// Check the actual floor and headroom every 5 cm. In particular, a clear
// sight line across the open courtyard upstairs is not a walkable shortcut.
function supported(space, a, b, stairs) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / .05))
  let y = a.y
  for (let i = 1; i <= steps; i++) {
    const next = space.supportAt(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps, y)
    if (!next || (!stairs && Math.abs(next.y - y) > .115)) return false
    y = next.y
  }
  return Math.abs(y - b.y) < .1
}

export function createBlockBRouter(space) {
  const nodes = new Map(), edges = new Map()
  const add = (id, x, z, y = 0) => {
    const p = space.supportAt(x, z, y)
    if (!p) return // An unverified or obstructed anchor cannot be used.
    nodes.set(id, { id, ...p })
    edges.set(id, [])
  }
  function link(...ids) {
    for (let i = 1; i < ids.length; i++) {
      const a = nodes.get(ids[i - 1]), b = nodes.get(ids[i])
      if (!a || !b) continue
      const stairs = Math.abs(a.y - b.y) > .35
      if (!supported(space, a, b, stairs) || !supported(space, b, a, stairs)) continue
      edges.get(a.id).push({ to: b, stairs })
      edges.get(b.id).push({ to: a, stairs })
    }
  }
  for (const { id, interior: { spawn, exitTrigger: box } } of portals) {
    add(id, (box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2)
    add(id + '-lobby', spawn.x, spawn.z)
    link(id, id + '-lobby')
  }
  add('left', -16, 21.4)
  add('right', 16, 21.4)
  add('west-walk', -16, 11.8)
  add('east-walk', 16, 11.8)
  add('court', 12.3, 11.8)
  add('stairs-base', 12.3, 8.2)
  add('stairs-top', 12.3, -3.5, level)
  add('gallery', 16, -3.5, level)
  add('north-east', 16, -16.2, level)
  add('north-west', -16, -16.2, level)
  link('left', 'west-lobby', 'east-lobby', 'right')
  link('left', 'west-walk', 'court', 'east-walk', 'right')
  link('court', 'stairs-base', 'stairs-top', 'gallery', 'north-east', 'north-west')
  // Keep the turns inside the clear aisles between the desks.
  function room(id, from, floor, waypoints) {
    const ids = waypoints.map(([x, z], i) => {
      const key = i === waypoints.length - 1 ? id : id + '-' + i
      add(key, x, z, floor)
      return key
    })
    link(from, ...ids)
  }
  room('B017', 'west-walk', 0, [[-16, 3.6], [-19.1, 3.6], [-19.1, 1], [-23, 1]])
  room('B008', 'east-walk', 0, [[16, -6], [19.1, -6], [19.1, -11.5], [22.5, -11.5]])
  room('B009', 'east-walk', 0, [[16, 3.5], [19.1, 3.5], [19.1, .8], [22.5, .8]])
  room('B139', 'gallery', level, [[16, -6.1], [19.1, -6.1], [19.1, -11.5], [23, -11.5]])
  room('B115', 'gallery', level, [[16, 3.6], [19.1, 3.6], [19.1, 1.8], [22.5, 1.8]])
  room('B117', 'north-west', level, [[-16, -3.4], [-20.5, -3.4], [-25.25, -4.3]])
  link('B008-0', 'B009-0')
  link('B139-0', 'north-east')

  function route(pose, id, stairsFree = false) {
    if (!pose || !nodes.has(id) || ![...walkRooms.map(r => r.code), 'east', 'west'].includes(id)) return null
    const dist = new Map(), previous = new Map(), open = new Set()
    function offer(from, to) {
      const d = (dist.get(from) ?? 0) + distance(from, to)
      if (d >= (dist.get(to) ?? Infinity)) return
      dist.set(to, d)
      previous.set(to, from)
      open.add(to)
    }
    // Attach only to nearby, reachable points on the actual starting floor.
    const onStairs = Math.abs(pose.x - 12.3) < 1.6 && pose.z >= -3.6 && pose.z <= 8.3
    for (const node of nodes.values()) {
      const stairs = onStairs && node.id.startsWith('stairs-') && !stairsFree
      if ((!stairs && Math.abs(pose.y - node.y) > .35) || distance(pose, node) > 20) continue
      if (supported(space, pose, node, stairs)) offer(pose, node)
    }
    while (open.size) {
      let at
      for (const p of open) if (!at || dist.get(p) < dist.get(at)) at = p
      if (at.id === id) {
        const path = []
        for (let p = at; p !== pose; p = previous.get(p)) path.unshift(p)
        if (path.length > 1 && distance(pose, path[0]) < .08) path.shift()
        path.unshift(pose)
        return { id, path, points: path.map(point), endHeight: at.y, distance: dist.get(at) }
      }
      open.delete(at)
      for (const edge of edges.get(at.id)) if (!stairsFree || !edge.stairs) offer(at, edge.to)
    }
    return null
  }
  return { route }
}

// An entrance that saves metres outdoors can cost a whole extra corridor inside.
export function chooseRoomEntrance(router, code, outsidePath, stairsFree) {
  let best = null
  for (const door of portals) {
    const indoor = router.route(door.interior.spawn, code, stairsFree)
    if (!indoor) continue
    const outside = outsidePath(door)
    if (!outside) continue
    const cost = outside.distance + indoor.distance
    if (!best || cost < best.cost) best = { door, outside, indoor, cost }
  }
  return best
}
