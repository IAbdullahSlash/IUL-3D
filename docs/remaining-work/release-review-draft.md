# Release review · draft for sign-off

[Overview](README.md) · [Release checks](release.md) · [Decision log](templates/sign-off.csv) · [Candidate](candidate.md)

**Draft, 18 December 2026. Not a decision.** REL.01 and REL.03 stay **Open** until the release owner reviews the evidence, completes the fields marked *pending*, and records the outcome in the [decision log](templates/sign-off.csv). An agent prepared this draft from the [evidence summary](evidence/README.md) and the [action tracker](registers/actions.csv).

## REL.01 · Evidence against the intended release

| Release | Production build of `main`, tagged `field-candidate-2026-12-18`. Application code as `4ac59c9`. |
| --- | --- |
| Passed | `check:deployment` and `check:hosted` against production. Desktop W27V.04 to W27V.06 and REL.04. Keyboard-only navigation. The 12-step release check list on `47d09e4`. |
| Outstanding | Physical Android and iPhone runs (W25). Visitor trials (W08). Campus access confirmation (W27A). The protected `characters` preview and deployment identifiers (W27V.01 to W27V.03, W27V.07). |
| Known limitations | A hostel fork can briefly show "off route" when a walker drifts (the fix is on branch `hairpin-matching`, not merged). Modeled steps only: accessible entrances still need confirming with the university. |
| Recovery | The previous production build `6ba0fbf` is archived with its checksum and loads. Vercel's own rollback is preferred. |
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

## Not yet on production

`workstation` has character fixes from the 18 December review that are not live: walking to a person from another side, the Block D pair placement, traffic and walking characters avoiding each other, guides waiting during other conversations, guides joining by a short path, gapped journal restores, and all Block B departments in conversation. Merging them changes the production build, so freeze a new candidate if they ship before field testing.
