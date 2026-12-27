import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld, serializeWorld, restoreWorld, applyWorldOps} from '../src/world_substrate.js';
import {applyEffect} from '../src/world_effects.js';
import {createMatterPack, ground, lot, weigh} from '../src/living_village/matter.js';
import {BREW_RESIDUES, brewRecord, cancel, createBrewPack, finish, herbLot, look, start, step, tableOf, use} from '../src/living_village/brews.js';
import {herbTable, SPECIES, substitutes} from '../src/living_village/brews_herbs.js';
import {brewFor} from '../src/living_village/brews_port.js';
import {believe, bookOf, needs, normalizeBook, recipe, repeat, sample, standIns, teach} from '../src/living_village/brews_book.js';

const rules = composeSubstrate({packs: [createMatterPack({residues: BREW_RESIDUES}), createBrewPack()]});
const go = {advance: advanceWorld};
const HERBS = Object.keys(SPECIES);
function world(seed, herbs = HERBS, ...more) {
    const w = createWorld(rules, {clock: 1440, holders: [ground('k', {humidity: 80, temperature: 18}), brewRecord(seed, 'k'),
        lot('pot', 'clay', {bulk: 5}, 'k', {holds: 20, called: 'pot'}), lot('pot2', 'clay', {bulk: 5}, 'k', {holds: 20, called: 'pot'}),
        lot('barrel', 'clay', {bulk: 5, water: 200}, 'k', {holds: 300}), lot('cask', 'clay', {bulk: 5, oil: 60}, 'k', {holds: 100}),
        lot('wood', 'wood', {wood: 80}, 'k'), lot('cook', 'body', {bulk: 60}, 'k'), ...herbs.map(h => herbLot(`${h}`, h, 30, 'k')), ...more]});
    return advanceWorld(rules, w, w.clock + 1).world;
}
/** Run a list of pot actions; every one must be accepted. */
function pot(w, id, ...actions) {
    let r = start(rules, w, {pot: id, by: 'cook'});
    assert.ok(r.ok, r.notes.join());
    w = r.world;
    for (const a of actions) { r = step(rules, w, id, a, go); assert.ok(r.ok, `${a.do}: ${r.notes.join()}`); w = r.world; }
    return w;
}
const bottle = (w, id, name) => { const r = finish(rules, w, id, {bottle: name}); assert.ok(r.ok, r.notes.join()); return r.world; };
const plain = (herb, {n = 5, water = 10, fire = 'simmer', minutes = 60, chop = true, liquid = 'water'} = {}) => [
    {do: 'pour', from: liquid === 'oil' ? 'cask' : 'barrel', liquid, n: water}, {do: 'add', from: herb, n, chop}, {do: 'heat', fire, fuel: 'wood'},
    {do: 'wait', minutes}, {do: 'strain'}];
const brew = (w, herb, o, name = 'b', id = 'pot') => bottle(pot(w, id, ...plain(herb, o)), id, name);
/** Cook hands it over and whoever it is has said yes. */
const give = (w, b, t, way, n) => use(rules, w, b, t, way, n, {by: 'cook', willing: [t]});
const later = (w, days) => advanceWorld(rules, w, w.clock + days * 1440).world;
const act = (w, verb, object, id, amount) => applyEffect(rules, w, {verb, object, amount, target: {shape: 'holder', id}, by: 'cook'}, 'cook').world;
const has = (w, id, name) => w.holders[id].quantities[name] ?? 0;
const label = (w, id) => w.holders[id].state['v.brews'];
const sum = (w, name) => Object.values(w.holders).reduce((n, h) => n + (h.quantities[name] ?? 0), 0);
const bytes = w => JSON.stringify(serializeWorld(w));
const seedWhere = test => { for (let s = 1; s < 4000; s++) if (test(herbTable(s))) return s; throw new Error('no seed'); };
const gives = (t, h, e) => t[h].gives.find(g => g.effect === e);

test('herbs keep family habits and differ between worlds', () => {
    let barkKeep = 0, differ = 0;
    for (let s = 1; s <= 200; s++) {
        const t = herbTable(s);
        if (gives(t, 'willow_bark', 'keep') || gives(t, 'oak_bark', 'keep') || gives(t, 'birch_bark', 'keep')) barkKeep++;
        if (JSON.stringify(t.mint.gives) !== JSON.stringify(herbTable(s + 1).mint.gives)) differ++;
        assert.deepEqual(t, herbTable(s));
    }
    assert.ok(barkKeep > 180 && differ > 120, `${barkKeep} ${differ}`);
});

