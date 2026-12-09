# Source walk workflow ideaboard, 2026-12-09

*Status: proposal by Claude (Opus), 2026-12-09. Nothing here is accepted direction or changes a rule. Implementation needs Weibao's separate yes. His words are quoted verbatim with typos kept; everything else is Claude's reading.*

## What he asked

> I am interested in creating a better workflow to work with implementing the source walk since the current way isnt the most optimal nor create the highest quality?

> Send a chat to work on ways to address and ideaboard ways to fix this?

Asked whether "source walk" means the protagonist walkthroughs or the book reading itself, he answered:

> Honestly, both, how to get more out of the harvest and then turning those harvest into playthourhgs in a optimal way

So the scope is the whole chain: reading the book (the harvest), then turning it into the lead-life developer routes (Klein first, Harry second).

## Summary

- **F1 · The order flipped.** On 11-02 he accepted mechanisms leading with book windows following. In practice the chapter window leads, and when a beat needs a missing mechanism it ships as told text. The Maynard zombie fight (ch172 P073) is the clearest case.
- **F2 · Slices retell the book.** Of the last eight Klein episodes (KJ3BJ to KJ3BQ, 90 acts), only KJ3BP charges a cost; the rest use fact, knowledge and relocate effects, with one item effect. Where measured, authored words roughly equal source words. Even the Clown advancement (KJ3BL) has no cost.
- **F3 · The harvest is an index nobody builds from.** LOTM volume 1 was fully read by batch, but builders read only the official text, each slice writes its own new summary of the same paragraphs, and the harvested options and not-taken rows reach no episode.
- **F4 · State is fragile.** Gates match exact prose strings, a gitignored pack was overwritten once, and two errata rounds fixed hundreds of text defects.
- **F5 · Nobody measures what a local gains.** He asked on 12-08 that each lead slice report it. No slice receipt read so far has that line. Two recent checkpoints ended with ordinary life half-stuck: KJ3BP had no usable exit, and after KJ3BQ Klein can travel but cannot reach a bed.

**Recommendation (Claude):** O2, run Klein's walk as capability runs with a verb ledger. This is not new: he started capability runs for Fang Yuan on 11-12, and the procedural core already proposes scenes as situation rows (PC77). The Klein walk never switched over. Trial it on the Maynard case (ch172 P073 to ch174 P059), which already shipped as told text, so the comparison is direct.

**His one decision:** should the next Klein slice be the O2 capability-run trial rather than another chapter window?

## 1. How it works today

Evidence comes from a Sonnet read of the plans, slice notes and private packs for KJ3BJ to KJ3BQ, spot-checked by Claude where marked ✓ (Claude counted effects for KJ3BK, BL, BM and BQ directly). Inferences are labeled.

| Stage | What happens | Owner |
|---|---|---|
| Harvest | Batch readers (Haiku, then Luna enrich) write private JSONL per shard: scenes with options, census, people, rules and texture rows. LOTM volume 1, ch1 to ch213, was reported fully read by 10-29. Wave 1 alone recorded 85 scenes, 641 census rows, 88 options and 69 not taken. | `READING_STATUS.md` ✓ |
| Beat selection | A per-slice source window note retells a paragraph run. KJ3BJ's note is 1,276 words over 4,548 source words. | `docs/research/LOTM_KJ3BJ_SOURCE_WINDOW_2026-12-05.md` ✓ |
| Mechanism check | A per-window audit maps beats to seams. KJ3BO marked the Requiem charm, the risen corpse and the Clown dodge "Missing". | `docs/research/LOTM_KJ3BO_MECHANISM_AUDIT_2026-12-05.md` ✓ |
| Content | A hand-written `build-episode.mjs` (about 500 lines) per slice reads the hash-pinned official text and emits acts into the private `cast.json`. The pack now holds about 1,630 acts and 198 scenes. | Private slice folders |
| Checks | Cast validation, player-text check, verify-diff, headless replay with save, reload, export and import, mount and private cast check. Recent slices replay twice, once per rent branch. | Slice notes |
| Receipt | `NOTES.md`, then rows in the 131 KB campaign plan, PROJECT, the weekend log and a checkpoint. | `LOTM_KLEIN_FULL_JOURNEY_PLAN.md` |

**Pace.** 69 lettered KJ3 slices from 11-01 to 12-08 reach ch174 P059 of volume 1's 213 chapters. Seven slices landed on 12-05 alone. Speed of chapter count is not the problem.

