# Route feature: second review of phases 1–5

Codex (`gpt-6-astra`) reviewed `main` at 088a133 on 2026-12-04 (read-only). Claude re-ran the headline reproductions; all of them hold.

**Verdict:** a big improvement, but phases 1–5 are not complete. Three regressions came in with phases 4 and 5.

## Fix round (after this review)

Each item has a test with the review's own fixture, mostly in `test/route-review-fixes.test.js`.

- **Doglegs:** a sharp turn (40° or more) is always its own cue; only gentle same-direction steps are summed. Two turns within 14 m are announced together ("turn left, then turn right"). Block A → Hospital keeps both turns at the Medical footpath.
- **Canvas fallback:** `plan.js` has `frameRoute`. Both renderers frame routes, and the itinerary has a Fit route button.
- **Route line:**
  - In walk mode the line is rebuilt from `route-pieces.js`: pieces split at every height change of more than 4 cm (sampled every 0.5 m) and sit above the highest point under them.
  - Pieces are up to 12 m, so there are far fewer meshes.
  - Width is recomputed on resize, and framing may zoom out to the camera's minimum.
- **Stairs-free:**
  - Connectors onto the path and every non-zero stretch get the check; only zero-length stretches skip it.
  - `stepFreeEdge` always uses the campus collision space, and its cache survives world switches.
  - The cache is warmed in idle time after walking starts.
- **Safe starts:** a saved viewpoint is fully validated before leaving Block B (`walking.canStartView`).
- **Arrival:** a walker held up near the end arrives only when the route is nearly walked and the end is at the same level.
- **Indoors:**
  - The session is told it is indoors.
  - After walking out, an arrived route shows its arrival again.
  - An unfinished route re-plans from the door used.
  - The turn arrow is reset.
- **Matching:**
  - A match beyond plausible travel counts as leaving the route and is recovered by the global match.
  - Direction of travel breaks ties where paths cross.
  - The next cue is recomputed from progress, so walking back past a corner brings its cue back.
  - The corridor is half the path's width + 3 m, between 4 and 7.5 m.
- **Join policy:**
  - When the preferred joins find no route, every reachable join is tried (`widened`). Results report `preference`, `requestId` and `graphVersion`.
  - When no straight connector reaches a path, a detour through one open waypoint (3, 6 or 10 m away) is tried.
  - Malformed points and other worlds return codes instead of throwing.
- **Walk picker:**
  - The stairs-free box is a draft until Start.
  - NPC chases keep the stairs-free choice they started with.
  - Old planner errors are cleared.
- **Itinerary:** built from the navigation turns ("Turn right onto Library walk"). Routing-only connectors are not named.
- **Validation:**
  - `ok` now matches CI: known duplicates are listed as allowed, and near-misses and blocked snaps count as failures.
  - CI checks every automatic snap is walkable.
  - Graph edges can be one-way.
- **Detours:** verified exceptions are kept apart from unresolved ones. Unresolved ones have distance ceilings and a review date (2027-03-01), after which CI fails until a decision is made.

Still open:

- The Admin door, hostel roads and Hall 4 link (map evidence).
- Fully swept collision checks (the 0.12 m probe is unchanged).
- Explicit navigable-region policy.
- Asynchronous planning (not needed at the measured 3.9 ms P95).
- Portal edges in the graph.

## What is now proven

- All 756 named place pairs walk to arrival at 60 Hz in the real collision space.
- Fine 1 cm sampling finds no blocked graph points.
- The Canteen route completes at 30, 60 and 120 Hz and at slow, normal and fast pace.
- Medical ↔ OPD is 23 m and Block N ↔ Laundry is 29 m.
- Warm queries are fast: P95 0.32 ms for named routes and 3.9 ms for point routes.
- Done in the tested scope:
  - Original defect 1: the Canteen obstruction.
  - Original defect 3: interior coordinates.
  - Original defect 9: the turn dropped early.
  - Original defect 14: the stale NPC origin.
  - The Block B side door. It is chosen for arriving, never for leaving, and its end point sits outside the portal trigger.

## Regressions

1. **Doglegs lose both cues (Phase 4).** Opposite turns close together are summed and cancel.
   - Block A → Hospital loses the 89° turn at `[138.8, 17.2]` and the opposite 89° turn 3.6 m later.
   - The toy route `[[0,0],[10,0],[10,4],[20,4]]` gives no maneuvers at all.
   - Source: `navigation-session.js`, clustering.
2. **Canvas fallback: Show walking route throws (Phase 5).** `main.js` calls `scene?.frameRoute`, but `plan.js` has no `frameRoute`.
3. **Route visibility.**
   - Midpoint grounding leaves pieces under paving at height changes, for example Gate 1 → Girls Old Hostel near `[221.76, -59.81]`.
   - Line width isn't recomputed on resize: a 6 px line becomes 2 px.
   - Route framing clamps zoom to at least 1, so long rotated routes are clipped. Block A → Hall 4 is one example.

