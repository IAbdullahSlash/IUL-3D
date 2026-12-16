// Small groups use existing students on straight stretches of the campus
// footpaths. A shared distance keeps the group together while somebody yields.
// Fixed world-space slots prevent people swapping sides at a turnaround.
const layouts = [
  [[.12, -.5], [-.12, .5]],
  [[0, 0], [-.16, -.96], [-.24, .96]],
]
const approach = (a, b, amount) => a + Math.max(-amount, Math.min(amount, b - a))

export function createWalkingGroup(members, start, end, fraction = .5, speed = 1.24) {
  const row = layouts[members.length - 2]
  const length = Math.hypot(end[0] - start[0], end[1] - start[1])
  const dx = (end[0] - start[0]) / length, dz = (end[1] - start[1]) / length
  const centre = (row.length - 1) / 2
  let station = length * fraction, direction = 1, pause = 0, phase = 0
  let file = 0, shift = 0, hold = 0, passSide = 0
  const point = (forward, side) => ({
    x: start[0] + dx * forward + dz * side, z: start[1] + dz * forward - dx * side,
    yaw: Math.atan2(dx * direction, dz * direction), radius: .3, halfLength: 0,
  })
  function positions(distance, blend, drift) {
    return row.map(([ahead, across], index) => point(
      distance + ahead * (1 - blend) + (centre - index) * 1.1 * blend,
      across * (1 - blend) + drift,
    ))
  }
  const initial = positions(station, file, shift)
  members.forEach((member, i) => Object.assign(member, initial[i], { grouped: true, locate() {} }))

  return {
    members,
    update(dt, people = [], canStand) {
      if (!dt) return
      const body = point(station, 0)
      const near = people.filter(p => !members.includes(p) && Math.abs(body.x - p.x) < 6 && Math.abs(body.z - p.z) < 6)
      // Look past the front person before starting a turn into single file.
      const free = (ahead, side) => !canStand || canStand(point(station + direction * ahead, side))
      let narrow = false
      if (canStand) for (const ahead of [-1.2, -.6, 0, .6, 1.2, 2.3, 3.5]) {
        if (!free(ahead, -.96) || !free(ahead, .96)) { narrow = true; break }
      }
      let side = 0
      for (const person of near) {
        const x = person.x - body.x, z = person.z - body.z
        const along = direction * (x * dx + z * dz), across = x * dz - z * dx
        if (along < -2 || along > 4.5 || Math.abs(across) > 1.65) continue
        narrow = true
        if (Math.abs(across) < .85) side = passSide || (across > 0 ? -1 : 1)
      }
      if (side && !free(1.2, side * .92)) side = free(1.2, -side * .92) ? -side : 0
      passSide = side
      hold = narrow ? .65 : Math.max(0, hold - dt)
      const blend = approach(file, hold ? 1 : 0, dt * .82)
      const drift = approach(shift, side * .92, dt * .82)
      const advance = pause ? 0 : direction * dt * speed
      const next = Math.max(2, Math.min(length - 2, station + advance))
      const fits = poses => poses.every((pose, i) => (!canStand || canStand(pose)) &&
        near.every(p => {
          const gap = Math.hypot(p.x - pose.x, p.z - pose.z)
          return gap >= p.radius + pose.radius || gap > Math.hypot(p.x - members[i].x, p.z - members[i].z)
        }))
      let proposed = positions(next, blend, drift)
      if (fits(proposed)) {
        station = next
        if (pause) {
          pause = Math.max(0, pause - dt)
          if (!pause) direction *= -1
        } else if (station === 2 || station === length - 2) pause = 1.8
      } else {
        // Keep adjusting shoulders in place when the next step is blocked.
        proposed = positions(station, blend, drift)
        if (!fits(proposed)) {
          for (const member of members) member.swing = member.bob = 0
          return
        }
      }
      file = blend
      shift = drift
      phase += dt * 5.2 * speed
      members.forEach((member, i) => {
        const goal = proposed[i]
        const moving = Math.hypot(goal.x - member.x, goal.z - member.z) > .001
        const mate = proposed[(i + 1) % members.length]
        const facing = pause ? Math.atan2(mate.x - goal.x, mate.z - goal.z) : goal.yaw
        const delta = Math.atan2(Math.sin(facing - member.yaw), Math.cos(facing - member.yaw))
        member.yaw += delta * (1 - Math.exp(-7 * dt))
        member.x = goal.x
        member.z = goal.z
        member.swing = moving ? Math.sin(phase + i * 2) * .4 : 0
        member.bob = moving ? .032 * Math.abs(Math.cos(phase + i * 2)) : 0
      })
    },
  }
}

// Path name, first vertex, distance from the start, number of students.
// The library stretch starts just beyond the first path-side fixture.
export const groupWalks = [
  ['West walk', 2, 0, 2],
  ['Library walk', 0, 5, 2],
  ['Ground perimeter', 2, 0, 3],
  ['Ground perimeter', 5, 0, 3],
]
