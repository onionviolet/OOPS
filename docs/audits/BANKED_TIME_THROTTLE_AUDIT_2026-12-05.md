# Banked time and background-tab throttling audit (2026-12-05)

Read-only audit. Question: can a player exploit browser throttling to get more banked time or progress than real elapsed time, as reported for another idle game (Discord permalink 1486733174640738488)? Nothing was run except reading code; no tests, builds or browsers.

## Short answer

The throttling hole does not exist in OOPS. Banked time is not computed from missed ticks. It is computed once, at load, from the wall-clock gap between the save's `saved_at` stamp and now. A throttled tab simply plays fewer ticks and banks nothing for them. One small, real weakness remains: the gap is measured on the local wall clock with no monotonic check, so moving the system clock forward (or a timezone or DST shift) mints bank, up to the cap, on the next load. It needs a reload and the player's own clock, and the cap bounds each load.

## Verified facts (read in code)

**F1. Ticks never feed the bank (no throttle hole).** Severity: none.
- Main loop `update()` in `src/main.js:9037-9058` schedules one `simulateTick()` per `engineTimeout`, delay `1000/tickrate - time_adjustment`. It re-arms just after the previous tick runs, so a throttled tab runs one tick per late timer, not a burst of catch-up ticks.
- Drift correction is clamped to +-`100/tickrate` (`src/main.js:9499-9510`), so a long stall is not repaid as extra ticks.
- `src/simulation_clock.js:15-21` `arm()` fires one callback per timer using the actual elapsed `Date.now()`; no loop replays missed deadlines. Just the test-just `runEngineTicks` replays logical deadlines, and it is behind `testHooksEnabled` (`simulation_clock.js:5`).
- `game_stats.total_playtime += 1/tickrate` (`main.js:9513`) is per played tick and is not an input to the bank.
- Hidden-tab handling is cosmetic: `deferWhileHidden` just delays UI refreshes (`main.js:10174,10267,10465`); `visibilitychange` just flushes saves (`main.js:10531`). No visibility handler measures hidden time.
- Result: a minute throttled away is lost, not banked, and not counted twice.

**F2. The bank has one source, the load-time gap.** Severity: none.
- `src/away_bank_domain.js:89-93` `load` records `pending={lastSeen: savedAtMs(envelope.saved_at), at: now}`. `settle()` (`:52-60`) credits `computeAway` overflow (`src/away_ledger.js:23-47`) once, then sets `lastSeen=at` and clears `pending` (idempotent).
- Every save restamps `saved_at` (`main.js:6676`, `get_date()` at `:6553`), so time spent playing and saving is not banked (header comment `away_bank_domain.js:12-15`).
- Cap: 7 days plus one day per 30 played days, clamped in `settle` (`:57`, `:40`). Excess is dropped and reported.
- Spending runs the real clock through `fastForward` and debits just what the clock consumed (`:70-85`), so a multi-minute sleeping tick cannot overdraw.
- A saved game without a readable `saved_at` or without the slice banks nothing (`:92`; test below).

**F3. Multiple tabs cannot both earn.** Severity: none.
- `acquireSaveOwnership` (`main.js:1270-1277`) takes a `navigator.locks` lock per save key with `ifAvailable`. A second tab is read-only (`ownsSave` false guards at `main.js:541,1288,1685`). It can load the same save and see a bank, but it cannot spend or save it.
- Edge, inference: if `navigator.locks` is missing, ownership resolves false, so the tab is read-only, not duplicated.

