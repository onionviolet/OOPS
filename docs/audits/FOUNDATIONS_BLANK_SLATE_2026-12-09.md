# Three foundations: reach audit and blank-slate pass, 2026-12-09

*Proposal by Claude, 2026-12-09. Weibao's go-ahead covers starting the work: "start on the three foundations for each repo, first running our updated skills for each" (relayed by the coordinating session, 2026-12-09). It accepts no ID scheme, rights vocabulary or seam shape, so every design choice below is an agent default until he says otherwise.*

The three foundations come from the 12-09 blank-slate pass in his planning notes, after his answer on the full versions: "two games for now and maybe combinable into same game in the fuutre?" A later combination is a possibility he raised, not a plan. These foundations keep it cheap without assuming it:

- **F1:** stable IDs for people, places, units and items, kept across saves.
- **F2:** versioned saves and content packs with rights labels.
- **F3:** a seam of game state, legal moves, apply, view, save and load, and seeded random, kept apart from the display.

## 1. Reach audit: whose words the current rules rest on

Run with the user-vision skill's reach check: each limiting word compared with the words it cites.

| Rule today | Source | Reach | Label |
|---|---|---|---|
| No whole-game rewrite; replaceable domain boundaries, one slice at a time ([ARCHITECTURE_RULES](../ARCHITECTURE_RULES.md)) | His 10-16 "make a codex run to fix accordingly and create rules accordingly", accepting the modularity assessment's O2 | The current codebase. It says nothing about a later full version | His yes |
| AR2 domain registry, AR3 one authority per fact, AR6 namespaced save slices with migrations, AR7 quote then revalidate, AR8 observer-safe projections | Written under the same 10-16 yes; engineering rules kept binding by AD57 | The specific shapes (each domain owning one key) are agent text accepted in bulk. They hold as engineering rules with evidence, not as his taste | His yes (engineering) |
| Old saves: the October compatibility decision allows reset; four earned saves stay resumable when cheap | October request and D6, "accept all the defaults" (12-08) | Saves are dev fixtures. Nothing says a player's save may silently lose a person, place or item | His yes |
| Tauri host over one web codebase; comfortable on 8 GB | His words, 11-06 | The current game | His words |
| END_GOAL R1, loop-neutral rules | Agent default, reworded 12-09 (O5) | Where cheap | Agent default |
| Licence tiers, with private research refused (MC5-3, MC5-6) | A 10-14 rulebook line, dispatched with his go-ahead; the tier names are agent text | Packs that ship | Agent default inside an authorized rulebook |
| Kernel quote, settle and receipt (KW1–KW45); seeded streams | v0 working defaults, 11-12, under AD56 | Engineering defaults | Agent default |
| The three foundations themselves | Claude, 12-09; his go-ahead to start | Starting work in slices | Agent proposal, started |

No limiting word on IDs, saves, packs or seams traces to his own words beyond the no-whole-game-rewrite line and the save decisions above. Everything else in this area is an engineering default the code can change with a reason (AD45).

## 2. Blank slate per foundation, then the incumbent

Each candidate starts from the goal alone: a later layer or a later game can point at a person, place or item in an OOPS save, and a public build carries only what may be shared. Then it is compared with what exists. The test case is one named person who fights, whose result lands somewhere else, and who survives save and reload.

### F1 · Stable IDs

**Blank slate.** Every person, place, unit and item gets an opaque, namespaced ID when it is created (`world.kind.slug`), with its display label stored apart. Saves store IDs only, so a label can change freely. Another layer refers to a thing as `kind:id`.

**Incumbent.** Two regimes live side by side:

- **Newer content already has stable IDs.** Packs, worlds, simulation people and kernel identities use namespaced IDs checked by `stableId` (`src/simulation_ids.js`). `src/kernel_identity.js` maps one ID to its facets in each owner, such as an item key, a holder or a lifecycle individual. It is a cross-reference, not a second authority (AR3), which is the `kind:id` reference the blank slate wants.
- **Inherited YAIR base content is keyed by English labels.** The save writes `current location` as the place's `id`, which equals its display name ("Village"). Item inventory keys derive from the item name. Every rename needed a hand migration: Lake camp to Lake beach and Town square to Village in `main.js`, and Jade Hollow to Village in `save_compatibility.js`.

