// Ordinary village trouble, several honest ways out of each, and what each way costs besides breath.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld, applyWorldOps} from '../src/world_substrate.js';
import {applyEffect} from '../src/world_effects.js';
import {createSkyPack, skyQuantities} from '../src/world_sky.js';
import {createMatterPack, ground, lot} from '../src/living_village/matter.js';
import {createSpells} from '../src/living_village/spells_book.js';
import {PARTS, handledOp} from '../src/living_village/spells.js';

const DAY = 1440, T0 = DAY * 3 + 1080, q = (w, id, n) => w.holders[id].quantities[n] ?? 0;
function room(airAt, holders) {
    const S = createSpells(), rules = composeSubstrate({packs: [createSkyPack({rainAt: () => false}), createMatterPack({airAt}), S.pack]});
    let w = advanceWorld(rules, createWorld(rules, {clock: T0, holders: [{id: 'sky', kind: 'place', tags: ['sky'], quantities: skyQuantities(T0, {rainAt: () => false})}, ...holders]}), T0 + 1).world;
    w = S.begin(rules, w, 'ann', {parts: Object.keys(PARTS)}).world;
    return {S, rules, w, wait: (x, m) => advanceWorld(rules, x, x.clock + m).world,
        cast: (x, steps, it, other, more) => { const r = S.cast(rules, x, {by: 'ann', steps, it, other, ...more}); assert.equal(r.ok && r.did, true, r.why.join(' ')); return r; }};
}
const take = (what, from, x = {}) => ({do: 'take', what, from, ...x}), put = (into, x = {}) => ({do: 'put', into, ...x}), until = (cue, then, feed = 20) => ({do: 'until', cue, feed, then}), when = (cue, then, x = {}) => ({do: 'when', cue, then, ...x});
const bar = (what, way) => ({do: 'bar', what, way, on: 'it'}), me = (v = 100) => lot('ann', 'body', {bulk: 60, vitality: v}, 'p', {called: 'Ann'});
const jar = lot('jar', 'clay', {bulk: 5}, 'p', {holds: 20, called: 'jar', spot: 'shelf'}), weed = lot('weed', 'plant', {bulk: 12, growth: 90}, 'p', {called: 'nettle', spot: 'step'});

test('keep bread a week in a damp cellar: five ways, five prices', () => {
    const k = room(null, [ground('p', {humidity: 92, temperature: 17}), me(), jar, lot('loaf', 'bread', {bread: 10}, 'p', {called: 'bread'}), lot('salt', 'cloth', {bulk: 6, 'residue:salt': 90}, 'p', {spot: 'a'}), lot('ham', 'hide', {bulk: 8, 'residue:smoke': 45, 'residue:salt': 20}, 'p', {spot: 'b'}), lot('crust', 'bread', {bread: 1}, 'p', {spot: 'c'})]);
    const bad = w => q(w, 'loaf', 'residue:mould') >= 8, left = k.wait(k.w, 7 * DAY); assert.ok(bad(left));
    const go = (steps, other) => { const r = k.cast(k.w, steps, 'loaf', other), end = k.wait(r.world, 7 * DAY); assert.ok(!bad(end) && q(end, 'loaf', 'stock:bread') === 10); return [r, end]; };
    const [wring] = go([take('water', 'it', {stop: 'dry'}), put('other')], 'jar'); assert.ok(q(wring.world, 'loaf', 'humidity') <= 12 && q(wring.world, 'ann', 'film') > 0, 'rusk, and wet sleeves');
    const [salt] = go([take('salt', 'other'), put('it', {what: 'salt', stop: 'salted'})], 'salt'); assert.ok(q(salt.world, 'salt', 'residue:salt') < 90 && q(salt.world, 'loaf', 'residue:salt') >= 10, 'salty bread, less salt');
    const [smoke] = go([take('smoke', 'other'), put('it', {what: 'smoke', stop: 'smoked'})], 'ham'); assert.ok(q(smoke.world, 'ham', 'residue:smoke') < 45, 'the ham is worse kept');
    const [cold] = go([until({days: 7}, [take('heat', 'it', {stop: 'cold'}), put('here')], 40)]); assert.ok(cold.cost.breath >= 38, 'takes nearly all the breath there is');
    const [, crust] = go([until({days: 7}, [take('rot', 'it'), put('other')])], 'crust'); assert.ok(q(crust, 'crust', 'stock:bread') <= 1);
});

test('a frost on the beans: shut the warmth in, or bring some each time it is needed', () => {
    const k = room(t => t % DAY > 1260 || t % DAY < 420 ? -7 : 8, [ground('p', {open_air: true}), me(), lot('beans', 'plant', {bulk: 12, growth: 50}, 'p', {called: 'bean row'}), lot('wall', 'stone', {bulk: 400, temperature: 16}, 'p', {spot: 'w'})]);
    const left = k.wait(k.w, 960); assert.ok(q(left, 'beans', 'vitality') < 94);
    const shut = k.cast(k.w, [until('dawn', [bar('heat', 'out')])], 'beans'), fetch = k.cast(k.w, [when({of: 'it', is: 'freezing'}, [take('heat', 'other'), put('it', {what: 'heat', stop: 'warm'}), put('other')], {each: true, feed: 30})], 'beans', 'wall');
    for (const r of [shut, fetch]) assert.ok(q(k.wait(r.world, 960), 'beans', 'vitality') >= 96);
    assert.ok(fetch.cost.breath > 4 * shut.cost.breath, 'fetching costs far more');
    const barred = k.S.cast(k.rules, k.wait(shut.world, 30), {by: 'ann', steps: [take('heat', 'it'), put('here')], it: 'beans'}); assert.equal(barred.did, false, 'but shut is shut to everybody');
});

