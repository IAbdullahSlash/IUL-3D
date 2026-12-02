# Academic Block B — Video Reference Architectural Analysis

- **Primary video reference:** `https://www.youtube.com/watch?v=sdUHDScUAWE`
- **Analyzed segment:** `01:40–05:05`
- **Supplemental directory:** `https://www.iul.ac.in/CS/Infrastructure.aspx` (Department of Computer Science & Engineering)
- **Existing exterior reference:** `src/block-b.js`, `src/block-b-layout.js`, `SOURCES.md`

---

## 1. Timestamped Architectural Observations

| Timestamp | Zone | Observed Architectural & Spatial Elements | Confidence |
|---|---|---|---|
| **01:35–02:25** | **Reception Area, Counselling Hall & Entry Paths** | Entering Academic Block B opens directly into a furnished **Reception Area** with white walls, structural columns, dark marble dado, tiled cream flooring, **Reception Desk**, **yellow and green upholstered lounge sofas**, red LED wall clock, white-framed glass partition wall, a dedicated **path leading into the Counselling Hall**, and **left and right circulation paths** that branch north into the covered courtyard corridors and central courtyard (`src/block-b-interior-layout.js` + user architectural verification). | **Verified** |
| **01:40–01:43** | **Exterior Entrance (Lawn Frontage)** | White institutional façade with horizontal blue architectural bands, pointed blue-headed windows, dark main entrance doors, Academic Block B signage, planted frontage, and short approach stairways on the existing campus exterior. | **High** (verified in footage & existing `src/block-b.js` model) |
| **01:44–01:54** | **Ground-Floor Covered Corridor** | Long rectangular covered circulation passage running beside the open courtyard. White upper walls; dark brown marble-patterned lower wall cladding (dado); cream/light-colored tiled floor with reddish-brown border strips along the edges; flat covered ceiling; white structural columns and wall projections along the open courtyard side; potted plants placed along the wall; dark doorways and recessed openings toward the far end. | **High** |
| **01:56–02:14** | **Main Central Courtyard** | Large rectangular open-air courtyard surrounded by multi-storey building wings and completely open to the sky. Features a blue sports playing surface with crisp white painted court lines surrounded by cream-colored paved perimeter walkways. Surrounding elevations show white building walls, horizontal blue façade bands, upper-level windows and galleries, ground-level entrances, potted trees/plants, and a prominent staircase on the right side with light-colored stair stringers/structure, blue stair treads, and dark staircase railings. | **High** |
| **02:16–03:08** | **Connecting Interior Corridors** | Covered internal circulation passages connecting wings and rooms. White upper walls, dark brown marble-patterned lower cladding, wide wall and pillar sections, door openings and darker recessed alcoves, small high-level ventilation windows, framed institutional plaques and notice boards mounted on walls, covered corridor ceiling, light-colored tiled flooring, and branching passage directions. | **High** for finishes/elements; **Medium** for exact branching topology |
| **03:10–04:16** | **Elevated Open Gallery** | Upper-level open-edge gallery overlooking campus trees and the lower ground-level passage/parking area. **Structure:** large cylindrical red-painted columns, red-painted metal railings composed of square railing posts and multiple horizontal railing bars, white interior wall, open outer edge. **Floor:** repeating grey and white geometric tiled pattern. **Building side:** white doors with frames, wall recesses, windows protected by metal mesh/grille, upper/lower façade bands, and external air-conditioning condenser units. **Exterior vista:** tree canopies, lower building façade, ground-level passage, and a parking area with a dense line of parked motorcycles visible outside (strictly external to the gallery walkway). | **High** |
| **04:18–05:02** | **Tiered Lecture Classroom** | Large rectangular stepped lecture hall (highest reconstruction priority). **Seating:** multiple ascending concrete/dark grey floor tiers carrying long polished brown wooden bench desks on dark metal supporting frames, with central/side walking aisles and clear access to each row. **Envelope:** pale blue-grey walls, light interior surfaces, narrow horizontal high-level windows on one/rear wall, larger vertical windows with metal grilles on the side admitting natural daylight. **Teaching front:** large whiteboard, teacher's table/lectern, presentation monitor/AV equipment, white plastic chairs, and equipment table with ample front clearance. **Ceiling:** ceiling fans, fluorescent strip lights, and ceiling-mounted projector equipment. | **High** |

---

## 2. Independent Scale & Coordinate Architecture

Because the existing campus exterior in `src/block-b.js` is derived from a macro map footprint (`~119 m × 63 m`, `frontWing` depth `10 m`), its external shell is not a 1:1 architectural blueprint of the interior rooms and spans. Therefore:

