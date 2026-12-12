import { blockBEntrance, rearRoofHeight } from './block-b-layout.js'
import { buildRoutingGraph } from './routing/graph.js'
import { createRouter } from './routing/query.js'
import { dist, projectOntoSegment } from './routing/geometry.js'
import { blockDEntrance } from './block-d-layout.js'
import { blockALayout, blockELayout, blockFLayout, blockNLayout } from './teaching-layouts.js'
import { canteenLayout } from './canteen-layout.js'
import { examinationCell, libraryLayout } from './library-layout.js'
import { hospitalLayout, medicalLayout, outpatientLayout } from './clinical-layouts.js'
import { gymLayout, laundryLayout } from './service-buildings.js'
import { adminLayout } from './admin-block.js'
import { barrelHall, boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel, hostelPorchDepth } from './hostel-layouts.js'
import { foodLeCafe, yubaKiosk } from './cafe-layouts.js'

// Metric campus frame centered at 26.95803° N, 81.00008° E. See SOURCES.md.
export function projectGeo(lon, lat) {
  return [Math.round((lon - 81.00008) * 992500) / 10, Math.round((26.95803 - lat) * 1107900) / 10];
}

// Model envelopes follow the long axis of the mapped campus buildings.
// Dimensions and entrances are interpreted from footprints and an oblique aerial.
function place(id, name, shortName, category, kind, style, center, size, footprintId, pin, approach, description,
  rotation = kind === 'gate' ? 1.10 : -0.466) {
  const [x,z] = center, [w,d,h] = size;
  return {id,name,shortName,category,kind,style,x,z,w,d,h,rotation,footprintId,
    lon:pin?.[0], lat:pin?.[1], approach, description};
}

const libraryPlacement = { x: -15, z: 24, rotation: -0.466 };
const blockBPlacement = { x: -88, z: -48, rotation: -0.466 };

