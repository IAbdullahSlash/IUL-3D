# Quality review: campus characters and Walk mode

Reviewer: Codex (gpt-6-astra), 6 December 2026, read-only. It covers commits 62b9513 (Quaternius characters and crowd), 9a0d1f3 (crowd feet, warm-up flash) and b91aa80 (riders), plus the then-uncommitted conversations, guides and companions. The fixes that followed are listed at the end.

## Summary

The character pipeline and riding support are generally coherent, and the test suite passes using `node --test --experimental-test-isolation=none --test-reporter=dot`. The normal `node --test` command was blocked by the reviewer's sandbox with `spawn EPERM`.

The main problems are in the new escort integration: reduced motion disables escorts, abandoned guides never retire, and movement does not consistently respect terrain or position discontinuities. Captions also overlap interaction controls, and some dialogue exceeds the permitted factual sources.

Runtime probes used Node and in-memory objects; browser rendering and assistive-technology behaviour were assessed from code rather than exercised interactively.

## High

### H1. Reduced motion disables the escort feature

**Location:** [src/scene.js:534](../src/scene.js)

**Problem:** Both `npcSim.update()` and `updateEscortTalk()` are inside `if (!reducedMotion.matches)`. This suppresses functional movement and lifecycle updates, alongside decorative motion.

**Failure scenario:** With the operating system's reduced-motion preference enabled, choose "Walk me there." The guide accepts but never moves. Companions likewise cannot follow or catch up, and arrival/home timers never advance.

**Recommended fix:** Update escort state independently of decorative animation. Preserve navigation, following and completion. Add a regression test that exercises escort movement with reduced motion enabled.

### H2. An abandoned guide can remain assigned indefinitely

**Locations:** [src/walk-npcs.js:103](../src/walk-npcs.js), [src/scene.js:510](../src/scene.js), [src/scene.js:904](../src/scene.js)

**Problem:** Before arrival, a guide simply waits whenever the visitor is more than six metres away. There is no abandonment timer. The twenty-second return timer applies only after arrival. Quick travel does not reconcile escorts, and Block B's separate-world branch does not update the campus NPC simulation.

**Failure scenario:** Ask Aisha to guide you, then cycle away or quick-travel elsewhere. She remains on the route indefinitely. Entering Block B also preserves the assignment and freezes its simulation throughout the visit. A probe confirmed an abandoned guide was still assigned after 600 simulated seconds.

**Recommended fix:** Wait for a bounded interval, then return home; cancel guides on travel; suspend or dismiss escorts explicitly when entering Block B. Provide an accessible "End escort" action that does not require finding the NPC again.

## Medium

### M1. Guide movement clips into intermediate terrain and steps

**Locations:** [src/walk-npcs.js:70](../src/walk-npcs.js), [src/walk-npcs.js:218](../src/walk-npcs.js)

**Problem:** Guide paths sample height only at route vertices. `walkPath()` interpolates between those heights while moving directly through X/Z, without checking intermediate support or collision.

**Failure scenario:** Following Aisha's route from her stop to the library found a non-clear NPC position near (-104.98, 0.178, 16.12). The guide continued and reported arrival despite intersecting campus geometry.

**Recommended fix:** Advance escorts using walk-space support at their current position. Plan the route from the NPC rather than the visitor. Test complete guide routes against real campus geometry.

### M2. Companion catch-up can repeatedly teleport to the wrong floor

**Locations:** [src/scene.js:240](../src/scene.js), [src/walk-npcs.js:118](../src/walk-npcs.js), [src/walk-space.js:151](../src/walk-space.js)

**Problem:** A vertical separation above three metres triggers catch-up, but `snapBehind` uses `findSpawn()`, which searches for support from a fixed height and not from the visitor's floor. A successful snap clears the trail and returns immediately, even if the vertical separation remains.

**Failure scenario:** A visitor on an elevated surface can cause the companion to snap downstairs every frame (60 catch-up attempts in 60 frames in a two-level probe).

**Recommended fix:** Find support relative to the visitor's height, check the resulting separation, wait when no same-floor spot exists, and rate-limit retries. Use the walker's `heading` converted to NPC yaw instead of the absent `walker.yaw`.

### M3. Companion trails bridge teleports and world exits as ordinary footsteps

