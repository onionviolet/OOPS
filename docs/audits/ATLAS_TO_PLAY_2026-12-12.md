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
| ATP2 | Collect an alternative and make a variant | Proposal | Current collection is per world and snapshot. Next, pin two examples from different books. Reopen each original by version and locator. Compare prices, conditions and conflicting amounts. Change one assumption on a copy and see the diff. Reuse Workbench and Flag. |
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
