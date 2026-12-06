# Agent-written restrictions removed, 2026-12-06

Archive of wording removed from live rules on 2026-12-06. Reason for every entry:
agent-written restriction removed at Weibao's request (relayed by the orchestrator).
History only, never a rule source. No rule code was removed or reused. Items P2 to
P9 of the restriction audit; P1 and any change in AGENTS.md, CLAUDE.md or `.claude/`
sit outside this commit.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> When a change adds or rewrites player-facing text, its report lists each new string
> and what it says that the fill, number, position or colour on screen does not
> ([UR178](../UI_RULES.md)). A string with no answer moves to the hover or is cut.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Cite codes in task records and handoffs. The rulebooks below keep their own detail. Keep the index
> current in the same change: a new or changed rulebook updates its register and
> router rows, and a change to an AD decision updates that line. Lane
> briefs and task packets name the codes they apply. Shared guidance lives here and
> in the repo docs, not in one agent's private memory.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Lane briefs that touch UI link that file.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Runtime completion and pre-commit commands are `npm run build`, `npm test`,
> `npm run check:arch` and `npm run check:rules`, at the stages assigned by AD36
> below.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> A runtime slice is done only at [the six-line floor](../RULES_INDEX.md#definition-of-done-the-floor-ad43) (AD43, 2026-10-26); otherwise record it as "implemented, below floor".

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Start each task record or lane brief from the [preflight card](../gm/PREFLIGHT_CARD.md).

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Agent work stays in the background (Weibao, 2026-10-30, standing rule). Use the
> built-in background browser for project work, implementation and checks; research
> and user-specific work use the signed-in browser extension (2026-11-25). Never open
> a visible window on his screen: the Tauri app runs hidden, and native computer
> control needs his say-so first.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> ## Source acquisition tools
> 
> Before searching for or acquiring any book, check the [library index](../research/LIBRARY_INDEX.md)
> (prime books, the five TTKS titles, Calibre IDs, what is missing) and the
> [Calibre](../research/CALIBRE_CATALOGUE.md) and
> [Source Library](../research/SOURCE_LIBRARY_CATALOGUE.md) catalogues (regenerate: `python3 -I scripts/library_catalogue.py`). Name TTKS books by title, never "TTKS" alone. Before listing any gap or download wave, run `python3 -I scripts/library_coverage.py --series "<name>"`: a gap is an uncovered chapter range, not a missing volume number ([AR36b](../research/SOURCE_ACQUISITION_TOOLS.md)).
> 
> Start at [the shared tool registry](../TOOL_REGISTRY.md) or
> `python3 scripts/toolsets.py list` for current REA/Ghidra, managed/Unity,
> Discord, book, media and verification routes. Use `show` and scoped
> `doctor --probe` before a launch; dated tool-fit reports are history, not
> current installation authority. Launchers do not install, register or sign in.
> 
> Before collecting books or fanfiction, read
> [source acquisition tools](../research/SOURCE_ACQUISITION_TOOLS.md). Discover
> the existing `/Users/weiwei/code/lncrawl-polite` fork and project bridges before
> writing another downloader. Reuse its polite transport; an upstream adapter or
> a script with a delay is not automatically polite mode. Keep actual source,
> capture, reading and gameplay verification separate. The shared rules here
> apply to both Codex and Claude through CLAUDE.md's AGENTS.md import.

## docs/gm/AGENT_WORKFLOWS.md

Removed or replaced text:

> Several Claude and Codex sessions share this checkout and branch. Follow
> [shared worktree practice](../gm/SHARED_WORKTREE_PRACTICE.md):
> 
> - Edit shared docs (USER_VISION, PROJECT, IDEA_INDEX) from disk in focused hunks.
>   Run the zero-loss check before committing.

## docs/gm/PREFLIGHT_CARD.md

Removed or replaced text:

> One form for every task record, lane brief and task packet (O3, 2026-11-14,

## docs/gm/PREFLIGHT_CARD.md

Removed or replaced text:

> | Checks | `test:changed` or the focused file; `check:arch`, `check:rules`;

## docs/gm/PREFLIGHT_CARD.md

Removed or replaced text:

> | FLR6 Labelled | Highest review state and route kind | floor |

## docs/GROUND_RULES.md

Removed or replaced text:

> | FLR6 | **Labelled.** The receipt names the highest review state reached and the route kind. | WPR21, AD42 |

## docs/GROUND_RULES.md

Removed or replaced text:

> `check:arch` and `check:rules` at the stages AD36 names.

## docs/RULES_INDEX.md

Removed or replaced text:

> and a named review state ([floor](#definition-of-done-the-floor-ad43)).

## docs/RULES_INDEX.md

Removed or replaced text:

> | FLR6 Labelled | The receipt names the highest review state reached (drafted, source-spot-checked, rules-reconciled, built, browser-verified, director-accepted) and the route kind. | WPR21, IPC8, AD42 |

## docs/RULES_INDEX.md

Removed or replaced text:

> ## Aspects without a dedicated rulebook

## docs/gm/SHARED_WORKTREE_PRACTICE.md

Removed or replaced text:

> Applies to `docs/USER_VISION.md`, the direction log `docs/gm/USER_VISION_LOG_*.md`, `PROJECT.md`, `docs/IDEA_INDEX.md` and any
> other file several sessions append to. Approved by Weibao as O4, 2026-10-14.

## docs/UI_RULES.md

Removed or replaced text:

> **A word must say what the picture cannot.** Before a word goes on screen,

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU3 | **Budget a whole book once; keep exploratory work small.** An unspecified exploratory book task defaults to four generated-agent invocations and 48,000 source words across the tree. An explicit full-book request instead uses the finite source-sized plan in AU13: one pass over the entire available edition, planned short-lived readers, and a bounded repair reserve. It does not require repeated approval every 48,000 words. Default concurrency remains two generated agents across all levels. Count the pilot against N. Release finished worker capacity with supported host controls before another batch; completion is not permission to accumulate dormant managers. Helpers, delegated reviews, retries and successors consume the same planned invocation budget. General non-book delegation still defaults to two worker invocations unless otherwise budgeted. These are operational defaults, not token-price equivalents; AU7 still limits allowance/spending. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU5 | **Route extraction cheaply.** Default bounded chapter reading and source-fact extraction to GPT-6 Luna, low effort, when supported (the portable working agreement default); raise effort for a named thin or contradicted shard; use a currently available comparable lower-cost route on other hosts. In Claude sessions that route is haiku (2026-10-23): bounded readers, extraction, lookups and sweeps run on haiku, synthesis and code on sonnet; rerun a thin or contradicted shard on sonnet and say so. Verify availability. No silent fallback to a stronger model or higher effort. Keep cross-source synthesis with the existing coordinator; escalate a named unresolved difficulty, not the entire book. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU10 | **Bound the payload and the number of times it is carried.** Each fresh reader owns at most 12,000 source words, reduced when pilot-measured tokenization or host overhead requires it. Preassemble its full source payload offline; load it in one response when it fits, otherwise at most three measured pieces. Size tool output to fit the payload before loading; preflight counts/locators, not the full body. On truncation fetch only the omitted span, mark it unread until inspected and debit the repair reserve. Target total reader input context below 60,000 tokens; at 60,000 stop further raw loading and deliver/checkpoint. At 80,000 do not run another tool round; save/return the partial result within the reserved exit budget. These are conservative policy thresholds, not model context limits. Mandatory host instructions count. If context telemetry is unavailable, retain the source and response-count bounds, estimate overhead from the pilot, and do not assert a precise cap was enforced. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU13 | **Plan full coverage across one to three coordinating chats.** Default to one coordinator; use a second for synthesis or a third for a justified major boundary when needed and host-authorized. These are visible orchestration chats, not a promise that the raw book fits their context windows. Size internal reader contexts by source tokens/words, not chapter count. For W source words, start with N = ceil(W / 12,000) disjoint shards, adjusted for chapter boundaries and pilot-measured tokenization/host overhead. Reserve N reader invocations plus min(3, ceil(0.1 × N)) repair invocations, and explicitly count any necessary helper/integrator/successor slots. A larger shard count requires resizing this one declared plan, not silently repeating an exploratory tranche. Default source exposure is one complete pass plus at most three repair shards; name the exact repair spans. Delegated extractors replace an assigned reader slot/range rather than add another full read. No empty reader-manager tier. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU14 | **A reader is a short-lived extraction job, not a rolling chat.** Target one source-load round, one consolidated artifact-write round and a final return; use at most six model responses including the final return and any recovery. Preflight the source before launching; the response allowance is not permission for six full-context tool cycles. Check count/context before another call; reserve the final response for notes or an explicit partial/unread handoff. After delivery, retire the reader. A next shard starts with fresh bounded context, never a follow-up to that same reader. Fetch repair-only gaps with one reserved small job. If the host cannot supply a fresh reader route, checkpoint at the bound and disclose that limitation rather than continue a hundred-call reader. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU15 | **Carry continuity as evidence pointers, not accumulated prose.** Give each shard a capsule of at most 1,500 tokens with current identities/terms, prior claims relevant to the task, open questions and source locators. Cap the coordinator's working finding index at about 4,000 tokens, keeping detailed and superseded evidence on disk with stable IDs. These limits cover working summaries, not the private research archive. Readers label new, corroborated, contradicted or unresolved facts and preserve speaker, chronology and edition. Do not invent unseen causes to fill a summary gap. Resolve cross-shard contradictions with targeted retrieval, including earlier evidence that a later event changes. For nonlinear narrative retain occurrence versus revelation separately. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> | AU7 | **Stop at the first exhausted bound.** Stop expansion at the active plan's invocation/source/response limits, an explicit token ceiling or the observed allowance ceiling. With a trustworthy live meter, the default task ceiling is five percentage points of any reported included-usage window from its starting reading unless a larger finite ceiling is explicitly authorized; reserve room for in-flight work and check between waves. Shared-account changes are a conservative stop signal, not proof this task spent them. Without a meter use the finite AU3/AU13 plan and AU10/AU14 limits, and report unknown allowance. No paid/API fallback without explicit spending authority. |

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> `AU1-AU15 | edition/hash + W: ... | goal/topics: ... | prior read spans: ... | coordinator chats planned: 1 (target <=3) | shard manifest + N: ... | reader model/effort: ... | invocations: N + repair reserve + named helpers | concurrent max: 2 | source exposure ceiling: W + named repair spans | reader responses max: 6 | context target/stop: <60k / 80k | usage start/ceiling: ... | continuity index + artifact home: ... | next: first unread shard/pilot`
> 
> For the audited 434,016-word source, simple arithmetic gives 37 shards at 12,000 words, plus at most three repair invocations before any explicitly named helpers. This is an illustrative plan, not a new dispatch or a measured usage estimate. Actual chapter/token boundaries can increase N and must be reflected before dispatch. The whole book is budgeted once; 37 short internal jobs need not become 37 sidebar chats. One job loading its source once and writing its notes is different from four jobs each retaining 64 chapters for around 100 responses.

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> If the host supports a real token/response limit, set it as well. Otherwise source size, fresh-context boundaries and per-response counts are instruction-level controls. Compaction, caching and small final replies do not prove history was removed or quota was low. A final return cannot retroactively save the cost of dozens of earlier calls carrying the raw source. Subscription percentages must not be converted from raw tokens without supported measurements.

## docs/AGENT_USAGE_RULES.md

Removed or replaced text:

> a seventh reader response or a breached context/allowance limit triggers a checkpoint


## Direction audit, 2026-12-06 (demoted, not removed)

Original wording of rules demoted to "Proposed (agent), not enforced" under Weibao's
standing rule "Direction is mine". The rule text stays in place in each owner; this
section keeps the pre-demotion status wording. Table: [direction audit](DIRECTION_AUDIT_2026-12-06.md).

> docs/AGENT_USAGE_RULES.md AU7: "With a trustworthy live meter, the default task ceiling is five percentage points of any reported included-usage window from its starting reading unless a larger finite ceiling is explicitly authorized; reserve room for in-flight work and check between waves."

> PROJECT.md, Checkpoint for this run: "If two consecutive Goal cycles produce no such commit, stop and report the blocker."

> docs/UI_RULES.md UR82, UIV1, UIV2, UIV3, UIV4, UIV6 status marker: "*Proposed, in use as the default (CHOICES item 4, 2026-10-30).*"

> docs/RULES_INDEX.md UI rules row: "UR76–UR82 proposed, in use"; "Working default ... UIV1–UIV4, UIV6"; "UR76–UR82 and UIV1–UIV4, UIV6, UIV7 proposed, in use (CHOICES 4, 2026-10-30)".
