# Cap raise-path audit, 2026-12-05

Read-only audit. Prompt: community feedback on a similar idle game says the worst stall is a resource cap below a requirement when the raise-the-cap upgrade is hard to find (Discord link in the request). Question here: for each player-facing cap in OOPS, does the game say how to raise it at the moment it blocks? Method: grep and read only; no builds, no browser, no tests run. Nothing below was played, so every UI claim is read from code (inference where marked).

Classes: SHOWN at block (raise path in the refusal text), SHOWN elsewhere (in a panel or description, not the refusal), NOT SHOWN (path exists in rules, no surface), NO RAISE PATH (no rule raises it).

## Verified mechanism (file:line)

- Disabled reasons come from `previewCommand`: a failed `requires` rule yields `rule.reason`, else the generic "The required knowledge, means or circumstances are missing." (`src/simulation.js` near 209-219, `ruleReason` at 70). A thrown `check` inside an effect is caught and its message becomes the reason (`src/simulation.js:219`, `:549`).
- Engine energy refusals are two fixed strings with no remedy: "Recover enough energy before using this method." (`src/energy_resources.js:40`) and "Rest this method before adding more strain." (`:41`).
- No effect operation raises an energy policy's capacity (`learn`, `recover`, `use` just: `src/energy_resources.js:23-42`). Capacity is fixed at learn time.

## Inventory

