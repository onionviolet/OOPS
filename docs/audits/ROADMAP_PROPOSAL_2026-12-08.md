# OOPS roadmap proposal: now, three months, a year and beyond, 2026-12-08

**December 14 working routes.** Follow [Village arrival and return](../MAIN_GAME_ROADMAP.md#village-arrival-and-return) for the unresolved balance question and [three Atlas trials](ATLAS_TO_PLAY_2026-12-12.md#three-december-14-trials) for exploration, an original life and review of existing readings. The comparisons are proposals. The dated horizons below remain historical context.

Status: a proposal by Claude, 2026-12-08. Each item is a proposal unless its row says **Accepted** and links his words. The goal and horizon come from his answers to the scoping questions on 2026-12-08. The near term carries his "accept all the defaults" answer to the provenance review that day ([D1 to D7](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). [END_GOAL](../END_GOAL.md) stays the milestone owner, and this doc does not edit it or USER_VISION; the edits it would need are listed at the end. Bands are sizes, not promises: his weekly budget is blank, so the order follows dependencies.

His requests: "what about creating a comprehensive roadmap of short term and long term for each?", then "be ambitious".

## The goal, in his words

His answer on 2026-12-08, asked for OOPS's end state:

> Multiverse RPG, mainly for me but release(able)

On the horizon:

> 3 months to 1 yr, but we dont need to be limited by time espectially with increasing ai capability

It sits on his standing 11-26 line, "Keep OOPS a progression RPG with idle play" ([his words in the November log](../gm/USER_VISION_LOG_2026-11.md#coordination-direction-2026-11-26), quoted on [END_GOAL](../END_GOAL.md#the-goal-in-his-words)), and on why the protagonist walkthroughs exist ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)):

> The world playtrhough plans is primarily dev build through to flesh out the world and cover all the gaps, since everythign the protaginsts has to be in contact with will be implmented for the normal and alternative playtrhoughs? (2026-11-03)

Everything below those quotes is my reading of them, labelled as a proposal.

**What the goal means for the plan (proposal).** *Multiverse* points the milestones that matter most at what only this game can show: carrying power from one world into another, and a journey that survives a death. *Mainly for me* points each milestone at something he can watch or take over, ahead of a stranger's onboarding. *Release(able)* sets two separate bars: `v0.1.0` on his [YAIR release scale](../reviews/YAIR_RELEASE_SCALE_2026-11-08.md) first, then a build a stranger could download and run without help.

## Where it stands

- **M1 to M3 met** on END_GOAL.
- **M4** has receipts from the Dec 3 candidates. The physical 8 GB run no longer gates it (D4). It still owes the installed rerun and full suite on the current candidate.
- **M5, `v0.1.0`,** waits on M4, a measured memory budget (none is set yet), S1 and his yes to push.
- **Play freedom is thin outside the Village.** Headless counts from 12-08: the Tingen local has 2 self-directed acts before one Report-in press, the Hogwarts student 0 of 6 ([alignment](VISION_ALIGNMENT_2026-12-08.md)).
- **Combat is further along than this roadmap first assumed.** The fight pauses when a guardian's shell breaks (`c2ce8a268`, 12-07), and the layered wolf pack and a playable stone guardian landed on 12-08 (`9facb40ef`).
- **Continuation exists as a quiet slice.** Life ends close their posts, and a new life can carry learning echoes (`continuation_*.js`). No moment shows it from the normal entry yet.
- **Crossing has rules, not play.** The [cross-world rules](../CROSS_WORLD_RULES.md) XWR1 to XWR28 cover carriers, edges and what keeps its worth across a crossing. No playable crossing exists.

## Near term: his D1 to D7 yes

His yes on 2026-12-08, recorded in [USER_VISION](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08). The bands below keep this order.

- **D1:** design rulebooks are reference; path rules say "consult".
- **D2:** a progression RPG with idle play. Density means in-world choices on the Day view, and the pay, rent and eat rows are chores to trim.
- **D3:** each play slice ends with a clip he can watch or take over, and it waits for no review.
- **D4:** `v0.1.0` on the YAIR scale plus a measured memory budget, with S1 inside it. The push waits for his yes.
- **D5:** no new wage mechanics. A local's second pursuit comes through existing verbs.
- **D6:** old saves are dev fixtures, not a push gate.
- **D7:** no new world depth until a Tingen local passes S1, then Hogwarts.

## Web play, checked on 2026-12-08

After reading the first version of this doc he added, on 2026-12-08 (from his scoping answers that evening, not yet in the repo vision log):

> OOPS should also be web playable too perhaps, dconsider cookieclicker. style?

**Verdict: web play is close, because OOPS already is a web game.** [AD39](../RULES_INDEX.md#mechanisms) keeps one web codebase that runs in the browser and in the Tauri host, and every gameplay proof already runs on a rebuilt browser build at a fresh origin. What a public web link still needs:

| Part | What exists | What a public web build still needs |
| --- | --- | --- |
| Running in a tab | `npm run build` writes `index.html` and `dist/bundle.js`; `npm run serve` plays it locally. | Static hosting, for example GitHub Pages from this public repo. Publishing needs his yes. |
| Saves | `localStorage`, with saves over 256K characters compressed (`src/save_storage_codec.js`); Save, Export and Import files; a flush on tab close (`src/main.js`). | A check of the largest earned save against browser storage limits (around 5 MB per site in common browsers). If saves outgrow it, IndexedDB is the fallback. |
| Offline gains | The away bank banks time and settles it on return; M2's return replays ran in the browser. | Settling by wall clock when a tab reopens after hours, with the return recap pausing for choices, as he asked on 10-15. |
| Private packs | The Dec 3 tracked-only candidate loaded public content with no private packs. `build.js` links `private_packs/` into a build when the folder exists. | Build the web release from a tracked-only checkout, and check that no private pack path or book text is served. |
| Memory and load | The bundle is about 12 MB, with a 34 MB source map. D4 asks for a measured memory budget. | Leave the source map out, compress the bundle, and hold the same memory budget D4 sets for desktop. |

**Browser idle conventions (proposal).** Read "cookieclicker. style" as the conventions of browser idle games, not Cookie Clicker's content or look:
- *Fits:* an instant start in a tab, autosave, offline gains on return with a short recap, and numbers you can watch climb (skills, banked time, essence). These match "a progression RPG with idle play" and his "it should be able to level up passibely" ([10-13](../gm/USER_VISION_LOG_2026-10.md#food-benefits-and-famine-consideration-2026-10-13)).
- *Fights D2:* a big button to click for currency, buying the same upgrade in bulk, and pop-ups that reward clicking fast. Those are chores, and D2 counts density as in-world choices on the Day view. Clicking stays a way to make a choice, not the loop.

## Band 1: now, the next two to four weeks

Each moment is judged by the [checkpoint rule](../../PROJECT.md#current-focus): a commit plus a capture or replay from the normal entry at 1920×1080, with 1280×800 as the stress check. Persistence changes also need save, reload, export and import (AD43). Each play moment ends with a clip (D3).

| # | Moment he can watch | Depends on | Status |
| --- | --- | --- | --- |
| S1 | As a fresh Tingen local, walk to the street market or the fortune-telling tent the Klein side built, and do something there that isn't your job. | Which Tingen start reaches the tent first, and whether a low-spoiler local may enter the North quarter (fallback: the docks). | The order, locals first, is **Accepted** ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). S1 ships inside `v0.1.0` (**Accepted**, [D4](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). The moment is a proposal. |
| S7 | Meet the stone guardian in a real life, watch the shell layer peel away, and have the fight pause when it breaks so the next move is a choice. | The pause and the guardian are built. This is the normal-entry capture and the clip. | Proposal. His 12-07 ask: "show me how the layers peel away in the current build" ([12-07](../USER_VISION.md#health-bars-that-reveal-the-fight-2026-12-07)). |
| S2 | The next Klein slice, past KJ3BQ, ends with two lines: the chapters it reached, and one act a Tingen local can now take. | Runs beside S1, on the decision sheet's defaults. | The two-line report is **Accepted** ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). |
| S3 | Ten timed minutes as the S1 local with Reports closed, counting the choices made. | S1 | Proposal, reported and not gated: his answer on baselines was "None yet". |
| S4 | At one canon beat, Klein sees an off-book option shown as open, takes it, and the day goes on. | S1, by the accepted order. The agent picks the beat. | Opening the seat and its order are **Accepted** ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). The slice is a proposal. |
| S5 | The installed app reruns the M1 to M3 routes and the S1 route on the current candidate, inside a measured memory budget. | S1 | Closes M4 and sets the budget D4 asks for. |
| R1 | **`v0.1.0` is tagged.** Its headline is Fang Yuan's academy opening, with the S1 Tingen local beside it. | S1, S5, the YAIR scale, his push yes | Proposal for the headline. The Dec 3 [distributable candidate](../reviews/YAIR_RELEASE_SCALE_2026-11-08.md#distributable-candidate-december-3) already supports Fang's opening. |

Codex's wage-or-contact second pursuit for Tingen locals stays dropped under D5. The trim of the pay, rent and eat rows (D2) can ride along with S1.

## Band 2: about three months

The multiverse starts to show. Every moment here is a proposal.

| # | Moment he can watch | Depends on |
| --- | --- | --- |
| Q1 | A Hogwarts student skips a class to go to the lake, and the timetable reacts the next day. Harry's seat opens on the same terms as Klein's. | S1, then Hogwarts as D7 orders |
| Q2 | **The first crossing.** A character who earned something in one world crosses to another, keeps one power, sees another converted or left behind, and reads one Reports line naming the terms. | One edge built under XWR: a carrier, its authority and its carry terms. Pair and carrier are decision RD2. |
| Q3 | **Death and continuation.** A life ends in a fight it could have fled. The next life starts, carries a learning echo, and the Journal shows the old life paused. | The continuation slice, surfaced from the normal entry. Heirs stay deferred (10-30). |
| Q4 | A Gu-world ordinary start (the Gu keeper) passes its own S1: somewhere public, something that isn't the job. Fang Yuan's seat opens after it. | S1's pattern |
| Q5 | A fight bar tells a story: one enemy whose health runs past its bar, from his 12-07 idea list. | S7 |
| R2 | **A link a stranger can open.** A web build of the public S1 life starts in a browser tab with no install, autosaves, and on return after hours shows what the away time produced. The same content ships as a desktop download. Thirty minutes of play need no developer step and no private pack. | R1, then the web checks above. Public content by default, unless RD4 says otherwise: Klein's lead and cast-dependent beginning need private packs. |
| SH1 | **A one-minute showcase.** A public page links the web build and a clip of under a minute: the S1 local's free act and the S7 shell break. | R2 and the S7 clip. Publishing needs his yes. |

## Band 3: a year and beyond, assuming rising AI capability

Proposals. The bet: if agents keep getting better at reading sources and building packs, the cost of a new world falls from weeks to days, and the limit becomes verification and taste, not authoring.

| # | Moment he can watch | What it assumes |
| --- | --- | --- |
| Y1 | **One journey across three worlds.** A single self lives in one world, dies or crosses, and arrives in a third with power that was earned twice, with idle routines running in each world it left. | Q2 and Q3, plus loop-neutral rules (END_GOAL R1) so routines settle across worlds. |
| Y2 | A home between worlds: a hub he can return to, where carried things are stored, compared and spent. | XWR's hub rules and Q2's edge |
| Y3 | Every lead seat that has a built world opens, with canon as the default course and off-book options open. | S4's pattern per world |
| Y4 | A new book world goes from source to a first playable ordinary day in about a week, with held-out canon checks. | Agent reading and pack building at higher capability; the [procedural core](../PROCEDURAL_CORE.md) carries the checks. |
| Y5 | A map view of the same world: walk the places the idle game already knows, as a second view over one model. | END_GOAL R1 to R4 |
| R3 | A release a stranger could play for hours: settings, a guided first life, saves that carry across versions where it is cheap. | R2. On 11-07 he called migrate-on-load a long-term idea, not a gate (D6). |

## Band 4: ten years, beyond text (added 2026-12-09)

Proposal by Claude, 2026-12-09. His asks that day: "OOP 10 year goal of maybe being more than text based? more to consider?", then "for visual styles, we can map out possibilities, like the future forge ones can potentially be transferable to the OOP in the far future", and "maybe styles like ZZZ or genshin or wuthering waves would also be implementable".

**Reconciled 2026-12-09 with his answer.** After the first draft of this band he said:

> For OOPS, willy nilly implementing 2d takes away from fleshing out all the little problems that is there right now? more to consider? So representations has to be done and improved in other ways rather than slapping 2d representations, but there are always ways I am not sure myself what is most optimal

> OOPS shoudnt be constrained and be bland, there is plenty we can do with effects and more even in such a canvas,

It agrees with his 11-01 verdict on the pictured home ("Meh, I feel like the 2d representation doesnt help, but instead if we had a better version of what proto23 had that would be better, consider if this would be different for the other oens", [11-01](../gm/USER_VISION_LOG_2026-11.md#functional-proto23-style-ui-over-the-pictured-home-2026-11-01)) and with his 11-20 clarification that responsive, animated and expressive UI need not add a mechanic or decision ([USER_VISION, UI and look](../USER_VISION.md#ui-and-look)). So this band now reads:

- **In OOPS web, representation improves inside the current canvas:** effects, motion, world looks, narrative interface elements, sound and earned views. 2D art and maps are not the route there, and the little problems in play come first.
- **2D and 3D art lanes belong to OOPS full,** where he is not yet sure what is best, so they stay experiments, not defaults.
- **Two corrections to the first draft.** It put a walkable 2D map at the centre and missed the 11-01 verdict. It also said every visual layer must serve a decision, which his 11-20 clarification already rules out for effects and feedback. That test now applies to replacing a working panel with a picture, and no longer to effects.

**What already exists, so this band builds on it rather than restarting.**

- **The ladder.** [E8F's beyond-text section](../emergent/E8F_ADJECTIVES.md#when-the-game-moves-beyond-text) (10-10) set the stages V0 text, V1 glyph field, V2 tiles and sprites, V3 2D animated scenes, V4 3D, V5 audio and V6 generated art. Each medium gets a presentation table keyed by adjective, and anything without a row falls back to the next simpler medium, ending in text. It also lets each world change the table.
- **The world hook.** [DSG12](../../DESIGN.md) already lets a world family carry its own look (LOTM first), and [DSG16](../../DESIGN.md) says the player's Appearance beats any world's look. Graphite is the default skin (DSG2), with Luminous Gothic selectable.
- **The model.** END_GOAL R3 and R4 keep places positioned and let any later view read the same facts.

So "beyond text" means adding presentation tables and skins over one model. It never means a second game.

### Moments ten years out (proposal)

| # | Moment he can watch | Version | Stage |
| --- | --- | --- | --- |
| T1 | Each world looks like itself: Tingen as Victorian print, the Gu world as ink and scroll, the cheat as manhua panels. Powers crack, burn or rewrite the interface itself, his 10-10 "shattering ui pannels". | Web | DSG12 and DSG17 grown |
| T2 | Interface elements that tell the story: stacked health bars that peel layer by layer, an enemy whose bar runs past its frame (his 12-07 entry), progress and message condensing absorbed from references. | Web | V0 |
| T3 | One effects layer keyed by adjective and event: a haunted inventory with a ghost duplicate, a domain tinting the screen, a cursed tooltip that resists opening (E8F, 10-10), plus tactile clicks, animated actions and subject reactions (11-20). | Web | V0 to V1 |
| T4 | Views earned through feats, skills and knowledge (11-10), and sound layered by place (E8F V5). | Web | V0, V5 |
| T5 | Scene panels, animated portraits and a map where position drives the choice. In web only if one beats a better panel, judged against the 11-01 verdict. | Full | V2 to V3 |
| T6 | A 3D scene for the few superlative moments: a sealed artifact opening, a god looking at the screen (his 10-10 "a god looking at the screen and shattering the entire run"). | Full | V4 |
| T7 | Every surface of OOPS web still plays in text, idle included. | Web floor | V0 |

### Style lanes, each with its own roadmap (proposal)

A style here is one presentation table plus one skin. Lanes are options to try, not commitments, and several can coexist because DSG16 lets the player pick. Since 12-09, ST4 goes first, and the art parts of ST1 to ST3 belong to OOPS full.

**ST1. Carry over Forge's style.** Forge is still choosing its look: his 12-08 yes put style and tile density on one look at the Mara capture (Forge Y3, with a Sakami-style pixel baseline). Whatever Forge picks can travel, but as specs and assets, not code, because Forge draws in Java with libGDX and OOPS is plain web.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| Nothing in OOPS. Forge settles its look. | Write Forge's choice as a portable kit: palette file, frame (9-slice) rules, portrait grid and pipeline, light banding. Forge's `tools/art-pipeline/palettes/` is the start. In OOPS web, the frame, type and palette rules apply; portraits wait for OOPS full. | In OOPS full, one world family gets a V2 table and pixel portraits from the kit. | A shared style registry both games read, so a portrait drawn once appears in both. |

**ST2. Anime illustration in the ZZZ, Genshin and Wuthering Waves direction.** The part that fits OOPS is 2D: cel-shaded portraits, splash art at scene beats, and the comic-panel, screen-glitch interface ZZZ leans on, all of which HTML and CSS can do today. The target is the genre (anime cel-shading, bold panel UI) with original characters, frames and icons, never those games' assets or a copy of their screens.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| Write the style in words and a board of original references, not a game title as the brief. | One Appearance skin in this direction (panel frames, type, motion) over today's text, with no art yet. | In OOPS full, cel-shaded portraits for one public or original world. | In OOPS full, animated portraits and splash scenes across worlds (T5), in one locked style. The skin stays in web. |

**ST3. Anime 3D.** This is the stage where full Genshin-like scenes would live. The open web route exists: `pixiv/three-vrm` (MIT, active, checked 12-09) renders anime-style VRM models in three.js, and MythCorp already ships three.js. An open world at those games' scale needs a large studio, so the realistic target is staged scenes (T5), not exploration.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| Nothing. | Nothing in OOPS; any three.js learning happens in MythCorp's rooms first. | A one-scene spike: one original VRM character in one lit room, loaded only on request. | T5 moments in 3D for the few beats that earn them. |

**ST4. Effects and world looks (first).** This grows DSG12, which already exists, and his 11-20 and 12-07 direction. It needs no art budget, works in OOPS web today, and is the lane that makes OOPS look like nothing else.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| LOTM flourish is live (DSG12). Attach feedback to the little problems being fixed: what advanced while away, what is pending, a wage landing, rather than a separate effects push. | One effects layer keyed by adjective and event (T3), off in reduced-motion mode and leaving every button visible (E8F rules). Flourish for the Gu world and the cheat. One power with an interface effect. | Every built world has a flourish and a motion signature (DSG17); narrative bars (T2) in fights. | T1 to T4 across all worlds. |

**ST5. Glyph field.** E8F's V1, endorsed on 10-02, with radicals as adjectives. It stays the bridge between text and art.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| The Hanzi field direction and the NetHack-style preview exist. | Nothing new while the little problems come first. | A V1 table for one world's travel or fieldcraft. | V1 as the fallback under every sprite world. |

**ST6. Generated art.** E8F's V6 keeps image generation private and out of the public build. That stays until he changes it. The lane makes art for many worlds affordable in his own builds.

| Now | 3 months | 1 year | 10 years |
| --- | --- | --- | --- |
| Rule stands: private only. | A per-world style spec (palette, line, light, reference board) that prompts read. | Generated portraits for his private book worlds, reviewed and cut when weak. | If he lifts the V6 limit, generated art for original worlds in public builds, labelled. |

### Things to account for now (proposal, reconciled 2026-12-09)

1. **Effects ride on fixes.** His concern is that 2D takes time from the little problems. The same risk applies to an effects push. Tie each effect to a problem being fixed, so the feedback that makes a fix legible is the first effect that ships.
2. **One effects layer, not one-offs.** Effects scattered per feature drift apart, the mismatch he objected to in October when the rounded style felt off from Proto23. Key them by adjective and event in one presentation table (E8F), with the rules already set: readable, reversible, off in reduced-motion mode, and leaving every button visible.
3. **An idle game runs in the background.** Effects fire on events, not in constant animation loops, so a background tab stays light and the D4 memory budget holds.
4. **Copyright decides where art lands first** (OOPS full). Book-world characters are fan art, fine privately, not in a public build. Aim anime styles at the genre with original characters.
5. **Cheap hooks now.** Adjectives as tokens in content (E8F), stable IDs for characters and places, and art loaded on request.

**Answered 12-09:** glow and more are allowed. Graphite was meant as a darker canvas, not a restraint ([his words](../USER_VISION.md#graphite-is-a-darker-canvas-not-a-restraint-2026-12-09)); DSG2 is corrected.

## Two versions: OOPS web and OOPS full (added 2026-12-09)

**His answer, 2026-12-09:** "two games for now and maybe combinable into same game in the fuutre?" The full versions of this project and Province War are separate games for now; combining them later is a possibility he raised, not a plan. Recorded in the vault's Game Idea Bank, *Blank-slate pass on the three open decisions* (2026-12-09).

Proposal by Claude, 2026-12-09. His words that day: "Right now OOP can be text based but future it can be full fledged game?", "Perhaps eventually we will need to seperate OOP web from the full ambition version?" and "maybe even in the engine version the original gameplay/style will have a place, with just more possibiltiies?". The cross-project picture, with Forge and Province War as the other two layers, lives in the vault's Game Idea Bank, *Three layers of one idea* (2026-12-09).

| | OOPS web | OOPS full |
| --- | --- | --- |
| What it is | The text and idle game, releasable, with the web build beside the desktop app. Bands 1 to 3 unchanged. | An engine-based RPG across worlds: explore, scenes, direct control, built later as a separate client. |
| Where today's game goes | It is the product. | It stays inside as the zoomed-out rung: the idle text loop is how the lives you are not watching keep moving. |
| Engine | Plain web, Tauri on desktop. | Default Godot (MIT, checked 12-09), decided at the first full slice. |

**What the split changes in Band 4.** T6 (every surface still plays in text), the 12 MB bundle, the D4 memory budget and ST3's limit to staged scenes now bind OOPS web only. OOPS full may explore. Copyright (book worlds private), stable IDs and END_GOAL R1 bind both.

**Foundations to settle now (proposal).** Keep the rules headless, deterministic and data-driven so a full client can drive them; give characters, places and items stable IDs; keep world packs engine-neutral with rights labels; test against the shared seam spec once it exists. Whether OOPS full embeds today's JavaScript rules or ports them is decided at its first slice. Checked 12-09: embedding is plausible, because `godotjs/GodotJS` (MIT) runs JavaScript inside Godot on V8 or QuickJS, and OpenFrontIO shows a dependency-free TypeScript core shared by every client. Its web-export support is not verified.

**Order (proposal).** OOPS full starts only after `v0.1.0` and the web release (R2). Forge's world is where the chosen style and cameras get proven first.

**His answer, 12-09.** In OOPS web, representation improves through effects and other means rather than 2D, and the little problems come first (Band 4, reconciled). For OOPS full he is not sure what is optimal, so 2D there is an experiment to test, not a default.

## What the ambition rules out

Proposals, each with the reason.

- **Wage and household simulation** as a pillar. D5 rules out new wage mechanics, and his 11-03 line puts daily life behind play: "We just need to absrtact a few levels?"
- **New world depth before S1.** D7 holds Band 2's Hogwarts and Gu work until a Tingen local passes S1.
- **A bespoke engine per world.** Each world chooses its version of each system (AD46), but crossings in Q2 and Y1 need shared seams, so new worlds go through the shared foundations (AD51).
- **Shipping book text.** A build a stranger runs carries no long verbatim text and no private packs. The developer lead lives stay developer routes unless a public version exists.
- **Multiplayer and mobile.** Mobile is deferred unless he asks, and nothing in "mainly for me" calls for online play. A web build targets desktop browsers by default.
- **Click-for-currency loops.** The browser idle conventions above that fight D2 stay out.
- **Heirs as a main line.** Deferred since 10-30; Q3 uses fresh-life continuation instead.
- **Calendar promises.** The bands size the work; dependencies order it.

## Lead seats and world order

His accepted lines, unchanged: LOTM first through Klein's journey with Harry alongside ([11-03](../gm/USER_VISION_LOG_2026-11.md#harry-potter-protagonist-playthrough-starts-2026-11-03)); canon-first order of Harry Potter, D&D and the book worlds, then anime and manga ([10-13](../gm/USER_VISION_LOG_2026-10.md#world-depth-and-canon-first-world-priority-2026-10-13)); Frontier and Mistglass as test beds ([10-26](../gm/USER_VISION_LOG_2026-10.md#book-worlds-and-menus-first-frontier-and-mistglass-as-test-beds-2026-10-26)). In every seat, canon stays the default course and off-book options show as open ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)).

| Seat | Opens when | Band |
| --- | --- | --- |
| Klein | S1, then one beat (S4) | Now. The order is **Accepted** ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)). |
| Harry | A Hogwarts ordinary start passes its S1 (Q1) | Three months, proposal |
| Fang Yuan | The Gu keeper passes its S1 (Q4) | Three months, proposal |
| Later leads | Their world is built past an ordinary day (Y3) | A year and beyond, proposal |

## Shape

```mermaid
flowchart LR
  subgraph Now[Now, 2 to 4 weeks]
    S1[S1 Tingen local at the market or tent]
    S7[S7 guardian shell breaks, fight pauses]
    S2[S2 Klein slice with coverage and transfer]
    S4[S4 one Klein off-book beat]
    S5[S5 installed rerun and memory budget]
    R1[R1 v0.1.0]
  end
  subgraph Q[About 3 months]
    Q1[Q1 Hogwarts student skips class]
    Q2[Q2 first crossing with carried power]
    Q3[Q3 death and continuation]
    Q4[Q4 Gu keeper ordinary day]
    R2[R2 web link a stranger can open]
    SH1[SH1 one-minute showcase]
  end
  subgraph Y[A year and beyond]
    Y1[Y1 one journey across three worlds]
    Y2[Y2 home between worlds]
    Y4[Y4 new world in about a week]
    R3[R3 hours-long public release]
  end
  S1 -->|accepted order| S4
  S1 --> S5 --> R1
  S1 -->|D7| Q1
  S1 -.-> Q4
  S7 -.-> Q3
  R1 --> R2 --> R3
  R2 --> SH1
  S7 -.-> SH1
  Q2 --> Y1
  Q3 --> Y1
  Q2 -.-> Y2
  Y4 -.-> Y1
```

Solid edges are required dependencies. Dotted edges are helpful, not required.

## World Atlas (added 2026-12-10)

The [World Atlas roadmap](WORLD_ATLAS_ROADMAP_2026-12-10.md#december-14-working-priorities) records the four roles and subsequent answers. Eight questions have decisions. ATQ6, the look of cards, remains deferred.

## Decisions only he can make (at most seven)

| # | Decision | Default if he says nothing | If he skips it |
| --- | --- | --- | --- |
| RD1 | `v0.1.0`'s headline | Fang Yuan's academy opening, with the S1 Tingen local beside it | R1 waits on a headline pick, or agents ship this default and he reacts to the clip. |
| RD2 | The first crossing: which two worlds and which carrier | Village to Tingen, with the base cheat as the carrier, because both have ordinary lives built | Q2 starts on the default; a different pair later costs one more edge. |
| RD3 | What a death does by default | A guided new life with a learning echo, the old life paused, heirs still deferred | Q3 builds the default; harsher modes stay optional. |
| RD4 | How the public build ships, and what it carries | A web build alongside the desktop app, from one codebase, with public packs only; the developer lead lives stay developer routes. Web-first is the alternative. | R2 ships both on the default content set, and the desktop app stays the main route he plays. |
| RD5 | Whether the year aims at one continuous journey across worlds (Y1) | Yes. It is the shortest reading of "Multiverse RPG" and answers ST2 in the [provenance review](PROVENANCE_REVIEW_2026-12-08.md#still-true) | Band 3 stays a list of separate worlds, and crossing stays a feature rather than the spine. |
| RD6 | How far agents may draft new worlds (Y4) | Agents draft packs from sources with held-out canon checks and the prose lint; he reviews by clip | New worlds keep their current pace. |
| RD7 | Adopting the bands into END_GOAL | Add the edits below | END_GOAL keeps its five milestones and this doc stays the one home for Bands 2 and 3. |

## Edits this would need (not made)

**END_GOAL:**
1. Under *The goal, in his words*, add his 12-08 "Multiverse RPG, mainly for me but release(able)" and the horizon line, beside the 11-26 line.
2. Add S1 as a milestone after M3: a fresh ordinary local goes somewhere the lead built and does something that isn't their job.
3. Name M5's headline (RD1) and add R2, a web link and desktop build a stranger can run, as a milestone after M5.
4. Add three later milestones: the first crossing (Q2), death and continuation (Q3) and one journey across three worlds (Y1).
5. In the milestone intro, add the accepted rule that every lead slice reports coverage and transfer ([12-08](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08)).
6. Add a Play lane to the Codex lanes table that owns S1, S3 and Q1, one writer at a time.

**USER_VISION:**
1. Record his 12-08 end-state and horizon answers, and his web-play line, verbatim under a dated heading.
2. Point the *Starts, lives and continuation* section at Q3 once RD3 is answered.

## History

- 2026-12-09: reconciled Band 4 with his answer that day: OOPS web improves representation through effects and other means, not 2D; art lanes moved to OOPS full; the decision test now covers replacing a working panel and no longer effects; ST4 goes first.
- 2026-12-09: added the OOPS web and OOPS full split, scoping Band 4's text and budget rules to the web version.
- 2026-12-09: added Band 4 (ten years, beyond text) and style lanes ST1 to ST6 at his request, built on E8F's V0 to V6 ladder and DSG12 and DSG16, with a correction for his 11-01 verdict on 2D.

<details>
<summary>The earlier short-term table and gates G1 to G11 (superseded 12-08)</summary>

The first version of this doc, earlier on 12-08, listed S1 to S7 with S5 split into an installed rerun (S5a) and the S1 and S4 routes (S5b), and S6 as the Hogwarts skip now numbered Q1. Its decision gates G1 to G11 were superseded the same day by D1 to D7 in the [provenance review](PROVENANCE_REVIEW_2026-12-08.md#decisions-only-he-can-make-ranked-at-most-7), which dropped G2 and G7 to G11 as gates an agent had queued and folded G1 into D2. The full earlier text is in git history for this file.

</details>

## Sources

[END_GOAL](../END_GOAL.md) · [PROJECT current focus](../../PROJECT.md#current-focus) · [USER_VISION 12-08 entries](../USER_VISION.md#why-the-protagonist-walkthroughs-exist-2026-12-08) · [D1 to D7](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08) · [provenance review](PROVENANCE_REVIEW_2026-12-08.md) · [Dec 8 alignment](VISION_ALIGNMENT_2026-12-08.md) · [Codex playable lives handoff](PLAYABLE_LIVES_ROADMAP_2026-12-08.md) · [YAIR release scale](../reviews/YAIR_RELEASE_SCALE_2026-11-08.md) · [cross-world rules](../CROSS_WORLD_RULES.md) · [Procedural foundation plan](../PROCEDURAL_FOUNDATION_PLAN.md#order) · [E8F beyond text](../emergent/E8F_ADJECTIVES.md#expansions-and-beyond-text-2026-10-10) · [DESIGN look rules](../../DESIGN.md)
