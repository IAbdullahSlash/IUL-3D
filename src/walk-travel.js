import { adminLayout } from './admin-block.js'
import { entryDoors, frontEdge, frontWing } from './block-b-layout.js'
import { blockDFront, blockDPortico } from './block-d-layout.js'
import { placeById } from './places.js'
import { examinationCell, libraryLayout } from './library-layout.js'
import { hospitalLayout, medicalLayout, outpatientLayout } from './clinical-layouts.js'
import { girlsHostel } from './hostel-layouts.js'
import { auditoriumHall } from './walk-interior-layouts.js'
import { blockELayout, blockFLayout, blockNLayout } from './teaching-layouts.js'

const library = placeById.get('library')
const opd = placeById.get('opd')
const gym = placeById.get('gym')
const { porch } = hospitalLayout
const { avenueEntry } = adminLayout
const adminFront = -adminLayout.size[1] / 2
const medicalFront = medicalLayout.wing.z + medicalLayout.wing.d / 2
const eCourt = blockELayout.court, fCourt = blockFLayout.court

// Low ceilings at the new public thresholds use the existing indoor framing.
// Open courts use the outdoor camera as soon as the walker clears the passage.
const coveredPassages = [
  ...entryDoors.map(x => ['block-b', frontWing.x + x - 1.52, frontWing.x + x + 1.52, frontEdge - 9.97, frontEdge - 1.17]),
  ['block-d', -blockDFront + blockDPortico.margin, -8.65, -1.97, 1.97],
  ['block-e', eCourt.z + eCourt.d / 2, blockELayout.front - 4.03, -2.06, 2.06],
  ['block-f', -1.86, 2.66, fCourt.z + fCourt.d / 2, blockFLayout.d / 2 - .47],
  ['block-n', -3.17, 3.17, -blockNLayout.d / 2 + .13, -blockNLayout.d / 2 + blockNLayout.vestibule.depth],
  ['admin-block', avenueEntry.x - 2.14, avenueEntry.x + 2.14, adminFront + avenueEntry.recess, adminFront + avenueEntry.recess + avenueEntry.vestibuleDepth],
  ['hospital', porch.x - 3.93, porch.x + 3.93, porch.z - porch.vestibule.depth, porch.z - .18],
  ['medical', medicalLayout.entrance[0] - 2.27, medicalLayout.entrance[0] + 2.27, medicalFront - medicalLayout.vestibule.depth, medicalFront],
  ['gym', .16 - gym.w / 2, gym.w / 2 - .16, .16 - gym.d / 2, gym.d / 2],
  ['girls-hostel', -2.28, 2.28, girlsHostel.entrance[1] - girlsHostel.entranceLobby.depth, girlsHostel.entrance[1]],
].map(([id, x0, x1, z0, z1]) => ({ place: placeById.get(id), x0, x1, z0, z1 }))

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
  if (pose.y < 2.4 && Math.abs(lx - examinationCell.x) < 1.24 && lz > examinationCell.z - examinationCell.depth && lz < examinationCell.z)
    return 'examination-cell'
  if (pose.y < libraryLayout.deck - .5 && Math.abs(lx) < libraryLayout.w / 2 - 1 &&
      lz > libraryLayout.bodyZ - libraryLayout.bodyDepth / 2 + .6 && lz < libraryLayout.d / 2 - .18)
    return 'library'
  const [ox, oz] = local(opd, pose)
  const { wing, atrium, main } = outpatientLayout
  if (pose.y < main.h - .4 && Math.abs(ox - atrium.x) < atrium.ring && oz >= atrium.z - atrium.ring - .2 && oz < atrium.z + atrium.ring)
    return 'opd-atrium'
  if (pose.y < wing.h / wing.levels - .18 && Math.abs(ox - wing.x) < wing.w / 2 - .45 && Math.abs(oz - wing.z) < wing.d / 2 - .18)
    return 'opd-lobby'
  if (pose.y < 2.6) for (const { place, x0, x1, z0, z1 } of coveredPassages) {
    const [x, z] = local(place, pose)
    if (x > x0 && x < x1 && z > z0 && z < z1) return place.id
  }
  return null
}

export function walkingSpeed(pace, jogTime, cycling) {
  if (cycling) return 10
  const blend = Math.max(0, Math.min(1, jogTime / 1.25))
  return (2.75 + (4.7 - 2.75) * blend * blend * (3 - 2 * blend)) * pace
}
