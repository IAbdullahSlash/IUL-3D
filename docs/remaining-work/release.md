# Release checks and recovery

[Overview](README.md) · [Decision log](templates/sign-off.csv) · [Issue template](templates/issues.csv) · [Evidence](evidence/README.md)

## Which release is being checked?

| Record | Verified scope |
| --- | --- |
| `field-candidate-2026-12-18b` | Production from 18 December: `main` after merging the character fixes. Application code as `d7ed906`, verified with `check:deployment` and `check:hosted`. See the [candidate](candidate.md). |
| `field-candidate-2026-12-18` | First candidate of 18 December, replaced the same day. Application code as `4ac59c9`. Restore it with Vercel's rollback if the character fixes regress. |
| `4789567213f10e50bff5d90cd20b56a737be8315` | GitHub returned this commit for both `main` and `characters` on 17 December 2026. No merge between those heads is outstanding. |
| `6ba0fbf210e91c015f627b9da277189ee8b6b3c8` | Earlier main revision and production until 16 December. A static build of it is archived with its checksum (see step 2 under [restoration](#if-restoration-is-required)). Confirm the true last working production deployment in Vercel before rollback. |
| `workstation` | Remaining-work documentation plus application fixes (companion catch-up, guide check-in, share-link address) and `check:hosted`. Merged into `main` on 18 December. Use the deployed application hash for the live checks. |

The earlier main revision is 36 commits behind the application snapshot. [Review that comparison](https://github.com/IAbdullahSlash/IUL-3D/compare/6ba0fbf...4789567). Both the campus-detailing and walk-mode remote tips were ancestors of the application snapshot at review time. Recheck the live branches whenever the app changes.

## Repeatable verification

Use Node.js 22.12 or newer, npm and local Chromium or Edge. Work in a clean checkout of the revision being tested. Set `CAMPUS_EXPORT_BROWSER` if necessary. For a labeled local build, use the following Bash commands from the repository root. Run browser checks one at a time on software rendering.

```sh
git status --short --branch
git rev-parse HEAD
git ls-remote --heads origin main characters
npm ci
export VITE_CAMPUS_REVISION="$(git rev-parse HEAD)"
results="$(mktemp -d)"
npm test
npm run check:routes
npm run check:access -- "$results/access.csv"
npm run check:guides
npm run check:characters
npm run check:walk
npm run build
npm run check:phone
npm run check:deployment
npm run check:field
npm run export:preview -- "$results/atlas.html"
npm run check:offline -- "$results/atlas.html"
```

When editing model geometry or actors, run `npm run export:model` before final tests. Inspect the changed GLB. If changing animation, check `npm run measure:stride`. For renderer work use `npm run measure:walk -- low --compare`. Neither renderer workload nor headless frame rates can substitute for [real phone trials](phone-performance.md).

Save command results, time, actual revision and browser version. Compare with [the previous evidence](evidence/README.md). Run the [hosted check](hosted-validation.md) separately. If initial HTML loads but a model or chunk is missing, retain the public resource path, HTTP status and reproduction. Redact private URLs and identifiers.

## Decision record

| Observed outcome | Action |
| --- | --- |
| Correct live revision, essential flows work | Keep evidence for the build. Track physical phones, visitor trials and campus confirmation independently until each is resolved. |
| Proxy or deployment protection blocks the check | Record a blocked validation. Retry through an authorized connection. No application failure has been established. |
| Specific defect, service still usable | Open a reproducible issue and assign the correction. Rerun the affected route, input or device and preserve the result from before the change. |
| Credible access problem | Limit the claim or route to the verified endpoint. Prioritize a corrective change and document the source. |
| Broad failure or serious regression | Escalate to the release owner with the affected SHA, last known good deployment and a minimal reproduction. Decide whether to restore the earlier deployment. |

## If restoration is required

1. Preserve the failing deployment, domain mapping, revision, evidence and timestamp. Identify the last working production deployment in the correct Vercel project. Verify its assets and supported controls in isolation.
2. Use Vercel’s rollback or promotion workflow under the release owner’s authority. A saved local ZIP is a recovery aid. Confirm its build provenance and compatibility before using it. The previous production build, `6ba0fbf`, is kept outside the repository as `iul-3d-6ba0fbf-dist.zip` with a provenance note giving its commit, toolchain, build time and SHA-256 (`d9b26c11…1f35`). It was built on 17 December from a clean worktree at that commit. Ask the release owner for its location, and check the checksum before you deploy it.
3. Confirm the production domain returns the intended restored application in a clean browser and a returning tab. Check map load, Walk entry, movement, pause, exit, a basic route and a compatible shared link. A previous version can lack the new guided test, so verify its deployment directly.
4. Record the time, impact, restored revision and remaining limitations. Correct the repository through reviewed changes, validate the replacement, then recheck production. Preserve the failure record for regression testing.

## What remains outside the three open checks

[Research gaps and previous review items](registers/follow-ups.csv) distinguish unverified map details, device coverage, historic concerns and deliberate scope boundaries. Reproduce an old issue against the current application before filing it as an active defect. An earlier branch or report may use 28 places, the superseded Block B side entrance or a different test count. Use the current route register and closed side-door rule for this release.
