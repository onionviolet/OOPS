# Harry’s eight-hour return

This checks [M2](../../../END_GOAL.md) through Harry’s ordinary household routine and the trip to Hogwarts. The replay starts in a fresh Village game, chooses Harry from **Beginning**, and earns the summer routine through the existing 56 household actions. The local Harry cast supplement supplies that route. Native test ticks speed up the earned setup to the last eight hours before term.

1. **Save** during the routine, close the browser, and return eight wall-clock hours later. **Reports → While you were away** shows eight hours available. The routine and its clock are where Harry left them.
2. Click **Spend 1 h of banked time** seven times. Reports shows an hour left and the household panel shows an hour until term. The train is still unavailable.
3. Spend the last hour. The routine finishes at the beginning of 1 September. The bank is empty and **Take the train to Hogwarts** is available. Harry gains 48 Patience XP across the eight hours and reaches level 3. The train remains a separate decision and quotes eight game hours.
4. Take the train and play the existing arrival and Sorting actions. Save, reload, Export the actual file, then Import it into a fresh origin. The clock, Patience XP, empty bank, school placement and once-completed routine, train and Sorting actions carry over.

The first replay exposed a long recap above the Spend control. On the rebuilt Reports candidate, the control is visible on opening Reports, above the recap history. The recap heading still describes the time since it was read. The bank row gives the eight-hour absence.

[Browser proof and hashes](proof.json). [Prior household and school route](../harry-summer-2026-11-25/proof.json).

## Receipt

| Check | Evidence |
| --- | --- |
| Build and route (FLR1–FLR2) | Rebuilt desktop browser at 1920×1080. The replay checks the served game bundle and private cast input against the recorded SHA-256 hashes. |
| Shown and used (FLR3–FLR4) | Reports shows the absence and remaining bank. The household panel gives the date gate and the train’s quote. The final spend opens the train, and the player boards and reaches Sorting. |
| Kept and labelled (FLR5–FLR6) | Browser-verified Harry lead life from fresh Village entry. Save, reload and literal file transfer into a fresh origin preserve the earned outcome. |
| Focused checks | The summer, school-calendar, bank and return-digest suites passed 26 checks. No Harry runtime or save keys changed. |

## Reproduce

From the repository root with the existing local Harry cast supplement and Chrome available:

```sh
BUILD_OUT="$PWD/.local/harry-away-replay/game" npm run build
node tests/hp_away_return_browser.mjs
node --test tests/hp_summer_passage.test.js tests/hp_school_calendar.test.js tests/away_bank_domain.test.js tests/return_digest.test.js
```

The harness writes captures and its JSON receipt under `.local/harry-away-replay/replay`. It freezes the test browser’s wall clock and changes it on reopening the saved profile. The eight hours play through the visible Reports control. This receipt covers browser gameplay and file transfer. Installed-app acceptance remains a separate gate in M4.