test('wet grain from the mill: wring it three times, let it run by itself, or do it once with sure hands', () => {
    const k = room(null, [ground('p', {humidity: 75, temperature: 17}), me(), lot('grain', 'grain', {grain: 30, humidity: 62}, 'p', {called: 'grain'}), lot('tub', 'clay', {bulk: 9}, 'p', {holds: 60, called: 'tub', spot: 't'})]);
    const good = w => q(w, 'grain', 'residue:mould') < 8 && q(w, 'grain', 'humidity') < 20 && q(w, 'grain', 'stock:grain') === 30, wring = [take('water', 'it', {stop: 'dry'}), put('other')];
    assert.ok(!good(k.wait(k.w, 3 * DAY)));
    let w = k.w; for (let i = 0; i < 3; i++) w = k.cast(w, wring, 'grain', 'tub').world; assert.ok(good(k.wait(w, 3 * DAY)));
    assert.ok(good(k.wait(k.cast(k.w, [until({of: 'it', is: 'dry'}, [take('water', 'it'), put('here')], 25)], 'grain').world, 3 * DAY)));
    const sure = structuredClone(k.cast(k.w, wring, 'grain', 'tub').world); for (const x of Object.values(sure.holders.ann.state['v.spells'].mind.works)) x.tries = 25; Object.assign(sure.holders.grain.quantities, {humidity: 62});
    assert.ok(good(k.wait(k.cast(sure, wring, 'grain', 'tub').world, 3 * DAY)));
});

test('who opened the door: the jar tells you, the salt tells everybody, the hush alone tells nobody', () => {
    const k = room(null, [ground('p'), me(), jar, lot('ben', 'body', {bulk: 70}, 'p', {called: 'Ben'}), lot('door', 'wood', {bulk: 50}, 'p', {called: 'door', spot: 'd'}), lot('salt', 'cloth', {bulk: 6, 'residue:salt': 90}, 'p', {spot: 'a'})]);
    const night = w => applyWorldOps(k.rules, k.wait(w, 240), [handledOp('p', 'door', 'ben', 'opened', 'a hinge')], 'ben');
    const kept = night(k.cast(k.w, [until('dawn', [take('sound', 'it'), put('other')])], 'door', 'jar').world); assert.equal(kept.holders.jar.state['v.spells'].sounds[0].by, 'ben');
    const salted = night(k.cast(k.w, [when('touched', [take('salt', 'other'), put('them')])], 'door', 'salt').world); assert.ok(q(salted, 'ben', 'residue:salt') > q(k.w, 'ben', 'residue:salt'));
    const hush = night(k.cast(k.w, [until('dawn', [bar('sound', 'out')])], 'door').world); assert.ok(hush.laws.some(f => f.scope === 'door' && f.params.object === 'noise') && !hush.holders.jar.state['v.spells']);
});

test('mending, easing, hurrying and dousing all take it out of something', () => {
    const k = room(() => 18, [ground('p', {open_air: true}), me(), jar, weed, lot('ben', 'body', {bulk: 70, vitality: 55}, 'p', {called: 'Ben'}), lot('crock', 'clay', {bulk: 8, condition: 45}, 'p', {called: 'crock', spot: 'k'}), lot('beans', 'plant', {bulk: 12, growth: 72}, 'p', {called: 'beans', spot: 'r', yields: 'grain', yield_amount: 12}),
        lot('thatch', 'straw', {straw: 30}, 'p', {called: 'thatch', spot: 'roof'}), lot('pail', 'wood', {bulk: 6, water: 10, 'residue:oil': 12}, 'p', {holds: 15, called: 'pail', spot: 'q'})]);
    const mend = k.cast(k.w, [take('wear', 'it'), put('other')], 'crock', 'jar').world; assert.ok(q(mend, 'crock', 'condition') > 75 && q(mend, 'jar', 'condition') < 60);
    for (const other of ['me', 'other']) { const r = k.cast(k.w, [take('hurt', 'it'), put(other)], 'ben', 'weed', {willing: ['ben']}).world; assert.ok(q(r, 'ben', 'vitality') > 75 && q(r, other === 'me' ? 'ann' : 'weed', 'vitality') < 85); }
    const hurry = k.wait(k.cast(k.w, [take('growth', 'other'), put('it')], 'beans', 'weed').world, 4 * DAY); assert.ok(q(hurry, 'beans', 'stock:grain') > 0 && q(k.wait(k.w, 4 * DAY), 'beans', 'stock:grain') === 0);
    const lit = applyEffect(k.rules, k.w, {verb: 'add', object: 'heat:surface', amount: 400, target: {shape: 'holder', id: 'thatch'}, by: 'x'}, 'x').world; assert.equal(lit.holders.thatch.properties.burning, true);
    const out = k.cast(lit, [take('water', 'other'), put('it', {how: 'skin'})], 'thatch', 'pail').world; assert.equal(out.holders.thatch.properties.burning, false); assert.ok(q(out, 'pail', 'stock:water') < 10);
});
