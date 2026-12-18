# Character and navigation checks

See the [current action list](remaining-work/README.md) for production, phone, visitor and on-site checks. The dated reviews below preserve results from earlier revisions.

## Character review · 18 December 2026

Codex reviewed the characters and their interactions on `ef0dee8`, then reviewed the fixes. Each defect was reproduced before it was fixed. Most have a Node regression test that fails without the fix. The talk-panel list, Yusuf's wording and the directions fallback were checked in the browser or by reading the code.

| Finding | Change | Check |
| --- | --- | --- |
| Find gave up on a person when the nearest side had no stairs-free route, as for Kabir from Gate 1 | Walking to a person tries each side in turn. A side that stalls or ends out of reach is not tried again, nor is any route back through the place where it stalled | `test/character-approach.test.js` |
| Imran stood 17 cm inside a parked motorbike at Block D | Zoya and Imran stand 0.4 m further along, still facing each other on level ground | `test/character-placement.test.js` |
| Moving bikes, students and walking groups could pass through a named character, including while the visitor was upstairs, and a walking character could walk into a stopped bike | Traffic and walking groups brake for and steer round all eleven characters, and a walking character waits for traffic in its path | `test/character-placement.test.js` |
| A bike braking for a character in its lane and the character waiting for the bike could hold each other up indefinitely, and in turn stall the visitor or a guide | A character standing in a bike's lane steps sideways off it (up to 1.2 m, on level clear ground), at once when that bike blocks their own step, and stays aside until the way is clear. A guide does the same while walking or waiting. Bikes stop only for named characters they would touch, and see which way those characters are moving | `test/character-placement.test.js`, `check:guides` |
| A visitor who overtook a guide (passing a bike, say) was treated as falling behind, so the guide slowed down, waited and gave up | The guide judges ahead or behind along the route and catches up to lead again. `check:characters` now leaves the visitor behind the guide to test waiting | `test/character-approach.test.js`, `check:guides` |
| A guide gave up after about a minute while the visitor talked to someone else | A guide holds position, with no time counted, during any conversation | `test/walk-conversations.test.js` |
| Faizan could offer a walk he could not start | A guide joins the route by a planned connector, up to about 28 m in Codex's sample. If even that fails, the visitor gets directions at once, and "Follow me" is said only when a guide really sets off | `test/character-approach.test.js` |
| A saved journal with a gap, or with check-ins for an activity never started, skipped a stop | Only in-order check-ins of started activities are restored | `test/walk-journal.test.js` |
| Nandini listed five of Block B's six departments | The talk panel lists every unit and scrolls at phone sizes | Browser check at 320 × 568, 568 × 320 and 1024 × 700 |
| Yusuf offered to "show" the library but only pointed the way | His line and choice now say he points the way | Dialogue text |

Stairs-free walks to characters from the three gates rose from 18 to 27 of 33 **planned** routes. In Codex's follower simulation with reduced motion and frozen traffic, fewer completed: 14 of 27 stairs-free and 17 of 33 ordinary. Stalls now try another side, but the follower and phone runs remain the real measure. The traffic update cost rose from 0.54 to 0.59 ms median in the Node measurement. `check:guides` now drives the guides with the same wiring as the app, and all 680 trips pass.

New coverage in `test/character-coverage.test.js`: the cast register matches every character, role, base and guide destination. Every place a dialogue option points to exists. Every guide destination is walkable from each of the guide's stops. At every quarter hour each character picks an activity it can do. It checks place IDs, not every mention of a place in the dialogue text.

These are Node simulations on the real collision space plus a few browser checks. They do not replace the W25 phone runs or the W08 visitor trials. Codex also listed longer escort life-cycle, Block B transition and talk-accessibility tests. They are not yet automated.

## Phone and access checks · 16 December 2026

**W25** remains open for physical Android Chrome and iPhone Safari. The public `?walkCheck=1` link starts at Gate 1 and offers an opt-in tour. The timer measures 15 active minutes even if the tour finishes earlier. A foreground stall of more than a second used to restart the graphics controller on every sample. Auto now counts repeated stalls, keeps isolated pauses out of its decision and still discards hidden-tab time. The exported statistics retain slow frames, including during tier changes. Each five-minute summary shows how the walk changed over time. A change in frame time alone cannot establish device temperature.

