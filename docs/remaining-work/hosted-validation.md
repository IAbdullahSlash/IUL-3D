# W27 · Verify what visitors actually receive

[Overview](README.md) · [Manual checks](templates/manual-checks.csv) · [Release decisions](release.md)

On 17 December 2026 GitHub returned the same full SHA for `main` and `characters`. Vercel reported successful builds at 17:14:08 and 18:26:34 UTC on 16 December for that SHA. The [commit status](https://github.com/IAbdullahSlash/IUL-3D/commit/4789567213f10e50bff5d90cd20b56a737be8315) and [production address](https://iul-3d.vercel.app/) answer different questions. A branch alias can move, the domain can point elsewhere, and old assets can survive in a browser cache.

## Establish the version

1. In Vercel, open the IUL-3D project and record the current production deployment, the **characters** preview and the last working production deployment. Keep full deployment IDs and private dashboard details in the release record. Use the preview for **characters**, not the preview for this documentation branch. A Git branch does not prove a preview exists: on 17 December the `characters` branch alias redirected to Vercel sign-in, so confirm the preview and its commit in the dashboard before testing it.
2. In a local clone with Node.js 22.12 or newer, check the live refs. The production revision to expect is the commit the field candidate tag points to: `git rev-parse 'field-candidate-2026-12-18b^{}'` (with the quotes in PowerShell too). The 17 December checks below used `4789567`. If a branch moves, compare the changes and record the expected SHA for each target independently.
3. Try each URL in a fresh browser. Record redirects, authentication, failed assets, console errors, whether WebGL loads and any visible fallback. Keep production and preview evidence in separate directories.

```sh
git ls-remote --heads origin main characters
npm ci
export VITE_CAMPUS_REVISION="$(git rev-parse HEAD)"
npm run build
npm run check:deployment
```

Stamp the build with `VITE_CAMPUS_REVISION` as above, or the local check cannot compare the revision. The last command with no URL uses the local `dist/` directory. It cannot validate the hosted release. The script launches a Chromium browser. Set `CAMPUS_EXPORT_BROWSER` to the installed Chromium executable if required.

## Run the hosted check

The commands below use Bash. Run the production command from the repository root. Use the expected hash that Vercel assigns to the target, never a hash guessed from the served file.

```sh
expected="$(git rev-parse 'field-candidate-2026-12-18b^{}')"
captures="$(mktemp -d)"
mkdir -p "$captures/production" "$captures/characters"
CAMPUS_CAPTURE_DIR="$captures/production" npm run check:deployment -- https://iul-3d.vercel.app/ "$expected"
```

Copy the verified HTTPS preview URL into the prompt. Keep this in the same shell. If its build is different, set the expected hash for that build and retain a separate comparison.

```sh
read -r -p 'Characters preview URL  ' preview
CAMPUS_CAPTURE_DIR="$captures/characters" npm run check:deployment -- "$preview" "$expected"
printf 'Evidence saved in %s\n' "$captures"
```

The [script](../../scripts/check-deployment.mjs) uses public controls at 390 × 844 and 844 × 390. It checks the destination origin, production debug flag, Auto, movement beyond three metres, timing export and revision, the two entrance warnings and the OPD atrium. Expect `field-start.png`, `field-landscape.png`, `field-measured.png`, `field-stairs.png` and `field-browser.json` for each successful run. Preserve the terminal outcome with them. The optional `CAMPUS_SAMPLE_SECONDS` adds a wait in real seconds. It cannot replace physical phone testing or advance the entire tour automatically.

## Finish the manual checks

- Use the hosted version to go from Gate 1 to Block D. Decline Aisha’s offer once, request guidance, detour toward the canteen and return. Confirm one arrival and a working place card.
- Open Find for B139. Enter a front portal, take control, resume and share a Level 1 view. Reopen it. Exit by the opposite door toward the OPD. Check both cameras, the avatar and floor labels. Also check an older outdoor link.
- Enable stairs-free routing to OPD. In Find, try **exam lobby**, **hospital entrance** and **OPD atrium**. The first two should report steps. The atrium should route. Confirm the destination, then test the return.
- Try a bench, conversation, journal with persistence disabled, recording, replay, model export and browser refresh. Complete [the checklist](templates/manual-checks.csv) on desktop and phones. Repeat in a returning tab to find stale state.

## Interpret failures

| Observation | Record and next step |
| --- | --- |
| Proxy denies the connection | Mark blocked. Record the target host and time. Use an authorized connection. The local cloud request failed at this stage. |
| Vercel sign-in or access redirect | Verify with an authorized account. Record the result as manual. Keep preview protection intact. |
| Unexpected or missing revision | Check the deployment, cache, environment and build logs. The app takes a validated public hash from `VERCEL_GIT_COMMIT_SHA` or `VITE_CAMPUS_REVISION`. |
| Valid deployment but missing model, interface or interaction | Capture the exact public path and error. Reproduce on the same build and follow the [issue workflow](release.md). |

The check is complete when both targets have a recorded result, build identity and evidence. An unavailable preview remains explicitly blocked until a real check can be made.
