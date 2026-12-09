# OOPS provenance review, 2026-12-08

Status: a proposal by Claude, dated 2026-12-08. **Answered the same day:** "accept all the defaults", his yes to the recommended defaults of D1 to D7, recorded in [USER_VISION](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08) and landed in their owners. The top-15 rows outside D1 to D7 stay recommendations, and ST1 to ST8 stay open.

His request:

> how to destroy prior preconventions and more? to not be held back by bad or things not written down by me?

Then: "run all of these".

**Inputs.** The vault provenance sweep labels 618 direction lines: 29 are his words, 8 his yes, 33 candidates and 548 no source. A blank-slate diff was written by a fresh agent from his words alone. Both are gitignored, at `plans/.local/provenance/oops.md` and `blank_slate_oops.md`. Each claim below was checked against [USER_VISION](../USER_VISION.md) and the [October](../gm/USER_VISION_LOG_2026-10.md) and [November](../gm/USER_VISION_LOG_2026-11.md) logs.

**Method.** Of the 548 no-source lines, 364 are path globs, headings or short fragments and were set aside. That left 184. A script then checked each of those for a link to a vision-log section containing his words: 48 had one and 15 carry a quote inline. The remaining 121 have no source found in this pass. They are ranked below, top 15 first.

The sweep misses some of his words. It labels his 11-26 "Keep OOPS a progression RPG with idle play" a candidate, not his words, because its harvest lacks that chat. So "no source" here means "not found", not "agent-made". For the same reason, the vault `verify` script reports most quotes in this doc as not found. Each of his quotes here was matched exactly (`grep -F`) in USER_VISION, the month logs or RULES_INDEX, except two from the harvest, which are marked.

## What the checks overturned

Several of the blank-slate claims do not survive the vision logs.

