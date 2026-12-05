# Guided tour: three flows through the code

A reading guide for a learner. It creates no rule and no seam. For "which module do I use for X" go to [AREA_GUIDE](../AREA_GUIDE.md); this page just shows how three things travel through the code you will meet first.

Line numbers were read from the tree at the commit that added this page. They drift. Each stop names the function, so search for the name if the line has moved.

## Which files are upstream's and which are ours

OOPS is a fork of Miktaew's Yet Another Idle RPG and keeps merging upstream. Anything upstream owns must not be renamed, restructured or commented here, or the next merge conflicts.

**The rule used.** A path is upstream-owned if it exists in either upstream line:

- `upstream/master` (the original repository, last commit `e3356432a`, 2026-06-23), or
- the YAIR development line (`yair-dev/master`, last merged commit `774257abd`, 2026-12-04; see [UPSTREAM_DIRECTION](../UPSTREAM_DIRECTION.md)). The `yair-dev` remote is no longer configured, so this ref is a stale copy; a fresh fetch may add paths.

Everything else is OOPS's own layer. Check a file with `git ls-tree -r --name-only upstream/master yair-dev/master | grep <path>`, and confirm with `git log --diff-filter=A -- <path>` (the commit that first added it; late October 2026 onward means ours). The union holds 73 paths under `src/`, for example `src/main.js`, `src/display.js`, `src/config.js`, `src/game_time.js`, `src/models/*`, `src/data/*`.

Two cautions. Upstream-owned files can be heavily changed by us (`src/main.js` is about 10,500 lines now), but they still count as upstream's for merge purposes. And a new file in an upstream folder, such as `src/ui/report_filters.js`, is ours: ownership follows the path, not the folder.

On this tour, `src/main.js` and `src/display.js` are upstream-owned (marked **upstream** below). All other files cited are OOPS's, and a few carry short learner comments added with this page.

## Words you need first

- **Tick**: one beat of the game loop. Normally one real second equals one game minute while awake. Sleeping covers several minutes per tick.
- **Game minute**: the unit of in-game time. The root clock is a single counter of game minutes kept in `expansionState`.
- **Plan**: a proposed next state. Code builds a new copy of the world, then **persist** (commit) saves it and makes it current. Nothing is applied to the live state halfway.
- **Domain**: a self-contained module that owns one slice of the save and can react to time (`domainRegistry.tick`).