export const places = [
  place("block-a", "Academic Block A", "Block A", "Academic", "academic", "studio",
    blockALayout.center, blockALayout.size, "69dca083-9bfe-4604-8b47-b1cae7d5e8a4", [80.998045, 26.957889], "Main avenue",
    "The narrow three-storey wing beside the Administration Block, with blue pointed-arch bays. It houses the Scholarship Cell, whose door faces the paved court shared with the Administration Block. It has its own entrance, separate from the Administration Block's. Walks and directions end outside that door: the interior is not modeled.",
    blockALayout.yaw),
  place("block-b", "Academic Block B", "Block B", "Academic", "academic", "courtyard",
    [blockBPlacement.x, blockBPlacement.z], [119, 63, rearRoofHeight], "806c2ed5-6846-45e8-b806-b8bc32b90954", [80.999044, 26.958108], "Main avenue",
    "Two short stairways lead through the lawn-side wing into the palm courtyard. The rear of the block has rooftop solar arrays and a curved, stepped terrace."),
  place("block-d", "Academic Block D", "Block D", "Academic", "academic", "courtyard",
    [-37, 86], [54, 41, 17.7], "1edf92fe-8cea-41e7-a33c-82a0519f0c2f", [80.999438, 26.957193], "Main avenue",
    "Twin stair towers frame the covered entrance beside the canteen. Walk through the portico to the courtyard. Solar panels and water tanks sit on the roof."),
  place("block-e", "Academic Block E", "Block E", "Academic", "academic", "lecture",
    [27, 120], [blockELayout.d, blockELayout.w, 22.3], "d0785220-9deb-45a7-8c30-43ed92888088", [81.000316, 26.957178], "Ground perimeter",
    "Pointed stair towers face the playing ground. The field-side entrance leads to a courtyard with recessed galleries and blue diamond panels."),
  place("block-f", "Academic Block F", "Block F", "Academic", "academic", "labs",
    [59, 60], [blockFLayout.w, blockFLayout.d, 23.7], "7147528d-e820-43a2-8506-997ae0901490", [81.000523, 26.95757], "Main avenue",
    "Panelled galleries wrap around the teaching wing. The avenue entrance opens into the central courtyard. Solar panels, service roofs and water tanks line the roof."),
  place("library", "Central Library · Block C", "Central Library", "Academic", "library", "library",
    [libraryPlacement.x, libraryPlacement.z], [libraryLayout.w, libraryLayout.d, 30], "6f50f3b0-132b-4717-a203-019352ee6355", [81.000028, 26.957692], "Main avenue",
    "Recessed window bands, claret stair roofs and a glazed barrel skylight distinguish the Central Library. The atrium section shows its galleries, stairs, shelves and reading tables."),
  place("block-n", "Medical Academic Block N", "Block N", "Academic", "academic", "lecture",
    [16, -19], [blockNLayout.w, blockNLayout.d, blockNLayout.deck], "0cdfb3ae-6234-4c3c-9318-61b14800b840", null, "North drive",
    "The university prospectus labels the lavender building behind the library Medical Academic Block N and lists Anatomy on the first floor. The fitted map footprint and the walk-in lobby on North Drive are interpreted."),
  place("medical", "Medical Block", "Medical Block", "Academic", "academic", "medical",
    [98, -37], medicalLayout.size, "11258567-e6bb-4e00-9276-d144aaf3ebc1", [81.001097, 26.95829], "Medical drive",
    "The tall white block beside Medical Drive has sage piers framing round-headed windows, and a full-height maroon pointed arch recessed into its long front and east end. Campus reels show this design on Block J, which is likely this building."),
  place("ground", "University Ground", "University Ground", "Grounds", "ground", "oval",
    [174, 133], [161, 162, 0.3], null, [81.001433, 26.956979], "Main avenue",
    "The southeastern playing ground has an open grass outfield, a cricket wicket, courts and floodlights, with a line of flags along its frontage. A long open steel-truss hall with INTEGRAL UNIVERSITY signs stands just outside its south-west edge and hosts convocation and Friday prayers."),
  place("garden", "Campus Lawn", "Campus Lawn", "Grounds", "garden", "garden",
    [-151, 32], [53, 46, 0.2], null, [80.998544, 26.957744], "Main avenue",
    "The landscaped lawn and palms form a gathering space between the Administration Block, Block B and the canteen."),
  place("auditorium", "Central Auditorium", "Auditorium", "Amenities", "spot", "entrance",
    [-30.0, 46.3], [4, 4, 0.3], null, [80.999788, 26.957624], "Main avenue",
    "The auditorium's red-framed canopy and star-shaped entrance are visible in the campus film. Its central doors open onto the top of a tiered hall of red seats in three blocks, which the Interior view shows and walk mode can enter."),
  place("examination-cell", "Examination Cell", "Examination Cell", "Academic", "spot", "entrance",
    entranceFromOffset(libraryPlacement, [examinationCell.x, examinationCell.z]), [3, 3, 0.3], null, null, "Main avenue",
    "The campus tour shows a separate entrance at the foot of the library’s west stair tower. Its sign lists the Examination Cell on the sixth floor. Directions end at the entrance."),
  place("cafeteria", "Central Canteen", "Central Canteen", "Amenities", "cafe", "terrace",
    [-92, 66], [18, 43, 6], "23abece5-89f2-4cf2-a517-c22a9236435a", [80.999202, 26.957452], "Main avenue",
    "The single-storey canteen between the lawn and Academic Block D, run as The Lucknow Canteen, has green-tinted glazing over a white dado under a curved blue metal roof. Enter by the north doors under the teal sign at the end of the avenue footpath. Inside, steel tables with green chairs face the serving counters. Glass doors and red steps also face Block D."),
  // Two small cafés modeled with the campus amenities (cafe-layouts.js): spots
  // reached by routing-only links (see cafeLinks), so no walk is drawn for them.
  place("yuba-coffee", "Yuba Coffee", "Yuba Coffee", "Amenities", "spot", "entrance",
    entranceFromOffset(blockBPlacement, [yubaKiosk.lx, yubaKiosk.lz]), [yubaKiosk.width, yubaKiosk.depth, yubaKiosk.canopy], null, null, "Library walk",
    "A Coffee Day counter at the south-east corner of Academic Block B's east wing, with a glass counter under a deep canopy with an orange fascia. Order from the paved walk in front of it, a few steps off the Library walk. Block B's side door beside it is kept shut: enter Block B by its front doors on the lawn side.",
    blockBPlacement.rotation),
  place("food-le-cafe", "Food Le Cafe", "Food Le Cafe", "Amenities", "spot", "entrance",
    [foodLeCafe.x, foodLeCafe.z], [foodLeCafe.length, foodLeCafe.width, foodLeCafe.wall + foodLeCafe.plinth], null, null, "Block D approach",
    "A small glazed café under a blue roof at the Central Canteen's south-east corner, with its name in red script on a white board over the door. The door faces Block D across the paved forecourt.",
    foodLeCafe.yaw),
  place("admin-block", "Administration Block", "Admin Block", "Academic", "admin", "admin",
    [-193, 24], adminLayout.size, "1fcf6b71-eee6-4577-979c-b3a6ada42b6c", [80.998064, 26.957747], "West walk",
    "White walls and a curved canopy face the Campus Lawn. The building houses university administration and the campus masjid. Walk inside from the lawn side or from its own door on the avenue."),
  place("gym", "University Gymnasium", "Gym", "Amenities", "gym", "gym",
    [24, -72], [23, 11, 6], "a2652029-6fd4-4f82-a2da-11ed28afd7fa", [81.000277, 26.958642], "Medical drive",
    "The Integral University Sports Academy gymnasium faces the drive by the northern parking area. Its training floor has rows of treadmills and stationary bikes, mirrors, trophy shelves and blue-grey rubber tiles."),
  place("laundry", "Campus Laundry", "Laundry", "Amenities", "service", "service",
    laundryLayout.center, laundryLayout.size, "d007c6b3-e27f-42b0-9d41-9847bb064d53", [81.000566, 26.958665], "Medical drive",
    "A long service shed under parallel corrugated roof ridges, tagged as a laundry in OpenStreetMap. Roller shutters face the drive.",
    laundryLayout.yaw),
  place("opd", "OPD Building", "Outpatient Dept.", "Amenities", "hospital", "clinical",
    [77, 20], outpatientLayout.size, "d1185b45-fda1-479d-bb49-18e5de997f01", [81.000833, 26.957721], "North drive",
    "The outpatient building sits between Block F and the medical campus drive. Its entrance opens into a long lobby of glass-fronted consultation rooms and a round atrium of white columns and galleries under a glass dome; the atrium section shows it, and walk mode can enter it."),
  place("hospital", "Integral Hospital · Block H", "Integral Hospital", "Amenities", "hospital", "clinical",
    [241, 16], hospitalLayout.size, "6d3217c1-0813-4f19-8f37-b3341ec96eaf", [81.002097, 26.958187], "Hospital approach",
    "Stepped ward wings flank the glazed tower and red-trimmed external stairs. Red IIMS&R lettering spans the west roof. On the west, a low annex with an octagonal pavilion faces a red-brick forecourt, parking and a circular garden. The east frontage includes signs for Emergency and the Blood Bank."),
  place("parking", "University Parking", "Parking", "Access", "parking", "parking",
    [3, -89], [45, 19, 0.2], null, [81.00015, 26.95882774298993], "Medical drive",
    "The parking area sits just inside the northern part of campus near Gate 2."),
  place("gate", "Gate 1", "Gate 1", "Access", "gate", "gate",
    [-197.4, -32.3], [21, 6, 6.5], null, [80.99804, 26.958337], "Main avenue",
    "The main entrance from Kursi Road. Raised green INTEGRAL UNIVERSITY letters span a white beam from a blue-banded pillar to the guard house, in line with the white-piered railing along the road.",
    0.811),
  place("gate-2", "Gate 2", "Gate 2", "Access", "gate", "gate",
    [-107.86, -128.18], [21.5, 6, 6.6], null, [80.998957, 26.959177], "Medical drive",
    "The hospital entrance from Kursi Road. Cream rusticated pillars carry a grey gantry lettered INTEGRAL INSTITUTE OF MEDICAL SCIENCES & RESEARCH, and an INTEGRAL HOSPITAL panel stands on the railed island between the two openings.",
    0.84),
  // Residential quarter east and north of the hospital. Names come from Overture
  // Maps places; outlines are measured from satellite imagery. See SOURCES.md.
  place("girls-hostel", "Girls Hostel", "Girls Hostel", "Residential", "hostel", "hostel",
    girlsHostel.center, girlsHostel.size, null, [81.002862, 26.959654], "Hall road",
    "A nine-storey hostel of parallel wings closed by a long south range. Cream walls, maroon recessed bays with arched windows and a curved canopy over the green-arched entrance follow the university's hostel photographs. The university lists girls' hostels for more than 3,500 residents.",
    girlsHostel.yaw),
  place("girls-old-hostel", "Girls Old Hostel", "Girls Old Hostel", "Residential", "hostel", "hostel",
    girlsOldHostel.center, girlsOldHostel.size, "a0e2ad9d-fdb9-43a7-a8c2-7bd5b24e6f07", [81.002584, 26.958487], "Hall road",
    "An earlier three-storey courtyard hostel north of the hospital. The mapped outline gives its plan and an estimated 11.8 m height.",
    girlsOldHostel.yaw),
  place("barrel-hall", "Barrel-roof Hall", "Barrel Hall", "Amenities", "hall", "hall",
    barrelHall.center, barrelHall.size, "c484a915-84d4-424b-9f90-e7e953ad7dd4", null, "Hall road",
    "A long white membrane vault on a low colonnade, seen in satellite imagery beside the Girls Old Hostel. Its use is unconfirmed. The university's hostel page shows an open-sided dining hall under a steel-truss roof, which may be this building.",
    barrelHall.yaw),
  place("boys-hostel-south", "Boys Hostel · South Complex", "Boys Hostel (S)", "Residential", "hostel", "hostel",
    boysHostelSouth.center, boysHostelSouth.size, null, null, "Hostel road",
    "White courtyard wings with blue bands, round corner towers with small blue domes and solar tables on the roofs. The scalloped blue dome crowns a raised entrance tower of stacked arched loggias facing the palm lawn. The university lists boys' hostels across several blocks.",
    boysHostelSouth.yaw),
  place("boys-hostel-north", "Boys Hostel · North Complex", "Boys Hostel (N)", "Residential", "hostel", "hostel",
    boysHostelNorth.center, boysHostelNorth.size, null, null, "Hostel road",
    "A second domed courtyard complex facing its neighbour across a palm lawn, with the same raised dome tower, corner turrets and rooftop solar tables. Its northern wings are simplified from partial imagery.",
    boysHostelNorth.yaw),
  place("boys-hall-4", "Boys Hostel Hall 4", "Hall 4", "Residential", "hostel", "hostel",
    boysHall4.center, boysHall4.size, null, [81.005373, 26.957837], "Hostel east lane",
    "A plainer four-storey hostel block east of the domed complex, named from a public map listing.",
    boysHall4.yaw),
  place("gate-3", "Gate 3 · East Gate", "Gate 3", "Access", "gate", "gate",
    [330.1, 10.5], [12, 4, 5], null, [81.0034059, 26.9579356], "East gate road",
    "The gate between the hostel road and the University Ground has peach pillars, a pale beam with raised green INTEGRAL UNIVERSITY letters, slatted steel leaves with a gold monogram and a peach gatehouse with an arched hood.",
    -0.436),
];