**W27** now includes an audit of the modeled route from every gate to each of 29 other places, 18 indoor stops and six Block B rooms. Run `npm run check:access -- access.csv` for 159 rows with distance estimates and field questions. The audit checks both Block B thresholds, both directions of every available stairs-free indoor trip and the building approaches. Every gate has 13 named destinations and six indoor stops reachable both ways without modeled steps. All five hostel routes end outdoors. Check visitor permissions, gate hours and continuous accessible paths with staff.

An earlier check counted the hospital and Examination Cell lobbies as stairs-free because their remaining rise above the pavement was within the paving tolerance. The model now identifies the stair treads directly. The tests reject those crossings both ways, and preserve short level walks within either lobby.

Run `npm run check:deployment` against the current local production build. For the live branch, provide `-- HTTPS_URL EXPECTED_SHA`. This uses the public controls to start the guided test, rotate the viewport, download a report, check the revision and verify the two stair warnings and the OPD route. Record any authentication or network failure separately from a successful deployment status.

## Earlier plan review · 16 December 2026

The application checks below used `9964afe` on the characters branch. Later commits add test scripts and documentation. The comparison uses the plan’s original revision `159f6e8`. Both used the same dependency lockfile. The [offline field sheet](walk-field-checks.html) covers the three items that still need evidence outside the development environment.

| Plan items | What was checked | Result |
| --- | --- | --- |
| W01–W02 | The Gate 1 pilot records view, seed, pace, tier and update time at two phone sizes and desktop. Developer diagnostics expose intended and actual movement, action, world, floor and obstruction. | Browser and controller checks passed. |
| W03–W05 | Turning, stopping, precision, both avatar rigs, independent look and the doorway assist | Movement tests passed at 30, 60 and 120 Hz. Maximum median planted-foot drift was 4.36 cm. |
| W06–W07 | Aisha’s three choices, a detour, waiting and a single arrival with place details | Browser pilot passed. |
| W08 | Gate 1 to Block D with five first-time visitors | **Pending.** No visitor results were collected. |
| W09–W12 | Interaction focus, the 11 fictional characters, daily routines and guide or companion spacing | All dialogue destinations and 17 guided journeys passed automated checks. |
| W13–W16 | Passing, bike braking, doorway priority, queue recovery and manual takeover | All 680 guide trials passed. Permanent obstructions stopped the follower within 2.5 seconds at 10, 30 and 60 Hz. |
| W17–W20 | Block B front portals, stairs, six rooms, indoor navigation and a changed exit | All 24 room and portal directions and 30 directed room pairs passed. The upstairs share link restored Level 1. |
| W21–W24 | Three voluntary activities, opt-in journal, five looks, gesture timing, captions and optional sound | Activity, privacy, rig and crossing tests passed. Web Audio also passed a separate Chromium check. |
| W25 | Sustained phone performance and control access | **Pending.** Touch, measurement and export passed in desktop Chromium. Physical Android and iOS walks are outstanding. |
| W26 | Campus routes, stairs-free coverage, both share formats, saving, offline replay and model export | Automated checks passed. See the results below. |
| W27 | Evidence for access, tested preview and fallback | **Partial.** Offline builds of this branch and main passed local checks. Campus access needs confirmation. Hosted checks must reference the exact pushed commit. |

## Priorities for the characters branch

| Rank | Work | Progress and next check |
| --- | --- | --- |
| 1 | Make arrival reliable in a crowd | All 17 guide routes pass with moving traffic and queues of up to five people. Keep the trip checks when changing doors, path geometry or dialogue destinations. |
| 2 | Keep walking usable on phones and accessible to new visitors | Auto now reduces the 3D resolution when even Low misses its frame budget. Walk settings can measure a full session locally. Physical phones and five visitor trials are still needed. |
| 3 | Give campus characters shared activities | Zoya and Imran take turns at Block D. Aisha, Rohan and Kabir have time-specific habits. Pairs and trios queue through narrow gaps, pass the visitor and regroup. |
| 4 | Expand indoor routes | Find connects six Block B rooms and 18 more modeled destinations. The tests check every pair within each set. |
| 5 | Review for release | The branch includes the reviewed main commit `6ba0fbf`. Verify the site preview and access restrictions with campus staff before release. |

## A first walk