test('flood-soaked grain: a preservative helps, drying by hand still wins, salt still works', () => {
    const base = world(1, ['willow_bark'], lot('grain', 'grain', {grain: 40, humidity: 60}, 'k'));
    const brewed = brew(base, 'willow_bark', {n: 8});
    const dried = act(base, 'remove', 'humidity', 'grain', 45);
    const after = w => has(later(w, 14), 'grain', 'residue:mould');
    const painted = use(rules, brewed, 'b', 'grain', 'paint', 4).world;
    const both = use(rules, act(brewed, 'remove', 'humidity', 'grain', 45), 'b', 'grain', 'paint', 4).world;
    const n = {left: after(base), brewWet: after(painted), dry: after(dried), salt: after(act(base, 'add', 'residue:salt', 'grain', 20)), dryAndBrew: after(both)};
    assert.ok(n.left > 60, JSON.stringify(n));
    assert.ok(n.brewWet < n.left / 3, 'the brew alone slows it');
    assert.ok(n.dry < n.brewWet, 'drying costs no herb and does better on its own');
    assert.ok(n.dryAndBrew <= n.dry && n.salt < n.left / 5, JSON.stringify(n));
});

test('the same bottle does different sensible things to a sack, a wound, a seedling and a fence', () => {
    const seed = seedWhere(t => gives(t, 'willow_bark', 'keep')?.strength >= 6 && !t.willow_bark.fights);
    let w = world(seed, ['willow_bark'], lot('sack', 'flour', {flour: 20}, 'k'), lot('fence', 'wood', {bulk: 40}, 'k'),
        lot('seedling', 'plant', {bulk: 1}, 'k'), lot('patient', 'body', {bulk: 60}, 'k'));
    w = brew(w, 'willow_bark', {n: 10});
    const flour = use(rules, w, 'b', 'sack', 'pour', 2), plant = use(rules, w, 'b', 'seedling', 'water', 5), wood = use(rules, w, 'b', 'fence', 'paint', 2);
    assert.ok(has(flour.world, 'sack', 'humidity') > has(w, 'sack', 'humidity'), 'flour drinks it and that is not good for flour');
    assert.ok(has(flour.world, 'sack', 'residue:tannin') > 0);
    assert.ok(has(plant.world, 'seedling', 'residue:tannin') > 0, 'the astringent goes into the bed too');
    assert.ok(has(wood.world, 'fence', 'film') > 0 && has(wood.world, 'fence', 'humidity') === has(w, 'fence', 'humidity'), 'paint sits on the outside');
    const drank = use(rules, w, 'b', 'sack', 'drink', 1);
    assert.equal(drank.ok, false);
    assert.match(drank.notes[0], /cannot drink/);
});

test('dose matters and too much of a biting brew hurts', () => {
    const seed = seedWhere(t => gives(t, 'shelf_fungus', 'bite')?.strength >= 7 && !t.shelf_fungus.fights && t.shelf_fungus.gives.length === 1);
    let w = brew(world(seed, ['shelf_fungus'], lot('patient', 'body', {bulk: 60}, 'k')), 'shelf_fungus', {n: 10});
    const sip = give(w, 'b', 'patient', 'drink', 1).world, gulp = give(w, 'b', 'patient', 'drink', 6).world;
    assert.ok(has(gulp, 'patient', 'vitality') < has(sip, 'patient', 'vitality'), `${has(sip, 'patient', 'vitality')} ${has(gulp, 'patient', 'vitality')}`);
});

