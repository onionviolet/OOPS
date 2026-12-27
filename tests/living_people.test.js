// The Village as a place that keeps its books and its clock: goods conserve, nobody starves in an
// ordinary season, nothing piles up for ever, and one long jump is the same world as many short steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {advanceEngineWorld, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {createPeoplePack} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';

const DAY = 1440, P = 'v.people', GOODS = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'];
const config = () => { const pack = createPeoplePack(); return {ownPacks: [pack], packs: [pack.id]}; };
const village = (change = {}, drawRoot = 7) => createEngineWorld({...config(), drawRoot, ...createScene(change)});
const run = (e, to) => { const r = advanceEngineWorld(e, to); assert.equal(r.pending, false); return r.engine; };
const held = (e, g) => Object.values(e.world.holders).reduce((n, h) => n + (h.quantities[`stock:${g}`] ?? 0), 0);
const books = e => e.world.holders['v.books'].state[P];
const total = (side, g) => Object.values(side).reduce((n, row) => n + (row[g] ?? 0), 0);
const save = e => JSON.stringify(serializeEngineWorld(e));

test('sixty days beside a full barn: the books hold, nobody starves, nothing piles up, and nobody comes for a barn they never saw', () => {
    const barn = {bread: 200, flour: 900, grain: 5000}, mine = g => barn[g] ?? 0;
    for (const root of [7, 2]) {
        let e = village({houses: {player: {goods: barn}}}, root); const start = Object.fromEntries(GOODS.map(g => [g, held(e, g)])), peak = {};
        for (let d = 1; d <= 60; d++) {
            e = run(e, d * DAY);
            for (const g of GOODS) {
                const {in: came, out: went} = books(e);
                assert.equal(held(e, g), start[g] + total(came, g) - total(went, g), `root ${root} day ${d}: ${g}`);
                if (!e.world.holders['h.cart'].quantities['stock:coin']) peak[g] = Math.max(peak[g] ?? 0, held(e, g) - mine(g));
            }
            for (const p of ['dunstan', 'red', 'gray', 'hesk', 'wend', 'harl']) assert.ok(e.world.holders[p].quantities.vitality >= 60, `root ${root} day ${d}: ${p} is starving`);
        }
        for (const g in barn) assert.equal(e.world.holders['h.player'].quantities[`stock:${g}`], barn[g]);
        assert.ok(!Object.values(e.world.holders).some(h => h.id !== 'player' && Object.keys(h.state[P]?.b ?? {}).some(k => k.startsWith('player:'))) && !e.world.holders['v.annals'].state[P].list.some(r => r.o?.h === 'player'), 'nobody has heard of it');
        const {in: came, out: went} = books(e);
        assert.deepEqual(Object.keys(came).filter(k => came[k].grain || came[k].coin).sort(), ['from Town', 'grown'], 'grain grows, coin comes from Town, and there is no other door');
        assert.ok(went.eaten.bread > 200, 'people eat');
        assert.ok(peak.coin < 2600 && peak.bread < 70 && peak.flour < 400 && peak.grain < 700, `root ${root} piles up: ${JSON.stringify(peak)}`);
    }
});

test('the engine ledger agrees with the books: no pack law made or lost goods anywhere else', () => {
    const e = run(village(), 20 * DAY), {in: came, out: went} = books(e);
    for (const g of ['bread', 'coin']) {
        const moved = Object.values(e.world.holders).reduce((n, h) => n + Object.values(h.ledger[`stock:${g}`] ?? {}).reduce((a, b) => a + b, 0), 0);
        assert.equal(moved, total(came, g) - total(went, g), g);
        for (const h of Object.values(e.world.holders)) assert.ok(!(h.ledger[`stock:${g}`]?.bound), `${h.id} was clamped`);
    }
});

test('one jump of 28 days is 28 days of one, with a save and a restore on the way, byte for byte', () => {
    const jump = save(run(village(), 28 * DAY));
    let daily = village();
    for (let d = 1; d <= 28; d++) {
        daily = run(daily, d * DAY);
        if (d === 13) daily = restoreEngineWorld(JSON.parse(save(daily)), config());
    }
    assert.equal(save(daily), jump);
});

test('minute by minute is the same world, sampled over busy hours', () => {
    let e = run(village(), 6 * DAY + 600);
    const far = save(run(e, 6 * DAY + 1300));
    for (let t = 6 * DAY + 601; t <= 6 * DAY + 1300; t++) e = run(e, t);
    assert.equal(save(e), far);
});

test('28 days settle quickly', t => {
    run(village({}, 3), 10 * DAY);
    const best = Math.min(...[1, 2, 3].map(root => { const e = village({}, root), at = performance.now(); run(e, 28 * DAY); return performance.now() - at; }));
    t.diagnostic(`28 days: ${Math.round(best)} ms`);
    assert.ok(best < 4500, `28 days took ${Math.round(best)} ms`);      // the target is 1500 on a quiet machine; this only catches a blow-up
});

test('a save carries its own numbers: prices, pay and appetites come from it, and strangers in it are left alone', () => {
    const raw = JSON.parse(save(run(village(), 3 * DAY)));
    raw.world.holders['h.dunstan'].state[P].sells.bread = 51;
    raw.world.holders['h.dunstan'].state['v.other'] = {kept: true};
    const e = run(restoreEngineWorld(raw, config()), 4 * DAY);
    assert.equal(e.world.holders['h.dunstan'].state['v.other'].kept, true);
    assert.ok(Object.values(e.world.holders).some(h => h.state[P]?.b?.['dunstan:bread']?.c === 51), 'somebody has seen the saved price');
});

test('the laws name nobody, and use no arithmetic that differs between browsers', () => {
    const dir = new URL('../src/living_village/', import.meta.url);
    for (const f of ['people.js', 'plans.js', 'word.js', 'scene.js']) {
        const text = readFileSync(new URL(f, dir), 'utf8');
        assert.doesNotMatch(text, /Math\.(exp|log|pow|sin|cos|random)|Date\.now|—/, f);
        if (f !== 'scene.js') assert.doesNotMatch(text, /Dunstan|Pennick|\bRed\b|\bGray\b|Hesk|Wend|Harl|Corrie/, `${f} names someone`);
    }
    assert.ok(readdirSync(dir).includes('people.js'));
});
