# Claude work follow-up, November 23, 2026

| Preflight | Scope |
| --- | --- |
| Reading | Reconcile the recent OOPS Claude handoffs against the shared checkout and resume approved work that had stopped. |
| Authority | Weibao asked to “follow up on all of work from claude”. Prior directions included “go ahead” on dark Graphite and “Start with $40” on the reading campaign. |
| Ordinary route and player result | A returning player sees Graphite and can still select their earlier looks under Display › Look. A full profile list keeps its current look if it has no stock Graphite profile. Reports should show combat loot with item colour and no new text. |
| Mechanism and fit | The existing customization-profile migration and save entry points own Graphite. The fight-card worktree's Reports decorator owns colour and reads the item named by combat. |
| Ring and rules | Profile migration, save/reload/import, Reports rendering and existing reading budget and quality gates. AD36, AD43, AR6, UR178. |
| Files | Main checkout's customization profile owner and tests, this report, and a bounded Reports fix in the fight-card checkout. The reading resume uses its original approved plans. |
| Failure scenarios | An edited inactive Default disappears, the capped profile list loses a look, or loot decoration throws during rendering. Exercise those cases before reporting results. |

## Intake scope

Current Git base `1cd57c79a`, with `origin/master` at `bbdf44102` when inspected.
The primary checkout and several alternate worktrees contain outstanding edits.
Reviewed recent OOPS Claude project transcript tails from November 18–22, the
November 11 resume record, current play-surface and foundation handoff sections,
the reading launch record and logs, and live refs and worktree status. Transcript
claims were compared against source, branch history or receipts where they
affected a follow-up. Older chats outside the active handoffs, private saves,
source book contents and generated images were outside this pass.

## Branches and owner queues