test('a scarce binder can be swapped when traits allow, at a stated cost', () => {
    const seed = seedWhere(t => gives(t, 'pine_gum', 'bind')?.strength >= 7 && t.pine_gum.solvent === 'oil'
        && gives(t, 'flax_seed', 'bind') && gives(t, 'flax_seed', 'bind').strength < gives(t, 'pine_gum', 'bind').strength && t.flax_seed.solvent === 'both' && !t.flax_seed.fights);
    let w = world(seed, ['pine_gum', 'flax_seed'], lot('stool', 'wood', {bulk: 12, condition: 40}, 'k'));
    const gum = brew(w, 'pine_gum', {n: 4, liquid: 'oil', fire: 'boil', water: 8});
    assert.ok(has(use(rules, gum, 'b', 'stool', 'paint', has(gum, 'b', 'stock:oil')).world, 'stool', 'condition') > 55);
    for (const h of ['pine_gum', 'flax_seed']) w = believe(rules, w, 'cook', h, 'bind', 'seen').world;
    const [swap] = standIns(w, 'cook', 'pine_gum', 'bind');
    assert.equal(swap.species, 'flax_seed');
    assert.ok(swap.ratio > 100 && swap.costs.length >= 1, JSON.stringify(swap));
    // Gum in water gives nothing, and says so. Flax in water, at the stated ratio, serves.
    const wrong = finish(rules, pot(w, 'pot', ...plain('pine_gum', {n: 4, water: 8})), 'pot', {bottle: 'x'});
    assert.ok(wrong.notes.some(n => /gives nothing to this liquid/.test(n)), wrong.notes.join());
    assert.ok(has(wrong.world, 'x', 'stock:water') > 0, 'the water is still good water');
    const flax = brew(w, 'flax_seed', {n: Math.ceil(4 * swap.ratio / 100), water: 8});
    assert.ok(has(use(rules, flax, 'b', 'stool', 'paint', has(flax, 'b', 'stock:water')).world, 'stool', 'condition') > 55);
    assert.ok(substitutes(tableOf(w), 'pine_gum', 'cool').length === 0, 'no swap for what it never gave');
});

test('two bottles that look alike differ for a reason a careful brewer can find', () => {
    // The second pot held a biting herb and was never scoured.
    const seed = seedWhere(t => gives(t, 'willow_bark', 'keep')?.strength >= 6 && !gives(t, 'willow_bark', 'bite') && !t.willow_bark.fights
        && gives(t, 'shelf_fungus', 'bite')?.strength >= 8 && !t.shelf_fungus.fights && t.shelf_fungus.gives.length === 1);
    let w = world(seed, ['willow_bark', 'shelf_fungus']);
    w = brew(w, 'shelf_fungus', {n: 10}, 'first', 'pot2');
    const dirty = start(rules, w, {pot: 'pot2', by: 'cook'});
    assert.ok(dirty.seen.some(n => /smells of what was in it/.test(n)));
    w = brew(w, 'willow_bark', {n: 6}, 'clean', 'pot');
    w = brew(w, 'willow_bark', {n: 6}, 'tainted', 'pot2');
    assert.deepEqual(look(w, 'clean').seen, look(w, 'tainted').seen);
    assert.ok((label(w, 'tainted').holds.bite ?? 0) > (label(w, 'clean').holds.bite ?? 0));
    const a = sample(rules, w, 'cook', 'clean'), b = sample(rules, a.world, 'cook', 'tainted');
    assert.notDeepEqual(a.seen, b.seen);
    assert.ok(b.seen.some(x => /leaf blackens/.test(x)), b.seen.join());
    assert.equal(has(b.world, 'tainted', 'stock:water'), has(w, 'tainted', 'stock:water') - 1, 'trying it costs a measure');
});

test('cancelled half way, what is left is what is physically there, and nothing doubles', () => {
    let w = world(3, ['willow_bark', 'mint']);
    const herbs = sum(w, 'stock:herb'), water = sum(w, 'stock:water');
    w = pot(w, 'pot', ...plain('willow_bark', {minutes: 20}).slice(0, 4));
    const stopped = cancel(rules, w, 'pot');
    assert.ok(stopped.ok);
    w = advanceWorld(rules, stopped.world, stopped.world.clock + 600).world;
    assert.equal(sum(w, 'stock:herb') + sum(w, 'stock:compost'), herbs);
    assert.ok(water - sum(w, 'stock:water') >= 0 && water - sum(w, 'stock:water') <= 2, 'only steam left');
    assert.ok(has(w, 'pot', 'stock:water') >= 8);
    assert.ok(has(w, 'pot', 'temperature') < 40, 'the fire is out');
    const holds = JSON.stringify(label(w, 'pot').pot.holds);
    w = advanceWorld(rules, w, w.clock + 600).world;
    assert.equal(JSON.stringify(label(w, 'pot').pot.holds), holds, 'an unattended cold pot brews no further');
    w = bottle(pot(w, 'pot'), 'pot', 'b');
    assert.equal(sum(w, 'stock:herb') + sum(w, 'stock:compost'), herbs);
    assert.equal(finish(rules, w, 'pot', {bottle: 'b2'}).ok, false, 'one pot, one pouring');
});