1. Choose **Walk → Route → Gate 1 → Block D**. Ask Aisha how to get to Block D. Declining should leave your existing directions intact. Ask again and choose **Walk me there**.
2. Let Aisha move ahead. Step off the route towards the Central Canteen. When she waits, use **Resume from here**. Follow the ground line until you see one arrival and a **Place details** button.
3. Search for **B139** using **Find**. Take over with a movement key or the joystick. Choose **Resume walk**. Follow the mini-map through the front entrance, up the stairs and into the programming lab. Save a viewpoint, leave the building, and reopen it. Check the Level 1 label.
4. Find Kabir at the canteen. Invite him along and walk past a narrow gap. On a wide, level path he should move alongside. End the walk together and listen for any repeated remarks.
5. In **Pause → Campus journal**, start **Reading spots**. Visit the library, then choose **Next stop**. Pause the activity before reaching the lawn. Resume it from elsewhere. Leave persistence off, reload and check that the journal is empty. Repeat with persistence on and then clear the journal.
6. In **Pause → Settings**, try a second outfit, both camera shoulders and precision walk. Check that changing the clock during an encounter leaves the conversation intact. Try cycling outdoors, sitting on a bench and looking around with a second thumb.
7. Watch Zoya and Imran outside Block D for a few seconds. One raises a hand, the other nods and then they switch roles. Talk to either student. Both should face you, and the pair should resume when you leave. With reduced motion enabled, the gestures should stop. At Gate 1, check that the dialogue leaves Aisha visible on a landscape screen. In portrait, scroll to the last reply.
8. Open **Find → Rooms & halls** in Block B. Choose **OPD atrium**. The walker should use a front exit and continue towards the OPD. Interrupt the trip and resume it. Try **library reading** and check the building card on arrival.
9. On West walk or Library walk, approach a pair of students. Walk beside them, move ahead, then turn back. Check for room to pass and watch the students reform their pair. Repeat with a trio on the ground perimeter.

## Reproducible checks

Run these from the project root after installing dependencies. On machines using software WebGL, run the browser checks one at a time. The browser scripts accept `CAMPUS_EXPORT_BROWSER` pointing to a Chromium executable.

| Command | What it exercises |
| --- | --- |
| `npm test` | Continuous motion, collision geometry, character interactions, guided travel, crossings, room links, saved views, journal privacy and model freshness |
| `npm run check:routes` | All ordered campus trips with the real movement controller and every available stairs-free trip, including a regression check for the original 14 connected stops |
| `npm run check:guides` | 680 continuous guide trips over the campus collision geometry, including queues, moving students, bikes and parked vehicles |
| `npm run measure:stride` | Two animation rigs at 1.3, 2.75 and 4.7 m/s over 20 strides each. The acceptance target is at most 5 cm median planted-foot drift. |
| `npm run check:characters` | Aisha’s choices, a detour, arrival, outfit swaps and a journal round trip at desktop and phone viewport sizes |
| `npm run check:walk` | Both front exits, all eleven character search results, room selection, takeover, the portal handoff, and nine HUD sizes with the mini-map open and closed |
| `npm run build` | Production assets for a static host |
| `npm run check:phone` | Chromium against the production build in `dist/`. Uses touch contacts for the joystick and second thumb, verifies campus and Level 1 share links, downloads frame statistics and checks the last search result in portrait and landscape |
| `npm run check:field` | Offline sheet, visitor scoring, timing file validation, save and restore at widths from 320 to 1,100 pixels. Pass `-- path/to/short-run.json` to include a real short timing export. |
| `npm run export:preview` then `npm run check:offline` | A single HTML document supplied to an offline Chromium context, with conversation, a recorded walk, replay and a binary model download |
| `npm run measure:walk` | Per-tier scene workload at six locations, including draw calls and submitted triangles |
| `npm run measure:walk -- low --compare` | At each station, compare the pixels at four headings with and without the extra visibility checks |

The browser pilot moves between fixed stations to skip long roads during software rendering. The Node tests run the motion controller through both approaches to Block B, then from each entrance to all six rooms and back. They restore a shared view in each room and check all 30 directed room-to-room trips at the maximum 240 ms frame interval. Set `CAMPUS_CAPTURE_DIR` to an existing directory to capture pilot screenshots locally.

### Campus trips

The route check starts at the entrance selected by the router and advances the same path follower used in Walk at ten updates per second over the campus collision geometry. Each trip must arrive once within 36 cm of its target. For stairs-free trips the check also tests each segment in both directions. Moving traffic has a separate guide test.