export const placeById = new Map(places.map(item => [item.id,item]));
const lane = (name,kind,width,points,segmentWidths) => ({name,kind,width,points,segmentWidths});

// Projected centerlines from the local Overture extract, joined at tile seams.
export const paths = [
  lane("Kursi Road", "external", 12, [[-330.3, 107.5], [-304.7, 71.2], [-267.8, 29.1], [-266.2, 27.3], [-257.3, 17.1], [-254.1, 13.8], [-204.2, -38.8], [-140.0, -106.3], [-128.5, -119.2], [-120.3, -128.3], [-96.9, -154.4], [-78.7, -174.8], [-59.2, -194.9]]),
  lane("Main avenue", "drive", 6.5, [[-204.2, -38.8], [-126.1, 4.5], [-81.4, 29.1], [-65.9, 37.6], [-0.4, 71.0], [31.3, 86.3], [69.6, 104.9], [85.7, 112.4], [91.1, 114.9], [122.8, 46.9], [132.4, 29.1], [138.8, 17.2], [140.5, 14.0], [144.2, 7.1], [149.1, -2.0], [158.5, -19.4], [179.9, -67.8]]),
  lane("Medical drive", "drive", 5, [[-127.5, -132.3], [-120.3, -128.3], [-2.9, -68.2], [31.3, -50.7], [144.2, 7.1]]),
  // The OPD stretch of North drive is a broad avenue in a 2024 campus tour: pale
  // concrete, a checkerboard tile strip and red paver edges between striped kerbs.
  lane("North drive", "drive", 5, [[-135.4, -124.0], [-128.5, -119.2], [-8.4, -57.9], [31.3, -37.6], [138.8, 17.2]], [5, 5, 5, 9]),
  lane("Link road", "walk", 3, [[-2.9, -68.2], [-8.4, -57.9]]),
  lane("South approach", "drive", 5, [[-262.4, 29.1], [-228.9, 44.6], [-215.5, 50.9], [-187.8, 63.8], [-109.3, 101.2], [-64.6, 119.9], [-38.0, 131.1], [29.6, 168.7], [31.3, 169.9], [98.1, 218.0], [110.3, 229.1]]),
  lane("Ground perimeter", "walk", 4, [[140.5, 14.0], [170.3, 29.1], [197.2, 42.7], [292.7, 90.8], [243.2, 192.2], [213.6, 253.5], [56.0, 173.5], [85.7, 112.4]]),
  lane("Hospital approach", "drive", 5, [[149.1, -2.0], [194.4, 21.2], [195.5, 29.1], [197.2, 42.7]]),
  lane('West walk','walk',3.2,[[-204.2,-38.8],[-156,-13],[-169,14],[-185,50],[-190,59],[-187.8,63.8]]),
  // The walk runs between the library and Block B's east wing. Between the
  // buildings it runs straight and broad (site owner, December 2026): wall to wall
  // past Yuba Coffee and the library, then centred with even margins between
  // Block B and Block N.
  lane('Library walk','walk',3.4,[[-65.9,37.6],[-47,12],[-39.7,6.7],[-34.2,-1.5],[-29.3,-11.4],[-22.4,-20.2],[-9,-47],[-8.4,-57.9]],
    [3.4,4.4,5.6,5.6,5.6,6,3.4]),
  lane('Medical footpath','walk',3,[[138.8,17.2],[140.5,14],[144.2,7.1]]),
  // Paved crossings over the planted strip between North drive and Medical drive
  // (site owner, December 2026): by the OPD and Medical Block approaches, and by
  // the Block N and Laundry approaches. Each joins the two approach junctions.
  lane('Medical crossing','walk',3,[[84.002,-10.734],[87.669,-21.841]]),
  // Overture and OpenStreetMap centerlines into the residential quarter. The
  // Overture loop north of the Girls Hostel crosses the building in imagery and is omitted.
  lane('Hostel road','drive',6,[[179.9,-67.8],[195,-59],[242,-37],[303,-7],[332.3,5.6],[341.7,9.2],[369.4,-35.6],[412,-83.3],[442,-121.337],[460.9,-145.3]]),
  lane('East gate road','drive',5,[[292.7,90.8],[330.1,10.5],[332.3,5.6]]),
  lane('Girls hostel road','drive',5,[[442,-121.337],[426,-130],[391,-142],[373,-153],[360,-165]]),
  lane('Hall road','drive',5,[[195,-59],[203,-58],[205,-60],[205,-77],[212,-92],[250,-140],[255,-172]]),
  // Imagery shows a track east of the domed complexes leading down to Hall 4.
  lane('Hostel east lane','drive',4.5,[[460.9,-145.3],[540,-125],[562,-100],[575,-60],[545,10]]),
];