test('one jump is the same as many steps, through saves, and a restored pot cannot brew twice', () => {
    let w = world(5, ['willow_bark', 'mint']);
    w = pot(w, 'pot', {do: 'pour', from: 'barrel', n: 10}, {do: 'add', from: 'willow_bark', n: 4}, {do: 'add', from: 'mint', n: 2}, {do: 'heat', fire: 'simmer', fuel: 'wood'});
    const once = advanceWorld(rules, w, w.clock + 120).world;
    let many = w, i = 0;
    while (many.clock < w.clock + 120) {
        many = advanceWorld(rules, many, Math.min(w.clock + 120, many.clock + [1, 7, 2, 31, 5][i++ % 5])).world;
        if (i % 4 === 0) many = restoreWorld(rules, JSON.parse(bytes(many)));
    }
    assert.equal(bytes(many), bytes(once));
    const twin = restoreWorld(rules, JSON.parse(bytes(once)));
    assert.equal(bytes(bottle(twin, 'pot', 'b')), bytes(bottle(once, 'pot', 'b')));
});

test('a recipe is belief: it can be wrong, be taught, be repeated in batches, and tells a shortage before spending', () => {
    const seed = seedWhere(t => gives(t, 'willow_bark', 'keep')?.strength >= 6 && !t.willow_bark.fights && !gives(t, 'mint', 'keep'));
    let w = world(seed, ['willow_bark', 'mint'], lot('friend', 'body', {bulk: 60}, 'k'));
    w = believe(rules, w, 'cook', 'mint', 'keep', 'old Hesk').world; // hearsay, and wrong
    w = brew(w, 'willow_bark', {n: 3});
    w = recipe(rules, w, 'cook', 'sack wash', 'b', 'keeping grain').world;
    assert.equal(bookOf(w, 'cook').herbs.mint.does.keep, 'old Hesk');
    w = teach(rules, w, 'cook', 'friend', 'sack wash').world;
    assert.equal(bookOf(w, 'friend').recipes['sack wash'].from, 'cook');
    const want = needs(w, 'friend', 'sack wash', 3);
    assert.deepEqual(want, {herbs: {willow_bark: 9}, water: 30, oil: 0, wood: 9, minutes: 190, rinse: 4, holds: 10, batches: 3});
    const short = repeat(rules, w, 'friend', 'sack wash', {pot: 'pot', bottle: 'r', sources: {willow_bark: 'wood'}, water: 'barrel', fuel: 'wood'}, go);
    assert.equal(short.ok, false);
    assert.equal(short.world, w, 'nothing spent');
    const herbs = sum(w, 'stock:herb') + sum(w, 'stock:compost');
    const done = repeat(rules, w, 'friend', 'sack wash', {pot: 'pot', bottle: 'r', sources: {willow_bark: 'willow_bark'}, water: 'barrel', fuel: 'wood', batches: 3}, go);
    assert.ok(done.ok, done.notes.join());
    assert.deepEqual(done.bottles, ['r.1', 'r.2', 'r.3']);
    assert.ok(label(done.world, 'r.3').holds.keep > 500);
    assert.equal(has(done.world, 'willow_bark', 'stock:herb'), has(w, 'willow_bark', 'stock:herb') - 9);
    assert.equal(sum(done.world, 'stock:herb') + sum(done.world, 'stock:compost'), herbs);
    // The standing recipe rinses its own hot pot, so every batch comes out the same, and the water and time are paid.
    for (const id of ['r.2', 'r.3']) assert.deepEqual(label(done.world, id).holds, label(done.world, 'r.1').holds);
    assert.deepEqual(label(done.world, 'r.3').log, label(done.world, 'r.1').log);
    assert.equal(has(w, 'barrel', 'stock:water') - has(done.world, 'barrel', 'stock:water'), 30 + 6, 'three rinses: the pot was already hot');
    assert.ok(done.world.clock - w.clock >= 195);
});

test('a bottle ages: it keeps a while, then turns', () => {
    const seed = seedWhere(t => gives(t, 'mint', 'cool')?.strength >= 7 && !t.mint.fights);
    let w = brew(world(seed, ['mint'], lot('patient', 'body', {bulk: 60}, 'k')), 'mint', {n: 6, fire: 'low', minutes: 30});
    assert.ok(!look(w, 'b').seen.join().includes('turned'));
    const old = later(w, 30);
    assert.match(look(old, 'b').seen.join(), /turned/);
    const used = give(old, 'b', 'patient', 'drink', 3);
    assert.ok(used.ok && has(used.world, 'patient', 'vitality') < has(old, 'patient', 'vitality'), 'sour brew upsets a stomach');
});

