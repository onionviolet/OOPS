# World Atlas · From a collection to a playable life

## Three December 14 trials

Codex, December 14, 2026. [Reading, exploration and creation, and playable lives](../gm/USER_VISION_LOG_2026-12.md#atlas-equal-goals) have equal priority. Run these comparisons together. The ATP order and register counts below are dated checkpoints. The [Atlas roadmap](WORLD_ATLAS_ROADMAP_2026-12-10.md#december-14-working-priorities) retains the earlier decisions.

| Trial | Evidence available at review | Proposed next check |
| --- | --- | --- |
| T1 · Explore a world visually · ATP6 | The earlier Desk and Canvas studies are comparisons. The LOTM data build in `.local/atlas-visual-1214/evidence/build-lotm.json` lists people, places and other subjects. Navigation remains unverified. The visual style is open. | Give a newcomer the same unfamiliar place in both views. Can they find a person, explain a connection, open its passage and return without losing their place? Compare first action, wrong turns and scrolling on laptop and desktop. |
| T2 · Setup and payoff · ATP1–5 | The local trial at `9bbeb7f5e` recorded a build and 37 passing tests, including dossier and timeline links. Riverward blocked the crossing without a pass and allowed it with one. Reload and export/import preserved the result. The first Atlas return timed out waiting for “1 match” after opening a passage link. Both source returns still need verification. | Keep an early clue and a later payoff with separate locators. Predict a consequence before seeing the later passage. In an original life, earn the clue, act on it, then replay without it. Reopen the result in Atlas and reach both source revisions. Keep observed costs, missed opportunities and differences from the book visible. |
| T3 · Review existing batches · ATP1, ATP8 | The reading reviewer recorded 204 preliminary rulings by 03:29 Chicago time. These include uncertain knowledge and unproved outcomes. Count supported rules and playable examples separately. | Recheck a proposed condition, actor, action, cost and outcome against passages across works. Keep evidence, inference and game tuning separate. Try a counterexample. Distinguish missing evidence from a search gap or a missing game action before proposing another read. |

**How they meet.** Take one supported rule from T3, find its evidence through T1 and vary one condition in T2. Report the first broken link and keep independent results for each trial. The [Village comparison](../MAIN_GAME_ROADMAP.md#village-arrival-and-return) checks discovery and recovery in ordinary play. Continue Klein and Harry as separate protagonist checks. Author access to a payoff must leave the player’s knowledge unchanged.

Local evidence for this checkpoint lives in `.local/atlas-lane-1214/` (`trial-main-revision.txt`, `trial-build.log`, `trial-unit.log`, `trial-evidence/riverward-current-proof.json`, `trial-evidence/browser-first.log`) and `.local/reading-review-1214/` (`inspect.mjs`, `rulings.txt`). The trial owners retain implementation and verification.

## December 12 plan and December 13 updates

Codex, December 12, 2026. [Request](../gm/USER_VISION_LOG_2026-12.md) to plan and begin work. Proposed sequence and examples. Keep [ATQ1–9 and ATR1–11](WORLD_ATLAS_ROADMAP_2026-12-10.md), [Klein first and Harry alongside](../../PROJECT.md) and the existing pack owners. This board tracks what each improvement lets someone do.

A reader should be able to find an interesting exception, keep it, and make something from it. A player should be able to follow a surprising result back to what their character learned and find another thing to try. An author should be able to find where that chain breaks.

```mermaid
flowchart LR
    A[Book observations] --> B[Compare choices]
    B --> C[Collect and adapt]
    C --> D[Try a candidate in isolation]
    D --> E[Review for game inclusion]
    E --> F[Play a life]
    F --> G[What this person learned]
    G --> F
    F --> H[Compare result with prediction]
    H --> B
```

December 12 plan, not a diagram of shipped features. A play result can challenge an interpretation. It cannot rewrite the book. A private author experiment cannot teach a live character.

## Now and next

**December 13 update · [Five-layer readings](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md).** The [direction](../gm/USER_VISION_LOG_2026-12.md#five-reading-layers) gives reading depth, creator tools and playable lives equal weight. ATP8 now runs alongside ATP1–5. Canvas can collect an interpretation, compare both cited paragraphs and keep a personal comparison with a recorded life. The [Tingen errand](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md#what-changed-in-play) now changes where Edwin goes based on a worker’s choice to share a firsthand warning. Canvas compares [what reached each listener](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md#what-reached-the-listener) across books, then lets the author compare short and detailed advice from the same square. It can send a question to the local reader inbox from either book at a chosen minute. The [Gu keeper](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md#the-stewards-desk) follows the same comparison into ordinary play. The author can compare a personal game export against three recorded outcomes and return to both readings. [What did they actually hear?](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md#what-did-they-actually-hear) adds two book comparisons and ten checked readings. A saved pair can hold a separate prediction and observation for each playable comparison. A Tingen export shows what the player had heard at the selected minute. Keep Klein and Harry's own routes as the playable priorities.

| Code | Idea | Status | What to watch |
|---|---|---|---|
| ATP1 | Find a choice the lead passed up | Built | Start in the first LOTM dossier. Reach historical scenes, search an action, compare what was taken and left open and inspect its locator. Distinguish an unknown choice from a rejected one. |
| ATP2 | Collect an alternative and make a variant | Local browser | Pin two examples from different books. Reopen each original by version and locator. Compare prices, conditions and conflicting amounts. Change one assumption on a copy and see the diff. Reuse Workbench and Flag. |
| ATP3 | Revisit the Maynard checkpoint | Local browser · earned fixture | Compare the existing narrated route with a playable choice. Account for what was spent, return to a reachable bed and resume after rest. Check the change after reload and export/import. Show what a local can do with the same travel or recovery action. |
| ATP4 | Show what changed in this life | Local browser · two observers | From an actual report open the earned discovery, return to a currently available action and see its cost. Compare a second observer with less knowledge. Keep private evidence out of every player search and preview. |
| ATP5 | Carry the same technique into another world | School day · composed start. Gu keeper · public start | Use Harry's school routine to test travel, time and a missed commitment. Keep magic and social rules local. If the same abstraction erases a meaningful difference, split it. |

ATP1 comes first because [the source walk](SOURCE_WALK_WORKFLOW_IDEABOARD_2026-12-09.md) found unused alternatives. The [KJ3BQ receipt](../representations/evidence/klein-p073-told-2026-12-08.md) reaches chapter 174 and reports sleep still blocked. Keep the contiguous journey and its checkpoints. Abbreviate routine events until a choice changes access, resources, knowledge, time or another person's plans. Compare the familiar chapter walk and an unusual replay from the affected local's seat. Record which actions survived both.

## Ongoing and later

| Code | Idea | Status | When it earns more work |
|---|---|---|---|
| ATP6 | Make every screen easy to read | Two local cases | On each touched route check laptop and desktop. Lead with the subject, useful action and consequence. Keep IDs and technical evidence inspectable. Check keyboard use, long names, empty results and return navigation. |
| ATP7 | Compare ways to see a character | Proposal | [ATQ6](WORLD_ATLAS_ROADMAP_2026-12-10.md#card-look-ideaboard-seed-his-open-questions) records radar, other stat views, standard and layered cards, ZZZ, Genshin, Marvel Snap effects and prose. Try a radar chart for comparable dimensions, bars for exact comparisons, a ladder for progression and prose for context. Use one character before and after advancement. Show missing values as unknown. Keep canvas links and slide tours as separate ways to explore. |
| ATP8 | Improve readers from missed decisions | Five layers returned · local Canvas | [Audrey's restraint and Harry's delayed disclosure](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md#what-worked-and-what-failed) reached Canvas. The Tingen comparison exposed two further reader questions about the timing of knowledge and the limits of a one-use trial. Check [alias, version and feedback gaps](ABILITY_REPRESENTATION_CHAT_2026-12-12.md) against retained evidence before ordering a targeted follow-up. |
| ATP9 | Discover what a power leaves behind | Proposal | [Material bending](../ideas/MATERIAL_BENDING_2026-12-12.md) and [procedural abilities](PROCEDURAL_ABILITIES_AND_LIVING_ATLAS_2026-12-12.md). Try damp and dry clay in text. Can a second worker use what remains? Add geometry or motion when position or timing changes a decision. |

## Keeping the idea banks in view

This groups the [idea index](../IDEA_INDEX.md) by use. It is a routing pass, not a vote on every entry. Keep original IDs, evidence and status in their owners.

| Family | Where to try it | What to preserve |
|---|---|---|
| [GIB1–3](../ideas/GAME_IDEA_BANK_2026-11-24.md), relationships, ordinary skills, home, jobs, romance | ATP3–5 | Start with a person's life. Test inherited traits or wider group control only where individual decisions still matter. Evolution and large-scale war remain independent concepts. |
| [Crafts](../MAKING_CRAFTS_IDEABOARD_2026-11-19.md), Gu, cheats, powers, materials, institutions | ATP2, ATP9 | Follow a particular object or concession through ownership, use and depletion. Try a borrowed ability or a promise as a counterexample to physical simulation. |
| [Community ideas](../research/YAIR_DISCORD_IDEAS_2026-12-05.md), [Proto23](../research/PROTO23_DISCORD_IDEAS_2026-11-24.md), idle and encounter ideas | ATP3–6 | Compare a second use for cooking, progress while away and visible bad luck against a real routine. Keep the reason for coming back clear. |
| Timelines, comics, new genres, minigames, GM tools, world kits and divergent histories | ATP1–2, ATP4, ATP7 | Preserve sequence, multiple viewpoints and alternate outcomes. Compare an investigation with a social bargain before generalizing. |
| [Atlas ideaboard](../research/WORLD_ATLAS_IDEABOARD_2026-11-22.md), Discord design references and source libraries | ATP1, ATP6–8 | Find a person, place, group or object, inspect dependencies, follow the source and see what is playable. Use the same evidence for human and agent views. |

For each iteration record the observable result, evidence, remaining gap and next linked item here. Keep narration, a possible action, a successful replay and installed delivery distinct.

## December 12 local result

ATP1 built and ATP2 started on the shared checkout based on 951df9a60. Open Worlds → Lord of Mysteries → Reader scenes → Volume 1 archive, or use Compare choices in another world with option rows. The local Library → Reader dossier → lotm1 shortcut depends on the separate uncommitted reader work. The manual dossier remains separate. This view uses the already filtered world digest. It cannot recover excluded readings or tell whether an inferred alternative was playable.

The isolated rebuild found 563 historical scenes. 346 had recorded options, including 267 scenes with 297 explicitly untaken rows. An observer can search, inspect stated versus inferred evidence and requirements, collect scenes across searches and reopen the set. Only scene IDs and a snapshot identity are saved per world in this browser. A new snapshot warns before a replacement collection starts. Cross-version recovery, cross-world creation, game replay and installed delivery remain open.

Local evidence in `.local/atlas-journey-1212/` (ignored). Atlas build with isolated output exited 0, 53 groups and zero failures. Browser proof script exited 0 at 1366×768 and 1920×1080, including collection, reload, removal, pagination, place and action searches, no matches, inline inspection and navigation to all-volume choice mode for LOTM. See browser.log and the two viewport PNGs. The rebuilt data predates the new roadmap registration. The separate Ideas search found ATP7. Scoped idea-bank review covered index families and selected owners, including GIB and MBND. The snapshot contained 484 reference boards. No claim of individual review across every board.

Focused node tests (atlas_scene_choices, atlas_reader_findings, atlas_ideas, reader_dossier) passed 50/50. npm run check:rules exited 0 with existing lint and glob warnings. See test.log and rules.log. The December 12 progress snapshot carries the November 14 assessments with their date and adds only the new choices row.

## ATP6 visual study

Codex proposal, December 12. [Request](../gm/USER_VISION_LOG_2026-12.md#2026-12-12--finding-a-way-into-the-atlas). Start the local Atlas server and open `/studio` for the preview. The normal root remains unchanged. Compare the same Volume 1 Choices route in both views.

The supplied 1366×768 capture has nine section buttons and thirteen world buttons before the first choice. They compete with the content. Prior authorship cannot be inferred from appearance. Keep the pixel wordmark. Try entering through a world, following a decision and collecting what catches your interest. The original pixel skyline and the job offer are a proposed LOTM example. The full archive remains reachable through Worlds and All tools. A search-first opening would suit a known lookup. A rotating random scene would be interesting but harder to revisit. Neither leads this trial.

Observed on a shared checkout based on b9819e58b with existing reader and Workbench edits. Browser comparison at 1366×768 and 1920×1080 using the same December 12 snapshot, plus search, collect, inspect, menu and return navigation. See ignored `.local/atlas-design-1212/` for captures, check.mjs, run.log and tests.log. The focused tests passed 41/41. A new visitor's comprehension is untested. Loading can still take tens of seconds. The new opening and choices have distinct layouts. Other destinations retain their existing content and local navigation. Before expanding, see whether someone can find another world, follow one source and reopen a collected choice unaided.

## ATP6 desk and Workbench · December 12, 2026

Codex local implementation following the relayed P3 priority. The Atlas should let someone manipulate the material as soon as they open it. This replaces the previous promotional opening at `/studio`. The default root is still available. The visual study and work on a player-facing return remain proposals. The functional owner landed collection, evidence and variant storage in 643b340cd.

**First visit.** Start with the actual Narcissus Street 2 decision and either collect it or search the index. Hotel Orella sits next to it. The initial two-book list promotes four named records if available. It does not fabricate missing records. A different world can be selected from the scene index. The compact illustration is a decoration for LOTM, not source evidence. The initial request uses published world keys and the reader generation. The full Atlas still loads for other destinations, including exact reader records.

**Comparison.** Two collected scenes open selected together. With more, use the checkboxes. Filter amounts by "week", inspect the separate currencies and source references, then switch to Passages. Each column orders paragraphs only within a shared locator prefix. The columns do not share story time. Click the deposit to preselect that precise assumption in the private editor. This uses parallel source columns because a draggable canvas adds positioning work to a two-source comparison. Revisit a canvas for branching relationships with more than two sources.

**Return.** Reopen a private variant by title on the desk. Use its saved evidence to reach the referenced record or see that the reader version is unavailable. Browser storage is local to the origin. The desk does not post content into the game. In a future player view, start with an earned event ID and let the game return only known facts and currently offered actions for that observer. Recheck eligibility in the game. Test a second observer with no discovery, including search, graph layout and link previews. Private alternatives and saved drafts never supply player actions.

**Proof.** Shared checkout based on 643b340cd, December 12 snapshot 653426d4, isolated Chrome context. Matched 1366×768 and 1920×1080 captures under `.local/atlas-desk-1212/`. See desk, unfiltered, classic, compare, passages, editor and return PNGs, check.mjs, check.log and tests.log. Captured search → two pins → weekly amounts → options → deposit → new variant → saved title on revisit → exact evidence → collection. Checked all nine section buttons, no page errors and no document overflow. Fresh desk readiness took 556 ms in one run. Full source access can still take tens of seconds. 44 focused tests passed. No installed or human usability claim.

## P3 integration roadmap · December 12, 2026

Weibao asked for continuous implementation across creation and play, including recovery, in the December 12 Atlas thread. This order and examples are Codex proposals. The [December 10 answers](WORLD_ATLAS_ROADMAP_2026-12-10.md) still govern scope. Preview at 1366×768 and 1920×1080 on local master. Keep Classic available. No installed release, new reading spend or live profiles.

| Horizon | A moment to verify | Why this comes here |
| --- | --- | --- |
| Now · ATP1/2/6 | From Classic open the desk, compare Narcissus Street with Hotel Orella, adapt the deposit and recover both edits when another tab saves. Compare a later reading without rewriting the original. | A name or shared resource cannot establish identity. The [ability audit](ABILITY_REPRESENTATION_CHAT_2026-12-12.md) found collapsed claims. Keep each amount, decision, evidence level and missing citation visible at selection and on return. |
| Now · ATP3/4 | Earn a place through play, see a known route and its cost in the player's Atlas, take it, rest and return. Reload and import into a second isolated profile and repeat. | [P073](../representations/evidence/klein-p073-told-2026-12-08.md) identified a stranded life. A browsable author graph would expose unearned alternatives. Derive the player's view from the same current offers that admit actions. |
| Next and later · ATP5–9 | Compare what another role can do with the same change. Test a local and Klein, Harry alongside, then worlds with other costs. Compare radar with raw values once scales and unknowns have meaning. | [Material bending](../ideas/MATERIAL_BENDING_2026-12-12.md) and the [video study](PROCEDURAL_ABILITIES_AND_LIVING_ATLAS_2026-12-12.md) suggest leaving a changed resource for the next actor. Try damp versus dry clay or a promise with a witness in text before deciding whether geometry should resolve anything. Keep one outcome across views. |

A force-directed canvas would help with branching relationships. For two conflicting readings, adjacent passages preserve order and unit differences better. A shared writable Atlas would also make drafts look playable. Keep a private editor and an observer view, each with a direct way back. Reader labels cannot grant an action. Only expand batch coverage after a particular missing observation blocks a tested route.

**ATP2 receipt.** Classic → Collection desk → two books → deposit → saved variant → exact source → collection. The stored snapshot was intact but the view offered no comparison after refresh. A unique same-world ID now offers a comparison and a separate pin. Repeated observations and changes to citations and inference survive. Two tabs formerly stopped at an overwrite warning. The losing tab can now save a new copy and reopen it. Old storage keys and variant indices stay valid. Tested with a disposable 12 → 14 soli change and removed locator, preserving the real reader files. See ignored `.local/p3-1212/` atlas.mjs, atlas2.log and matched conflict and recovery PNGs. Local Atlas build, both browser sizes, focused tests (46/46) and rules exited 0 with lint and stale glob warnings. Browser storage remains origin-specific. No installed or human review.

### ATP3–5 working goal extension · December 12

Weibao asked to retain collection as the priority and continue through an isolated replay, the local comparison and Harry where feasible. After Klein's return, compare the same closing time for a local with and without an introduction. Then take an existing untaken option from the desk, change one condition, see the cost and consequence and reopen the private result. Use a real world rule for the cost. Keep the book observation, invented conditions and character knowledge separate. The action should remain attributable to the exact reading after refresh. The temporary result has no path into a live save.

### What the two Atlas paths now support · December 12

**ATP2 and ATP5, private experiments.** [Collection desk](http://127.0.0.1:55071/studio) or Classic → Collection desk. The record leads, with the World Atlas lettering and the whole tool list preserved. The shelf opens the exact alternative and selects its page in the index. Collect & replay privately creates or reopens a variant. Save, return by title, compare the original and reopen its source. A change of basis leaves the special calculation behind. Reader generation 245812ab-3eb8-46d6-847c-d1031e3f5ab3. Browser-local pins and variants keep their original evidence. Replays save the condition and recalculate with the local rules. They do not archive a game executable.

| Observation | Private change | Consequence and limit |
| --- | --- | --- |
| LOTM w1s11, zh 第30章 p29 offers £850 outright. At p38 the household rents. | Start with £849 or £850. Assume the £2 deposit and first week are due now. | At £850 buying leaves £0. Rent leaves £847, 7 soli and 9 pence. The moved household duty supplies the 147 pence and currency rules. The game calls the street Daffodil, the reader calls it Narcissus. Comparing a matching cost grants no title and merges no addresses. |
| Harry hp5c014, en b5 c14 p94–95. Homework first was passed over for practice with Ron. Practice lasts about two hours at p98. | In an isolated school exercise give the pupil an Astronomy assignment, 150 minutes and optionally existing reference notes. | Each real school command turns one assignment into one marked item. With notes it takes 30 minutes, otherwise 60. Budgeting 120 for practice leaves a 30 minute shortfall without notes. The timetable, assignment and missed minutes are hypothetical. No practice session, travel or team response was simulated. |

**ATP3, an earned return.** [KJ3BQ checkpoint and results](../representations/evidence/klein-home-2026-12-12.json). The old Path inspection missed a two-minute home walk under Here. The actual gaps were remembering the departure address, a repeatable bed and a rest meter pinned at zero. The player's World Atlas under the meter or via Notebook reads completed travel, present offers and personal observations. The host rechecks admission. An unfinished trip teaches no route. Home → wake early at 24 minutes → sleep 120 more reduced remaining rest from 32 h to 29 h 36 min. A learned 10 minute Cogitation restored one spirituality. Reload and file import preserved the cost and the route. Two minutes back to the Duty room left 29 h 42 min to recover. The earlier narrated charms still have no historical debit. The author Workbench links the measured record, never the private save.

**ATP4, another observer.** A fresh local walked to the tent, waited to 08:40, watched for five minutes and clarified for three. That earned a five-minute introduction without Klein's private reading. Compare disposable copies of that response and the public arrival at 16:25 the next day. The test aligned the calendar, clock and outstanding controller and event timers, without granting knowledge or money. It did not replay the intervening day. The public inquiry uses 20 minutes and the round 15. Finishing at 17:00 is too late, so the Atlas warns before inquiry, then disables work and leaves 480 pence. The introduced local finishes at 16:45 with 482. Old instructions sit in history after payment. What transfers is a known option, a visible cost and a real deadline. The access rule stays with the observer.

**Next, proposals.** Test a changed cost through a full day before adding new readings. The [reader audit](../research/reader-audit-2026-12-11/READER_REDESIGN_PROPOSAL.md#from-reader-outcomes-to-play--december-12-2026) keeps c027 expiry and c235 repeated use unresolved. Leave both out of canon. Later revisit ATQ6 radar against raw values, world-specific abilities and material simulation where a changed environment survives for the next actor.

**Browser receipts, local master.** Game 54320ad7a in the shared checkout. The linked numeric receipt pins the original rest/reload/export/import run to b6e8954c5a5bc60665039e4e22aeaa02d266d44640aa1a9f728b6683adbf7761. After improving the tent status, rebuilt 20194f155702163492325802c834fd87b46e50ff78fc402fd987ea55306c49ac, imported the same file on a new origin and returned to duty. Both closing-time paths passed there. No save keys changed. The long native setup stopped after the local response. Only the matched copies claim the deadline comparison. In ignored `.local/p3-1212/`, see play3, import, import5, late5, atlas3, bridge2 and retry logs, with 1366×768 and 1920×1080 captures. Retry forced each replay service unavailable once, then saved and reopened both. The 125 focused tests, build, architecture and rules exited 0 (all5, build5, arch5, rules5 logs). Existing build, lint and stale glob warnings remain. No full wave, installation or human acceptance claim.

### ATP5 · A school commitment in play, December 12

The old timetable let a student enter from the Great Hall, then dropped Astronomy after 23:15. The [tower comparison](../representations/evidence/harry-tower-2026-12-12.json) starts from the same disposable Wednesday 22:50 Great Hall save. School access is composed via hp-term-jinx, with actual Charms and class-wand actions. This exercise uses the first book’s tower lesson and the existing term clock. It never imports the fifth-book practice experiment.

Open the school timetable and choose **Take the tower stairs**. This optional extension replaces direct Astronomy admission for that life. Other saves retain the existing school timetable. Departure at 22:50 plus ten minutes put Harry at the teacher's door at 23:00. The hour in class yielded notes and homework. Back at 00:10, the assignment survived reload and file import and became a marked chart in one more hour. Waiting 16 minutes before walking instead reached a closed door at 23:16. The teacher’s refusal and empty assignment list persisted at 23:26. The journey uses native relocation, the recorded arrival time, lesson effects and the current inventory. The response is authored game text. Neither outcome proves a full opening-to-term playthrough.

**Delivery.** Browser-verified in the shared checkout, bundle 22624d8051695697b7a9cfc1a8c57098bb92eacfd2b90c89afa0aa3d28dee97a. Under ignored `.local/p3-1212/`, tower7.log and school/ contain both sizes and the two return paths. tower-atlas.log verifies the desk, Classic and a separate record opened from a draft without losing or transferring its edits. reader5.log verifies LOTM2 → Rows → “weak after half an hour” → three outcomes, unsettled with its exact source. A tracked-only archive of 441589589 using the same generated snapshot and installed dependencies served Classic, the desk and both saved replays (clean-hp.log). Its reader dossier endpoint and view returned 404. The separate reader-dossier, reader-dossier-view, reader-dossier-timeline and reader-feedback modules and the associated router/server work are outside that commit. They remain with the reader owner.

**Gate.** The broader changed-file run (gate7.log) passed 5,451, skipped two and failed two. Both failures reproduce at 441589589. Updated the receipt inventory test to account for the earlier Klein receipt and this school comparison (48 focused checks passed, focus8.log). The UI contract still flags combat_page.css and ui_extras.css (ui-base.log).

### ATP6 · What the player can see, December 12

The resident notice pointed to an absent Path tab. A generic encounter displaced the present decision. The Maynard scene now opens on the room and the sound, gives the complete one-minute command once and keeps the consequence with the next action. The first revision still scrolled to the running job below combat. Restoring focus inside the scene fixed this. Show current work still takes you to the job. Long narration breaks at sentence boundaries, leaving quoted speech intact. After the story, Exhausted brings up the earned route home once. Closing it sticks across ticks.

Harry's folded Today now reads the lesson timetable and same-day missed arrival. The school panel compares the actual walk with entry time. At 23:16 the missed work and another opportunity are explicit. The generic Ready list can still suggest the dormitory. Older reports, unrelated encounter controls and deeper paragraph pacing remain design questions.

**Proof.** Fresh local browser origins, 1366×768 and 1920×1080. In ignored .local/p3-1212/ compare decision- and rest-before/after, reply-after, bed-after and school/punctualstart, punctual, late and return pairs. On d1598fa56d1e, 138 and 145 Tingen command IDs retained, home in two minutes, sleep and early wake (rest-after.log). Both school outcomes survived reload and export/import, with matching school command IDs in all six views (old9.log and reading-hp.log). After the focus fix on 4f8fd4eb8c04, decision10.log verifies one minute, the next action and result in view without scrolling, reload and Notebook. Full school and rest runs preceded that last focus edit. Shared encounter placement can vary on load between the Notebook and the room on both builds (slot9 logs). No exhaustive action audit. 111 focused tests, architecture and rules passed. UI contract has the same 18 keys as 441589589. Tracked f4cba81df plus the existing snapshot and local dependencies opened the Atlas comparison (clean8.log). The reader gap above remains.

### December 12 · Two Astra decisions

**Atlas and reading.** Weibao wants to get more out of existing reads and make collecting and creating the reason to open the Atlas. Keep the lettering. His criticism of generic prompts and crowded navigation applies even after a world gains its own look. Try following the [mask example](../research/reader-audit-2026-12-11/BATCH_FOLLOWUP_2026-12-12.md) from source to missing choice, alongside the unsettled LOTM2 observation. Decide where the loss occurs before recommending more reading. Keep proposals, source observations, reader inference, private variants and earned knowledge distinct. No paid runs.

**Main OOPS.** Compare the [decision study](PROTAGONIST_DECISIONS_2026-12-12.md) with the real captures above and [vision](../VISION_DIGEST.md). Decide which actions change a life and which lines deserve uninterrupted reading. Consider an alternative role and worlds beyond one day. An optional layout study and these two local cases leave wider direction open.

**Resume.** Each chat should give Weibao its own recommendation and the smallest playable or authoring comparison that could disprove it. Recheck shared changes first. Coordinate at the boundary where an earned consequence can be revisited. Private drafts never teach a live character.