// Entrances visible in the campus images supersede the box-edge estimates.
// Values are building-local metres, matching the modeled porch and steps.
const entranceOffsets = {
  // Block A's own door on the court side; building-local, just outside its steps.
  'block-a': [blockALayout.size[0] / 2 + 1.2, blockALayout.door.lz],
  cafeteria: [canteenLayout.northDoor.x, -placeById.get('cafeteria').d / 2 - 0.45],
  'block-b': blockBEntrance,
  'block-d': blockDEntrance,
  'block-e': blockELayout.entrance,
  'block-f': blockFLayout.entrance,
  'block-n': blockNLayout.entrance,
  library: libraryLayout.entrance,
  auditorium: libraryLayout.auditorium.entrance,
  'examination-cell': examinationCell.entrance,
  hospital: hospitalLayout.entrance,
  medical: medicalLayout.entrance,
  opd: outpatientLayout.entrance,
  'admin-block': adminLayout.entrance,
  gym: [gymLayout.entryX, 7.1],
  laundry: [-laundryLayout.size[0] * .27, laundryLayout.size[1] / 2 + 2.3],
  'barrel-hall': [barrelHall.size[0] / 2 + 1, barrelHall.entryZ],
  // End the route on the path just before the raised porch.
  'boys-hostel-south': [boysHostelSouth.entrance[0], boysHostelSouth.entrance[1] + hostelPorchDepth + 2.9],
  'boys-hostel-north': [boysHostelNorth.entrance[0], boysHostelNorth.entrance[1] + hostelPorchDepth + 2.9],
  'boys-hall-4': [boysHall4.entrance[0], boysHall4.entrance[1] + hostelPorchDepth + 2.9],
  'girls-hostel': [girlsHostel.entrance[0], girlsHostel.entrance[1] + 5],
  'girls-old-hostel': [girlsOldHostel.entrance[0], girlsOldHostel.entrance[1] + 5],
  // At Yuba Coffee's counter (Block B frame), and on the paving outside Food Le Cafe's door.
  'yuba-coffee': [yubaKiosk.lx + yubaKiosk.counter.u, yubaKiosk.lz + yubaKiosk.counter.v],
  'food-le-cafe': [foodLeCafe.door.u, foodLeCafe.door.v],
};
function entranceFromOffset(place, [x,z]) {
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation);
  return [place.x + x*c + z*s, place.z - x*s + z*c];
}

