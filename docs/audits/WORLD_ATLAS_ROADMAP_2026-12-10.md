# World Atlas roadmap: dev tool, exploring, digitizing, adding content (proposal, 2026-12-10)

**Status.** Every ATR line below is an agent proposal (AD32) until Weibao says yes to it by code. His words are in the first section and are kept apart from the proposals. The [Atlas ideaboard](../research/WORLD_ATLAS_IDEABOARD_2026-11-22.md) stays the plan owner for Atlas slices. This file sets the order across the four roles he named, and it reuses the ideaboard's WA codes and the [translation layer](../research/ATLAS_TRANSLATION_LAYER_PROPOSAL_2026-11-20.md)'s D1 (written "translation-layer D1" here, to keep it apart from his accepted provenance D1 to D7). The [project roadmap proposal](ROADMAP_PROPOSAL_2026-12-08.md) does not mention the Atlas, so this file fills that gap without changing it.

Method: the user-vision skill (his words with a reach check), the progress-atlas skill (where each role stands), the reimagine skill's blank-slate step, the reference-scout skill for three named gaps, and the more-to-consider skill once at the end. Inspected on 2026-12-10 at local `d06a55cf0`, which has another lane's uncommitted edits, none of them in `prototypes/world-atlas/`. Statuses say whether they were inspected today or are a dated receipt.

## His words