**Locations:** [src/walk-npcs.js:113](../src/walk-npcs.js), [src/scene.js:337](../src/scene.js), [src/scene.js:904](../src/scene.js)

**Problem:** Catch-up is triggered by distance rather than by an explicit teleport or world change. A jump under 28 m is appended to the trail and followed in a straight line.

**Failure scenario:** A short quick-travel jump across an obstruction makes the companion walk through it. Leaving Block B by a different portal joins the old trail to the exit.

**Recommended fix:** Tell escorts whenever the walker is placed, restored or switched between worlds; clear the trail and use a validated spawn.

### M4. Captions cover interaction prompts and intercept touch input

**Locations:** [src/style.css:1388](../src/style.css), [src/style.css:1435](../src/style.css), [src/style.css:1624](../src/style.css), [src/main.js:199](../src/main.js)

**Problem:** Speech and the interaction prompt both sit at `bottom: 96px; left: 50%`. On touch devices the Jog/Hop buttons overlap the caption's lower edge, and the caption takes pointer events.

**Recommended fix:** Give captions and prompts separate slots, reserve space above touch controls, and make captions `pointer-events: none`.

### M5. Dialogue navigation removes the focused button without restoring focus

**Locations:** [src/main.js:1131](../src/main.js), [src/main.js:1153](../src/main.js)

**Problem:** Every node change replaces all choice buttons; only opening the dialog focuses a choice.

**Failure scenario:** A keyboard user picks "What should a new student know?" and focus is lost.

**Recommended fix:** Focus the first new choice after each render.

### M6. Guide destinations and ordinary route guidance can disagree

**Locations:** [src/main.js:1176](../src/main.js), [src/main.js:1186](../src/main.js)

**Problem:** `startGuide()` neither replaces nor clears existing route guidance. Asking an active guide about another destination installs ordinary directions without changing the guide's destination.

**Recommended fix:** One active destination owner: starting a guide replaces guidance; a new destination during an escort retargets or ends it.

### M7. Several dialogue lines assert unsupported university facts

| Line | Assertion | Recommended change |
|---|---|---|
| 44 | "Engineering is mostly in Block B." | List the documented departments instead. |
| 149 | The library "is quieter at the start of a term." | Make it general advice. |
| 227 | The lawn is "the quietest place to read between classes." | A personal preference, not a superlative. |
| 242 | "We practise here most evenings." | Remove the implied schedule. |
| 286 | "Everyone passes through here between classes." | Use the documented "gathering space". |
| 318 | "Practice is at the ground this evening if you ever want to watch." | Remove the invented event. |

### M8. Fictional people are presented as actual university staff and students

**Locations:** [src/campus-npcs.js:73](../src/campus-npcs.js), [src/campus-dialogue.js:124](../src/campus-dialogue.js), [src/main.js:1147](../src/main.js)

**Problem:** Name plates, Find entries and the talk panel show ordinary names and institutional roles. "Nandini Ma'am, Lecturer" says "I teach here"; Yusuf says "message me".

**Recommended fix:** Mark the cast visibly as fictional characters; rephrase contact and meeting offers.

### M9. Asynchronously installed NPC LOD meshes are exposed before initialization

**Locations:** [src/walk-npcs.js:381](../src/walk-npcs.js), [src/crowd-figures.js:60](../src/crowd-figures.js)

**Problem:** `useFigureLooks()` installs the replacement batch without updating it: instance matrices stay identity and the morph texture is not marked for upload. The normal update repairs both, but not while walking is paused.

**Recommended fix:** Update transforms and mark morph textures dirty before a batch becomes visible.

## Low

### L1. Crowd LOD handoffs have a one-frame duplication or disappearance

`actors.update()` writes instance matrices before `crowdCharacters.update()` changes `actor.hidden` ([src/scene.js:535](../src/scene.js), [src/crowd-characters.js:46](../src/crowd-characters.js)). Select stand-ins before writing matrices.

### L2. Ambient speech continues during conversations and can expire unseen

Escort small talk does not check conversation state, and captions expire on a wall-clock timer behind the modal ([src/walk-escort.js:31](../src/walk-escort.js), [src/main.js:1097](../src/main.js)). Suspend ambient speech during dialogs and pauses.

### L3. The frame loop contains avoidable scans and allocations

