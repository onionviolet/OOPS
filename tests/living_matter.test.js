import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeSubstrate, createWorld, advanceWorld, applyWorldOps, serializeWorld, restoreWorld, readProvenance} from '../src/world_substrate.js';
import {applyEffect} from '../src/world_effects.js';
import {createSkyPack, skyQuantities} from '../src/world_sky.js';
import {createMatterPack, describe, embody, ground, heavy, lot, MATERIALS, pourOp, reachOp, weigh, whyHeld} from '../src/living_village/matter.js';
import {KINDS} from '../src/living_village/vocabulary.js';

const START = 1440, DAY = 1440;
const rules = composeSubstrate({packs: [createSkyPack(), createMatterPack()]});
const world = (...holders) => advanceWorld(rules, createWorld(rules, {clock: START, holders: [
    {id: 'sky', kind: 'place', tags: ['sky'], quantities: skyQuantities(START)}, ...holders]}), START + 1).world;
const wait = (w, minutes) => { const r = advanceWorld(rules, w, w.clock + minutes); assert.equal(r.pending, false); return r.world; };
const act = (w, verb, object, id, amount, extra = {}) => applyEffect(rules, w, {verb, object, amount, target: {shape: 'holder', id}, by: 'hand', ...extra}, 'hand').world;
const all = (w, verb, object, place, amount) => applyEffect(rules, w, {verb, object, amount, target: {shape: 'present', place}, by: 'hand'}, 'hand').world;
const has = (w, id, name) => w.holders[id].quantities[name] ?? 0;
const lit = (w, id) => w.chain.some(r => r.kind === KINDS.caught_fire && r.detail.holder === id);
const said = (w, kind, id) => w.chain.filter(r => r.kind === kind && r.detail.holder === id).map(r => r.detail);
const room = (id = 'room', o) => ground(id, o);

function village() {
    return world(room('store'), room('kitchen'), room('cellar', {humidity: 90, temperature: 12}), ground('field', {open_air: true}),
        lot('sack', 'grain', {grain: 40}, 'store'), lot('wet', 'grain', {grain: 60, humidity: 60}, 'store', {spot: 'wall'}),
        lot('jar', 'clay', {bulk: 5, water: 12}, 'store', {holds: 12, spot: 'shelf'}), lot('flour', 'flour', {flour: 20}, 'store', {spot: 'shelf'}),
        lot('box', 'wood', {bulk: 10}, 'kitchen', {sealed: true}), lot('loaf', 'bread', {bread: 6}, 'kitchen', {in: 'box'}),
        lot('hearth', 'stone', {bulk: 200}, 'kitchen'), lot('logs', 'wood', {wood: 14}, 'kitchen', {in: 'hearth'}),
        lot('cheese', 'bread', {bread: 9}, 'cellar'), lot('meat', 'meat', {meat: 4}, 'cellar'),
        lot('crop', 'plant', {bulk: 5}, 'field', {yields: 'grain', yield_amount: 12}), lot('cart', 'wood', {bulk: 80}, 'field'),
        lot('cook', 'body', {bulk: 60, bread: 2, coin: 7}, 'kitchen'));
}

test('28 days in one jump, by the day, and in scattered minutes with saves between are the same bytes', () => {
    const busy = w => {
        w = act(w, 'add', 'heat:surface', 'logs', 150);
        w = act(w, 'add', 'force', 'jar', 40);
        w = act(w, 'alter', undefined, 'wet', undefined, {field: 'charm.dry', kind: 'matter.flow', params: {object: 'humidity', perHour: -1}, until: START + 2000});
        return applyWorldOps(rules, w, [reachOp(KINDS.water_poured, 'cellar', 'cheese', 40, 'surface')], 'spilt');
    };
    const from = busy(village()), end = from.clock + 28 * DAY, bytes = w => JSON.stringify(serializeWorld(w));
    const once = bytes(advanceWorld(rules, from, end).world);
    let daily = from;
    while (daily.clock < end) daily = restoreWorld(rules, JSON.parse(bytes(wait(daily, DAY))));
    assert.equal(bytes(daily), once);
    let odd = from, i = 0;
    while (odd.clock < end) { // every minute of the first hours, then uneven strides
        const step = odd.clock < from.clock + 400 ? 1 : [1, 7, 61, 239, 1, 517, 90][i++ % 7];
        odd = wait(odd, Math.min(step, end - odd.clock));
        if (i % 5 === 0) odd = restoreWorld(rules, JSON.parse(bytes(odd)));
    }
    assert.equal(bytes(odd), once);
});

