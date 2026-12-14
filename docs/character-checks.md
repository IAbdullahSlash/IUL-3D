# Character and navigation checks

## A first walk

1. Choose **Walk → Route → Gate 1 → Block D**. Ask Aisha how to get to Block D. Declining should leave your existing directions intact. Ask again and choose **Walk me there**.
2. Let Aisha move ahead. Step off the route towards the Central Canteen. When she waits, use **Resume from here**. Follow the ground line until you see one arrival and a **Place details** button.
3. Search for **B139** using **Find**. Take over with a movement key or the joystick. Choose **Resume walk**. Follow the mini-map through the front entrance, up the stairs and into the programming lab. Save a viewpoint, leave the building, and reopen it. Check the Level 1 label.
4. Find Kabir at the canteen. Invite him along and walk past a narrow gap. On a wide, level path he should move alongside. End the walk together and listen for any repeated remarks.
5. In **Pause → Campus journal**, start **Reading spots**. Visit the library, then choose **Next stop**. Pause the activity before reaching the lawn. Resume it from elsewhere. Leave persistence off, reload and check that the journal is empty. Repeat with persistence on and then clear the journal.
6. In **Pause → Settings**, try a second outfit, both camera shoulders and precision walk. Check that changing the clock during an encounter leaves the conversation intact. Try cycling outdoors, sitting on a bench and looking around with a second thumb.

## Reproducible checks

Run these from the project root after installing dependencies. The browser scripts accept `CAMPUS_EXPORT_BROWSER` pointing to a Chromium executable.

| Command | What it exercises |
| --- | --- |
| `npm test` | Continuous motion, collision geometry, character interactions, guided travel, crossings, room links, saved views, journal privacy and model freshness |
| `npm run measure:stride` | Two animation rigs at 1.3, 2.75 and 4.7 m/s over 20 strides each. The acceptance target is at most 5 cm median planted-foot drift. |
| `npm run check:characters` | Aisha’s choices, a detour, arrival, outfit swaps and a journal round trip at desktop and phone viewport sizes |
| `npm run check:walk` | Both front exits, all eleven character search results, room selection, takeover, the portal handoff, and nine HUD sizes with the mini-map open and closed |
| `npm run build` | Production assets for a static host |
| `npm run export:preview` then `npm run check:offline` | A single HTML document supplied to an offline Chromium context, with conversation, a recorded walk, replay and a binary model download |
| `npm run measure:walk` | Per-tier scene workload at six locations, including draw calls and submitted triangles |

The browser pilot moves between fixed stations to skip long roads during software rendering. The Node tests run the motion controller through both approaches to Block B, then from each entrance to all six rooms and back. They restore a shared view in each room and check all 30 directed room-to-room trips at the maximum 240 ms frame interval. Set `CAMPUS_CAPTURE_DIR` to an existing directory to capture pilot screenshots locally.

## Results on the characters branch

The December 14, 2026 run used Chromium 156 with software WebGL on Linux. All 282 Node tests passed. The character pilot, Walk browser checks, production build and standalone export passed. The offline browser received only the entry document from memory. It loaded Aisha’s portrait, recorded and replayed a walk, and downloaded a valid 11,590,956-byte GLB. The download excluded the player avatar. The standalone file contains 23 embedded character assets.

The measured median planted-foot drift was 2.73 cm at 1.3 m/s, 2.67 cm at 2.75 m/s and 4.36 cm at 4.7 m/s on both rigs. The largest individual sprint sample reached 6.31 cm. The 5 cm target applies to the median.

### Low graphics at 1280 × 720

| Location | Draw calls | Triangles submitted | Mean CPU update time |
| --- | ---: | ---: | ---: |
| Gate 1 | 102 | 669,967 | 2.80 ms |
| Campus Lawn | 162 | 1,078,313 | 21.30 ms |
| Central Library | 194 | 1,581,153 | 2.05 ms |
| Central Canteen | 200 | 1,393,109 | 2.55 ms |
| Hospital | 137 | 1,264,185 | 1.10 ms |
| South boys’ hostel | 120 | 898,335 | 1.45 ms |

The renderer reported 260 actors at each station. These are short samples on a shared CPU, taken after the camera settled. CPU update time excludes drawing the scene. The lawn merits a longer profiling run, and the library is the busiest station by triangle count. Neither observation establishes a phone frame rate.

## Field checks still required

- Give five first-time visitors the Gate 1 to Block D task without telling them which controls to use. Record where help was needed. The target is at least four unaided completions and no unrecoverable stalls.
- On physical iOS and Android devices, record the browser, graphics tier, median and 95th-percentile frame intervals, memory and thermal behavior over a 15-minute walk. Include a door, a busy path and an outfit change. Headless Chromium uses software graphics here.
- Check real entrance permissions, the hostel limits and accessible paths with campus staff before describing the model as on-site guidance. Both front entrances to Block B have steps in the reconstruction. The Yuba Coffee door is closed. Only modeled rooms appear in room search. See [sources and limitations](../SOURCES.md).
- For deployment, record the reviewed commit and the preceding production build. Verify the preview against that commit and keep the preceding build available for rollback.