Crowd proximity ranking allocates and sorts every frame; stand-in selection makes new sets; movement tracking replaces position objects ([src/actors.js:581](../src/actors.js), [src/crowd-characters.js:40](../src/crowd-characters.js), [src/crowd-figures.js:109](../src/crowd-figures.js)). Throttle ranking and reuse records. Ground sampling is already throttled (about 80 `groundHeight` calls a second at 16 stand-ins).

### L4. Character disposal does not release owned skeleton textures

`dispose()` stops the mixer but never disposes cloned skeletons; a scene disposed during `compileAsync()` skips disposing the new characters ([src/walk-character.js:158](../src/walk-character.js), [src/scene.js:223](../src/scene.js)).

### L5. Tests cover isolated happy paths but miss the integration failures

Escort tests use flat ground and simple callbacks; nothing covers world transitions, reduced motion, abandonment, caption layout or focus ([test/walk-conversations.test.js](../test/walk-conversations.test.js), [test/walk-phase5.test.js](../test/walk-phase5.test.js)).

## What is fine

- The off-scene shader warm-up avoids showing the player and skinned NPCs at the origin.
- Riding uses one bike-relative frame across the pose, traffic riders and the player's bike; riders follow the bike's steered position.
- Instanced morph weights are cleared between actors, so riding weights do not bleed into walkers; batch disposal releases morph textures.
- Leaving Walk mode resets escorts, ends escort speech, clears crowd stand-ins and hides captions.
- Only one escort at a time; a conversation suspends that NPC's escort movement.
- Dialogue uses `textContent`, native modal dialogs and labelled controls.
- The documented department and floor assignments and most landmark lines match the sources.
- Guide heights reject non-finite samples.

## What was done about it

Fixes were applied the same day and Codex re-checked them. Status after the second round:

| Finding | Status | What changed |
|---|---|---|
| H1 Reduced motion | Fixed | The NPC simulation always runs; with reduced motion only a guide or companion moves (`escortsOnly`), and the still-walker frame skip no longer applies while someone escorts you. |
| H2 Abandoned guides | Fixed | A guide gives up after 60 s of waiting or at once beyond 45 m and walks home ("… waited a while, then headed back"). Entering Block B sends a guide back. A HUD bar shows who is with you, with an End button. |
| M1 Guide terrain | Partly fixed | Escorts sample the walkable height (on their own floor) five times a second instead of interpolating between route corners. They still move without collision checks, along route lines that the walker's own auto-walk uses. |
| M2 Wrong-floor catch-up | Fixed | Catch-up looks for a spot on the walker's floor (`walking.supportNear`, `walking.reachesAtHeight`), retries once a second, never lands more than 1.5 m off the walker's height, and faces the walker's heading. Footsteps up a stair are followed. |
| M3 Teleport trails | Partly fixed | Any walker move of over 4 m between updates clears the trail and makes the companion catch up. A smaller jump is still walked. |
| M4 Caption overlap | Fixed | Captions sit above the talk prompt (higher on touch screens) and ignore pointer input. |
| M5 Dialogue focus | Fixed | Focus moves to the first new choice after every step. |
| M6 Conflicting destinations | Fixed | Starting a guide clears directions; any directions (picker, tour, a person) send a guide back; asking a guide for another place offers to walk you there instead. |
| M7 Unsupported facts | Fixed | The six lines were rewritten, plus the invented coach and "message me". |
| M8 Fictional people | Fixed | The talk panel, Find results and name plates say "fictional". |
| M9 NPC LOD initialisation | Fixed | New batches are placed at once and their morph textures marked for upload. |
| L1 LOD handoff frame | Fixed | A stand-in handoff redraws the instances in the same frame. |
| L2 Unseen speech | Partly fixed | No escort remarks while a conversation is open. Captions still expire on a timer. |
| L3 Loop allocations | Partly fixed | Crowd ranking runs five times a second; per-figure position records are reused. NPC ranking (11 people) still runs every frame. |
| L4 Disposal | Fixed | Characters dispose their skeletons; characters loaded during teardown are disposed. |
| L5 Test gaps | Partly fixed | test/walk-conversations.test.js covers giving up, reduced motion, ground following, jumps, floors, stairs and arrival settling. Browser focus and layout were checked by hand in a headless browser. |
