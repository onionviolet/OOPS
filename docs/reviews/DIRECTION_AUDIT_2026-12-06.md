# Direction audit, 2026-12-06

Weibao's standing rule (relayed): "Direction is mine." A rule, gate, scope limit, removal or design direction binds only after his yes. This audit sampled RULES_INDEX (register, AD lines), UI_RULES (status and check columns), GROUND_RULES, AGENT_WORKFLOWS, VISION_DIGEST, WORLD_PASS_RULES, AGENT_USAGE_RULES, PROJECT.md and the agent-restriction archive. Earlier slices (P2 to P9, the 2026-11-24 weak-rules audit, RSR) had already cleaned most of it; the register's three status words and the "Never write accepted without his quote or an AD code" line mean most remaining rows carry a source. This pass changed only rows with no Weibao quote or dated decision that still read as in force. Original wording is archived in [AGENT_RESTRICTIONS_REMOVED_2026-12-06](AGENT_RESTRICTIONS_REMOVED_2026-12-06.md#direction-audit-2026-12-06-demoted-not-removed).

Actions: demoted = rewritten in place to "Proposed (agent, date), not enforced"; left = borderline, kept with the source; listed = enforced by a script, test or instruction file I may not edit.

| file:line | rule | evidence | action |
|---|---|---|---|
| docs/AGENT_USAGE_RULES.md:29 (AU7) | Default task ceiling of five percentage points of any included-usage window | The number has no Weibao quote. His USER_VISION_LOG_2026-10 entries set per-task ceilings himself (30%, 75%), so the ceiling is his to name per task | demoted (a named ceiling still applies; the five-point default is a proposal) |
| PROJECT.md:21 | Stop and report after two consecutive Goal cycles with no commit | Source is a row in docs/gm/ABSORB_2026-11-26.md ("Stop and resume"); no quote in USER_VISION | demoted |
| docs/UI_RULES.md:203 (UR82) | A system shows when a life has something attached (default, dial in the rule) | "Proposed, in use" via CHOICES item 4, an agent wave; packet says "awaiting Weibao" | demoted |
| docs/UI_RULES.md:204 (UIV1) | A disabled action shows its reason without hovering | Same CHOICES item 4 source; SUI5 (scenes) keeps its own source | demoted; enforcement listed below |
| docs/UI_RULES.md:187 (UIV2) | A newly reachable system says where it is | CHOICES item 4 | demoted |
| docs/UI_RULES.md:205 (UIV3) | One list for everything under way | CHOICES item 4 | demoted |
| docs/UI_RULES.md:206 (UIV4) | A preview matches commit | CHOICES item 4; SUI6 keeps scene-level source | demoted |
| docs/UI_RULES.md:207 (UIV6) | One look for known, guessed and unknown | CHOICES item 4 | demoted |
| docs/RULES_INDEX.md:85 | Register row for UR76 to UR82, UIV1 to UIV4, UIV6 listed "in use" and Working default | Follows the rows above; the register now lists UIV1 to UIV4, UIV6 as Proposal and drops "in use" | demoted |
| docs/UI_RULES.md:11 (checklist) | Small-fix checklist "Proposed, in use as the default" | A routing list that cites codes; adds no rule of its own | left (a pointer, not a rule) |
| docs/UI_RULES.md:186 (UR79) | One shape per kind of information | Status Working default via LLR46, Weibao's limiting-line answer | left |
| docs/UI_RULES.md:201 (UR80) | Lenses filter sealed or future facts in play | Sealed-secret safety rule; the register lists it as taken in by Weibao's sealed-secret direction | left (safety) |
| docs/UI_RULES.md:180 (UR3) | About seven routine entries in Local actions | Count already reworded 2026-11-24 with Weibao's yes to W4 into a dial; "about seven" came with UR1 to UR75 (his 2026-10-15 request for logical UI rules) | left |
| docs/UI_RULES.md:582 (UR163) | New boxes draw through the kit, own markup only where the kit lacks a form | Weibao asked for UI cohesion rules (2026-11-15, 2026-11-19); the ratchet number is the agent's | left; test listed below |
| docs/UI_RULES.md:595 (UR176) | Review beside a neighbour with the real font | Already marked P (process proposal), "Not built", reworded with his yes 2026-11-24 | left |
| docs/RULES_INDEX.md:47 | Gates that block: check ratchets, WPR18, WA45, WA53, WA67, ABR22, GTR27, SPR28 | Weibao, 2026-11-14, on RSR P1 to P5: "go ahead for all of them" (RULES_STATUS_RECONCILIATION_2026-11-14) | left |
| docs/WORLD_ABSORPTION_RULES.md:136 (WA53) | Row tests must assert their source window | Row text says "Proposed 2026-10-30 ... awaiting Weibao's yes"; the register accepts it as process under RSR P5 with his 2026-11-14 yes | left |
| docs/WORLD_ABSORPTION_RULES.md:113 (WA30) | Reader shard sizes and opened-locator counts | Register 5b adoption 2026-10-27 as adjustable working direction | left |
| docs/RULES_INDEX.md:396 (AD36 item 2) | Test budgets only ratchet down | FRC70 test-speed defaults, 2026-11-10; Weibao's 2026-11-16 yes covers the tiered gates, not this ratchet | left (borderline; says "defaults, each with its dial") |
| docs/GROUND_RULES.md:50 (Process block) | Haiku/sonnet/opus routing | Matches his global delegation rule in the working agreement | left |
| docs/gm/AGENT_WORKFLOWS.md:35 | PROJECT.md capped at 200 lines and shape-tested | An agent-set limit enforced by tests/project_md_shape.test.js | listed-not-edited |
| docs/gm/AGENT_WORKFLOWS.md:143 | Load above 12 delays a test start up to 5 minutes | Agent-set pacing in scripts/slot_run.mjs; his memory note says high load is fine | listed-not-edited |
| docs/VISION_DIGEST.md:56 | Held-out canon picks foundation waves | Cites a dated direction (2026-11-12) | left |

## Enforcement I may not edit

| file:line | what it enforces |
|---|---|
| scripts/check_feedback.mjs, scripts/check_flow.mjs, scripts/playtest/uiv1-probe.mjs | UIV1 (disabled reason visible) by game-driven check; UIV1 is now a proposal |
| tests/locked_control.test.js, tests/ui_components.test.js, tests/home_view.test.js | UIV-coded UI behavior tests |
| tests/ui_style_ratchet.test.js (`ownMarkup`) | UR163 own-markup count that is checked to fall (a ratchet with a reason in UR163) |
| tests/project_md_shape.test.js | PROJECT.md 200-line, 16,000-byte cap and no dated `##` headings |
| scripts/slot_run.mjs (`YAIRPG_SLOT_MAX_LOAD`) | Load-above-12 start delay |
| AGENTS.md and `.claude/` | Not opened; any agent-set gate there needs a separate pass |

## Counts

Demoted 9 rule rows or register cells (AU7, PROJECT.md checkpoint stop, UR82, UIV1, UIV2, UIV3, UIV4, UIV6, register row). Removed 0. Left 12. Listed-not-edited: 8 table rows (6 script or test files and 2 AGENT_WORKFLOWS lines), plus the note that AGENTS.md and .claude/ were not opened.
