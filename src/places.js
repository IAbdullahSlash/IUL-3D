import { blockBEntrance, rearRoofHeight } from './block-b-layout.js'
import { blockDEntrance } from './block-d-layout.js'
import { blockALayout, blockELayout, blockFLayout, blockNLayout } from './teaching-layouts.js'
import { canteenLayout } from './canteen-layout.js'
import { examinationCell, libraryLayout } from './library-layout.js'
import { hospitalLayout, medicalLayout, outpatientLayout } from './clinical-layouts.js'
import { gymLayout, laundryLayout } from './service-buildings.js'
import { adminLayout } from './admin-block.js'
import { barrelHall, boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel, hostelPorchDepth } from './hostel-layouts.js'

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

export const places = [
  place("block-a", "Academic Block A", "Block A", "Academic", "academic", "studio",
    blockALayout.center, blockALayout.size, "69dca083-9bfe-4604-8b47-b1cae7d5e8a4", [80.998045, 26.957889], "Main avenue",
    "The narrow three-storey wing beside the Administration Block, with blue pointed-arch bays. It houses the Scholarship Cell, whose door faces the paved court shared with the Administration Block. Access from the main avenue is through the entrance in the adjacent Administration Block.",
    blockALayout.yaw),
  place("block-b", "Academic Block B", "Block B", "Academic", "academic", "courtyard",
    [-88, -48], [119, 63, rearRoofHeight], "806c2ed5-6846-45e8-b806-b8bc32b90954", [80.999044, 26.958108], "Main avenue",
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
  place("admin-block", "Administration Block", "Admin Block", "Academic", "admin", "admin",
    [-193, 24], adminLayout.size, "1fcf6b71-eee6-4577-979c-b3a6ada42b6c", [80.998064, 26.957747], "West walk",
    "White walls and a curved canopy face the Campus Lawn. The building houses university administration and the campus masjid. Walk inside from the avenue door shared with Block A."),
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
  'block-a': [adminLayout.avenueEntry.x, -adminLayout.size[1] / 2 - 0.65],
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
const entranceBuildings = { auditorium: 'library', 'examination-cell': 'library', 'block-a': 'admin-block' };
const approachBends = {
  'block-a': [[entranceOffsets['block-a'][0], entranceOffsets['block-a'][1] - 4.8]],
  cafeteria: [[entranceOffsets.cafeteria[0], entranceOffsets.cafeteria[1] - 4.8]],
  'boys-hostel-south': [[-8, entranceOffsets['boys-hostel-south'][1]]],
  // Approach along the lawn side of the west corner tower.
  'boys-hostel-north': [[-boysHostelNorth.size[0] / 2 - 7, entranceOffsets['boys-hostel-north'][1]]],
  'boys-hall-4': [[27, -21], [27, entranceOffsets['boys-hall-4'][1]]],
};
for (const item of places) {
  const path = paths.find(p => p.name === item.approach);
  const offset = entranceOffsets[item.id];
  const front = placeById.get(entranceBuildings[item.id]) ?? item;
  const knownEntrance = offset ? entranceFromOffset(front, offset) : null;
  const bends = (approachBends[item.id] ?? []).map(point => entranceFromOffset(front, point));
  const roadPoint = nearestPoint(bends[0] ?? knownEntrance ?? [item.x,item.z],path);
  const dx = roadPoint[0]-item.x, dz = roadPoint[1]-item.z;
  const c = Math.cos(item.rotation), s = Math.sin(item.rotation);
  const u = dx*c-dz*s, v = dx*s+dz*c;
  const scale = Math.min(1,(item.w/2)/Math.abs(u),(item.d/2)/Math.abs(v));
  item.entrance = knownEntrance ?? [item.x+dx*scale,item.z+dz*scale];
  if (Math.hypot(item.entrance[0]-roadPoint[0],item.entrance[1]-roadPoint[1])>0.01) {
    const points = [roadPoint, ...bends, item.entrance];
    paths.push(lane(item.shortName+' approach','walk',2.8,points));
  }
}

// Split paths at every shared point and junction so modeled walkways and
// the routing graph always refer to the same geometry.
const key = p => p.map(n => Math.round(n * 1000) / 1000).join(',');
const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const graph = new Map();
const cross = (a,b) => a[0]*b[1] - a[1]*b[0];
const minus = (a,b) => [a[0]-b[0],a[1]-b[1]];
const segments = paths.flatMap(path => path.points.slice(1).map((b,i) => ({
  a: path.points[i], b, path,
})));
const candidates = [...paths.flatMap(path => path.points), ...places.map(p => p.entrance)];
for (let i=0; i<segments.length; i++) {
  const first = segments[i], r = minus(first.b,first.a);
  for (const second of segments.slice(i+1)) {
    const s = minus(second.b,second.a), denominator = cross(r,s);
    if (!denominator) continue;
    const gap = minus(second.a,first.a);
    const t = cross(gap,s)/denominator, u = cross(gap,r)/denominator;
    if (t>=0 && t<=1 && u>=0 && u<=1) candidates.push([first.a[0]+r[0]*t, first.a[1]+r[1]*t]);
  }
}
function link(a,b,name) {
  const start = key(a), end = key(b);
  if (!graph.has(start)) graph.set(start,[]);
  graph.get(start).push({ to:end, distance:dist(a,b), name });
}
for (const segment of segments) {
  const {a,b,path} = segment;
  if (path.kind === 'external') continue;
  const length = dist(a,b);
  const splitPoints = [...new Map(candidates.filter(p => Math.abs(dist(a,p)+dist(p,b)-length)<1e-6).map(p => [key(p),p])).values()]
    .sort((p,q) => dist(a,p)-dist(a,q));
  for (let i=1; i<splitPoints.length; i++) {
    link(splitPoints[i-1], splitPoints[i], path.name);
    link(splitPoints[i], splitPoints[i-1], path.name);
  }
}

const pointFor = node => node.split(',').map(Number);
const routeEdges = [...graph].flatMap(([node, edges]) => edges
  .filter(edge => node < edge.to)
  .map(edge => ({ a: pointFor(node), b: pointFor(edge.to), node, ...edge })));

export function projectOntoSegment(point, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSq)) : 0;
  return { point: [a[0] + t * dx, a[1] + t * dz], t };
}