## Still wrong or partial, by impact

4. **Stairs-free connectors.**
   - Off-path connectors are checked only by `canReach`, never by the stairs-free check.
   - Any stretch under 8 cm skips the check.
   - A 5 m connector passes with every stretch forbidden (`query.js`).
5. **Indoor stairs-free named starts.** They route with the interior collision space before the world switch. A view can also fail after the world has switched (`main.js` `startWalkingRoute`, `scene.js` `startWalk`).
6. **Matching.**
   - A big station jump is penalised but still accepted on a single segment: 90 → 10 m.
   - Walking back past a corner doesn't bring the earlier cue back.
   - Heading is unused.
7. **Join policy.**
   - `JOIN_SLACK` can cause a false `no-route`: a useless zero-gap join hides a reachable 13 m one.
   - Girls Hostel → Hall 4 is still 855 m.
   - "Prefer paths" is a weight and a cutoff, not a stated policy.
8. **Arrival is still two rules.** The walker's "held up within 2.5 m = arrived" ignores the distance left on the route and reachability. Example: route `[0,0]→[0,20]→[2,20]→[2,0]`, walker held at the start.
9. **Indoors.**
   - The session is never told it is indoors.
   - An arrived route can keep showing "paused indoors" after you walk out.
   - Unfinished routes don't re-plan from the exit door.
   - The turn-arrow cache can stay hidden.
10. **Walk picker.**
    - The stairs-free checkbox changes the global setting even if the picker is cancelled.
    - A stale planner error can remain.
11. **Validation and robustness.**
    - `validate().ok` is false for the campus, because of the known duplicates, yet ignores near-misses.
    - Snaps aren't checked against walls.
    - Edges are undirected.
    - Malformed points throw.
    - Named requests ignore `worldId`.
    - Gate → Hall 4 builds 734 route meshes.
    - A cold stairs-free check takes about 121 ms.

## Status

| Original defect | Status |
|---|---|
| 1 Canteen | DONE |
| 2 Arrival contradiction | PARTIAL (item 8) |
| 3 Interior coordinates | DONE |
| 4 Block B start | PARTIAL (item 5) |
| 5 Stairs-free leaks | PARTIAL (item 4) |
| 6 First-join | PARTIAL (item 7) |
| 7 Links and entrances | PARTIAL (Admin and hostels unresolved) |
| 8 Matching | PARTIAL (item 6) |
| 9 Early turn drop | DONE |
| 10 Instructions | PARTIAL (regression 1; the itinerary still merges by name) |
| 11 Planner lifecycle | PARTIAL (items 9, 10) |
| 12 Visibility | PARTIAL (regressions 2, 3) |
| 13 Local connector search | PARTIAL (no obstacle-aware connector) |
| 14 NPC origin | DONE |
| 15 Graph hardening | PARTIAL (item 11) |
| 16 Performance | PARTIAL (cold check, mesh count) |

| Acceptance criterion | Status |
|---|---|
| 2 All pairs walk, 5 Canteen, 7 side door | Met |
| 8 Guidance never loses turns, 11 Route visible everywhere | Regressed |
| All others | Partial |

| Phase | Status |
|---|---|
| 1 | Partial. No swept traversal check; arrival is two rules; no guided exit indoors. |
| 2 | Partial. No directed edges or portals; no request id or graph version; no local connector planner. |
| 3 | Partial. Confirmed items done. Admin, hostels and Hall 4 open. Snaps not checked against walls. |
| 4 | Partial, plus regression 1. Fixed corridor; synchronous planner; no re-plan from the exit door. |
| 5 | Partial, plus regressions 2 and 3. No recenter-route action. |

## Recommended order

1. **Fix the regressions first,** test first: canvas `frameRoute`; keep doglegs as two cues; check stairs-free on every non-zero stretch.
2. **World and lifecycle:**
   - Route against a validator for the requested world.
   - Validate the whole start before switching worlds.
   - Tell the session about indoor transitions.
   - Restore the arrival text on exit.
   - Re-plan from the exit door.
3. **One arrival decision,** shared by guidance and auto-walk, using route progress and reachability.
4. **Matching:**
   - Make station continuity a hard limit or a confidence score.
   - Use heading.
   - Bring the cue back when walking back past a corner.
5. **Connector policy:**
   - Name the open areas where off-path walking is allowed.
   - Widen the search when the preferred joins can't reach the destination.
   - Check point routes against an independent oracle.
6. **Rendering:**
   - Split pieces at height changes.
   - Recompute width on resize.
   - Allow the zoom framing needs.
   - Batch the route geometry.
7. **CI:** add tests for all of the above. Separate "verified physical constraint" detour exceptions from "unresolved data" ones, giving the unresolved ones a distance ceiling and a review date.
8. **Performance:** precompute static stairs-free edges, and measure browser frame times.
9. **Map decisions:** settle the Admin door and the hostel links with evidence.