test('bad input is explained, never thrown', () => {
    const w = world(1, ['mint']);
    const tries = [() => start(rules, w, {pot: 'nothing'}), () => start(rules, w, {pot: 'wood'}), () => start(rules, w),
        () => step(rules, w, 'pot', {do: 'stir'}), () => step(rules, pot(w, 'pot'), 'pot', {do: 'dance'}),
        () => step(rules, pot(w, 'pot'), 'pot', {do: 'add', from: 'mint', n: -1}), () => step(rules, pot(w, 'pot'), 'pot', {do: 'add', from: 'mint', n: 99}),
        () => step(rules, pot(w, 'pot'), 'pot', {do: 'add', from: 'wood', n: 1}), () => step(rules, pot(w, 'pot'), 'pot', {do: 'pour', from: 'barrel', n: 50}),
        () => step(rules, pot(w, 'pot'), 'pot', {do: 'heat', fire: 'white'}), () => step(rules, pot(w, 'pot'), 'pot', {do: 'wait', minutes: 1.5}, go),
        () => finish(rules, w, 'pot', {bottle: 'b'}), () => cancel(rules, w, 'pot'), () => use(rules, w, 'mint', 'pot'),
        () => look(w, 'x'), () => sample(rules, w, 'x', 'mint'), () => believe(rules, w, 'cook', 'gold', 'keep'), () => repeat(rules, w, 'cook', 'none', {})];
    for (const t of tries) { const r = t(); assert.equal(r.ok, false); assert.ok(r.notes[0]?.length > 8); }
    assert.deepEqual(normalizeBook(null), {herbs: {}, recipes: {}});
    assert.deepEqual(normalizeBook({herbs: {gold: {}}, recipes: {x: {log: [{do: 'add', species: 'gold', n: 1}, {do: 'stir'}]}}}).recipes.x.log, [{do: 'stir'}]);
});

test('the words tell a wrong herb, a weak fire, too much liquid and a quarrel apart', () => {
    const seed = seedWhere(t => gives(t, 'willow_bark', 'keep')?.strength >= 7 && !t.willow_bark.fights && t.willow_bark.solvent === 'water'
        && t.pine_gum.solvent === 'oil' && Object.keys(t).some(h => t[h].fights === 'keep' && t[h].solvent !== 'oil'));
    const foe = Object.entries(herbTable(seed)).find(([, h]) => h.fights === 'keep' && h.solvent !== 'oil')[0];
    const w = world(seed, ['willow_bark', 'pine_gum', foe]);
    const told = (...actions) => {
        let x = start(rules, w, {pot: 'pot'}).world;
        const seen = [];
        for (const a of actions) { const r = step(rules, x, 'pot', a, go); assert.ok(r.ok, r.notes.join()); x = r.world; seen.push(...r.seen); }
        return seen.join(' ');
    };
    const wrong = told(...plain('pine_gum'));
    const cold = told(...plain('willow_bark', {fire: 'cold'}));
    const tepid = told(...plain('willow_bark', {fire: 'warm'}));
    const drowned = told(...plain('willow_bark', {n: 1, water: 20, minutes: 150}));
    const fight = told({do: 'pour', from: 'barrel', n: 10}, {do: 'add', from: 'willow_bark', n: 5, chop: true}, {do: 'add', from: foe, n: 5, chop: true},
        {do: 'heat', fire: 'simmer', fuel: 'wood'}, {do: 'wait', minutes: 60}, {do: 'strain'});
    const right = told(...plain('willow_bark'));
    assert.match(wrong, /cannot get into it/);
    assert.match(cold, /wants much more heat/);
    assert.match(tepid, /A hotter fire would draw more/);
    assert.match(drowned, /drowned in all that liquid/);
    assert.match(fight, /scum/);
    assert.doesNotMatch(right, /cannot get|heat\.|hotter fire|drowned|scum/);
});