test('goods only leave through rot, fire or a crop named as such, and the ledger accounts for every unit', () => {
    const start = act(village(), 'add', 'heat:surface', 'logs', 150), end = wait(start, 60 * DAY);
    const goods = ['grain', 'flour', 'bread', 'wood', 'meat', 'coin', 'water'], sum = (w, g) => Object.values(w.holders).reduce((n, h) => n + (h.quantities[`stock:${g}`] ?? 0), 0);
    let rotted = 0, burnt = 0;
    for (const g of goods) {
        const by = {};
        for (const id of Object.keys(end.holders)) {
            const then = readProvenance(start, id, `stock:${g}`);
            for (const [source, n] of Object.entries(readProvenance(end, id, `stock:${g}`))) by[source] = (by[source] ?? 0) + n - (then[source] ?? 0);
        }
        assert.equal(sum(end, g) - sum(start, g), Object.values(by).reduce((a, b) => a + b, 0), g);
        for (const source of Object.keys(by).filter(k => by[k])) assert.match(source, /^v\.matter:(rot|fire|harvest|leaked|boiled|rain)$/, `${g} ${source}`);
        rotted += by['v.matter:rot'] ?? 0; burnt += by['v.matter:fire'] ?? 0;
    }
    assert.ok(rotted < 0 && burnt === -14);
    assert.equal(sum(end, 'coin'), 7);
    assert.equal(has(end, 'cook', 'stock:bread'), 2, 'what a person carries is theirs to look after');
});

test('dry grain, stone and iron in a plain room do not change, and cost almost nothing to leave alone', () => {
    const w = world(room(), lot('grain', 'grain', {grain: 40, humidity: 13}, 'room'), lot('anvil', 'iron', {bulk: 90}, 'room'), lot('step', 'stone', {bulk: 90}, 'room'));
    const r = advanceWorld(rules, w, w.clock + 28 * DAY);
    for (const id of ['grain', 'anvil', 'step']) assert.deepEqual(r.world.holders[id].quantities, w.holders[id].quantities);
    assert.ok(r.segments < 130, `${r.segments}`);
    assert.equal(r.world.chain.filter(x => !x.kind.startsWith('sky')).length, 0);
});

test('sixty things for 28 days settle quickly', () => {
    const mats = ['grain', 'flour', 'bread', 'wood', 'cloth', 'hide', 'herb', 'iron', 'clay', 'stone'], places = ['store', 'kitchen', 'barn', 'cellar', 'field'];
    const w = world(room('store'), room('kitchen'), room('barn'), room('cellar', {humidity: 88}), ground('field', {open_air: true}),
        ...Array.from({length: 60}, (_, i) => { const m = mats[(i * 7) % 10], g = MATERIALS[m].props.perishable; return lot(`t${i}`, m, {bulk: 5, ...(g ? {[m]: 10} : {})}, places[i % 5]); }));
    let best = Infinity;
    for (let i = 0; i < 6; i++) { const t = performance.now(); wait(w, 28 * DAY); best = Math.min(best, performance.now() - t); }
    assert.ok(best < 250 * 3, `${best.toFixed(0)} ms`); // the target is 250 on a quiet machine
});