**The last eight episodes** (from `reviewed-episode.json`; words by Sonnet, effects for BK, BL, BM and BQ counted by Claude ✓):

| Slice | Acts | Authored words | Source words | Costs | Effect types |
|---|---|---|---|---|---|
| KJ3BQ | 11 | 1,641 | not measured | none | fact, knowledge, relocate |
| KJ3BP | 3 | 438 | 369 | spirituality on 2 acts | fact, knowledge |
| KJ3BO | 11 | 1,593 | 1,466 | none | fact, knowledge, relocate |
| KJ3BN | 13 | 2,069 | 2,021 | none | fact, knowledge, relocate |
| KJ3BM | 15 | not measured | not measured | none | fact, knowledge, relocate, one item |
| KJ3BL | 13 | not measured | not measured | none | fact, knowledge, one source |
| KJ3BK | 8 | not measured | not measured | none | fact, knowledge, relocate |
| KJ3BJ | 16 | 1,623 | not measured | none | fact, knowledge, relocate |

### Where quality is lost

**F1 · The order flipped (✓).** On 11-02 he was asked whether mechanism slices should lead with book windows following as their consumers:

> Yes, lead with them

Then, correcting the framing:

> NOt extactly proto23 style display, but just like, mechanisms fist, creating the protaginist's life so its as if they are playing their own life?

The KJ3BO audit found three missing mechanisms in the Maynard case. The 12-05 decision sheet recommended told text now, a fight once an encounter seam exists. The weekend log listed it as waiting on him. No typed answer from him was found in Claude transcripts from 12-05 to 12-08 (Codex sessions not fully searched); the 12-08 note that agents go ahead on their defaults may be what the slice relied on. KJ3BQ shipped on 12-08 as 11 told acts, with only facts, knowledge and relocation (`docs/representations/evidence/klein-p073-told-2026-12-08.md`). The fight was never built. Whatever the authority, the effect is that the window led and the mechanism was deferred, the reverse of the order he accepted.

**F2 · Slices retell the book (✓ for KJ3BQ, Sonnet count for the rest).** The table above shows authored text about the size of the source passage. The pack mostly turns paragraphs into buttons. This is the "very word dense and not gamepaly freedom dense" he saw on 12-08. The vision alignment audit measured 553 to 3,174 words on first screens with at most about 19 in-world acts (`docs/audits/VISION_ALIGNMENT_2026-12-08.md` F5 ✓).

**F3 · The harvest is an index nobody builds from (✓).** On 10-28 he accepted the agents' proposal that Haiku records the index and the implementer reads the cited source paragraphs, answering "Sounds good, save idea accordingly, Build it". So reading the cited paragraphs is his design, not waste. What is lost is everything else the harvest holds:

- Builders for KJ3BJ to KJ3BQ reference only the official text (Sonnet grep).
- Each slice writes a new prose summary of the same paragraphs instead of extending shared records.
- The harvested options and not-taken rows are the raw material for play freedom. No recent episode offers an alternative to the canon act.

**F4 · Fragile state (Sonnet, two ✓).**

- KJ3BQ's first act gates on an exact prose string from the previous slice.
- On 11-16 a rebuild of the gitignored pack dropped every episode install (551 acts instead of 1,532). It was restored on 11-24 by replaying 13 installs (`private_packs/lotm-cast/RESTORE_2026-11-24.md` ✓).
- Errata rounds fixed 35 authoring asides in player text, 452 doubled place-act descriptions and a misspelled name.

**F5 · Half-stuck ends and no local line (✓).** A probe found the KJ3BP checkpoint had no usable normal exit. After KJ3BQ the duty room offers journeys, but it has no bed and no journey reaches the Moretti flat, so sleep is reachable only through episode acts (`klein-p073-told-2026-12-08.md`, Open). On 12-08 he chose to have each lead slice report both chapters reached and what an ordinary local can now do. None of the slice receipts read here has the second line (Sonnet; inference that none exists elsewhere).

## 2. Blank slate: an ideal workflow from his words

Drafted before diffing against today's process and revised once after the evidence came in. The left column is his words. The right column is Claude's reading of what they ask of a workflow. Most of his lines are questions, so the readings are proposals, not rules.

