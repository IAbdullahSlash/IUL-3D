# Release review · draft for sign-off

[Overview](README.md) · [Release checks](release.md) · [Decision log](templates/sign-off.csv) · [Candidate](candidate.md)

**Draft, 18 December 2026. Not a decision.** REL.01 and REL.03 stay **Open** until the release owner reviews the evidence, completes the fields marked *pending*, and records the outcome in the [decision log](templates/sign-off.csv). An agent prepared this draft from the [evidence summary](evidence/README.md) and the [action tracker](registers/actions.csv).

## REL.01 · Evidence against the intended release

| Release | Production build of `main`, tagged `field-candidate-2026-12-18b`. Application code as `d7ed906`, which includes the 18 December character fixes. |
| --- | --- |
| Passed | `check:deployment` and `check:hosted` against production with `d7ed906` live (and earlier with `4ac59c9`). 347 unit tests, 680 guided trips and the route check on `d7ed906`. Desktop W27V.04 to W27V.06 and REL.04. Keyboard-only navigation. The 12-step release check list on `47d09e4`. |
| Outstanding | Physical Android and iPhone runs (W25). Visitor trials (W08). Campus access confirmation (W27A). The protected `characters` preview and deployment identifiers (W27V.01 to W27V.03, W27V.07). |
| Known limitations | A hostel fork can briefly show "off route" when a walker drifts (the fix is on branch `hairpin-matching`, not merged). Modeled steps only: accessible entrances still need confirming with the university. |
| Recovery | The preceding candidate `field-candidate-2026-12-18` (`4ac59c9` code) can be restored with Vercel's rollback. The older build `6ba0fbf` is archived with its checksum and loads. |
| Risk assessment | *pending: release owner* |

## REL.03 · Recommended disposition

> Keep the current production candidate available for controlled field evaluation. Defer final field acceptance until the outstanding evidence is reviewed or explicitly deferred by the release owner. Keep the fallback, and reassess after any reproducible serious regression.

| Field | Value |
| --- | --- |
| Decision | *pending* (keep / fix / roll back) |
| Reviewer role | *pending* |
| Date | *pending* |
| Follow-up owner | *pending* |
| Deferred items, with reasons | *pending* |
