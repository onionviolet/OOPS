# OOPS guide

The longer version: features, the Mac app, the World Atlas and modding.

**Optimistic Progression Simulator.** A text RPG about living in worlds that each have their own rules, economy and way to get stronger. The extra O is there because I like it. **It's a work in progress: balance is rough, some of it is only agent-tested, and the save format is still moving.**

## Huh?

OOPS started as a fork of Miktaew's [Yet Another Idle RPG](https://github.com/miktaew/yet-another-idle-rpg), which I liked enough to want to see how far the idea stretches. The setting isn't meant to be a skin. Each world plays differently, and you can live as a nobody, a sidekick or the main character.

I direct the game. AI tools write a lot of the code and game text, research and prototype mechanics, and make some of the visuals. Some changes have only been tested by agents so far and are still waiting on a human playtest.

## The fun parts

- **Whole lives in book worlds.** Start a life in Tingen (a Lord of the Mysteries setting) from the village and keep both lives going, each with its own progress. In the distributable build, Fang can awaken, refine his first Gu, win the academy prize and decide how to pay for its next meal. Harry has a playable route from his household to Hogwarts, and Tingen has public starts of its own. The longer Klein campaign also uses local development material.
- **Standing that does something.** Finishing a village watch shift earns local reputation, which changes trade prices. Confiscated property really leaves your inventory, and jail time moves the clock.
- **Growth.** Skills evolve in place, fuse and consolidate, and sleeping in the village hands out growth points to spend on them.
- **Combat with some teeth.** Enemies get counter-traits, parries and counterattacks actually resolve, and encounters and rewards scale with how dangerous the zone is.
- **Idle travel you can replay.** Known routes are drawn from shared map positions, and an idle walk can be recorded and replayed.
- **A World Atlas.** A separate dev tool that shows each world's places, rules and cheats with their sources, and where each one is playable in the game. It also tracks how far I've read in the source books.
- **A Mac app.** A Tauri build that can offer a new version and let you save and reload into it.

What changed in each version is in [changelog.html](../changelog.html), which also keeps the upstream YAIR history.

## Run it

In the browser (needs Python 3 for the local server):

```bash
npm install
npm run build
npm run serve
```

Then open http://127.0.0.1:8123. On Windows, if Python 3 is `python`, serve with `python -m http.server 8123 --bind 127.0.0.1` instead.

The World Atlas: `node prototypes/world-atlas/serve.mjs`, then open http://127.0.0.1:4178/#workbench/handoffs.

The Mac app (needs Rust): `npm install`, then `npm run tauri:install` builds `Yet Another Idle RPG.app` into `~/Applications`. `npm run desktop` builds a snapshot of the current files and opens it. More in the [desktop setup guide](../desktop-tauri/README.md).

## Modding

Run `npm run build` after editing the source, and run `Verify_Game_Objects()` in the browser console to check content values and references. The [upstream development repo](https://github.com/miktaew/yet-another-idle-rpg-dev) may have fixes or examples you can borrow. If you share a mod, credit the project you based it on.

### Adding content as files

An optional pack is a folder under `private_packs/` (ignored by Git) listed in `private_packs/manifest.json` as `{"schema":1,"packs":["<folder>/pack.json"]}`. A pack can add a world with a place, people and timed work, and a passive skill that its own work raises. [The example pack](../tests/fixtures/packs/example.lantern/pack.json) does both. Start the game, open **Worlds** and visit it.

Remove the folder and older saves still load: you return to the Village and the practice waits in the save until the pack is back. A pack reaches only its first place for now, and it cannot add items yet. `media` entries (`image`, `sound`, `model`) are accepted and not drawn yet, so the text is what shows.

## Versions and changelog

The first release needs a playable arc that reaches a payoff and gives you a reason to keep going. Fang’s academy opening passed that check on the December 3 distributable snapshot. The final build still needs its release checks. [Release comparison](reviews/YAIR_RELEASE_SCALE_2026-11-08.md) · [direction](USER_VISION.md#scope-and-sequencing)

## Jank

- Content depth is uneven: Klein's route is way ahead of everything else.
- Use **Export** to back up your save before updating. The browser and the desktop app keep separate saves, so use Export and Import to move between them.
- `v0.1.0` is held back for the first properly playable release. Until then it's `v0.1.0-dev.N` milestones.

Current plans live in [PROJECT.md](../PROJECT.md), and agents should start at [AGENTS.md](../AGENTS.md).

## License

MIT, same as upstream. Miktaew's copyright stays in [LICENSE](../LICENSE). OOPS started from the YAIR v0.6 development source, and YAIR was inspired by Proto23.
