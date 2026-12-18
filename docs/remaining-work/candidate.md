# Field test candidate

[Overview](README.md) · [Phone runs](phone-performance.md) · [Visitor trials](visitor-trials.md) · [Hosted checks](hosted-validation.md)

**Frozen 18 December 2026 (second freeze, with the character fixes).** Use this one build for every phone run (W25), visitor trial (W08) and hosted manual check (W27V) until a new candidate replaces it. Results from different builds cannot be compared.

| Field | Value |
| --- | --- |
| Address | <https://iul-3d.vercel.app/> (production, public, no sign-in) |
| Build | Git tag `field-candidate-2026-12-18b`, the production build of `main` from 18 December after merging the character fixes. Its application code is the same as `d7ed906`, where the hosted checks ran. Only this documentation changed after that. |
| Verified | `check:deployment` and `check:hosted` passed against the address on 18 December with `d7ed906` live ([transcripts and captures](evidence/hosted-d7ed906)). The tagged build was checked again after it went live. |
| Guided phone test | <https://iul-3d.vercel.app/?walkCheck=1> |
| Field sheet | [walk-field-checks.html](../walk-field-checks.html). Download it and open it offline |
| Blank records | [templates](templates) |
| Replaces | The first candidate, `field-candidate-2026-12-18` (application code `4ac59c9`). Results recorded against it stay labelled with that build and are not compared with this one. |
| Fallback | The older production build `6ba0fbf` is archived with its checksum. See [release](release.md#if-restoration-is-required) |

## Before each session

1. Open the address in a fresh tab. In **Pause → Settings → Check performance**, the downloaded JSON must report the revision the tag points to (`git rev-parse 'field-candidate-2026-12-18b^{}'`, or the commit on the tag's page on GitHub). Any other revision is a different build: stop and record it.
2. Note the device, OS, browser version, battery level, room temperature and graphics setting in the [phone runs](templates/phone-runs.csv) template.
3. Keep sound, reduced motion and comfort view as the protocol for that run specifies. Change nothing else between devices.

## Included and not included

This build includes the companion catch-up after a relocation, the guide check-in that gives the distance left, and share links that clear from the address once opened. It also includes the character fixes from the 18 December review: walking to a person from another side when one side is blocked, the Block D pair placement, traffic and walking characters avoiding each other, guides that wait during other conversations, step out of bike lanes, join a route by a short path and catch up when overtaken, gapped journal restores, and all Block B departments in conversation.

Watch for characters that stall on the way to a person (especially stairs-free and with reduced motion), traffic standoffs and guides losing the visitor. Simulations show these are possible but not how often they happen on a phone.

A hairpin route-matching fix for the hostel fork is on the separate `hairpin-matching` branch and is not in this build. Hostel trips can briefly show "off route" when a walker drifts at that fork. Record it, but it is already known.

## Replacing the candidate

Freeze a new candidate only after the new build is live at a public address and `check:deployment` and `check:hosted` pass against it. Update this page, the tag and the revision every tester checks, and keep the earlier results labelled with their build.