| Source revision | Standard routes completed | Stairs-free routes completed | Pairs without a modeled stairs-free route |
| --- | ---: | ---: | ---: |
| Original plan, `159f6e8` | 870 / 870 | 182 / 182 | 688 |
| Characters, `9964afe` | 870 / 870 | 182 / 182 | 688 |

These are directed trips between 30 named places, excluding trips to the same place. All 14 previously connected stairs-free destinations retained routes between each other. A route ends at the mapped approach. An accessible approach to a porch alone does not establish permission to go inside.

### Rooms, halls and courtyards

**Find → Rooms & halls** offers 24 modeled destinations. Six are inside Block B. The other 18 use existing walkable geometry. These include the library lobby, gallery and reading room, the auditorium seating, the Examination Cell lobby, two OPD stops, two canteen stops, the barrel hall, three courtyards, four other lobbies and the gym floor.

The campus test starts at each of the new stops and Gate 1. It checks 306 directed trips between different stops, 36 Gate 1 trips and 19 starts already at the destination. Each must finish on the right floor within 36 cm of its target, with one arrival. This test uses the actual collision geometry at 240 ms per update without moving pedestrians. The separate guide runs below include traffic.

From each of the three gates, six of the 18 stops have modeled stairs-free paths. They are the OPD entrance lobby and atrium, both canteen stops, Medical Block lobby and gym floor. Each segment is checked, including the last approach inside the building. These results describe the reconstruction. Physical access requires confirmation on site.

### How the guide trips work

The checker reads all 17 guide and destination combinations from dialogue. For each of ten starting seeds per trip, it places a queue of one, three or five students on the longest straight segment. A fourth run uses moving campus traffic. The simulation advances ten times per second. The visitor follows the planned route automatically for repeatability. In the browser the visitor steers while following the guide.

Each run checks for contact with traffic, a single arrival for the visitor and guide, and one arrival announcement. It fails if the guide abandons the trip. Separate tests cover a temporarily blocked lane and the safe fallback at a permanently obstructed doorway. The doorway and five-person queue checks exercise 10, 30 and 60 updates per second.

## Results on the characters branch

### Group walking, destination search and phones

All 320 Node tests passed without skips. The guide check passed 510 queue trials and 170 moving-traffic trials. Both animation rigs met the 5 cm median foot-drift target at each speed. The production build and standalone export completed. Vite flagged the main script at 1.29 MB before compression and 413 kB with gzip.

The browser checks covered the two Block B exits, the OPD route, the library arrival card and the Gate 1 to Block D controls at nine viewport sizes. The character pilot passed, including the detour, arrival, outfit changes and journal reset. Interrupting a trip to a building now offers **Resume walk**. The browser verified that the walk continued from the interruption point. A separate Web Audio check registered the two tones of a yielding bike with sound enabled, one activity chime and no new tones by default, when silenced or after muting.

The fresh GLB on disk was 11,590,908 bytes. Offline Chromium loaded the 22,978,753-byte standalone file with 23 embedded character assets. It displayed the portrait during conversation, replayed a walk, returned to the player and verified a fresh 11,590,952-byte model download. Live characters can be in a different pose when the model is downloaded.

The four walking groups reuse ten existing students. Pairs and trios passed a narrow doorway and stepped around a stationary visitor at 10, 30 and 60 updates per second. A separate check made each group turn around and come back on its own modeled path. It exposed a stall on West walk when the floor check used a narrower footprint than the student's body. The regression failed before the footprint fix and passed afterwards.

The phone check used Chromium 156 on Linux with software WebGL, reduced motion, Comfort view and Battery saver. It compared two shared positions before and after moving with two simultaneous touch contacts. It also checked joystick release, the timing result and access to the last search result at 320 × 568 and 568 × 320. The walker traveled 8.3 m. The production app restored the original campus link and a Level 1 link to B139. It exposed no development hooks.

The timing export captured 18 seconds with 17 frame intervals on the shared software renderer. It averaged 1 fps, with a 1,067 ms median and a 4,000 ms 95th percentile. The field sheet marked it as a short run. This exercise verified the file format and revealed very slow software graphics. It cannot establish sustained phone performance. The sheet also passed visitor scoring, invalid file handling, save and reopen while offline.

### How to measure a phone