test('warmth, cold and quickening work on living things and vessels, and each can harm', () => {
    const find = (h, e) => seedWhere(t => gives(t, h, e)?.strength >= 7 && !t[h].fights && t[h].solvent !== 'oil');
    const bottled = (h, e, ...targets) => brew(world(find(h, e), [h], ...targets), h, {n: 8, fire: e === 'cool' ? 'low' : 'simmer', minutes: e === 'cool' ? 40 : 60});
    const temp = (x, id) => has(x, id, 'temperature');

    let w = bottled('burdock', 'warm', lot('chilled', 'body', {bulk: 60, temperature: 30}, 'k'), lot('bare', 'body', {bulk: 60}, 'k'));
    const drunk = give(w, 'b', 'chilled', 'drink', 3);
    assert.ok(temp(drunk.world, 'chilled') >= temp(w, 'chilled') + 3, drunk.seen.join());
    const plaster = give(w, 'b', 'bare', 'paint', 8);
    assert.ok(has(plaster.world, 'bare', 'vitality') < 100, `a strong warm coat blisters: ${plaster.seen.join()}`);
    assert.equal(has(give(w, 'b', 'bare', 'paint', 1).world, 'bare', 'vitality'), 100, 'a thin one does not');

    w = bottled('mint', 'cool', lot('fevered', 'body', {bulk: 60, temperature: 40}, 'k'), lot('chilled', 'body', {bulk: 60, temperature: 31}, 'k'),
        lot('kettle', 'clay', {bulk: 8, temperature: 90}, 'k'));
    const eased = give(w, 'b', 'fevered', 'drink', 4), worse = give(w, 'b', 'chilled', 'drink', 4), pan = use(rules, w, 'b', 'kettle', 'pour', 4);
    assert.ok(temp(eased.world, 'fevered') <= temp(w, 'fevered') - 3 && has(eased.world, 'fevered', 'vitality') === 100, eased.seen.join());
    assert.ok(has(worse.world, 'chilled', 'vitality') < 100 && worse.notes.some(n => /cold already/.test(n)));
    assert.ok(temp(pan.world, 'kettle') <= temp(w, 'kettle') - 3, pan.seen.join());

    w = bottled('burdock', 'quicken', lot('seedling', 'plant', {bulk: 1}, 'k'), lot('parched', 'plant', {bulk: 1, humidity: 8}, 'k'));
    const fed = use(rules, w, 'b', 'seedling', 'water', 3), dry = use(rules, w, 'b', 'parched', 'paint', 3);
    assert.ok(has(fed.world, 'seedling', 'growth') >= has(w, 'seedling', 'growth') + 10 && has(fed.world, 'seedling', 'vitality') === 100, fed.seen.join());
    assert.ok(has(dry.world, 'parched', 'vitality') < has(w, 'parched', 'vitality'), `hurried with no water: ${dry.seen.join()}`);
});

test('a damaged or older save loads with its own numbers and no herb made or lost', () => {
    let w = world(3, ['willow_bark', 'mint']);
    w = pot(w, 'pot', ...plain('willow_bark', {minutes: 20}).slice(0, 4));
    const herbs = sum(w, 'stock:herb'), own = label(w, 'pot').pot.holds;
    const damaged = (id, change) => { const s = serializeWorld(w); const h = JSON.parse(JSON.stringify(s)); change(h.holders[id].state['v.brews']); return restoreWorld(rules, h); };
    const old = damaged('pot', s => { delete s.at; delete s.due; s.fire = 'white'; s.log = [null, {do: 'dance'}, ...s.log]; delete s.pot.lost; delete s.pot.still; delete s.pot.charges[0].had;
        s.pot.charges.push({lot: 'gone', species: 'willow_bark', units: 999, left: {keep: 999999}}); s.pot.holds.nonsense = 'x'; });
    let x = advanceWorld(rules, old, old.clock + 30).world;
    assert.equal(label(x, 'pot').fire, 'cold', 'an unknown fire is no fire');
    assert.deepEqual(Object.keys(label(x, 'pot').pot.holds), ['keep']);
    assert.ok(label(x, 'pot').pot.holds.keep >= own.keep, 'the saved amount stays, and the warm pot goes on drawing');
    const stored = 5 * 100 * gives(tableOf(x), 'willow_bark', 'keep').strength;
    assert.ok(label(x, 'pot').pot.holds.keep <= stored, 'never more than the herb held');
    x = bottle(pot(x, 'pot', {do: 'strain'}), 'pot', 'b');
    assert.equal(sum(x, 'stock:herb') + sum(x, 'stock:compost'), herbs);
    const blank = damaged('pot', s => { delete s.pot; });
    const taken = bottle(pot(blank, 'pot', {do: 'strain'}), 'pot', 'b');
    assert.equal(sum(taken, 'stock:herb') + sum(taken, 'stock:compost'), herbs, 'herb still in the pot is found again');
    assert.deepEqual(label(taken, 'b').holds, {}, 'but nothing is invented for the liquid');
    // A bottle with half its label gone, and a table with a broken row.
    const full = bottle(w, 'pot', 'b');
    const s = JSON.parse(JSON.stringify(serializeWorld(full)));
    delete s.holders.b.state['v.brews'].volume; delete s.holders.b.state['v.brews'].log; delete s.holders.b.state['v.brews'].made;
    s.holders['v.herbs'].state['v.brews'].table.willow_bark.gives[0].strength = 9; delete s.holders['v.herbs'].state['v.brews'].table.mint;
    s.holders.cook.state['v.brews'] = {book: {herbs: 'x', recipes: {a: null, b: {log: 'no'}}}};
    const y = restoreWorld(rules, s);
    assert.ok(look(y, 'b').ok && give(y, 'b', 'cook', 'drink', 1).ok);
    assert.equal(tableOf(y).willow_bark.gives[0].strength, 9, 'its own number, not a fresh draw');
    assert.ok(tableOf(y).mint.gives.length);
    assert.deepEqual(bookOf(y, 'cook'), {herbs: {}, recipes: {}});
    assert.equal(recipe(rules, y, 'cook', 'r', 'b').ok, false);
});

