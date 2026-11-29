# Agent workflows

Use the section named by the [entry point](../../AGENTS.md) for the task at hand.
Commands and code paths in backticks are relative to the repository root.

## Standing direction and consistency gates

`docs/USER_VISION.md` holds Weibao's standing direction by topic, in his words;
his dated original requests and reasons live in the monthly direction log
`docs/gm/USER_VISION_LOG_*.md` (search it by heading; `docs/VISION_DIGEST.md` is
the summary to read, updated in the same change when lasting direction changes);
`PROJECT.md` is the short current-state summary: current focus and standing
priorities. Accepted decisions live as AD lines in the rules index or their rulebook. Relevant design
owners translate that direction into behavior. Checkpoints and verification
reports record execution and evidence, not new product authority.

Before substantive work, reconcile the task's outcome, relevant accepted direction
and deferred scope against those live owners. Agent proposals, audits, review
responses and inherited prompts cannot change a standing priority or turn deferred
work into a required gate. Only Weibao's later instruction can change his direction;
record that instruction and update affected live owners. Resolve clear conflicts
from existing authority without asking him to repeat an established preference.

UI work follows the [standing UI priority](../USER_VISION.md#standing-ui-priority-2026-10-13):
desktop/laptop first, mobile optimization deferred. For substantive UI work, name
the target viewport, visible outcome and deferred scope in the existing task
record. Before completion or handoff, check both the result and remaining gates
against the accepted direction. Rebuilt browser evidence at the target viewport
is required for UI behavior claims; mobile checks cannot substitute for it.
When a change adds or rewrites player-facing text, its report lists each new string
and what it says that the fill, number, position or colour on screen does not
([UR178](../UI_RULES.md)). A string with no answer moves to the hover or is cut.

When direction changes, update its owner, replace the affected PROJECT.md line
(never append a dated section; `tests/project_md_shape.test.js` enforces the
200-line cap), reconcile affected active instructions, and move superseded wording
to [the project log](../gm/PROJECT_LOG_2026-10-29.md) as dated history.
Handoffs link to owners rather than copying another competing specification.

Code areas load their rules automatically from `.claude/rules/` by path (Claude). Codex
and scripts get the same routing from `node scripts/rule_routes.mjs --for <path>`;
before committing runtime code, `npm run check:rule-routes -- --message <file>` warns
when a touched area's codes are not cited. Open the
[rules index](../RULES_INDEX.md) router when a task makes or changes a design
rule, needs a rule code for a lane brief, or touches an aspect with no path rule;
AD1–AD56 restate the accepted direction for aspects without their own rulebook.
Cite codes in task records and handoffs. The rulebooks below keep their own detail. Keep the index
current in the same change: a new or changed rulebook updates its register and
router rows, and a change to an AD decision updates that line. Lane
briefs and task packets name the codes they apply. Shared guidance lives here and
in the repo docs, not in one agent's private memory.

Player-facing UI: follow [DESIGN.md](../../DESIGN.md) (the look, DSG1–DSG19), `.claude/rules/player-ui.md` and [UI rules](../UI_RULES.md) (UR1–UR75 standing, UR76–UR82 proposed, UR83–UR146 for what the 2026-11-10 rulebooks need on screen, open forms, distinct surfaces and every element). Lane briefs that touch UI link that file.

Player-facing words (content strings, confirm text, tooltips, Reports lines, dialogue): follow [prose rules](../PROSE_RULES.md) PRS1–PRS8; `npm run check:rules` lints engine vocabulary out of player text and a lane brief that writes player text quotes one voice sample (PRS7).

Quality checks from the 2026-11-06 deep dives (proposed rulebooks, AD32): pacing [PAC](../PACING_RULES.md), openings [OPN](../OPENING_RULES.md), names [NMR](../NAMING_RULES.md), consistency [CTR](../CONTINUITY_RULES.md), feedback [FBK](../FEEDBACK_RULES.md). Names and consistency run in `check:rules`; `npm run check:pacing`, `check:openings` and `check:feedback` play the game and run on request. A brief that writes names quotes one sample from the world's [naming sheet](../names/WORLD_NAMING_SHEETS.md).

Making systems: follow `.claude/rules/making-systems.md` and [making rules](../MAKING_RULES.md) MR1-MR36 (MR37-MR44 proposed). Building or tuning a repeating system (ties, fights, making, care, research, generators): the proposed [system practice rules](../SYSTEM_PRACTICE_RULES.md) SPR1-SPR34 are prompts for briefs, not gates. Before building in an area, check the [area guide](../AREA_GUIDE.md) for the established abstraction to use.

Runtime code: follow `.claude/rules/runtime-code.md` and [architecture rules](../ARCHITECTURE_RULES.md) AR1-AR16. Runtime lane briefs name their seam and link that file.

World audits, expansion and exploration passes, source dives and reviews: follow [world pass rules](../WORLD_PASS_RULES.md) WPR1-WPR32. Lane briefs for such passes name the WPR codes they apply.

Book lives (a protagonist's playthrough from the readings): use the standing [lead-life rules](../LEAD_LIFE_RULES.md) (AD32) and the [guide](../LEAD_LIFE_GUIDE.md) for the matrix and order. A better idea with a reason can change these defaults.

Sites, ruins, maps and exploration: follow `.claude/rules/sites-exploration.md` and [site/exploration rules](../SITE_AND_EXPLORATION_RULES.md) SR1-SR24.

World entry, starts, crossings between worlds and transmigration: follow [world entry rules](../WORLD_ENTRY_RULES.md) WER1-WER17. Every world pass settles each start's WER answers or names the gap.

## Role

Weibao is the creative director. Implement authorized ideas directly and show
playable results. Do not impose a coached coding workflow unless he asks to
learn the implementation.

Make reasonable reversible prototype choices, label them as proposals and show
the playable result. Record accepted decisions in the direction log (his words), the affected USER_VISION line and the
owning rulebook or AD line; touch PROJECT.md only when the current focus or a
standing priority changes.

## Design framing

- **Everything is possible, reasonably** ([Rulebook 1](../RULES_FROM_SCRATCH.md#the-rulebook-accepted-2026-10-10), AD5).
  Do not ask Weibao to pick between reasonable design options; his answer has
  consistently been "both, depending on the world". Propose the default and the
  conditions yourself, and ask only about build order, first-slice defaults,
  save compatibility, effort or anything irreversible. No either/or open
  questions in docs or replies.
- **Things work by how they work** (AD38, 2026-10-17). If a method, potion,
  tool or plan reasonably works by the mechanisms in play, it works, whatever
  its label or category; nothing needs a permission list to happen. Model
  mechanisms, not allowed-outcome lists, and let costs and the world's real
  mechanisms decide what "reasonably" means.
- **Ideas that open possibilities are welcome; limits go to Weibao first** (AD56,
  2026-11-10). An idea that follows the core rules and widens play becomes an
  adjustable working default; a line that removes options, narrows a dial or
  defers a capability waits for his answer (list it, as in the
  [limiting lines review](../audits/LIMITING_LINES_REVIEW_2026-11-10.md)).
- **Write constraints as default, dial and reason** (the in-world reason and
  cost), not never/always/only. No design line holds for every world. A world's
  stated absolutes, canon ones included, describe the ordinary case; exceptions
  can exist with an in-world reason and cost (2026-10-17). Balance is not forced; pushback
  needs an in-world agent with a reason. Sweep new docs for blanket claims before
  reporting. Do not call agent proposals "accepted"
  ([audit of 24 such slips](../DESIGN_DEFAULTS_AUDIT.md)).
- **Idea docs are palettes, not specs.** Tiers and tables are illustrative; pick
  what fits a given world and character at a given time.
- **Limits are adjectives** (how often, how much, how sure), set per world with a reason, rather than as a fixed "once". Weibao is essentially the only player: no anti-cheat or exploit
  hardening beyond save integrity (AD22, [limits](../ABUSE_AND_LIMITS.md#limits-are-adjectives)).
- **Many worlds are Weibao's own direction.** Raise sequencing as a practical
  risk, never as scope drift by earlier agents.
- **Repeated "more to consider" on one idea means expand it.** Each round finds
  a genuinely new angle and saves it in the owner; suggestions go in a separate
  short list, never as a reason to stop. Run the `more-to-consider` skill (Claude
  and Codex both have it) and save each round in the owning palette as ACT NOW
  (done), ACCOUNT FOR NOW and LATER/DELEGATE (with level, effort and done check).
  Full topic rounds with lanes use `topic-expansion-audit`; repeatable audits such
  as the [world core kit](../audits/WORLD_CORE_KIT_CORE_AUDIT.md) extend their
  root doc with a new round and never restart codes.
  Unattended waves of coordinated worker lanes ("make the most progress",
  "keep going while I sleep") use the shared `foundation-run` skill bound by the
  [foundation run playbook](../gm/FOUNDATION_RUN_PLAYBOOK.md).

## Scope

The one-realm/one-prestige first milestone is no longer a required gate
(2026-10-24, [direction](../USER_VISION.md#first-milestone-and-scope-check-2026-10-24)). Preserve
the broader vision in PROJECT.md: deeper existing systems, several progression
paths and mechanically distinct worlds.

Research and source rules (original worlds and book references, source-reading standing tasks, source acquisition tools, agent usage budget AU1-AU17; paid API passes go by batch with the shared text first, AU16; Luna and Haiku routed by measured fit, AU17): `.claude/rules/research-and-agents.md`. Read it before collecting books, running research passes, or spawning bulk readers; also see [agent usage rules](../AGENT_USAGE_RULES.md) and [source acquisition tools](../research/SOURCE_ACQUISITION_TOOLS.md).

Finish one playable slice before starting the next. A wave ends
at a checkpoint where Weibao can play it, not when a context or batch boundary
is reached.

## Verification

Runtime completion and pre-commit commands are `npm run build`, `npm test`,
`npm run check:arch` and `npm run check:rules`, at the stages assigned by AD36
below. `check:rule-behavior` is an optional focused route into existing tests,
not an additional universal gate. `npm test` already runs through the machine-wide
limiter (`scripts/slot_run.mjs`, one full suite at a time; files run slowest first, as many at once as the machine has free cores (at least 4, `YAIRPG_TEST_CONCURRENCY=N` sets it; `scripts/test_plan.mjs`); load above 12 delays the start at most 5 minutes, then it runs anyway; `YAIRPG_SLOT_MAX_LOAD=N` makes load a hard gate); never wrap it again
and use `npm run test:raw` only on a quiet machine. Docs-only changes use relevant document/link
checks; changes to the rules index or registered codes run `check:rules`.

Timeout-only failures in the native fixture files (`cast_*`, `place_acts`, `lotm_rites_live`,
`*_money_save`, and the like; risk R1, measured 2026-11-29) had two causes. First, each fixture
copied `src/` and `scripts/` (about 2,700 files) with the async `fs.promises.cp`, which took 40 to
55 s on a busy Windows machine where `cpSync` takes 3 s; fixtures now copy through
`copyFixtureTree` in `tests/helpers/fixture_fs.mjs`, so a new fixture uses it, never `cp`.
Second, `os.loadavg()` is always zero on Windows, so the slot gate, `concurrencyFor` and the merge
queue's timeout scale never saw other lanes' work; `scripts/host_load.mjs` supplies a sampled
busy-core count there. `YAIRPG_HOST_LOAD_SAMPLE=off` disables the sample. The native fixture
workers also use 195 to 224 s of CPU each against a 300 s deadline even alone, so on Windows
`scripts/test_suite.mjs` defaults the existing `YAIRPG_TIMEOUT_SCALE` dial to 2 (an explicit value
wins; assertions are unchanged). A timeout-only failure means check machine load first, then rerun
the file alone.

Follow [AD36: efficient rule verification](../RULES_INDEX.md#efficient-rule-verification-ad36).
A runtime slice is done only at [the six-line floor](../RULES_INDEX.md#definition-of-done-the-floor-ad43) (AD43, 2026-10-26); otherwise record it as "implemented, below floor".
Lean tests (2026-10-22, FRC69 2026-11-10): lanes and subagents run `npm run test:changed`
(the test files that import, name or walk what changed since the merge base, listed with
why) or their focused test file. A push runs `npm run gate:push` in a clean checkout of the
commit: the files the push reaches (slow tier included), plus check:flow when a player would
see the change; the full `npm test` runs at every wave close (`--full`) and for pushes that touch
what every test leans on (Weibao, 2026-11-16). `test:changed` leaves slow-tier (play-length) files to that gate unless their own
imports change. Write tests fast by default: one shared start per file, cloned per test;
no real waits; play-length files labelled slow; new files under the budget, which
`npm test` warns on and which only ratchets down (AD36 item 2). Organize tests by
system, not delivery wave, and delete or merge tests that only pinned a reworked
shape. Task records get one line per check (command, result, gaps).
Start each task record or lane brief from the [preflight card](../gm/PREFLIGHT_CARD.md).
Before implementation, choose relevant existing checks and a failure scenario
from the touched rules and consumers. Add or extend a regression for changed
behavior or a reproduced defect when it protects a meaningful invariant; avoid
duplicate assertions and tests of incidental implementation details. Run focused
checks while editing, then the existing required completion gates. Reuse passing
evidence only for unchanged relevant inputs; a full suite already covers its
focused subsets. Record commands, input identity, results and gaps in the existing
task record. Bound source reads and summarize successful output. For a noisy build, test or
proof, run the existing command to completion with stdout and stderr redirected
to a log. Record the command's own exit status, show a bounded excerpt, and read
the full failure area when needed. Retain a log cited by the receipt. Investigate
failures before retrying. This applies to lane briefs and handoffs too.

Before calling gameplay done: rebuild, then exercise the changed
behavior in a browser from a fresh test origin. When persistence changes, also
save, reload and import. Label anything not exercised as implemented-unverified
and add it to that wave's acceptance backlog. Do not claim a change works
based on the prebuilt bundle. To reach a state days into a life, boot a DEV world
fixture (`node scripts/fixture_browser.cjs <name>`, or `game_new {scenario}`) for
the setup only, then play the change and run save, reload and import from a fresh
origin; never for a feature that is the start of a life
([AD36 item 11](../RULES_INDEX.md#efficient-rule-verification-ad36)).

## Safety

Preserve upstream attribution and LICENSE. Keep user saves private and
untouched. Changes to persistence need a migration or an explicit
compatibility decision.

Use origin for the personal fork (public) and upstream for the original.
Inspect the working tree before editing and preserve unrelated changes.

Agent work stays in the background (Weibao, 2026-10-30, standing rule). Use the
built-in background browser for project work, implementation and checks; research
and user-specific work use the signed-in browser extension (2026-11-25). Never open
a visible window on his screen: the Tauri app runs hidden, and native computer
control needs his say-so first.

Finished tasks delete their extras (Weibao, 2026-11-14, standing rule): scratch
worktrees and their registration, build candidates, copied saves, temp and `work/`
folders, background processes and superseded app builds. Keep what a record cites,
the adopted build and one rollback; a failed run keeps its scratch until read. Stale
scratch from another task: check it is not cited or in use, then delete or name it
([direction](../gm/USER_VISION_LOG_2026-11.md#finished-tasks-delete-their-extras-2026-11-14)).
Every merge does this in the same step for the lanes it merged: worktree, branch once
in master, scratch and processes ([2026-11-16](../gm/USER_VISION_LOG_2026-11.md#each-merge-deletes-the-merged-lanes-extras-2026-11-16),
[procedure](../gm/SHARED_WORKTREE_PRACTICE.md#merge-before-dispatch)).

## Sealed secrets

Weibao plays the game too, so world secrets are sealed by default
([details](../worlds/WORLD_SECRETS_AND_DISCOVERY.md#sealed-secrets-standard-rule-2026-10-10)).
Agents read and write sealed files freely to design, implement and test
them. Do not show a secret's truth to Weibao in chat, reports, summaries,
indexes, commit messages or UI text outside its discovery route. Refer to
secrets by ID, route and status ("S2: Medicine route works"). Unseal only
when he asks for that secret or world. Public franchise twists are not
sealed; a changed or randomized truth is.

The gate is for play (Weibao, 2026-11-09: "The sealed secret gate is only during
gameplay, for developing, it shoudnt matter as much"). He has read Lord of the
Mysteries in its entirety, so its canon at any volume is open in development
chat, reports and tracked design docs. Default (proposal): a changed or
randomized truth still goes by ID in chat unless the development question needs
it or he asks. In play, what a character can see still follows what that
character knows. Raw book prose stays out of git either way.

## Source acquisition tools

Before searching for or acquiring any book, check the [library index](../research/LIBRARY_INDEX.md)
(prime books, the five TTKS titles, Calibre IDs, what is missing) and the
[Calibre](../research/CALIBRE_CATALOGUE.md) and
[Source Library](../research/SOURCE_LIBRARY_CATALOGUE.md) catalogues (regenerate: `python3 -I scripts/library_catalogue.py`). Name TTKS books by title, never "TTKS" alone. Before listing any gap or download wave, run `python3 -I scripts/library_coverage.py --series "<name>"`: a gap is an uncovered chapter range, not a missing volume number ([AR36b](../research/SOURCE_ACQUISITION_TOOLS.md)).

Start at [the shared tool registry](../TOOL_REGISTRY.md) or
`python3 scripts/toolsets.py list` for current REA/Ghidra, managed/Unity,
Discord, book, media and verification routes. Use `show` and scoped
`doctor --probe` before a launch; dated tool-fit reports are history, not
current installation authority. Launchers do not install, register or sign in.

Before collecting books or fanfiction, read
[source acquisition tools](../research/SOURCE_ACQUISITION_TOOLS.md). Discover
the existing `/Users/weiwei/code/lncrawl-polite` fork and project bridges before
writing another downloader. Reuse its polite transport; an upstream adapter or
a script with a delay is not automatically polite mode. Keep actual source,
capture, reading and gameplay verification separate. The shared rules here
apply to both Codex and Claude through CLAUDE.md's AGENTS.md import.

## Game MCP

The `yairpg-game` MCP (registry `game-mcp`, registered in `.mcp.json` and `.codex/config.toml`) plays the headless game.
When a limit blocks or slows you, call its `game_report_limit` once and keep going. Before extending the server, read
[the limits doc](../tools/GAME_MCP_LIMITS.md) and its ledger; repeated or work-stalling entries become tools there.

## Multi-agent work

Default future work to the primary checkout at
`/Users/weiwei/code/yet-another-idle-rpg` (AD41). A new chat or agent does not
itself require a worktree. Reuse an existing checkout when isolation is needed
for overlapping writers, clean verification/integration, or a user request;
record ownership and retire finished lanes through the
[primary-checkout procedure](../gm/SHARED_WORKTREE_PRACTICE.md#primary-checkout-default-2026-10-21).

For GM-role tasks, follow [the GM prompt](../GAME_MASTER_PROMPT.md)
and recover after a context restart from its refresh protocol and the task's
saved checkpoint. Check live files and running workers before resuming writes.
One writer per file area; hand off ownership explicitly. A context refresh
continues the authorized task and grants no new scope.

Several Claude and Codex sessions share this checkout and branch. Follow
[shared worktree practice](../gm/SHARED_WORKTREE_PRACTICE.md):

- Edit shared docs (USER_VISION, PROJECT, IDEA_INDEX) from disk in focused hunks.
  Run the zero-loss check before committing.
- Commit your own paths from a fresh HEAD with a guarded branch update.
  Stash, reset and force operations are prohibited in this shared checkout.
  Push waits for Weibao's yes. Omit the `Co-Authored-By` trailer.
- Merge finished, gate-passing lanes before dispatching a new wave, and check
  for same-day owner docs on the same topic.
- Detach long Codex runs in their own process group, record session IDs and
  PIDs, and stop processes by PID, group or port, never `pkill -f`.

## Reporting

Report what changed, how it was checked and any remaining playable acceptance
gate. Under AD42 a human gate is optional review, not a blocker; say
"agent-verified, not human-reviewed" instead. Setup alone is not implemented
gameplay.