1. Open **Pause → Settings** and note the graphics mode and active tier. To test automatic fallback, leave **Auto** selected. To compare phones at the same tier, choose the same fixed setting on each one.
2. Open **Check performance**, select **Start measurement** and resume. Use the same route on each phone. Include the Gate 1 approach, the library doorway, the canteen and an outfit change. Check memory and thermal behavior separately with the device tools.
3. Reopen Settings to see the active duration, average frames per second, median frame interval and 95th percentile. Record the phone, browser, orientation, graphics tier and 3D resolution along with those numbers. At 30 fps a frame takes about 33 ms. A much larger 95th percentile points to occasional long frames.
4. The check ends after 15 active minutes, on leaving Walk or when stopped manually. Pauses, hidden tabs, flights, replay and still frames skipped by reduced motion are excluded. **Measure again** replaces the previous result. Reloading clears it. Use **Download results (.json)** to save before reloading. The export contains aggregates for each active mode, tier and resolution scale. If the browser exposes JavaScript heap figures, the file includes starting, sampled peak and ending estimates. These exclude GPU memory. Set `VITE_CAMPUS_REVISION` to the Git commit hash when building to label the export.
5. Open the [field sheet](walk-field-checks.html) locally and import each phone’s file. Record the browser, orientation, heat, total memory and any trouble with guides or controls. Use **Save notes** to keep an editable copy. The sheet starts blank on reload.

### Earlier baseline

The December 14, 2026 run used Chromium 156 with software WebGL on Linux. All 296 Node tests passed. Before the changes, 261 of 510 deliberate queue trials stopped early. The revised movement passed all 510 queue trials and all 170 moving-traffic trials. The character pilot, Walk browser checks, production build and standalone export passed. Vite flagged the main JavaScript bundle at about 1.28 MB before compression and 408 kB with gzip.

The offline browser received only the entry document from memory. It loaded Aisha’s portrait, recorded and replayed a walk, and downloaded a valid 11,590,968-byte GLB. The download excluded the player avatar. The standalone file contains 23 embedded character assets.

The measured median planted-foot drift was 2.73 cm at 1.3 m/s, 2.67 cm at 2.75 m/s and 4.36 cm at 4.7 m/s on both rigs. The largest individual sprint sample reached 6.31 cm. The 5 cm target applies to the median.

### Earlier comparison at 1280 × 720 on Low

| Location | Draw calls before → after | Triangles before → after | Triangle reduction |
| --- | ---: | ---: | ---: |
| Gate 1 | 102 → 85 | 669,967 → 450,803 | 32.7% |
| Campus Lawn | 162 → 146 | 1,078,313 → 772,461 | 28.4% |
| Central Library | 194 → 177 | 1,581,153 → 1,473,969 | 6.8% |
| Central Canteen | 200 → 188 | 1,393,109 → 1,154,033 | 17.2% |
| Hospital | 137 → 127 | 1,264,185 → 1,137,121 | 10.1% |
| South boys’ hostel | 120 → 117 | 898,335 → 886,691 | 1.3% |

The table compares the same settled view at each station, with 260 actors reported throughout. The comparison run then turned the camera in 90° steps at each location. All 24 paired WebGL frames matched pixel for pixel. The renderer keeps off-camera geometry available for shadow updates. The library still submits the most geometry. The two-frame samples on a shared CPU are too short to establish frame rates, especially on a phone.

## Field checks still required

- Give five first-time visitors the Gate 1 to Block D task without telling them which controls to use. Record where help was needed. The target is at least four unaided completions and no unrecoverable stalls.
- On physical iOS and Android devices, record the browser, graphics tier, median and 95th-percentile frame intervals, memory and thermal behavior over a 15-minute walk. Include a door, a busy path and an outfit change. Headless Chromium uses software graphics here.
- Check real entrance permissions, the hostel limits and accessible paths with campus staff before describing the model as on-site guidance. Both front entrances to Block B have steps in the reconstruction. The Yuba Coffee door is closed. Only modeled rooms appear in room search. See [sources and limitations](../SOURCES.md).
- Check the Vercel status on the exact pushed commit. Before production promotion, repeat the first walk on the hosted preview, verify the current production revision and retain that deployment for rollback.

### Fallback build

The review also rebuilt `main` at `6ba0fbf` with its own source and identical dependency lockfile. In the offline version, Chromium opened the atlas, entered Walk, paused and returned to the map. The release archive includes a separate static build of that revision. It can serve as a fallback if main still points to that code. It is a local rebuild. Confirm the active deployment before using it.