test('water soaks into what is porous and stands on what is not', () => {
    const w = wait(act(act(world(room(), lot('flour', 'flour', {flour: 20}, 'room'), lot('pan', 'iron', {bulk: 20}, 'room')),
        'add', 'humidity', 'flour', 50), 'add', 'humidity', 'pan', 50), 1);
    assert.ok(has(w, 'flour', 'humidity') >= 59);
    assert.equal(has(w, 'pan', 'humidity'), 0);
    assert.ok(has(w, 'pan', 'film') >= 49);
    assert.deepEqual(said(w, 'matter.held', 'pan').map(d => d.law), ['surface']);
});

test('drying the outside leaves the middle wet, and drying it through does not', () => {
    const wet = world(room(), lot('flour', 'flour', {flour: 20, humidity: 45, film: 60}, 'room'));
    const skin = act(wet, 'remove', 'film', 'flour', 100), through = act(skin, 'remove', 'humidity', 'flour', 35);
    assert.equal(describe(wet.holders.flour, skin.holders.flour), 'The outside is dry, but the middle still clumps.');
    assert.equal(describe(wet.holders.flour, through.holders.flour), 'The flour sifts loose now.');
    assert.ok(has(wait(skin, 6 * DAY), 'flour', 'residue:mould') > has(wait(through, 6 * DAY), 'flour', 'residue:mould'));
});

test('things dry faster in warm moving air than in cold still air', () => {
    const left = o => has(wait(world(room('room', o), lot('cloth', 'cloth', {cloth: 10, humidity: 80}, 'room')), DAY), 'cloth', 'humidity');
    const plain = left({}), warm = left({temperature: 30}), windy = left({airy: 300}), cold = left({temperature: 2}), damp = left({humidity: 95});
    assert.ok(warm < plain && windy < plain && plain < cold && plain < damp, JSON.stringify({plain, warm, windy, cold, damp}));
});

test('cold, dryness and salt each slow rot', () => {
    const mould = (amounts, o) => has(wait(world(room('room', {humidity: 90, ...o}), lot('meat', 'meat', {meat: 10, ...amounts}, 'room')), 4 * DAY), 'meat', 'residue:mould');
    const plain = mould({});
    assert.ok(plain >= 20, `${plain}`);
    assert.ok(mould({}, {temperature: 3}) < plain / 4);
    assert.ok(mould({humidity: 12}, {humidity: 45}) < plain / 4);
    assert.ok(mould({'residue:salt': 20}) < plain / 3);
});

test('mould crosses slowly to what shares the box', () => {
    const w = (seed, box) => has(wait(world(room('room', {humidity: 85}), lot('crate', 'wood', {bulk: 10}, 'room'),
        lot('bad', 'bread', {bread: 4, 'residue:mould': seed}, 'room', {in: 'crate'}), lot('good', 'bread', {bread: 4}, 'room', box ? {in: 'crate'} : {spot: 'far'})), 4 * DAY), 'good', 'residue:mould');
    assert.ok(w(60, true) > w(0, true) * 1.5, `${w(60, true)} ${w(0, true)}`);
    assert.equal(w(60, false), w(0, false));
});

test('hurried growth works on a watered plant, kills a thirsty one and does nothing to straw', () => {
    const crop = {yields: 'herb', yield_amount: 6, regrows: true};
    const w = world(room(), lot('wet', 'plant', {bulk: 2}, 'room', crop), lot('dry', 'plant', {bulk: 2, humidity: 16}, 'room', crop),
        embody({id: 'straw', kind: 'thing', place: 'room', quantities: {growth: 0, 'stock:straw': 5}}, 'straw'));
    const g = wait(all(w, 'add', 'growth', 'room', 80), 1);
    assert.ok(has(g, 'wet', 'growth') >= 80 && has(g, 'wet', 'vitality') === 100 && has(g, 'wet', 'humidity') < 20);
    assert.ok(has(g, 'dry', 'vitality') < 40);
    assert.equal(has(g, 'straw', 'growth'), 0);
    assert.deepEqual(['dry', 'straw'].map(id => said(g, 'matter.held', id)[0].law), ['thirst', 'life']);
    assert.match(whyHeld(said(g, 'matter.held', 'dry')[0]), /too little water/);
});