function nearestPoint(target, path) {
  let bestDistance = Infinity, best;
  for (let i=1; i<path.points.length; i++) {
    const a = path.points[i-1], b = path.points[i];
    const dx = b[0]-a[0], dz = b[1]-a[1], length2 = dx*dx+dz*dz;
    if (!length2) continue;
    const t = Math.max(0,Math.min(1,((target[0]-a[0])*dx+(target[1]-a[1])*dz)/length2));
    const point = [a[0]+t*dx, a[1]+t*dz], distance = Math.hypot(point[0]-target[0],point[1]-target[1]);
    if (distance < bestDistance) { bestDistance=distance; best=point; }
  }
  return best;
}
// The Block N crossing starts on North drive itself (exactly, so it splits the drive).
paths.push(lane('Block N crossing','walk',3,[nearestPoint([28.2,-39.19], paths.find(p => p.name === 'North drive')),[33.708,-49.467]]));
const entranceBuildings = { auditorium: 'library', 'examination-cell': 'library', 'yuba-coffee': 'block-b' };
const approachBends = {
  // To the court's mouth beyond Block A's end (Administration Block frame, see
  // approachBendFrames); the court itself is crossed by a routing-only link below.
  // Leaves the avenue west of where the Gate 1 guide walks.
  'block-a': [[-21.5, -38.4], [-13.5, -27]],
  cafeteria: [[entranceOffsets.cafeteria[0], entranceOffsets.cafeteria[1] - 4.8]],
  'boys-hostel-south': [[-8, entranceOffsets['boys-hostel-south'][1]]],
  // Approach along the lawn side of the west corner tower.
  'boys-hostel-north': [[-boysHostelNorth.size[0] / 2 - 7, entranceOffsets['boys-hostel-north'][1]]],
  'boys-hall-4': [[27, -21], [27, entranceOffsets['boys-hall-4'][1]]],
};
// Bends given in another building's frame (the court belongs to both blocks).
const approachBendFrames = { 'block-a': 'admin-block' };
// Paved courts crossed without a drawn walk (no kerbs among the parked cars): from
// the approach's last bend through these points (same frame) to the entrance, as a
// routing-only link. Block A: up the court between its wall and the parked cars.
const courtLinks = { 'block-a': [[-17.6, -12]] };
// The cafés are reached over paving that is already drawn, by routing-only links
// (from the named path's nearest point, or its end, through any bends given in the
// café's own frame, to the entrance). Yuba Coffee: straight off the Library walk,
// never through Block B's shut side door beside it. Food Le Cafe: from the end of
// the Block D approach, across the forecourt and round the café's corner.
const cafeLinks = {
  'yuba-coffee': { from: 'nearest', bends: [] },
  'food-le-cafe': { from: 'end', bends: [[8.87, -2.59]] },
};
for (const item of places) {
  const path = paths.find(p => p.name === item.approach);
  const offset = entranceOffsets[item.id];
  const front = placeById.get(entranceBuildings[item.id]) ?? item;
  const knownEntrance = offset ? entranceFromOffset(front, offset) : null;
  const bendFrame = placeById.get(approachBendFrames[item.id]) ?? front;
  const bends = (approachBends[item.id] ?? []).map(point => entranceFromOffset(bendFrame, point));
  const roadPoint = nearestPoint(bends[0] ?? knownEntrance ?? [item.x,item.z],path);
  const dx = roadPoint[0]-item.x, dz = roadPoint[1]-item.z;
  const c = Math.cos(item.rotation), s = Math.sin(item.rotation);
  const u = dx*c-dz*s, v = dx*s+dz*c;
  const scale = Math.min(1,(item.w/2)/Math.abs(u),(item.d/2)/Math.abs(v));
  item.entrance = knownEntrance ?? [item.x+dx*scale,item.z+dz*scale];
  if (cafeLinks[item.id]) continue;
  if (Math.hypot(item.entrance[0]-roadPoint[0],item.entrance[1]-roadPoint[1])>0.01) {
    // An approach that ends at a court (courtLinks) stops at its last bend.
    const points = courtLinks[item.id] ? [roadPoint, ...bends] : [roadPoint, ...bends, item.entrance];
    paths.push(lane(item.shortName+' approach','walk',2.8,points));
  }
}