// Known staircase entrances end at the apron in the route graph. They still
// require stairs to reach the doorway even if the approach itself is flat.
const stairEntrances = new Set(['library', 'auditorium', 'block-b', 'block-d', 'block-e', 'block-f',
  'block-n', 'examination-cell', 'admin-block', 'hospital', 'girls-hostel']);

export function hasStairEntrance(id) {
  return stairEntrances.has(id);
}

/** Shortest distances from `starts` ([node, cost] pairs) to every node, or until `finish` settles. */
function shortestTree(starts, finish, { stairsFree = false, stepFreeEdge } = {}) {
  const unvisited = new Set(graph.keys()), distances = new Map(), previous = new Map();
  for (const [node, cost] of starts) if (cost < (distances.get(node) ?? Infinity)) distances.set(node, cost);
  while (unvisited.size) {
    let nearest, best = Infinity;
    for (const node of unvisited) {
      const cost = distances.get(node) ?? Infinity;
      if (cost < best) { nearest = node; best = cost; }
    }
    if (!nearest || nearest === finish) break;
    unvisited.delete(nearest);
    for (const edge of graph.get(nearest)) {
      if (stairsFree && !stepFreeEdge?.(pointFor(nearest), pointFor(edge.to))) continue;
      const cost = best + edge.distance;
      if (cost < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to,cost);
        previous.set(edge.to,{ node:nearest, name:edge.name, distance:edge.distance });
      }
    }
  }
  return { distances, previous };
}
function pathTo({ previous }, finish) {
  const nodes = [finish], legs = [];
  let current = finish;
  while (previous.has(current)) {
    const step = previous.get(current);
    nodes.unshift(step.node);
    legs.unshift(step);
    current = step.node;
  }
  return { nodes, legs };
}

