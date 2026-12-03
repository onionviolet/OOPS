# A borrowed moment in the records room

| Preflight | Record |
| --- | --- |
| Reading and authority | The [NC1 ledger](../../../gm/DIFFICULT_BRIEF_COVERAGE_2026-12-03.md) asks for one witnessed state, a supplier who pays, expiry and a real item that survives. [HB1, HB3–HB6](../../../gm/dispatch/refinement-audits-2026-10-31/HISTORICAL_BORROWING_AND_PROJECTION_AUDIT.md#source-findings) define the source boundary. |
| Player words | “Call the earlier image · Fors spends 2 measures.” Before borrowing, the row asks you to fix the moment at the records table. The established Blackthorn work repeat uses the same action-and-terms phrasing, “Learn chart divination from Old Neil.” PRS4, PRS6–PRS7, UR70–UR75. |
| Ordinary route | From Village open **Beginning** and choose **Lord of the Mysteries · a borrowed moment**. Mark Klein’s position by the lamp and take Fors’s sealed bottle. Call the earlier image, read the batch mark before it fades, then give the returned bottle and mark to the clerk. |
| Mechanism and fit | The shared job clock, actor energy, temporary construct, supplier expiry, knowledge and inventory transfers own the procedure. The later-life scene registers through Beginning. The worktree branches from `cd7fa576e` and carries the new pack, its Beginning entry, the browser replay and this receipt. |
| Ring | The witness record gates the image. The image gates the reading. The saved reading and the returned bottle gate the filing. The expiry removes the view while preserving the learned mark and returning the bottle. AD36, AD38, AD43, AD49, AD51, AR2–AR7, SKR1, SKR3, SKR18, WKR6 and HB-N1–HB-N5. |
| Failure and compatibility | The old moment is unavailable before it is known. The clerk cannot take the bottle while the image holds it. Existing saves retain their starting pack. The optional life uses the existing construct, source and inventory fields. |

## Source and authored choices

The November audit qualifies historical access through knowledge and familiarity,
distinguishes an image from its original, and records that a real bottle can be
handed to a projected body. It also records that a supporter can pay for a
recorded summon. The optional scene combines those findings after Fors can
sustain a recorded summon. The records room, clerk, batch mark and fixed price
of two out of three measures for five minutes are authored. The witnessed
moment is one remembered view of Klein at the table, created during play. It
supports reading that same mark. Fors pays for the five-minute interval up front.

This case chose a separate payer over a personal reserve exercise because the
player can see who pays. It uses one earlier viewpoint through the existing
temporary construct, avoiding the cost of storing or simulating arbitrary
historical rooms. Exact nested allocation, special-object eligibility and the
agency of other images remain the next source questions when a consumer needs
them.

## Replay

```sh
BUILD_OUT="$PWD/.local/historical-borrowing/game" npm run build
node tests/lotm_historical_borrowing_browser.mjs
```

| Check | Result |
| --- | --- |
| FLR1 build | Rebuilt game bundle SHA-256 `5e71a5ca195ec407aa1f238f9ce681ce9c7e324a6fbc9cd0b1ba1a45a173d4d5`, matched to the bundle fetched from the test origin. |
| FLR2 route and FLR3 terms | Fresh Village entry through Beginning. The player could read Fors’s cost, the reason for the first lock and the bottle requirement. The desktop replay used 1920×1080. The laptop pass checked 1536×864 at 14 and 21 px with the Wait control in view and no page overflow. |
| FLR4 consumer | Fors’s reserve went 3 → 1. The original body ID stayed the same. At minute 7 the image and its borrowed view expired. The retained mark and returned bottle enabled the clerk’s filing. The same bottle went Fors → player → image → player → clerk. |
| FLR5 saves | Clicked Save, reloaded, exported and imported the displayed file from a separate local origin both while the image held the bottle and after the clerk had filed it. |
| FLR6 review and scope | Agent-verified in rebuilt desktop Chromium. Manual installed-app play remains open. Source changes add a pack and a registration in the existing Beginning owner. The shared clock, save schema and construct engine keep their established contracts. |
| Focused checks | `node --test tests/source_suppliers_constructs.test.js` passed 11 tests. `npm run check:arch`, `npm run check:rules`, `npm run check:docs` and `git diff --check` passed. Rule checks reported existing warnings in other files and the private-pack path glob. |

[Replay data](proof.json) · [Desktop borrowed state](borrowed-desktop.png) · [Laptop with 21 px text](borrowed-laptop-21px.png)
