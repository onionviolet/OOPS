// The land that keeps acting (src/living_village/land*.js): weather moves amounts, paths and matter, people answer it with
// ways nobody elsewhere would think of, and a place without it is the place it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {createPlace, embodied, packsFor} from '../src/living_village/places.js';
import {chronicle, createPeoplePack} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';
import {CUSTOMS, createLandPack, landPort, withoutLand} from '../src/living_village/land.js';
import {ROWS, rowsFor} from '../src/living_village/land_rows.js';
import {LAND_WAYS} from '../src/living_village/land_ways.js';
import {CUSTOM_WAYS, SHORTS} from '../src/living_village/land_custom.js';
import {HUNGER_WAYS, USUAL} from '../src/living_village/land_hunger.js';
import {landDue, villageLand} from '../src/living_village/land_village.js';

const DAY = 1440, P = 'v.people', GOODS = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'];
const start = (s, {weather = true, only = 'people'} = {}) => { const p = createPlace(s), cfg = {...packsFor(p, {only, weather}), dials: {chainCap: 8, ledgerCap: 6}}, body = only ? p.scene : embodied(p); return {p, cfg, e: createEngineWorld({...cfg, drawRoot: s, ...(weather ? body : withoutLand(body))})}; };
const run = (e, days) => advanceEngineWorld(e, Math.round(days * DAY)).engine;
function month(s, days = 28, opts) { let {p, e} = start(s, opts); const first = e, rows = new Map(); for (let d = 1; d <= days; d++) { e = run(e, d); for (const r of e.world.holders['v.annals'].state[P].list) rows.set(r.id, r); } return {p, first, e, rows: [...rows.values()]}; }
const kinds = rows => new Set(rows.map(r => r.k === 'land' ? r.deed?.split('.')[2] : LAND_WAYS[r.way] ? r.way : null).filter(Boolean));
const held = (e, g) => Object.values(e.world.holders).reduce((n, h) => n + (h.quantities[`stock:${g}`] ?? 0), 0);

test('a place gets the troubles its own ground would give it, and one custom', () => {
    for (let s = 60; s < 120; s++) { const p = createPlace(s), L = p.scene.holders.find(h => h.id === 'v.land').state[P]; assert.ok(L.rows.length && L.rows.every(r => ROWS[r].suits(p.land) > 0), `seed ${s}`); assert.ok(CUSTOMS[L.custom], `seed ${s}`); assert.ok(p.habits.length && p.habits.length <= 2 && p.habits[0].line === CUSTOMS[L.custom].line); }
    assert.deepEqual(rowsFor({sky: 'cold', water: 'spring', rise: 'steep', staple: 'milk', living: 'wool', soil: 'loam'}), ['snow', 'slope']);
});

test('wet, dry, cold and windy places have different months, and switching the land off takes all of it away', () => {
    const wet = month(306), dry = month(45), cold = month(55), windy = month(58), all = [wet, dry, cold, windy].map(m => kinds(m.rows)), has = (k, i) => all.map(s => s.has(k)).indexOf(true) === i && all.filter(s => s.has(k)).length === 1;
    for (const [i, ks] of [['loft', 'takeloft', 'askloft'], ['low', 'farwater', 'welldig'], ['snow', 'dig'], ['gale', 'roof', 'wreck']].entries()) for (const k of ks) assert.ok(has(k, i) || k === 'gale', `${k} belongs to one of them`);
    assert.ok(wet.rows.filter(r => /loft/.test(r.way ?? '')).length >= 4 && wet.rows.some(r => r.way === 'shiftloft'), 'somebody fights over the one dry loft');
    assert.equal(kinds(month(306, 28, {weather: false}).rows).size, 0);
});

