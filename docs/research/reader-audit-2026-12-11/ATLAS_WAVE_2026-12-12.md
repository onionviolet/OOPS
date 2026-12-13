# December 12 batch reading and Atlas check

**December 13 update.** See [the five-layer results and current authorization](FIVE_LAYERS_2026-12-13.md). The $70 preflight and small preview below describe the earlier run.

Codex, December 12, 2026. [Earlier audit](BATCH_FOLLOWUP_2026-12-12.md) · [Reader workflow](../BATCH_READING_WORKFLOW.md#reader-loop-top-down-and-bottom-up-2026-12-11) · [Standing direction](../../gm/USER_VISION_LOG_2026-12.md#atlas-equal-goals)

## Live pilot

Weibao chose all three passes for the proposed OpenAI Batch pilot. The prompt offered a $0.04 cap per pass and $0.12 total. The $70 wider authorization below includes the pilot. The old LOTM 1.7 experiment already produced 29 usable shards from 30 for $0.4979. Its ten-shard comparison and single model-made reference give a reason to try more story reading and reserve expensive second opinions for unresolved questions. They do not establish a winner across books.

The new test is Reverend Insanity, book 8, chapters 704–706. The question is whether the reader can recover a difference in the quality of an offer, the knowledgeable party's challenge, the pressure created by delay and the resulting concession. The prompt deliberately omits the expected numbers and names. The checkpoint is ch. 706 ¶51–59. Check which person claims what, who benefits from waiting, and what actually changes hands. The two percentages refer to completeness. They do not give a chance of success or a price.

| Pass | Provider receipt | What to check |
| --- | --- | --- |
| Census | `batch_6b1dc9cbfc9c8190bc26182dec4ef624` | 132 distinct IDs, grade B, zero lint issues, seven of seven script candidates covered. The script candidates are a narrow check. |
| Scenes | `batch_6b1dcac0ac608190a9a971dbf8e146d0` | Seven scenes, grade B, zero lint issues. The offer, challenge and concession survive as actions and amounts. The challenge has no separate choice. |
| Story | `batch_6b1dcac1b8f481908a64a85441dba301` | Five contests, 28 clues, nine thread rows, five world layers and eight other rows. No lint issues. The decisive factor is information plus exposure. |

The census ran first. Rebuilding the two requests with the new glossary increased matches from 119 to 139 each. The Atlas now preserves individual negotiation moves, responses, reasons, stakes, costs and outcomes where the story reader recorded them. It also exposes located scene actions, amounts and motives. Existing observation positions stay stable for saved cards. Finding both accounts is a design aid. It does not give a game character prior knowledge.

## Which work actually needs API calls?

The local preflight before dispatch found 33 pending `oa1211` runs and 843 plans covering 17,348 distinct targets. None had a receipt or summary under that label. One older partial Shadow Slave census remains separate. The preflight describes local files. The submitted RI8 pilot uses new labels and supersedes its exact targets for planning.

The ten supposedly ready books had 1,033 open scene targets. The old readiness count checked filenames. The following check also considered source hashes, grades, contents and the glossary pattern used to build requests.

| Earlier state | Targets | Disposition |
| --- | ---: | --- |
| Missing census | 750 | One covered by the new RI8 pilot, 749 prepared separately |
| Grade C census | 77 | Diagnose the errors before using these as a glossary |
| Empty census despite grade B | 83 | Verify the original passage before any repair spend |
| Nonempty grade B from the earlier L lane | 123 | Include the exact matching filenames in new plans, leave the old files intact |

The revised plans include 14,219 existing rows across 53 Life Instance Game and 70 Wish Upon the Stars shards. The same inputs had 691 glossary matches before and 13,429 after enabling these specific names. Matches measure reuse, not correctness. Seven pairs of Beneath the Dragoneye Moons requests have a chapter with no paragraph data in the prepared split. The current profiles for Shadowrun and Cyberpunk favor rules and reference material. Leave their 755 narrative scene requests aside.

## Earlier dry run

The following dry runs use schema 1.7, an explicit question chosen by genre, separate book labels, at most 60 requests per batch, and a duplicate check against completed files and outstanding local receipts. The estimates use the repository's cached prices and 32,000 output tokens per request. Reservations use the maximum output setting with estimated input and round up by label. Neither figure verifies current account credit.

| Group | Batches | Requests | Estimate | Sum of caps |
| --- | ---: | ---: | ---: | ---: |
| Scenes with recovered glossaries | 6 | 123 | $1.0747 | $4.06 |
| Missing census in the first ten books | 20 | 749 | $6.5260 | $24.62 |
| Opening census for other books | 202 | 202 | $1.8112 | $8.08 |
| Total | 228 | 1,074 | $9.4119 | $36.76 |

Before authorization the [December credit plan](../BATCH_READING_WORKFLOW.md#credit-plan-proposal-2026-12-10-agent-proposal-not-a-go) proposed a $70 ceiling. That preview used narrower reservations. The running ledger below supersedes it. The $576.66 across the old manifests is their sum of caps. It is not an available balance. Follow-up scenes need a fresh glossary after each successful census. When a scene or clue is present but hard to find, fix its projection before commissioning a reread.

Local evidence is under `.local/atlas-wave-1212/`. The source-free inventory, prepared plan index and reservation preview are `ready.json`, `wider/index.json` and `wider/budget-preview.json`. The live pilot uses `run.json`, `driver.log`, and the private receipts keyed by the three registered `ri8_*_atlas1212_704.json` files. The five-part reading check in `ri8-negotiate.json` is a model-made reference. The paragraph check takes precedence over string matches.


## Overnight submissions and recovery, December 13 Central

Weibao approved “Yes, use up to $70 total across the wider run” through noon Central December 13. The coordinator reserves $0.05 per wider request, charges known usage from collector summaries with a rounding allowance, and holds caps on unpriced work. The $0.0120 estimated pilot cost includes $0.0036 census, $0.0053 scenes and $0.0031 story. The money figures use the repository price table. The provider invoice has not been checked.

The first 33 wider receipts cover all 33 worlds as of 00:38:19. The wider queue contains 8,505 candidate census requests and 7,873 scene requests before further filters. Those are possible requests, not paid work. The old manifests do not drive this run. The pilot is the only new story pass in this initial configuration. The first 125 wider returns cost an estimated $0.6310. Of those, 99 were grade B with zero lint findings, 17 were B with issues and nine were C. Twenty-six repair candidates remain unpaid. The Cyberpunk 2020 and POA1 opening censuses subsequently failed their quality checks. Dependent work is held.

The RI8 census upload lost its connection. The batch and file inventories showed only the three other initial submissions. The next attempt stopped during file upload before batch creation. After checking the remote inventory again, the coordinator collected by existing receipt and issued the missing RI8 batch once successfully, `batch_6b1e3d5b3cd88190a362d9a320f41cc9`. The original pilot shard is excluded. Uploads are serialized, collection can overlap and a failure with uncertain submission pauses the sender.

Run `node .local/atlas-wave-1212/progress.mjs` for local receipt hashes, unique targets, amounts and the runner check. The evolving ledger is `.local/atlas-wave-1212/campaign/ledger.json`, the event log is `.local/atlas-wave-1212/live.log`. Creating `.local/atlas-wave-1212/campaign/STOP` stops new submissions and allows collection to drain. The clock cutoff applies to submissions. A stopped process may leave submitted jobs that still need collection by receipt.

## What a story pass can and cannot see

The [story prompt](../../../scripts/lead_run/batch_lib.mjs#L213) captures local evidence. The [dossier](../../../prototypes/world-atlas/reader-dossier.mjs#L137) links payoffs to the earliest previous question or clue with a shared entity ID in the same book. Its world census helps trace first appearances for contests. It does not build a series-wide arc. The 10 LOTM2 story samples out of 135 shards have 41 payoffs and 37 candidate links. Thirteen point at the same question about a formula in chapter 1 paragraph 23. One of those later rows is about a career choice. All 81 thread IDs have one recorded step. Counts do not establish narrative continuity.

In RI8 chapter 704 paragraphs 4, 8 and 11, a protective act, an observer’s assumption and the narrator's correction are three different facts. The reader mistakenly describes the assumption as true in its payoff row. The dossier then pairs the correction with a separate change in the creature's body. This is a reading and matching error. There is no basis here for declaring a plot hole. In chapter 706 paragraphs 8 and 9 the unusual behavior and ensuing explanation do match. Both need to survive a better join, the first as a rejected candidate.

For a longer check, chapter 706 paragraph 59 ends with a partially complete recipe. Chapter 710 paragraph 19 and chapter 711 paragraph 62 distinguish acquiring it from choosing to develop it and being able to afford that. Chapter 705 paragraph 56 uses forty percent for a profit share, a useful false match. Keep passages in reading order, record the prediction available at that point, then expose the later evidence. Compare whose belief changed, what remains open and what the reader could reasonably anticipate. A continuity review should check the same subject, time, conditions, point of view and intervening changes before flagging a conflict. Missing chapters remain gaps. A private adaptation may try another outcome without changing the source or a character's knowledge.

Canvas showed 12 matches across two files after the first returns and kept that count after story files arrived. The cache now checks the file inventory. The same RI8 recipe search returns 24 matches across seven files. Collection and reload passed at 1366 and 1920 pixels. See `browser.log`, `sibling.log`, `verify.log` and `tests.log` in the evidence folder.

### A 93-chapter callback to test next

At chapter 745 paragraph 40, the search for a way to heal the crane is a delayed consequence. At chapter 797 paragraph 52, a discussion of trust deliberately uses this pair as the example. Compare the latter to chapter 704 paragraphs 11–16. This is a callback to a bond the narrator has already explained. An effective reader should distinguish that from a newly answered mystery. The decision example above also tests whether the index can preserve a deferred action.

The local `arc-check.mjs` checks nine source anchors and the existing proposed links. The source text and the ledger disagree on what the early observer knew. For a blind comparison I prepared four additional story requests, chapters 707–712, 743–745 and 797–799, without naming those answers in the prompt. `story-preview.json` is a dry run only, $0.037 estimated, $0.20 proposed cap within the original ceiling. A pass would recover both the deferred action and the callback, keep the local 706 explanation, reject the false body-change connection and leave the career choice separate from the formula. The samples cannot establish pacing or continuity across all intervening chapters.

For authoring, capture the reader's live question at the earlier paragraph before opening later evidence. Give a proposed link a type, two citations, who knows what at each end and an explanation of the change. Distinguish a recurring motif, a consequence, a callback and a resolved promise. Review scene order against in-world chronology and track reversals and quiet stretches across contiguous chapters before drawing conclusions about pacing. Only evidence available to the current character at the current time can inform play.
