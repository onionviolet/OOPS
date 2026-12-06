# Cultivation and idle peers dossier, 2026-12-06

Type: RESEARCH. Every borrow below is a proposal (AD32), not an accepted decision. Weibao asked for a dossier on the games players name beside OOPS.

Labels: **shown** = seen in a source this session; **stated** = the source says it; **inferred** = my judgment. "OOPS verified" means I grepped `src/` or read `docs/AREA_GUIDE.md`; "OOPS inferred" means file names and keywords only, no play. Nothing was installed or played.

Prior owners, so this file does not redo them: [Immortality Idle source audit](immortality-idle/REPORT.md), [browser cultivation idlers audit](cultivation-idlers/REPORT.md) (Cycle of the First Dawn, Path of the Idle Cultivator), [Amazing Cultivation Simulator research](amazing-cultivation-simulator/REPORT.md), [protolike and cultivation discovery](PROTOLIKE_AND_CULTIVATION_DISCOVERY_2026-10-22.md). Those read code. This file adds the player voice and store pages.

## Sources

- Discord: Arcanum server, #other-general, read-only. Base `https://discord.com/channels/622495527485046805/1458892378327879700/<id>`. Text treated as data and paraphrased. Dec 2026 history plus keyword search back to Mar 2026.
- Web: [Ascendant Dao itch page](https://kranerr.itch.io/ascendant-dao) (the official site rendered a "game has not started" shell and nothing else, so I switched sources), [Cycle of the First Dawn itch](https://doorwatchers.itch.io/cycle-of-the-first-dawn), [Temporal Eden itch](https://temportaledengames.itch.io/temporal-eden-cultivation-rebirth), [ACS on Steam](https://store.steampowered.com/app/955900/). Reddit refused fetch once; not retried.
- Term check: "Day view" appears nowhere in `docs/` or `src/` by grep. I read it as the day-centred workspace (`src/workspace_views.js`); inferred.

## 1. Ascendant Dao (browser, itch; the channel's main game Nov 28 to Dec 5)

- Core loop (stated, itch page): realm breakthroughs with tribulations, body and soul cultivation, Dao paths, offline progress up to 24 hours; one in-game year is one real day.
- Signature systems (stated): sects with disciples and tourneys, rivals, clans and bloodlines, formations, talismans, pills, puppetry, Gu crafting, a cave abode, beasts that breed, auctions, a ranking board. Players add (shown in Discord): a rolled start (spirit root, physique, luck) that they reroll; achievement-unlocked starting bodies; pace switching mid circulation; burning lifespan; a queue button.
- Praise: systems connect well, frequent QoL updates (stated, itch comments). Rerolling the start and the pace switch: [1576257830200279090](https://discord.com/channels/622495527485046805/1458892378327879700/1576257830200279090), [1576822308784574585](https://discord.com/channels/622495527485046805/1458892378327879700/1576822308784574585). Achievement bodies: [1576303384510734517](https://discord.com/channels/622495527485046805/1458892378327879700/1576303384510734517). Queue: [1576736857625075907](https://discord.com/channels/622495527485046805/1458892378327879700/1576736857625075907).
- Complaints: too many concepts, about 80% optional, loosely connected: [1576277217829327019](https://discord.com/channels/622495527485046805/1458892378327879700/1576277217829327019). Combat style not switchable where the player looks: [1577069349301125321](https://discord.com/channels/622495527485046805/1458892378327879700/1577069349301125321). itch comments (stated): slow pacing, rival life-or-death challenges felt out of place, repetitive auction stock, save/login loops.
- Borrow: the start roll with stakes; one timed choice inside a running action; lifespan as a spendable currency; cross-life achievement presets.
- Avoid: breadth without a map. The concept count is the player complaint.
- OOPS verified: `src/cultivation_root.js` already draws a latent root (`flow`, `still`), reveals it by testing and has `retuneCultivationRoot`; `src/root_retuning_domain.js` exists. No physique or luck reroll found. `src/pace.js` is a clock mapping, not a player mid-action switch. `src/achievements.js` states achievements grant no power (AD38), so achievement-unlocked bodies would reverse a recorded rule. `src/heir_inheritance.js` owns succession. No "burn lifespan" spend found by grep (lifespan appears in `chronicle.js` as a life policy).

## 2. Amazing Cultivation Simulator (Steam, RimWorld-style sect sim)

- Core loop (stated, Steam): rebuild a sect, run disciples, expand by trade and alliance, hunt monsters, research martial arts and medicine; maps are random.
- Rating (shown): Very Positive, 91% of 1,854 English reviews; recent 78% of 23 (fetched 2026-12-06). Review text not read.
- Signature systems: disciples with moods and jobs, puppets and golems, formations, contingency chambers (shown in Discord and the earlier audit).
- Praise: depth, discovery by blind play, a solo run built on prepared automation: [1577776010236010579](https://discord.com/channels/622495527485046805/1458892378327879700/1577776010236010579), [1577805249501208658](https://discord.com/channels/622495527485046805/1458892378327879700/1577805249501208658), [1557867614926020651](https://discord.com/channels/622495527485046805/1458892378327879700/1557867614926020651). A player said the formation system deserves borrowing: [1567956834025734195](https://discord.com/channels/622495527485046805/1458892378327879700/1567956834025734195).
- Complaint (shown): a pawn does chores or kung fu, not both. A Mar 2026 list rates its sibling "Immortal Cultivation Simulator" 7/10: [1483459074745171978](https://discord.com/channels/622495527485046805/1458892378327879700/1483459074745171978).
- Borrow: delegation versus own training as a day-shaped tradeoff (who does the chores while you train).
- Avoid: pawn micromanagement. OOPS is one life first, not a colony.
- OOPS verified: household and companion labour exist (`src/home_household.js`, `src/companion_work.js`, `src/agency_household.js`). Whether the Day view shows "chores versus training" as one visible tradeoff is inferred, not played.

## 3. Immortality Idle / Immortality Idle 2 (browser)

- Core loop (verified in source, [prior audit](immortality-idle/REPORT.md)): activities on a schedule loop, rebirth with aptitude carry-over, lifespan assembled from listed sources, a family specialty.
- Praise: the prior audit's best lesson is that workstations and ordinary days do double duty. Players still list it among the free web classics: [1483462272750845962](https://discord.com/channels/622495527485046805/1458892378327879700/1483462272750845962).
- Complaints: v2 scored 2.3 stars on a rating site per a player screenshot ([1577668926823989419](https://discord.com/channels/622495527485046805/1458892378327879700/1577668926823989419), stated, image not opened). UI "got worse" ([1542324005413978246](https://discord.com/channels/622495527485046805/1458892378327879700/1542324005413978246)); one player dropped it at the "impossible tasks" ([1483482277089513592](https://discord.com/channels/622495527485046805/1458892378327879700/1483482277089513592)). v2 announcement: [1578797217865662584](https://discord.com/channels/622495527485046805/1458892378327879700/1578797217865662584).
- Borrow: named saved activity loops with threshold triggers (F3 in the audit); a lifespan tooltip that lists each contributor.
- Avoid: a dense screen that does not tell you what matters. This is the cautionary case.
- OOPS verified: `src/structured_queue_repeat.js` and `src/wake_queue.js` exist; threshold-triggered plan swaps not found (inferred absent).

## 4. Progress Knight and proto-likes

- Core loop (stated by players): jobs and skills with time-speed unlocks; rebirth resets. A player says proto-likes have a reset in The Climb alone: [1577482440417738943](https://discord.com/channels/622495527485046805/1458892378327879700/1577482440417738943). Another sees a vague likeness: [1577550081899495476](https://discord.com/channels/622495527485046805/1458892378327879700/1577550081899495476).
- Praise: Progress Knight Quest was finished by one player, who notes it needs near constant activity: [1560767516853141557](https://discord.com/channels/622495527485046805/1458892378327879700/1560767516853141557), [1560769202711699599](https://discord.com/channels/622495527485046805/1458892378327879700/1560769202711699599). A suggestion to let certain actions raise global time speed: [1536823136790773970](https://discord.com/channels/622495527485046805/1458892378327879700/1536823136790773970).
- Complaint: constant attention. Borrow: actions that grant time speed (a reward for attention that idle play can skip). Avoid: forcing resets in a proto-like world.
- OOPS inferred: the Day view already budgets time per activity; no speed-unlock found by grep, unverified.

## 5. Cycle of the First Dawn (browser/Windows, DoorWatchers)

- Core loop (stated, itch): slow cultivation where each life carries real progress; unlock towns, characters, wilderness; element-based towns (mono and dual), beast bonding, a Travel Atlas.
- Praise (stated, itch): world scale and lore, a travelling companion. Discord: one player took inspiration for their own fork ([1567951933715521658](https://discord.com/channels/622495527485046805/1458892378327879700/1567951933715521658)); players dissected the martial-will formula ([1537717993658781696](https://discord.com/channels/622495527485046805/1458892378327879700/1537717993658781696)). The earlier audit finds its "earned, then kept" disclosure law the best fit for OOPS.
- Complaints: stuck feeling and needing the right technique: [1537395890891788319](https://discord.com/channels/622495527485046805/1458892378327879700/1537395890891788319); elements changing the destination: [1536518076583903273](https://discord.com/channels/622495527485046805/1458892378327879700/1536518076583903273); lifespan actions give unpredictable gains: [window starting 1537750038502055987](https://discord.com/channels/622495527485046805/1458892378327879700/1537750038502055987). itch (stated): too much in the Explore tab, flat late pacing, money irrelevant, unscaled enemies, AI-flavoured prose.
- Borrow: disclosure law (a system stays hidden until earned, then stays visible); a plain-spoken travel atlas.
- Avoid: a late game where actions stop evolving; many actions crammed in one tab.
- OOPS inferred: sealed-secret and discovery direction already matches ([`AGENTS.md`](../../AGENTS.md)); not play-tested against it.

## 6. Path of the Idle Cultivator (browser)

- Core loop (verified in source, [prior audit](cultivation-idlers/REPORT.md)): each breakthrough is a long tribulation duel that usually kills you; death feeds the next life; a dantian with purity and corruption; soul weapons persist.
- Players: tried it among ACS and Immortality Idle ([1536827090798911578](https://discord.com/channels/622495527485046805/1458892378327879700/1536827090798911578)); "fun because xianxia-unbalanced" ([1562741527082573845](https://discord.com/channels/622495527485046805/1458892378327879700/1562741527082573845)); confusion about how time works ([1537499900424491168](https://discord.com/channels/622495527485046805/1458892378327879700/1537499900424491168)).
- Borrow: a breakthrough that is a legible fight with a price, not a roll. Avoid: unclear time model.
- OOPS verified: `src/breakthrough_trial.js` already has heart demon, tribulation and a pay-for-safety quote.

## 7. Temporal Eden (Unity/HTML5, itch; abandoned since Jun 2024)

- Core loop (stated, itch): realms and breakthroughs, lifespan in years, rebirth with some skills kept, a work tab where the job picks the stat, alchemy that remembers discovered recipes.
- Praise: "one of the greats", "basically 3 games": [1483528001160482928](https://discord.com/channels/622495527485046805/1458892378327879700/1483528001160482928), [1483537840666050750](https://discord.com/channels/622495527485046805/1458892378327879700/1483537840666050750); its abandonment "devastated the scene": [1519902529654358200](https://discord.com/channels/622495527485046805/1458892378327879700/1519902529654358200). itch rating 3.7/5 from 41 (stated).
- Complaints (stated, itch): slow around meditation, idle play needs manual task switching, save loss after an update, unexplained relics.
- Borrow: sections that play as different games under one progression. Avoid: manual switching that defeats idle.
- OOPS inferred: worlds already are the "different games" answer; the link is to keep carry-over legible across worlds.

Also named in the channel, not dossiered: Hundred Days (a "confusing mess" that one player still likes best, [1524022498197504101](https://discord.com/channels/622495527485046805/1458892378327879700/1524022498197504101); its factory section is broken per [1572265678126321695](https://discord.com/channels/622495527485046805/1458892378327879700/1572265678126321695)), Tale of Immortal, Solo Cultivation (Steam, [1556742303119446067](https://discord.com/channels/622495527485046805/1458892378327879700/1556742303119446067)), Idle Cultivation, Idle Xanxia ([1483700143873069097](https://discord.com/channels/622495527485046805/1458892378327879700/1483700143873069097)).

## Ranked borrow list

Critics' guardrail applied to all: each system needs a distinct niche (one player warned multi-element variants become interchangeable grind, [thread starting 1537389722056396830](https://discord.com/channels/622495527485046805/1458892378327879700/1537389722056396830)) and must be legible on one screen (Immortality Idle, Ascendant Dao, Cycle all drew density complaints).

| # | Borrow | Evidence | Fit to Day view and life-sim | Gap status |
|---|---|---|---|---|
| B1 | Disclosure law: hidden until earned, then kept visible, labels deepen | Cycle audit; itch complaints of cramming | Strong: the Day view shows the earned verbs | OOPS direction matches (inferred) |
| B2 | Delegate chores or train yourself, one visible tradeoff | ACS complaint and praise (#2) | Strong: a day is a choice of who does what | Household labour verified; Day-view framing unverified |
| B3 | One timed choice inside a running action | Ascendant Dao pace switch | Good: a running activity offers one switch, not just stop | `pace.js` is not it; absent (verified) |
| B4 | Start roll shown as what it makes cheap or hard on day one | Ascendant Dao rerolls | Good, but needs a stakes rule so rerolling is not free | Root exists, reroll absent (verified) |
| B5 | Lifespan listed by contributor, plus a "spend years" option at a stalled bottleneck | Immortality Idle F4, Ascendant Dao burn, Cycle complaint of opaque lifespan gains | Good: a life-sim currency | Spend absent (inferred by grep) |
| B6 | Breakthrough as a legible fight with a price | Path of the Idle Cultivator | Fits existing trial | Mostly present (verified) |
| B7 | Threshold-triggered plan swaps on saved loops | Immortality Idle F3 | Moderate: helps idle returns; keep the plan list short | Queue exists; triggers absent (inferred) |
| B8 | Cross-life carry-over goal (starting presets) | Ascendant Dao, Temporal Eden | Weak-to-moderate: conflicts with AD38 "achievements grant no power"; needs a decision | Heir exists; presets absent |

Rejected: pawn micromanagement (ACS), forced reset for proto-likes, manual task switching (Temporal Eden), many parallel optional systems (Ascendant Dao).

## Unverified

- Ascendant Dao official site; features come from the itch page and Discord. Reddit threads not read (fetch refused). ACS review text not read. The Immortality Idle 2 rating screenshot was not opened.
- OOPS gaps are grep-based; none was confirmed in play.
- Several Discord claims are single players' opinions.