| His words | Claude's reading |
|---|---|
| "It can record things, everytihing, but then we can consider gaps ourselves after that for implementation into the game to create a full playthough of a world?" (10-28) | Read once, record everything, then find gaps from the records. |
| "so its as if the main character themselves can reproduce their own actions through the interface of our game?" (10-28) | A good test of a walked beat is whether the lead can do it through game actions. |
| "The world playtrhough plans is primarily dev build through to flesh out the world and cover all the gaps, since everythign the protaginsts has to be in contact with will be implmented for the normal and alternative playtrhoughs?" (11-03) | What the lead touches gets built so other lives can use it. |
| "Yes, lead with them" (11-02, on mechanism slices leading book windows) | Mechanisms lead; windows consume them. This one is an accepted answer. |
| "For OOP I notice it is very word dense and not gamepaly freedom dense, but it is understandable for a protaginst walkthrough but then maybe we are losing sight of the main reaon we did those?" (12-08) | Count choices and actions added alongside chapters. |
| "we can retroactive adjsut the system so that the numbers match up in the lore? so like top down design, abstact thigs from lore to make it fit our system/we can build our system" (11-03) | The harvest should keep lore numbers (prices, wages, durations) where builders can find them. |
| "Investigation isnt a high priortyperhaps, most important stuff is improviing proto23 style gameplay and stuff" (11-02) | Lean toward functional play loops. His "perhaps" keeps this a lean, not a ban. |

The ideal from those alone:

1. **Harvest once, in a form builders use.** Readers record people, places, items, prices, durations, rules, options and the lead's actions, with locators.
2. **Find gaps from the records.** Compare what the lead does across a stretch of book against what the game can already do.
3. **Build mechanisms first.** Each slice adds or deepens actions any seat can use; canon beats become data that calls them.
4. **Walk to check.** The lead replays the chapter through the game. A beat that cannot be played becomes a named gap rather than told text, unless it is told by nature (a dream, testimony, a revelation).
5. **Read the paragraphs for detail**, as he accepted on 10-28.
6. **Report both** chapters reached and what a local can now do, with the clip from D3.

## 3. Diff: ideal against today

| Ideal step | Today | Gap |
|---|---|---|
| 1. Harvest once, usable | Harvest done for volume 1; builders use it as a locator only | Rows not shaped for building; options unused; summaries rewritten per slice |
| 2. Gaps from records | Gaps found per window, after the window is chosen | Recurring needs (charms, divination, fights from an act) are rediscovered one window at a time |
| 3. Mechanisms first | Window first; missing mechanism ships as told text | The accepted 11-02 order is inverted |
| 4. Walk to check | Walk is authoring; a headless replay checks the acts run | No check that a beat is playable as a choice |
| 5. Paragraphs for detail | Done, and done well (hash-pinned text, misreads caught) | Keep |
| 6. Report both | Chapters only | Local line missing |

What today does well and any option should keep: hash-pinned source text, verify-diff byte checks, save round trips under AD43, and the speed of the chapter machine itself.

## 4. Over-reading check on the walk process

Patterns P1 to P7 come from the vault's `99_Meta_Workflow/Over_Reading_Audit_2026-12-09.md`.

| Code | Where | What it became | His words | Pattern |
|---|---|---|---|---|
| W1 | `LEAD_LIFE_RULES.md:39`, slice coverage checks | The fidelity rule, that every event and feature happens, became one act per paragraph run, with paragraph coverage asserted in each build | His 10-29 fidelity direction, recorded with exact hours not required | P2, one reading made the only form |
| W2 | Q1 in `DECISION_SHEET_VISIBLE_ITEMS_2026-12-05.md`, shipped in KJ3BQ | An agent recommendation listed as waiting on him shipped as the default | No typed answer found; the 12-08 note that agents go ahead on their defaults may cover it | Possible P3, a question became a decision. Uncertain. |
| W3 | Campaign plan, PROJECT build order | Klein's full journey first plus contiguous arcs pushes each slice to continue from the last checkpoint, so a gap gets told text rather than a pause to build | Klein first and LOTM first are his. "Contiguous" is the agent plan's wording (`USER_VISION_LOG_2026-11.md:71`). | P6, a priority became a gate (provenance uncertain) |
| W4 | CLR lines in `LEAD_LIFE_RULES.md`, `RULES_INDEX.md:130` | A batched list of agent procedures (data probe, stop under half, brief classes) accepted with one word | "Sure" | P5, bulk yes. CLR1 restates his 10-28 line and stands. |
| W5 | Reader caps (12,000 words, six responses) in `.claude/rules/research-and-agents.md` | Hard reader limits | Agent-set. Already listed for removal in `docs/reviews/AGENT_RESTRICTIONS_REMOVED_2026-12-06.md`, which waits on him. | P5 |
| W6 | Twin rent-branch replays per slice | A per-slice test ritual | None found | Agent practice. Keep only if it catches bugs. |

