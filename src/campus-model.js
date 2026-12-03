import { academicBuilding, gate } from './architecture.js'
import { landscape } from './landscape.js'
import { amenityZones, buildAmenities } from './campus-amenities.js'
import { buildOnsiteSpots, onsiteZones } from './onsite-spots.js'
import { places } from './places.js'
import { campusPaths } from './campus-site.js'

const outdoorPlaces = new Set(['parking', 'ground', 'garden', 'courts', 'spot'])

export function assembleCampus(kit, world) {
  const amenities = amenityZones(places), onsite = onsiteZones(places)
  kit.keepClear((x, z, r) => amenities(x, z, r) || onsite(x, z, r))
  const grounds = landscape(kit, world, places, campusPaths)
  kit.keepClear(null)
  buildAmenities(kit, places)
  buildOnsiteSpots(kit, places)
  for (const [index, place] of places.entries()) {
    kit.transformPlace(place)
    if (place.kind === 'gate') gate(kit, place)
    else if (!outdoorPlaces.has(place.kind)) academicBuilding(kit, place, index)
    kit.transformPlace(null)
  }
  return grounds
}