| ID | Work | Current disposition |
| --- | --- | --- |
| F1 | Effect wave and tooling | `cd31c726d` (director cards), `261f1180a` (ordinary entry points), `e841598a8` (merge friction) and `c5954389b` (interaction oracle) are all ancestors of `master`. The November 22 Claude reply listing four waiting branches is stale. JoJo readers and the timeline documentation tip are also ancestors. The oracle's model answers are research evidence. The director-card receipt still records FLR4 open. |
| F2 | Play-surface coordinator and Klein | `0519d56b4` and its browser bundle `ad35e8ba5` are ancestors of `master`. The stranded-at-the-club item from the earlier stop message was resolved by Wave 22. The old Skills first pass, the enchanting-bench handoff and the surface mapping commits are also present. The [coordinator handoff](../gm/dispatch/play-surface-2026-11-14/COORDINATOR_HANDOFF.md) and [play-surface queue](../gm/dispatch/play-surface-2026-11-14/HANDOFF.md) own the remaining journeys, trade, feature coverage and presentation work. The native F34 multi-target loot notification remains in the queue. |
| F3 | Here panel HR1–HR6 | `claude/here-panel-041ae8` at `8ac33b48a` is two commits outside `master`. Its focused tests pass 13/13 in that worktree. The source patch conflicts with current edits in `src/nearby_context_view.js` and `styles/nearby_context_view.css`. The next integration needs to preserve the current place context and the new rows, actions and Back focus in a combined browser walk. |
| F4 | Crowd UI, fight endings, consumables and away time | The earlier playable crowd-front slice is on `master` through `c44eab8dd`. The later no-split pack and away-time commits `c5a5c54f5` and `8d0ab4a1a`, FCD display `bf0d53811`, FCD consumables `b2631d72b`, and the combined fight-card line through `12c189066` remain outside it. The latter branches carry the shared checkout snapshot `3dcdc6d3b`; integrate owned changes individually. The fight scene, alternate pack bars and forge method worktrees are comparison mocks. Q4's defeat wake-up destination remains with the RI pack owner. New integrations still require AD43 on the combined candidate. |
| F5 | World atlas and generated identities | The world-first atlas and making/reading views are on `master` and are covered by 24 focused atlas tests in this pass. Candidate recompilation stays opt-in and live journey and household rows are retained per `708d0df0b`. The [atlas ideaboard](../research/WORLD_ATLAS_IDEABOARD_2026-11-22.md) owns further WA proposals. [Generated identities and external pressure](../research/GAMEPLAY_LOOPS_AND_WORLD_IDEAS_2026-10-26.md#new-identities-in-the-same-world-and-timeline-without-endless-authoring-2026-11-22) remain design work. The carrier rules answer death/loop Q1 and Q2, and the default world-pressure choice is still open. |

## Interrupted work resumed

| ID | Work | Result and remaining gate |
| --- | --- | --- |
| F6 | Dark Graphite, DK1/DK2 | Fixed a migration that could overwrite an edited inactive Default or evict a profile at the 20-profile cap. The current behavior reuses an existing stock Graphite profile, creates one if a slot is free, and keeps the current look if every slot is occupied by a customized profile. Both legacy looks survived the fresh-browser migration, save, reload, Export and Import on a second origin. Fresh Graphite was checked at 1920 and 1280. Kept as uncommitted work with the original Graphite lane in the primary checkout. |
| F7 | Reports colors, RC1–RC10 | Fixed the fight-card worktree's loot decorator. It passed a non-global regex to `String.matchAll`, which throws when an item matches. In the Fang Yuan tide-wolf fixture, loot and the Moonblade highlight rendered at 1920 and 1280. A highlight set in Settings at 1920 survived save, reload and file import. The 1280 run loaded the saved highlight to check rendering. The branch retains the approved fight-ending commits and its uncommitted Reports work. |
| F8 | Reading campaign | Reused the seven outstanding receipt IDs and relaunched the original seven drivers at 4:06 p.m. Eastern. Each collected its outstanding stage and advanced under its existing reservation. $33.77 remains the aggregate ceiling for the seven plans under Weibao's $40 authorization. The other 22 plans remain unlaunched. [Reading status](../gm/dispatch/protagonist-life-2026-10-27/READING_STATUS.md#launch-under-the-40-ceiling-november-22) owns final collection and quality disposition. |
| F9 | Phone library | Verified the Mac shelf receipt has 1,152 files and 0 missing entries, with 1,151 local EPUBs. The iPhone is paired, but usbmux reported no transport and CoreDevice could not list the KyBook folder. The additional books still need a reachable KyBook file-sharing route, followed by Readest import and grouping on the device. The earlier 248-file transfer remains the last phone-side receipt. [Phone library plan](../research/PHONE_LIBRARY_PLAN_2026-11-22.md) |
| F10 | One-line skill bars and redundant UI copy | Saved SKC1 and the UR178 rule and lint as `8fffda403` on `codex/claude-ui-followup` from clean base `1cd57c79a`. This fulfills the pending scoped commit request without folding competing changes to Display or the rules into it. PV4 remains in the draft workflow document. The later Graphite-specific spacing remains with Graphite. |

## Verification and integration gates

| Check | Evidence |
| --- | --- |
| Primary focused tests | 49 passed, including the Graphite migration regression, skills, rule lint, project shape, Klein acting and atlas. |
| Primary architecture | `npm run check:arch` exit 0. |
| Primary rules | `npm run check:rules` exit 1 on a pre-existing uncommitted household line containing “played minutes” in `src/absorb_p23/host_joins/tranche_one_ui.js:16`. Rule-index links, receipts and direction sync passed. |
| Graphite browser | Rebuilt bundle SHA-256 `96fd1426bfc3e4640885e975e3d0389cebab0783d49cb199d7ae6e8582428ac5`. Fresh start and legacy-save fixture, 1920×1080 and 1280×800, 0 page errors. The two-profile legacy save was exported and imported on a different origin. |
| Fight-card browser | Rebuilt bundle SHA-256 `2b099b30b45f1a9043127998c5230b60f437825c05afe8e9b320affce6a8e4fd`. Tide-wolf fixture, 1920×1080 and 1280×800, 0 page errors. Four focused tests passed. |
| SKC1 and UR178 candidate | Nine focused tests passed, plus `check:skill-rows`, `check:arch` and `check:rules` (exit 0 with existing warnings and private packs absent). Rebuilt bundle SHA-256 `3d1e0c618660eacc3cfc27ac6ecdc041f298103062a32620bb0a161930220929`. Public `tests/fixtures/perf/mid.json` with populated skill XP showed compact progress counts at 1920×1080 and 1280×800 with 0 page errors. |

Browser findings are agent-verified, with human visual review open.
Full wave and publication gates remain open. The two Phone Shelf commits
ahead of the recorded remote were already local before this follow-up.
Local logs and small Reports captures are in `work/claude-followup-2026-11-23/`.

## Publication follow-up

Weibao asked to commit and push the follow-up. GitHub `master` received the
Phone Shelf commits, the follow-up notes and expanded manifest in
`9f9e85ab1`, and the UR178 copy rule and lint in `2bfd5f171`. Both push
gates passed. The UR178 gate selected 19 tests and all passed.

| Candidate | Saved revision and remaining gate |
| --- | --- |
| Compact skills and Graphite | `codex/claude-ui-followup` at `ef9ea1bf9`. The candidate passed the legacy profile browser round trip. The first flow pass found an 8px Skills overflow. The final commit includes row padding in the width; the browser probe then reported zero findings at normal width and 14em. |
| Here | `codex/claude-here-followup` at `42102dad4`. The rebuilt candidate passed flow and the crowded idle ceiling. It added zero UI contract findings compared with the published base. |
| Fight, away time, and Reports | Reports is saved in its original worktree at `335eec50a`. `codex/claude-combat-followup` at `1b3ed1c2f` carries the selected source delta on public history, excluding the mixed checkout snapshot. It passed 86 focused tests, flow and the crowded idle ceiling. The rebuilt tide-wolf browser walk showed loot and highlights at 1920 and 1280, and the highlight survived save, reload and import at 1920. |

The runtime candidates stay local. Focused reproduction confirmed
`here_kinds`, `observer_view`, and `ui_contract` fail on the published base
and all three candidates. The UI contract check counted 18 findings on the
base, with 9 additional findings on the Skills and Graphite candidate and
40 on the combined combat candidate. After confirming those failures, the
queued full runs were stopped before executing. The complete runtime push
gates remain open. Logs are under `work/claude-publish-2026-11-23/`.

## Fang Yuan's patrol aftermath, December 7

Weibao selected the place handoff for Fang Yuan's patrol. After the live
wolf at the wall is settled, the fight returns to the academy with one
dismissible banner for the outcome, drops, net vitals lost, and essence
or petals spent. The banner links to the existing alliance board hand-in
and wound treatment. The board still awards merit only when a player
hands in the eye or tally. Other fights keep their current closing flow.

The next-watch line reads the patrol's saved injury flag. It stays active
across the calendar change, even if the native health meter refills.
The existing six-hour binding and rest action clears that flag and makes
the next patrol available if its other requirements are met. The saved
fight account retains the receipt. The immediate banner is a session view.

Bundle `f98ab5be590a4fd4cf9b87cddbcef48dd9ebe9f6a94c6dd918f620b5aea13576`.
On a disposable copy of the earned Fang Yuan checkpoint, the report and
combat seeds selected the live wolf and a wounded victory; player moves
and settlement used the game controls. The clip shows an eye, hide and
6 jin of meat gained, with 14.8 health, 3 stamina and 12 parts of essence
lost. The following day the wound blocked a patrol. Binding and resting
reopened it. Native file export/import preserved the receipt, loot count
and cleared wound. Clips and receipt are under
`.local/patrol-aftermath/clips/`. Visual review is open.

## Repeat wolf hunt in Reports and compact fight controls

O2 landed as `c2ce8a268`, including the shell damage and save support its
pause needs. The routine lightning-wolf hunt now returns directly to the
academy and records one outcome under Events. Combat can stay filtered
out. The saved account supplies the gains and costs. The patrol encounter
still uses its own aftermath banner and wound link.

The opponent's HP and timing sit ahead of a compact aim and pace row.
A single opponent uses one roster row. The roster reserve for larger
encounters remains. Changing aim keeps the other usable moves available.
During a pending fate decision, aiming stays visible and says which
decision needs attention first.

Bundle `603face1c0587d2d00c6e85fd24fbbf655dc2f38ce98e98a2d359d9f5aa2c161`.
The rebuilt browser showed one Events receipt with Combat off, returned
to the academy, and offered the hunt again. The patrol row gave its real
gate: one part of essence remained and the patrol requires fifteen.
A separate pass confirmed the wolf-at-the-wall patrol still displayed its
banner. Native file export/import retained the hunt receipt. The 62
focused tests passed. The clip and receipts are in
`.local/hunt-reports/clips/`. The prototype and layout changes are local.

## Heavy Swing recovery on poor footing

The Reports-only wolf hunt and compact aim layout landed in `d39a8335b`.
O3 opts the ordinary wolf hunt into two extra recovery beats for Heavy
Swing on poor footing. The timing quote comes from the same cost function
that advances the fighter's ready time. The player sees the total and the
footing adjustment on the move row before choosing. Quick Strike and
Brace retain their usual costs. Other encounters and older open-fight
saves omit the optional condition.

On rebuilt bundle
`ea974efba03c411d17402dc6319a19dad58326ef2b8f91828c704f3cf5c381c7`,
the firm stone-guardian route quoted 6 beats. The ordinary wolf hunt
quoted 8 beats with the +2 footing adjustment before the player pressed
S. The committed move advanced the player's ready time by 8. Native
reload and file export/import kept the adjustment and the ready time.
All 63 focused tests passed. Clip and evidence are under
`.local/footing-recovery/clips/`. Weibao accepted the clip on December 8.
