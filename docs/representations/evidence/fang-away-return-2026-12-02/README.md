# Fang Yuan’s eight-hour return

This replay starts from the earned guardians’ house checkpoint after the resisted
Moonlight Gu infusion. The player imports the tracked checkpoint, sleeps in the
bed, saves and closes the browser. Each return opens a copy of that browser’s
saved profile on the disposable game origin. The away branches move only the
browser wall clock before opening. The native control runs the ordinary sleep
ticks on a sibling origin for the same game time without a wall-clock absence.

The checkpoint and controls come from the existing [first-night route](../fang-yuan-first-night-2026-11-26/proof.json).
Use **Reports → While you were away** to spend banked time, **Wake up** to leave
the bed, and **Ready now → Go on with your current reserve** to proceed. Choose
**Fang Yuan’s search after the rain** through **Beginning**, then take the inn offer. It
quotes 20 minutes and two primeval stones.

## Observed choices

| Route from 14:39 and 14/44 essence | Game time after sleep | Essence | Untouched stones | Bank remaining |
| --- | --- | ---: | ---: | ---: |
| Spend two hours, then wake | 16:39 | 22/44 | 6 | 6 h |
| Spend all eight hours, then wake | 22:39 | 44/44 | 6 | 0 h |
| Play the same eight hours of native sleep | 22:39 | 44/44 | 6 | 0 h |

After waking early, **Ready now** offers a 22-minute top-up using one untouched
stone or an immediate departure with 22 essence. After the full sleep the sea
is full and **Go on with your current reserve** is the available next action.
Both routes can afford lodging. Choosing it settles one two-stone payment
and leaves four stones, including after Save/reload and literal Export/Import.
The room offer is absent after re-entry. Both sleep routes retain the same
carried items as the sleeping checkpoint.

The first replay showed time banked and essence in separate parts of the
screen. It gave no estimate of how much recovery still needed to be played.
The Reports row now shows the current reserve, time left to fill it and the
option to wake. The recovery and lodging rules are the same ones used by
ordinary play.

## Act on the tradeoff

The earlier replay established that both wake times can afford the inn. The
follow-up uses the existing stone refill, then pays for the room and green
bamboo wine on both routes. In Reports, read the reserve and time remaining
before waking. After an early wake, **Ready now** quotes **Fill the remaining
sea from a stone** at 22 minutes and one untouched stone. Fang keeps the stone
as a partly drawn item. The inn and wine each require two untouched stones.

| Route from the same sleeping save | Full reserve | At the grove | Bank left | Stones left after room and wine |
| --- | --- | --- | ---: | --- |
| Wake after two hours and top up | 17:01, 44/44 | 17:26 | 6 h | 1 untouched, 1 partly drawn |
| Spend all eight hours asleep | 22:39, 44/44 | 23:04 | 0 h | 2 untouched |

Using the stone reaches the same grove action 5 h 38 min earlier and keeps
six hours to use later. Full sleep preserves one more untouched stone. Both
routes finish with one jar of wine and the option to set it out in the grove.
Save/reload and literal Export/Import kept the game clock, reserve, bank,
stone types and wine. The room and wine offers stayed settled after return.
These times use the Gu Yue header. In the December 2 replay, after import the
generic **Right now** line in Reports was two hours ahead on both branches.
The Gu Yue header and saved clock agreed. [Played tradeoff](tradeoff.json).

The follow-up started at `d5877c297` and rebuilt the same game bundle
`cb98896b3e5f5da5fea0b0e714c92a67d50291f8f7c689d0df8d5f5e7ea2155d`. The
repeat run uses the original earned house checkpoint and the same visible
controls:

```sh
BUILD_OUT="$PWD/.local/fang-away-tradeoff/game" npm run build
FANG_TRADEOFF=1 node tests/fang_away_return_browser.mjs .local/fang-away-tradeoff/game .local/fang-away-tradeoff/replay
```

### December 3 Reports clock check

Reports now reads Fang’s Gu Yue calendar from the same projection as the
header. On rebuilt bundle
`c548fca565470b666bd7deb7a0df3e0bedfbe57be4e6c7dcb1330cc979d1d8b4`,
the same earned save and both routes replayed through Save, reload, Export
and file Import. At the grove, Reports showed **17:26** after the early
stone and **23:04** after full sleep. Both room and wine payments settled
once. The 29 focused Reports, Harry, and Tingen checks passed. Browser proof
and captures are under `.local/fang-reports-clock-2026-12-03/replay`.

## Compatibility and longer return

The compatibility replay removed the bank field from the earned save, which
already lacked a recovery anchor. Opening it after twelve wall hours showed
an empty bank and the original 14/44 reserve. An hour of played sleep took it
to 18/44 with six stones. A separate ten-hour return finished eight game
hours of sleep at 44/44 and still had two hours banked. Reports told Fang
to wake with a full reserve and keep the bank balance.

A reader opening the return screenshot without a click path chose **Spend
1 h of banked time** first and could identify the reserve, bank balance and
time to fill. The one-stone offer appears after **Wake up**, where the
player can read its price before making any commitment.

The current desktop bundle is `cb98896b3e5f5da5fea0b0e714c92a67d50291f8f7c689d0df8d5f5e7ea2155d`.
[Browser replay](proof.json). The shared save gate also passed on this bundle
for Fang, Klein, Ryan and Alden. M2 still needs the other lead lives’ eight-hour
returns.

## Atlas replay

On Fang's existing card, **Open the sleep and stone tradeoff replay** opens
the two purchase branches that establish the time and stock difference.
Chromium found Fang through **Find → Game route evidence**, opened the exact
pinned tradeoff record and returned to the same card with Back.
[Tradeoff Atlas browser check](tradeoff-atlas.json).

Use **Find → Fang Yuan → Game route evidence → Fang Yuan · house, inn and
breakfast → Open the eight-hour away-and-return replay**. Chromium confirmed
the pinned proof opened and Back returned to the same card. The older
combined first-night, breakfast and half-stone route remains Partial. The
Atlas correctly reported that its ambient checkout build differed from the
isolated gameplay build used for this proof. [Atlas browser check](atlas.json).

The older Taylor and Fang pins were checked against their actual claims
before updating. Taylor’s desktop record still identifies the coordinator’s
1280×720 replay. Fang’s qualified first-refinement reading was unchanged in
the relevant section. The broader Atlas test run passed 355 of 356 checks.
The existing typed multi-reference handoff test failed the same way on a
clean checkout of `37dd9ccde`.

## Reproduce

From the repository root, with Chrome available:

```sh
BUILD_OUT="$PWD/.local/fang-away-2026-12-02/game" npm run build
node tests/fang_away_return_browser.mjs
BUILD_OUT="$PWD/.local/fang-away-2026-12-02/game" npm run gate:save
```

The harness stores screenshots in the ignored replay directory and reads the
exact bundle returned by the browser. It uses the test clock for deterministic
timing and reads save facts to confirm what the visible controls did. The
away path itself advances via the visible Spend button.

## Source scope

The previously prepared English volume 1, chapter 10 reading supports the
initial encounter and the difference between natural recovery and stone
recovery. Edition alignment retains its existing qualification. The timing of
the optional house sleep, the decision to wake early, the bank controls and the
availability of the top-up are authored game behavior. The replay stands on
the tracked earned save and browser evidence.
[Qualified source record](../../../gm/dispatch/cross-world-systems-2026-11-07/READ_AHEAD_USE_2026-11-08.md)
