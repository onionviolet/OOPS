# Claude work follow-up, November 23, 2026

The [December 7 reconciliation](#december-7-combat-reconciliation) records the
current combat disposition. The November entries retain their original scope.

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

## December 7 combat reconciliation

Compared `master` at `299980438` and `origin/master` at `b6bf36aeb` with
both crowd-front branches, both pack mocks, the fight-scene and fight-card
mocks, the clean combat follow-up and the prior-art checkout. Compared
authored patches, snapshot ancestry and receipt files separately. Read the
current crowd, move, settlement and return-digest consumers.

| Work | Disposition |
| --- | --- |
| TF2–TF5, `9a0eb96a1` and `94b4ce6be` | Retired both branch names. Origin carries `6a40e0283`, `3f62a7cff` and `c44eab8dd`. The r2 engine and authored UI patches match the landed patches. Its receipt files match byte for byte. The original branch's `6e86c68dc` has a conditional visible harm-preview word. Current source omits printed health adjectives and puts predicted harm in the accessible label and tooltip. The older variant and both exact snapshots are recoverable. [Landed receipt](../representations/evidence/crowd-front-2026-11-21/README.md) |
| NS and FCD pack UI, `c5a5c54f5` through `bf0d53811`, then `2fc13842a` | Keep stable member letters and the fix for showing the front's health and stats twice. Prefer the later layered-bar version as the source for a future slice, following Weibao's request for one layered bar. Current source still fills the target slot for the front. The segmented version, including fallen members shown in place, remains comparison evidence. |
| FCD6–FCD7 and END3–END7 | Keep as separate candidates. `1f20e58bf` adds a timed consumable move and lets Fight on choose a permitted use. The existing fed-Gu journey can check that the move unlocks the blocked power. `595d88ad1` and `12c189066` return the centre to the place with one banner. Current code keeps a settled fight roster and a Reports result. The defeat destination still belongs to the relevant world. Prefer consumables first for a new gameplay decision, or the pack-row fix first for UI-only work. |
| RS1–RS4 and RC1–RC10 | Keep typed fight and loot colour and saved word highlights from `335eec50a` as inputs to the current Reports decision. `8d0ab4a1a` moves the digest into the stream and puts spend in a status chip. Keep that as an alternate layout because December's digest and bank controls have since changed. [Reports decision sheet](DECISION_SHEET_VISIBLE_ITEMS_2026-12-05.md) |
| Display comparisons | Keep `mock/combat-pack-stack-2026-11-21` for early segmented and layered bars, and `mock/fight-scene-2026-11-21` for FTL5's header/time chips and FTL7's simulated scene conditions. The split-on-change fold branch is archived. Its extra reserves roster height before a split. Paced auto and minimal controls (FRS10–FRS11) remain comparisons on the fight-card mock. |
| Branch roles | Keep `mock/fight-card-2026-11-21` as the original commit and screenshot history. Keep `codex/claude-combat-followup` at `1b3ed1c2f` as the source candidate on public history, free of the shared snapshot. Its November focused checks and browser proof still apply to that candidate. Its added UI contract findings remain unresolved. Any production slice starts from current master. |

The detached prior-art checkout was at `bf0d53811`, an ancestor of the
retained fight-card branch and already pinned under
`refs/archive/branch-trim/2026-12-07/claude/fcd-segmented-bar-585563`.
It had no tracked edits. Its capture log and symlink metadata were archived
under `.local/combat-reconcile-2026-12-07/prior-art-533460/` before removal.
Dependencies can be regenerated. The pack and font link targets were preserved.

Restore any of the three retired branch names with
`git branch <name> refs/archive/combat-reconcile/2026-12-07/<name>`.
Current source passed 59 focused tests covering crowd mechanics, combat
situation, Fight on, the three lead fights and the bank domain. This pass
changed no runtime code.

### December 7 combat implementation

Weibao selected F1 and F2. F1 ports the timed Moonglow meal to Fang Yuan's
wolf encounters when the Day extension owns the meal. Feeding spends two
petals and frees Moonblade, with inventory and the fed note settled together
at fight exit. The live fight carries the pending spend through saves.
F2 keeps the front wolf's health in the layered pack bar. A selected wolf
behind the front gets one labelled detail row. The row has a reserved height
so selecting a wolf leaves the Body move controls in place.

Current local candidate bundle:
`4cfa9d4b76f1b7c8cd23329aa7c4c2a1f7fabbcccd9d21447139be208adabcd7`.
The normal Notebook encounter was opened from the earned Moonglow checkpoint
after adopting Day in the UI. Captures and replay receipts are under
`.local/fight-f1-f2-2026-12-07/`. This is browser evidence for the local
build. Installed acceptance remains open.

### December 7 layered health follow-up

Weibao selected the [one-target wolf pack and a shell-over-core enemy](../USER_VISION.md#health-bars-that-reveal-the-fight-2026-12-07).
The existing Notebook wolf-pack encounter treats the rank order as one target,
including when a saved pack fight resumes. Sweep still reaches the first two
ranks. The pack loses one layer when its front falls. The new **Challenge the
stone guardian** opener uses the same Notebook route in Fang Yuan's life. The
shell absorbs the breaking hit, the core becomes damageable and the guardian
acts faster. The larger health-bar ideas in User Vision remain open.

The shell is optional fighter data. Existing fighters load as before. The
core's exposure derives from current HP, and its new speed is saved with the
fight. No save-schema bump. The browser replays and screenshots are under
`.local/combat-layers-2026-12-07/`. The pack capture uses the normal opener
and resumes a disposable copy with the front wolf already wounded so one blow
can demonstrate the peel.

Candidate `78bad500f247868911879aac9ab26ef72d996d84fdfca1ec51bf424acc51407a`
passed 54 focused tests. At 1920×1080, the rebuilt browser captured the pack
dropping from five to four layers and the guardian switching from stone shell
to exposed core. Save, reload and literal Export/Import preserved the exposed
core and its faster speed.

### Combat meter motion and ward overflow

The front layer now stays visible through its exit. A fallen wolf's layer
shrinks and drops away as the count goes down. A retreating wolf slides into
the stack with the count intact. The guardian's stone plates split and uncover
its prismatic core. These cues use the existing motion and effects preferences.

The wardbound sentinel is a separate Fang Yuan Notebook encounter. Its
striped ward extends past the end of the HP frame and absorbs blows while the
wardstone feeds it. The player can wear down the ward or target the wardstone.
Breaking the stone removes the overhang and leaves the sentinel's body HP.
The body bar keeps its width when the overhang disappears. The optional
save data stores the ward pool and its supplier.

The clips in `.local/combat-bar-motion-2026-12-07/clips/` are from rebuilt
bundle `f4d479345d89c7ee518ebe5488030e1e1848161765bba40e320d942900ed36d2`.
The browser fired separate animations for a fallen wolf, a retreat, and both
shell fragments. Both pack captures used disposable wounded-front fixtures.
The normal sentinel encounter preserved the broken wardstone and depleted
overflow through reload and file export/import. The focused combat suite
passed 55 tests.

Further visual ideas remain proposals. A segmented prism could identify
observed channels if they change what a move does. A torn or stitched edge
could make lasting wounds distinct from damage that heals. A fading ink
boundary could show how much of an opponent's condition the character has
actually read.

### Three playable bar trials and fight keys

Weibao picked all three. Fang Yuan's Notebook encounters now include the
prism sentry, thorn gully, and veiled duelist. The prism's Impact band yields
to a physical strike, and its Power band yields to a damaging power. The gully
tear caps healing until binding restores capacity. The ink outline withholds
the duelist's health assessment until Read stance, which also unlocks a strike
that bypasses a brace.

Tempo fight defaults now follow the horizontal QWERTY rows `ASDFGHJ`,
`QWERT`, and `ZXCVB`. The same assignments appear in the Keys sheet. The
[Controls editor and two cues](#controls-and-combat-cues) landed in the next
slice.

Rebuilt candidate
`e7ae87e9a44b675f8839916ceaef2256c51ba4b895616fb36a780dc8bade8dec`.
The browser reached all three decisions from the Notebook and exercised the
ink trial using its displayed keys. Save, reload and literal file export/import
preserved each altered meter. Clips and receipts are in
`.local/combat-bar-trials-2026-12-07/clips/`.


### Controls and combat cues

Weibao approved the Controls editor, the band preview and the readiness cue.
Open Controls in Settings, or use **Change keybinds** from the Keys sheet.
Fight bindings apply left to right within each move row. Navigation binds
Alt plus a letter in its own scope. The editor rejects collisions within
each scope and restores defaults by row or across all controls. It stores
overrides in this browser outside character data.

Fang Yuan can preview the prism sentry's current band by hovering or
focusing a move that can damage it. The preview commits no attack and spends
nothing. In the veiled-duelist fight, **Read stance** enables **Strike the
opening** and lights its key badge once. Reduced motion uses a brief outline.

Rebuilt bundle
`c215981b45446732e8cee8742a73114cc2ff48a8b3424fd911609353fd263e6c`.
Fresh-browser verification reached Settings and both fights on the normal
route. It exercised duplicate rejection, saved bindings after reload and
file export/import, the new fight and navigation keys, row and global reset,
both matching prism bands, and the readiness pulse. The 59 focused tests
passed. Clips and browser receipts are in `.local/combat-controls/clips/`.
The slice is ready for Weibao's visual review.

### After the controls and cues review

Commit `a4cfce1` contains Settings › Controls, live shortcut labels and
dispatch, the band-preview cue and the readiness cue. Its isolated staged
source built and passed 47 focused tests. The earlier pack, consumable,
guardian and bar-trial work still lives in the working tree. The prism and
ink demonstrations use those encounter edits. The combined generated bundle
and this running audit were outside the scoped commit.

The previous worktree disposition still holds. The prior-art checkout was
retired after archiving. Its `bf0d53811` commit survives on the original
fight-card branch and a named archive ref. The tar contains a capture log
and two symlink entries. Keep the surviving named references for selective
review.

| Remaining November material | Disposition |
| --- | --- |
| `595d88ad1`, `12c189066` | First candidate. Lift the place handoff and single aftermath banner. Review the last blow, gains, costs and next action against today's settlement and Reports owners. Exercise an ordinary victory, a defeat with a legal destination and a reload. The old automatic bed return needs a world-specific decision. |
| `335eec50a` | Keep semantic combat and loot styling and opt-in word highlights as inputs to the December Reports design. New typed lines are immediately tractable. Restored lines lack their kind under the current save contract. |
| `56cc1b6f0`, `90fff99ff`, `d177427a0` | Keep the paced auto and scene displays as comparisons. Current Fight on already owns the policy and several stops. The unique paced addition is an observable interruption window. The mock scene injects weather values. A production version needs real conditions that affect a choice. |
| `bf0d53811`, `2fc13842a`, pack-stack mocks, and `1f20e58bf` | Keep as reference and comparison evidence. The local December implementation already carries the single layered pack, reserved detail space and Moonglow feeding. The old stable member letters become relevant if a later encounter lets the player identify particular wolves by what they do. |
| `8d0ab4a1a` and the retired TF2–TF5 branches | Keep the archived alternatives and receipts. The in-stream bank digest predates the current bank surface. The duplicate crowd work already has landed successors. |

Three proposals follow from the source comparison. Start with an aftermath
that links the player back to what they can do next. Give repeat fights an
interruptible pace only if players can see and act on a changed threat before
the next move. Let a real world condition or obligation survive the fight,
such as a wound affecting tomorrow's patrol or withdrawing to keep supplies
for another obligation. Demonstrate each on the existing Fang Yuan route and
one contrasting book-world route before treating the convention as shared.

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

## Fight on pauses at the guardian's core, December 7

O1 landed as `4135685ed`. The O2 change watches the state before and after
each automatic player move. If a living enemy loses its shell, Fight on
returns before choosing another player move. The breaking turn resolves
normally, including any opponent response due on that turn. The status
names the transition and takes keyboard focus in the fight card. The player
can then press a move key or give Fight on another go-ahead. No new save
field or background runner is involved.

Bundle `35923630668cc0152a1711e973a30ac63fe0502ce69079f4136f57f7b2ff7136`.
The browser opened the guardian through the normal Notebook route from
Fang Yuan's earned checkpoint. Fight on took four turns and halted. The core
was at full health and faster. The state held until the player pressed D
for Brace. Reload and native export/import retained the exposed core, its
speed and the action count. The 61 focused tests passed. The local clip
and browser receipt are in `.local/guardian-pause/clips/`.

### Reports-only aftermath proposal

Try returning straight to the place after a routine repeat fight, with one
Combat summary in Reports. Start with outcome, drops and meaningful costs,
with the last blow available as detail. Keep an on-place cue when an outcome
changes the next real action, as the wound does in Fang Yuan's patrol. The
existing Reports follow, filters and combat recording controls can hide a
new line from view, so check a scrollback and a filtered state before
depending on Reports alone. Use the saved fight account as the receipt
source for both surfaces.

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

## Local combat landing plan, December 8

O3 landed as `4431a1f1c`. The isolated commit built and passed 51
focused tests. The combined checkout passed 63. Its bundle still matches
the O3 capture hash above. The following entries compare the working
tree with the new HEAD and with the November refs. This pass did not
land additional slices.

| Order | Local work | Disposition |
| --- | --- | --- |
| 1 | One-target wolf pack, guardian opener and layer motion | Commit the playable encounters and presentation. HEAD already has the guardian's shell damage, save validation, exposed-core projection and Fight on pause from O2. The guardian opener, shell split, pack fall/retreat motion and one-target rules are unique local work. Keep the exact User Vision quotes with this delivery. The wolf-pack impact clip started from a disposable save with the front wounded. |
| 2 | F1 timed Moonglow feeding | Commit the current Items action and tests as a separate slice. It spends two petals in the fight, frees Moonblade, and settles the inventory and fed note with the encounter. The November `1f20e58bf` patch covers that same idea. Treat it as comparison evidence because the local version checks the adopted Day extension and uses its food rule. |
| 3 | Wardbound sentinel | Commit as an opt-in encounter. Its ward can be depleted directly or cut off at the wardstone. The saved ward pool and its supplier are unique local behavior. |
| 4 | Prism, tear and ink trials | Keep as separate encounter experiments with their tests. They respectively test attack channel, recoverable HP capacity and reading an opening. The controls commit already has the preview and readiness cues. The trial producers and their UI are the remaining local pieces. Before using prism as a normal progression gate, replay a miss with four parts of essence, the price of one cast and verify an understandable recovery route. |

The published TF2–TF5 crowd commits `6a40e0283`, `3f62a7cff` and
`c44eab8dd` are ancestors of HEAD. Keep their archive refs for provenance.
Keep the old segmented pack and stable member letters as comparisons for a
future individual-target fight. The prior-art tar contains a capture log
and two symlink entries. Its original commit is recoverable. The November
aftermath code overlaps the scoped patrol banner and repeat-hunt result
already on HEAD. Its bed-return behavior, Reports styling, saved highlights
and away-time layout remain reference options. No branch or worktree changed
in this pass. Rebuild the generated browser files once the selected source
commits are together.

**Next playable slice proposal.** Quote the whole timing choice, starting
with Aim in the ordinary wolf hunt. The engine currently adds one beat for
an aimed strike while the move card quotes its base and footing recovery.
Show Heavy Swing at 8 with Anywhere and 9 with a specific aim, using the
same cost calculation as the committed move. If showing turn order, label
it as a forecast so it can account for an opponent's response or a stumble.
Use the current Wolf hunt and one firm-ground encounter to prove the quote
before considering a broader display.

### Landed combat slices

Weibao approved the scoped commits on December 8.

| Commit | Slice | Isolated tests |
| --- | --- | --- |
| `9facb40ef` | One-target pack, playable stone guardian, layer motion and User Vision quotes | 53 passed |
| `fd2d8899a` | Timed Moonglow feeding, including settlement and saved pending spend | 59 passed |
| `85206155c` | Wardbound sentinel and wardstone | 60 passed |
| `d2200b611` | Prism, tear and ink encounter trials | 63 passed |

Each staged slice built in isolation. The combined browser bundle has the
same SHA-256 as the reviewed O3 capture and the isolated source build.
A fresh browser replay exercised Moonglow feeding, the guardian pause,
the pack's single meter and Sweep, the ward overhang, and the ink trial's
Read Stance unlock. The low-essence prism recovery question remains open
for any future progression use. The aimed-strike quote remains a proposal.
