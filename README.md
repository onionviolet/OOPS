# OOPS

Optimistic Progression Simulator. It's a text RPG where every world has its own rules, economy and way to get stronger. The extra O is there because I like it.

It started as a fork of Miktaew's [Yet Another Idle RPG](https://github.com/miktaew/yet-another-idle-rpg), which I liked enough to want to see how far the idea could go. I moved it onto the newer v0.6 code in October 2026, and it has grown into its own game since then.

You can live as a nobody, a sidekick or the main character, and you can keep more than one life going.

I direct the game and AI tools write a lot of the code and text. Some of it has only been tested by agents, so expect weird balance.

## Run it

```sh
npm install
npm run build
npm run serve
```

Then open http://127.0.0.1:8123.

Export your save before you update, because the format still changes.

The [guide](docs/GUIDE.md) covers the Mac app, the World Atlas and modding.

[MIT license](LICENSE), same as the original. Thanks to Miktaew.
