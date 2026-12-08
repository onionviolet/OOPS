# OOPS vision alignment, 2026-12-08

Status: proposal by Claude, 2026-12-08. His answers are under "Decided tonight" and in [USER_VISION](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08); everything else stays a proposal. Evidence and method are in the appendix. Builds on Codex's [playable lives handoff](PLAYABLE_LIVES_ROADMAP_2026-12-08.md).

Tonight's critique, verbatim:

> For OOP I notice it is very word dense and not gamepaly freedom dense, but it is understandable for a protaginst walkthrough but then maybe we are losing sight of the main reaon we did those?

## The main reason, in his words

The protagonist walkthroughs are a developer pass. They build what the lead touches so ordinary and alternative lives can use it freely.

- "so its as if the main character themselves can reproduce their own actions through the interface of our game" (2026-10-28)
- "the protag life playthrough is for the sake of implementing all the features and stuff" (2026-10-29)
- "The world playtrhough plans is primarily dev build through to flesh out the world and cover all the gaps, since everythign the protaginsts has to be in contact with will be implmented for the normal and alternative playtrhoughs" (2026-11-03)

## Decided tonight

- **Main reason:** accepted, with his addition ("chapter count/content?"). A lead slice reports both coverage (chapters and content reached) and transfer (what an ordinary local in that world can now do).
- **Lead seat:** "Open?", in the recommended order. Canon stays the default course, off-book options show as open, and the work is built after ordinary lives get that freedom. The first test is at one Klein beat. This resolves T2.
- **Order:** "Gotta have roadmap and progress on both?" Foundations and play density each get a track. This resolves T1.
- **Baselines:** "None yet". B1 to B3 are measured only.

## Where it drifted

| ID | Drift | Evidence on the current build |
| --- | --- | --- |
| F1 | Lead progress is counted in chapters | KJ3BP reached ch172. Tonight's commit `4f18d5dc1` adds Fang Yuan's ch177 window. Neither milestone says what a local gained. |
| F2 | The lead route built Tingen, but the ordinary local can't reach it | The Klein-beside screen has 13 walk destinations. The ordinary Tingen local (civil staff) starts with 2 self-directed acts, and four rows that all say "Report in". |
| F3 | Ordinary starts are schedules, not freedom | Hogwarts student: 10 acts, 0 self-directed (attend, study, repay). |
| F4 | The Dec 6 "more gameplay dense" request got chore verbs | Density Options 1 and 2 shipped draw pay, eat, rent and Reports links (`7116c9350`, `dada7d631`, `bf1f8f9eb`). That gives more buttons but no more freedom. He has not reviewed them. |
| F5 | Words outweigh acts on every screen | First screens show 553 to 3,174 visible words and 144 to 211 controls. At most 19 controls are in-world acts. |
| F6 | The plans answer in prose | Codex's handoff is 21 KB. Its first test compares two reading-heavy options. Its target, a local life across two pursuits, is right. |

## Missed vision

**Never recorded in the vision docs**

- MV1 "reproduce their own actions through the interface" (10-28)
- MV2 "for the sake of implementing all the features" (10-29)
- MV3 "do we need so much fine detail? are we focusing too much on certain thngs?" (10-29)
- MV4 "Make this a more active rather than idle game?" (10-18) and "What if we make it a non passive game?" (10-25). The vision still lists active versus idle as open since 10-07.
- MV5 "rather than expanding into new worlds how can we extend the first world first?" (10-23). The build now offers about 30 starts.
- MV6 "consider less text since the text right now kind of sucks" (11-20)
- MV7 "Are we doing too much realism for a game that quite doesnt need it? SHould we be comparing/inspired from other text based games first?" (11-22)
- MV8 "OOP is good but information dense, can we also make it more gameplay dense?" (12-06). It appears only in an audit.

**Recorded but flattened by an agent's reading**

