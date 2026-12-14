# Character and navigation checks

## Priorities for the characters branch

| Rank | Work | Progress and next check |
| --- | --- | --- |
| 1 | Make arrival reliable in a crowd | All 17 guide trips pass with moving traffic and queues of up to five people. Keep the trip checks when changing doors, path geometry or dialogue destinations. |
| 2 | Keep walking usable on phones and accessible to new visitors | The renderer skips unseen scenery. Test sustained performance on iOS and Android, then run the five visitor trials below. Include reduced motion, keyboard focus, step-free routing and touch controls. |
| 3 | Give campus characters shared activities | Zoya and Imran take turns at Block D. Aisha, Rohan and Kabir have time-specific habits. Next, check groups walking together and splitting up at narrow paths. |
| 4 | Expand indoor routes | Keep the six modeled Block B rooms connected. Add routes in other buildings as entrances, room locations and floor connections are verified. |
| 5 | Review for release | Compare with the current main branch, verify access restrictions with campus staff and test a preview of the exact commit before a production release. |

## A first walk

1. Choose **Walk → Route → Gate 1 → Block D**. Ask Aisha how to get to Block D. Declining should leave your existing directions intact. Ask again and choose **Walk me there**.
2. Let Aisha move ahead. Step off the route towards the Central Canteen. When she waits, use **Resume from here**. Follow the ground line until you see one arrival and a **Place details** button.
3. Search for **B139** using **Find**. Take over with a movement key or the joystick. Choose **Resume walk**. Follow the mini-map through the front entrance, up the stairs and into the programming lab. Save a viewpoint, leave the building, and reopen it. Check the Level 1 label.
4. Find Kabir at the canteen. Invite him along and walk past a narrow gap. On a wide, level path he should move alongside. End the walk together and listen for any repeated remarks.
5. In **Pause → Campus journal**, start **Reading spots**. Visit the library, then choose **Next stop**. Pause the activity before reaching the lawn. Resume it from elsewhere. Leave persistence off, reload and check that the journal is empty. Repeat with persistence on and then clear the journal.
6. In **Pause → Settings**, try a second outfit, both camera shoulders and precision walk. Check that changing the clock during an encounter leaves the conversation intact. Try cycling outdoors, sitting on a bench and looking around with a second thumb.
7. Watch Zoya and Imran outside Block D for a few seconds. One raises a hand, the other nods and then they switch roles. Talk to either student. Both should face you, and the pair should resume when you leave. With reduced motion enabled, the gestures should stop. At Gate 1, check that the dialogue leaves Aisha visible on a landscape screen. In portrait, scroll to the last reply.

## Reproducible checks

Run these from the project root after installing dependencies. The browser scripts accept `CAMPUS_EXPORT_BROWSER` pointing to a Chromium executable.

| Command | What it exercises |
| --- | --- |
| `npm test` | Continuous motion, collision geometry, character interactions, guided travel, crossings, room links, saved views, journal privacy and model freshness |
| `npm run check:guides` | 680 continuous guide trips over the campus collision geometry, including queues, moving students, bikes and parked vehicles |
| `npm run measure:stride` | Two animation rigs at 1.3, 2.75 and 4.7 m/s over 20 strides each. The acceptance target is at most 5 cm median planted-foot drift. |
| `npm run check:characters` | Aisha’s choices, a detour, arrival, outfit swaps and a journal round trip at desktop and phone viewport sizes |
| `npm run check:walk` | Both front exits, all eleven character search results, room selection, takeover, the portal handoff, and nine HUD sizes with the mini-map open and closed |
| `npm run build` | Production assets for a static host |
| `npm run export:preview` then `npm run check:offline` | A single HTML document supplied to an offline Chromium context, with conversation, a recorded walk, replay and a binary model download |
| `npm run measure:walk` | Per-tier scene workload at six locations, including draw calls and submitted triangles |
| `npm run measure:walk -- low --compare` | At each station, compare the pixels at four headings with and without the extra visibility checks |

The browser pilot moves between fixed stations to skip long roads during software rendering. The Node tests run the motion controller through both approaches to Block B, then from each entrance to all six rooms and back. They restore a shared view in each room and check all 30 directed room-to-room trips at the maximum 240 ms frame interval. Set `CAMPUS_CAPTURE_DIR` to an existing directory to capture pilot screenshots locally.

### How the guide trips work

The checker reads all 17 guide and destination combinations from dialogue. For each of ten starting seeds per trip, it places a queue of one, three or five students on the longest straight segment. A fourth run uses moving campus traffic. The simulation advances ten times per second. The visitor follows the planned route automatically for repeatability. In the browser the visitor steers while following the guide.

Each run checks for contact with traffic, a single arrival for the visitor and guide, and one arrival announcement. It fails if the guide abandons the trip. Separate tests cover a temporarily blocked lane and the safe fallback at a permanently obstructed doorway. The doorway and five-person queue checks exercise 10, 30 and 60 updates per second.

## Results on the characters branch

The December 14, 2026 run used Chromium 156 with software WebGL on Linux. All 296 Node tests passed. Before the changes, 261 of 510 deliberate queue trials stopped early. The revised movement passed all 510 queue trials and all 170 moving-traffic trials. The character pilot, Walk browser checks, production build and standalone export passed. Vite flagged the main JavaScript bundle at about 1.28 MB before compression and 408 kB with gzip.

The offline browser received only the entry document from memory. It loaded Aisha’s portrait, recorded and replayed a walk, and downloaded a valid 11,590,968-byte GLB. The download excluded the player avatar. The standalone file contains 23 embedded character assets.

The measured median planted-foot drift was 2.73 cm at 1.3 m/s, 2.67 cm at 2.75 m/s and 4.36 cm at 4.7 m/s on both rigs. The largest individual sprint sample reached 6.31 cm. The 5 cm target applies to the median.

### Low graphics at 1280 × 720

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
- For deployment, record the reviewed commit and the preceding production build. Verify the preview against that commit and keep the preceding build available for rollback.
