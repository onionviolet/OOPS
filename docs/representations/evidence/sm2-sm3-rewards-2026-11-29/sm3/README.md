# Shared defeat credit (SM3)

The normal entry (PLAY) loaded a fresh Village life. A fixture save used the generated field and party state from `scripts/party_browser.cjs` with a level 4 hero. The page's own controls asked Lio, began Mara's road challenge and started the braced contest. Mara yielded. Reports names each share: the player's, Lio's, the pool they split and what the partner bond added in each direction. The player's XP bar moved by the player's share. Lio's share is kept on his own actor as the fact `party.xp`.

| Moment | Laptop | Desktop |
|---|---|---|
| Won contest, shared credit in Reports | [1366](shared-credit-1366.png) | [1920](shared-credit-1920.png) |

The [receipt](proof.json) records the served bundle, both viewports, the Reports line, the player's XP before and after, Lio's recorded share, zero horizontal overflow and zero page errors. Save, reload, Export and Import left the player's XP and Lio's recorded share unchanged. Each viewport used a fresh origin. The capture script is `scripts/capture_shared_credit.mjs`.

The solo case (Lio released before the end), the held-out rows (Azarinth's fixed pool, Dragoneye's bonded pair, Dungeon Crawler Carl and Randidly party shares) and the saved-record settlement are covered by `tests/shared_credit.test.js`. Lio has no level system yet, so his share is a recorded amount, not a level.