test('a planted crop ripens to a real amount, stands until cut, then leaves straw', () => {
    let w = wait(world(ground('field', {open_air: true}), lot('crop', 'plant', {bulk: 5}, 'field', {yields: 'grain', yield_amount: 12, grows_days: 8})), 20 * DAY);
    assert.equal(has(w, 'crop', 'stock:grain'), 12);
    w = wait(applyWorldOps(rules, w, [{op: 'add', holder: 'crop', quantity: 'stock:grain', amount: -12}], 'reaped'), DAY);
    assert.equal(w.holders.crop.properties.material, 'straw');
    assert.equal(w.holders.crop.properties.alive, false);
});

test('an even warmth spares a glass that a sudden one breaks, and a worn pot goes before a sound one', () => {
    const w = world(room(), lot('slow', 'glass', {bulk: 4}, 'room'), lot('fast', 'glass', {bulk: 4}, 'room'), lot('old', 'clay', {bulk: 10, condition: 55}, 'room'), lot('new', 'clay', {bulk: 10}, 'room'));
    let x = act(act(w, 'add', 'heat:through', 'slow', 40), 'add', 'heat:surface', 'fast', 40);
    assert.equal(has(x, 'slow', 'condition'), 100);
    assert.ok(has(x, 'fast', 'condition') < 50);
    x = act(act(x, 'add', 'force', 'old', 20), 'add', 'force', 'new', 20);
    assert.ok(has(x, 'old', 'condition') < 50 && has(x, 'new', 'condition') === 100);
    assert.equal(said(x, 'matter.held', 'new')[0].law, 'toughness');
});

test('sealed keeps air from a fire and rain from grain', () => {
    const shed = sealed => world(ground('yard', {open_air: true}), lot('chest', 'iron', {bulk: 30}, 'yard', {sealed}), lot('straw', 'straw', {straw: 10}, 'yard', {in: 'chest'}));
    assert.ok(lit(act(shed(false), 'add', 'heat:surface', 'straw', 80), 'straw'));
    const shut = act(shed(true), 'add', 'heat:surface', 'straw', 80);
    assert.ok(!lit(shut, 'straw'));
    assert.equal(said(shut, 'matter.held', 'straw')[0].law, 'air');
});

test('a ward against heat also stops a neighbour fire', () => {
    const pair = ward => { let w = world(room(), lot('door', 'wood', {bulk: 60}, 'room'), lot('straw', 'straw', {straw: 60}, 'room'));
        if (ward) w = act(w, 'block', undefined, 'door', undefined, {params: {verb: 'add', object: 'temperature'}, until: START + 5000});
        return wait(act(w, 'add', 'heat:surface', 'straw', 200), 60); };
    assert.ok(lit(pair(false), 'door'));
    assert.ok(!lit(pair(true), 'door'));
});

test('a fire can be drowned, chilled, shut in or snuffed, and leaves what was not burned', () => {
    const base = act(world(room(), lot('chest', 'iron', {bulk: 30}, 'room'), lot('logs', 'wood', {wood: 20}, 'room', {in: 'chest', called: 'woodpile'})), 'add', 'heat:surface', 'logs', 150);
    const lawOf = w => said(w, KINDS.smoke, 'logs').at(-1).law;
    assert.ok(base.holders.logs.properties.burning);
    const drowned = act(base, 'add', 'film', 'logs', 60), chilled = act(base, 'remove', 'heat:through', 'logs', 2000);
    const shut = applyEffect(rules, base, {verb: 'transform', object: 'property:sealed', value: true, target: {shape: 'holder', id: 'chest'}}, 'hand').world;
    const snuffed = applyEffect(rules, base, {verb: 'transform', object: 'property:burning', value: false, target: {shape: 'holder', id: 'logs'}}, 'hand').world;
    assert.deepEqual([drowned, chilled, shut].map(lawOf), ['water', 'cold', 'air']);
    for (const w of [drowned, chilled, shut, snuffed]) { const later = wait(w, DAY); assert.ok(!later.holders.logs.properties.burning); assert.ok(has(later, 'logs', 'stock:wood') >= 19); }
    assert.equal(describe(base.holders.logs, drowned.holders.logs), 'The fire dies hissing, and the woodpile is left black and wet.');
    assert.equal(weigh(base.holders.logs), 20);
});

