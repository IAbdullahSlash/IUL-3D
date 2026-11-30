import { placeById } from './places.js'
import { libraryLayout } from './library-layout.js'
import { outpatientLayout } from './clinical-layouts.js'
import { auditoriumHall } from './walk-interior-layouts.js'

const library = placeById.get('library')
const opd = placeById.get('opd')

function local(place, pose) {
  const dx = pose.x - place.x, dz = pose.z - place.z
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation)
  return [c * dx - s * dz, s * dx + c * dz]
}

export function walkInteriorAt(pose) {
  if (!pose) return null
  const [lx, lz] = local(library, pose)
  const hall = auditoriumHall
  if (lx > hall.x0 && lx < hall.x1 && lz > hall.z0 && lz < hall.z1 + .25 && pose.y < hall.top - 1)
    return 'auditorium'
  if (pose.y < libraryLayout.deck - .5 && Math.abs(lx) < libraryLayout.w / 2 - 1 &&
      lz > libraryLayout.bodyZ - libraryLayout.bodyDepth / 2 + .6 && lz < libraryLayout.d / 2 - .18)
    return 'library'
  const [ox, oz] = local(opd, pose)
  const { wing, atrium, main } = outpatientLayout
  if (pose.y < main.h - .4 && Math.abs(ox - atrium.x) < atrium.ring && oz >= atrium.z - atrium.ring - .2 && oz < atrium.z + atrium.ring)
    return 'opd-atrium'
  if (pose.y < wing.h / wing.levels - .18 && Math.abs(ox - wing.x) < wing.w / 2 - .45 && Math.abs(oz - wing.z) < wing.d / 2 - .18)
    return 'opd-lobby'
  return null
}

export function walkingSpeed(pace, jogTime, cycling) {
  if (cycling) return 10
  const blend = Math.max(0, Math.min(1, jogTime / 1.25))
  return (2.75 + (4.7 - 2.75) * blend * blend * (3 - 2 * blend)) * pace
}