test('goods the land gives and takes are booked, and nobody has gone missing', () => {
    for (const s of [53, 58, 48]) { const {first, e} = month(s), {in: came, out} = e.world.holders['v.books'].state[P], sum = (side, g) => Object.values(side).reduce((n, r) => n + (r[g] ?? 0), 0);
        for (const g of GOODS) assert.equal(held(e, g), held(first, g) + sum(came, g) - sum(out, g), `seed ${s}: ${g}`);
        for (const h of Object.values(e.world.holders)) for (const [q, n] of Object.entries(h.quantities)) assert.ok(Number.isInteger(n) && (n >= 0 || q === 'temperature'), `${h.id} ${q} ${n}`);
        for (const h of Object.values(e.world.holders)) if (h.tags.includes('v.person')) assert.ok(h.quantities.vitality >= 25, `${h.id} ${h.quantities.vitality}`); }
});

test('one jump is the same month as many small steps with a save in the middle', () => {
    const {cfg, e: a} = start(53), one = run(a, 9); let e = a;
    for (let at = 411, n = 0; at < 9 * DAY; at += 411) { e = advanceEngineWorld(e, at).engine; if (++n === 7) e = restoreEngineWorld(JSON.parse(JSON.stringify(serializeEngineWorld(e))), cfg); }
    assert.deepEqual(run(e, 9).world, one.world);
});