test('another pack can heat, wet and strike by publishing', () => {
    const w0 = world(room(), lot('vase', 'glass', {bulk: 3}, 'room'), lot('rag', 'cloth', {cloth: 2}, 'room'));
    const w = wait(applyWorldOps(rules, w0, [reachOp(KINDS.blow_landed, 'room', 'vase', 40), reachOp(KINDS.water_poured, 'room', 'rag', 50)], 'cat'), 1);
    assert.equal(describe(w0.holders.vase, w.holders.vase), 'The glass is in pieces.');
    assert.ok(has(w, 'rag', 'humidity') >= 50);
});

test('a plant whose water may not leave it stops growing, says why, and starts again when the ward goes', () => {
    const w0 = wait(world(room(), lot('bean', 'plant', {bulk: 2}, 'room', {yields: 'herb', yield_amount: 4}), lot('free', 'plant', {bulk: 2}, 'room', {spot: 'far'})), 700);
    const held = act(w0, 'block', undefined, 'bean', undefined, {params: {verb: 'remove', object: 'humidity'}, until: w0.clock + 3 * DAY + 77});
    assert.equal(whyHeld(said(held, 'matter.held', 'bean')[0]), 'The plant cannot draw on its own water, and it stops growing.');
    const during = wait(held, 3 * DAY + 77);
    assert.equal(has(during, 'bean', 'growth'), has(held, 'bean', 'growth'));
    assert.ok(has(during, 'free', 'growth') > has(held, 'free', 'growth'));
    assert.equal(said(during, 'matter.held', 'bean').length, 1, 'said once, not every day');
    const rushed = act(held, 'add', 'growth', 'bean', 40);
    assert.equal(has(rushed, 'bean', 'growth'), has(held, 'bean', 'growth'));
    assert.ok(has(wait(during, 2 * DAY), 'bean', 'growth') > has(during, 'bean', 'growth'));
    const other = act(w0, 'block', undefined, 'bean', undefined, {params: {verb: 'add', object: 'humidity'}});
    assert.ok(has(wait(other, 3 * DAY), 'bean', 'growth') > has(w0, 'bean', 'growth'), 'a ward against wetting is no bar');
});

test('heavy is the sum heat acts on', () => {
    const w = world(room(), lot('sack', 'grain', {grain: 20, humidity: 35, coin: 9}, 'room'), lot('jar', 'clay', {bulk: 5, water: 12}, 'room', {holds: 12}));
    assert.deepEqual([heavy(w.holders.sack), heavy(w.holders.jar)], [20 * (1 + 35 / 50), 17 + 24]);
    assert.equal(has(act(w, 'add', 'heat:through', 'sack', 100), 'sack', 'temperature'), Math.floor(15 + 1000 / heavy(w.holders.sack)));
});

test('poured grain takes its damp, mould and warmth along by weight, whichever way it is moved', () => {
    const w = world(room(), room('barn'), lot('bad', 'grain', {grain: 30, humidity: 60, temperature: 35, 'residue:mould': 40, condition: 60}, 'room'), lot('dry', 'grain', {grain: 10}, 'barn'), lot('empty', 'grain', {grain: 0}, 'room'));
    const pour = (x, from, to, n) => applyWorldOps(rules, x, [pourOp(from, to, 'grain', n, x.holders[from].place)], 'hand');
    const byOp = pour(w, 'bad', 'dry', 10), byEffect = act(w, 'move', 'stock:grain', 'bad', 10, {to: 'dry'});
    const five = ['humidity', 'temperature', 'residue:mould', 'condition', 'stock:grain'], view = (x, id) => five.map(n => has(x, id, n));
    assert.deepEqual(view(byOp, 'dry'), [35, 25, 20, 80, 20]);
    assert.deepEqual(view(byEffect, 'dry'), view(byOp, 'dry'));
    assert.deepEqual(view(byOp, 'bad'), [60, 35, 40, 60, 20]);
    assert.deepEqual(view(pour(w, 'bad', 'empty', 10), 'empty'), [60, 35, 40, 60, 10], 'an empty sack takes it as it is');
    const all = pour(w, 'bad', 'dry', 500);
    assert.deepEqual([has(all, 'bad', 'stock:grain'), has(all, 'dry', 'stock:grain')], [0, 40], 'moves what there is');
    assert.deepEqual(serializeWorld(pour(w, 'bad', 'dry', 0)).holders, serializeWorld(w).holders);
});