- **World A (Exterior Campus)** remains completely unaltered in `src/scene.js` / `src/block-b.js`.
- **World B (Independent Block B Interior)** operates in its own Three.js `Scene` with a local metric origin (`1 unit = 1 metre`), human-scale floor heights (`3.9 m` ground-to-first-floor gallery rise, `3.6 m` upper clear ceiling height in the tiered lecture hall), full-scale corridor widths (`3.6 m–4.2 m`), a full-scale open courtyard (`~26 m × 18 m` paved perimeter around a `18 m × 11 m` blue sports court), and a full-scale tiered lecture classroom (`~13.5 m × 11.5 m` with 6 ascending seating tiers).
- **Consistent Player Scale:** The player avatar (`~1.69 m` tall, `0.28 m` collision radius, `1.58 m` eye height) and movement speeds remain identical across World A and World B.

---

## 3. Reconstructed Topology & Uncertain / Provisional Connections

Where the video cuts between locations without showing every intermediate turn, the interior layout uses visibly plausible, fully walkable corridor connections marked below as reconstructed estimates:

| Connection / Space | Basis | Status / Uncertainty |
|---|---|---|
| **Dual Exterior Doors → Reception Area** | `src/block-b-layout.js` (`entryDoors = [-4.35, 3.1]`, `frontEdge`) & `01:35–02:25` | **Verified connection**: both exterior lawn doors enter immediately into the south Reception Area (`RECEPTION_AREA`), facing the Reception Desk, yellow & green sofas, glass-walled Counselling Hall path, and left/right wing paths. |
| **Reception Area → Counselling Hall** | User architectural specification & lobby glass-partition layout | **Verified connection**: dedicated passage off the east side of the Reception Area leads directly into the **Counselling Hall** (`COUNSELLING_HALL`). |
| **Reception Left & Right Paths → Covered Courtyard Corridors** | User architectural specification & `01:44–01:54` | **Verified connection**: walking through either the **Left Path** (`west`) or **Right Path** (`east`) at the north end of the Reception Area brings the player into the ground-floor covered corridor perimeter framing the central courtyard. |
| **Ground Covered Passage → Central Courtyard** | `01:44–02:14` | **High confidence**: open colonnaded edge communicates directly with the courtyard perimeter paving and blue sports court. |
| **Courtyard Right-Side Staircase → Elevated Red-Railed Gallery (Level 1)** | `01:56–02:14` (right-side staircase with blue treads & dark railings) & `03:10–04:16` (elevated gallery) | **Reconstructed estimate**: video shows the courtyard staircase on the right and the elevated gallery upstairs; the landing turn connecting the top of the courtyard stair to the gallery corridor is modeled as a continuous walkable landing. |
| **Connecting Internal Corridors (Ground & Level 1)** | `02:16–03:08` | **Reconstructed estimate**: north/west covered circulation loops connect the courtyard perimeter, classrooms, and upper stair landing with marble dado, plaques, and high ventilation windows. |
| **Elevated Gallery → Tiered Lecture Classroom** | `03:10–05:02` | **Reconstructed estimate**: the footage transitions from the elevated gallery (`03:10–04:16`) to the tiered lecture classroom (`04:18–05:02`). A double doorway off the upper corridor/gallery connects directly into the rear/side aisle of the tiered lecture hall so the player can walk seamlessly from the gallery into the hall. |
| **Supplemental Rooms (Smart Classrooms, Classrooms, CSE Labs)** | `https://www.iul.ac.in/CS/Infrastructure.aspx` | **Provisional placement**: verified room numbers from the CSE department directory are assigned via a configurable `roomDirectory` table in `src/block-b-interior-layout.js` to accessible ground-floor and first-floor corridor doorways, without claiming survey-exact room numbering. |

---

## 4. Supplemental Room Directory (`iul.ac.in/CS/Infrastructure.aspx`)

Recorded in `src/block-b-interior-layout.js` as a configurable directory for signage and accessible secondary rooms:

- **Smart Classrooms:** `B017`, `B117`, `B115`, `B111`, `B217`, `B118-A`, `B015`, `B209`, `B215`, `B211`
- **Classrooms:** `B008`, `B009`, `B018`, `B027`, `B037`, `B038`, `B039`, `B119`, `B235`, `B108`
- **Published Laboratories:** `B139` (CSE Lab 1 · Programming Lab), `B138` (CSE Lab 2 · Computer Networks Lab), `B137` (CSE Lab 3 · Programming Lab), `B134`, `B133`, `B141`, `B143`, `B121`, `B147`