test('what a herb has given stays given, however the pot is washed', () => {
    const seed = seedWhere(t => gives(t, 'willow_bark', 'keep')?.strength >= 6 && !t.willow_bark.fights && t.willow_bark.gives.length === 1);
    let w = world(seed, ['willow_bark']), from = 'willow_bark', drawn = 0;
    for (let i = 1; i <= 4; i++) {
        w = pot(w, 'pot', {do: 'wash'}, ...plain(from, {n: 5}).slice(0, 4));
        w = bottle(w, 'pot', `b${i}`);
        drawn += label(w, `b${i}`).holds.keep ?? 0;
        from = Object.values(w.holders).find(h => h.properties.contained_by === 'pot').id;
        w = pot(w, 'pot', {do: 'wash'});
        assert.match(look(w, from).seen.join(), /been in a pot already/);
    }
    assert.ok(drawn <= 500 * gives(tableOf(w), 'willow_bark', 'keep').strength, `${drawn}`);
});

test('a bottle is as strong as what is really in it', () => {
    const seed = seedWhere(t => gives(t, 'comfrey', 'mend')?.strength >= 7 && !t.comfrey.fights && t.comfrey.solvent !== 'oil');
    let w = brew(world(seed, ['comfrey'], lot('patient', 'body', {bulk: 60, vitality: 20}, 'k')), 'comfrey', {n: 8});
    const full = label(w, 'b').volume, refill = x => act(x, 'add', 'stock:water', 'b', full - has(x, 'b', 'stock:water'));
    const fresh = has(give(w, 'b', 'patient', 'drink', full).world, 'patient', 'vitality') - 20;
    const emptied = refill(give(w, 'b', 'patient', 'drink', full).world);
    assert.equal(has(give(emptied, 'b', 'patient', 'drink', full).world, 'patient', 'vitality'), has(emptied, 'patient', 'vitality'), 'water is only water');
    const half = refill(give(w, 'b', 'patient', 'drink', Math.floor(full / 2)).world);
    const gained = has(give(half, 'b', 'patient', 'drink', full).world, 'patient', 'vitality') - has(half, 'patient', 'vitality');
    assert.ok(gained > 0 && gained < fresh * 3 / 4, `${gained} of ${fresh}`);
    // Liquid that leaves some other way takes its share once time passes, and topping up does not bring it back.
    const spilt = refill(later(act(w, 'remove', 'stock:water', 'b', full - 1), 1));
    assert.ok(has(give(spilt, 'b', 'patient', 'drink', full).world, 'patient', 'vitality') - has(spilt, 'patient', 'vitality') <= fresh / 4);
});

test('nobody drinks from another room or without saying yes', () => {
    const seed = seedWhere(t => gives(t, 'shelf_fungus', 'bite')?.strength >= 7 && !t.shelf_fungus.fights);
    const w = brew(world(seed, ['shelf_fungus'], ground('far'), lot('cal', 'body', {bulk: 60}, 'far'), lot('ben', 'body', {bulk: 60}, 'k')), 'shelf_fungus', {n: 8});
    const refused = (way, target, ctx, why) => { const r = use(rules, w, 'b', target, way, 1, ctx); assert.equal(r.ok, false); assert.equal(r.world, w); assert.match(r.notes[0], why); };
    refused('drink', 'cal', {by: 'cook', willing: ['cal']}, /not here/);
    for (const way of ['drink', 'paint', 'pour']) refused(way, 'ben', {by: 'cook'}, /not said yes/);
    refused('drink', 'ben', {}, /hand it to them/);
    assert.ok(use(rules, w, 'b', 'ben', 'drink', 1, {by: 'ben'}).ok, 'their own hand is their yes');
});