// Known staircase entrances end at the apron in the route graph. They still
// require stairs to reach the doorway even if the approach itself is flat.
const stairEntrances = new Set(['library', 'auditorium', 'block-a', 'block-b', 'block-d', 'block-e', 'block-f',
  'block-n', 'examination-cell', 'admin-block', 'hospital', 'girls-hostel']);

// Each place lists its entrances: the main one every route has used, and any
// others with what they allow. `arrive` and `depart` say whether routes may end
// or start there; `stairs` excludes it from stairs-free routes.
for (const item of places) item.entrances = [{ id: 'main', point: item.entrance, arrive: true, depart: true, stairs: stairEntrances.has(item.id) }];
// The Administration Block's own avenue door (not shared with Block A), with the
// drawn approach from the avenue that used to lead there.
{
  const admin = placeById.get('admin-block');
  const front = -adminLayout.size[1] / 2;
  const point = entranceFromOffset(admin, [adminLayout.avenueEntry.x, front - 0.65]);
  const apron = entranceFromOffset(admin, [adminLayout.avenueEntry.x, front - 5.45]);
  paths.push(lane('Admin Block avenue approach', 'walk', 2.8, [nearestPoint(apron, paths.find(p => p.name === 'Main avenue')), apron, point]));
  admin.entrances.push({ id: 'avenue', label: 'Avenue door', point, arrive: true, depart: true, stairs: false });
}
// Routing-only links (not drawn): from a path to an entrance that has no approach lane.
const connectors = [];
for (const [id, through] of Object.entries(courtLinks)) {
  const item = placeById.get(id), frame = placeById.get(approachBendFrames[id]) ?? item;
  const start = paths.find(p => p.name === item.shortName + ' approach').points.at(-1);
  connectors.push({ name: item.shortName + ' court', points: [start, ...through.map(p => entranceFromOffset(frame, p)), item.entrance] });
}
for (const [id, { from, bends }] of Object.entries(cafeLinks)) {
  const item = placeById.get(id), path = paths.find(p => p.name === item.approach);
  const start = from === 'end' ? path.points.at(-1) : nearestPoint(item.entrance, path);
  connectors.push({ name: item.shortName + ' link', points: [start, ...bends.map(p => entranceFromOffset(item, p)), item.entrance] });
}
// Block B's side door by Yuba Coffee is kept shut, so it is not an entrance.