function shortestRoute(starts, finish, { stairsFree = false, stepFreeEdge } = {}) {
  const unvisited = new Set(graph.keys()), distances = new Map(starts), previous = new Map();
  while (unvisited.size) {
    let nearest, best = Infinity;
    for (const node of unvisited) {
      const cost = distances.get(node) ?? Infinity;
      if (cost < best) { nearest = node; best = cost; }
    }
    if (!nearest || nearest === finish) break;
    unvisited.delete(nearest);
    for (const edge of graph.get(nearest)) {
      if (stairsFree && !stepFreeEdge?.(pointFor(nearest), pointFor(edge.to))) continue;
      const cost = best + edge.distance;
      if (cost < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to,cost);
        previous.set(edge.to,{ node:nearest, name:edge.name, distance:edge.distance });
      }
    }
  }
  if (!distances.has(finish)) return null;
  const nodes = [finish], legs = [];
  let current = finish;
  while (previous.has(current)) {
    const step = previous.get(current);
    nodes.unshift(step.node);
    legs.unshift(step);
    current = step.node;
  }
  return { nodes, legs, distance: distances.get(finish) };
}

/** The shortest pedestrian path between two modeled entrances. */
export function getRoute(fromId, toId, options) {
  const from = placeById.get(fromId), to = placeById.get(toId);
  if (!from || !to || (options?.stairsFree && [fromId, toId].some(hasStairEntrance))) return null;
  const start = key(from.entrance), finish = key(to.entrance);
  if (start === finish) return {points:[from.entrance],distance:0,steps:[`You are at ${to.name}.`]};
  const route = shortestRoute([[start, 0]], finish, options);
  if (!route) return null;
  const points = route.nodes.map(pointFor);
  const instructions = [];
  for (const leg of route.legs) {
    if (instructions.at(-1)?.name === leg.name) instructions.at(-1).length += leg.distance;
    else instructions.push({name:leg.name,length:leg.distance});
  }
  const steps = instructions.map(leg => `Follow ${leg.name} for ${Math.round(leg.length)} m.`);
  steps.push(`Arrive at ${to.name}.`);
  return {points, distance:Math.round(route.distance), steps};
}

// Arbitrary positions join the graph at their projection onto nearby edges. Each
// join is a virtual node: the connector to it and the partial edges from it to the
// edge's two nodes obey the same rules as whole edges (reachability, and the
// stairs-free check when it is asked for). Joins up to JOIN_SLACK metres farther
// than the nearest reachable one compete, and the shortest whole journey wins.
// Off-path metres weigh OFF_PATH_WEIGHT times a path metre when choosing, so a
// straight line across a lawn or forecourt only wins when it saves real distance;
// the reported distance is unweighted.
const JOIN_SLACK = 12, OFF_PATH_WEIGHT = 1.5;
function joinsNear(point, maxDistance) {
  return routeEdges.map(edge => {
    const { point: on, t } = projectOntoSegment(point, edge.a, edge.b);
    return { edge, on, t, gap: dist(point, on) };
  }).filter(({ gap }) => gap <= maxDistance).sort((a, b) => a.gap - b.gap);
}
/** The reachable joins near `point` that may compete: within JOIN_SLACK of the nearest. */
function reachableJoins(point, maxDistance, reach) {
  const out = [];
  let limit = Infinity;
  for (const join of joinsNear(point, maxDistance)) {
    if (join.gap > limit) break;
    if (!reach(join)) continue;
    if (limit === Infinity) limit = join.gap + JOIN_SLACK;
    out.push(join);
  }
  return out;
}
const weighted = gap => gap * (OFF_PATH_WEIGHT - 1);
/** Whether walking the stretch `from` → `to` along a path edge is allowed. */
function partialAllowed(from, to, canReach, options) {
  if (dist(from, to) < 0.08) return true;
  if (options?.stairsFree) return !!options.stepFreeEdge?.(from, to);
  // A short probe from the join toward the node checks the start of the stretch;
  // the rest of the edge is path geometry the graph already vouches for.
  const sample = Math.min(1, 2 / dist(from, to));
  return canReach([from[0] + (to[0] - from[0]) * sample, from[1] + (to[1] - from[1]) * sample], from);
}
/** Graph entry costs from a join: [node, cost] for each end reachable along its edge. */
function joinStarts({ edge, on, t, gap }, canReach, options) {
  const starts = [];
  if (partialAllowed(on, edge.a, canReach, options)) starts.push([edge.node, gap + edge.distance * t]);
  if (partialAllowed(on, edge.b, canReach, options)) starts.push([edge.to, gap + edge.distance * (1 - t)]);
  return starts;
}
const sameEdge = (p, q) => (p.node === q.node && p.to === q.to) || (p.node === q.to && p.to === q.node);
const tidy = points => points.filter((p, i, all) => !i || dist(p, all[i - 1]) > 0.04);

