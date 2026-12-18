# Action list

[Overview](README.md) · [Editable tracker](registers/actions.csv) · [Original plan and evidence](registers/plan.csv)

The 36 rows split three outstanding plan items and the operational follow-up into assignable steps. Roles are suggestions. A checkbox is for a verified outcome. Record a condition that did not occur as inapplicable with a reason in the tracker. Keep failures visible until a matching retest passes.

## [Phone performance](phone-performance.md)

Physical Android Chrome and iPhone Safari.

- [ ] **W25.01 · QA** — Select the candidate and align test conditions.
  - Record full SHA, device, OS, browser, battery, heat and settings.
  - Before timing · Phone runs · Open

- [ ] **W25.02 · Android tester** — Run the guided walk on physical Android Chrome.
  - 900 active seconds, rotation, two thumbs, steering release, guide and outfit. Save original JSON.
  - Build identified · Phone runs · Open

- [ ] **W25.03 · iOS tester** — Repeat the trip on a physical iPhone in Safari.
  - 900 active seconds and a separate export. Verify touch, rotation and saving on iOS.
  - Same build · Phone runs · Open

- [ ] **W25.04 · QA** — Visit Gate 1, canteen, Block B, ground and return. Test a library doorway and a crossing.
  - Log crowds, thresholds, handoff and control issues with scene and device.
  - Both phones · Manual checks · Open

- [ ] **W25.05 · QA** — Try Low, comfort, reduced motion, captions, audio, journal and outfit.
  - Verify guide and steering survive Low. Use a separate check if Auto stays on Standard.
  - After primary walks · Manual checks · Open

- [ ] **W25.06 · Performance** — Compare FPS, median and p95 by tier, scale and five-minute period.
  - Record temperature observations and separate heap from device memory. Explain missing values.
  - Both reports · Profiles and periods · Open

- [ ] **W25.07 · Performance** — Reproduce slow frames, thermal warnings or lost input on the same phone.
  - Attach a case and matched retest. Profile crowds, shadows and resolution before changing budgets.
  - If needed · Issues · Conditional

- [ ] **W25.08 · QA** — Summarize both physical runs and any missed targets.
  - Link original results and observations. Include aborted runs and recovery.
  - After triage · Sign-off · Open

## [Hosted checks](hosted-validation.md)

Production and branch preview, measured independently.

- [ ] **W27V.01 · Release** — Resolve main, characters and the deployed revision separately. Check for a branch alias change.
  - Full hashes, time, final URLs and deployment IDs. Re-check scope on drift.
  - Before live checks · Hosted checks · Open

- [ ] **W27V.02 · Release** — Open production and preview from an authorized network.
  - Date, final URL, redirects, access protection and missing assets. Keep auth details private.
  - Access available · Hosted checks · Open

- [ ] **W27V.03 · QA** — Run check:deployment against both HTTPS addresses with the expected SHA.
  - Save transcript, timing export and four captures per site. Label a signed-in manual check separately.
  - Hosted access · Hosted checks · Open

- [ ] **W27V.04 · QA** — Walk Gate 1 to Block D, detour, talk and resume.
  - Test desktop and phone. One route, one guide and one arrival card.
  - Correct build · Hosted checks · Open

- [ ] **W27V.05 · QA** — Test both Block B doors, six rooms, B139, shared links and the alternative exit toward OPD.
  - Correct avatar, world, floor and room. No stale labels.
  - Correct build · Hosted checks · Open

- [ ] **W27V.06 · QA** — Verify both stair warnings, OPD, hostel endpoints, journal privacy, replay and export.
  - Working alternative, correct storage reset, valid GLB and no unsupported access claims.
  - Correct build · Hosted checks · Open

- [ ] **W27V.07 · Release** — Identify the active production deployment and last known good production revision.
  - Record both identifiers in a private release log. Verify the available fallback archive separately.
  - Before any rollback · Release · Open

## [Campus access](campus-access.md)

Current permission and step-free access, including six route decisions.

- [ ] **W27A.01 · Campus liaison** — Confirm Gate 1 visitor access from Kursi Road.
  - Dated hours, visitor process, crossing, kerb and return route.
  - Before access claims · Site notes · Open

- [ ] **W27A.02 · Campus liaison** — Verify Gate 2 and clinical approach.
  - Differentiate public OPD, Hospital visitor rules, crossings and other entrances.
  - Before access claims · Site notes · Open

