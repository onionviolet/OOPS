// A place from a seed: caused, not decorated. What stands on the first morning traces to something that happened,
// the packs run it unchanged, goods conserve, and taking one event out of the past changes what that event caused.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {advanceEngineWorld, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {createPlace, embodied, packsFor, spellsFor} from '../src/living_village/places.js';
import {chronicle} from '../src/living_village/people.js';

const DAY = 1440, P = 'v.people', GOODS = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'], SEEDS = Array.from({length: 60}, (_, i) => i + 1);
const far = p => packsFor(p, {only: 'people'});
const open = (p, root = p.seed) => createEngineWorld({...far(p), drawRoot: root, ...p.scene});
const run = (e, to) => { const r = advanceEngineWorld(e, to); assert.equal(r.pending, false); return r.engine; };
const save = e => JSON.stringify(serializeEngineWorld(e));

test('the same seed is the same place, and sixty seeds are sixty sound ones', () => {
    assert.equal(JSON.stringify(createPlace(3)), JSON.stringify(createPlace(3)));
    const sizes = new Set(), livings = new Set(), staples = new Set(), arrivals = new Set();
    for (const s of SEEDS) {
        const p = createPlace(s), D = p.data, ids = new Set(Object.keys(D.people));
        sizes.add(ids.size); livings.add(p.land.living); staples.add(p.land.staple); arrivals.add(p.arrival);
        for (const id of ['lane', 'field', 'road', 'mill', 'holding']) assert.ok(D.places[id], `${s}: the packs walk to ${id}`);
        for (const [k, h] of Object.entries(D.houses)) { assert.ok(D.places[h.at], `${s}: ${k} stands somewhere`); assert.ok(!k.startsWith('d'), 'a house key must not read as a deed'); for (const m of h.members) assert.equal(D.people[m].house, k); for (const w of h.works) assert.ok(D.places[w.at]); }
        for (const [a, b] of D.ties) assert.ok(ids.has(a) && ids.has(b), `${s}: ${a} ${b}`);
        for (const [by, to] of D.promises) assert.ok(ids.has(by) && ids.has(to));
        for (const x of Object.values(D.people)) for (const id of x.dreams) { const w = D.dreams[id]; assert.ok(D.places[w.at]); if (w.teacher) assert.ok(ids.has(w.teacher)); if (w.gives.like) assert.ok(ids.has(w.gives.like[0])); }
        assert.doesNotMatch(JSON.stringify([p.arrival, p.sights, p.past, p.habits, D.ties, D.dreams, D.voices]), /undefined|null|NaN|\[object|—| -- /, `seed ${s}`);
        assert.doesNotMatch(JSON.stringify(D), /Dunstan|Pennick|Hesk|Wend\b|Harl\b|Corrie/, 'no one from the Village lives here');
    }
    assert.ok(sizes.size >= 3 && livings.size >= 8 && staples.size >= 6, [sizes.size, livings.size, staples.size].join());
    assert.equal(arrivals.size, SEEDS.length);
});

test('every tie, debt, due, rent and hope standing on the first morning came from something in the past', () => {
    for (const s of SEEDS) {
        const {data: D, because: B, past} = createPlace(s), known = new Set(past.map(e => e.id)), from = (id, what) => assert.ok(known.has(id), `seed ${s}: ${what} has no cause (${id})`);
        for (const [a, b] of D.ties) from(B.ties[`${a}>${b}`], `${a} and ${b}`);
        assert.equal(B.promises.length, D.promises.length); B.promises.forEach(id => from(id, 'a debt'));
        if (D.watch.to) from(B.dues, 'the dues');
        for (const k of Object.keys(D.notes)) from(B.notes[k], 'a rent');
        for (const [k, h] of Object.entries(D.houses)) { if (!h.beyond && !h.player) from(B.houses[k], k); if (h.tithe) from(B.tithe, 'the bin'); }
        for (const id of Object.keys(D.dreams)) from(B.dreams[id], id);
    }
});

test('the land decides what can be lived on: no salt without the sea, no charcoal without trees', () => {
    for (const s of SEEDS) {
        const {land: l} = createPlace(s);
        if (l.living === 'salt') assert.equal(l.water, 'sea'); if (l.living === 'eels') assert.notEqual(l.water, 'spring'); if (l.living === 'charcoal') assert.ok(l.facts.trees >= 6);
        if (l.living === 'stone') assert.equal(l.soil, 'stone'); if (l.staple === 'chestnut') assert.equal(l.rise, 'steep'); if (l.fares) assert.equal(l.water, 'river');
    }
    const dry = createPlace(5, {land: {rise: 'steep', water: 'spring', soil: 'stone', sky: 'dry'}}); assert.ok(['stone', 'wool', 'charcoal'].includes(dry.land.living), dry.land.living);
});

test('one thing taken out of the past: the same people on the same ground, and only what it caused is different', () => {
    const key = 'foreclose.4', a = createPlace(2), b = createPlace(2, {without: [key]}), gone = a.past.find(e => e.key === key);
    assert.deepEqual(a.past.filter(e => e !== gone).map(e => e.line), b.past.map(e => e.line));
    assert.deepEqual(Object.keys(a.data.people), Object.keys(b.data.people)); assert.deepEqual(a.land, b.land);
    const mill = p => Object.keys(p.data.houses).find(k => p.data.houses[k].sells.flour && !p.data.houses[k].beyond);
    const row = p => Object.fromEntries(p.data.ties.map(([x, y, l, t, why]) => [`${x}>${y}`, JSON.stringify([l, t, why])])), A = row(a), B = row(b), moved = Object.keys({...A, ...B}).filter(k => A[k] !== B[k]);
    assert.notEqual(mill(a), mill(b), 'the mill stayed with whoever built it'); assert.equal(b.data.promises.length, a.data.promises.length + 1, 'and the debt is still owed');
    assert.ok(moved.length); const houses = new Set(moved.flatMap(k => k.split('>')).map(id => a.data.people[id].house)); assert.ok(houses.size <= 2, `only the two houses it happened to: ${[...houses]}`);
    assert.notEqual(save(run(open(a), 10 * DAY)), save(run(open(b), 10 * DAY)));
});

test('a month in each of three places: the books balance and nobody is starving', () => {
    for (const s of [4, 7, 10]) {
        const p = createPlace(s); let e = open(p);
        const held = g => Object.values(e.world.holders).reduce((n, h) => n + (h.quantities[`stock:${g}`] ?? 0), 0), start = Object.fromEntries(GOODS.map(g => [g, held(g)])), sum = (side, g) => Object.values(side).reduce((n, r) => n + (r[g] ?? 0), 0);
        for (let d = 1; d <= 28; d++) {
            e = run(e, d * DAY); const {in: came, out: went} = e.world.holders['v.books'].state[P];
            for (const g of GOODS) assert.equal(held(g), start[g] + sum(came, g) - sum(went, g), `seed ${s} day ${d}: ${g}`);
            for (const id of Object.keys(p.data.people)) assert.ok(e.world.holders[id].quantities.vitality >= 40, `seed ${s} day ${d}: ${id} is starving`);
        }
        const {in: came} = e.world.holders['v.books'].state[P]; for (const [why, row] of Object.entries(came)) if (row.coin) assert.ok(['from Town', 'ferry', 'lodging'].includes(why), `coin from ${why}`);
    }
});

test('one jump is many steps, on two places, with a save in the middle of one', () => {
    for (const s of [7, 10]) {
        const p = createPlace(s), jump = save(run(open(p), 28 * DAY)); let e = open(p);
        for (let d = 1; d <= 28; d++) { e = run(e, d * DAY); if (s === 7 && d === 13) e = restoreEngineWorld(JSON.parse(save(e)), far(p)); }
        assert.equal(save(e), jump, `seed ${s}`);
    }
});

test('all four packs run a place, and its own odd law is in the spells that run there', () => {
    const p = createPlace(9), S = embodied(p); let e = createEngineWorld({...packsFor(p), drawRoot: 9, ...S}); e = run(e, 2 * DAY);
    assert.equal(e.world.clock, 2 * DAY); assert.ok(e.world.holders.gate.quantities.temperature < 10, 'a cold place is cold outdoors');
    assert.equal(p.law.id, 'open_hands'); assert.equal(spellsFor(p).laws.own, 1); assert.notDeepEqual(S.holders.find(h => h.id === 'v.herbs').state['v.brews'].table, embodied(createPlace(10)).holders.find(h => h.id === 'v.herbs').state['v.brews'].table);
    for (const s of SEEDS) { const q = createPlace(s); assert.ok(q.law && q.past.some(x => x.id === q.law.from), `seed ${s} has no law, or no reason for it`); }
});

test('a month is told in the place’s own nouns, and nothing of the Village is left in it', () => {
    for (const s of [4, 14]) {
        const p = createPlace(s), told = chronicle(run(open(p), 28 * DAY), 0, Infinity, {most: 14}).map(r => r.text).join('\n');
        assert.ok(told.length > 400); assert.ok(['bread', 'flour', 'grain', 'stool'].some(g => p.data.nouns.goods[g].some(w => told.includes(w))), `${s}: they speak of what is there`);
        assert.doesNotMatch(told, /undefined|null|NaN|\bloa(f|ves)\b|\bstools?\b|measures? of (flour|grain)|mill wheel|the well\b|Village|Dunstan/, `seed ${s}`);
    }
});

test('the day has another shape where the land or the work bends it, and every hour in it leads somewhere', () => {
    const shapes = new Set();
    for (const s of SEEDS) {
        const {data: D, land} = createPlace(s); shapes.add(JSON.stringify(D.day ?? 0)); if (land.sky === 'dry') assert.ok(D.day.noon[0] > 1080, 'where it is hot they meet in the evening');
        for (const rows of Object.values(D.day?.slots ?? {})) { assert.equal(rows[0][0], 0); rows.forEach((r, i) => assert.ok(!i || r[0] > rows[i - 1][0])); for (const k of ['sleep', 'home', 'work', 'lane']) assert.ok(rows.some(r => r[1] === k), k); }
        for (const [, spot] of D.day?.round ?? []) assert.ok(D.places[spot]);
    }
    assert.ok(shapes.size >= 4, `${shapes.size} shapes`);
});

test('no arithmetic that differs between browsers, no clock, no dashes', () => {
    const dir = new URL('../src/living_village/', import.meta.url);
    for (const f of readdirSync(dir).filter(f => f.startsWith('places'))) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /Math\.(exp|log|pow|sin|cos|random)|Date\.now|—/, f);
});
