# Remaining work for Walk mode

**17 December 2026** · Integral University, Lucknow · Phase 1 · [source revision 4789567](https://github.com/IAbdullahSlash/IUL-3D/commit/4789567213f10e50bff5d90cd20b56a737be8315)

Walk has three open items in the [27-item plan](registers/plan.csv). This folder breaks them and the release follow-up into [36 actions](actions.md). The work spans digital navigation, device performance and permission to enter real buildings. Keep a separate record for each.

**Start with the live site.** On 18 December `workstation` was merged into `main` twice, the second time with the character fixes. [Production](https://iul-3d.vercel.app/) serves the [field test candidate](candidate.md), tagged `field-candidate-2026-12-18b`. The deployment status alone cannot establish which build a visitor receives. Compare the served revision with the tag (`git rev-parse 'field-candidate-2026-12-18b^{}'`) before comparing phones. Later work on `workstation` is not live until it is merged again.

| Work | Current evidence | What closes it |
| --- | --- | --- |
| **High · [W27 hosted checks](hosted-validation.md)** | Production serves 4789567 and passed the hosted check on 17 December ([evidence](evidence/README.md#hosted-checks--17-december-2026)). The `characters` preview is behind Vercel sign-in. | Record both hosted revisions, the test results for each and any access restrictions. |
| **High · [W25 phones](phone-performance.md)** | Desktop Chromium exercised touch and Auto. Physical phone results are missing. | Complete one 15-active-minute walk in Android Chrome and another in iPhone Safari. Retain exports, controls, memory and heat observations. |
| **High · [W27 campus access](campus-access.md)** | 159 modeled gate trips, 57 with stairs-free paths both ways. No current field sign-off. | Confirm visitor limits, thresholds and continuous paths with staff. Review six hostel detours by **1 March 2027 UTC**. |
| **Medium · [W08 first visits](visitor-trials.md)** | No visitor results collected. | Five independent first visits, four or more unaided completions and no unrecoverable stop. |
| **[Release follow-up](release.md)** | Both branches have the same application source. | Decide what to keep or correct, verify the active deployment and retain a working fallback. |

The workbook is a 17 December snapshot. The [action tracker](registers/actions.csv) holds the current status.

**[Download the 17-sheet Excel workbook](https://github.com/IAbdullahSlash/IUL-3D/raw/refs/heads/workstation/docs/remaining-work/Walk-remaining-work.xlsx)** · [Browse individual CSV files](registers)

**Field testers start with the [frozen test candidate](candidate.md).** It names the one build, address and revision to check before every session.

## How to use this folder

1. Open the [action list](actions.md), use the workbook or copy the [editable CSV](registers/actions.csv) into a spreadsheet. The workbook’s **Start** tab links to every sheet. It counts completed actions and scores the five visitor trials. Blue columns hold your observations. Choose an owner for each active item. Each row gives the evidence needed. Conditional actions apply only when triggered.
2. Download the [offline field sheet](../walk-field-checks.html) and open it locally. Use **Save notes** before closing it. Store raw phone records and participant notes in a private project folder. The [blank templates](templates) give more space for detail.
3. Use the [evidence summary](evidence/README.md) to avoid rerunning completed work without a reason. If a check fails, record the exact build and an anonymous reproduction in the [issue template](templates/issues.csv).
4. Update the [decision log](templates/sign-off.csv) with dated evidence and a reviewer role. Share only a sanitized summary on GitHub. A blank cell means no observation has been recorded.

## Reference material

- [Gate and destination audit](registers/gate-routes.csv) · [Six detours](registers/detours.csv) · [Site questions](templates/site-notes.csv)
- [Directory evidence](registers/directory.csv) · [Block B rooms](registers/block-b.csv) · [Fictional characters and guide offers](registers/cast.csv)
- [Research gaps and older review items](registers/follow-ups.csv) · [Character test methods](../character-checks.md) · [Map evidence and rights](../../SOURCES.md)
- [Full project instructions](../../README.md) · [Changes since the earlier main build](https://github.com/IAbdullahSlash/IUL-3D/compare/6ba0fbf...4789567)

This is a public repository. Keep personal identifiers, signed URLs, visitor photos, security-sensitive access notes and login information out of commits.