- MV9 "Are we putting too much effort into daily life? consider the proto23 and yair gameplay, dont dont have much daily life" (11-03). It was logged as "daily-life granularity is a later dial", which turns a pull-back into a deferral. Plans still add wages, rent and contacts.
- MV10 "Investigation isnt a high priortyperhaps, most important stuff is improviing proto23 style gameplay" (11-03). An agent note marked it "partly superseded in emphasis".
- MV11 "Would it be easier to start from giving the lore run the same freedom first, so like the opition to diverge" (11-09). It was logged, but no slice was built. The Harry and Fang Yuan lead starts still offer one act.

**In tension with his own decisions (need his answer)**

- T1 "Foundations first" (11-11) and "No, engine first" (11-12), against tonight's call for play density.
- T2 "For the cannon run it should be forced to run the cannon way" (10-29), against MV11's "same freedom first".

## Hard baselines (optional proposals)

His rule exempts the canon lead seat, so these baselines apply to ordinary lives.

| ID | Baseline | Village (reference) | Tingen local | Hogwarts student | Gu keeper |
| --- | --- | --- | --- | --- | --- |
| B1 | First screen: at least 5 self-directed acts (go, talk, help, buy, take) with no more than 150 words in the panels that hold them | 9 acts, 117 words: pass | 2 acts, 582 words: fail | 0 acts, 249 words: fail | 12 acts, 639 words: fail on words |
| B2 | A typical 10 minutes: at least 10 choices between two or more in-world acts, with no more than 150 new words between choices | Proxy: median 6 options and 53 new words per press over 7 presses: pass | Not measured | Not measured | Not measured |
| B3 | Every lead slice leaves at least one new self-directed act for an ordinary start in the same world | n/a | Klein route has 13 destinations, the local has 0 walks: fail | not measured | not measured |

## Roadmap proposal (Now / Next / Later, two tracks)

The baselines are not gates ("None yet"). Each milestone still reports the B1 to B3 numbers, so we can see movement.

| | Play freedom track | Foundations track |
| --- | --- | --- |
| **Now** | **N1.** As a fresh Tingen local, walk to the docks before reporting in and find something to do there. This reuses the map the Klein route already built and is the first transfer check. | **N3.** The next lead slice (the KJ3BP exit) ends with its coverage line plus one act a Tingen local gained from it. |
| **Now** | **N2.** Ten timed minutes as that local with Reports closed, counting the choices. This is B2 on the real build. | |
| **Next** | **X2.** A Hogwarts student skips a class to go to the lake, and the timetable reacts. **X3.** Codex's two-pursuit Tingen life (wage or contact opens a second act). | **X1.** At one canon beat Klein sees an off-book option open, takes it, and the day goes on. This comes after N1. |
| **Later** | New worlds wait until Tingen locals play freely (MV5). The 12-07 fight bars come into ordinary days. Prose surfaces get trimmed (MV6, MV7). | Lead seats in Harry and Fang Yuan open the same way, each with coverage and transfer lines. |

Why N1 first: it is the cheapest observable proof of the main reason, since the content exists and only the local's access is missing (F2). The [save-failure follow-up](#appendix-evidence-and-method) may surface on the same walk.

## Appendix: evidence and method

- Build: the dirty primary checkout at `bf1f8f9eb` plus in-progress work, run headless at 1366×768 with seed 7. These are local `.local/vision-baseline-2026-12-08/` probes (`measure.mjs`, `walk.mjs`, `dump.mjs`, `first_screens.json`) and need a rebuilt browser capture before acceptance.
- Counting: a self-directed act is an in-world control whose label starts with go, walk, talk, ask, help, buy, sell, take, open or a similar verb. Duty verbs (attend, report, repay) count as acts, not as self-directed acts. Words are counted per visible text node.
- B2 is a proxy. Each press is followed by 10 game minutes, and real minutes were not timed. On the Village walk, the seventh press (`Go` to Wild willow stand) hit "Progress paused because saving failed". That is a headless storage invariant failure and is listed as a follow-up.
- The Klein-beside walk stalled after 15 minutes and was stopped. Its first-screen numbers are complete. The Tingen local walk looped on the Work & merit tab, so its acts were read from a control dump.
- Quotes: each was checked with `grep -F` against the vault harvest `direction_harvest/oops.md`. Dates are the harvest's dates. MV11 is logged under 11-09.