**F4. Forward system clock mints bank. PARTIAL HOLE, low severity.**
- Mechanism: `computeAway` just rejects `now < lastSeen` (`away_ledger.js:23`, result `clock-back`, no credit). Any forward jump is trusted. `saved_at` is local time with second precision and no timezone or offset (`main.js:6553-6563`, parsed by `savedAtMs` at `away_bank_domain.js:41-45` with `new Date(y,m,d,h,mi,s)`).
- Reproduction (inference from the code, not run): save, close the tab, set the OS clock 7 days ahead, reload. `settle` credits up to the cap (about 10,080 minutes). Spend it via the Reports panel "Spend 1 h of banked time" (60 minutes per click, `AWAY_BANK_DEFAULTS.spendMinutes`). Set the clock back, reload (clock-back gives nothing and zeroes the remainder, `:56`), set it forward again, reload. Each load refills to the cap. Cost: the player fiddles with their own clock; the benefit is bounded per load but repeatable.
- Unintended variants, corrected 2026-12-05 by measurement (`savedAtMs` run under switched `TZ`, before the S5 fix): a DST spring-forward credits the true gap, because the local `Date` constructor applies that date's zone rules. The real variants are a save made in the repeated fall-back hour (credited 90 minutes for a true 30, so 60 minutes free) and a timezone change between save and load: eastward credits the offset difference free (Los Angeles to New York +180 minutes, New York to Tokyo +840), westward reads as clock-back and banks nothing, losing the real gap.
- Fixed in S5 (weekend run, Dec 5): saves stamp `saved_at` with their UTC offset (`+HHMM`) and `savedAtMs` reads it as the true instant. An old stamp without an offset keeps the local reading, so it is its own fallback. The bank slice still holds no wall time, which keeps the writer dedupe and byte-equal saves. Pinned in `tests/away_bank_domain.test.js` (the S5 test). A deliberate forward clock set is still trusted, as below.
- Severity: low. OOPS is single-player with no server, the old-saves-disposable note applies, and the player can already edit saves and use the cheat panel. It matters only if the bank is treated as scarce.

**F5. Export/import and backups re-credit the same gap.** Severity: low, near neutral.
- Importing an old save or backup restores that save's `bankedMinutes` and credits `now - saved_at` again (same `load` path). Importing the same exported file twice credits the full gap twice, once per load.
- Because the import also restores older game state, progress made after the export is lost, so net gain is roughly the bank for a replayed span. Not a mint on a single copy. Duplicating a file across two browser profiles gives each profile its own credit (inference).
- Spent bank can come back by loading a backup taken before the spend, at the price of the progress it bought (inference).

**F6. Patient Furnace interlock holds.** `settle` rebases `lastSeen` and credits nothing while the furnace is assigned (`away_bank_domain.js:54`), so the two do not double-count (test `tests/away_bank_domain.test.js:51`).

## Existing guards and tests (verified by name)

- `tests/away_bank_domain.test.js`: no `saved_at` banks nothing (28); old save no retroactive bank (32); credit on load, save rebases, no double credit on reload (37); cap and loss report (46); furnace rebase (51); clock moving backwards banks nothing (57); spend debits just consumed (61, 125); invalid slices (74); growing cap (105); draw from bank (117).
- `tests/away_ledger.test.js`: cap/bank policy (17), clock reversal keeps cursor, carry and bank (51), fractions conserved (8, 36).
- `tests/away_bank_lotm.test.js`: spending in a LOTM life, waiting-choice stop, non-LOTM rent.
- `tests/headless/away_bank_equivalence.test.js`, `tests/engine_game_seam.test.js`: seam coverage (not read in detail).
- Browser scripts (not run): `tests/away_bank_browser.mjs`, `klein_`/`fang_`/`hp_away_return_browser.mjs`.
- Not covered: forward clock jump, repeated clock-forward reload cycles, double import of one export file. Timezone and fall-back stamps are covered since S5.

## Recommended minimal fix (F4, optionally F5)

Cap the credit by something the player cannot move with the system clock, using a monotonic or persisted witness:
1. Done differently in S5: the UTC offset rides inside `saved_at` instead of a `lastSeenMs` in the bank slice, because the slice is kept free of wall time for the writer dedupe and byte-equal saves (header of `away_bank_domain.js`). That removes the timezone and fall-back variants, but not a deliberate forward set.
2. A deliberate forward clock set cannot be detected offline (no server time). Accept it as a documented low-severity dial, or cap credit per load at a smaller value than 7 days if the bank should feel scarce.
- Pinning test (add to `tests/away_bank_domain.test.js`): load with a `saved_at` written in one timezone offset and `now` in another (set `process.env.TZ` or inject `ports.now`), and assert the credit equals the true UTC gap; plus a case where the stored UTC `lastSeenMs` is in the future relative to `now` banks nothing.

## Not checked

- No test, browser or game run; the machine was busy. Every claim is from reading code.
- Whether the Patient Furnace, Mistglass draw (`main.js:720`) or Atlas paths credit wall time on their own (`rebaseFurnaceSave(save,Date.now())` at `main.js:629`, `wallNowMs:Date.now()` at `:697`, `:2652`) was not traced.
- `localStorage` multi-profile and cloud sync were not examined.
- Behaviour with `game_speed` above 1 (`main.js:9872`) was not examined for bank interaction.
- The Discord report itself was not read; the other game's mechanism is assumed from the question.