| Claim | Finding | Evidence |
| --- | --- | --- |
| The World Atlas misreads "atlas" as the skill | Mostly wrong. He set the development Atlas as a standing goal on 11-24: "I want to click someone and see who they are, what they do, where and when I can find them, who they know, and their linked scenes." Then: "make this a long standing goal and work on them accordingly". The 11-26 "making atlas actually reflect my vision?" could still mean either one (still-true item ST1). | [11-24 log](../gm/USER_VISION_LOG_2026-11.md#standing-world-atlas-goal-2026-11-24) |
| The 8 GB target has no source | Wrong. His 11-06 words: "Can we lower the requirements so it runs comfortably on older computers with 8GB RAM?" Making a physical 8 GB run a release precondition is agent framing (top item 4). | [11-06 log](../gm/USER_VISION_LOG_2026-11.md#comfortable-play-on-older-8-gb-computers-2026-11-06) |
| `v0.1.0` and the release scale have no source | Wrong. He wrote "we shoud get v0.1.0 once somethign truely playable is done" and "check feature scal per big update for yair, we should match or exceed that" (both 11-08). | [11-08 log](../gm/USER_VISION_LOG_2026-11.md#first-oops-version-and-retrospective-changelog-2026-11-08) |
| Tauri replaced Electron without his yes | Wrong. 11-06: "if wel will switch to tauri anyway, why not do it now and work out the kinks?" | [11-06 log](../gm/USER_VISION_LOG_2026-11.md#tauri-as-the-main-desktop-target-2026-11-06) |
| The wage-parking quote is missing | Wrong. "Wage and rent and stuff can be worked on accordingly in the future? We just need to absrtact a few levels?" is in the November log, and the sweep's `verify` passes my roadmap's quote. His 11-06 "we can make it really interesting" about livelihoods and dues pulls the other way (ST6). | November log |
| Optional human review contradicts his words | Half right. AD42 is his: "Human gate can be skipped" (10-25). His later asks pull against it: "can you show me this in game?" (11-14) and "Show me a short clip ... so I can take over" (12-07). That is decision D3. | [10-25 log](../gm/USER_VISION_LOG_2026-10.md#human-gates-can-be-skipped-2026-10-25) |
| "Idle stays the product" had no answer from him | Wrong as stated. 11-26: "Keep OOPS a progression RPG with idle play". The 12-06 density ask sits beside it (D2). | [11-26](../USER_VISION.md#nov-26-coordination-direction) |
| The reference-picture floor (UR177) is invented | Wrong source, right wording problem. He asked for the rule on 11-20, but called the picture "the target and can also be improved beyond the target". AGENTS.md says "floor" (top item 6). | [11-20 log](../gm/USER_VISION_LOG_2026-11.md#reference-pictures-are-the-floor-2026-11-20) |
| 1366×768 captures contradict him | Confirmed. From the harvest, 10-20: "we dont need to consider 1366x768, remove any rules that force that". | Harvest, 10-20 |
| "Luminous Gothic is the one look" is stale | Confirmed. 11-21: "baseline makes the most sense, can we use the dark palate of arkivia?", which built Graphite. My roadmap's parked line is fixed below. | [11-21 log](../gm/USER_VISION_LOG_2026-11.md#graphite-default-look-2026-11-21) |
| Rule volume runs against him | Partly. AD56 is his (11-10): "I like basically all the ideas that follow the core rules ... anything that limts those should run by me first". Later: "Whats iwth all the proposed rulebooks?" (11-15) and "make it so that no rules can be implemented and set as main direction willy nilly?" (12-06). That is top item 1. | [AD56](../RULES_INDEX.md), harvest 12-06 |

## Top 15 calls with no source in his words

These are taste and direction calls only. Engineering lessons backed by evidence stay out of scope: save gates, one writer per area, the source scan, verification order.

| # | Line | The call | Why it matters | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | `.claude/rules/*.md` (12 path rules), PROJECT.md "Thirteen proposed rulebooks" | "Code here follows X1 to Xn ... working defaults under AD56" pushes about 300 agent-written rulebook lines onto every touch of the matching code. | AD56 makes agent ideas that open possibilities into working defaults. Lines that limit possibilities were supposed to go to him first, and the rulebook volume is exactly what his 11-15 and 12-06 words question. | **Rewrite.** Path rules say "consult X for prior thinking". Keep a line as binding when it restates his words or an answer from his limiting-line rounds. Everything else becomes reference. |
| 2 | DESIGN.md:30, END_GOAL M1c | Capture before and after at 1366×768 and 1920×1080. | He removed 1366×768 on 10-20 and made 1920×1080 the default review on 11-24, keeping the smaller size for stress checks. | **Rewrite** to 1920×1080 primary, with 1280×800 as the stress check, his 11-24 wording. |
| 3 | USER_VISION.md:186 | Keep four earned old saves resumable, as a push gate. | His 11-07 words: "honestly, we can abandon past saves, since there is no other player, but the migrate on load could be a good long term idea". The cited "October request" is about extensible panels. | **Rewrite** as dev fixtures to keep when cheap, not a push gate (D6). |
| 4 | END_GOAL M4, PROJECT.md:53 | A physical 8 GB machine run must pass before M4 and `v0.1.0`. | The target is his; the hardware gate is not. It blocks the first release on hardware nobody has confirmed. | **Rewrite**: a measured memory and CPU budget gates the release, and the physical run happens when hardware is at hand (D4). |
| 5 | DESIGN.md:36 (DSG1) | "A dense, readable instrument panel you live in." | The Proto23 composition under it is his (UR12, 10-15). "Dense instrument panel" frames density as information, which his 12-06 "information dense, can we also make it more gameplay dense" pushes against. | **Rewrite** the headline to put choices first. Keep the Proto23 composition. |
| 6 | AGENTS.md:12 | "An attached reference picture is the visual floor". | His word was "target", with room to improve past it. A floor reads as a minimum to clear. | **Rewrite** "floor" to "target". |
| 7 | PROJECT.md:13 | "Prestige/rebirth, kept separate from travel and ascension." | No prestige line from him was found. His words are about continuing across lives: "separate history by default, with the old life paused" (10-15). | **Rewrite** in his terms: new-life continuation, death and heirs. Drop "prestige" unless he says it. |
| 8 | DESIGN.md:21 | Tingen Work & merit is the reference service screen. | An agent pick, and it sets the pattern for ordinary screens. The 12-08 alignment found the Tingen local's start is mostly "Report in". | **Keep as a proposal** and label it so. |
| 9 | DESIGN.md:79 (DSG19) | Every world answers six questions on screen. | An agent taste rule applied to every world. It is close to his "everything viewable without much scrolling", but it is not his. | **Keep as a proposal.** |
| 10 | END_GOAL M2 | An idle return of at least 8 game hours. | Agent metric. His standing direction asks for routines that progress while away, with no figure. | **Keep** as a test setting, not direction. |
| 11 | USER_VISION.md:245 | "Rules have three states and one brief form." | Process machinery stated inside his vision doc. AD32 under it is his. | **Rewrite**: move it to RULES_INDEX and leave a pointer, so USER_VISION holds his words. |
| 12 | DESIGN.md:25 | Body text 14 px, headings 16 px, metadata 12 px. | Agent defaults. On 11-24 he asked to see combat "at 1920x1080 with 21px text". That was a preview request, not a rule, so this is a question, not a contradiction. | **Keep**, and ask (ST8). |
| 13 | DESIGN.md:39 (DSG4) | CJK glyphs as compact subject tokens. | It traces to a glyph-map visual direction he raised in October, but the token rule itself is the agent's. | **Keep as a proposal.** |
| 14 | USER_VISION.md:212 | "Engine experiments precede game tie-in", written as standing. | His "No, engine first" (11-12) is real. On 12-08 he answered "Gotta have roadmap and progress on both?", so the line now overstates. | **Rewrite** with a dated pointer to the 12-08 answer. |
| 15 | My roadmap, S3 and B1 to B3 | "Ten timed minutes with Reports closed" and the three baselines. | My own metrics. He answered "None yet" on baselines. | **Keep** as report-only proposals. They already say so. |

<details>
<summary>The other 107 lines with no source found (click to open)</summary>

Coarse labels by script. "Direction or taste" here means a person should look; some of these are his words in a chat the sweep did not harvest.

| Line | Kind | Default | Text (first 150 characters) |
| --- | --- | --- | --- |
| docs/END_GOAL.md:3 | Navigation or doc structure | Keep | *Owner of where OOPS is heading and how the Codex lanes line up behind it. Set by the OOPS coordinator on 2026-11-26 from Weibao's words. Direction it |
| docs/END_GOAL.md:7 | Direction or taste | Review: no source found in this pass; treat as a proposal | > Keep OOPS a progression RPG with idle play |
| docs/END_GOAL.md:19 | Engineering or process | Keep (outside this review) | A milestone is done only when every done condition has a commit and a capture or replay from the normal game entry (the checkpoint rule / Status / |
| docs/END_GOAL.md:25 | Engineering or process | Keep (outside this review) | / M3 / **Ordinary and inherited starts are playable** / A local and an inherited start in two worlds reach a first ordinary day from the new-game scre |
| docs/END_GOAL.md:41 | Direction or taste | Review: no source found in this pass; treat as a proposal | A5 O7: Character Stats shows a life title from decaying activity scores. Counter-based titles and achievements keep their own awards. Older saves star |
| docs/END_GOAL.md:49 | Engineering or process | Keep (outside this review) | U4. Keeping a due Village watch kit shows the quoted debt first. The kernel settles the custody breach and Reports names the creditor and consequence. |
| docs/END_GOAL.md:55 | Direction or taste | Review: no source found in this pass; treat as a proposal | SM7. The Village elder offers backing under Growth after the first promotion. The offer waits, shows a 10-coin price and a two-kit obligation, then pa |
| docs/END_GOAL.md:63 | Engineering or process | Keep (outside this review) | - **R1 · Loop-neutral rules.** Mechanics settle through the kernel's quote, settle and receipt, with the same result whether time passes in one jump o |
| docs/END_GOAL.md:81 | Engineering or process | Keep (outside this review) | / **D · Verification** / M4 / Gate scripts, receipts / Idle-machine full suite and the installed-app replay of M1 routes. / |
| docs/END_GOAL.md:83 | Direction or taste | Review: no source found in this pass; treat as a proposal | Questions that wait for Weibao go to OPEN_QUESTIONS with a recommended default. |
| DESIGN.md:3 | Navigation or doc structure | Keep | Register status: Mixed. Each range's state (Accepted under AD32, Working default under AD56, or Proposal) is in the rules index register (2026-11-14). |
| DESIGN.md:7 | Direction or taste | Review: no source found in this pass; treat as a proposal | It says what the game should feel like, what every feature UI meets, and how |
| DESIGN.md:14 | Navigation or doc structure | Keep | that restates a UR or AD keeps that rule's status. Codes DSG1-DSG19 are new to this file. Every line is a default, a |
| DESIGN.md:23 | Navigation or doc structure | Keep | / Element / Default in the native game / |
| DESIGN.md:26 | Direction or taste | Review: no source found in this pass; treat as a proposal | / Spacing / Use the shared 2, 4, 6, 8, 12, 16 and 24 px steps at default size. Use `--ui-space-panel` for panel insets, steps 2 to 4 inside a row and  |
| DESIGN.md:46 | Direction or taste | Review: no source found in this pass; treat as a proposal | These checks do not promote an unaccepted proposal. The contract card (UR76, |
| DESIGN.md:53 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG8 / **Details one click away.** Apply UR9/UR43 for controller, Back/Esc, selection and reading position; UR74 owns shared meaning. / Hover may pr |
| DESIGN.md:54 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG9 / **An empty state that says how to fill it.** Apply UR32/UR52 for distinct empty and unknown states. / A world may keep a layer hidden until s |
| DESIGN.md:55 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG10 / **A reason on anything greyed.** Apply UIV1 (proposed) and standing SUI5 for inline/focus reasons, limited to observer knowledge. / How much |
| DESIGN.md:56 | Navigation or doc structure | Keep | / DSG11 / **One home per fact.** Each player-facing fact (a health total, a hit chance, a threat, how many opponents are left) has one owning place on |
| DESIGN.md:58 | Direction or taste | Review: no source found in this pass; treat as a proposal | Descriptions inside any of these follow UR70-UR75 (meaning first, numbers second). |
| DESIGN.md:70 | Navigation or doc structure | Keep | / Code / Layer / Default / Dial / Reason / |
| DESIGN.md:72 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG12 / **Flourish** / The page root already carries `data-world` (the world id, `native` for the frontier, written in `workspace_views.js`); beside |
| DESIGN.md:74 | Engineering or process | Keep (outside this review) | / DSG14 / **Vocabulary for types and damage** / Shared mechanism, per-world words: a world declares display names and glyphs for its harm types; undec |
| DESIGN.md:75 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG15 / **Progress form** / Progress shows in the world's own form (a sequence, a report card, a status window, a ledger or none); the LOTM ladder i |
| DESIGN.md:76 | Direction or taste | Review: no source found in this pass; treat as a proposal | / DSG16 / **Precedence** / Player Appearance > world flourish or skin > the default skin (Graphite, DSG2) (MDL12** / A world skin is a token pack keyed by the same `data-world` hook: frame, fill, line, ornament, glyph set, motion sig |
| DESIGN.md:83 | Engineering or process | Keep (outside this review) | Use the existing prose-first interface as the default. Before commitment, show the selected target, expected cost and time, and any reach limit, obstr |
| DESIGN.md:89 | Direction or taste | Review: no source found in this pass; treat as a proposal | **Current resolution: improve the Proto23-style functional interface first.** |
| DESIGN.md:108 | Navigation or doc structure | Keep | Round 22 |
| DESIGN.md:116 | Direction or taste | Review: no source found in this pass; treat as a proposal | **CA1 proposed default:** keep the scene/current task's choices first. Put common verbs such as Wait and available Rest/Sleep in a compact, consistent |
| DESIGN.md:118 | Direction or taste | Review: no source found in this pass; treat as a proposal | One wait target can have several known reasons, such as dawn and an appointment at the same time; show a single current quote or clearly grouped label |
| DESIGN.md:120 | Engineering or process | Keep (outside this review) | This does not move KJ2's buttons or create a global automation panel. CA2–CA5 automation uptake |
| DESIGN.md:128 | Navigation or doc structure | Keep | - Native equipment review and UI sequencing: UI audit round 26 | **Checkpoint for this run.** A slice is done when it has a commit and a capture or replay from the normal entry. *Proposed (agent, 2026-11-26), not en |
| PROJECT.md:27 | Engineering or process | Keep (outside this review) | **December delivery.** The Dec 3 milestone record owns the Atlas and integrated release candidate. The reconcile |
| PROJECT.md:31 | Direction or taste | Review: no source found in this pass; treat as a proposal | **Build order.** Procedural foundations, one part per slice, with canon as data over shared rules and normal-ent |
| PROJECT.md:33 | Direction or taste | Review: no source found in this pass; treat as a proposal | 1. **LOTM first through Klein’s full journey.** Klein’s developer playthrough implements the first novel opening to ending as contiguous playable arcs |
| PROJECT.md:35 | Direction or taste | Review: no source found in this pass; treat as a proposal | 3. **Book worlds and menus get the depth.** Frontier and Mistglass stay playable test beds with no new depth; bulk local-AI prose drafting remains lat |
| PROJECT.md:47 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **World Atlas and cheat catalogue.** Find a subject, rule or cheat from any desktop Atlas section, read its source and see what someone can play in  |
| PROJECT.md:51 | Engineering or process | Keep (outside this review) | - **Verification** follows AD36 for focused checks, push and wave close. |
| PROJECT.md:54 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Canon-first world order**: Harry Potter, D&D and the book worlds lead canon play, then anime/manga worlds (log entry keep their text in the log or its rulebook. The full dated list that use |
| PROJECT.md:70 | Direction or taste | Review: no source found in this pass; treat as a proposal | The first OOPS release, `v0.1.0`, waits for genuinely playable work at the scale of a major YAIR update | Branch state (2026-12-06): `origin/master` is `b6bf36aeb`. The full-width Knows restoration, Spirituality bar, recent research and UI-rule consolidati |
| PROJECT.md:82 | Navigation or doc structure | Keep | / Which rules apply to a task / agent entry point and its path routes. Use the rules index for design-rule questio |
| PROJECT.md:83 | Navigation or doc structure | Keep | / What Weibao asked for and why / vision digest first, then USER_VISION searched by heading rather tha |
| PROJECT.md:94 | Navigation or doc structure | Keep | - Link to the owner instead of restating it. One line per standing priority. |
| AGENTS.md:14 | Direction or taste | Review: no source found in this pass; treat as a proposal | For each touched code area, find the relevant rule with |
| AGENTS.md:16 | Navigation or doc structure | Keep | rules. Use the rules index for design-rule changes and |
| AGENTS.md:23 | Engineering or process | Keep (outside this review) | AD36 and the |
| AGENTS.md:50 | Engineering or process | Keep (outside this review) | Default to the primary checkout with one writer per area. For overlapping |
| AGENTS.md:61 | Engineering or process | Keep (outside this review) | play. Report what changed, the check evidence and any remaining gate. |
| .claude/rules/cross-world.md:12 | Rulebook pointer | Rewrite with item 1 | Code here follows cross-world rules XWR1–XWR28 (hubs, carry per crossing, authority per edge, time across worlds, local p |
| .claude/rules/items.md:21 | Rulebook pointer | Rewrite with item 1 | Code here follows item rules ITM1–ITM24 (items, inventory, storage, equipment, wear, unique items). ITM1–ITM23 are adjustable wo |
| .claude/rules/knowledge.md:18 | Rulebook pointer | Rewrite with item 1 | Code here follows knowledge rules KNW1–KNW26 (what characters know, research, rumours, appraisal, texts): working defaults  |
| .claude/rules/livelihoods.md:16 | Rulebook pointer | Rewrite with item 1 | Code here follows livelihood rules LVR1–LVR25 (farming, herds, fishing, foraging, hunting, mining, jobs): working defaults |
| .claude/rules/mind.md:12 | Rulebook pointer | Rewrite with item 1 | Code here follows mind rules MND1–MND22 (traits, mood, strain, loss of control, mind powers, identity): working defaults under A |
| .claude/rules/player-ui.md:25 | Engineering or process | Keep (outside this review) | - Follow AD36 and AD43 |
| .claude/rules/powers-that-act.md:15 | Rulebook pointer | Rewrite with item 1 | Code here follows powers that act rules AGT1–AGT20 (gods, faith, fate actors, patrons, authorities): working defaults |
| .claude/rules/relationships.md:15 | Rulebook pointer | Rewrite with item 1 | Code here follows relationship rules TIE1–TIE25 (ties, regard, memories of people, companions, kin, rivals, romance): wo |
| .claude/rules/research-and-agents.md:13 | Engineering or process | Keep (outside this review) | a requested direct adaptation. Do not block on a finalized favorite-book list. |
| .claude/rules/research-and-agents.md:14 | Engineering or process | Keep (outside this review) | Reading a supplied book in full is allowed; never modify the source library or | <!-- slip-ok: excerpt quoted from another file -->
| .claude/rules/research-and-agents.md:15 | Engineering or process | Keep (outside this review) | commit raw prose. Keep `docs/research/novels/` out of git. For a deep dive |
| .claude/rules/research-and-agents.md:29 | Engineering or process | Keep (outside this review) | inferred; do not rank sources or turn one source into a general rule. Standing |
| .claude/rules/research-and-agents.md:32 | Engineering or process | Keep (outside this review) | Weibao already owns, read-only, and repeat when his library, the queue or local |
| .claude/rules/research-and-agents.md:44 | Engineering or process | Keep (outside this review) | current installation authority. Launchers do not install, register or sign in. |
| .claude/rules/research-and-agents.md:54 | Engineering or process | Keep (outside this review) | a script with a delay is not automatically polite mode. Keep actual source, |
| .claude/rules/research-and-agents.md:61 | Engineering or process | Keep (outside this review) | AU1–AU17 / AD37. Paid API passes go by batch with the most shared text first (AU16, `scripts/label_runner.mjs`); Luna and Haiku are routed by measured |
| .claude/rules/research-and-agents.md:64 | Engineering or process | Keep (outside this review) | to three coordinating chats, and use fresh reader contexts: haiku first in |
| .claude/rules/research-and-agents.md:67 | Engineering or process | Keep (outside this review) | then retires; never feed it the next shard. Keep raw chapters out of coordinator | <!-- slip-ok: excerpt quoted from another file -->
| .claude/rules/research-and-agents.md:69 | Engineering or process | Keep (outside this review) | by default. The old four-reader cap applies to exploratory tasks, not full books. |
| .claude/rules/runtime-code.md:12 | Engineering or process | Keep (outside this review) | baseline reset with a named reason only when paying needs an unrelated |
| .claude/rules/sites-exploration.md:16 | Navigation or doc structure | Keep | ownership. Apply relevant rules to a selected slice; do not turn adjacent proposals |
| .claude/rules/sites-exploration.md:18 | Engineering or process | Keep (outside this review) | deferrals. Domain mechanics and new implementation still require their own scope. |
| .claude/rules/story.md:17 | Rulebook pointer | Rewrite with item 1 | Code here follows story rules STY1–STY34 (canon and divergence, fate levels, events, storyteller, decks, requests, windows, riv |
| .claude/rules/world-kinds.md:12 | Engineering or process | Keep (outside this review) | Code here follows world kind rules WKR1–WKR21: working defaults under AD56, adjustable; WKR19 stays a proposal (LLR31). A  |
| .claude/rules/world-passes.md:12 | Navigation or doc structure | Keep | owner file first; label every claim with evidence and a locator; review lane |
| .claude/rules/world-passes.md:14 | Navigation or doc structure | Keep | save in the repo owner doc before memory. Use haiku first for bounded readers in |
| docs/USER_VISION.md:23 | Direction or taste | Review: no source found in this pass; treat as a proposal | **Playable foundations first (2026-11-25).** Build a many-world progression RPG where the player can live as a protagonist, a minor character or an or |
| docs/USER_VISION.md:29 | Direction or taste | Review: no source found in this pass; treat as a proposal | **Working implementation proposal.** Build an ordinary course of events and allow the player's actions to change its causes. A book's account supplies |
| docs/USER_VISION.md:35 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **One underlying record**, with truth, observer knowledge and representations kept separate. Hidden properties are real and act whether or not anyon |
| docs/USER_VISION.md:42 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Lore numbers are fixed points** (AD49). Our systems are calibrated top down until they reproduce the lore's stated quantities, and the same determ |
| docs/USER_VISION.md:43 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Variance only fills what the source leaves unstated**, mainly to make parallel versions of a world differ; how much varies is a dial. Skills keep  |
| docs/USER_VISION.md:45 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Each world chooses its own version of each system and that system's UI**, with nuance; no world is the template. Progression is any lasting improv |
| docs/USER_VISION.md:57 | Engineering or process | Keep (outside this review) | - **Depth goes to the book worlds and the menus/UI** (LOTM, Harry Potter and the queued source worlds). Frontier and Mistglass stay playable test beds |
| docs/USER_VISION.md:58 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Canon-first order:** Harry Potter, D&D and the book worlds; anime/manga with deep systems (JJK, Bleach, Fate) join the high tier; Reincarnation Pa |
| docs/USER_VISION.md:71 | Engineering or process | Keep (outside this review) | - **Guided randomness is the default start**; full random and chosen starts are options gated by means. Frontier is an optional campaign; the intended |
| docs/USER_VISION.md:72 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Ordinary local starts** sit beside protagonist and already-employed starts: a random person can apply for work; someone who just died can be inher |
| docs/USER_VISION.md:73 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **One life follows one person; the journey continues across lives.** Memories and the base cheat carry over; other carryover depends on world and me |
| docs/USER_VISION.md:74 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Fresh-life continuation** starts a guided new life in a separate history; the old life pauses and return depends on means. One continuing self by  |
| docs/USER_VISION.md:77 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Cheats:** the base cheat is what makes the character beyond normal; other cheats (a ring spirit, a system) are separate things a world can offer.  |
| docs/USER_VISION.md:86 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **The canon run runs the canon way** unless external factors intervene. Since 2026-12-08 the lead seat is open: canon stays the default course, and  |
| docs/USER_VISION.md:160 | Direction or taste | Review: no source found in this pass; treat as a proposal | > For F2 is there a way so no need to signle a specific one? so that it is simply stacked bars and we can see the layer behind it as we take out the f |
| docs/USER_VISION.md:200 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Reserve OOPS `v0.1.0` for genuinely playable work.** It and future major feature updates should match or exceed the feature scope of a major YAIR  |
| docs/USER_VISION.md:214 | Navigation or doc structure | Keep | - **Held-out canon picks foundation waves.** Land the existing work by owner first. Then tune on named samples, score untouched canon for both outcome |
| docs/USER_VISION.md:219 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Standing World Atlas goal (2026-11-24).** Let me click a person, creature, place, item or other subject from the collected readings and explore wh |
| docs/USER_VISION.md:220 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **World rules and individual cheats.** Include the world's rules in the development Atlas. Flesh out the distinct cheats and all catalogue sections  |
| docs/USER_VISION.md:227 | Direction or taste | Review: no source found in this pass; treat as a proposal | - **Ahead sources, cross-checked (2026-11-10):** hold the source that runs furthest (often the web novel), keep a behind version when it adds somethin |
| docs/USER_VISION.md:254 | Direction or taste | Review: no source found in this pass; treat as a proposal | Selected requests, newest first, with anchors preserved for former headings. Each entry links to its full text in the log. |

</details>

## Decisions only he can make (ranked, at most 7)

These replace my roadmap's G1 to G11. Six of those gates existed because an agent queued them, so they are dropped here and agents go ahead on the recommended defaults:
- G2: which Klein beat
- G7: whether baselines become gates; he already said "None yet"
- G8: adopting the roadmap, which folds into D1 to D7
- G9: the decision-sheet story questions
- G10: OQ8, Living Steel Gu
- G11: the Dec 6 UI items

G1, the density pick, merges into D2.

| # | Decision | Recommended default | If he skips it |
| --- | --- | --- | --- |
| D1 | Do rulebook lines bind, or are they reference? (top item 1) | Reference, except lines that restate his words or his limiting-line answers. Path rules say "consult". | About 300 agent lines keep steering every code touch. |
| D2 | Idle frame plus gameplay density: is the shipped density work the right kind? | Keep "a progression RPG with idle play". Count density as in-world choices on the Day view, and treat the shipped pay, rent and eat rows as chores to trim. | Options 1 and 2 stand unreviewed, and the chore rows stay. |
| D3 | A short clip before slices stack up | Keep AD42 for correctness. Each play-track slice (S1, S4) ends with a clip he can watch or take over, and it waits for no review. | Work stays agent-verified, and he sees play when he asks. |
| D4 | `v0.1.0` scope, its hardware gate and the push | Release on his YAIR scale plus a measured memory budget. Run the physical 8 GB check when hardware is at hand. Ship S1 inside `v0.1.0`. Push on his yes. | M4 stays blocked on hardware and the release waits. |
| D5 | Wages and contacts for locals | No new wage mechanics. A local's second pursuit comes through existing verbs. | X3 stays parked. Codex's next rows stay blocked. |
| D6 | Old saves as a push gate | Drop the gate and keep the four saves as dev fixtures when cheap. | The push gate keeps holding work for saves he said can be abandoned. |
| D7 | Which world gets depth next, and whether "all the worlds" still holds | None until a Tingen local passes S1. Hogwarts after that. | The proposal order stands. |

## Still true?

Older words the current plan rests on. One line each, so he can answer yes, no or changed.

- **ST1** 11-26 "making atlas actually reflect my vision?": the in-game development Atlas, or the progress-atlas view of the project?
- **ST2** 10-07 and 10-08, "all the worlds" and "speedrunning the multiverse": still the end state? The plan has no observable moment of carrying power between worlds.
- **ST3** 10-23 "extend the first world first": is the first world the Village or Tingen?
- **ST4** 10-27, the Village loop first, with the Village as the variant world: still, or has Tingen taken that role?
- **ST5** 11-12 "No, engine first": superseded by 12-08 "progress on both"?
- **ST6** 11-03 "We just need to absrtact a few levels?" against 11-06 "Or would it add depth, allowying ownership and stuff and more? we can make it really interesting": is wage work a stop or a caution? The harvest cuts that line off, so the blank-slate "tax collectors" ending is unverified.
- **ST7** 10-25 "Human gate can be skipped": still, given "so I can take over" (12-07)?
- **ST8** 11-24 "1920x1080 with 21px text": should 21 px be the default text size at 1920×1080?

## Roadmap lines this changes

In my [roadmap proposal](ROADMAP_PROPOSAL_2026-12-08.md), nothing outside it edited:

1. **Fixed now:** the parked line "Luminous Gothic is the one look" now names Graphite, his 11-21 pick.
2. **Fixed now:** the decision-gates table points here, and D1 to D7 replace G1 to G11.
3. **S5a and the path to M4:** under D4's default, the physical 8 GB run stops gating M4.
4. **S1 and S4 judging lines:** add the clip under D3's default.
5. **A play-track moment for combat is missing.** It is his heaviest recent thread: the fight UI, the stacked bars (11-21, 12-07) and pausing when the guardian's shell breaks (12-07). Proposed: "pause a fight when the guardian's shell breaks, choose the next move, and see it land".
6. **The long term lacks a moment of crossing between worlds while carrying power (ST2), and a slot for death and continuation.**

END_GOAL edits this would need, if he approves (not made):
- M1c's sizes, per top item 2.
- M4's hardware condition, per D4.
- Line 70's "The idle game stays the product", which should quote his 11-26 words instead.
- The PROJECT.md prestige line, per top item 7.