test('everything told is finished, and no telling is used up more than twice in a month', () => {
    for (const s of [40, 44, 45, 50, 53, 55, 58]) { const {e, rows} = month(s), text = chronicle(e, 0, Infinity, {most: 40}).map(r => r.text);
        for (const t of [...text, ...rows.map(r => r.say ?? '')]) assert.doesNotMatch(t, /undefined|null|NaN|\[object|—| -- |  /, `seed ${s}: ${t}`);
        for (const t of text) assert.doesNotMatch(t, /[{}@]/, `seed ${s}: ${t}`);
        const said = {}; for (const r of rows) if (r.k === 'land' && r.deed) said[r.say] = (said[r.say] ?? 0) + 1; assert.ok(Object.values(said).every(n => n <= 2), `seed ${s}`); }
});

test('weather gets into real stores, and the rule about magic stops somebody who could have dried them', () => {
    const {e} = start(14, {only: null}), wet = run(e, 2), damp = w => Math.max(...Object.values(w.world.holders).filter(h => h.tags.includes('v.house')).map(h => h.quantities.humidity ?? 0)); assert.ok(damp(e) < 20 && damp(wet) >= 30, `${damp(e)} to ${damp(wet)}`);
    const seen = month(14, 12, {only: null}).rows, held_ = month(12, 12, {only: null}).rows;
    assert.ok(seen.some(r => r.way === 'craft' && r.k === 'done' && r.use === 'larder'), 'nothing forbids it there'); assert.ok(held_.some(r => r.k === 'land' && /draw the damp out/.test(r.say)) && !held_.some(r => r.way === 'craft' && r.k === 'done'), 'and here somebody has to be by');
});

test('the Village has its own weather, keeps its own ways, and an older save without a land is untouched', () => {
    const make = land => { const own = [createPeoplePack({land: landPort()}), createLandPack()], s = createScene(); if (land) s.holders = [...s.holders, villageLand(5)]; return createEngineWorld({ownPacks: own, packs: own.map(p => p.id), drawRoot: 5, ...s}); };
    const on = run(make(true), 28), told = on.world.holders['v.annals'].state[P].list.filter(r => r.k === 'land'); assert.ok(told.length, 'the race, the field or the roofs'); assert.ok(told.every(r => r.deed), 'no custom is put on the Village');
    assert.ok(landDue(on.world) > on.world.clock);
    const own = [createPeoplePack()], plain = createEngineWorld({ownPacks: own, packs: own.map(p => p.id), drawRoot: 5, ...createScene()}); assert.deepEqual(run(make(false), 10).world.holders, run(plain, 10).world.holders);
});

test('in every place the custom stands in the way of the shortage, and is kept, got round, broken, hidden behind and judged', () => {
    const done = {keep: 0, bend: 0, brk: 0, take: 0, hide: 0, judge: 0};
    for (const s of [60, 61, 62, 63, 64, 66, 305]) {
        const {rows, e, p} = month(s), c = e.world.holders['v.land'].state[P].c, acts = rows.filter(r => CUSTOM_WAYS[r.way] && r.k !== 'plan' && r.say), n = {};
        for (const r of acts) { const k = r.way === 'want' ? r.k === 'fail' && r.o.how === 'keep' ? 'hide' : r.o.how : r.way; n[k] = (n[k] ?? 0) + 1; if (k in done) done[k]++; }
        assert.ok(SHORTS[p.land.short] && acts.length >= 6, `seed ${s}: ${acts.length} acts`); assert.ok((n.bend ?? 0) + (n.brk ?? 0) + (n.take ?? 0) >= 2 && n.judge, `seed ${s}: ${JSON.stringify(n)}`);
        for (const r of acts) assert.doesNotMatch(r.say, /\[|\]/); assert.ok(Object.keys(c.gift).length);
        for (const j of acts.filter(r => r.way === 'judge')) assert.ok(rows.some(r => r.deed === j.o.id && r.say && r.at <= j.at), `seed ${s}: judged for something that was told first`);
    }
    for (const [k, n] of Object.entries(done)) assert.ok(n >= 2, k);
});

test('nobody finds ewes that were not told as lost, or asks for a loft they hold, and days are told in order', () => {
    for (const s of [53, 63, 66, 67, 303, 304, 306]) {
        const {rows, e} = month(s), told = k => rows.filter(r => r.k === 'land' && r.deed?.split('.')[2] === k && r.say).map(r => r.at);
        for (const r of rows.filter(r => r.way === 'seek' && r.k === 'done' && r.say)) { const lost = told('strayed').filter(at => at < r.at).at(-1); assert.ok(lost, `seed ${s}`); assert.ok(!rows.some(x => x.way === 'seek' && x.k === 'done' && x !== r && x.at > lost && x.at < r.at), `seed ${s}: found twice`); }
        for (const r of rows.filter(r => r.way === 'shiftloft' && r.k === 'done')) assert.ok(r.say, `seed ${s}: the loft changed hands and nobody was told`);
        const days = chronicle(e, 0, Infinity, {most: 14}).map(r => r.from); assert.deepEqual(days, [...days].sort((a, b) => a - b));
    }
});

test('hunger goes by the custom: no everyday borrowing or stealing of food, thefts are settled in the manner of the place, and nobody gives away their own supper', () => {
    const seen = {eat: 0, found: 0, charge: 0, unproved: 0};
    for (const s of [60, 64, 65, 66, 301, 303, 304, 305, 306]) {
        const {rows, e, p} = month(s), c = e.world.holders['v.land'].state[P].c;
        assert.ok(!rows.some(r => r.k !== 'sat' && USUAL.has(r.way) || r.k === 'missing' || r.k !== 'sat' && r.way === 'hire' && r.o?.g !== 'coin'), `seed ${s}: the usual way of it`);
        const acts = rows.filter(r => HUNGER_WAYS[r.way] && r.k !== 'plan'); for (const r of acts) if (r.way in seen) seen[r.way]++;
        for (const r of acts.filter(r => r.way === 'charge')) assert.ok(rows.some(t => t.way === 'eat' && t.o.how === 'take' && t.deed === r.o.id && t.say && t.at < r.at), `seed ${s}: settled before it happened`);
        for (const g of c.gone ?? []) if (c.id === 'third' && !g.seen && g.state === 2) { seen.unproved++; assert.ok(!(c.out[p.data.people[g.by].house] > g.at && g.sus === g.by && rows.some(r => r.way === 'charge' && r.o.id === g.id && r.k === 'done')), 'no witness, no charge'); }
        // Somebody who has just given food away does not go to bed hungry that night or the next.
        for (const r of acts.filter(r => r.way === 'offer' && r.k === 'done' && r.say)) assert.ok(!rows.some(h => h.k === 'hungry' && h.by === r.by && h.at > r.at && h.at < r.at + 2 * DAY), `seed ${s}: ${r.by} gave away supper`);
    }
    assert.ok(seen.eat >= 12 && seen.found >= 3 && seen.charge >= 5 && seen.unproved >= 1, JSON.stringify(seen));
});
