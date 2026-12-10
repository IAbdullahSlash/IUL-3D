# Route feature: checkup and fix plan

Checkup on 2026-12-04 by Claude and Codex (`gpt-6-astra`, read-only review). Findings below were reproduced in Node against the real collision space; UI findings are traced through the code's state flows.

> **Note, 2026-12-10:** Block B's side door by Yuba Coffee is now kept shut. It is no longer an entrance or a portal, so what this document says about arriving by it describes the plan at the time.

## Progress

- **Phase 1 (done, b42162d):**
  - Canteen riser fix.
  - One arrival radius.
  - Stairs-free checks on every connector.
  - Best reachable join.
  - Indoor routing guard.
  - Safe start from Block B.
  - Live NPC origin.
  - Typed "from here" failures.
- **Phase 2 (done):** `src/routing/` holds the routing service.
  - `graph.js` builds the graph: 0.25 m T-junction snapping, crossing tolerance, duplicate-edge detection, a spatial grid and routing-only connectors.
  - `validate.js` checks the graph: pieces, duplicates, degenerate edges, missing entrances, and near-misses of 0.25–2 m.
  - `query.js` answers every request with one search over virtual start and end links. It uses a binary heap, carries the world id, keeps distances unrounded, gives typed failure codes and writes steps for every route.
  - Places list several entrances with arrive, depart and stairs flags. Block B's side door is arrive-only.
  - `places.js` keeps `getRoute`, `getRouteFromPoint` and `getRouteToPoint` as wrappers.
  - A route from your position replaces the planner route instead of letting it come back.
  - The navigation-session module (matching, cues, re-routing) is Phase 4 work.
- **Phase 3 (done, partly waiting on the site owner):**
  - The site owner confirmed two paved crossings over the planted strip between North drive and Medical drive: Medical/OPD, and Block N/Laundry/Gym.
    - Medical ↔ OPD drops from 147 m to 23 m.
    - Block N ↔ Laundry drops from 108 m to 29 m.
    - Block N ↔ Gym drops from 92 m to 47 m.
  - Both crossings are drawn paths, so the model opens the kerbs and hedges and paves the strip.
  - Not confirmed, so not added:
    - The hostel quarter roads in OpenStreetMap (ways 1267317001–3 and 1267315664, saved in `references/osm/phase3`).
    - The shared Administration/Block A avenue door.
  - Unresolved: Hall 4 ↔ the South Complex.
  - CI now checks graph validity. It also checks every pair's detour: anything over 2.5× the straight line and over 60 m must be fixed or appear in `approvedDetours` in `test/routing-service.test.js` with a reason.

- **Phase 4 (done):** `src/navigation-session.js` runs walk-mode navigation as a state machine: navigating, off-route, re-routing, arrived, suspended indoors, cancelled.
  - **Matching:** it scores the projected station near the last match, with a plausible-speed window. Stepping back is allowed, and a global match recovers after leaving the route. Collinear vertices are merged, so splitting a straight run changes nothing.
  - **Corridor:** you are on the route within 4.5 m of it. You count as off it beyond 6 m for 0.9 s.
  - **Cues:** bends are summed over nearby vertices and junction turns from 20°. Cues go continue → prepare (30 m) → turn now (9 m) and name the path you turn onto. A cue stays until you are 2.5 m past the corner.
  - **Re-routing:** it keeps the current route until a new one succeeds, backs off after failures (1.8 s up to 8 s) and waits 3 s after a success.
  - **Arrival:** it uses the shared arrival rule plus a reachability check.
  - `walk-guidance.js` now holds only `walkedFraction`.

- **Phase 5 (done):**
  - **Show walking route:** the camera zooms to fit the route instead of the whole campus.
  - **Map line:** short pieces with a dark outline, a minimum width of 6 px (outline 10 px) at any zoom, rounded joints, a white start marker and a red end marker.
  - **Walk mode:** each piece sits on the walking surface under it, with depth testing on, so raised paving no longer hides it.
  - **2D plan:** the route draws over buildings and trees, with an outline and end markers.
  - **Minimap:** it uses `segmentWidths` and fades the part already walked.
  - **Walk picker:** a Start directions button; choosing a field no longer starts a route.
  - **End directions:** it says whether a planned route stays on the Directions page.
  - **Inside Block B:** the panel shows "Directions paused indoors" until you are outside again.

## What already works

- The path graph is connected: `getRoute` returns a route for all 756 ordered place pairs, and Dijkstra matches an independent Floyd–Warshall check.
- Every route edge is clear of buildings when sampled every 0.5 m, and every named-route start point spawns cleanly.
- The existing 175 tests pass, but they overstate how dependable routing is (see "Test gaps").

## Defects, by user impact

### P1: a route fails, breaks its own rules, or corrupts navigation state

