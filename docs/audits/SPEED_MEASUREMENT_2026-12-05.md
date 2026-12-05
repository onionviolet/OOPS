# Speed report 2026-12-05 (measurement only, nothing tracked was edited)
Host: load 12-46 on 18 cores during runs, so wall times carry noise (CPU time tracked wall closely in node runs). Headless Chromium via scripts/perf/lib.mjs launchChrome; fresh context per run; bundle built by build.js in a temp tree (.local/speed-1205/tree) with private_packs symlinked; served unminified-cache-off over localhost (no gzip, so transfer is free here). Raw numbers: raw_numbers.json and the per-script json files.

## 1. Game load (measured)
| case | PLAY visible (3 runs) | median |
|---|---|---|
| new game | 2594, 2777, 2644 ms | 2644 ms |
| big save (2.3 MB checkpoint) | 9373, 9565, 9737 ms | 9565 ms |
First paint ~100 ms. Bundle 12.16 MB minified (3.7 MB gzip, 2.9 MB brotli, 34 MB map); V8 compile ~130-165 ms + module eval ~310 ms (trace), parse mostly off-thread. So bundle download/parse/eval is ~0.5 s of the 2.6 s: not the bottleneck. Largest bundle contents: src/world_packs 1.44 MB, docs/gm JSON 0.4 MB (CONTRACTS.json 262 KB), main.js 339 KB.
Save parse 5 ms, envelope validate 31 ms, stringify 5 ms (node, save_cost.mjs): negligible.
CPU profile (unminified build, same load path, 1 run each, so shares not medians):
- Static content registration, identical for every user: compileStructuredPack ~0.95-1.35 s inclusive (inspect2, validateJsonValue, check, copy, createSimulationRegistry, freeze). About 1 s of the new-game 2.6 s.
- Big save extra ~7 s: facts rebuild and first panel render over a 2 MB expansion state: buildSimulationFacts + readFactsFrame + visit2 + worldCompletionLifeFacts (self ~2.7 s), workshopPanelView/castInferenceOffers (~2.9 s incl, quoteInferences 1.5 s), simulationNativeContexts 1.3 s, buildCampaignContext 1.1 s.
Caveat: my first big-save runs lacked private_packs and hit "Your saved life did not load" (1.9 s, invalid); moved to invalid-no-private-packs/ and redone.

## 2. Simulation (measured)
Big save, headless runner, seed 7:
- step 60 min: 13.6 / 24.1 / 27.3 s wall (CPU 14.5 / 22.6 / 26.3 s) = 227-455 ms per game minute, median 402.
- step 1440 min (1 day): 407.6 s = 283 ms/min. Week 10080 min: not run; at 283 ms/min ~47 min (inferred).
- spans(60): 30.4 s = 506 ms/min, so span mode gives no gain here. spans(1440) did not finish in 300 s.
- Real browser, "Play banked time" path (awayBank.spend via simulationTestHooks.command): 60 min = 10.9, 10.8, 10.7 s (~180 ms/min); 240 min = 34.9 s (145 ms/min). The button spends 60 min, so each press is ~11 s. The bank held 12,960 min; draining it ~ 31-39 min (inferred).
- For reference, the same machine stays at idle/new-save speeds far higher (perf fixtures), so cost scales with state size.
Profile of 30 game minutes (step only, 10.2 s CPU, node --cpu-prof; prof/top-step.txt):
- simulationFacts/readFactsFrame/buildSimulationFacts/visit2: 30% incl, ~35% self over the top frames; rebuilt from the whole expansion state many times per tick.
- endSimulationRenderBatch -> render6 -> workshopPanelView -> castInferenceOffers: ~18-46% incl (headless DOM; the browser pays it too, see the 180 ms/min).
- persistExpansion 27%, of which validateExpansionState 19% and mutableSnapshot 10% (re-validating and cloning the full state per tick).
- Only ~5% is simulation rules proper. Fast-forward renders panels and validates state every tick.

