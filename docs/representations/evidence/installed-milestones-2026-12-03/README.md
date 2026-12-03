# Installed Tauri milestone replay

| Preflight | Scope |
| --- | --- |
| Reading and authority | [M4](../../../END_GOAL.md#milestones) calls for running the milestone routes in the installed Tauri app. Use the installed macOS executable with a hidden window and a frozen candidate in disposable profiles. |
| Ordinary route | Open the existing game at its local Tauri origin. Use the visible start, Reports, work, Save, Export and Import controls as applicable. The earned and composed setup saves are named below. |
| Mechanism and fit | Reuse the native host's harness injection and snapshot helper. The injected script pauses the game timer for repeatable checks. It advances ordinary game ticks for work. The return replays move the wall clock between native launches. |
| Ring and rules | Installed host execution, selected visible terms, consequences and persistence. AD36, AD39, AD43 and FLR1–FLR6. |
| Files and failure | Replay driver, page script and evidence. Wrong app identity, served candidate, failed import, missing payment, or lost saved consequence fails the replay. |

The package is `~/Applications/Yet Another Idle RPG.app`, bundle identifier
`local.yairpg.tauri`, version `0.1.0`. Its executable SHA-256 is
`e71e324f3941d22c5259e9ab9e34d56b885a7c0a40566d83c86b93bb2cf2436e`.
The Mac reported macOS 27.2 and 64 GiB RAM. The hidden WebKit client area was
1920×1048. The driver verifies the install signature, writes a frozen candidate in
its own scratch directory and opens that exact copy from the game's custom URL.
The installed package and the profile used for personal play were left in place.

The candidate source is `7194e8f7e4da39782292ec136e59fe40858f3e27`. The
recorded launches served frozen snapshot `dev-11f127deb122` with bundle SHA-256
`10b5d2225d0d0cf30bf420f41f54886aeddab9e7203eed28d47e315a3c8bd69d`.
[Installed launch records](proof.json).

## Results

| Milestone route | Installed play | Setup |
| --- | --- | --- |
| M1 Gu wall | The normal continuation led to the four quoted charges of 9, 5, 5 and 5 essence. The exchange settled after 15 minutes with 12 of 36 parts left and opened the recovery choice. | Earned Wood Charm checkpoint. [Prior browser and save migration replay](../gu-wall-outcome-2026-11-26/README.md). |
| M1 Fang kitchen | Village kitchens showed the 15-minute hand-cutting quote and the running Stop control. The sale used six jin, paid one stone and left essence intact. | Earned Wood Charm checkpoint with 12 jin supplied. Admitted Fang’s ordinary day and relaunched before testing the card. [Prior hand and Moonglow comparison](../fang-kitchen-standard-2026-11-26/README.md). |
| M1 Klein office | Work & merit offered Old Neil’s chart lesson with pay and rent alongside. The lesson settled in 45 minutes. | Composed Blackthorn start, built from the earned Klein checkpoint. [Prior ordinary-day standards replay](../klein-office-day-standard-2026-11-26/README.md). |
| M1 Harry school | The school timetable opened the first Charms lesson. Completing it unlocked the feather practice with its stamina quote. | Composed `hp-term-jinx`. [Prior ordinary-day standards replay](../harry-school-day-standard-2026-11-26/README.md). |
| M2 Fang | The bed restored 14/44 to 44/44 while Reports spent eight hours. The room and wine cost two stones each, leaving two stones and one jar at the grove. Native relaunch and file transfer kept both one-time payments and the 23:04 local clock. | Tracked earned house save. [Prior branch comparison](../fang-away-return-2026-12-02/README.md). |
| M2 Klein | In eight hours, the lesson completed, rent took 147 pence and Reports showed 360 pence due. The Ready now wage row paid that amount once. Native relaunch and file transfer kept the chart, rent and wage receipts. | Composed Blackthorn start, built from the earned Klein checkpoint. [Browser replay](../klein-away-return-2026-12-03/README.md). |
| M2 Harry | At seven hours the train still had a one-hour term lock. The eight-hour household routine earned 48 Patience XP. The player took the train and reached Gryffindor through Sorting. Native relaunch and file transfer kept the routine, train and Sorting settled. | Earned through 56 actions from an empty profile on the installed host. [Browser replay](../harry-away-return-2026-12-03/README.md). |
| M3 inherited Tingen clerk | Started as Alfred Miller with 480 pence and completed the first case file in 30 minutes for one merit. Native relaunch kept the result. | Empty profile, chose the clerk through PLAY. [Browser replay](../new-game-lives-2026-12-03/README.md). |
| M3 local Gu keeper | Started with three stones and completed 120 minutes of Gu house chores for a fourth stone. Native relaunch kept the result. | Empty profile, chose the keeper through PLAY. [Browser replay](../new-game-lives-2026-12-03/README.md). |

## Replay

Build the chosen source commit in an isolated checkout. Give the candidate its
matching private content packs and any local runtime assets used on the route
before freezing it. The first Import attempt without the packs failed the game's
compatibility check. With the packs present, the same earned Fang file imported.

```sh
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json>
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json> --route gu-wall --fixture <earned-Wood-Charm-save>
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json> --route klein-return --fixture <composed-Blackthorn-save>
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json> --route harry-return
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json> --route tingen-clerk
node scripts/tauri/milestone-acceptance.mjs <candidate> <new-proof.json> --route gu-keeper
```

The lead return replays capture the file produced by the Export button before it opens
the operating system's download interface. A separate profile feeds those bytes
to the game's normal Import input. The game runs its own compatibility check
and reload. The script uses programmatic DOM clicks in the hidden WebView.

An earlier Harry checkpoint transfer hit the host watchdog after the game’s
compatibility check passed. The fresh traversal and a second traversal from that
checkpoint both finished their final transfers on the recorded snapshot.

Review state under AD42 is agent-verified on the hidden installed route for the
rows above. Human review and the 8 GiB hardware check remain open. The M4 suite,
Atlas and public source checks have their own milestone receipts.

## Combined build recheck

At source `089f15c65`, the installed host passed Gu Keeper, Tingen clerk, Fang’s eight-hour return and Harry’s eight-hour return in 12 fresh-profile launches. All 12 exited cleanly with no asset misses or reported errors. [Per-launch record](combined-recheck.json).
