# World Atlas · From a collection to a playable life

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

| Code | Idea | Status | What to watch |
|---|---|---|---|
| ATP1 | Find a choice the lead passed up | Built | Start in the first LOTM dossier. Reach historical scenes, search an action, compare what was taken and left open and inspect its locator. Distinguish an unknown choice from a rejected one. |
| ATP2 | Collect an alternative and make a variant | Local browser | Pin two examples from different books. Reopen each original by version and locator. Compare prices, conditions and conflicting amounts. Change one assumption on a copy and see the diff. Reuse Workbench and Flag. |
| ATP3 | Revisit the Maynard checkpoint | Proposal | Compare the existing narrated route with a playable choice. Account for what was spent, return to a reachable bed and resume after rest. Check the change after reload and export/import. Show what a local can do with the same travel or recovery action. |
| ATP4 | Show what changed in this life | Proposal | From an actual report open the earned discovery, return to a currently available action and see its cost. Compare a second observer with less knowledge. Keep private evidence out of every player search and preview. |
| ATP5 | Carry the same technique into another world | Proposal | Use Harry's school routine to test travel, time and a missed commitment. Keep magic and social rules local. If the same abstraction erases a meaningful difference, split it. |

ATP1 comes first because [the source walk](SOURCE_WALK_WORKFLOW_IDEABOARD_2026-12-09.md) found unused alternatives. The [KJ3BQ receipt](../representations/evidence/klein-p073-told-2026-12-08.md) reaches chapter 174 and reports sleep still blocked. Keep the contiguous journey and its checkpoints. Abbreviate routine events until a choice changes access, resources, knowledge, time or another person's plans. Compare the familiar chapter walk and an unusual replay from the affected local's seat. Record which actions survived both.

## Ongoing and later

| Code | Idea | Status | When it earns more work |
|---|---|---|---|
| ATP6 | Make every screen easy to read | Proposal | On each touched route check laptop and desktop. Lead with the subject, useful action and consequence. Keep IDs and technical evidence inspectable. Check keyboard use, long names, empty results and return navigation. |
| ATP7 | Compare ways to see a character | Proposal | [ATQ6](WORLD_ATLAS_ROADMAP_2026-12-10.md#card-look-ideaboard-seed-his-open-questions) records radar, other stat views, standard and layered cards, ZZZ, Genshin, Marvel Snap effects and prose. Try a radar chart for comparable dimensions, bars for exact comparisons, a ladder for progression and prose for context. Use one character before and after advancement. Show missing values as unknown. Keep canvas links and slide tours as separate ways to explore. |
| ATP8 | Improve readers from missed decisions | Proposal | Resolve the [alias, version and feedback gaps](ABILITY_REPRESENTATION_CHAT_2026-12-12.md). Inventory receipts and failed ranges before any further spend. Check if a held-out passage yields a usable alternative, who can take it and its price. Flag the exact range that needs attention. |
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
| Next in this run · ATP3/4 | Earn a place through play, see a known route and its cost in the player's Atlas, take it, rest and return. Reload and import into a second isolated profile and repeat. | [P073](../representations/evidence/klein-p073-told-2026-12-08.md) identified a stranded life. A browsable author graph would expose unearned alternatives. Derive the player's view from the same current offers that admit actions. |
| Later · ATP5–9 | Compare what another role can do with the same change. Test a local and Klein, Harry alongside, then worlds with other costs. Compare radar with raw values once scales and unknowns have meaning. | [Material bending](../ideas/MATERIAL_BENDING_2026-12-12.md) and the [video study](PROCEDURAL_ABILITIES_AND_LIVING_ATLAS_2026-12-12.md) suggest leaving a changed resource for the next actor. Try damp versus dry clay or a promise with a witness in text before deciding whether geometry should resolve anything. Keep one outcome across views. |

A force-directed canvas would help with branching relationships. For two conflicting readings, adjacent passages preserve order and unit differences better. A shared writable Atlas would also make drafts look playable. Keep a private editor and an observer view, each with a direct way back. Reader labels cannot grant an action. Only expand batch coverage after a particular missing observation blocks a tested route.

**ATP2 receipt.** Classic → Collection desk → two books → deposit → saved variant → exact source → collection. The stored snapshot was intact but the view offered no comparison after refresh. A unique same-world ID now offers a comparison and a separate pin. Repeated observations and changes to citations and inference survive. Two tabs formerly stopped at an overwrite warning. The losing tab can now save a new copy and reopen it. Old storage keys and variant indices stay valid. Tested with a disposable 12 → 14 soli change and removed locator, preserving the real reader files. See ignored `.local/p3-1212/` atlas.mjs, atlas2.log and matched conflict and recovery PNGs. Local Atlas build, both browser sizes, focused tests (46/46) and rules exited 0 with lint and stale glob warnings. Browser storage remains origin-specific. No installed or human review.
