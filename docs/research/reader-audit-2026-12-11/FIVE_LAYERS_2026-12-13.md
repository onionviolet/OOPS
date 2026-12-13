# What the five readers add to OOPS

Codex, December 13, 2026. [Weibao's direction](../../gm/USER_VISION_LOG_2026-12.md#five-reading-layers) · [Roadmap](../../audits/ATLAS_TO_PLAY_2026-12-12.md#now-and-next) · [Initial findings and source checks](ATLAS_WAVE_2026-12-12.md). Local development work. Future gameplay and reading priorities below are proposals.

## December 13 result

At 02:10 Central the main wave had returned all 17,387 requests for 196 book and volume entries in 33 narrative worlds. Each entry has some material under all five lenses. The selection spans 7,810 input files and includes excerpts. It does not establish full-book coverage. Nine requests retained no notes. The independent provider check found all 429 registered batch IDs across the campaign and follow-ups and zero active batches in this API project.

| Local result | Count |
|---|---:|
| Choices and costs | 27,282 |
| People and beliefs | 27,504 |
| Setups and payoffs | 26,065 |
| Writing style | 27,652 |
| Continuity | 19,572 |
| Structurally matched observations | 128,075 |
| Held outside the original index | 397 |

The holds include 215 invalid citations, 176 possible copied passages, five missing pairs and one comparison that failed to span both selections. After the word-boundary check, five independent amendments and four selected repeated-line observations sit outside these totals. The campaign estimate of $40.49 includes earlier work and the 62 separate follow-up requests. The [grant display](https://platform.openai.com/settings/organization/billing/credit-grants) showed $41.26 expiring December 14 and $100 expiring December 25 at 02:06 Central while work was still in progress. Recheck those balances before the next allocation.

Start at [Cheng Ye’s message](http://127.0.0.1:55289/studio#canvas?book=ttks5&lens=relationships&q=c71p39). Select **More at Ch. 71 ¶39** for the older scene action that already identifies the recipient. The five-layer chapter windows missed the link. The earlier scene pass had one end. Checking all existing passes can spare another reading. **What has been read?** shows request counts as of the most recent local reconciliation. Use a layer tab to open a different reading. An exact paragraph filter stays in place until cleared. Use **Read in full** to bring another search result into the main pane.

The [chapter check](../../../scripts/lead_run/reading_drift.mjs) looks for distinctive words at the same paragraph number in a different chapter. It scanned 91,589 English-language observations in 2,475 multi-chapter selections. Forty notes carry provisional review marks in Atlas. The original responses remain intact. This limited check cannot catch every kind of misattribution. A [document shared with Anna](http://127.0.0.1:55289/studio#canvas?book=hwfwm4&lens=decisions&q=aw5-hwfwm4-window-143-decisions-7) appears at ch. 36 ¶122–128. Both original citations existed elsewhere. A [leadership change](http://127.0.0.1:55289/studio#canvas?book=dl2&lens=structure&q=aw5-dl2-window-100-structure-4) was a false alarm. Ch. 6 ¶31 describes the division of roles, while ch. 7 ¶31 supplies the outcome. The second citation stands.

The last 46 checks received selected passages, the proposed claim and a choice of valid IDs. They saw no answer key or previous citation labels. They recovered the document and the two-chapter example, found the relevant passages for the three initial corrections and identified the speaker reversal in Threadbare. They still attributed Audrey’s private decision to speech. A question containing that false premise can bias the result. A stronger comparison would identify each speech act before showing a disputed account to the reviewer. All 46 answers remain review material. Their estimated cost was $0.01703 against a $1.15 reservation.

Local evidence lives in `.local/atlas-wave-1212/`. See `brief/final-reconcile.log`, `brief/final-held.log`, `brief/final-drift.log`, `brief/flag.log`, `brief/desk2.log`, `brief/final-status.log` and `anchor/`. Running `review.mjs` refreshes the private report and writes only counts, edition identifiers and the timestamp to `.local/atlas-reading-coverage.json`. The Atlas can still read local evidence without that optional snapshot.

Before the two overlap amendments, the full reading and cross-world search passed at 1366 × 768 and 1920 × 1080. The search for “warning” found 371 results across 31 worlds in 196 editions. All 83 focused tests, architecture and rules passed. The documentation check still reports 27 findings outside this change, starting at BATCH_READING_WORKFLOW.md line 77. See `brief/search-final.log`, `brief/total.log` and `brief/docs.log`.

## The steward’s desk

[Compare recognition and restraint](http://127.0.0.1:55289/studio#canvas?compare=recognition). In *Reverend Insanity* ch. 1083 ¶38–39, the food for one Gu is ready. Another Gu must recognize the person using the method. Paragraphs 51–52 explain the missing light and the body requirement. Paragraph 54 defers the plan. The original reader’s last locator stopped at 51. Audrey, by comparison, can show the mask and chooses to leave it unworn. The reader inbox question `77cdf45d2b20a9fc` asks for the decision itself. The optional attribution instruction now requests evidence of the action as well as the constraint. Its effect on future output is unmeasured.

**Try the comparison.** Pick a passage in each book, choose **Collect both and keep pair**, then **Visit the Gu keeper**. From there, **Play this visit** opens an isolated game tab when the preview is running. Choose Play and Beginning. Try opening your notes or prepare the steward’s lesson. Export from the game. Back in Atlas, **Compare my game export** shows your actions and when you learned the path beside the selected replay. A malformed file leaves the prior comparison in place. Clear the visit or leave this view to forget it. The board keeps its own choices and positions for each versioned pair. The file stays in the browser and is excluded from board exports and questions. The file check covers a current keeper export and consistency of the field note. It cannot authenticate a save.

**Three continuations of the same visit.** The Insight Moth, lesson, recognition rules and costs are an existing original encounter in OOPS. The player can now see the moth’s answer beside the relevant action. The full history remains in the Gu tab. The earlier panel left a stale reason on some unlocked controls. They now drop that tooltip. The underlying game rules and game save format are unchanged.

| What you do | What happens at minute 20 | What survives |
|---|---|---|
| Keep the lesson | The moth helps the steward. Read the route in its light. | The field note is learned at 20. |
| Cancel before reading | The steward gets no light. The meal is still available. Show your own notes to recover. | The field note is learned at 20 through a different visitor. |
| Read by borrowed light at minute nine and cancel | The steward gets no light. You remember the route and retain the meal. | The note dated nine remains after cancellation. |

All three began with six petals at the same desk after feeding, spent two more on lesson preparation, reloaded and transferred the field note through the game’s Export and Import controls. At minute 70, all three had eight petals after a twenty-minute trip. A stock count alone would miss the different histories. [Recorded results](../../representations/evidence/gu-keeper-moth-2026-12-13.json) and [browser replay](../../../tests/gu_keeper_moth_browser.mjs) use an empty origin and the public start with test clock stepping. The separate live preview test used the running clock and the player's own notes, exported the result, compared it to a recorded visit, tried a damaged file and returned to the same passages. This comparison uses the original book as a question about access. The game supplies no evidence about the novel.

Local checks and captures are in `.local/atlas-wave-1212/moth/`. The [preview](http://127.0.0.1:57722/moth.html) uses a copy of the first ordinary visit. The local development server exposes preview links only when configured with `ATLAS_KEEPER_PORT` and/or `ATLAS_TINGEN_PORT` for the corresponding loopback servers. Use `check.log`, `live2.log`, `ordinary.log`, `compare5.log`, `clock3.log` and `focused3.log` for the checks. The keeper and Tingen comparisons ran at 1366 × 768 and 1920 × 1080. The recorded keeper build begins with `a6a347276423`. Tingen’s link serves the earlier verified `77f78c2a56b6` copy.

## What would one uneventful use tell you?

At 02:18 Central a [whole-word check](../../../scripts/lead_run/reading_layers.mjs) against the original requests found nine consecutive matching words in 128 of 176 possible overlaps. In 47 cases the old check counted an empty token from punctuation. In one case it matched part of a word. Eight words can still copy a passage. The 48 candidates need review before reuse. The collection records and original holds stay intact. Use `passageOverlap` on future returns to count nine whole words.

Two source checks produced fresh, separately attributed paraphrases. [Compare Audrey and Jessie](http://127.0.0.1:55289/studio#canvas?compare=exposure). Audrey repeats a warning about a cumulative cost. Jessie’s profile describes prolonged control. Repeated short uses may differ from a single long exposure. Keep total duration fixed in a private trial, vary the interruptions and check what persists. The source gives no safe threshold. Audrey’s original trial now has a visible review. A separate [wagon duty](http://127.0.0.1:55289/studio#canvas?book=twi&lens=relationships&q=checked-aw5-twi-window-186-relationships-2) poses a different problem. Can the party leave someone at the inn if a replacement covers their shift? Ceria’s stated reason at paragraph 121 and the joint refusal at 124 make this testable.

At 1366 × 768 and 1920 × 1080 the comparison restored the two observers at different steps after collection and reload. The original trial review and the wagon note appeared in the reading view. The ability note opened in the comparison. The local receipt review verified all five amendments against their held originals. See `brief/exposure.log`, `brief/review-boundary.log`, `brief/recovered-boundaries.json` and `brief/boundary.log`. All 84 focused checks, architecture and rules passed. The 27 documentation findings remain outside the change.

## What reached the listener?

Start with [the other end of a message](http://127.0.0.1:55289/studio#canvas?compare=echo). Pick the numbered passages independently. **What the text shows** and **What they know** give different answers. The sequence follows disclosure order. The second telling can describe the same moment. **Full reader notes** shows the model’s explanation, alternatives and separate source checks.

| Reading | What changes across the gap |
|---|---|
| Wasteland Border Inspector, ch. 69 ¶81–85 and ch. 71 ¶37–42 | Qin shortens a long warning. A colleague sees it. The later passage finally shows Cheng Ye reading it, smiling and continuing. Receipt, understanding and compliance are distinct. Neither five-layer window identified the full connection. |
| Shadow Slave 11, ch. 2772 ¶70–88 and ch. 2831 ¶79–105 | A memory stops mid-conversation. The introduction repeats from the other side 59 chapters later. This telling continues to the question and a puzzled answer. Treat one conversation as a strong interpretation. |
| [The Wandering Inn 9](http://127.0.0.1:55289/studio#canvas?compare=handoff), ch. 9 ¶530–540 and ch. 10 ¶191–212 | The guitar, food and handoff recur. The second telling supplies a reason to hurry. Counting two deliveries from two appearances could double a resource in play. |
| Threadbare 1, ch. 31 ¶66 and ch. 63 ¶61–62 | The same greeting occurs with different companions. The craft reader reversed who checked on whom. Both outputs stayed out of Atlas. |

**Play the difference.** Collect the message pair and follow Edwin. Choose **After a short warning**. At 09:28 he asks about the wait in both histories. One minute later only one worker has explained the queue. At 09:52 the author can see a tent arrival. The first worker learns at 09:54. The other worker learns at 10:05 about a 10:02 bakery arrival. **Question a reading from this moment** drafts an editable, local question for either book with the recorded comparison, time, viewpoint and exact note version. The private deadline stays on the board.

[Six continuations](../../representations/evidence/tingen-edwin-brief-2026-12-13.json) shared the same ordinary input as the earlier four. **Urge Edwin to go straight back** costs one minute. He considers a five-minute visit plausible. A worker who made the ordinary enquiry can explain the twenty-minute wait before 09:50. An introduction alone gives no firsthand knowledge of the queue. Existing saves without a short warning keep their previous behavior. The only new saved state uses the existing knowledge and completed action records. The short and detailed replies are original local writing.

All six continuations reloaded. Four early branches also passed game file export and import. The build starts with `77f78c2a56b6`. A second browser used the ordinary Play button and World Atlas without clock hooks. The first attempt missed the window while the clock advanced. Repeating from the unchanged save reached both choices, the reply and resume. The preview at [Municipal Square](http://127.0.0.1:58697/square.html) uses an isolated local origin while the server runs. This evidence covers one errand.

## Reader checks and repairs

The first comparison reused eight returned requests as controls. Rebuilding their upload payloads reproduced the logged hashes. Only the two choice-review instructions changed in the eight new requests. The model now allowed cumulative risk to remain open after one exposure and distinguished Harry withholding details from evidence of Ron’s ignorance. The relationship note still attributed a private thought to speech, and one private trial still assumed Ron would learn sooner. The eight returns produced 53 structurally valid notes at an estimated $0.01529. These remain evaluation material. Local questions `f53205ac44bfcf2f` and `2825da4ef7de018f` record the attribution misses. The optional attribution prompt now asks about speech, private thought and uncertainty in the trial. The subsequent citation check above tested both failure cases.

The local [repeated-line finder](../../../scripts/lead_run/reading_echoes.mjs) found 681 candidate pairs in 25 worlds across 194 scanned book and volume entries. It operates within editions. Matching words alone establish neither chronology nor a payoff. Eight targeted requests on four selected pairs cost an estimated $0.00480. Eight notes matched both endpoints. Six extra notes missed the required pair. Four selected results are available in Atlas. The two experiments each reserved $0.20 and sit outside the main wave totals.

At 02:02 Central the original ledger held 377 observations. Of 211 locator failures, 177 cited a paragraph beyond its chapter, 18 had malformed IDs and 16 named a chapter outside the input. Of 161 overlap flags, 44 need token-boundary review. Four pairs lacked both ends and one failed the cross-window check. Each original stays held. [Three separate corrections](http://127.0.0.1:55289/studio#canvas?compare=limits) use a fresh paraphrase and retain the origin ID and hash. Ziiipe’s private age appears in ch. 1 ¶53, Mat’s concern about seven slots in ch. 6 ¶114–117 and [the transport clue](http://127.0.0.1:55289/studio#canvas?book=wtc&lens=relationships&q=c9p100) in ch. 9 ¶94–100. The wrong chapter can be earlier or later. An existing paragraph number alone is a weak check.

Local files under `.local/atlas-wave-1212/` include `checks/`, `echo/`, `brief/held.json`, `brief/amended.json` and `coverage.md`. The review script counts selected notes and corrections separately and verifies the original held responses. Desktop replays at 1366 × 768 and 1920 × 1080 used `brief/echo2.log`, `brief/witness3.log`, `brief/clock2.log` and `brief/amended.log`. Game and ordinary browser logs are `brief/play.log` and `brief/retry.log`.

## Across books

Try [warnings](http://127.0.0.1:55289/studio#canvas?across=1&q=warning&lens=decisions), [promises](http://127.0.0.1:55289/studio#canvas?across=1&q=promise&lens=structure) or [voice](http://127.0.0.1:55289/studio#canvas?across=1&q=voice&lens=craft). Search matches words in the reader’s evidence summary, including translated summaries. It excludes the separate interpretation, competing explanation and trial fields. It is a literal search of indexed summaries. Absence can mean the reader used a synonym. Each world gets a lead example, preferring a scene labelled Shown. Use **See all** to open the other matches for that world. Use **Compare** on one result and then on another, even after changing the search or layer.

[Restraint and resolve](http://127.0.0.1:55289/studio#canvas?compare=resolve) compares Audrey’s restraint with the response to a warning in Shadow Slave volume 11, ch. 2762 ¶11–14. Sunny weighs the messenger’s omissions and exaggeration and still wants to proceed. A warning can strengthen resolve. [What goes unsaid](http://127.0.0.1:55289/studio#canvas?compare=disclosure) puts HP2 beside Wasteland Border Inspector ch. 69 ¶76–83. A detailed draft becomes a four-character message. The excerpt leaves the recipient’s response open. Both examples were checked against the prepared source. A follow-up could vary how much of a warning arrives and what the listener already wants. The Edwin replay tests timing and disclosure.

The local search changed from 242 to 243 matches across 31 worlds and 155 volume entries during the December 13 two-size replay. New results can change counts. 71 focused tests, architecture and rule checks passed. The browser checked the three pairs, filtered matches in a world, choice of a second book, refresh, no results, recovery, saved comparison and return. Logs under `.local/atlas-wave-1212/search/` include `studies.log`, `current.log`, `test2.log`, `arch2.log` and `rules2.log`. The original 1366 × 768 and 1920 × 1080 captures are local. Search reads the available author notes on demand and can take several seconds under load.

## Start with a question

Open [the crane scene in Writing style](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=craft&q=crane), expand **First reading**, then collect **Rescue, then remembered debt**. Use **Compare at c704p11** to see the same paragraph from different angles. Inspect the card and choose **Check in OOPS**, **Compare with a life**, then save a comparison. Reopen from the card. Source identity stays attached when a later result arrives. Use **Flag for reader** for a disputed observation. That saves a question locally without paying for a reread.

| Author question | Reader | What it changes for a creator |
| --- | --- | --- |
| What did they almost do? | [Choices and costs](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=decisions) | Separate the available choice, refusal, attempt, payment and eventual consequence. |
| Who could have predicted it? | [People and beliefs](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=relationships) | Check who witnessed a fact, who guessed and who learned later. Look for unspoken obligations. |
| Did this answer an earlier question? | [Setups and payoffs](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=structure) | Compare first impressions, open promises, callbacks and delayed effects against the text. |
| Why does the order of two paragraphs matter? | [Writing style](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=craft) | Test point of view, diction, sentence rhythm, dialogue, pacing, images, transitions and exposition in the edition read. Translation can affect the result. |
| What else could explain it? | [Continuity](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=continuity) | Test a possible contradiction against time, identity, beliefs, exceptions, resource changes and missing material. Compare rival explanations before calling anything a plot hole. |

## What worked and what failed

- **R1 · A mistaken assumption.** In Reverend Insanity 704 ¶4–16, an observer assumes control where the narrator describes loyalty. The old story reader promoted the assumption into a fact. The new relationships and continuity notes disagree with that reading for a reason the text supports. The original result stays available.
- **R2 · Style with a consequence.** The rescue interrupts a dangerous situation before the history of the bond appears. Move the history earlier in a private version and test whether the choice becomes predictable. The game could give the player a chance to misread the relationship and later revise that belief. Keep prior knowledge out of the player's options until earned.
- **R3 · Distant consequences.** The retrospective linked acquiring a recipe in 706 to deferring its use in 711. It captured the later example in 797 but missed [the connection from 704 ¶11 to 797 ¶52](http://127.0.0.1:55289/studio#canvas?book=ri8&lens=structure&q=c704p11%20c797p52). With both selections in view, separate structure and continuity prompts found that pair without being told the expected answer. The later passage uses a relationship built through care as a counterexample to formal control. This is a callback. It does not establish that the author planned it from the start.
- **R4 · A false positive.** In the older LOTM2 dossier, 13 candidate payoffs attached to a single formula question. A protagonist's repeated appearance cannot establish that a promise was fulfilled. The old links remain candidates. Do not treat the old link percentage as recall or use it to canonize an arc.
- **R5 · Two choices after receiving an object.** The new [LOTM2 writing note](http://127.0.0.1:55289/studio#canvas?book=lotm2&lens=craft&q=c237p64) recovers Audrey's deliberate refusal to wear the mask. The older scene captured custody pending verification. The warning influences her choice, while the actual effect of repeated use remains unsettled. The [HP2 continuity note](http://127.0.0.1:55289/studio#canvas?book=hp2&lens=continuity&q=c17p137) distinguishes what Harry tells Ginny after destroying the diary from what he delays telling Ron in her presence. Test who learns the outcome separately from who holds the object. Both notes opened in Canvas at 1366 × 768.

## What changed in play

[Compare the mask and the diary](http://127.0.0.1:55289/studio#canvas?compare=warnings) → **Collect both and keep pair** → **Follow Edwin in Tingen**. Open **What I know** or **Author view** and change the time. At 09:52 the author sees Edwin at the tent on one route. At 10:02 the author sees him at the bakery on the other. The worker learns of each arrival later, at 09:54 and 10:05 respectively. Move the private delivery deadline from 10:10 to 10:15. A 10:14 return fits the latter. The calculation makes no claim about his choice in that hypothetical. File import restores both saved readings. The sidebar allows another book to replace either reading by starting a new pair.

In the rebuilt game enter Tingen as a local and walk to the tent. On day two start the ordinary work enquiry at 08:40, distribute flyers, take a spare notice, have it posted at Sline Bakery and meet Edwin in Municipal Square at 09:26. Give directions in World Atlas. A worker who went through the ordinary enquiry can spend a further minute telling Edwin about the wait. The shorter introduction grants no firsthand experience of that queue. Meet Edwin again to hear what he did. This is an original encounter inspired by the distinction between disclosure and action. His response belongs to the game, independently of the book claims.

| What the worker did | Where Edwin went | What survived |
| --- | --- | --- |
| Gave early directions | Tent | Reload and file import |
| Gave the same directions and described the wait | Bakery | Reload and file import |
| Gave late directions | Bakery | Reload |
| Stayed silent | Bakery | Reload |

The [four-way replay](../../representations/evidence/tingen-edwin-warning-2026-12-13.json) identifies the earned input and final bundle. An uninterrupted fresh crossing and native clock advancement earned the input on e38cf60e310a. The final replay used that unchanged save on 2e7911169a97 after wording and cutoff refinements. A separate browser with ordinary controls confirmed that the earned input reaches both commands and Edwin’s reply. The inventory, money, locations, witness and player knowledge came from the game. Existing saves retain their knowledge and completed commands. A missing warning has no effect. The test never writes author notes to a player profile.

**Return to readers.** The local inbox has two new Codex questions. LOTM2 `0d65471c15c6308f` challenges a trial that would use one uneventful exposure to judge a cumulative risk. HP2 `6077b618ca36fb5d` asks what the observer actually knows through other channels. The optional `reviewChoice` instruction addresses both in the next focused request. The subsequent controlled comparison is recorded above. The existing queue keeps its original prompts. The first payload hash from each of the four queues still matched after separating the genre label from the reader.

**Checks.** 70 focused checks, architecture and rule checks passed. Local captures and logs are in `.local/atlas-wave-1212/edwin/`. The two-size runs in `final-pair.log` and `final-arc.log` cover collection, a different book, import, an observer change, a private deadline edit, return and reload. See `play.log`, `play2.log`, `entry.log` and `verify2.log` for the game and evidence checks. Agent-verified, no installed or human review.

## What to try next in play

Keep the book's event and the author's private alternative side by side. In two otherwise identical trials, change only whether the character heard a warning before receiving the item. Can the informed character decline to use it, keep it for someone else and later explain why? Does a witness who missed that conversation still have to ask? Check again after reload. If only the descriptive text changes, the proposed mechanic still needs work. Compare a second trial with the same information delivered after the choice to test whether the order changes how the player reads it.

## When to spend again

| First place the information is lost | Proposed response |
| --- | --- |
| Existing evidence is hidden or mislabeled | Reindex locally. At LOTM2 ch. 237 ¶64, preserve Audrey's reaction beside the escrow scene. |
| Both ends exist but the link is weak | Compare the two exact paragraphs, including the chance that no causal link exists. Reuse the retained text and notes. |
| A question needs a missing passage or a reader made a demonstrable error | Reopen the original source. Use a bounded new question on that range if the older output cannot answer it. Keep the older lane and avoid broad duplicate passes. |
| The book is represented well but play ignores the consequence | Change and test the game. Compare a character who received a warning with someone who did not, then revisit the decision after save and reload. |

The 31 narrative worlds in the original backlog exclude two tabletop settings. The focused LOTM2 and HP2 comparison adds two novel worlds with earlier readings and active game routes. The selection covers 196 registry keys and 7,810 source files. It includes partial volumes. The plan has 17,387 individual requests, including 62 distant comparisons and ten targeted object studies. Planned, submitted, returned and validated counts differ. A structural check verifies citations and file identity. It cannot verify every claim. Keep a personal comparison separate from a proposal, implementation report or playtest. The initial reading pass left gameplay unchanged. The subsequent Tingen replay above used disposable saves.

## Local evidence and budgets

The private working directory is `.local/atlas-wave-1212/`. From the repository root, run `node .local/atlas-wave-1212/review.mjs` to reconcile metadata, the Atlas registry, input hashes, receipt identities and retained file hashes. The local `coverage.md` lists the books and opens Canvas for each. `review.json` keeps the gaps and held notes. `account.mjs` reports estimated costs and outstanding reservations. Its grant amounts are the 00:48 Central snapshot. Use the signed-in [credit grants page](https://platform.openai.com/settings/organization/billing/credit-grants) for current balances.

Weibao authorized both OpenAI promotional grants for useful work within their verified remaining balances before each expiry. No cash, Max grant, purchases or billing changes. The December 13 rolling sender finished before the noon Central cutoff. `campaign/STOP` keeps the original broad sender paused while existing jobs collect. `layers`, `depth`, `arc` and `books` each hold a plan manifest, receipts, results and collector summaries. Files with copied text or invalid references stay out of Canvas. Create `.local/atlas-wave-1212/STOP` to halt new expansion submissions. Keep collection active. Reconcile a lost reply with OpenAI before any further submission.

The first five-layer pilot returned ten requests and 70 notes for an estimated $0.01415. The receipt is `batch_6b1e3f59deb48190ab8a656686f07b73`. The signed-in grants showed $75.32 expiring December 14 and $100 expiring December 25. Submission timing does not guarantee billing before an expiry. The first rolling exposure limit is $72 including earlier work. Recheck the grants and other pending usage before moving to a later allocation. Aim for useful coverage with measured results. Do not buy duplicate work to exhaust a balance.

At 01:04 Central on December 13, Chrome showed $70.37 and $100 respectively. The balance can lag submitted work. The on-device four-hour follow-up checks balances and outstanding work before further allocations. The 62 distant comparisons returned 115 retained notes, one held pair and six requests with no retained link (`arc/arc-000.summary.json`). The ten focused LOTM2 and HP2 requests returned 63 retained notes (`books/books-000.summary.json`). Their respective estimated costs were $0.08594 and $0.01897.

At 1366 × 768 and 1920 × 1080, the callback card led to four observations at the later paragraph. A saved comparison with a recorded Fang Yuan life survived reload and return. The recorded life covers an earlier part of the story. It does not demonstrate the crane scene in play. See `compare-arc.log`, `arc-life-1366.png` and `arc-card-1366.png` in the working directory. All 61 focused tests, architecture and rule checks passed. The repository documentation check still reports unrelated findings.