test('mould is not lost by carrying grain in arms or a chest, by many small pours, or over a jump', () => {
    const w = world(room(), lot('bad', 'grain', {grain: 30, humidity: 60, 'residue:mould': 40}, 'room'), lot('dry', 'grain', {grain: 0}, 'room', {spot: 'a'}), lot('few', 'grain', {grain: 0}, 'room', {spot: 'b'}),
        lot('ann', 'body', {bulk: 60}, 'room'), lot('chest', 'iron', {bulk: 30}, 'room'), {id: 'cart', kind: 'thing', place: 'room', quantities: {}});
    const ops = (x, ...rows) => applyWorldOps(rules, x, rows.map(([a, b, n]) => pourOp(a, b, 'grain', n, 'room')), 'hand');
    const round = ops(w, ['bad', 'ann', 12], ['ann', 'cart', 12], ['cart', 'chest', 12], ['chest', 'dry', 12]);
    assert.deepEqual([has(round, 'dry', 'residue:mould'), has(round, 'dry', 'humidity'), has(round, 'dry', 'stock:grain')], [40, 60, 12]);
    assert.deepEqual([has(round, 'ann', 'residue:mould'), has(round, 'ann', 'humidity')], [0, 60]);
    const drip = ops(w, ...Array.from({length: 12}, () => ['bad', 'few', 1]));
    assert.deepEqual([has(drip, 'few', 'residue:mould'), has(drip, 'few', 'stock:grain')], [40, 12]);
    const late = wait(ops(w, ['bad', 'ann', 12]), 2 * DAY);
    assert.ok(has(ops(late, ['ann', 'dry', 12]), 'dry', 'residue:mould') === 40);
    const end = round.clock + 5 * DAY; let steps = round;
    while (steps.clock < end) steps = restoreWorld(rules, serializeWorld(wait(steps, Math.min(301, end - steps.clock))));
    assert.equal(JSON.stringify(serializeWorld(steps)), JSON.stringify(serializeWorld(advanceWorld(rules, round, end).world)));
});

test('pouring water warms, respects the brim and does not dry or crack the vessel', () => {
    const w = world(room(), lot('pot', 'iron', {bulk: 4, water: 20, temperature: 90}, 'room', {holds: 20}), lot('jug', 'clay', {bulk: 2, water: 4}, 'room', {holds: 12}), lot('pail', 'wood', {bulk: 6, water: 0, humidity: 40, 'residue:oil': 20}, 'room', {holds: 30}));
    const x = applyWorldOps(rules, w, [pourOp('pot', 'jug', 'water', 20, 'room'), pourOp('pot', 'pail', 'water', 6, 'room')], 'hand');
    assert.deepEqual(['pot', 'jug', 'pail'].map(id => has(x, id, 'stock:water')), [6, 12, 6]);
    assert.ok(has(x, 'jug', 'temperature') > 50 && has(wait(x, 1), 'jug', 'condition') === 100);
    assert.equal(has(x, 'pail', 'humidity'), 40);
});

// ---------- chains nobody wrote ----------

test('chain: a soaked door outlasts the straw fire that takes a dry one', () => {
    const after = wet => wait(act(world(room(), lot('door', 'wood', {bulk: 60, ...(wet ? {humidity: 60, film: 100} : {})}, 'room'), lot('straw', 'straw', {straw: 60}, 'room')), 'add', 'heat:surface', 'straw', 200), 120);
    assert.ok(lit(after(false), 'door'));
    assert.ok(!lit(after(true), 'door'));
});

