import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld, serializeWorld, restoreWorld} from '../src/world_substrate.js';
import {applyEffect} from '../src/world_effects.js';
import {createMatterPack, ground, lot} from '../src/living_village/matter.js';
import {BREW_RESIDUES, brewRecord, cancel, createBrewPack, finish, herbLot, look, start, step, tableOf, use} from '../src/living_village/brews.js';
import {herbTable, SPECIES, substitutes} from '../src/living_village/brews_herbs.js';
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
    const sip = use(rules, w, 'b', 'patient', 'drink', 1).world, gulp = use(rules, w, 'b', 'patient', 'drink', 6).world;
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
    assert.deepEqual(want, {herbs: {willow_bark: 9}, water: 30, oil: 0, wood: 9, minutes: 180, batches: 3});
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
});

test('a bottle ages: it keeps a while, then turns', () => {
    const seed = seedWhere(t => gives(t, 'mint', 'cool')?.strength >= 7 && !t.mint.fights);
    let w = brew(world(seed, ['mint'], lot('patient', 'body', {bulk: 60}, 'k')), 'mint', {n: 6, fire: 'low', minutes: 30});
    assert.ok(!look(w, 'b').seen.join().includes('turned'));
    const old = later(w, 30);
    assert.match(look(old, 'b').seen.join(), /turned/);
    const used = use(rules, old, 'b', 'patient', 'drink', 3);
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
