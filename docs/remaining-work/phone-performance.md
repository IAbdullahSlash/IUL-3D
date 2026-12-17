# W25 · Measure Walk on real phones

[Work list](actions.md) · [Phone runs](templates/phone-runs.csv) · [Time windows](templates/profiles-and-periods.csv) · [Manual checks](templates/manual-checks.csv)

**Question.** Can a visitor steer, read guidance, hold a conversation and recover from a detour after the phone has been rendering the campus for 15 active minutes?

A desktop browser can generate touch events. It cannot tell us how an iPhone handles an extended 3D scene, whether an Android phone becomes hot or whether a second thumb obscures a control. Two physical runs remain open. Keep results for different revisions separate.

## Set up both runs

1. Use a physical Android phone in Chrome and an iPhone in Safari. Start with a fresh page. Follow [hosted verification](hosted-validation.md) and record the exact build. Use the same deployment and comparable route, time of day and settings for both runs.
2. Record model, OS, browser, charging or power-saving state, orientation, graphics mode, reduced motion and initial warmth. Leave optional sound and journal persistence off for the baseline. Never record a device serial, account or personal notification.
3. Open the [guided test on the production domain](https://iul-3d.vercel.app/?walkCheck=1) only after checking its revision. Add `?walkCheck=1` to the verified preview to check that version separately. This is different from **First day on campus tour**. Keep **Auto** selected. Tap **Start guided test** once.
4. If the app does not enter Walk, record the precise browser, WebGL support, page outcome and any fallback view. A missing or older test panel may indicate a different build.

## What to do on the walk

| Leg | Exercise | Watch for |
| --- | --- | --- |
| Gate 1 to Central Canteen | Follow the ground line. Rotate while moving. Try a short joystick drag, move with one thumb and look with the other. Release both. | Route and Find stay readable. The walker stops moving after release. No drift, spin or stuck touch. |
| Canteen to Block B | Tap **Next stop** after arrival. At a crowded section, steer manually and choose **Resume walk**. | Passing students and bikes yield where possible. The route restarts from the new position. |
| Block B to University Ground | Continue from the next arrival. Test the camera near a threshold and change a look in **Pause → Settings → Outfit and bag**. | No fall, jump, disappearing avatar or missing prompt. Preserve the itinerary. |
| Ground to Gate 1 | Continue until the final arrival. Watch the mini-map in both orientations. | One arrival per leg. No repeated turn cue or route left behind. |
| Remaining active time | If the trip ends early, keep walking. Try a doorway near the library, talk to Aisha, take a guide or walk past a queue. | Check comfort, guide continuity, captions, dimming, stutters and input delay late in the run. |

The timer and route advance independently. Select **Next stop** at arrivals. Manual input takes over from automatic walking. **Resume walk** replans from your position. A conversation or another trip may replace directions, so test those after the guided route if possible. Never rush an unfinished leg just to fit a time window.

**Timing.** The counter stops at about 900 active seconds, on leaving Walk or when you stop it. Menu time, hidden tabs, flights, replay and skipped still frames do not count. Allow extra wall time. Record an interrupted or overheated run as incomplete, stop if needed and retain the reason. Do not infer thermal throttling solely from a slow frame.

## Save and interpret

- Before reloading, closing or measuring again, open **Pause → Settings → Check performance → Download results (.json)**. Preserve each original export. Use a file name such as `W25-A1-4789567-YYYY-MM-DD.json`. Use I1 for the iPhone.
- Open a downloaded copy of the [field sheet](../walk-field-checks.html). Import the matching phone export. Add control, heat and memory observations. Select **Save notes**. Reopen that file with **Open saved notes** to check the record. The page starts blank on reload.
- Confirm `format` is `iul-walk-performance-v1`, the revision matches the build and each primary walk has at least 900 active seconds. For this revision the report has a `profiles` array and a `periods` array. Each array’s frame counts should independently sum to the top-level count. Rounded seconds may differ by a few seconds.
- Compare the first, middle and last five minutes. Record median and p95 in milliseconds. A p95 of 40 ms means about 95% of intervals took 40 ms or less. The 5,000 ms bucket includes longer stalls. Average FPS is rounded. A displayed value below one is possible.
- The optional JavaScript heap reports start, sampled peak and end in MB. It excludes GPU memory and other device memory. Record OS observations separately with the measurement source. Label unavailable data explicitly. Safari may omit heap readings.

| Profile | Intended rate | Field-sheet p95 reference | What to check |
| --- | ---: | ---: | --- |
| Standard | 60 fps | 22 ms | Timing, control comfort and visual continuity |
| Low | 30 fps | 40 ms | Guide, dialogues, input and travel must stay functional |
| Battery saver | 30 fps | 40 ms | Label a separate trial and keep the original Auto evidence |

Use individual profile results when Auto changes tiers. Its 3D scale may step down from 100% to 85% and then 72%. The interface keeps its own resolution. If Auto stays at Standard, do a separate Low check. Test reduced motion, sound off, optional sound, tilt denial and journal storage separately. Record any above-target profile even if the trip succeeds.

## When results are poor

Reproduce the same leg on the same device with the same power and camera settings. Isolate one variable at a time. Check crowd rendering, contact shadows, night lamps, and buffer size. Preserve collision checks and the active speaker or guide. Record failures in [issues](templates/issues.csv) and compare the same scene after a fix.

The [Linux reports](evidence/README.md) demonstrate the quality change and explicitly miss the performance targets. They cannot close this task. See [quality selection](../../src/walk-quality.js), [timing aggregation](../../src/walk-timing.js), [touch controls](../../src/walk-touch.js), [production touch checks](../../scripts/check-phone.mjs) and [regressions](../../test/walk-performance.test.js).