| # | Cap | Defined | What raises it (rules) | UI at the block | Class |
|---|---|---|---|---|---|
| 1 | Klein Spirituality 0/3 (use) | `src/book_world_lotm_ids.js:18` (capacity 3, a "prototype policy, plan D3") | Nothing. Sleep refills the pool, not the cap (`book_world_lotm_actions.js:99`) | Refusal is the engine string above (no sleep hint). Meter note says "Sleeping at your lodging restores it" (`book_world_lotm_host.js:88`) | Refill: SHOWN elsewhere. Cap: NO RAISE PATH |
| 2 | Klein Strain limit 6 | `book_world_lotm_ids.js:18` | Sleep cools it (`book_world_lotm_actions.js:99`) | "Rest this method..." plus meter note "until you sleep and cool off" (`book_world_lotm_host.js:89`) | SHOWN elsewhere |
| 3 | Beyonder-seer pool (same 3/6) | `src/book_world_lotm_be_seer.js:11` | Cogitate (`:20-26`) | Engine string | SHOWN elsewhere (inference: panel text not read) |
| 4 | Fang Yuan lead sea 44 parts | hard-coded 44 in `src/world_packs/book_gu_lead_day.js:45`; compiled pack is hash-pinned (`:25`) | Refill: own clock, stones (`:112-116`). Cap: the rank-two break scene (`src/world_packs/book_gu_lead_rank_two.js:64-114`) | Block reason is "You need N parts of essence in your sea." (`book_gu_lead_day.js:54`, `:179`). Refill pace appears in act descriptions (`:45`, `:91`, `:113`). Return digest shows `reserve/capacity` and sleep time to fill (`src/return_digest_ui.js:40-43`) | Refill: SHOWN elsewhere. Cap raise: NOT SHOWN |
| 5 | Gu Keeper sea 12 of 24 (aptitude 50%) | `src/world_packs/book_gu_keeper.js:13` (`capacity: 12`, `fullSea: 24`) | Not found in the Keeper life (aperture rank/stage rules live in `src/gu_aperture.js:21-60` and are not wired to this energy row; inference) | Rest requires `le(reserve, capacity-1)` with no reason (`book_gu_keeper.js:39`, `:150`), so the generic reason shows. Status text states the cap and the aptitude cause (`src/book_world_gu_keeper_domain.js:96`) and lost regen when full | Cap cause: SHOWN elsewhere. Raise: NO RAISE PATH (inference) |
| 6 | Aperture rank break (wall, 294,000 motes) | `src/gu_aperture.js:44` | Stones, nurturing (`:45-52`, `readAperture` `:182-183`) | `breakProgress`/`wallProgress`/`stonesNeeded` exist in the read; no caller outside `gu_aperture.js` found by grep | NOT SHOWN (headless law; no player surface found) |
| 7 | Single-gain skill XP cap per sitting | `src/skill_overflow_domain.js:10-14` (Frontier banks excess; default loses it) | Not raised; excess banked or lost by world row | Each row carries an in-world `reason` string | SHOWN elsewhere |
| 8 | Skill max level | `skill.max_level`, UI at `src/display.js:5275`, `:5639` ("Level X of Y"), capped bar class `:5634-5643` | Terminal by design | Level-of-max shown; recent-learning adds "(at its highest level)" (`src/recent_learning.js:60`) | SHOWN at block. No raise path is correct (ordinary skills stay useful: see F6) |
| 9 | Learning-law ceiling (Fire Conjuration "heat beyond control") | `src/data/skill_learning.js:11`, quote `src/skill_learning.js:4-6` | Terms text just: "Greater heat requires more power and control." | `ceilingFact` has no writer in `src` (grep: the just hits are the data row and the quote), so the ceiling not fires today (inference: dead until a source sets it) | NOT SHOWN, dormant |
| 10 | Watchcraft lesson | `src/data/skill_learning.js:1-5` (6 minutes, no ceiling) | n/a | Reasons name Tessa and place (`src/skill_learning_native.js:16`, `:28`) | No cap here (the prompt's "Watchcraft ceiling" does not exist in code) |
| 11 | Growth point allocation cap 3 | `src/data/growth_points.js:5` (`cap:3`) | Respec at a bed (`:7`); no rule raises the cap | "This allocation is full." (`src/growth_points.js:40`) | NOT SHOWN (the reason names neither respec nor how to earn points) |
| 12 | Home storage (shack 12, +8 basket, +30 box) | `src/home_model.js:50` (`homeCapacity`), `src/home_content.js:13-14`, `:22` | Fit a basket or storage box; improvements (`home_model.js:50`) | Deposit refusal "local storage is full" (`src/home_model.js:146`). Overview shows "N of M units used" with warn (`src/home_overview_model.js:102-104`) and names fitted fixtures just | Cap: SHOWN elsewhere. Raise path: NOT SHOWN |
| 13 | Away bank 7 days | `src/away_bank_domain.js:18` | +1 day per 30 played days via registered sources (`:24-31`); view exposes `capacitySources` with reasons (`:96`) | Overflow line states the cap and the minutes lost (`src/return_digest_ui.js:47`). `capacitySources` has no UI reader (grep: just the producer) | Cap: SHOWN at block. Raise path: NOT SHOWN |
| 14 | Stamina / health max | upstream stats (`max_stamina`, e.g. `src/main.js:1343`, `:1490`) | Skills and gear (upstream, not traced) | Vitals bars; reasons like "You need 3 stamina" (`src/book_world_lotm_clearance.js:41`) name the cost | Not traced; no remedy text seen |
| 15 | Money cap | none found (`src/money.js` has no max) | n/a | n/a | No cap |
| 16 | Household/habitat and Gu feeding stock | per-habitat capacities (e.g. `src/habitat_care.js:223`); Gu feeding is a hunger clock (`living_upkeep.js`), not a cap | Not traced | Not traced | Not audited (out of the time box) |

Counts: 16 rows. By class (a row can hold two, counted once by its worst class): SHOWN at block 2 (rows 8, 13 cap), SHOWN elsewhere 5 (2, 3, 7, plus refill sides of 1 and 4), NOT SHOWN 6 (4 cap, 6, 9, 11, 12 raise, 13 raise), NO RAISE PATH 2 (1 cap, 5), no cap or not audited 3 (10, 15, 16), untraced 1 (14).

## Top 5 gaps, ranked by stall likelihood

Likelihood is inference from how early and how often a player meets the block; none was observed in play.

1. **Klein Spirituality 0/3 has no raise path and a remedy-free refusal.** Every method use costs 1 of 3 (`book_world_lotm_ids.js:18`); a Tingen player hits "Recover enough energy..." within three uses, and the cap itself never grows. Minimal fix: (a) add `reason` text through the existing energy preview, mapping the two engine strings to "Spirituality is spent. Sleep at your lodging to refill it" / "Strain is at its limit. Sleep to cool off", at the owner that already writes the meter note (`book_world_lotm_host.js:86-89`); (b) a design decision, not a text fix: Weibao should decide whether a digested sequence raises capacity (the code has no operation for it, so a new energy `raise` op in `energy_resources.js` would be needed). Test to pin (a): add a case in the lotm host test that quotes the method at reserve 0 and asserts the reason names sleeping (find the nearest file with `rg -l lotmMeters tests`).
2. **Fang Yuan "You need N parts of essence in your sea."** (`book_gu_lead_day.js:54`, `:179`). The sea is 44 parts and many acts cost a large share, so this is the Fang Yuan equivalent of the feedback. The reason gives the shortfall but not the two ways out (stones, wait one part per `riSeaMinutesPerPart(44)`) and never mentions the rank-two break that raises the ceiling. Minimal fix: extend the reason string at both sites with the refill pace already computed as `seaPace` (`:45`) plus "or draw a stone". Rank-two pointer stays in the break scene's own description. Test: `tests/ri_lead_day.test.js` (assert the reason text for a short sea).
3. **Home storage "local storage is full."** (`home_model.js:146`). The overview knows the raise path (basket +8, box +30, `home_content.js:13-14`) but the refusal does not. Minimal fix: change the message to name the fixtures that add storage and the current cap, e.g. "Local storage is full (12 of 12). A storage box adds 30 units." built from `HOME_FIXTURES` rows with `effects.storage`. Test: `tests/home_domain.test.js` (deposit at capacity, assert the message names a fixture).
4. **Away bank overflow without the growth rule.** The digest says N minutes "went unbanked" (`return_digest_ui.js:47`) but not that the cap grows one day per 30 played days (`away_bank_domain.js:31`), even though the view already carries `capacitySources` with a reason (`:96`). It directly serves the "idle return is worth coming back to" goal. Minimal fix: when `r.dropped`, append `bank.capacitySources[0].reason`. Test: `tests/return_digest.test.js` (overflow case asserts the reason is in the line); `tests/away_bank_domain.test.js` already covers the source list.
5. **Growth allocation "This allocation is full."** (`growth_points.js:40`). It names no remedy; respec is stated only at the bed (`data/growth_points.js:7`). Minimal fix: reason becomes "This allocation is full (3 of 3). Reset it at a bed to move points." Test: `tests/growth_points.test.js`.

Watch list, not ranked: Gu Keeper rest at a full sea shows the generic reason because `le` carries none (`book_gu_keeper.js:39`); give it "Your sea is full (12 of 12); aptitude caps it at 12 of 24". The Keeper domain status already holds that sentence (`book_world_gu_keeper_domain.js:96`). Test: Keeper pack test (nearest file `rg -l book_gu_keeper tests`).

## Findings and limits

- F1 (fact): no energy capacity can be raised by any effect today; Klein's 3 and the Keeper's 12 are fixed, and Fang Yuan's 44 just changes by authored rank scene.
- F2 (fact): the home, away-bank and growth owners already hold the raise-path data in their own views; the refusal strings are where it is dropped.
- F3 (inference): the `heatBeyondControl` ceiling is dead code until something writes the fact; do not spend effort surfacing it yet.
- F4 (inference): rows 14 and 16 deserve a second pass (upstream stamina growth, Gu hunger clocks); not traced here.
- F5: the prompt's "Watchcraft ceiling" and "money cap" have no code behind them.
- F6 (fact): skill max level is shown as "Level X of Y" and is terminal by design; the standing "skills stay useful late" goal is a separate question from raise paths.

All fixes touch only reason strings or a view line, so none changes saves.