test('chain: grain dried too hard catches and takes the dry straw beside it, while damp straw buys time', () => {
    const bed = () => world(room(), lot('grain', 'grain', {grain: 30, humidity: 60}, 'room'), lot('dry', 'straw', {straw: 10}, 'room'), lot('damp', 'straw', {straw: 10, humidity: 60}, 'room'));
    const fair = wait(act(bed(), 'add', 'heat:through', 'grain', 1500), 60), hard = wait(act(bed(), 'add', 'heat:through', 'grain', 6000), 60);
    assert.ok(!lit(fair, 'grain') && !lit(fair, 'dry') && has(fair, 'grain', 'humidity') < 45);
    const when = id => hard.chain.find(r => r.kind === KINDS.caught_fire && r.detail.holder === id)?.at ?? Infinity;
    assert.ok(when('grain') < when('dry') && when('dry') + 10 <= when('damp'), ['grain', 'dry', 'damp'].map(when).join());
});

test('chain: a cracked jar wets the flour under it, and only that flour moulds', () => {
    let w = world(room('room', {humidity: 75}), lot('jar', 'clay', {bulk: 5, water: 12}, 'room', {holds: 12, spot: 'shelf'}), lot('under', 'flour', {flour: 12}, 'room', {spot: 'shelf'}), lot('far', 'flour', {flour: 12}, 'room'));
    w = wait(act(w, 'add', 'force', 'jar', 40), 12 * 60);
    assert.equal(has(w, 'jar', 'stock:water'), 0);
    assert.ok(has(w, 'under', 'humidity') > has(w, 'far', 'humidity') + 25);
    w = wait(w, 12 * DAY);
    assert.ok(has(w, 'under', 'residue:mould') >= 5 && has(w, 'far', 'residue:mould') === 0, `${has(w, 'under', 'residue:mould')}`);
});

test('chain: frost splits a full jar, but it only leaks at the thaw', () => {
    const jar = water => world(ground('yard', {temperature: -8}), lot('jar', 'clay', {bulk: 5, water}, 'yard', {holds: 12}));
    let w = wait(jar(12), DAY);
    assert.ok(has(w, 'jar', 'condition') < 50 && has(w, 'jar', 'stock:water') === 12);
    assert.equal(has(wait(jar(2), DAY), 'jar', 'condition'), 100, 'a near empty jar has room');
    w = wait(applyWorldOps(rules, w, [{op: 'property', holder: 'yard', property: 'rest_temperature', value: 9}], 'thaw'), 3 * DAY);
    assert.equal(has(w, 'jar', 'stock:water'), 0);
});

test('chain: bread left out goes hard, bread shut in a box moulds and softens the crusts beside it', () => {
    const w = wait(world(room(), lot('out', 'bread', {bread: 6}, 'room'), lot('box', 'wood', {bulk: 10}, 'room', {sealed: true}),
        lot('in', 'bread', {bread: 6}, 'room', {in: 'box'}), lot('crust', 'bread', {bread: 6, humidity: 8}, 'room', {in: 'box'})), 12 * DAY);
    assert.ok(has(w, 'out', 'humidity') < 20 && has(w, 'out', 'stock:bread') === 6);
    assert.ok(has(w, 'in', 'residue:mould') >= 20 && has(w, 'crust', 'humidity') > 15);
});

test('chain: a great damp heap warms itself and spoils where the same grain in a sack dries out', () => {
    const w = wait(world(room('room', {room: 2000}), lot('heap', 'grain', {grain: 400, humidity: 45}, 'room'), lot('sack', 'grain', {grain: 20, humidity: 45}, 'room', {spot: 'x'})), 6 * DAY);
    assert.ok(has(w, 'heap', 'temperature') > has(w, 'sack', 'temperature') + 5);
    assert.ok(has(w, 'heap', 'stock:grain') < 380 && has(w, 'sack', 'stock:grain') === 20);
});

