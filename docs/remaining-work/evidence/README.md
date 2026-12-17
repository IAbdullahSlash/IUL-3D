# Evidence behind the remaining work

[Overview](../README.md) · [What to rerun](../release.md) · [Detailed methods](../../character-checks.md)

**Application snapshot** [4789567](https://github.com/IAbdullahSlash/IUL-3D/tree/4789567213f10e50bff5d90cd20b56a737be8315). The records below describe the Linux test environment on 16 December 2026. The remote branch check on 17 December found that same application on main and characters. No real visitor or device results are included.

## Verified locally

| Check | Result | Interpretation |
| --- | --- | --- |
| Node suite | 325 passed, zero skipped or failed | Covers movement, doors, room links, dialogue, journal, traffic, route constraints and model freshness. |
| Named trips | 870 of 870 standard routes | 30 named places × 29 other places. Each directed trip is a separate check. |
| Stairs-free trips | 182 arrivals, 688 unavailable | The 182 are the available directed pairs. The 688 include known stairs and missing modeled paths. |
| Gate register | 159 cases, 57 possible in both directions without modeled steps | Regenerated CSV matched the earlier audit. Real permissions and physical measurements remain open. |
| Guide journeys | 680 completed | 17 offers × ten seeds × four scenarios. Queues of one, three and five plus moving traffic. |
| Character pilot | Passed | Gate 1 dialogue, guide waiting, detour, solo resume, place card, both avatar rigs, journal opt-in, pause and reset. |
| Walk browser check | Passed | Both front exits, all eleven named people, B009, OPD and library, manual takeover and nine viewport sizes with both mini-map sizes. |
| Phone-shaped viewport | Passed locally | Two simultaneous touch contacts and release, 7.9 m traveled, B139 and outdoor links restored, 11 people and 24 indoor stops in both orientations. |
| Offline field sheet | Passed | Layout, scoring, invalid reports, saved data and reopen behavior. |
| Local deployment check | Passed | Auto began at Gate 1, timing export matched the expected revision, both lobby warnings appeared and the OPD atrium route worked. |
| Offline application | Passed | Loaded a dialogue portrait, recorded and replayed a walk, returned to the player, downloaded a valid 11,596,020-byte GLB. 23 character assets were embedded. |

The complete source-model export was 11,597,436 bytes. The model downloaded after a walk can reflect a different pose. The checker validates the structure of the download. The production build emitted a large JavaScript chunk warning. Check actual device load time before choosing an optimization.

## Hosted checks · 17 December 2026

| Check | Result | Interpretation |
| --- | --- | --- |
| Served revision, production | `https://iul-3d.vercel.app/` serves build `4789567213f10e50bff5d90cd20b56a737be8315` | The revision is embedded in the served JavaScript bundle and matches `main`. GitHub shows two successful Vercel builds for that commit, at 17:14 and 18:26 UTC on 16 December. |
| `check:deployment`, production | Passed at 16:43 UTC from a Windows desktop with Chromium | Gate 1 guided test in Auto, timing export with the expected revision, both stair warnings and the OPD atrium route. [Transcript and captures](hosted-production). |
| `characters` preview | Blocked | The branch alias redirects to Vercel sign-in. Protection was left in place. The branch points to the same commit as production. A signed-in manual check is still needed. |
| Deployment IDs and fallback | Not recorded here | Vercel API access for the project needs a team authorization. Keep deployment IDs in the private release log. |

The captures come from software WebGL, so their frame times say nothing about phones.

## Engineering retests · 17 December 2026

| Follow-up | Result |
| --- | --- |
| Escort motion | **Fixed.** A companion walked through a wall after a short relocation. Companions now catch up after any counted relocation or unwalkable move. Three regression tests. |
| Captions and focus | **Passed** at three sizes with touch. The guide check-in now gives the distance left. |
| Route rendering | **Passed** for 870 trips, 330 doglegs and off-route replanning. **Open:** at a narrow hostel fork, a drifting walker can be matched to the wrong leg. A candidate fix is on branch `hairpin-matching`. |
| Ranking cost | **Measured.** Ranking is negligible. Traffic updates (up to 6.9 ms) and chase replans (up to 7.4 ms) are the candidates for phone profiling. |

Desktop timings in Node indicate relative cost only. Repeat them on the W25 phones.

## Timing evidence and its limits

| Export | Active seconds | Intervals | Median | p95 | JS heap MB, start / peak / end |
| --- | ---: | ---: | ---: | ---: | --- |
| [116079a baseline](linux-baseline-116079a.json) | 902 | 547 | 1,283 ms | 3,450 ms | 74 / 74 / 68 |
| [4789567 Auto](linux-auto-4789567.json) | 70 | 42 | 1,633 ms | 4,150 ms | 83 / 83 / 63 |
| [4789567 Battery saver](linux-touch-4789567.json) | 11 | 16 | 717 ms | 1,383 ms | 69 / 69 / 62 |

The shared Linux renderer used Chromium software WebGL. The baseline stayed on Standard. After changes, the shorter Auto check moved from Standard to Low, then reduced 3D scale to 85% and 72%. This confirms the fallback triggered. Both measurements missed the frame-time goals. The workloads and durations differ, so these measurements do not establish a speed improvement. The Battery saver check exercised controls. All three files belong to desktop Chromium.

**Still open** — physical Android and iPhone performance, five visitor trials, live hosted interactions and current entrance access. Keep actual phone data separate from this evidence. The previous reports in the repository describe older builds, including 320 and 296 tests.

## Visual reference from the local production check

| Guided test | Modeled stair warning |
| --- | --- |
| ![Gate 1 test in Auto](guided-start.png) | ![Hospital lobby warning](hospital-warning.png) |

[Landscape controls](landscape.png) · [Short-run readings](short-run.png) · [Run summary](runs.csv)
