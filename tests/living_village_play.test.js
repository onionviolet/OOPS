// The living Village played in the whole headless game, through the controls a player has. One game is booted and the
// cases follow one another in it, because opening the page is most of the cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {progress} from '../scripts/headless/village_route.mjs';
import {advanceTo, packVillage, readEngine, unpackVillage} from '../src/living_village/host.js';

const P = 'v.people', STALE = JSON.stringify({id: 'Stale bread'}), FRESH = JSON.stringify({id: 'Fresh bread'});
const engineOf = save => readEngine(save.living_village.engine).world;
const larder = (save, house) => Object.fromEntries(Object.entries(engineOf(save).holders[`h.${house}`].quantities).filter(([k]) => k.startsWith('stock:')).map(([k, n]) => [k.slice(6), n]));
const plansOf = save => engineOf(save).holders['v.annals'].state[P].list.filter(e => ['plan', 'drop', 'fail', 'sat'].includes(e.k)).map(e => `${e.k} ${e.by} ${e.way} ${e.o?.x ?? e.o?.h ?? ''}`);
const panel = game => game.document.getElementById('neighbors_panel');
const ways = game => [...panel(game).querySelectorAll('[data-village-act]')];
const clockOf = game => game.internals.expansionState.clock;
const said = game => panel(game).querySelector('.neighbors-note').textContent;
/** Press one way, opening the chip and folds a player would open first. */
async function press(game, test) {
    await game.settle();
    const chip = [...game.document.querySelectorAll('#here_chips .here-chip')].find(b => b.textContent.startsWith('Village folk'));
    assert.ok(chip, 'the chip is on the page');
    if (panel(game).dataset.hereChipOpen !== 'true') await game.click(chip);
    // Every card a player would open; what can be done with somebody is worked out when their card is.
    panel(game).open = true; for (const card of panel(game).querySelectorAll('.neighbors-person')) card.open = true;
    await game.settle();
    const way = ways(game).find(b => !b.disabled && test(b.dataset.villageAct));
    assert.ok(way, `no way matched; offered: ${ways(game).map(b => b.dataset.villageAct).join(' ')}`);
    for (let d = way.closest('details'); d && d !== panel(game); d = d.parentElement.closest('details')) d.open = true;
    const id = way.dataset.villageAct;
    await game.click(way);
    return id;
}
let first = null, dayOne = null;
const metrics = {}, game = await boot(null, {seed: 7});
await game.settle(); game.ticks(2); await game.settle();
/** A long stretch, hour by hour through the ordinary clock: the same minutes, without drawing each one. */
const pass = async minutes => { for (let m = 0; m < minutes; m += 60) game.internals.progress_time({value: 60, source: 'wait'}); game.ticks(1); await game.settle(); };
test.after(async () => { console.log('# village', JSON.stringify(metrics)); await game.close(); });

test('a newcomer finds people up and about, one with something to say, and nobody is in two places', async () => {
    const card = id => panel(game).querySelector(`[data-neighbor="${id}"]`), rows = [...game.document.querySelectorAll('[data-nearby-kind="person"]')];
    assert.ok([...panel(game).querySelectorAll('.neighbors-person__need')].some(n => /has something to tell you/.test(n.textContent)));
    assert.match(card('hesk').querySelector('summary').textContent, /waiting at the well for you/);
    assert.ok([...panel(game).querySelectorAll('.neighbors-person:not([data-out="true"])')].length >= 3);
    for (const row of rows) {
        const id = {villageElder: 'hesk', villageTrader: 'dunstan', oldCraftsman: 'wend', villageGuard: 'harl'}[row.dataset.inspectNearby];
        if (id) assert.ok(card(id).querySelector('summary').textContent.includes(row.querySelector('small').textContent), `${card(id).querySelector('summary').textContent} | ${row.textContent}`);
    }
    assert.equal([...game.document.querySelectorAll('#here_chips .here-chip')].filter(b => /Village folk|Who’s about/.test(b.textContent)).length, 1);
    await game.click('[data-nearby-verb="talk:villageElder"]');
    // The opening errand, start to end; it also opens the field for a later case.
    for (const id of ['hello', 'what happened', 'ask to leave 1', 'need to', 'starting gear', 'sword']) await game.click(`[data-textline="${id}"]`);
    await game.call('end_dialogue');
    first = structuredClone(await game.save());
});

test('the barn takes what is carried, and a store nobody saw is known to nobody', async () => {
    const carried = () => game.internals.character.getItems()[STALE]?.count ?? 0, had = carried();
    await press(game, id => id === `put:bread:${had}`);
    assert.equal(carried(), 0);
    assert.equal(larder(game.snapshot(), 'player').bread, had);
    assert.match(said(game), /into the barn/);
    await press(game, id => id === 'out:bread:1');
    assert.equal(carried(), 1);
    const told = Object.values(engineOf(game.snapshot()).holders).filter(h => h.tags.includes('v.person') && h.id !== 'player' && h.state[P].b['player:bread']);
    assert.equal(told.length, 0);
    // A talk says how long it takes, and the yard speaks of a barn and offers no watching where nothing is going on.
    assert.match(ways(game).find(b => b.dataset.villageAct.startsWith('ask:')).textContent, /min/);
    assert.ok(ways(game).some(b => /Watch the washing/.test(b.textContent)) && !ways(game).some(b => /Watch the (wood|barn|stove)/.test(b.textContent)));
    await press(game, id => id.startsWith('ask:'));
    assert.ok(said(game).length > 5, said(game));
    await press(game, id => id.startsWith('show:'));
    assert.match(said(game), /knows about the bread/);
    assert.deepEqual(game.errors, []);
});