## 5. Ideaboard

All five options are proposals by Claude. Each trial uses the Maynard case (ch172 P073 to ch174 P059), because it has a mechanism audit (KJ3BO) and a shipped told version (KJ3BQ) to compare against.

### O1 · Build or stop (low change)

- **Change.** Restore the 11-02 order with one default: when a window beat needs a missing mechanism that is not told by nature, the slice builds it or ends the window before it. Replace the prose source window with a short beat table that cites harvest row IDs.
- **Quality gain.** No more told text standing in for play; less retelling.
- **Cost.** Chapter count slows at every gap. The chapter is still the unit, so recurring needs are still found one at a time.
- **Smallest trial.** Rebuild the P073 zombie as a fight: an act-launched encounter plus the Clown agility row. Compare it with KJ3BQ's two told acts on choices offered and on whether anyone else can use the encounter seam.

### O2 · Capability runs with a verb ledger (capability is the unit)

What it reuses: the capability run he started on 11-12 ("Yeah lets do a capability run for Fang Yuan first, like actually acquiring, feeding and using a Gu. What do we already have for that and what do we still need to build?", as recorded in `docs/gm/USER_VISION_LOG_2026-11.md:1334`), described in `LEAD_LIFE_GUIDE.md` under Capability runs, and the procedural core's proposed situation rows for lead-life scenes (`PROCEDURAL_CORE.md` AV1, PC77: place, actors, pressure, workings on offer, canon result as a fixed point). O2 applies these to Klein rather than inventing a new pipeline.

- **Change.** Before building, a ledger lists what the lead does across a stretch of chapters as verbs, each with inputs, costs, results, the chapters that use it, its game status (built, fact only, missing) and which seats could use it. Slices build verbs ranked by beats unlocked and use by ordinary lives. The chapter walk follows as the consumer check and reports both counts.
- **Quality gain.** Mechanisms lead as he accepted. Recurring needs like charms, divination, Spirit Vision and fights from an act get built once and reach locals by design. Freedom density rises without a separate push.
- **Cost.** A ledger pass. A first version can likely come from existing scene and step rows by script at $0 (assumption: the private rows for ch165 to ch175 are intact; check first); a cleaner one may want a small batch pass that needs his go. Chapter count stalls for a slice or two while the first verbs land. The ledger can misclassify told-by-nature beats.
- **Smallest trial.** Build the ledger for ch165 to ch175 only, from existing rows, no spend. Mark how many of the 54 acts in the five episodes above are facts for a verb that recurs later. Build the top verb and replay the Maynard beats as Klein and as a Tingen local.

### O3 · Harvest as a world kit (harvest-side change)

- **Change.** Turn harvest rows into a classified, joined kit per book: people, places and links, items with prices, lore numbers as fixed points, routines, and options not taken. The Atlas and the game pack read the same private kit, and episodes cite kit IDs instead of prose facts.
- **Quality gain.** Gets far more from reading already paid for. (The Atlas system census maps only 456 of 55,131 rules rows in its first 14 worlds to system codes, a narrow measure of rules rows only.) An ordinary local gains Tingen's people, places and prices beyond Klein's path. Prose state tokens give way to kit IDs (F4).
- **Cost.** Schema and classification work: local scripts first, then a Haiku batch for ambiguous rows (estimate in the tens of cents per volume from past batch costs; each batch needs his go). The kit stays private and paraphrased because the repo is public. On its own it adds no play.
- **Smallest trial.** Classify the ch172 to ch174 census rows into kit entries: Maynard's house, Madam Sharon, the Requiem and Slumber charms, Holy Night Powder and its price, and the cemetery. Count how many KJ3BQ facts could have been kit references, and whether a local could then visit the cemetery or buy the powder.

### O4 · Two seats per window