/** Metres from `point` to the nearest pedestrian edge (for explaining a failed route). */
export function distanceToPaths(point) {
  let best = Infinity;
  for (const edge of routeEdges) best = Math.min(best, dist(point, projectOntoSegment(point, edge.a, edge.b).point));
  return best;
}

/** Connect to a reachable point along a pedestrian edge, in either direction. */
export function getRouteFromPoint(origin, toId, canReach, maxDistance = 72, options) {
  const to = placeById.get(toId);
  if (!to || !origin.every(Number.isFinite) || (options?.stairsFree && hasStairEntrance(toId))) return null;
  const finish = key(to.entrance);
  let best = null;
  for (const join of reachableJoins(origin, maxDistance, ({ on }) => canReach(on))) {
    if (best && join.gap + weighted(join.gap) >= best.score) break;
    const starts = joinStarts(join, canReach, options);
    if (!starts.length) continue;
    const tree = shortestTree(starts, finish, options);
    const total = tree.distances.get(finish);
    if (total === undefined) continue;
    const score = total + weighted(join.gap);
    if (best && score >= best.score) continue;
    best = { total, score, points: [origin, join.on, ...pathTo(tree, finish).nodes.map(pointFor)] };
  }
  if (!best) return null;
  return { points: tidy(best.points), distance: Math.round(best.total) };
}

/**
 * A route from `origin` to an arbitrary walkable `target` point (a person, a
 * bench) over the pedestrian graph: both ends join their reachable edges, the
 * target end may arrive from either node of its edge, and the shortest whole
 * journey over all those joins is returned.
 */
export function getRouteToPoint(origin, target, canReach, maxDistance = 72, options) {
  if (![...origin, ...target].every(Number.isFinite)) return null;
  const direct = dist(origin, target);
  if (direct < 3 && canReach(target, origin) && (!options?.stairsFree || options.stepFreeEdge?.(origin, target)))
    return { points: [origin, target], distance: Math.round(direct) };
  // Arrivals: where the target can be reached from its edge, and from which node.
  const finishes = [];
  for (const join of reachableJoins(target, maxDistance, ({ on }) => canReach(target, on))) {
    const { edge, on, t, gap } = join;
    const ends = [];
    if (partialAllowed(edge.a, on, canReach, options)) ends.push([edge.node, edge.distance * t + gap]);
    if (partialAllowed(edge.b, on, canReach, options)) ends.push([edge.to, edge.distance * (1 - t) + gap]);
    if (ends.length) finishes.push({ ...join, ends });
  }
  if (!finishes.length) return null;
  const nearestFinish = Math.min(...finishes.map(f => f.gap * OFF_PATH_WEIGHT));
  let best = null;
  const consider = (total, gaps, points) => {
    const score = total + weighted(gaps);
    if (!best || score < best.score) best = { total, score, points };
  };
  for (const join of reachableJoins(origin, maxDistance, ({ on }) => canReach(on))) {
    if (best && join.gap * OFF_PATH_WEIGHT + nearestFinish >= best.score) break;
    // Both ends on one edge: walk straight along it.
    for (const finish of finishes) {
      if (!sameEdge(join.edge, finish.edge) || !partialAllowed(join.on, finish.on, canReach, options)) continue;
      consider(join.gap + dist(join.on, finish.on) + finish.gap, join.gap + finish.gap, [origin, join.on, finish.on, target]);
    }
    const starts = joinStarts(join, canReach, options);
    if (!starts.length) continue;
    const tree = shortestTree(starts, null, options);
    for (const finish of finishes) for (const [node, rest] of finish.ends) {
      const reached = tree.distances.get(node);
      if (reached === undefined) continue;
      if (best && reached + rest + weighted(join.gap + finish.gap) >= best.score) continue;
      consider(reached + rest, join.gap + finish.gap, [origin, join.on, ...pathTo(tree, node).nodes.map(pointFor), finish.on, target]);
    }
  }
  if (!best) return null;
  return { points: tidy(best.points), distance: Math.round(best.total) };
}
