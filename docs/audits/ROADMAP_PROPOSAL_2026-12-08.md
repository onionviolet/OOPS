# OOPS roadmap proposal, short and long term, 2026-12-08

Status: proposal by Claude, 2026-12-08. Nothing here is accepted unless the row says **Accepted** and links his words in USER_VISION.md. Later the same day he answered the provenance review with "accept all the defaults" ([D1 to D7](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)); the rows below carry those answers, and the sequence itself stays a proposal. [END_GOAL](../END_GOAL.md) stays the milestone owner and is not edited by this doc; the edits it would need are listed at the end. No calendar dates: his weekly budget is blank, so the order follows dependencies.

His request: "what about creating a comprehensive roadmap of short term and long term for each?"

## The main reason

From [USER_VISION](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08), his words:

> The world playtrhough plans is primarily dev build through to flesh out the world and cover all the gaps, since everythign the protaginsts has to be in contact with will be implmented for the normal and alternative playtrhoughs? (2026-11-03)

On 12-08 he kept both measures for a lead slice: coverage (chapters and content) and transfer (what an ordinary local in that world can now do). The roadmap below is built on that reading.

## Where it stands

- **M1, M2, M3 met** on END_GOAL. The Gu foundation slice, Atlas labels and the shared UI standard all landed. **Correction:** the [Dec 8 alignment doc](VISION_ALIGNMENT_2026-12-08.md#roadmap-proposal-now--next--later-two-tracks) lists N3 as "close M1". M1 was already met, so N3 is void and is dropped here.
- **M4 partly met.** The installed app passed nine routes, the full suite passed, and the source comparison found no 20-token matches. The physical 8 GB check is still open and, since D4 (12-08), no longer gates M4. A measured memory budget is now owed for `v0.1.0`.
- **M5 waits** on M4 and on his yes to push.
- **Play freedom is thin outside the Village.** Headless numbers from 12-08: the Tingen local has 2 self-directed acts before one Report-in press and 3 walks after it. The seat beside Klein can walk to 12 places. The Hogwarts student has 0 free acts out of 6. Evidence is in the alignment doc.

## Short term, in dependency order

Each item is judged by the [checkpoint rule](../../PROJECT.md#current-focus): a commit plus a capture or replay from the normal entry. Persistence changes also need save, reload, export and import (AD43). B1 to B3 counts are reported alongside but do not gate, because his answer on baselines was "None yet".

| # | Track | Observable moment | Judged by | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| S1 | Play | As a fresh Tingen local, walk to the street market or the fortune-telling tent the Klein side built, and do something there that isn't your job. | Normal-entry capture at 1920×1080, with 1280×800 as the stress check, from the new-game screen, naming the start used, then the act surviving save, reload and export/import. It ends with a short clip he can watch or take over, waiting for no review (D3). | (a) A lookup: Codex's handoff mentions a "public tent route" for some Tingen local, but I measured just the civil-staff start, so check which start reaches it first. (b) Whether [WER ST2](../WORLD_ENTRY_RULES.md#developer-route-and-low-spoiler-player-starts-2026-11-01) withholds the North quarter from a low-spoiler local. If it does, the fallback is the docks. | Proposal (N1). Its order (locals first) is **Accepted** 12-08. It ships inside `v0.1.0` (**Accepted**, [D4](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). |
| S2 | Foundations | The next Klein slice, past KJ3BQ, ends with two lines: the chapters it reached, and one act a Tingen local can now take. | Slice receipt with both lines, plus a normal-entry replay of the local act. | The exit itself is built: `f029f4756` records KJ3BQ (P073 told, out of Maynard's house), on the [decision sheet](DECISION_SHEET_VISIBLE_ITEMS_2026-12-05.md)'s recommended default. Its story questions run on the sheet's defaults (G9 dropped, [12-08](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). Runs alongside S1. | The two-line report is **Accepted** ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). The slice itself is the existing plan. |
| S3 | Play | Ten timed minutes as the S1 local with Reports closed, counting the choices made. | A count of real choices and of new words between them. This is B2 on the real build, reported and not gated. | S1 | Proposal (N2) |
| S4 | Lead seat | At one canon beat, Klein sees an off-book option shown as open, takes it, and the day goes on. | Normal-entry capture of the option, the choice and the next ordinary action. Save, reload and export/import. It ends with a clip he can watch or take over (D3). | He accepted the order, locals first ("Yes, that order (Recommended)", [12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). Using an S1 capture as the trigger is my proposal. The agent picks the beat (G2 dropped, [12-08](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). | Opening the seat and its order are **Accepted**. The slice is a proposal (X1). |
| S5a | Foundations | The installed app reruns the existing M1 to M3 routes on the current candidate. The physical 8 GB run happens when hardware is at hand and gates nothing (D4). | The installed replay receipt. | Nothing else on this list. | Closes M4 as END_GOAL now defines it ([D4](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). |
| S5b | Foundations | The installed app also runs the S1 and S4 routes. | The same installed replay, with two more routes. | S1, S4 | The S1 route joins before `v0.1.0`, since S1 ships inside it (D4). The S4 route stays a proposal (X4). |
| S6 | Play | A Hogwarts student skips a class to go to the lake, and the timetable reacts the next day. | Normal-entry capture of the skip and of the consequence. | S1, so the pattern is proven once in Tingen first | Hogwarts is next after S1 (**Accepted**, [D7](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). This moment is a proposal (X2). |
| S7 | Play | Pause a fight when the guardian's shell breaks, choose the next move, and see it land. | Normal-entry capture of the pause, the choice and its result, plus a clip (D3). | The existing fight screen and stacked bars | Proposal. Combat is his heaviest recent thread (11-21, 12-07), and no earlier row covered it. |

Codex's two-pursuit Tingen life (X3: a wage or contact opens a second act) is **not sequenced**. It adds wage and contact mechanics, which runs against his 11-03 decision: "Wage and rent and stuff can be worked on accordingly in the future? We just need to absrtact a few levels?" His 12-08 answer settles it: no new wage mechanics, and a local's second pursuit comes through existing verbs ([D5](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). X3 as written is dropped.

The foundations track beyond S2 follows the [procedural foundation plan order](../PROCEDURAL_FOUNDATION_PLAN.md#order): stabilize, kernels, embed, then emergence and proof. This track is **unsequenced past S2**: this pass did not establish which step is current. The candidates sit with their owners: the [carry-out phase 4 order](../PROCEDURAL_CARRY_OUT.md#phases-3-and-4-in-detail-pc54-pc55) (a proposal), Harry's [Book 2 opening window](../research/HP_BOOK2_OPENING_SOURCE_WINDOW_2026-12-05.md) (source-qualified, not built), and Fang Yuan's ch177 window (`4f18d5dc1`, with OQ8 pending).

## Long term

### The path to END_GOAL's end state

1. **Close M4** with S5a, which waits on none of the proposals. The physical 8 GB run no longer gates M4 (D4).
2. **M5 `v0.1.0`** needs the [YAIR release scale](../reviews/YAIR_RELEASE_SCALE_2026-11-08.md) met, a measured memory budget and his yes to push (D4). The tracked-only release replay has already passed on `3c671239c`.
3. S1 ships inside `v0.1.0`, so the first release contains one ordinary life that plays freely, beside the lead routes (**Accepted**, [D4](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)).

### Beyond v0.1.0

The longer horizon already has owners. This doc points to them rather than copying them.

- **Deepen the current worlds past their openings.** This is [master playability plan](../MASTER_PLAYABILITY_PLAN_2026-10-25.md) M3, followed by its M4 (mechanics through their useful lives) and M5 (connected horizons, then further worlds). Its milestone numbers are its own and are separate from END_GOAL's M1 to M5. For Tingen locals, Codex's [later rows](PLAYABLE_LIVES_ROADMAP_2026-12-08.md#proposed-roadmap) apply: recurring pursuits with changing terms, then durable access and role change. Their wage part is out: no new wage mechanics (D5).
- **Emergence.** The procedural foundations ([PFP order](../PROCEDURAL_FOUNDATION_PLAN.md#order) step 4) end with the three chains, a combined browser proof and playable slices by domain.
- **Crossing between worlds while carrying power, and death and continuation.** No moment covers either yet. Both wait on ST2 in the [provenance review](PROVENANCE_REVIEW_2026-12-08.md#still-true).
- **A future RPG view with a map** stays a design consideration for every slice (R1 to R4 on [END_GOAL](../END_GOAL.md#future-rpg-view-with-a-map)), not a milestone.

### World order (his accepted lines, from USER_VISION.md)

- **LOTM first, through Klein's full journey.** Harry's life runs alongside it as the second lead world ([11-03](../gm/USER_VISION_LOG_2026-11.md#harry-potter-protagonist-playthrough-starts-2026-11-03)).
- **Klein, Harry and Fang Yuan lead the other lives.** He asked this as a question on 11-13, and what the other leads get meanwhile is undecided ([USER_VISION](../USER_VISION.md)).
- **Canon-first order** is Harry Potter, D&D and the book worlds, then anime and manga with deep systems. USER_VISION records it as order, not scope ([10-13](../gm/USER_VISION_LOG_2026-10.md#world-depth-and-canon-first-world-priority-2026-10-13)).
- **Frontier and Mistglass** stay test beds with no new depth ([10-26](../gm/USER_VISION_LOG_2026-10.md#book-worlds-and-menus-first-frontier-and-mistglass-as-test-beds-2026-10-26)).
- **The Village** is the first gameplay loop to establish ([10-27](../gm/USER_VISION_LOG_2026-10.md#village-loop-first-coordinators-and-gm-plan-2026-10-27)). Keeping it as the variant beside Proto23 and YAIR is still a proposal ([PROJECT build order](../../PROJECT.md#current-focus) item 4).

Agent-recorded, not one of his lines: the [cross-world task record](../gm/dispatch/cross-world-systems-2026-11-07/CHECKPOINT.md#direction-this-task-carries) carries a working order of Klein, Harry, then MoL, Reverend Insanity (Gu), Shadow Slave, D&D Phandalin, Reincarnation Paradise and Primordial Saint Sect. The record itself notes that order is not in USER_VISION.

**Accepted** 12-08: no new world gets depth until a Tingen local passes S1, then Hogwarts ([D7](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). Whether "first world" in his 10-23 question meant the Village stays open as ST3.

### When lead seats open

| Seat | Trigger | Status |
| --- | --- | --- |
| Klein | S1 captured, then one beat (S4) | **Accepted** order, [12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08) |
| Harry | A Hogwarts ordinary start passes its own S1 equivalent (S6) | Proposal |
| Fang Yuan | A Gu-world ordinary start (the Gu keeper) passes its own S1 equivalent | Proposal |

In every seat, canon stays the default course and off-book options show as open (accepted [12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)).

### Decision gates that are his

*Superseded 2026-12-08 by D1 to D7 in the [provenance review](PROVENANCE_REVIEW_2026-12-08.md#decisions-only-he-can-make-ranked-at-most-7), which drops the gates agents queued. Kept below for the record.*

| Gate | Question | Blocks |
| --- | --- | --- |
| G1 | Gameplay density: Option 1 (verbs in place on the Day view) with Option 2 (Reports lines lead to an action). Both shipped on the recommended default and he has not reviewed them (F4) | How S1 to S3 are built |
| G2 | Which Klein beat gets the first off-book option | S4 |
| G3 | Wages and contacts for locals, against his 11-03 "We just need to absrtact a few levels?" | X3 and Codex's later rows |
| G4 | Push and `v0.1.0`, and whether S1 ships inside it | M5 |
| G5 | Which world gets depth next, and whether it waits on Tingen locals | New world depth |
| G6 | Active versus idle (open since 10-07; MV4 "more active rather than idle", 10-18) | How S3 is weighed |
| G7 | Whether B1 to B3 ever become gates | Nothing now: "None yet" |
| G8 | Adopting this roadmap into END_GOAL | The edits below |
| G9 | The Dec 6 story questions on the decision sheet: P073 told now with a fight later, the day-order anchor, the wage step from 3 to 6 pounds, the Tolle duplicates, the carriage stand-in, Cogitation as the default recovery | Later Klein slices (S2 onward) |
| G10 | OQ8, where Fang Yuan's Living Steel Gu comes from. The default is applied locally and his answer is pending | Fang's ch177 window |
| G11 | The Dec 6 UI items: Reports history and colour, the Knows marks, Journal width, and the instruction-file edits | The UI standard work |

### Parked (his decisions, with links in USER_VISION)

- Heirs, deferred 10-30.
- The paper skin, parked. Graphite is the default look: his 11-21 "can we use the dark palate of arkivia?" over the Luminous Gothic frame ([log](../gm/USER_VISION_LOG_2026-11.md#graphite-default-look-2026-11-21)).
- Hero creation, parked, and a separate start menu waits.
- Mobile, deferred unless he asks.
- Anime sources, deferred 10-18. Fallout, Skyrim and Elden Ring moved back on 10-13.
- Bulk local-AI prose drafting, later.
- New depth for Frontier and Mistglass.
- Daily-life mechanism work: wage and rent detail, per his 11-03 decision and D5. The shipped pay, rent and eat rows are queued as chores to trim (D2).

## Shape

```mermaid
flowchart LR
  subgraph Play
    S1[S1 Tingen local reaches market or tent] --> S3[S3 ten timed minutes]
    S1 -->|D7, Hogwarts next| S6[S6 Hogwarts student skips class]
    S7[S7 pause a fight at the shell break]
  end
  subgraph Foundations
    S2[S2 Klein slice past KJ3BQ with coverage and transfer lines]
    S5a[S5a installed rerun closes M4]
    S5b[S5b S1 and S4 added to installed routes]
    PFP[Procedural foundations, unsequenced past S2]
  end
  subgraph LeadSeat[Lead seat]
    S4[S4 one Klein off-book beat]
    HS[Harry seat]
    FS[Fang Yuan seat]
  end
  S1 -->|accepted order, locals first| S4
  S5a --> M5[M5 v0.1.0]
  S1 -->|D4, ships inside| M5
  S4 -.->|proposal| S5b
  S5b -.->|proposal| M5
  PY{{push yes}} -->|his yes| M5
  S6 -.->|proposal| HS
  S1 -.->|proposal| FS
  M5 --> Later[Master plan M3 to M5: deeper worlds, mechanics, further worlds]
  PFP --> Later
```

Solid edges are required dependencies. Dotted edges are proposals or blocked items.

## END_GOAL edits if he approves (not made)

The four edits the provenance review listed were made on 12-08 under D4 and D2. The seven below are separate and stay unmade; item 6 is settled by D4.

1. Add a milestone after M3 for S1: "A fresh ordinary local goes somewhere the lead built and does something that isn't their job", with the S1 judging line.
2. Add a lead-seat milestone for S4, triggered by S1.
3. In the milestone intro, add the accepted rule that every lead slice reports coverage and transfer ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)).
4. Under "Current direction", add his 12-08 "Gotta have roadmap and progress on both?" beside the Nov 26 line.
5. Add a Play lane to the Codex lanes table that owns S1, S3 and S6, one writer at a time.
6. Record G4's scope question on M5: whether S1 and S4 join the installed routes (S5b) before `v0.1.0`. M4's own close (S5a) stays as written.
7. Add a short "After v0.1.0" pointer to master playability M3 to M5, keeping its numbering distinct.

## Sources

[END_GOAL](../END_GOAL.md) · [PROJECT current focus](../../PROJECT.md#current-focus) · [USER_VISION 12-08 entry](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08) · [Dec 8 alignment](VISION_ALIGNMENT_2026-12-08.md) · [Codex playable lives handoff](PLAYABLE_LIVES_ROADMAP_2026-12-08.md) · [Dec 3 milestone record](../gm/MAJOR_GOALS_2026-12-03.md) · [Dec 6 reconciled state](../gm/WEEKEND_RUN_2026-12-04.md#reconciled-state-dec-6) · [Open questions](../OPEN_QUESTIONS.md) · [Procedural foundation plan](../PROCEDURAL_FOUNDATION_PLAN.md#order)
