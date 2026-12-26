// Twelve villages that start differently, and how trouble ended in each. No one way may settle over half of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, createEngineWorld} from '../src/engine_world.js';
import {createPeoplePack} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';

const pack = createPeoplePack(), OLD = 'an old boundary stone';
const village = change => createEngineWorld({ownPacks: [pack], packs: [pack.id], drawRoot: 7, ...createScene(change)});
const run = (e, days) => advanceEngineWorld(e, days * 1440).engine;
const log = e => e.world.holders['v.annals'].state['v.people'].list;
const known = (house, good, n, ps) => ps.map(p => [p, house, good, n, 'harl', 'harl']);
const CASES = {
    'an ordinary month': {}, 'a poor harvest': {field: {poor: 35}}, 'the cart held up nine days': {cart: {hold: 9}},
    'the baker broke': {houses: {dunstan: {goods: {coin: 0, flour: 0, bread: 2}}}}, 'the wheel stopped': {tools: {wheel: {sound: 18}}},
    'the watch hurt in a poor year': {hurt: ['harl'], field: {poor: 45}}, 'the craftsman broke': {houses: {wend: {goods: {coin: 8, stool: 0, wood: 0}}}},
    'an old feud gone deep': {ties: [['red', 'dunstan', -8, 0, OLD], ['dunstan', 'red', -8, 0, OLD], ['harl', 'dunstan', -5, 1, OLD], ['wend', 'dunstan', -5, 1, OLD]]},
    'a full barn, and Gray has seen it': {field: {poor: 40}, houses: {player: {goods: {grain: 300, bread: 12}}}, word: [['gray', 'player', 'grain', 300], ['gray', 'player', 'bread', 12]]},
    'promises broken last month': {promises: [['wend', 'hesk', 'bread', 3, -5, 1], ['harl', 'red', 'bread', 3, -5, 1], ['wend', 'gray', 'bread', 2, -4, 1]], houses: {wend: {goods: {coin: 20, stool: 0}}, harl: {goods: {coin: 20}}}},
    'nobody can pay the watch': {houses: {harl: {goods: {coin: 5}}, dunstan: {goods: {coin: 40}}, pennicks: {goods: {coin: 20}}, wend: {goods: {coin: 30}}}},
    'one full larder in a bad year': {field: {poor: 30}, houses: {hesk: {goods: {grain: 160, bread: 9, flour: 60}}}, word: [...known('hesk', 'grain', 160, ['dunstan', 'gray', 'wend']), ...known('hesk', 'bread', 9, ['dunstan', 'gray', 'wend'])]},
};
test('twelve starting circumstances: trouble does not always end the same way', t => {
    const all = {}; let n = 0;
    for (const [name, change] of Object.entries(CASES)) {
        const e = run(village(change), 28), row = {};
        for (const r of log(e)) {
            const how = r.k === 'done' && r.relief ? r.way === 'buy' && r.o.h !== 'dunstan' ? 'buy elsewhere' : r.swap ? 'swap grain for bread' : r.way : r.k === 'done' && r.way === 'give' ? 'be given' : r.k === 'plan' && r.way === 'ration' ? 'ration' : null;
            if (how) { row[how] = (row[how] ?? 0) + 1; all[how] = (all[how] ?? 0) + 1; n++; }
        }
        const turned = log(e).filter(r => r.k === 'drop' || r.k === 'refuse').length, hungry = log(e).filter(r => r.k === 'hungry').length;
        t.diagnostic(`${name.padEnd(36)} ${Object.entries(row).map(([k, v]) => `${k} ${v}`).join(', ') || 'nobody was short'} | changed or refused ${turned}, nights without supper ${hungry}`);
    }
    const rows = Object.entries(all).sort((a, b) => b[1] - a[1]);
    t.diagnostic(`all: ${rows.map(([k, v]) => `${k} ${v} (${Math.round(100 * v / n)}%)`).join(', ')}`);
    assert.ok(rows.length >= 7, 'at least seven different ways'); assert.ok(rows[0][1] * 2 <= n, `${rows[0][0]} settles over half`);
});