- **Change.** Walk each window twice in one slice: as Klein, and as an ordinary local present at the same place and time, with Klein's beats as the canon course around them. This copies the Tingen tent dual view, where a local could witness, help or ignore, and a trust edge changed the next day's referral (`docs/research/LOTM_TENT_DUAL_POV_2026-11-25.md`).
- **Quality gain.** The local line he asked for gets measured every slice, and gaps show from the seat that matters most for later play.
- **Cost.** Roughly double the authoring. Some windows have no plausible local present.
- **Smallest trial.** A Maynard household servant or neighbour during the ch173 night: what can they do with today's pieces, and what single verb would most change that?

### O5 · Play the book to find the gaps (unusual)

- **Change.** No episode is written first. An agent plays Klein headlessly through the game MCP from the last checkpoint, using only the harvest's step rows as its intentions. Every step it cannot perform with existing actions becomes a gap ticket. Episodes shrink to canon timing and the NPC course, and gaps are built down before the next stretch is walked.
- **Quality gain.** It tests his 10-28 question literally: can the lead reproduce their own actions through the interface? Told text appears only where the agent truly cannot act. The gap list is derived, not authored.
- **Cost.** Headless play is slow, and the game MCP has known limits. Dreams and revelations still need told text. Its usefulness depends on enough verbs existing for it to try.
- **Smallest trial.** Feed the ch173 step rows to a game MCP run from the KJ3BP end checkpoint. Count steps playable versus not, and compare the gap list with KJ3BO's audit table.

## 6. More to consider

- **ACCOUNT FOR NOW · Told is sometimes right.** Dreams, testimony and revelations are told by nature. Any option needs a mark for those beats, or it will push fights into places the book has none.
- **ACCOUNT FOR NOW · The private pack is a single point of failure.** It is gitignored and was overwritten once (F4). O2 and O3 move logic into tracked, name-free `src/` and keep canon data in the pack, which reduces the risk. A private git history for the pack would remove it; that is a separate small task.
- **ACCOUNT FOR NOW · Both counts stay.** He chose on 12-08 to keep chapters reached and add the local line. Under O2 the chapter count will pause briefly; reporting both makes the pause visible rather than hidden.
- **LATER · Harry.** The same ledger applies to Harry's route, where the lesson, practice, application pattern already reads like verbs. Try Klein first.
- **LATER · W2 to W6.** The over-reading findings in section 4 are for his review. Nothing changes until he says so.

## 7. Recommendation and trial

**Recommend O2, capability runs with a verb ledger** (proposal by Claude). It fixes the root cause, which is the unit of work, instead of patching each gap. It reuses the capability-run method he already started for Fang Yuan, restores the order he accepted on 11-02, uses the harvest he paid for, and puts the 12-08 local line into the design. O4's second seat serves as its acceptance check.

**Trial, one stretch, no paid spend:**

1. Build a verb ledger for ch165 to ch175 from existing private rows by script.
2. Mark each of the 54 acts in the five episodes of section 1 as built verb, fact standing in for a verb, or told by nature.
3. Build the top recurring verb, likely charm use or a fight launched from an act, as name-free shared code.
4. Rebuild the Maynard case (ch172 P073 to ch174 P059) on it. Replay it as Klein and as a Tingen local, with save, reload, export and import, plus a clip.

**It works if** the rebuilt Maynard case offers real choices where KJ3BQ had told acts, a local can use the new verb outside Klein's story, and the ledger predicts at least one later chapter that the same verb unlocks.

**It fails if** most acts turn out told by nature, or the ledger costs more than the windows it replaces. In that case fall back to O1.

**Rejected, one line each:**

- **O1:** fixes gaps one at a time and keeps the chapter unit that caused the drift. It is the fallback.
- **O3:** the best harvest-side value, but it adds no play on its own. Its lore-number and kit fields can join O2's ledger later.
- **O4:** doubles authoring. Kept as O2's check, not a workflow of its own.
- **O5:** needs enough verbs to try and needs game MCP limits lifted. Worth running as O2's walk check once the first verbs land.

## Quote check

`provenance_sweep.py verify --refresh` on 2026-12-09 checked the quotes attributed to him; all but the two below verified. The two misses are his opening request, lines 7 and 9. Both match his message in the vault coordinating session's transcript word for word, checked by grep. The sweep's corpus filter misses that turn, likely because the message runs on into further paragraphs. His 11-12 capability-run line is quoted from the direction log; no transcript copy was found, so it rests on that log entry.