## 3. Gate and pre-push (from logs, nothing rerun except two timings)
Stage times (s), serial, gate-impeccable1 / 2 / 3 / 4:
| stage | 1 | 2 (changed-only) | 3 | 4 |
|---|---|---|---|---|
| gate:save | 93 | 85 | 152 | 86 |
| check:flow | 163 | 122 | 211 | 128 |
| crowded idle ceiling | 47 | 40 | 53 | 42 |
| bundle matches HEAD | 14 | 10 | 41 | 8 |
| check:rules | 5 | 4 | 14 | 4 |
| tests | 729 (full) | 634 (test:changed --slow, 93 files) | 1012 (full) | 881 (full) |
| total | ~1052 | ~896 | ~1485 | ~1150 |
Same 8,983 tests (8,982 pass, 15 skip, 0 fail in every full run). Node-reported duration is 532 s / 711 s / 581 s vs 729 / 1012 / 881 s stage time, so 200-300 s per run is overhead outside node's test clock (planning, load-wait, shard start). Run-to-run spread 1.4x is host load.
Slowest files (log budget lines, 3 full runs): engine_game_seam 88-146 s, gu_lotus_route_play 83-141 s, cast_inference_adapter 79-117 s, facts_frame 71-109 s, cast_making_adapter 83-97 s, place_acts 75 s, ri_wild_gu 68-78 s, mood_thoughts 55 s, skill_carry 41-47 s, native_save_fixtures 29-34 s, engine_week_seam 29-42 s, gu_moonlight/vitality/lotus_essence play 25-49 s. 7-9 files over budget each run. Even with 6 at once the wall floor is set by the biggest files plus the serial stages (check:flow + gate:save + idle ceiling ~ 290-420 s run before tests).
Flakes: no failure in any of the four logs. The weekend log (WEEKEND_RUN_2026-12-04.md, A1) records 5 full-suite failures, all R1 fixture-worker timeouts at load 40-165; serial rerun passed 42 of 44, the other two passed with YAIRPG_TIMEOUT_SCALE=8. So the flake class is load-driven timeouts, not logic.
feedback_controls "re-pressing the shown tab names itself": NOT flaky and NOT in the gate. Ran twice on the working tree (HEAD cba816425): fails 2/2, 3.8 s, expected 'Already showing Actions.' actual 'Already showing Here.' (the actions-button press reports the Here tab). It is absent from every gate log: scripts/test_changed.mjs suiteFiles() lists only tests/*.test.js, so the 23 files in tests/headless/ and tests/simfuzz are never run by npm test or the push gate. The failure is therefore invisible to the gate.
(I could not resolve 075267845 as master HEAD; it is an older commit, the failing code is the same today.)

## Expected gains (inferred unless stated)
1000x is not reachable anywhere: the state is a 2 MB JSON graph that is rebuilt and revalidated per tick; fixing that is an order-of-magnitude change, not three.
- Tick/bank: cache facts per state revision, validate/clone once per batch not per tick, skip panel render during fast-forward. Profile shares suggest 3-10x (60 min bank from ~11 s to 1-3 s). 10x is a ceiling; sim rules proper are ~5% of the cost, so beyond ~20x needs a redesign.
- Big-save load: same facts and render code, so 3-5x (9.5 s to ~2-3 s), floored by the ~1 s static pack compile.
- New-game load: precompute/hash-cache the structured pack validation at build time: 2.6 s to ~1.2-1.5 s (2x). Bundle trimming (lazy-load world_packs, 1.4 MB) saves maybe 0.2-0.3 s.
- Gate: sums to 900-1500 s. Safe wins: run check:flow, gate:save and tests concurrently (stage sum 1050 s becomes ~750 s at best), split engine_game_seam/gu_lotus_route_play/facts_frame (each >70 s), and any tick speedup compounds because the heavy tests are play-length. Realistic 2-3x. Any 1000x claim would mean skipping tests.
