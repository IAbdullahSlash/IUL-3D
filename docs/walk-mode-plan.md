# Walk mode: reference study and implementation plan

Prepared 2026-12-02. The reference is [People of Bengaluru](https://peopleofbengaluru.com/), a
"walk the city" 3D experience of Koramangala. We learn from how it *feels*; we do not reuse its
code, assets, art, names, dialogue or loading copy. Strategy reviewed with Codex (gpt-6-astra).

## 1. What the reference does

**Flow and HUD**
- Landing page over a slow orbiting aerial camera (about 42 m radius, 23 m high) with staged loading
  text, then an "Enter" button. You arrive as an invisible spectator; signing up makes you visible.
- Top-left: district name plus a *current landmark* chip that changes as you walk.
  Top-right: "Find someone" (F) and live local time with a sun/moon icon.
  Bottom-left: minimap with a player arrow and "M Map". Bottom: controls legend
  (WASD, Shift run, mouse look, E interact, F find, M map, Esc pause). Centre: "Click to look around".

**Movement**
- Wish direction from camera yaw. Walk 3 m/s, run 6.8 m/s.
- Velocity eases toward the target: `vel.lerp(target, 1 - exp(-(moving ? 9 : 12) * dt))`, which
  gives a soft start and stop.
- Collision is a 0.38 m circle pushed out of colliders. Ground height is smoothed (rate 20).
- The body turns toward its velocity (rate 12), or toward the person you are talking to.
- Skinned characters switch idle / walk / run at 0.35 and 4.6 m/s. You can walk to a bench and sit.

**Camera** (the main source of its depth)
- Over-the-shoulder: aim point is the player plus 1.5 m up and 0.55 m to the right. The boom is
  3.9 m (4.6 m when running fast), shortened by a ray cast (minimum 0.9 m), and always at least
  0.4 m above the player.
- Follow stiffness ramps from about 2 to 14 over the first couple of seconds after arrival, so the
  camera settles in instead of snapping. If the camera is more than 10 m from its goal, it searches
  for a clear way in around buildings.
- Framed "shots" for talking to someone, sitting, landmark focus, and finding a person. The find
  flight is a Bézier arc that rises 14 m plus 0.3 × distance over 2.4 s, holds, then auto-walks.
- FOV is about 50° by default and changes per shot.

**World life**
- NPC crowd (instanced, LOD) with name plates that show only nearby; people seated on benches.
- Cars, autos, buses, two-wheelers, cyclists, trucks and animals.
- Landmark zones `{x, z, r, label}` drive the landmark chip; districts are linked by portals.
- "Find someone" follows a navmesh path, repathing every 1.2 s, with the camera yaw following.

**Atmosphere and sound**
- Lighting keyframes by hour (sun direction and colour, sky top and horizon, hemisphere light,
  rim light, fog, clouds, night factor) driven by real local time. Warm windows and lamps at night.
- Footsteps chosen by the surface underfoot (asphalt, pavers, grass, indoor tile), each with its
  own playback rate and gain plus random pitch jitter.

**Performance**
- Device tiers (pixel ratio, pixel budget, AO, MSAA, 2048/4096 shadows), stepping down live from
  measured FPS, plus a battery mode. Tiled streaming, a far-LOD mesh and occlusion cells.
- On this laptop it ran at about 2 fps in the app's browser pane, so it is very heavy.

**Social**: multiplayer presence, chat, voice, invites, missions and a mini-game. Out of scope here.

## 2. Where our walk mode stands

We already have a lot of the hard infrastructure:
- first- and third-person views with a probed shoulder camera
- jog ramp from 2.75 to 4.7 m/s, cycling and jumping
- pointer lock with drag look as a fallback
- touch joystick and gyro
- tested collision grid, route guidance, minimap, signposts and arrival cards
- quick travel, saved viewpoints and replays
- hour-keyframed lighting, surface-aware audio, touch quality tiers, interiors
- instanced procedural students and traffic

All 91 walk tests pass.

Weaknesses that block the reference feel (verified in code):

| Issue | Where |
| --- | --- |
| Riding avatar never sets `bob`, so the bike's instance matrices go non-finite | `createWalkAvatar()` in `src/actors.js` |
| Walk rendering is throttled to about 30 fps; desktop never steps quality down | `animate()` in `src/scene.js`, `src/walk-quality.js` |
| Camera follows the player's horizontal position with no smoothing; no arrival or framed shots | `updateCamera()` in `src/walking.js` |
| Quick travel is a fixed 1.05 s flight on an arc up to 90 m, with no corridor check | `jumpWalk()` in `src/scene.js` |
| Invisible meshes stop colliding, so render culling would make buildings walk-through | `floorAt()` / `obstructionAt()` in `src/walk-space.js` |
| Cycling reports a 0.41 m radius but collides with 0.28 m | `src/walking.js`, `src/walk-space.js` |
| Spawn and auto-walk only look for support up to 0.85 m, so no raised seats or terraces | `spawn()` in `src/walk-space.js` |
| Actor batches disable frustum culling and re-upload every matrix, parked cars included | `batchActors()` in `src/actors.js` |
| No continuous "where am I" label; `walk-origin` only shows the start or destination | `refreshWalkHud()` in `src/main.js` |
| Auto-walk goes straight to a target within 35 m and doesn't route around obstacles | `src/walking.js` |
| Footsteps and crowd voices are synthesised noise; roads, paving and most interiors share one surface | `src/walk-audio.js` |

## 3. Experience we're aiming for

Build an original "walk Integral's campus" around five qualities:
1. **Clear arrival**: see the campus, enter quickly, know where you are.
2. **Physical movement**: responsive control and a camera that settles and stays clear of walls.
3. **Recognisable places**: the gate, avenue, lawn, canteen, library, courtyards and medical campus
   each feel distinct.
4. **Purposeful activity**: students arrive, wait, talk, read and leave, gathered at places rather
   than spread evenly.
5. **A few meaningful interactions**: ask for directions, learn about a department, sit, follow a
   route, save a view.

Showcase circuit for every phase: **Gate 1 → Campus Lawn → Central Canteen → Central Library →
Block D**. It builds on the existing first-day tour.

## 4. Phased plan

Phases are ordered by visible impact per effort. **First milestone: Phases 0–3 on the showcase
circuit.**

### Phase 0: correctness and a performance baseline (1–3 days)
- `actors.js`: give the rider `bob`, `swing` and pose values from the start; keep parked vehicles
  in a static batch that isn't re-uploaded.
- `walk-quality.js`: `chooseInitialQuality(hints)` and `createWalkQuality({ targetFps, initialLevel })`
  for every device, using runtime measurements. Downgrade after two over-budget windows of about
  3 s, with a 10 s cooldown. No automatic upgrades at first; offer Auto, Low, Standard, High and
  Battery settings. Cap the pixel ratio with a pixel budget:
  `DPR = min(deviceDPR, tierDPR, sqrt(pixelBudget / (w × h)))`.
- `scene.js`: explicit 30 or 60 fps render targets. Measure frame delivery separately from
  simulation, and reset the measurement window on visibility changes, pause, resize, load and flights.
- `walk-debug.js`: `recordFrameMetrics()` for update time, submit time, draw calls, triangles,
  actor counts and shadow updates.
- `walk-space.js`: a collision flag that doesn't depend on render visibility.
- `walking.js`: pass a collision profile so cycling uses its real radius.
- Tests: finite avatar transforms, collision with hidden meshes, quality stepping. Browser: a
  five-minute walk on a low-end laptop and a phone.

### Phase 1: camera feel, arrival and a quieter HUD (3–5 days)
- New `walk-camera.js`: `createWalkCameraRig()`, `computeFollowPose()`, `resolveCameraClearance()`,
  `resetToPose()`, extracted from `walking.js`. Input and movement stay in `walking.js`.
- New `walk-session.js`: one owner of the camera per frame, with states `overview`, `arriving`,
  `exploring`, `paused`, `replaying`, `traveling` (conversation and seated come later).
- `scene.js`: `beginWalkArrival()`, `cancelCameraTransition()`.
- New `walk-landmarks.js` and `campus-walk-data.js`: `selectLandmarkZone(pose, previousZone)` over
  8–12 authored zones (polygons or rotated rectangles keyed to `places.js` ids), with priority,
  about 3 m of exit margin, a 0.5 s dwell and height or interior rules.
- `main.js` and `style.css`: separate the campus name, the live landmark chip and the route
  destination. Move secondary controls into pause and settings. M for map; keep F for the finder.
- Starting tuning:
  - eye height about 1.58 m
  - outdoor boom 3.8–4.5 m, shoulder offset 0.35–0.55 m; keep the indoor boom and blend into it
    over 0.2–0.35 s
  - follow damping 8–12 s⁻¹, rising from about 3 to 12 over 1–1.5 s on arrival; manual yaw stays
    instant
  - resolve obstruction *after* smoothing: shorten at once, restore at 6–9 s⁻¹
  - FOV 55–59° in landscape; optionally lengthen the boom by 0.3–0.5 m when jogging
  - try acceleration 12–16 and release 18–24 against today's 24/34; keep today's speeds
- Arrival: an optional slow overview orbit; truthful staged loading text with no fake percentage;
  skippable; reduced motion and comfort view use a cut or short fade, and comfort view also covers
  quick-travel flights.
- Tests: `walk-camera.test.js`, `walk-landmarks.test.js`, session transitions at 30/60/120 Hz.

### Phase 2: depth, atmosphere and campus sound (2–4 days, plus sourcing sounds)
- New `walk-clock.js`: pure `campusTime(date)` in `Asia/Kolkata`.
- `walk-atmosphere.js`: add sky top and horizon colours, hemisphere ground colour, and window and
  night values to `walkLightAt()`; `setTimeMode()` and `updateClock()`. Keep a "choose a time"
  option so night visitors can still see the campus in daylight.
- `scene.js`: a light sky gradient; blend lamp-pool reassignment over 0.3–0.6 s; no shadow
  rebuild every frame.
- `model-kit.js`: explicit material roles for window groups and light fixtures, with
  deterministic per-window variation at night.
- `walk-audio.js`: `sampleSurface()` for asphalt, pavers, grass and indoor tile; 3–4 mono samples
  per surface with ±4% rate jitter, triggered by distance travelled; ambience beds for the avenue,
  lawn, canteen and library that crossfade. Keep the current synthesis as a fallback. Optional audio
  download under 1 MB.
- `main.js`: show campus time with a day/night icon; "Live campus time" or "Explore a time".
- Contact-shadow patches under nearby people and furniture.

### Phase 3: purposeful procedural NPCs and offline social feel (4–6 days, plus dialogue)
- New `campus-npcs.js`: 6–8 *fictional* named NPCs, such as a student guide at Gate 1, a library
  helper, a study group in a courtyard, a canteen regular, a sports player near the ground, and a
  help desk at the medical campus. Fields: `id`, name, role, department reference, anchors, routes,
  dialogue ids, appearance seed.
- New `walk-npcs.js`: `createNpcSimulation()`, `chooseActivity()`, `updateNpcState()`,
  `getNearbyInteractables()`.
  - States `idle → walk → wait/talk/read → walk`, at 0.9–1.4 m/s.
  - Waits of 3–12 s and activities of 15–45 s, seeded.
  - Decisions at 5–10 Hz with interpolated rendering; people gather at destinations.
- New `walk-interactions.js`: `selectInteractable()`, `beginConversation()`, `endConversation()`.
  Generalise `inspectWalkSign()` in `scene.js` into one dispatcher for signs, NPCs and seats.
- Short, useful dialogue options ("Show the library route", "What's in this block?"), with facts
  from `campus-directory.js`. Never invent a location or impersonate real staff.
- Name plates: a few nearest within 8–12 m, occlusion-checked.
- Budget: 12–20 nearby simulated people on Low, 24–40 on Standard, 1–2 ms of CPU. Anonymous extras
  are dropped first.

### Phase 4: route-following, sitting and framed shots (5–8 days)
- New `walk-navigation.js`: `planWalkPath()`, `createPathFollower()`, `findApproachPoint()` on the
  existing campus graph from `places.js` (not a navmesh).
  - Look ahead 1–2 m and slow at corners; stop 1.8–2.3 m from a person.
  - Replan about once a second only when the target moves; bounded retries.
  - Manual input cancels following; keep the stairs-free filter.
  - Add a height-aware `supportAt(x, z, referenceY)`.
- New `walk-seats.js`: seat anchors `{ id, position, facing, seatHeight, approach, exits }`
  registered by the bench builders in `landscape.js` through `model-kit.js`. Reserve the seat,
  approach, blend into sitting, lower the camera and stand up safely. Start with 6–10 benches on
  the circuit.
- `walk-camera.js` and `walk-session.js`: conversation, seated, landmark and finder-preview shots.
  - Check each camera route against simplified collision; fall back to a fade.
  - Transitions last 1.2–2.4 s and can be cancelled; reduced motion skips flights.
- `main.js`: F opens "Find on campus" for guides, buildings and mapped offices.

### Phase 5: optional animated characters for the player and close encounters (4–7 days)
- New `walk-character-assets.js` and `walk-character.js`: lazy `GLTFLoader`, one shared rig with
  colour variants, `SkeletonUtils.clone()` per character, procedural fallback.
- Assets: CC0 packs such as Kenney or Quaternius, after checking each pack's licence, rig and
  clips. About 3–6k triangles, 25–45 bones, 1–2 materials, one 512–1024 px atlas, a 1–2 MB first
  pack.
- Player plus 2 nearby skinned NPCs on Low, 4–6 on Standard. Instanced figures beyond 12–18 m.
- Gait from real speed with hysteresis, derived from our 2.75–4.7 m/s range (not 4.6); clip rate
  matched to speed; 0.15–0.25 s blends. Entry never waits for these assets to load.

### Phase 6: spatial rendering budget, only if measurements call for it (3–6 days)
- Partition static batches into 40–64 m cells (`walk-world-budget.js`, `selectVisibleCells()`).
- Bounded active actor sets, far stand-ins for expensive structures.
- Collision and navigation stay independent of render visibility. Accept only measured wins.

## 5. Shared budgets

| Budget | Low / Battery | Standard |
| --- | ---: | ---: |
| Sustained target | 30 fps | 60 fps where stable |
| Frame p95 | ≤ 40 ms | ≤ 20 ms |
| Pixel budget | ~0.8–1.2 MP | ~1.5–2 MP |
| Shadow map | 1024 or off | 2048 |
| Nearby point lights | 0–2 | 3–5 |
| Skinned characters | 0–3 | 5–7 |
| Simulation + camera + UI CPU | ≤ 5 ms | ≤ 5 ms |

- No required GLB or audio download before the first entry.
- No more than 100 KB gzip of extra JavaScript for the first enhancement pass.
- No AO, bloom, depth of field, motion blur or 4096 shadows by default.

## 6. Testing each phase
- `node --test test/walk-*.test.js` for every phase. Run the full suite whenever actors, geometry,
  batching or routes change.
- Browser checks:
  - Gate 1 entry and re-entry; shared viewpoints
  - pointer lock allowed and denied; Esc, blur and hidden-tab resume
  - keyboard-only routes and conversations
  - two-thumb touch; rotating the phone; gyro denied
  - corners, posts, stairs, thresholds and low ceilings
  - library, auditorium, OPD and courtyards
  - quick travel and replays with comfort view and reduced motion
  - night readability and the sound lifecycle
  - NPC blocking, occupied seats, slow or failed asset loads
- Real devices: an integrated-GPU Windows laptop, a modest Android phone and iPhone Safari, each
  for at least 10 minutes.

## 7. What we deliberately leave out
- Multiplayer, presence, chat, voice, accounts, invites and an invisible/visible identity flow.
- Fake online counts, or simulated people presented as real visitors.
- A navmesh, BVH or streaming rewrite just because the reference has one. Our colliders and campus
  graph are tested and fit the site.
- Auto-sprint, and dramatic flights for every search result.
- A city's worth of vehicles and animals; full skeletal animation for the whole crowd.
- Locking lighting to real time with no daylight option.
- Any reuse of the reference's code, assets, dialogue, visual identity, names or loading copy.