- [ ] **W27A.03 · Campus liaison** — Verify Gate 3 and the service road.
  - Check pedestrian use, visiting hours, residential limits and exits.
  - Before access claims · Site notes · Open

- [ ] **W27A.04 · Campus liaison** — Check Girls Hostel, Girls Old Hostel, Boys North, Boys South and Hall 4 separately.
  - Each needs a waiting point, visitor rules, hours and source. Preserve outdoor endpoints.
  - With hostel staff · Site notes · Open

- [ ] **W27A.05 · Mapping** — Review six residential detours, especially Hall 4 to South.
  - Dated decision per pair, both directions and test update. Keep unsupported links closed.
  - By 1 March 2027 UTC · Detours · Open

- [ ] **W27A.06 · Access lead** — Trace relevant approaches in the 159-row audit outward and back.
  - Record gradients, kerbs, doors, ramps, lifts, dates and shared segments. Mark unknowns.
  - Before public claims · Access audit · Open

- [ ] **W27A.07 · Access lead** — Check six modeled stairs-free indoor stops per gate.
  - Two OPD stops, two canteen stops, Medical Block lobby and gym floor. Record interruptions.
  - On site · Access audit · Open

- [ ] **W27A.08 · Access lead** — Resolve Hospital, Examination Cell and both Block B thresholds.
  - Check any accessible entrance and lift. Keep current warnings until supported changes.
  - On site · Site notes · Open

- [ ] **W27A.09 · Mapping** — Confirm separate Block A and Administration doors, courtyards, Library, Auditorium and clinical limits.
  - Record public access and boundaries. Keep the Yuba Coffee side door closed.
  - With campus staff · Site notes · Open

- [ ] **W27A.10 · Mapping** — Check directory records, provisional rooms and building uses before extending pins.
  - Document source, level, actual door and route. Leave unproven locations out of Find routing.
  - For affected claims · Directory and Block B · Open

- [ ] **W27A.11 · Engineering** — Reconcile confirmed conflicts with geometry, names and routes.
  - Cite evidence, update paths and signs, rerun route tests and regenerate GLB after geometry changes.
  - After evidence · Release · Open

## [Visitor trials](visitor-trials.md)

Five first-time visitors, with no coaching.

- [ ] **W08.01 · Moderator** — Invite five consenting first-time users and reset between visits.
  - Use anonymous IDs and identical starting conditions. Keep earlier scores out of view.
  - Before trials · Visitors · Open

- [ ] **W08.02 · Moderator** — Read the Gate 1 prompt without hints. Watch detour, conversation, recovery and arrival.
  - First result, exact intervention, point of confusion and any unrecoverable stop.
  - Five independent attempts · Visitors · Open

- [ ] **W08.03 · Moderator** — Ask where movement felt forced and what cue was missing.
  - Record an anonymous response and any successful recovery.
  - After each trial · Visitors · Open

- [ ] **W08.04 · QA** — Score when five valid outcomes and stop flags are present.
  - At least four unaided and zero unrecoverable stops. Retain unsuccessful attempts.
  - After all trials · Visitors · Open

- [ ] **W08.05 · Engineering** — Reproduce freezes, missed cues or blocked controls.
  - Record steps, build, scene and evidence. Test the fix separately without overwriting the first trial.
  - When needed · Issues · Conditional

## [Release follow-up](release.md)

Live decision, regression checks and conditional recovery.

- [ ] **REL.01 · Release** — Compare the production evidence with the intended release revision.
  - State unresolved risks, decision, reviewer role, reason and date. Account for any explicit deferral.
  - After evidence · Sign-off · Open

- [ ] **REL.02 · Release** — Rerun affected regression checks after a fix or deployment change.
  - Attach fresh results. Repeat affected field checks against the new candidate.
  - When the build changes · Release · Conditional

- [ ] **REL.03 · Release** — Record a keep, fix or rollback decision based on the observed release.
  - Document the decision and follow-up owner. `main` serves the field candidate (`field-candidate-2026-12-18b`). See the [draft](release-review-draft.md).
  - After review · Sign-off · Open

- [ ] **REL.04 · Release** — Verify the production domain, including cold and returning visits and the essential flows on phones.
  - Record live URL, deployment ID, served SHA, device and outcome. Retest after any promotion.
  - Current production and after a change · Hosted checks · Open

- [ ] **REL.05 · Release** — If a regression warrants rollback, restore the approved prior deployment and validate it.
  - Keep failure evidence, restoration result, owner and corrective follow-up. Preserve the code history.
  - Only if required · Release · Conditional