export const routingGraph = buildRoutingGraph({ paths, connectors, terminals: places.flatMap(p => p.entrances.map(e => e.point)) });
export const router = createRouter(routingGraph, { places });
export { projectOntoSegment };

/**
 * Where Walk here starts for a place whose drawn approach stops short of its door
 * (Block A's ends at the court it shares with the Administration Block, so its
 * last bend is out by the avenue): on the last stretch, `back` metres from the
 * door and facing it, as { point, yaw } in walk-mode terms. Null for other places.
 */
export function doorStretchStart(place, back = 6) {
  const approach = paths.find(p => p.kind === 'walk' && p.name === `${place.shortName} approach`);
  const end = approach?.points.at(-1);
  if (!end || dist(end, place.entrance) <= back) return null;
  const route = router.route({ from: { point: end }, to: { placeId: place.id } });
  if (!route.ok) return null;
  let left = back;
  for (let i = route.points.length - 1; i > 0; i--) {
    const a = route.points[i], b = route.points[i - 1], length = dist(a, b);
    if (length >= left) {
      const point = [a[0] + (b[0] - a[0]) * left / length, a[1] + (b[1] - a[1]) * left / length];
      return { point, yaw: Math.atan2(a[0] - point[0], point[1] - a[1]) };
    }
    left -= length;
  }
  return null;
}