1. **Gate 1 → Central Canteen stalls 1.35 m before the door.** A 3 cm deep red stair-riser trim box (`src/architecture.js:220`) blocks the walker at about `[-81.53, 45.18]`. Reachability checks step about 0.12 m at a time and skip over it; the slow final approach hits it. Fix the riser's collision shape and validate movement as a sweep, not just at endpoints.
2. **"You've arrived" and "Path blocked" both appear.** Guidance treats 2.5 m from the entrance as arrival (`src/walk-guidance.js:41`); auto-follow needs about 0.35 m (`src/walk-navigation.js:32`). Use one arrival rule for both.
3. **Routing from inside Block B mixes interior and campus coordinates.** "Current position" inside Block B (`src/main.js:793`) feeds interior x/z to the campus graph. For example, after the side door, routing to the Canteen returns a nonsense 133 m route.
4. **Starting a named route while inside Block B can leave the view and collisions in different worlds.** `startWalk` switches `activeWorld` to campus but keeps the interior collision space, so the Gate 1 spawn fails (`src/scene.js:984`). World switches must validate first, then commit.
5. **Stairs-free routes to a point can include stairs.** `getRouteToPoint` (`src/places.js:373`) never checks the short-hop shortcut, the first partial edge, or the last partial edge. With every edge banned it still returns a 16 m route. A real case ends on the Girls Old Hostel approach, which fails the step-free check.
6. **Routes from your position are not the shortest.** `getRouteFromPoint` takes the first reachable join, not the best total, and `getRouteToPoint` tries only 4 joins:

   | From | To | Returned | Best available |
   |---|---|---|---|
   | Medical | OPD | 147 m | 23 m |
   | Block N | Laundry | 108 m | 27 m |
   | Girls Hostel | Hall 4 | 855 m | 506 m |

   Results can also differ by direction. Fix: one search over a virtual source and target, connected to every allowed join.

### P2: works, but poorly

7. **Missing path links; each place has only one entrance.** Real detours:

   | From | To | Graph route | Straight line |
   |---|---|---|---|
   | Hall 4 | Boys Hostel South | 600 m | 90 m |
   | Medical | OPD | 147 m | 23 m |
   | Block N | Laundry | 108 m | 27 m |
   | Admin | Block A | 90 m | 30 m |

   The new Block B side door is not a route destination: from right outside it, a route to Block B runs 127 m to the front door.
8. **Your position on the route is matched loosely.** The station window doesn't constrain where you project on long segments (`src/walk-guidance.js:28`). Between 4 m and 7 m off the route, progress and instructions disagree (`src/main.js:840`). Results change if a straight segment is split into pieces.
9. **Turn cues vanish 0.5 m before the corner** (`src/walk-guidance.js:44`), so the HUD says "Continue to…" before you've turned. Confirmed.
10. **Instructions are crude.**
    - Gate 1 → Block F opens with "Turn left at Block F · 269 m".
    - The itinerary merges legs only by path name.
    - Gradual bends made of turns under 25.7° get no cue.
    - Turn landmarks are just the nearest entrance within 23 m.
11. **Planner and walk-mode routes get out of step.**
    - A "Current position" route doesn't replace the planner route, so exiting walk mode brings the old route back.
    - The walk picker starts as soon as any field changes.
    - "End directions" and "Clear route" behave differently with no explanation.
12. **The route line is hard to see.**
    - The overview line is a fixed 1.65 m wide with no outline, and "Show route" doesn't frame the route.
    - The walking line sits at y 0.26 and disappears under paving that is 0.36 m high.
    - The canvas fallback draws the route under buildings.
    - The minimap ignores `segmentWidths` and keeps drawing the part you've already walked.
13. **Failures have no explanation.** Every failure says "Move closer to a campus path". There is no local search around obstacles to reach a path, and the 72 m limit is undocumented.
14. **Stairs-free NPC re-routing checks from an old position.** The reachability closure (`src/main.js:989`, `src/scene.js:900`) captures where you were when "Walk there" started.

### P3: hardening

15. **Graph building has no explicit tolerances.**
    - No endpoint or T-junction snapping.
    - Node identity is coordinates rounded to 1 mm.
    - Duplicate Main avenue / Medical footpath edges.
    - Edges drop width, surface, access and level.

    These are risks, not current breakage.
16. **Performance is fine for now.** All 756 queries take about 425 ms in total. A cold stairs-free query takes about 121 ms; a warm one about 4 ms. Speed it up only after correctness.

## Plan

### Phase 1: stop the broken promises (do first)

1. Fix the Canteen riser collision; test arrival at slow and normal speed.
2. Use one arrival rule for guidance and auto-follow.
3. Check every connector, partial edge and shortcut against the stairs-free rule.
4. Block campus routing from inside Block B; offer "go to an exit" instead.
5. Make world switches transactional, so a failure keeps the previous state.
6. Pass explicit from/to points to every reachability check (fixes the NPC stale origin).
7. Return typed failures instead of a bare `null`: `outside-service-area`, `no-reachable-connector`, `unsupported-world`, `no-step-free-path`.

