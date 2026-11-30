# Census receipt: round 3 and round 4 rules rows (lane L4)

Run on the Mac on 2026-11-29 (local time), reading the primary checkout's private rows through `ATLAS_READER_ROOT`.

## Cause and fix

`census-worlds.mjs` listed only the first 14 worlds and fixed every folder to `lead-run-2026-10-30`. It now also lists the 13 round 3 and ark worlds plus the two rulebook sets, each with its own run date. `census()` honors `ATLAS_READER_ROOT`, as the Atlas reader views already do. `atlas_refresh.mjs` needed no change.

## Before and after

Before: the 15 added worlds had no census row. The 14 original worlds have the same counts before and after (55,131 raw, 52,207 located, 456 classified). The 15 added worlds bring 37,840 raw, 35,714 located and 42 classified.

| World | Raw | Located | Classified | Acquisition | Enforcement | Reset |
|---|---:|---:|---:|---:|---:|---:|
| motf | 3117 | 2976 | 1 | 226 | 94 | 3 |
| eld | 1166 | 1096 | 10 | 100 | 42 | 3 |
| stc | 516 | 493 | 1 | 22 | 29 | 0 |
| pl | 472 | 409 | 0 | 16 | 32 | 1 |
| wtc | 2861 | 2601 | 5 | 181 | 90 | 21 |
| mb | 1919 | 1805 | 0 | 113 | 76 | 20 |
| boc | 1337 | 1254 | 0 | 88 | 34 | 2 |
| sg | 1538 | 1479 | 0 | 209 | 76 | 52 |
| mm | 2499 | 2385 | 0 | 177 | 41 | 3 |
| dc | 1193 | 1111 | 2 | 53 | 38 | 7 |
| dl | 922 | 819 | 0 | 45 | 10 | 6 |
| rune | 2015 | 1879 | 7 | 93 | 81 | 8 |
| ark | 7973 | 7582 | 12 | 476 | 406 | 39 |
| cyberpunk | 4487 | 4189 | 0 | 81 | 144 | 10 |
| shadowrun | 5825 | 5636 | 4 | 96 | 76 | 14 |

## Rulebooks

"Parseable" counts rows with a full locator, before the label and duplicate filters that produce "Located" above.

| Prefix | Shard files | Raw | Parseable |
|---|---:|---:|---:|
| cp2020 | 65 | 752 | 674 |
| cpchrome | 25 | 203 | 157 |
| cpfriday | 7 | 104 | 104 |
| cpgen | 49 | 376 | 367 |
| cpkit | 11 | 203 | 203 |
| cpnight | 47 | 332 | 286 |
| cpred | 115 | 1205 | 1124 |
| cpv3 | 73 | 1034 | 1034 |
| cpview | 13 | 190 | 190 |
| cpwelcome | 11 | 88 | 82 |
| sr5 | 123 | 1644 | 1574 |
| sr6 | 86 | 1252 | 1236 |
| srbody | 49 | 754 | 738 |
| srclutch | 47 | 481 | 481 |
| srfaster | 65 | 714 | 700 |
| srfiring | 41 | 425 | 425 |
| srwyrd | 43 | 555 | 538 |

## Quarantine

The census reads only the top of each run folder. 123 sr5 shard files were counted, the highest being `sr5c489`. The `quarantine-not-shadowrun-2026-11-28/` subfolder holds 254 files, none sharing a name with a top-level file. `tests/atlas_census_discovery.test.js` pins the exclusion with a fixture.

## Known gaps

- Rows with incomplete locators stay unlocated: Cyberpunk 266 (234 shaped `en bB pdfN pN` with a literal B, 23 `pdfN/pN`, 9 `pdfN pN`), Shadowrun 133 (82 literal B, 37 `pdfN pN`, 14 `pN pN`), ark 38, Worth the Candle 25 and Pale Lights 9 (`pN`). The shared locator parser was not widened.
- The mechanism patterns were written for LitRPG text. The added worlds classify 42 of 35,714 located rows. No precision review covers these new matches. `shadowrun.other.trailer-hauling`, counted as SM4, looks like a false positive. Treat rulebook matches as leads, not evidence.
- SM3 and SM2, ranked first and second, merged in c95d0b860. Proof folders exist under `docs/representations/evidence/sm2-sm3-rewards-2026-11-29/`, but `systems.mjs` loads no receipt for either, so the ranking still treats them as unbuilt.
- "Next foundation slices" changed. SM7 left the list because the fresh snapshot holds its play receipt. The 15 added worlds lower the mean density and add a third world to SM3, which now ranks first.

## Checks

- Focused tests (census, census discovery, census details, Atlas refresh, world refresh, Atlas systems): pass.
- `check:rules` and `check:arch`: exit 0.
- `test:changed` against the base commit: 10 files selected, 44 of 48 tests pass, exit 1. The four failures are in `atlas_find_routes.test.js` and `atlas_native_evidence.test.js` (native evidence pins) and the same four fail in a clean checkout of the base commit.
- Worktree Atlas build: 53 worlds read, no failures. Archive startup proof passed. Play label audit: 193,287 rows, 0 mismatches on the second run. The first run stopped with "Atlas switched snapshots during the audit" after the server rebuilt the snapshot for a newer batch collection.
- Not run: a browser check of the Atlas Systems page.

## Still to do

`npm run atlas:refresh` pulls from the Mac over SSH, so it does not run on the Mac itself. After merge, run it on Windows with `--rebuild`, since the reader inputs are unchanged. The primary checkout's Atlas snapshot was not touched.