**Verdict.** The incumbent wins for newer content, and `kernel_identity` is the cross-layer reference; no second registry. For base content the blank slate is right in principle, but rekeying changes every save that holds a base place or item.

| Option | What changes | Cost |
|---|---|---|
| A. Leave labels as keys | Nothing | Each rename keeps needing a hand migration |
| B. A rename table read on load (chosen 12-09) | Pure renames become rows in one table, and later renames add a row | Additive. Existing saves load exactly as now |
| C. Rekey base places and items to opaque IDs | Every save's base keys | A one-time migration of saves players hold. Upstream YAIR keys by name too, so every upstream absorb would need translating |

**Decision (agent default under his 12-09 "do whats best").** B. His saves answer ("I dont care about prior saves for now") makes C's save migration cheap, but C's other cost stays: upstream YAIR keys base content by English label, and absorbs are frequent and carry renames. U1 (11-27, 62 commits) brought the guild spelling change and U2 (12-04, 11 commits) renamed Master of fate to Twisted fate. Under C each absorb would translate every touched row. Whether another absorb is planned is unknown: the `upstream` remote points at the release repository (still v0.5.5.30), and the development repository is fetched by the absorb runs. Newer content already has opaque IDs, so B covers the remaining base content at the lowest cost.

**Landed F1 slice.** `src/label_renames.js` holds one table of pure renames, `renameSavedKeys(kind, map)` and `renamedLabel(kind, label)`. The two pure renames now read it: the guild spelling in `save_files.js` and the achievement rename in `src/data/achievements.js`. Both kept their existing conditions, so saves load as before. The three hand migrations the first draft named stay where they are, because none is a pure rename. Lake camp to Lake beach also unlocks housing and crafting by version. Town square to Village undoes an accidental unlock. Jade Hollow to Village retires content into `retired_content`. A future pure rename adds a row.

### F2 · Versioned saves and content packs with rights labels

**Blank slate.** Each pack declares its licence. A save records which packs and versions it used. A public build carries only shareable tiers. A save that names a missing private pack keeps that part dormant instead of failing.

**Incumbent.**

- **Save versions exist.** The save carries `game version` and `fork_schema` (1 or 2), each slice has its own `schema`, migrations run in `save_migration.js` and `save_compatibility.js`, and a save from a newer game version is refused.
- **Dormancy exists.** Optional content records `registered` provenance, and dormant records survive a missing pack (`pack_registration_predecessors.js`).
- **Rights exist for world packs, not the older packs.** World packs carry a licence tier and refuse `private-research` (`world_pack_manifest.js`).
- **The legacy optional-content manifest has no rights at all.** Builds read it as a plain list: `build.js` links the whole `private_packs/` folder into a local build, and the Tauri host (`desktop-tauri/src/builds.rs`) copies every listed pack into its frozen builds.

**Verdict.** Keep the incumbent's versioning and dormancy. Add rights labels to the manifest, which is the one list both builds already read, using the world pack tier vocabulary, not a second one. The manifest and packs are private and gitignored, so the committed part is the reader and its check.

**Landed slice (agent default).**

- **The reader.** `src/pack_rights.js` reads an optional `rights` map (`{"<pack folder>": "<tier>"}`) beside `packs` and `supplements`. Existing readers ignore the extra key.
- **Unlabelled means private.** A folder with no label counts as private, so nothing ships by accident.
- **Public tiers.** `original`, `canon-reference`, `srd-cc-by` and `orc` count as public. `canon-reference` joined on 12-09 by his answer ("there is a layer of adaptation"). `fanwork-private` stays local, and `private-research` stays refused (MC5-6).
- **The check.** `node scripts/pack_rights.mjs` lists each folder as public or private without reading pack contents. Today every local folder is unlabelled, so a public build would carry none of them.