test('chain: a pot boiled dry on the hearth cracks when cold water hits it', () => {
    const pot = water => { let w = world(room(), lot('hearth', 'stone', {bulk: 200}, 'room'), lot('logs', 'wood', {wood: 20}, 'room', {in: 'hearth'}), lot('pot', 'clay', {bulk: 6, water}, 'room', {in: 'hearth', holds: 40}));
        w = wait(act(w, 'add', 'heat:surface', 'logs', 200), 90); return act(w, 'add', 'film', 'pot', 100); };
    assert.equal(has(pot(40), 'pot', 'condition'), 100);
    assert.ok(has(pot(3), 'pot', 'condition') < 50);
});

test('chain: oiled cloth sheds water and lights at a touch', () => {
    const w = world(room(), lot('oiled', 'cloth', {cloth: 10, 'residue:oil': 30}, 'room'), lot('plain', 'cloth', {cloth: 10}, 'room'));
    const wet = wait(all(w, 'add', 'film', 'room', 60), 60);
    assert.ok(has(wet, 'oiled', 'humidity') < 15 && has(wet, 'plain', 'humidity') > 25, [has(wet, 'oiled', 'humidity'), has(wet, 'plain', 'humidity')].join());
    const warm = all(w, 'add', 'heat:surface', 'room', 25);
    assert.deepEqual([lit(warm, 'oiled'), lit(warm, 'plain')], [true, false]);
});

test('chain: smoke in a small shed keeps meat that spoils without it', () => {
    const shed = fire => { let w = world(room('shed', {room: 60, humidity: 85}), lot('hearth', 'stone', {bulk: 200}, 'shed'), lot('logs', 'wood', {wood: 12}, 'shed', {in: 'hearth'}), lot('meat', 'meat', {meat: 10}, 'shed'));
        if (fire) w = act(w, 'add', 'heat:surface', 'logs', 150); return wait(w, 5 * DAY); };
    assert.ok(has(shed(true), 'meat', 'stock:meat') > has(shed(false), 'meat', 'stock:meat'));
});

test('chain: ash and rot dug into the bed bring the next crop on sooner', () => {
    const grown = compost => has(wait(world(room(), lot('bed', 'soil', {bulk: 80, compost, humidity: 80}, 'room'), lot('bean', 'plant', {bulk: 1}, 'room', {in: 'bed', yields: 'herb', yield_amount: 4})), 5 * DAY), 'bean', 'growth');
    assert.ok(grown(20) > grown(0) * 1.3);
});

test('old saves and odd holders load: no matter slice, foreign slices and bare holders are left alone', () => {
    const w = world(room(), lot('flour', 'flour', {flour: 20}, 'room'), {id: 'purse', kind: 'thing', place: 'room', quantities: {'stock:coin': 5}});
    const saved = serializeWorld(w);
    for (const h of Object.values(saved.holders)) h.state = {'v.other': {keep: 1}};
    const back = wait(restoreWorld(rules, saved), 2 * DAY);
    assert.deepEqual(back.holders.purse.state, {'v.other': {keep: 1}});
    assert.deepEqual(back.holders.purse.quantities, {'stock:coin': 5});
});

test('sentences are plain: no digits, no dashes, one sentence', () => {
    const src = readFileSync(new URL('../src/living_village/matter.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /Math\.(exp|log|pow|sin|cos|tan|random)|Date\.now|\u2014/);
    let w = act(act(village(), 'add', 'heat:surface', 'logs', 150), 'add', 'force', 'jar', 40);
    const lines = new Set();
    for (let i = 0; i < 40; i++) {
        const next = wait(w, i < 10 ? 60 : DAY);
        for (const id of Object.keys(w.holders)) { const s = describe(w.holders[id], next.holders[id]); if (s) lines.add(s); }
        w = next;
    }
    assert.ok(lines.size >= 15, `${lines.size}`);
    for (const s of lines) assert.match(s, /^[A-Z][^\d\u2014.]*\.$/, s);
    if (process.env.READ_LINES) console.log([...lines].join('\n'));
});