### Phase 2: one routing service

| Module | Job |
|---|---|
| `routing-data` | Paths, approved connectors, entrances (several per place, with roles and direction), access rules, portals |
| `routing-graph` | Clean up geometry, build junctions, directed edges, spatial index |
| `routing-query` | Place and point queries through virtual source and target nodes; one shortest-path search |
| `routing-validation` | Topology, clearance, accessibility and route-quality checks |
| `navigation-session` | Active route, matched position, cues, arrival, recovery, re-routing |
| Renderers | 3D, 2D plan, minimap and itinerary all read the same route result |

Every position and route carries a `worldId`. Distances stay unrounded until they are displayed.

### Phase 3: fix the map data deliberately

- Snap endpoints and T-junctions automatically within 0.25 m.
- Flag gaps of 0.25–2 m for review.
- Join larger gaps only with explicitly drawn connectors; never snap blanket distances.
- Mark intentional dead ends: entrance aprons, gates, parking, ground and lawn access.
- Review these corridors first:
  - Medical ↔ OPD.
  - North drive ↔ Medical drive at Block N / Laundry.
  - Admin ↔ Block A (shared door).
  - Hall 4 ↔ the south hostels.
  - Block B's front doors and its side door (entry only).

### Phase 4: navigation state machine

States: preview → starting → navigating, then off-route → re-routing, suspended indoors, arrived, failed or cancelled.

- **Position matching:** remember the matched edge and position; allow for plausible speed and heading; allow backtracking.
- **Off-route tolerance:** a corridor based on path width, with hysteresis.
- **Cues:**
  - Junction choices and bends measured over a distance window.
  - Distinct "continue", "prepare" and "turn now" cues.
  - A cue stays active until you are on the outgoing leg.
- **Re-routing:** keep the current route until a replacement succeeds; one request at a time; discard stale results; keep the stairs-free choice.

### Phase 5: make the UI explain the same route

- **Walk picker:** a "Start directions" button and clear start and destination choices.
- **Route line:** frame the route; add start and end markers, a contrasting outline and a minimum on-screen width.
- **Walking line:** draw it on the actual walking surface.
- **Progress:** show walked and remaining route the same way in every view; the minimap uses `segmentWidths`.
- **Block B:** keep guidance visibly paused indoors.

## Test gaps and new tests

- **Gaps in the current tests:**
  - `test/routes.test.js` checks endpoints only, not whether a route can be walked.
  - Entrance tests step too coarsely to catch the Canteen trim.
  - Auto-follow tests use only a few routes.
  - Guidance tests never run a full session.
- **Graph tests:** snapping, T-junctions, overlaps, duplicates, rounding boundaries, external-road exclusion.
- **Shortest-path tests:** all pairs compared against an independent oracle.
- **Rule tests:** every edge, partial edge, connector and shortcut respects the chosen mode; if every edge is banned, nothing comes back.
- **Arbitrary-point tests:** seeded samples on edges, near entrances, beside walls, and beyond the search radius.
- **Walking tests:** full routes at several speeds and frame rates, followed until arrival.
- **Guidance tests:** wrong turns, backtracking, parallel paths, 4–7 m offsets, splitting a segment into pieces.
- **UI-state tests:** show, walk, swap, clear, exit walk mode, replace the current-position route.
- **Interior tests:** routing while inside Block B, the side door entry only, exit through either front door.
- **Rendering tests:** visibility at overview scale, framing, height above the walking surface.
- **CI fails on:**
  - Disconnected destinations or unclassified entrances.
  - Route geometry that passes through solids.
  - Accessibility violations or unresolved near-miss junctions.
  - Unexplained detour regressions.

## Done means

1. Every request returns a valid route or a specific, actionable failure.
2. All 756 named pairs pass topology and real-movement checks.
3. Stairs-free routes are step-free end to end.
4. Routes from any point match the true best route.
5. The Canteen route completes with no contradictory messages.
6. No route mixes worlds, and a failed switch keeps the previous state.
7. The Block B side door works for arriving and is never offered as an exit. (Superseded 10 December 2026: the side door is kept shut; routes arrive by the front doors.)
8. Guidance reaches arrival without dropping turns, and splitting a segment doesn't change it.
9. Re-routing is bounded and never installs a stale route.
10. The route list, guidance, map and minimap all show the same route.
11. The route line is visible at every supported screen size.
12. Each long detour is fixed or has a documented reason.
13. A warm query takes under 20 ms at P95, and no frame is blocked by a cold check.

Once access is confirmed, the detour budgets are:

| Pair | Budget |
|---|---|
| Medical ↔ OPD | 30 m or less |
| Block N ↔ Laundry | 40 m or less |
| Admin ↔ Block A | 40 m or less |
| Hall 4 ↔ the south hostels | 130 m or less |