The quotes come from the vision logs and [USER_VISION](../USER_VISION.md#research-and-sources), which record what he typed. The 12-10 line was relayed by the coordinating session and is not harvested from a transcript yet.

| Date | His words | Reach |
| --- | --- | --- |
| 2026-12-10 | "can we give a roadmap for world atlas and use our relevant skills on it, the world atlas can be comprehensive and powerful in the way of a dev tool, a tool to explore the world, and a tool to digitalize difficult thigns to digitalize? maybe also as a tool used to more easily add content and more?" | It asks for this roadmap. The four roles are questions, and content authoring is a "maybe", so the roles are directions to develop, not accepted scope. |
| 2026-11-27 | "Can we fully improve world atlas to be like a comprehensive atlas/encyclopedia on these kind of stuffs?" and "Do we have a workflow of batching directly adding to the world atlas and more?" | Encyclopedia breadth, fed by batch readings. Built as Systems (11-27). |
| 2026-11-26 | "Foundation and making atlas actually reflect my vision? Standardizing UI and more?" | A one-to-two-week focus. It produced the [vision coverage](ATLAS_VISION_COVERAGE_2026-11-26.md) view. |
| 2026-11-25 | "do we need tyo absorb the rules of the world into world atlas too?", "make the UI for atlas better too? the flow to search, see, find, way better?" and "Does implementing things in atlas implement into the game?" | World rules, cheats and search flow are standing goals. The last line is a question about writing back to the game and has no answer on record. |
| 2026-11-24 | "I want to click someone and see who they are, what they do, where and when I can find them, who they know, and their linked scenes. Keep the short In OOPS line." Then: "make this a long standing goal and work on them accordingly" | The standing goal: subject records with source links and a short In OOPS line. |
| 2026-11-24 | Who the Atlas serves first: "Both equally" (him browsing and deciding, and agents picking up work). | It is both a dev tool and his own browser. |
| 2026-10-30 | "Also we should work on digitalizing each character, stats wise, ability wise and everything?" ([WA50](../WORLD_ABSORPTION_RULES.md), a World Absorption rule accepted 10-30, not an ideaboard WA line) | Per-character records, deep by tier. |
| 2026-10-22 and 11-06 | "how do we digitalize the value of progress and more?", "how to digitalize combat and variety of abstract abilities and more?" | Shows how he uses the word "digitalize". |
| 2026-12-09 | "willy nilly implementing 2d takes away from fleshing out all the little problems that is there right now?" | It is about in-game representation against 2D. Applying it to Atlas fixes is the coordinating session's reading, so here it counts as a priority for the near band, not a gate. |

**Reading of role 3 (one line).** In his use, "digitalize" means turning book material that resists numbers (characters, abilities, ascension paths, combat, the value of progress) into sourced, structured rules that the game can run. The coordinating session guessed "book material into structured, playable data with source and confidence", and his earlier usage supports that guess, with the weight on rules that run rather than records that describe.

**What his words do not settle.** He has not said whether "explore the world" means him as a developer reading the source, or a player-facing explorer that a public build could ship. "A tool, not a player surface" in the ideaboard is agent text. The read and write boundary comes from translation-layer D1, which is still a proposal. Both are decisions ATQ1 and ATQ2 below.

## Where it stands per role (progress-atlas)

Reused from the [Nov 26 coverage audit](ATLAS_VISION_COVERAGE_2026-11-26.md) and the [Dec 3 milestone record](../gm/MAJOR_GOALS_2026-12-03.md), with the Dec 2 to 3 commits as the delta (native evidence for idle returns and fresh lives, potion records joined to brewing routes, background refresh that keeps serving the previous generation, and route cards in Workbench).

| Role | Works | Partial | Missing |
| --- | --- | --- | --- |
| Dev tool | Find across sections, Progress (where things stand, vision coverage, mechanics), Workbench handoffs and route cards, a label check that requires a scoped play receipt for Playable (`scripts/check_atlas_play_labels.mjs`, zero mismatches on 11-26). Dated receipts. | Freshness. A snapshot records HEAD but not which dirty edits fed it (ideaboard F1, 11-24). Rerun today, `check_atlas_play_labels.mjs` checked 206,165 labels with zero mismatches and 13 Partial rows in all. The 11-26 audit named Fang's combined card and Taylor's backpack route among the Partial rows; which of today's 13 they are was not re-inspected. | Gap cards that end in a next step (WA8), a dated diff between snapshots (WA16), and any reader of the 12-09 foundations. Inspected today: no Atlas file imports `label_renames`, `pack_rights` or `quoteMoves`. |
| Explore the world | People, Places, Creatures, Items, Powers, Groups, Scenes, Systems and World rules have records with source locators. Character descriptions show S (shown) and I (inference) labels (11-30). Native evidence links particular lives. Dated receipts. | The ideaboard's 11-24 check found zero collected output in a clean checkout, so a full Atlas needs the private reader folders; the 12-03 adopted rebuild verified 53 world digests where those folders live. Not re-inspected today. The `other` rows of the 1.6 people pass were not folded in as of 11-30. | One dossier across layers for a subject (WA12), real map ground for places (WA5), and a view as a character inside a life. Knowledge visible to a character follows that life (ideaboard), but nothing lets you browse as that observer. |
| Digitize hard things | The pipeline exists: readers write ledger rows, cases set the states (`catalogued`, `blocked:*`, `expressed`, `runs-*`), and the Atlas shows mechanics readiness and the cheat catalogue. The platform audit counted 72,415 ledger rows across 224 ledgers (11-24). | `runs-*` rows can lack a player receipt (platform audit, Path: runs). 81 bare IDs repeat across ledgers, so a bare row ID is not a global key. Aliases are unjoined: on 11-24 three charm rows linked to `lotm.craft.charm-making` and none to `lotm.rule.charm-crafting` (ideaboard worked example, not re-inspected). | A claim with more than one source has no shape: no per-claim confidence beyond S and I, no visible contradiction between sources, and no rank for which reading the game uses. |
| Add content | Write paths exist and stay off the game. Inspected today in `serve.mjs`: reading requests, handoffs and their qualification, playtest and implementation attachments write under `work/` (`work/atlas-reading-requests.json`, `work/atlas-reading-handoffs`). LOTM place picks write `work/atlas-picks.json`, and a transfer runs `scripts/atlas/transfer_candidate.mjs` into `work/atlas-transfer/`. Row drafts write tracked files under `docs/gm/dispatch/atlas-drafts`. `/export` compiles an authored-site draft through `authored_site.js` and returns the file without writing. `/refresh` rebuilds the snapshot. None of these writes `src/`, the live pack or a save. | The transfer candidate covers LOTM alone. Adopting it into `private_packs/lotm-cast/cast.json` needs his yes and browser proof (translation layer). `build_cast_pack` alone would drop the keys it does not produce. | Authoring for other content kinds, adoption with a check against a stale base, and rights labels. Inspected today: `private_packs/manifest.json` has no `rights` key, so every pack counts as private under F2. |

**Pattern.** The Atlas is strongest as a reader of evidence and weakest where two records ought to be one: an alias and its row, a claim and its competing source, a listed move and its play receipt, a pick and its adoption. The four roles share one missing piece, a join that says "these are the same thing, here is the evidence, here is who owns it". F1 kernel IDs and the rename table, F2 rights labels and F3 moves each supply part of that join, which is why the foundation wiring comes first.

## Blank slate (reimagine)

**From his words alone.** Something he and agents use equally. Click any subject and see what it is, what it does, where it comes from and what a player can do with it now. Grow it to an encyclopedia from the readings. Turn hard book material into rules the game runs, and maybe let content go in from the same place. Every earlier choice is open, including the five-section shell, the dev-only audience and the boundary that keeps the Atlas from writing the game.

**Prior decisions the incumbent rests on, and their sources.**

| Decision | Source | Keep? |
| --- | --- | --- |
| Subject records with a short In OOPS line | His 11-24 words | Keep |
| World rules, cheats and search flow | His 11-25 words | Keep |
| Fed by batch readings, encyclopedia breadth | His 11-27 words | Keep |
| Playable needs a scoped play receipt (B2) | Agent default, backed by 1,755 corrected labels | Keep: evidence-backed |
| The Atlas never writes `src/` or the live pack (translation-layer D1) | Agent proposal 11-20, with no yes on record | Keep as the default, ask (ATQ2) |
| A dev tool, not a player surface | Agent text in the ideaboard | Reopen (ATQ1) |
| Its own server under `prototypes/` | Build detail | Keep while it serves both users |
| Five sections: Worlds, Library, Creatures, Progress, Workbench | Build detail | Keep the shell, change the unit (below) |

**Three organizing models, walked on one hard case.** The case is the ideaboard's: in LOTM, can I make a charm, and what is missing between the book and the game?

- **O1, incumbent sections.** Making shows the tree, Progress shows readiness, and Find finds `charm-making`. Seeing that the reader ID `lotm.rule.charm-crafting` has zero links takes a script run and memory across three views. It is strong for browsing and weak for answering a question that crosses layers.
- **O2, subject dossier (WA12).** One page for "charm" shows its census row, scenes, making tree, game rows and receipts. The alias gap appears as two half-empty dossiers, so it is better but still shows two things that should be one.
- **O3, unusual: the statement is the unit.** Every fact is a statement: subject, property, value, the source with locator, a confidence (shown, stated, inferred), a rights tier, and its game binding and receipt. This is the shape Wikidata uses: a property and value with qualifiers, references and a rank, where the preferred rank marks consensus ([Help:Statements](https://www.wikidata.org/wiki/Help:Statements)). Sections and dossiers become queries over statements. The charm case shows as one subject with two statements, "is crafted by charm-making" from the reader and "game row `lotm.craft.charm-making`", with an unresolved same-as link. That link is the gap, and confirming it is one click with a locator. Digitizing becomes "add statements until the rule can run", and authoring becomes "propose statements into a candidate", so one unit serves all four roles.
- **O4, unusual: explore as a seat.** Explore a world through the game's own observer by running a headless life and reading `game_look` and `game_moves`. It answers "what can be played here" directly and honours sealing, because the game already hides what that character cannot know. It cannot show unread source or design intent.

**Recommendation.** Keep the O1 shell and its sections, because they win at browsing and his 11-24 and 11-25 flows run through them. Make O3 statements the unit underneath, starting with the joins that are already failing (aliases, renames, moves against receipts). Add O4 as a single "As a character" lens on a world, not a new app. O2 dossiers fall out of O3 as a query. The incumbent wins on browsing and evidence labels. O3 wins on cross-layer questions and digitizing. O4 wins on exploring as a player and on sealing. What could reverse this: if statements cost much more to build than the current per-view projections, stay with O2 dossiers. The smallest test is the charm case as statements in one world (ATR5).

**Read and write boundary (proposal).** Inspecting is read-only against the game and saves. Authoring writes candidates (statement sets, pack overlays and drafts) into `work/` with a diff against a recorded base. Adopting a candidate goes through the owning compiler (`validatePack`, `build_cast_pack`, the world pack manifest), then the AD43 floor. The Atlas never edits a save; content that changes saves goes through the owner's save slice and migration. Live private packs need his yes per translation-layer D1 until he answers ATQ2.

## Roadmap per role

Bands: **near** is the next two to four weeks, **3 months**, **1 year**, and **long** is beyond a year. Near milestones are moments he could watch. Codes run ATR1 onward.

### Foundation wiring first (near, all roles)

- **ATR1 · Renames resolve.** Search Find for "Master of fate" or "Adventurers' guild" and land on Twisted fate or Adventurer's guild, with the rename and its absorb shown. Source: `src/label_renames.js`. Inspected today: `joinSource` in `build.mjs` matches source-game places to game places by ID, then by a normalized label that drops punctuation, so "Adventurers' guild" and "Adventurer's guild" normalize differently. If the YAIR source map still carries the old spelling, the join misses it and ATR1 is a fix as well as a first consumer. Whether Find indexes achievements and base locations was not checked; confirm it before promising the "Master of fate" moment.
- **ATR2 · Rights on every pack record.** Open a world and see each optional pack's rights tier, or "unlabelled, private". A "public view" toggle hides anything a public build could not carry. Source: `packRights()`. This first needs his rights labels in `private_packs/manifest.json` (ATQ3), because no labels exist today.
- **ATR3 · Moves as a separate evidence column.** On a native place or life, see "offered moves in this state" from `game_moves` on a fixture save, next to (not instead of) the play receipt. A listed move means offered here; Playable still needs the B2 receipt, and `check_atlas_play_labels.mjs` stays as it is. Today the lamp and study domains list moves.

Each needs desktop proof at 1366×768 and 1920×1080 with the existing `prove-*.mjs` pattern, which is why this pass does not build them.

### Fix the little problems first (near, dev tool)

- **ATR4 · Freshness you can see.** The snapshot header names its HEAD, its dirty state and each imported report's date (ideaboard F1). Moment: open Progress after a reading run and see which rows are new and which inputs are stale.

The rest of the near band runs from the existing problem list, ranked by how many views they touch: re-pin or re-record the Fang and Taylor receipts so those rows can leave Partial, fold the 1.6 people `other` rows, and confirm or reject the charm alias.

| Role | Near (2 to 4 weeks) | 3 months | 1 year | Long |
| --- | --- | --- | --- | --- |
| Dev tool | ATR1 to ATR4. WA8 gap cards from the four gap sources the snapshot already has: each card says what is missing, why, and the command or owner that closes it. | WA16 "since last time" diff between dated snapshots. Gap cards for statements with no source, no binding or no receipt. Game MCP move counts per world in Progress. | The Atlas is where agents pick work: a gap card becomes a lane brief with the owner seam and check named, through the existing handoffs. | The Atlas checks itself: every statement either has a receipt or a named missing check, and drift between snapshots opens cards without a person asking. |
| Explore the world | WA12 dossier for one LOTM subject kind (things), built as a query. Moment: click "silver sheet" and see its reader rows, making tree, game rows and receipts on one page. | ATR6 "As a character" lens on one LOTM life: the world as that life knows it, fed by `game_look` and `game_moves`. WA5 map ground for Tingen places. | Every lead world has dossiers and an observer lens. Ordinary local lives get the lens too. | A public explorer, if ATQ1 says so: adapted canon-reference and original content, filtered by rights tier and sealing. |
| Digitize hard things | ATR5 statements for one LOTM slice (charm making and its aliases): subject, property, value, source and locator, confidence, binding, receipt. Moment: the charm alias shows as one unresolved same-as link, and confirming it moves three rows. | Statements for one ability family per lead world ([WA50](../WORLD_ABSORPTION_RULES.md) character records deep by tier). Competing sources visible side by side, with the one the game uses marked preferred. | A hard rule goes from book to running rule through statements: an ability with a cost, trigger and failure reads as statements, compiles to a case, and runs with a receipt. | Most of what the readers find arrives as statements, and the remaining hard cases are named per world. |
| Add content | ATR7 makes the existing write paths visible in one Workbench list (drafts, picks, handoffs and transfers) with their base and status. No new write paths. | One second content kind gets the candidate and diff path through its owner compiler, for example authored sites through `validatePack`. A stale-base check before adoption. | Statement-set candidates: propose a set of statements for a subject, see the diff against the live pack, and hand it to adoption. Rights tier set at authoring time. | If ATQ2 allows it, adoption with his yes in the Atlas itself, with the owner's compiler and the AD43 proof run on that adoption. |

## References for named gaps (reference-scout)

| Gap | Reference | What to take | Disposition |
| --- | --- | --- | --- |
| A claim with source and confidence | Wikidata statements ([Help:Statements](https://www.wikidata.org/wiki/Help:Statements), read 2026-12-10) | Property and value plus qualifiers, references and a rank, with preferred marking consensus. Map rank to "the reading the game uses". | Adapt (ATR5) |
| Authoring with stable IDs and exports | articy:draft, already catalogued as [ER13-N7](../research/ENGINES_AND_FRAMEWORKS_CATALOG_2026-10-14.md) | Stable authoring IDs, typed templates and explicit export rules. The tool stays parked. | Adapt the pattern |
| Authored data a game loads directly | LDtk ([JSON overview](https://ldtk.io/json/), read 2026-12-10) | The project saves as plain JSON the game loads. The fetched pages showed `iid` on projects and levels; entity IDs were not confirmed. | Park, revisit with map ground (WA5) |
| Secrets and templates for worldbuilders | World Anvil | Its features page returned 403, so nothing was checked. | Unchecked |

## More to consider (one round)

- **ATM1 · Sealing in the Atlas.** A public or player-facing explorer would show sealed developments unless the observer lens filters them. The observer lens (ATR6) comes before any public view.
- **ATM2 · Private readers.** A clean checkout had no reader output on 11-24 (ideaboard). Statements built from private reader folders inherit their privacy, so the rights tier travels with each statement as well as with each pack, because a public pack can hold statements read from private folders.
- **ATM3 · Two authorities.** Statements must not become a second authority for game facts. The game pack stays the authority. A statement holds a binding to the pack row, and a candidate changes the pack through its owner, not the statement.
- **ATM4 · The subject key comes first (account for now).** A statement needs a subject key that holds across ledgers, readers and the game. Three ID families exist: reader registry IDs (`lotm.place.<slug>`, joined to the cast pack by `indexId`), ledger rows (81 bare IDs repeat, so the key is `(ledger, row.id)` per the platform audit), and game kernel IDs (F1). ATR5 picks the key and the same-as link between families before writing any statement; otherwise the alias problem moves into the new store.
- **ATM5 · Cost against the current open time (account for now).** The adopted index took 5.16 seconds to open on 12-03 (Dec 3 milestone record); separately, the 11-26 label audit counted 192,422 records on that archive's earlier build. ATR5 measures the charm slice's open time and memory against that baseline. If statements make the Atlas noticeably slower to open, keep them for the slices that need joins and leave the per-view projections in place, which is the O2 fallback.
- **ATM6 · The observer lens needs kept fixtures (later).** ATR6 runs a headless life from a fixture save. Old saves are disposable "for now" (his 12-09 words), so the lens needs fixtures the Atlas owns and regenerates on a build, not his saves.

## Decisions for him (ranked)

1. **ATQ1 · Who explores.** Is "explore the world" for him and agents (a dev view) or also for players (a public explorer)? It sets sealing, rights and the long band. Recommended: dev first, public later behind ATR6 and rights.
2. **ATQ2 · Writing back.** Answers his 11-25 question. May the Atlas adopt content into the game, or does it stop at candidates? Recommended: candidates and diffs now, adoption through the owner compiler with his yes per adoption.
3. **ATQ3 · Rights labels.** Label the optional packs in `private_packs/manifest.json` so ATR2 has something to show. Recommended: label the packs, with canon-reference where the game adapts.
4. **ATQ4 · Statements as the unit.** Try ATR5 on the charm case before wider use? Recommended: yes, one world, one slice.
5. **ATQ5 · Content authoring scope.** Since his word was "maybe": keep ATR7 (visible write paths, nothing new) as the near band, or go further? Recommended: stay with ATR7 until ATQ2 is answered, since new write paths depend on it.

## Sources

[Atlas ideaboard](../research/WORLD_ATLAS_IDEABOARD_2026-11-22.md) · [translation layer](../research/ATLAS_TRANSLATION_LAYER_PROPOSAL_2026-11-20.md) · [platform audit](ATLAS_PLATFORM_AUDIT_2026-11-24.md) · [vision coverage](ATLAS_VISION_COVERAGE_2026-11-26.md) · [Dec 3 milestone record](../gm/MAJOR_GOALS_2026-12-03.md) · [foundations](FOUNDATIONS_BLANK_SLATE_2026-12-09.md) · [vision log, November](../gm/USER_VISION_LOG_2026-11.md) · [vision log, October](../gm/USER_VISION_LOG_2026-10.md) · `prototypes/world-atlas/serve.mjs` · `src/label_renames.js` · `src/pack_rights.js` · `src/domain_registry.js`