**Next F2 slice.** The R2 web build reads `packRights` and copies only its `publicFolders`. It lands with R2, since no public build route exists yet.

### F3 · The seam

**Blank slate.** A headless core with `state`, `legalMoves(state, observer)`, `apply(state, move)` returning the new state and a receipt, `view(state, observer)`, save and load, and random streams held in state. The display only renders the view and sends moves.

**Incumbent.** The same seam already exists, split across domains:

| Seam part | Where it lives |
|---|---|
| Legal moves and apply | Kernel quote, settle and receipt, plus AR7 commands that quote and then revalidate |
| View | AR8 observer-safe projections |
| Save and load | AR6 save slices |
| Seeded random | `seeded_streams.js`, with a per-save cursor for each stream |

Display flourishes stay on `Math.random` on purpose. Crafting quality has a seeded wrapper (`seeded_streams.js`), while `roll_quality` in `crafting_recipes.js` keeps a `Math.random` fallback.

The gap is listing the legal moves. Nothing lists them outside the DOM: the Game MCP plays through the page's clickable elements, and `game_quote` exposes a single command (`lamp.toggle`). Much state also still lives in `main.js` (AR1).

**Verdict.** The incumbent's shape wins; a new core would be the whole-game rewrite his 10-16 yes ruled out. The missing piece is a registry-level list of legal moves.

**Landed F3 slice (agent default, 12-09).**

- **Registry read.** `domainRegistry.quoteMoves('player')` collects rows `{id, domain, name, label, eligible, reason}` from domains that declare a `moves()` hook. Registry commands share no one contract (`{quote, execute}`, `{run, preview}`, bare functions), so the hook is opt-in rather than a sweep. A malformed row throws, and other observers are refused for now.
- **Two domains list moves from their own quotes; the lamp crossed a journey, and the study row has unit tests alone.** The lamp lists its toggle while it is in the pack. A study session (`inquiry`) is listed where it can run now or once opened, and stays unlisted elsewhere, so the list does not reveal places the player has not reached.
- **A read.** Apply stays with each domain's command (AR7 re-quotes), reached through the player's own control. Tests show that listing twice leaves the save envelope unchanged.
- **Game MCP.** `game_moves` reads the list through the headless bridge. `node scripts/mcp/game_mcp_check.mjs --moves-only` walks a game where the lamp is absent, listed after an import, lit through its inventory control, and listed again after save, reload, Export and Import.

**Random census (grep of `src/`, 12-09).** Committed crafting quality goes through `seededRecipe` at `main.js:5669`, which replaces `roll_quality`, the one caller of `random_range` (`crafting_recipes.js`). Craft previews use the unseeded original and commit nothing. Other gameplay draws were not traced one by one. What still reaches `Math.random` in `src/` is flavour: click effects, failure and ambient message lines in `main.js`, `particles.js`, `display.js`, and the `random_range` default in `misc.js`. The message picks write log lines, so a replay could differ in wording, not in outcome.

## 3. What needs his decision

- **Q1 (F1), answered 12-09:** "do whats best". B landed; see F1.
- **Q2 (F2), answered 12-09:** "I believe they should be able to after all there is a layer of adaptation". `canon-reference` is a public tier. Both answers are recorded in [USER_VISION](../USER_VISION.md#foundations-answers-defaults-adapted-canon-in-public-builds-saves-for-now-2026-12-09).

## 4. Still owed

- **His actual route.** The F1 slice and the F3 `moves` hooks are in the game bundle the Tauri app loads. They were checked headless (focused tests and the Game MCP moves journey), not in the app. Still owed: `npm run check:tauri` on a rebuilt candidate. Putting it into his installed app (`adopt swap`) needs his yes. The F2 reader still changes nothing the app loads.
- **Labels for the existing local packs.** Folder rights are his to set. Until then they stay private by default.
