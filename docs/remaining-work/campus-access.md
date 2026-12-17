# W27 · Confirm routes with the university

[Overview](README.md) · [Gate audit](registers/gate-routes.csv) · [Staff questions](templates/site-notes.csv) · [Six detours](registers/detours.csv)

**Keep three findings separate.** The movement controller can reach a target in the reconstruction. Staff may or may not allow a visitor to use it. The actual path may have a kerb, gradient, locked gate or narrow threshold that the model cannot tell us about. Record each independently. No route in this packet has been certified accessible on site.

## What the audit contains

The [check](../../scripts/check-access.mjs) pairs each of three gates with 29 other campus destinations, 18 indoor stops and six Block B rooms. That makes 53 cases per gate and **159 total**. At each gate, 13 campus approaches and six indoor stops have a modeled route both ways without stairs. That makes **57 pairs**. The other 102 do not currently have such a route in the model.

- **Campus** rows terminate at a mapped approach. An entrance marker does not promise access through the door.
- **Indoor** rows check the destination within campus geometry. The script walks the available step-free route in both directions.
- **Block B** rows use two linked worlds. Both modeled front portals have steps. Same-level travel inside can still work. A room number from a directory alone does not make that room navigable.
- Distances are rounded model estimates in metres. Standard and stairs-free requests can select different paths. “No modeled path” says nothing conclusive about a possible real ramp or lift.

### Six indoor destinations to confirm in both directions

| Indoor target | Gate 1 | Gate 2 | Gate 3 |
| --- | ---: | ---: | ---: |
| OPD entrance lobby | 381 m | 248 m | 338 m |
| OPD atrium | 393 m | 261 m | 351 m |
| Canteen north hall | 160 m | 278 m | 573 m |
| Canteen by Block D | 173 m | 291 m | 586 m |
| Medical Block lobby | 384 m | 231 m | 329 m |
| Gym training floor | 316 m | 163 m | 416 m |

From each gate, confirm the public approach first, then any shared walkway, final door, internal turn and return. Assign a segment reference to repeated observations so one dated crossing check can support several rows. Leave every unobserved section explicit.

## Questions for a site visit

| Location | What to establish |
| --- | --- |
| Gate 1, Kursi Road | Public approach, safe pedestrian crossing, visitor ID process, opening hours, dropped kerbs and return journey. |
| Gate 2, hospital approach | Distinguish permitted outpatient access from hospital visitor rules, emergency access and service traffic. |
| Gate 3, east approach | Check who can use the service road and gate, in which direction, and at what times. |
| Five hostels | Ask separately for Girls Hostel, Girls Old Hostel, Boys North, Boys South and Hall 4. Confirm the waiting point, allowed hours and visitor boundary. Named routes stop outside. |
| Hospital and Examination Cell | Both lobbies have modeled steps. A shallow rise previously escaped the stair check. Confirm whether a separate accessible door exists. The OPD is a different destination. |
| Block B | Inspect west and east entrances independently. Check the approach to the lift and its hours. The side door near Yuba Coffee stays closed in the model. |
| Academic buildings | Keep Block A’s court-side door separate from Administration. Check each courtyard and Block N. Confirm separate Library and Auditorium doors in Block C. |
| Other destinations | Check both canteen doors, gym entrance, medical lobby, cafés, ground and service facilities. The Barrel-roof Hall’s use remains uncertain. |

For each check, ask which visitor groups can use the entrance, when, and what alternative is available. Record the date, entrance, direction, official notice or staff role, surface, kerb, level changes, measured clearance or unknown, door operation and lift availability. A verified restriction is a useful result. Stay within permitted areas. Keep patient, resident, security and personal information out of published material.

## Six route decisions due by 1 March 2027 UTC

The [routing test](../../test/routing-service.test.js#L94-L140) compares the longer direction to a ceiling for each unresolved pair. It checks the UTC date against 2027-03-01 inclusively. If the rule remains unchanged it will fail from **2 March 2027 UTC**. The ceilings limit route regressions in the model.

| Pair | Current longer direction | Ceiling | What is missing |
| --- | ---: | ---: | --- |
| Boys North to Girls Hostel | 545.9 m | 575 m | Confirm residential roads. |
| Boys North to Boys South | 291.0 m | 305 m | Confirm whether an internal link is public. |
| Hall 4 to Girls Hostel | 854.7 m | 900 m | Verify the Hall 4 to South connection. |
| Hall 4 to Boys South | 599.8 m | 630 m | Check whether a short physical connection is permitted. |
| Hall 4 to Boys North | 460.5 m | 485 m | Confirm residential roads. |
| Hall 4 to Gate 3 | 532.1 m | 560 m | Verify the Hall 4 to South connection. |

1. Compare each pair with the actual route, checking both directions and the visitor group. A straight line or photograph cannot establish permission to add a shortcut.
2. If a route is publicly usable, record the permitted path and update [places](../../src/places.js), [site geometry](../../src/campus-site.js) and collision data as applicable. If a permanent physical obstacle is confirmed, cite it and document the verified exception.
3. If it remains uncertain, record the missing evidence, owner and a justified review decision. Avoid increasing a ceiling or moving the date simply to pass a test.
4. Run `node --test test/routing-service.test.js`, `npm run check:routes`, `npm run check:access -- access.csv` and `npm test`. Review changed pairs, thresholds and unavailable paths. Rebuild the model after geometry changes.

## Directory and room evidence

The [42-entry register](registers/directory.csv) has 32 mapped building associations, three address-only entries and seven without a confirmed address. Architecture belongs to Phase 3 in the listing. The Block G Physiotherapy and Nursing entries lack a mapped Phase 1 approach. Keep unsupported pins out of the graph.

[Block B](registers/block-b.csv) has 29 directory entries. The six modeled destinations are B008, B009 and B017 on Level 0, plus B115, B117 and B139 on Level 1. The other 23 placements are provisional. Check the doorway, landing, room number and direction of travel before offering navigation. Model levels are estimates until verified.

Start with [source notes](../../SOURCES.md#walk-routes-and-real-visitor-access), [Gate 1 footage](../../SOURCES.md#gate-1), [Gate 2 photographs](../../SOURCES.md#gate-2), the [hostel page](https://www.iul.ac.in/Admissions/Hostel_Facility), [admissions contact](https://www.iul.ac.in/admissioninfo/Contact.aspx) and [prospectus](https://www.iul.ac.in/PDF/Prospectus.pdf). Historical imagery supports appearance and layout. Requests to official pages returned HTTP 503 during the earlier check. Obtain dated confirmation before describing current policy.