More terms are in the [glossary](#glossary) at the end.

---

## Walk A: one tick, from timer to screen

Goal: see what happens once per second, and how stored away time is replayed.

1. [`src/main.js:9716`](../../src/main.js#L9716) `update()` (**upstream**). After loading finishes, boot calls this once. It starts the loop.
2. [`src/main.js:9043`](../../src/main.js#L9043) `function update()` (**upstream**). Schedules the next tick with `engineTimeout`, then runs `simulateTick()` and calls itself again. It also measures how late each tick was and corrects the next delay, which keeps the clock steady.
3. [`src/simulation_clock.js:23`](../../src/simulation_clock.js#L23) `engineTimeout`. Our wrapper around `setTimeout`. Because every engine timer goes through it, a test can pause real time and step ticks by hand. The real timer is armed at [`:12`](../../src/simulation_clock.js#L12) `arm`.
4. [`src/main.js:9065`](../../src/main.js#L9065) `simulateTick` (**upstream**). One tick of work. Its first move at [line 9068](../../src/main.js#L9068) is `update_timer()`, which advances the clock. If no minute passed (paused, dead, waiting on a choice) it stops early.
5. [`src/main.js:8973`](../../src/main.js#L8973) `update_timer = createClockOwner(...)` (**upstream** file, our call). Builds the clock function by handing it grouped access to the rest of the game (clock, save, body, world, ui).
6. [`src/clock_owner.js:14`](../../src/clock_owner.js#L14) `update_timer`. Decides how many minutes this tick is worth: one by default, more when sleeping or reading ([line 42](../../src/clock_owner.js#L42)), then trimmed so it does not step past a known boundary ([line 45](../../src/clock_owner.js#L45)). Then it takes one of three paths: an active optional pack, the joined clock for a book-world life ([line 50](../../src/clock_owner.js#L50)), or the plain native clock ([line 80](../../src/clock_owner.js#L80)).
7. [`src/main.js:2406`](../../src/main.js#L2406) `advanceChroniclePlan` (**upstream** file). Builds the plan: it asks the simulation to run forward by the minutes and returns the new state without applying it.
8. [`src/expansion_engine.js:650`](../../src/expansion_engine.js#L650) `advanceSimulation`. Works on a copy of the world. It loops from boundary to boundary (the next time anything is due), finishing due items and calling [`advanceSimulationBoundary`](../../src/expansion_engine.js#L691) each time.
9. [`src/simulation.js:680`](../../src/simulation.js#L680) `advanceSimulationBoundary`. Finishes every timed **job** whose due time has passed by calling `completeJob`, then runs condition ticks and other time-driven changes. This is where "state change" happens.
10. [`src/main.js:1786`](../../src/main.js#L1786) `persistExpansion` (**upstream** file). The commit step. It folds in other time-driven owners (reading, pacing, local life), writes the save, and after that [line 1957](../../src/main.js#L1957) sets `expansionState = plan.state`, so the world is saved before anyone sees it.
11. [`src/clock_owner.js:64`](../../src/clock_owner.js#L64) `domainRegistry.tick(consumed)`. Tells every domain that time moved by that many minutes. Book-world hosts use this to settle finished work (Walk B, step 13).
12. [`src/main.js:9069`](../../src/main.js#L9069) `renderTickPanels` (**upstream** file; function at [line 4800](../../src/main.js#L4800)). The screen step. Panels re-read the new state and redraw. [`deferWhileHidden`](../../src/simulation_render.js#L91) postpones drawing while the tab is hidden; the simulation keeps running, and the latest redraw runs when the tab is shown.

### Offline and banked time: replaying ticks

Real time spent away is turned into a stored **bank** of game minutes. It is not applied on return. The player spends it, and spending runs the very same tick path above, so every cost and every stop still applies.

13. [`src/away_bank_domain.js:94`](../../src/away_bank_domain.js#L94) `load`. On load, compares the save's own timestamp with now, and `settle` ([line 56](../../src/away_bank_domain.js#L56)) converts that gap into banked minutes, up to a capacity (7 days to start).
14. [`src/main.js:10338`](../../src/main.js#L10338) `createEventFeed(...)` (**upstream** file) mounts the Reports header; its digest row ([`src/return_digest_ui.js:55`](../../src/return_digest_ui.js#L55)) shows the "Play ... of banked time" button.
15. [`src/away_bank_domain.js:75`](../../src/away_bank_domain.js#L75) `spendAwayBank`. Takes up to 60 minutes from the bank and calls `fastForward` at [line 84](../../src/away_bank_domain.js#L84). The bridge to main.js is [`src/native_tool_domains.js:58`](../../src/native_tool_domains.js#L58).
16. [`src/main.js:9598`](../../src/main.js#L9598) `fastForward` (**upstream** file). Runs ticks in small slices through `runEngineTicks(1)` at [line 9621](../../src/main.js#L9621), yielding to the browser between slices so the page stays responsive. It stops when the clock reaches the target or a choice waits for the player.
17. [`src/simulation_clock.js:71`](../../src/simulation_clock.js#L71) `runEngineTicks`. Pauses the live timers, then fires the pending tick callbacks one by one at their exact logical times. The result matches real ticks, byte for byte.

A test hook, `?catch_up_ticks=N` ([`src/main.js:9719`](../../src/main.js#L9719)), runs the same fast forward on load.

---

## Walk B: an episode, from private pack to next stage

Goal: follow one stage of a book-world "episode" (an ordered chain of acts at a place, in the Tingen life) from data to button to effect to the next stage. Example data is described by shape (key names and row layouts); the pack's text is private and is left out here.

### The data

`private_packs/lotm-cast/cast.json` is a gitignored file. It is not part of the repository, and its rows are fetched at run time, not built into the bundle. Its top-level keys include:

- `bindings`: `days`, `beats`, `schedule`, `clocks`, `addressStarts` (when things happen, as arrays of rows).
- `people`, `places`, `placeAliases`, `routines`, `worldHours`: the cast and the map (arrays of rows with an `id` and a locator).
- `host`: the starting profile and situation of the lead life.
- `householdActs`: the part this walk uses. It holds `objects` (things at a place), `acts` (one row per thing a player can do: an id, a place, minutes, costs, effects, a report text and a `knowledgeKey`), and `sequence` or `sequences` (an episode: `id`, `title`, an ordered list of `stages`, each `{commandId, label}`, and a `conclusion`).
- `topicTalks`, `journeys`, `making`, `inferences`, `bodyCare`, `itemSafety`: other act families with the same row style.
- `schema`, `revision`, `sourceIdentity`, `timing`, `slice`: bookkeeping.

### The walk

1. [`src/book_world_lotm_cast_days.js:8`](../../src/book_world_lotm_cast_days.js#L8) `loadPrivateCast`. Fetches `private_packs/manifest.json`, then the cast file if the manifest lists it. If anything is missing or invalid it returns nothing, and the game runs without the pack. Validation is `validateLotmCast` ([`src/book_world_lotm_cast.js:21`](../../src/book_world_lotm_cast.js#L21)).
2. [`src/book_world_lotm_cast_days.js:24`](../../src/book_world_lotm_cast_days.js#L24) `loading = loadPrivateCast(...)`. Starts the fetch at import time without making boot asynchronous; listeners run when the pack arrives.
3. [`src/book_world_lotm_cast_host.js:310`](../../src/book_world_lotm_cast_host.js#L310) `installCast`. Once the pack is present, turns its rows into game commands. The act rows go through `definePlaceActs` at [line 261](../../src/book_world_lotm_cast_host.js#L261).
4. [`src/place_acts.js:9`](../../src/place_acts.js#L9) `definePlaceActs`. Validates each act row and returns a simulation **command**: place, duration, costs, requirements, and effects ending in a write of the report text into **knowledge** under the row's `knowledgeKey`. A stage of an episode gets `once:true` ([line 47](../../src/place_acts.js#L47)).
5. [`src/place_act_sequence.js:2`](../../src/place_act_sequence.js#L2) `placeActSequences`. Reads the episode list and checks every stage names a real act. [`prerequisite`](../../src/place_act_sequence.js#L17) makes each stage require the one before it.
6. [`src/book_world_lotm_cast_host.js:158`](../../src/book_world_lotm_cast_host.js#L158) `castObjectOffers`. Each time the panel needs its list, this asks which acts are on offer now. It calls `quotePlaceActs` at [line 165](../../src/book_world_lotm_cast_host.js#L165).
7. [`src/place_acts.js:95`](../../src/place_acts.js#L95) `quotePlaceActs`. Keeps acts at the player's current place and prices each one. It first passes the list through `sequenceOffers` ([line 98](../../src/place_acts.js#L98)).
8. [`src/place_act_sequence.js:51`](../../src/place_act_sequence.js#L51) `sequenceOffers`. The "episode stage" rule. It finds the earliest stage not yet done and offers just that act, plus any already running. Finished state is read from the player's completed ledger and knowledge, not from a separate progress counter.
9. [`src/book_world_lotm_host.js:546`](../../src/book_world_lotm_host.js#L546) `objectActs = ... castObjectOffers(...)`, and [line 551](../../src/book_world_lotm_host.js#L551) `arc: tentSequenceView(...)`. The host puts the offers and the episode summary into the view the panel reads. The summary comes from `placeActSequenceView` ([`src/place_act_sequence.js:29`](../../src/place_act_sequence.js#L29)) via [`src/lotm_tent_refusal.js:35`](../../src/lotm_tent_refusal.js#L35): done count, current stage, `next`, and the `conclusion` once all stages are done.
10. [`src/book_world_lotm_ui.js:546`](../../src/book_world_lotm_ui.js#L546) `v.arc` (the Here panel). The current stage is shown as the task summary ([`renderLotmTaskSummary`](../../src/ui/lotm_task_summary.js#L38)); other acts sit under "Things at hand" ([line 568](../../src/book_world_lotm_ui.js#L568)).
11. [`src/book_world_lotm_ui.js:528`](../../src/book_world_lotm_ui.js#L528) `renderObjectAction`. Makes the act button. A click runs `act(a.id)` ([line 530](../../src/book_world_lotm_ui.js#L530)), then re-reads the view and shows "Started" if a timed job began. `run` ([line 80](../../src/book_world_lotm_ui.js#L80)) wraps it to catch errors and refresh.
12. [`src/book_world_lotm_host.js:255`](../../src/book_world_lotm_host.js#L255) `act(id)`. The one entry point for every button in the panel. It checks the rules, then commits the command at [line 297](../../src/book_world_lotm_host.js#L297). The panel is wired to it at [`src/book_world_lotm_domain.js:118`](../../src/book_world_lotm_domain.js#L118) (`act: id => host.act(id)`).
13. [`src/simulation.js:323`](../../src/simulation.js#L323) `commitSimulationCommand`, which calls [`startCommand`](../../src/simulation.js#L226). Spends the costs now and records a **job** with a due time. The act does not finish yet.

Time passes. Ticks from Walk A reach the job:

14. [`src/simulation.js:680`](../../src/simulation.js#L680) `advanceSimulationBoundary` finishes the due job by calling `completeJob` ([line 691](../../src/simulation.js#L691)). `completeJob` ([line 336](../../src/simulation.js#L336)) applies the act's effects at [line 380](../../src/simulation.js#L380) through `applySimulationEffects` ([`src/simulation_effects.js:325`](../../src/simulation_effects.js#L325)). The knowledge write that records the report is one of those effects. That knowledge key is what marks the stage done: `placeActSequenceView` reads it.
15. [`src/book_world_lotm_host.js:359`](../../src/book_world_lotm_host.js#L359) `tick`. Reached from `domainRegistry.tick` (registered at [`src/book_world_lotm_domain.js:115`](../../src/book_world_lotm_domain.js#L115)). When the cast state needs syncing it calls `persist(plan)` at [line 377](../../src/book_world_lotm_host.js#L377).
16. [`src/book_world_lotm_cast_host.js:691`](../../src/book_world_lotm_cast_host.js#L691) `persistLotmCastPlan`. Calls `settlePlaceActReports` ([line 712](../../src/book_world_lotm_cast_host.js#L712)), saves, and then publishes each report ([line 735](../../src/book_world_lotm_cast_host.js#L735)). This is where Walk C begins.
17. The next stage. The next time `castObjectOffers` runs (step 6), `sequenceOffers` finds the following stage as the earliest unfinished one and offers it; the view's `arc.next` moves with it. After the last stage, `arc.done` is true and the `conclusion` shows.

---

## Walk C: a report, from event to a line in Reports

Goal: follow one line of text to the Reports log, and see what filters and the return digest do with it. The example continues Walk B step 16.

1. [`src/place_acts.js:122`](../../src/place_acts.js#L122) `settlePlaceActReports`. Looks for a recorded observation that has not been reported yet and makes a report row `{text, at, kind:'events', ...}` ([line 128](../../src/place_acts.js#L128)). A marker fact stores which cause was reported, so reloading or re-filtering cannot print it twice.
2. [`src/book_world_lotm_host.js:149`](../../src/book_world_lotm_host.js#L149) `publish`. The host turns each report into a call to `ports.logMessage(text, kind, {safeText:true, panelId:'known-people'})`. `logMessage` is `log_message` from main, passed in at [`src/main.js:1183`](../../src/main.js#L1183).
3. [`src/display.js:1021`](../../src/display.js#L1021) `log_message` (**upstream**). The one function everything uses to write to Reports. First, [line 1024](../../src/display.js#L1024): if a native transaction is open, the line is held in a buffer (set up by [`setNativeLogBufferReader`](../../src/display.js#L1017) and [`src/main.js:966`](../../src/main.js#L966)) so no line shows for state that did not save. This tour does not trace the buffer's release.
4. Same function, [line 1059](../../src/display.js#L1059). A message kind picks its group (Combat, Loot, Event, and so on). A kind the switch does not name falls to the default Event group, which is where `'events'` lands. Repeated lines fold into a "x N" count first.
5. [`src/display.js:1234`](../../src/display.js#L1234) `reportTags(...)`. Adds a CSS class per tag. [`src/ui/report_filters.js:20`](../../src/ui/report_filters.js#L20) gives the line `story` because its `panelId` is `known-people` ([`:17`](../../src/ui/report_filters.js#L17)), or because it is a quest or dialogue line.
6. [`src/display.js:1245`](../../src/display.js#L1245) `reportVoice(...)`. A world can add flavour text under the receipt. Then [line 1256](../../src/display.js#L1256) adds an "Open" button for the panel the line belongs to.
7. [`src/display.js:1270`](../../src/display.js#L1270) `message_log.appendChild(message)`. The line joins the log. Older lines of the same group are trimmed first ([line 1218](../../src/display.js#L1218): events keep the newest 40).
8. [`src/shell_control_boxes.js:47`](../../src/shell_control_boxes.js#L47) `mountReportFilters`, built in [`src/ui/report_filters.js:38`](../../src/ui/report_filters.js#L38). One chip per kind. Native kinds press upstream's own buttons; Ready and Story flip a class on the page root through [`setTag`](../../src/ui/report_filters.js#L30), and CSS hides matching lines. Hiding changes the display; the lines stay in the log.

The same screen also has a second reader of state, separate from the log stream:

9. [`src/event_feed_ui.js:14`](../../src/event_feed_ui.js#L14) `createEventFeed`. Built by main ([`src/main.js:10338`](../../src/main.js#L10338)) and redrawn after state changes (for example [`src/main.js:2076`](../../src/main.js#L2076)). Its `render` at [line 32](../../src/event_feed_ui.js#L32) calls `eventFeed(...)`.
10. [`src/event_feed.js:17`](../../src/event_feed.js#L17) `eventFeed`. Reads the saved state and returns `{leads, news, life, heard}` ([line 126](../../src/event_feed.js#L126)): things you can act on, and the newest eight news lines. It rolls no dice and saves nothing.
11. [`src/event_feed_ui.js:34`](../../src/event_feed_ui.js#L34) `returnDigest(...)`, defined at [`src/return_digest.js:98`](../../src/return_digest.js#L98). Groups what you already know into a "While you were away" summary when enough game time has passed since you last marked it read. [`groupDigest`](../../src/return_digest.js#L33) does the grouping.
12. [`src/return_digest_ui.js:9`](../../src/return_digest_ui.js#L9) `createReturnDigestRow`. Draws the row at the top of Reports, including the bank button from Walk A step 14. "Mark read" calls [`markReturnDigestRead`](../../src/return_digest_domain.js#L24), which saves a single clock value `seenAt`.

---

## Where to start reading

Five files, in order. Skim the first few hundred lines of each and follow the functions named above.

1. [`src/clock_owner.js`](../../src/clock_owner.js). 96 lines, the whole tick decision in one place. Read it fully.
2. [`src/simulation_clock.js`](../../src/simulation_clock.js). 87 lines; the timer wrapper that makes ticks testable and replayable.
3. [`src/place_act_sequence.js`](../../src/place_act_sequence.js) then [`src/place_acts.js`](../../src/place_acts.js) (read as one). The smallest complete example of data becoming commands, offers and reports.
4. [`src/ui/report_filters.js`](../../src/ui/report_filters.js). A small, well-commented file that shows how this fork layers on upstream's log without editing it.
5. [`src/event_feed_ui.js`](../../src/event_feed_ui.js) with [`src/event_feed.js`](../../src/event_feed.js). A panel that just reads state.

Leave `src/main.js` and `src/display.js` for later; they are huge, upstream-owned, and mostly wiring.

For why decisions were made, the rule codes in comments (AD, AR, UR and similar) point into [RULES_INDEX](../RULES_INDEX.md).

## Glossary

- **Persist**: commit a plan, saving it and making it the current state.
- **Bank (away bank)**: stored game minutes earned while the page was closed, spent later as ordinary ticks.
- **Chronicle plan**: the code's name for a proposed next world state (see **Plan**).
- **Command**: something a player or character can start. It has a place, a time, costs, and effects.
- **Domain**: a module that owns one save slice and may react to time. Registered in `domain_registry.js`.
- **Effect**: one change a finished command applies (an item, a fact, a knowledge note).
- **Episode / arc / sequence**: an ordered chain of acts where each stage needs the one before. The pack calls it `sequence`; the panel calls it `arc`.
- **fastForward**: main.js function that runs many ticks in slices; used to spend the bank.
- **Job**: a started command waiting for its due time. When due, its effects apply.
- **Knowledge**: facts a character has learned, stored by key. Reports are the text of knowledge written by acts.
- **Pack**: optional content loaded at start. A private pack lives under `private_packs/` and is not committed.
- **Place act**: an act done on an object at a place, defined from pack rows by `definePlaceActs`.
- **Report kind**: the label passed to `log_message` that decides the log group and class.
- **Tag (report)**: an extra class on a line (Story, Ready) that filters can hide.
- **Tick**: see the start of this page.
