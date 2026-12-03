# Klein’s eight-hour return

At Blackthorn, start **Learn chart divination from Old Neil** under **Tingen › Work & merit**. The lesson quotes 45 minutes. Save while it is running and close the game. On return, **Reports › While you were away** puts the bank balance and Spend button above the longer history. Spend an hour at a time. Once the week closes, the return recap shows the lesson, rent and what Mrs. Orianna has ready to collect. **Work & merit › Collect your pay** settles it.

## Setup and rules

The replay uses the restored Tingen cast and the tracked [earned chapter 129 checkpoint](../../../../scripts/save_gate_fixtures/klein-ch129.save.txt). The fixture places Klein at Blackthorn at 20:00, four game hours before his existing rent boundary. It preserves the remaining delay on existing world checks and aligns his weekly-pay start with the same boundary. The earned contract, advance, Daffodil Street home and purse supply the terms. The chart lesson starts through its rendered control. The replay closes after Save and changes the browser wall clock by eight hours. All played return time comes from the rendered Spend button.

| Preflight | Scope |
| --- | --- |
| Authority and seam | [M2](../../../END_GOAL.md#milestones), AD16, AD18, AD38 and TMR5–TMR11. The existing bank advances the clock. Reports reads office knowledge and the wage view. Standing orders settle rent. Work & merit collects pay. |
| Player sentence | “Mrs. Orianna has 1 pound 10 soli ready for you. Collect your pay under Work & merit in Tingen.” This states what can be collected and where. The existing office voice says “Next pay in 4 h.” PRS4–PRS7 and UR178 apply. |
| Ring and persistence | The lesson, rent and wage use existing transaction and save owners. The return row reads the existing marker and balances. The save carries the paid week and rent settlement. |
| Screen and states | Reports at 1920×1080 and at 1536×864 with 14 px and 21 px text. A positive balance shows the Spend button before earlier entries. The office shows a countdown before pay closes, a collection option when due and a receipt after collection. |
| Failure scenario | Wall-clock return fills the bank. The lesson and rent wait for played time, and the wage remains collectible across reload and file import. Collection settles it once. |

## Played return

| Point | Tingen time | Bank left | Lesson and household |
| --- | --- | ---: | --- |
| Reopen after eight wall hours | Day 56, 20:00 | 8 h | Lesson still has 45 minutes left. Rent and pay are four hours away. |
| Spend two hours | Day 56, 22:00 | 6 h | Klein knows the chart method. Purse and pay stay as they were before the week closed. |
| Spend all eight hours | Day 57, 04:00 | 0 h | The standing order paid 12 soli 3 pence in rent. Mrs. Orianna has 1 pound 10 soli ready to collect after the advance withholding. |

Save, reload, Export and literal Import on a fresh origin preserved the result and the uncollected wage. The player then collected 360 pence from **Work & merit**. After another Save, reload, Export and Import, rent still had one payment, the chart was still learned and the collection button was gone.

The first paused replay showed a disabled Spend button even though the save was writable. The startup refresh keeps Reports in step with the save before the first live tick. The bank stays above earlier entries while it has time left. At zero, the balance remains visible and the spending instructions clear, leaving room for the rent line. At 1536×864 with 21 px text, scroll within the digest for the lesson and pay details.

## Checks

- **Browser.** Rebuilt Chromium candidate `c617d181f9a47fb1a937b2af18796253d8a34f381858c5418ec5e3483638e908` from `0f2590bcd` plus this change. Its captures verify the computed font size, the rent line before scrolling and no horizontal page overflow at all three screen settings. [Replay receipt](proof.json)
- **Focused tests.** 31 passed across the office, return digest and away bank. `check:arch` and `check:rules` passed with the reported advisory warnings.
- **Save gate.** The same bundle passed the four retained Save, reload, Export and Import routes for Fang, Klein, Ryan and Alden.
- **Broader flow walk.** A candidate before the final zero-balance copy change walked 14 routes and four extra states. It reported two strays already in its baseline and exited with three findings in the Village walk. The Quests control was short, and the Infested Field log exposed “Seam” and repeated an armor line. Those three findings have no separate baseline comparison.

The route is agent verified in the browser. Installed-app and human acceptance belong to the wider milestone run.

## Reproduce

```sh
BUILD_OUT="$PWD/.local/klein-away-2026-12-03/game" npm run build
node tests/klein_away_return_browser.mjs
```

The script stores desktop captures in the ignored `.local/klein-away-2026-12-03/replay` folder. It expects the local restored Tingen cast.
