import createElement from 'lucide/dist/esm/lucide/src/createElement.js'
import MapIcon from 'lucide/dist/esm/lucide/src/icons/map.js'
import CompassIcon from 'lucide/dist/esm/lucide/src/icons/compass.js'
import RouteIcon from 'lucide/dist/esm/lucide/src/icons/route.js'
import BookmarkIcon from 'lucide/dist/esm/lucide/src/icons/bookmark.js'
import MapPinIcon from 'lucide/dist/esm/lucide/src/icons/map-pin.js'
import InfoIcon from 'lucide/dist/esm/lucide/src/icons/info.js'
import ChevronRightIcon from 'lucide/dist/esm/lucide/src/icons/chevron-right.js'
import ChevronDownIcon from 'lucide/dist/esm/lucide/src/icons/chevron-down.js'
import SearchIcon from 'lucide/dist/esm/lucide/src/icons/search.js'
import XIcon from 'lucide/dist/esm/lucide/src/icons/x.js'
import BoxIcon from 'lucide/dist/esm/lucide/src/icons/box.js'
import MaximizeIcon from 'lucide/dist/esm/lucide/src/icons/maximize.js'
import PlusIcon from 'lucide/dist/esm/lucide/src/icons/plus.js'
import MinusIcon from 'lucide/dist/esm/lucide/src/icons/minus.js'
import HandIcon from 'lucide/dist/esm/lucide/src/icons/hand.js'
import Building2Icon from 'lucide/dist/esm/lucide/src/icons/building-2.js'
import LandmarkIcon from 'lucide/dist/esm/lucide/src/icons/landmark.js'
import LibraryIcon from 'lucide/dist/esm/lucide/src/icons/library.js'
import TreesIcon from 'lucide/dist/esm/lucide/src/icons/trees.js'
import GoalIcon from 'lucide/dist/esm/lucide/src/icons/goal.js'
import DoorOpenIcon from 'lucide/dist/esm/lucide/src/icons/door-open.js'
import CarIcon from 'lucide/dist/esm/lucide/src/icons/car.js'
import ArrowUpRightIcon from 'lucide/dist/esm/lucide/src/icons/arrow-up-right.js'
import ArrowLeftIcon from 'lucide/dist/esm/lucide/src/icons/arrow-left.js'
import ArrowRightIcon from 'lucide/dist/esm/lucide/src/icons/arrow-right.js'
import UniversityIcon from 'lucide/dist/esm/lucide/src/icons/university.js'
import HospitalIcon from 'lucide/dist/esm/lucide/src/icons/hospital.js'
import UtensilsIcon from 'lucide/dist/esm/lucide/src/icons/utensils.js'
import ListIcon from 'lucide/dist/esm/lucide/src/icons/list.js'
import ArrowUpDownIcon from 'lucide/dist/esm/lucide/src/icons/arrow-up-down.js'

import LayersIcon from 'lucide/dist/esm/lucide/src/icons/layers.js'
import FootprintsIcon from 'lucide/dist/esm/lucide/src/icons/footprints.js'
import BedDoubleIcon from 'lucide/dist/esm/lucide/src/icons/bed-double.js'
import WarehouseIcon from 'lucide/dist/esm/lucide/src/icons/warehouse.js'
import SunIcon from 'lucide/dist/esm/lucide/src/icons/sun.js'
import MoonIcon from 'lucide/dist/esm/lucide/src/icons/moon.js'

const icons = {
  layers: LayersIcon,
  footprints: FootprintsIcon,
  map: MapIcon,
  compass: CompassIcon,
  route: RouteIcon,
  bookmark: BookmarkIcon,
  'map-pin': MapPinIcon,
  info: InfoIcon,
  'chevron-right': ChevronRightIcon,
  'chevron-down': ChevronDownIcon,
  search: SearchIcon,
  x: XIcon,
  box: BoxIcon,
  maximize: MaximizeIcon,
  plus: PlusIcon,
  minus: MinusIcon,
  hand: HandIcon,
  'building-2': Building2Icon,
  landmark: LandmarkIcon,
  library: LibraryIcon,
  trees: TreesIcon,
  goal: GoalIcon,
  'door-open': DoorOpenIcon,
  car: CarIcon,
  'arrow-up-right': ArrowUpRightIcon,
  'arrow-left': ArrowLeftIcon,
  'arrow-right': ArrowRightIcon,
  university: UniversityIcon,
  hospital: HospitalIcon,
  utensils: UtensilsIcon,
  list: ListIcon,
  'arrow-up-down': ArrowUpDownIcon,
  'bed-double': BedDoubleIcon,
  warehouse: WarehouseIcon,
  sun: SunIcon,
  moon: MoonIcon,
}
const cache = new Map()
export function icon(name, size = 18) {
  const key = name + size
  if (!cache.has(key))
    cache.set(
      key,
      createElement(icons[name] || icons['map-pin'], {
        width: size,
        height: size,
        'stroke-width': 1.7,
        'aria-hidden': 'true',
      }).outerHTML,
    )
  return cache.get(key)
}