test('a pot off the fire and cold is soon left alone, and starting it again gets nothing', () => {
    const w = world(3, ['willow_bark']), days28 = w.clock + 28 * 1440;
    const idle = start(rules, w, {pot: 'pot'}).world;
    assert.ok(advanceWorld(rules, idle, days28).segments < advanceWorld(rules, w, days28).segments + 10);
    const steeping = pot(w, 'pot', {do: 'pour', from: 'barrel', n: 10}, {do: 'add', from: 'willow_bark', n: 3});
    // Wet herb in a pot still rots by matter's clock; the brew itself adds only its first few hours.
    const month = advanceWorld(rules, steeping, days28), next = advanceWorld(rules, month.world, days28 + 28 * 1440);
    assert.equal(month.world.holders.pot.state['v.brews'].on, false);
    assert.ok(month.segments < next.segments + 100, `${month.segments} ${next.segments}`);
    let x = pot(w, 'pot', {do: 'pour', from: 'barrel', n: 10}, {do: 'heat', fire: 'boil', fuel: 'wood'});
    for (let i = 0; i < 40; i++) x = start(rules, advanceWorld(rules, x, x.clock + 15).world, {pot: 'pot'}).world;
    assert.equal(has(x, 'wood', 'stock:wood'), 50);
});

test('water poured is water, whatever the size, and a dose holds only so much warmth', () => {
    let w = world(1, [], lot('cloth', 'cloth', {bulk: 40, humidity: 0}, 'k'), lot('wall', 'wood', {bulk: 4000, humidity: 0}, 'k'));
    w = bottle(pot(w, 'pot', {do: 'pour', from: 'barrel', n: 20}), 'pot', 'b');
    for (let i = 0; i < 20; i++) w = use(rules, w, 'b', 'cloth', 'pour', 1).world;
    assert.ok(has(w, 'cloth', 'humidity') * weigh(w.holders.cloth) / 100 <= 20, `${has(w, 'cloth', 'humidity')}`);
    const seed = seedWhere(t => gives(t, 'burdock', 'warm')?.strength >= 7 && !t.burdock.fights && t.burdock.solvent !== 'oil');
    let v = brew(world(seed, ['burdock'], lot('crag', 'stone', {bulk: 100000}, 'k')), 'burdock', {n: 5});
    assert.equal(has(use(rules, v, 'b', 'crag', 'pour', 6).world, 'crag', 'temperature'), has(v, 'crag', 'temperature'));
});

test('another pack can brew a real dose from real herbs, water, wood and time', () => {
    const seed = seedWhere(t => gives(t, 'comfrey', 'mend')?.strength >= 7 && !t.comfrey.fights && t.comfrey.solvent !== 'oil' && !gives(t, 'mint', 'mend'));
    const w = world(seed, ['comfrey', 'mint'], lot('ben', 'body', {bulk: 60, vitality: 40}, 'k'));
    const spec = {by: 'cook', patient: 'ben', willing: ['ben'], herb: 'comfrey', species: 'comfrey', units: 5, water: 'barrel', n: 6, fuel: 'wood', table: tableOf(w)};
    const made = brewFor(w, spec);
    assert.ok(made.ok && made.effects.mend > 200, made.notes.join());
    const after = applyWorldOps(rules, w, made.ops, 'neighbour');
    assert.ok(has(after, 'ben', 'vitality') > 45);
    for (const [name, spent] of [['stock:water', 6], ['stock:wood', 3]]) assert.equal(sum(w, name) - sum(after, name), spent);
    assert.equal(sum(after, 'stock:herb') + sum(after, 'stock:compost'), sum(w, 'stock:herb') + sum(w, 'stock:compost'));
    const wrong = brewFor(w, {...spec, herb: 'mint', species: 'mint', fire: 'cold'});
    assert.ok(!wrong.effects.mend, 'the wrong herb mends nothing');
    for (const bad of [{willing: []}, {units: 99}, {fuel: 'nowhere'}, {species: 'gold'}, {fire: 'white'}]) assert.equal(brewFor(w, {...spec, ...bad}).ok, false);
});
