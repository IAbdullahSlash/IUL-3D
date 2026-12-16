import { blockDLocal } from './block-d-layout.js'
import { examinationCell } from './library-layout.js'
import { placeById } from './places.js'
import { planWalkPath } from './walk-navigation.js'

// Only publicly modeled spaces with a continuous walk through a real opening.
// Each point is in the building's local frame. The auditorium and examination
// lobby share Block C's frame. These are viewing positions, not office addresses.
function stop(code, name, placeId, [u, v], ...aliases) {
  const place = placeById.get(placeId)
  const building = ['auditorium', 'examination-cell'].includes(placeId) ? placeById.get('library') : place
  const c = Math.cos(building.rotation), s = Math.sin(building.rotation)
  return {
    code, name, placeId, building: place.shortName, aliases,
    point: [building.x + c * u + s * v, building.z - s * u + c * v],
  }
}

export const indoorStops = [
  stop('library-lobby', 'Library lobby', 'library', [21.75, 22], 'scale model'),
  stop('library-gallery', 'Portrait gallery', 'library', [22.1, 10], 'library corridor'),
  stop('library-reading', 'Reading room', 'library', [9.5, 1], 'library reading room'),
  stop('auditorium-aisle', 'Auditorium seating', 'auditorium', [-4.6, 10.8], 'aisle'),
  stop('exam-lobby', 'Examination Cell lobby', 'examination-cell', [examinationCell.x, examinationCell.z - 1.9], 'exam lobby'),
  stop('opd-lobby', 'OPD entrance lobby', 'opd', [-7.6, -16.5], 'outpatient lobby'),
  stop('opd-atrium', 'OPD atrium', 'opd', [0, -7], 'skylight', 'outpatient atrium'),
  stop('canteen-north', 'Canteen north hall', 'cafeteria', [0, -16], 'north gate'),
  stop('canteen-east', 'Canteen by Block D', 'cafeteria', [6, -6], 'canteen east'),
  stop('barrel-floor', 'Barrel hall floor', 'barrel-hall', [0, 4], 'barrel roof'),
  stop('d-court', 'Block D courtyard', 'block-d', blockDLocal(0, 7.2)),
  stop('e-court', 'Block E courtyard', 'block-e', [7.4, 0]),
  stop('f-court', 'Block F courtyard', 'block-f', [.4, 3.3]),
  stop('n-lobby', 'Block N lobby', 'block-n', [0, -8.1]),
  stop('admin-lobby', 'Administration lobby', 'admin-block', [0, -17.85], 'admin lobby'),
  stop('hospital-lobby', 'Hospital entrance lobby', 'hospital', [-19.5, 25.8], 'block h lobby'),
  stop('medical-lobby', 'Medical Block lobby', 'medical', [-2.4, 10.1]),
  stop('gym-floor', 'Gym training floor', 'gym', [-1.4, -.4], 'gymnasium'),
]

export function planIndoorStop(walking, stop, stairsFree = false) {
  const { pose } = walking
  const origin = [pose.x, pose.z]
  const endHeight = walking.groundHeight(stop.point)
  if (endHeight == null) return null
  const clear = (to, from) => walking.canReach(to, from) &&
    (!stairsFree || walking.isStepFree(from ?? origin, to, !from))
  // A lobby isolated by stairs may have no link to the outdoor graph.
  // Keep short, unobstructed same-floor trips possible inside that lobby.
  const distance = Math.hypot(stop.point[0] - pose.x, stop.point[1] - pose.z)
  if (distance <= 3 && clear(stop.point)) {
    return { points: [origin, stop.point], endHeight, distance }
  }
  const path = planWalkPath(origin, { point: stop.point }, clear, { stairsFree, stepFreeEdge: walking.stepFreeEdge })
  if (!path) return null
  // A search from the destination itself can have just one graph point.
  const points = path.points.length > 1 ? path.points : [origin, stop.point]
  return { points, endHeight, distance: path.distance }
}