test('a fresh life has a Village that moves, saves, reloads, exports and imports as one', async () => {
    assert.equal(panel(game).hidden, false);
    const first = engineOf(game.snapshot()), t0 = performance.now();
    // An hour minute by minute, as it is played; the rest of the day by the hour.
    game.ticks(60);
    metrics.msPerTick = +((performance.now() - t0) / 60).toFixed(2);
    await pass(1380);
    const day = game.snapshot(), world = engineOf(day);
    assert.ok(world.clock >= first.clock + 1300, 'a day has gone by for them too');
    assert.notDeepEqual(larder(day, 'dunstan'), Object.fromEntries(Object.entries(first.holders['h.dunstan'].quantities).filter(([k]) => k.startsWith('stock:')).map(([k, n]) => [k.slice(6), n])));
    metrics.sliceDayOne = JSON.stringify(day.living_village).length;
    metrics.saveDayOne = JSON.stringify(day).length;
    dayOne = await game.save();
    const before = dayOne.living_village;
    const file = await game.exportFile();
    game.ticks(30);
    await game.importFile(file);
    assert.deepEqual(game.snapshot().living_village.engine, before.engine);
    assert.deepEqual(game.errors, []);
});

test('buying out Dunstan pays him, empties his larder, and other houses plan around it', async () => {
    const rich = progress(structuredClone(first)); rich.character.money = 5000;
    // A morning, with the shop open, and time in the bank for the case after this one.
    game.storage.clear(); await game.load({...rich, awayBank: {schema: 1, bankedMinutes: 90, remainderMs: 0}});
    game.ticks(1);
    const untouched = unpackVillage(game.snapshot().living_village), before = larder(game.snapshot(), 'dunstan'), money = game.internals.character.money;
    await game.click('.choice_trade');
    await game.click('[data-trader="villageTrader"]');
    for (let i = 0; i < before.bread; i++) await game.click([STALE, FRESH].map(k => game.$(`[data-trader_item='${k}']`)).find(Boolean));
    await game.click('#accept_trade_button');
    const after = larder(game.snapshot(), 'dunstan'), paid = money - game.internals.character.money;
    assert.equal(after.bread, 0, 'the shelf was his larder');
    assert.equal(after.coin - before.coin, paid, 'every coin went into his purse');
    assert.ok(paid > 0);
    await game.click('#center_mode_back');
    // The same two days without the purchase: one jump is the same Village as every minute of it (living_host.test.js).
    await pass(2 * 1440);
    const bare = plansOf(game.snapshot()), usual = plansOf({living_village: packVillage(advanceTo(untouched, engineOf(game.snapshot()).clock))});
    assert.notDeepEqual(bare, usual);
    metrics.usual = usual; metrics.bare = bare;
    assert.deepEqual(game.errors, []);
});

test('sleep, a journey and banked time all move the same Village, and a save that fails moves nothing', async () => {
    const lag = () => { const s = game.snapshot(); return clockOf(game) + s.living_village.shift - engineOf(s).clock; };
    const from = clockOf(game);
    await game.call('change_location', {location_id: 'Infested field'});
    game.ticks(3);
    assert.equal(engineOf(game.snapshot()).holders.player.place, 'field');
    await game.call('change_location', {location_id: 'Village'});
    game.ticks(3);
    assert.equal(engineOf(game.snapshot()).holders.player.place, 'lane');
    assert.ok(clockOf(game) > from + 5 && lag() < 240);
    await game.call('start_sleeping');
    game.ticks(40);
    assert.ok(clockOf(game) > from + 200, 'sleeping minutes pass');
    assert.ok(lag() < 240);
    if (game.internals.is_sleeping) await game.call('end_sleeping');
    // Banked time is played through the ordinary clock.
    let done = false, spent = null, wrong = null;
    const c0 = clockOf(game);
    globalThis.simulationTestHooks.command('awayBank', 'spend', 90).then(r => { spent = r; }, e => { wrong = e; }).finally(() => { done = true; });
    for (let i = 0; i < 400 && !done; i++) await game.settle(50);
    assert.equal(wrong, null);
    assert.equal(spent.consumed, clockOf(game) - c0);
    assert.ok(spent.consumed > 0 && lag() < 240);
    // The store refuses the next write (the stepper writes a run of minutes at once). What was kept is one whole minute, clock and Village alike.
    const good = await game.save(), put = game.storage.setItem;
    game.storage.setItem = () => { throw new Error('QuotaExceededError'); };
    try { game.ticks(70); } catch (error) { assert.match(error.message, /Quota/); } finally { game.storage.setItem = put; }
    await game.reload();
    const back = game.snapshot();
    assert.deepEqual(back.living_village, good.living_village);
    assert.equal(back.expansion.clock, good.expansion.clock);
});

test('a save from before the Village opens, enrols on its own day, and a new hero never sees the old one', async () => {
    const old = structuredClone(dayOne), theirs = old.living_village.engine;
    delete old.living_village;
    game.storage.clear();
    await game.load(old);
    game.ticks(2);
    const world = engineOf(game.snapshot());
    // Their own count runs a day ahead of the life's: they are given the day before to be in the middle of things.
    assert.equal(Math.floor(world.clock / 1440), 2);
    assert.equal(world.holders['v.annals'].state[P].list.filter(e => e.at < 1440).length, 0, 'nothing older played back');
    game.storage.clear();
    await game.reload();
    game.ticks(2);
    const fresh = game.snapshot().living_village;
    assert.equal(Math.floor(readEngine(fresh.engine).world.clock / 1440), 1);
    assert.notEqual(fresh.engine, theirs);
    assert.deepEqual(game.errors, []);
});
