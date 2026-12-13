# Books, World Atlas and playable lives

Codex, December 12, 2026. Weibao chose equal weight for the three outcomes below. Implementation choices and future comparisons are proposals unless separately decided.

**Give equal weight to three outcomes.** Discover what makes different books interesting in depth. Make the Atlas a place people want to explore and create in. Use those discoveries to expand what people can do in OOPS, then bring the results of play back to the readers. People and agents should be able to follow the same evidence in either direction.

## Where the goal comes from

| Evidence | What it changes |
| --- | --- |
| [October and November protagonist requests](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08) and [November 24 Atlas direction](../gm/USER_VISION_LOG_2026-11.md#standing-world-atlas-goal-2026-11-24) | Keep the walkthrough as a test of what someone can actually do. Compare the protagonist’s route, a changed decision and the opportunities available to an ordinary local. Content coverage and playable freedom are different measures. |
| December 11 conversation `3387da83-250b-4b0a-8a8f-74050493add2`, user turns at lines 2954, 3167 and 4496, alongside the [reader workflow](../research/BATCH_READING_WORKFLOW.md) | Work across genres and levels of detail. Follow ideas from evidence to design and questions from play back into reading. Preserve an authoring tool for people and a traceable exchange for agents. |
| December 12 conversation `01a26b96-d66b-7c22-acd3-4004bd9e36bd`, user turns at lines 84, 152 and 512, and [this correction](../gm/USER_VISION_LOG_2026-12.md#atlas-equal-goals) | Keep the World Atlas lettering. Spend technical ambition on what can be seen, changed and revisited. Canvas, the mask and the diary are examples. None defines the scope of the goal. |

## What changed locally

**December 13 · [Five-layer reconciliation](../research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md).** The December 12 proposal for a Reverend Insanity pilot has now run. Earlier inventory and credit scenarios below describe the pre-submission position. Use the newer receipt inventory for coverage.

**Reading depth.** A search now covers selected observations from scenes, people, rules, story and texture, including competing trial readings. Inspect a source and choose **Same passage** or **Same subject**. Exact locator and ID filters stay inside the chosen book. A passage can yield multiple readings of the same event. The desk and Classic now find all 545 LOTM and 194 Harry Potter scenes in the checked generation that had choices but no options. Uncertain alternatives stay uncertain. Local plan counts separate missing receipts, receipts without summary and summaries. Searchable observations are counted separately. Use **What has been read?** to inspect outputs or flag a gap even with zero matches. A cached summary cannot establish the provider's state.

**Exploration and creation.** Open `/studio` → Canvas → Mask & diary, or collect a result from Readings. Arrange and connect cards, zoom, follow a source, compare a later revision alongside the saved observation, or test the timing of a warning and change observer in the private loan. Export and import preserve the board. This trial has one authored rule. It cannot settle a source claim or give a live character knowledge. A personal link records the author's comparison.

**Play and return.** Open **From readings to OOPS**. A Beware of Chicken farmhand reading (`boc1c025_rules.jsonl`, line 6) led to an adaptation in Village. The [fresh replay](../representations/evidence/village-patrol-2026-12-12.json) earned a new local start after an older checkpoint failed to import. The failure's cause is unknown. Starting at 126 coins, both on-time routes finished at 184. Missing the patrol still allowed delivery and ended at 134. The three branches survived reload and file export/import. This exercised existing gameplay. No new game mechanic was added. The new playtest is attached locally to the existing Workbench report. Build `4f8fd4eb8c04` matches the new proof. The checkout’s older web bundle `1f7665a36599` differs.

In reverse, **Start from a life in OOPS** uses the native evidence register. Harry’s library route led to 42 matches for “library” in book two. A user can save one, return to the tested route or include its ID in a question. A thematic resemblance is insufficient evidence for an implementation claim. A gameplay proposal requires the source revision and file line to match a public record. A report, a playtest and a matching build each answer a different question.

**Reproduction and limits.** Checked a shared server and an isolated archive of the scoped changes with the local reader generation, retained files and Workbench data mounted. 1366 × 768 and 1920 × 1080 captures, board reload, source return, offline recovery, proposal and feedback checks are under `.local/canvas-goal/` (`proof5.log`, `tracked.log`, `new.log`). The shared inbox and dossier are separate uncommitted work. The isolated build exports a feedback packet when that inbox is absent. Live reader files, private handoffs, the local board and test profiles stay outside Git. No submission, installation or live save change.

### Reader questions people and agents can reopen

In Canvas, expand **Source**, choose **Flag for reader**, then **Export question**. From a search, use **What has been read?** and **Ask about missing evidence**. Keep these JSON files private. The [offline reviewer](../../scripts/atlas/review_canvas_feedback.mjs) accepts the exported file. It reads registered local outputs without sending anything or writing a plan.

```sh
node scripts/atlas/review_canvas_feedback.mjs path/to/reader-feedback.json
```

The reviewer checks the file hash, observation index, field, subject and line before returning a match. A changed file stays under review. Other observations at the same locator in the shard are candidates. The play comparison remains separate. A question about a search carries the selected book, pass, term and exact filters. It returns a count and the first page of retained observations.

Two browser exports were checked against the scoped build. Audrey's reaction at ¶64 recovered one texture note. The library question at book two, ch. 9 ¶56 recovered eleven nearby observations across four passes with `harry-library` as a personal comparison. The lunch and detention evidence suggests a scheduling question. The 15 and 30 minute activity costs come from OOPS. The reader has no basis here to give them canonical status.

Local implementation `e6e37825c` and the reader question follow-up passed 95 focused tests in the shared checkout. Architecture and rules checks passed. The shared docs check still reported 27 findings in other files, starting at `docs/research/BATCH_READING_WORKFLOW.md:77`. Browser and offline checks use `.local/canvas-goal/review.log`, `feedback-example-review.json`, `library-question-review.json` and `delivery.log`. Visual taste and the value of the next paid pass remain open.

### What would disprove progress

Repeat the same comparison with a held-out book and a different kind of activity. Can a person recover a missed decision or unresolved effect, make and reopen a useful comparison, and explain what a real player can change with a specific reason to revisit the reading? Count false joins, lost uncertainty and time to return alongside recovered facts and changed options. Try a simple passage view and a reverse search starting from a failed playthrough. A faster page may be the better default for reading. A missing mechanic is work for the game. A missing index entry is work for the Atlas. Request a targeted paid pass when source evidence is still missing and the answer matters.

## Original creator brief before implementation

The following observations describe the starting point on December 12. Suggested layouts, reader priorities and visualizations are design options.

**D1 · Give the Atlas a first useful page and a reason to come back.** Let someone open a person or object, collect a particular decision or consequence, compare it with another work and make a private version. Reopen at the last difference they were testing. Make that work with existing readings before expanding API coverage. The visual redesign and reader work can proceed together.

## What the first visit could look like

Keep the World Atlas lettering. At 1366 × 768 I would give the middle of the desk to one readable passage of paraphrase and its evidence. A narrow chapter margin carries the pixel lettering into ordinary use. A small illustration of the particular object can double as a control to follow its custody. Leave the index within reach. Let one search cover the current object and offer a clearly marked wider search. Keep Classic and its expert tools accessible. The current [desk](http://127.0.0.1:55071/studio) offers two search fields, eight scene entries, empty collection instructions, played lives and private replays before I collect anything. Classic adds two ranks of buttons above the editor. The skyline does little to help me choose.

**Proposed opening, author view**
**Audrey Hall’s study** · Thursday afternoon · The golden mask

| Passage | What happened | Evidence |
| --- | --- | --- |
| 236 ¶57 | Alger warns that repeated use changes the wearer. | Seller’s report · effect unsettled |
| 237 ¶64 | Audrey wants to try it. She leaves it unworn. | Shown · **Collect refusal** |
| 237 ¶74 | She holds the mask and payment while the formula is checked. | Shown · Follow custody |

Show **In OOPS** with the available play evidence or an explicit gap. No slogan. Keep the selected line in view when the second source opens alongside it. Replace the empty Workbench column with the active comparison once there is one. Default to the detail selected, such as a warning, even when money appears elsewhere in the scene. A person page can still answer where to meet them, what they do and who they know. On return lead with the draft title, changed assumption and last result. A missing source should leave the saved observation readable with a warning and an explicit way to compare a newer reading.

## Where the evidence went

**F1 · The earlier “source-only” description is too broad.** I checked the registered Chinese EPUB, volume 2 ch. 236–237. The batch follow-up (`BATCH_FOLLOWUP_2026-12-12.md`, shared checkout) correctly identifies the gap in the scene. Two other passes got the refusal. In `lotm2c237_people.jsonl` Audrey’s reaction explicitly declines the trial. In `lotm2c237_texture_other.jsonl` a note names her and the item at the same ¶64. These are two extractions of one observation. Both survive in the world snapshot. From [the full scene](http://127.0.0.1:55071/#world/lotm/reader-scenes/lr.lotm.main.223704) I opened [Audrey](http://127.0.0.1:55071/#world/lotm/things/lotm.person.audrey-hall), expanded Reactions and found it at position 166 of 727. Back returned to the scene. Her record offered no Collect control for that reaction.

**F2 · Even the recorded transaction disappears.** The merged scene `lr.lotm.main.223704` keeps curiosity as a motive, and payment at ¶74 as a choice with alternatives. In the snapshot it has `detail.choices` and empty `detail.options`. Classic shows the choice in full. Both [choice lists](../../prototypes/world-atlas/scene-choices.mjs) require options before search. “Hold payment until verification” returned no desk result. In generation `245812ab-3eb8-46d6-847c-d1031e3f5ab3`, filtering for nonempty choices and empty options found 545 LOTM and 194 Harry Potter scenes. The selector returned zero of those 739. Of these, 724 have at least two distinct alternative strings in a choice. These are candidate scenes, not a count of unique decisions or proof that each alternative was consciously rejected.

**F3 · The result can survive elsewhere and still be unusable.** The dossier (`reader-dossier.mjs`, shared checkout) loads census, rules and story rows. LOTM2 keeps 879 outcome observations across 767 ability groups. Luna’s `lotm2c235v17abl_rules.jsonl` preserves ¶56–57 as unsettled. “Partial” classifies the row. It establishes neither a failed trial nor a threshold. Keep question `1d85d84159da8e2b` open. A masked stranger, an appraisal and fear of an effect do not demonstrate repeat use of this item. Likewise, ch. 27 ¶7 reports delayed weakness after half an hour, with no measured magnitude.

**F4 · The other book exposes a different loss.** I checked the held English omnibus, book 2 ch. 13 and 17. Riddle describes growing control at ch. 17 ¶36. Destruction and disappearance are shown around ¶122, then Ginny stirs and speaks by ¶126. The first scene ends with an unconscious Ginny. Her later account and reaction matter. A person’s condition at one point makes a poor permanent trait. The next scene records Harry staying quiet in front of Ron in choices, while options include carrying Ginny and the untaken disclosure. One pin can lose part of a decision even when the scene makes the list.

**F5 · A real save and return.** In a disposable 1366 × 768 headless Chrome context I collected Alger’s offer `lr.lotm.main.223504` and the Chamber `lr.hp.main.201701`. The comparison opened on £3,000 and years at Hogwarts. The [editor](../../prototypes/world-atlas/scene-variants-view.mjs) offered 16 bases, including the inferred pirate alternative. The [pin](../../prototypes/world-atlas/scene-collection.mjs) keeps scene identity, generation, options, requirements and amounts. It omits outcomes, reactions and choices as distinct records. I saved **The sealed loan** on the offer, typed the refusal and warning into the note, reloaded, reopened by title, followed the exact diary record to its outcome and returned to the draft. This was a saved text variant. No mask simulation ran. The test profile was disposable.

## What to build and what could change the recommendation

**D2 · Make a statement collectable across views.** Preserve the edition, volume, passage, actor, item, time, evidence label and exact reader file or revision. The scene omits the book tag in its locator, so use the shard’s book identity. Join the two ¶64 readings as support for one event, with provenance for each. Suggest uncertain matches for review. Keep conflicting values and allow a corrected reading to be compared with the saved one. Let a single observation start a draft, with another source optional. Keep the existing exact-source links, conflict recovery and two special replay calculators.

**D3 · Make the private change do something.** For an original sealed loan, move the warning from before the offer to after it. Hold the object, deadline and people fixed. Before the offer a borrower who knows the risk can request a witnessed trial. After an uninformed trial they can ask for an examination, but an absent witness cannot report the trial. Compare the borrower’s and custodian’s records after reopening. The dialogue, timing, eligibility and results are invented. The experiment can work without deciding whether the seller was right. A live character learns from their own events. A separately earned game result can link back for author review without importing draft knowledge.

| Candidate | Same mask and diary task | What would favor it |
| --- | --- | --- |
| O1 · Repair the index and pins in place | Find the payment, collect the refusal from Reactions and select the diary outcome. Use the current editor and reopen by title. | Cheapest if finding related evidence and returning are already easy with those repairs. |
| O2 · Open on the subject and its changing history | Pick the refusal beside the warning, compare the later interruption, then change when the borrower knows. Return to the changed line. | Recommended for discovery and precision. Requires reliable identity across passes. |
| O3 · Start with an unfinished invention | Open the loan with an empty “What would make someone decline?” line. Find the two books from that line and keep the invention visible. | Strongest for someone arriving with an idea. Risks steering evidence toward a preselected answer. Offer a search for counterexamples. |

**T1 · Decision test.** Give all three versions the same corrected evidence. At laptop size, start cold with “Why did Audrey decline, and what actually ended the diary’s effect?” Counterbalance a second task starting with the loan. Time to first relevant collect, count manual transcriptions and check whether source, inference, warning and invention remain distinguishable after closing, reopening and following a source. Try one unavailable snapshot. Aim for both facts in two minutes, no retyping and correct recovery. Keep O1 if it matches O2 on both tasks. Prefer O3 for returning creators if it produces a defensible draft faster without more false claims. The existing route failed before the first direct refusal pin. The candidates have not been usability tested.

## Reading investment

**D4 · Finish using the collected work.** I rechecked local plan files, receipt hashes, summaries and output coverage using the existing batch audit without rewriting its reports. No provider lookup. The later collection results (`READER_REDESIGN_PROPOSAL.md`, shared checkout) supersede that proposal’s opening.

| Local record | What it establishes |
| --- | --- |
| oa1211 | 33 pending run files, 843 plans, 17,348 distinct targets. One inherited partial, 17,347 missing. No matching local request, receipt, estimate or summary. $576.66 is a proposed cap. |
| Earlier ab1211 rules pair | Dry requests and estimates, no matching local receipts or summaries. |
| Three submitted 1.7 ab1211 batches | Collected summaries record $0.4979 and 30 successes. Luna rules 10/10 usable, Luna story 10/10, Terra rules 9/10. Terra c235 hit the token limit on ch. 235–236. Repairing it would not cover ch. 237. |

Route **Flag** to the earliest loss. A shown reaction missing in the desk tests indexing and collection. A scene missing a deliberate refusal tests scene extraction. An unresolved seller claim calls for later same-item evidence. Turn those into separate checks for the next reader, including a case where silence conveys no choice. Preview the exact pass and shard before proposing a paid fix. The queue (`feedback_queue.mjs`, shared checkout) lists prefixes separately from its broader book command. Compare models by recoverable decisions, false claims and review time on held-out passages. The single model-made recall key cannot decide that.

If fresh coverage is desired, the RI8 ch. 704–706 proposal (`BATCH_FOLLOWUP_2026-12-12.md`, shared checkout) offers a different test. Can the reader recover why the negotiator challenges a 40% substitute and obtains the 70% recipe? Check census first, then scenes against the updated glossary. Broader reading and a Terra parity rerun can wait for that evidence and separate spending approval.

## Representations worth trying

**D5 · Match the display to the question.** Put a dated custody and knowledge strip beside the mask. Give relationships direction, a reason and an as-of point. Derive a Canvas from the same evidence when several people’s options branch or rejoin. Keep exact values and brief prose on a person’s sheet. [ATQ6](WORLD_ATLAS_ROADMAP_2026-12-10.md#card-look-ideaboard-seed-his-open-questions) keeps radar, layered cards and effects open. Compare radar with aligned values on known common scales, leave unknowns blank, and ask which makes the next choice easier to predict.

For abilities show the current holder, target, condition, cost, tell, interruption and residue where known. Keep learning and practice history accessible. Take persistence from the [bending reference](https://www.youtube.com/watch?v=863RiE3EwVM&t=511s), using the existing frame review (`PROCEDURAL_ABILITIES_AND_LIVING_ATLAS_2026-12-12.md`, shared checkout) and material proposal (`MATERIAL_BENDING_2026-12-12.md`, shared checkout). Move the same clay wet and dry, then let another actor try the changed crossing. Test a small spatial view if text leaves the obstruction hard to predict. Training agents and a full physics engine answer different questions.

## Canvas and “technically extravagant”

Weibao raised both together on December 12. Codex proposal, same day. I would bring [ATR10](WORLD_ATLAS_ROADMAP_2026-12-10.md#cards-stat-sheets-a-canvas-and-slides-proposal) forward as a candidate for the main creator workspace. The earlier one-year placement was a suggestion. The existing [canvas](../../prototypes/world-atlas/canvas.mjs) handles navigation and inspection of supplied layouts. A persistent board that people can compose, connect and experiment on is a separate capability.

**D6 · Open close enough to read.** Start on the study at ¶64. Zoom out one step and the page becomes one moment on a thread of custody through the chapter. Pull the diary beside it from search. Fold both histories at the moment someone learns the danger, even though the books use different clocks. Keep user-placed cards fixed while nearby links expand. Zoom back into the same sentence. Save framing, selected passage, notes and the comparison point with the board. A focused reading view and a guided sequence of saved views can use the same material.

**D7 · Make the ambitious interaction visible.** In a separate private branch, drag the warning past the loan. Let the old sequence remain faintly visible while the changed options light up in order. Scrub backward or switch observer to see why the witness has nothing to report. Freehand links are author annotations. A consequence needs a rule, and absent rules leave a visible question. A new reader result can offer evidence beside that question without rewriting the experiment.

**T2 · Compare against the simpler page.** Can someone align two events in different books, change one assumption, explain which person learns what and return to the exact passage without losing the comparison? If the board wins on that task but slows ordinary reading, open directly into the page for reading and preserve the board for creating. Try the same route with motion reduced. A paid reader adds value when it answers a real gap on the board.