export function hasStairEntrance(id) {
  return stairEntrances.has(id);
}

/** Metres from `point` to the nearest pedestrian edge (for explaining a failed route). */
export const distanceToPaths = point => router.distanceToPaths(point);

// Compatibility wrappers: the earlier routing API on top of the router.

/** The shortest pedestrian path between two places' entrances. */
export function getRoute(fromId, toId, options) {
  const result = router.route({ from: { placeId: fromId }, to: { placeId: toId }, options: options ?? {} });
  if (!result.ok) return null;
  if (result.arrived) return { points: result.points, distance: 0, steps: [`You are at ${placeById.get(toId).name}.`] };
  return { points: result.points, distance: Math.round(result.distance), steps: result.steps, legs: result.legs, entranceId: result.entranceId };
}

/** A route from a walkable point to a place, joining the nearest reachable paths. */
export function getRouteFromPoint(origin, toId, canReach, maxDistance = 72, options) {
  const result = router.route({ from: { point: origin }, to: { placeId: toId }, options: { ...options, canReach, maxDistance } });
  return result.ok ? { points: result.points, distance: Math.round(result.distance), steps: result.steps, entranceId: result.entranceId } : null;
}

/**
 * A route from `origin` to an arbitrary walkable `target` point (a person, a
 * bench) over the pedestrian graph.
 */
export function getRouteToPoint(origin, target, canReach, maxDistance = 72, options) {
  const result = router.route({ from: { point: origin }, to: { point: target }, options: { ...options, canReach, maxDistance } });
  return result.ok ? { points: result.points, distance: Math.round(result.distance), steps: result.steps } : null;
}
