// The substrate keeps lookups while it works and copies worlds by hand. These
// hold what that must not change: inputs, the order of decisions, who is where,
// values held twice, and a loose ceiling on cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceWorld, applyWorldOps, composeSubstrate, createWorld} from '../src/world_substrate.js';

const seen = [];
const pack = {
    id: 't.speed',
    quantities: [{id: 'gas', unit: 'g', max: 1000}],
    reads: ['gas'], writes: ['gas'],
    laws: [
        // Sorted before the law that feeds it, so only the look ahead can see it has work.
        {id: 'vent', appliesTo: h => h.kind === 'place',
            decide: (view, id) => view.has(id, 'gas') && view.amount(id, 'gas') >= 10 ? [{op: 'add', holder: id, quantity: 'gas', amount: -10}] : []},
        {id: 'feed', appliesTo: h => h.kind === 'body',
            horizon: view => 100 - view.clock % 100,
            decide: (view, id) => view.clock % 100 ? [] : [{op: 'add', holder: view.holder(id).place, quantity: 'gas', amount: 25}]},
        {id: 'note', appliesTo: h => h.kind === 'body',
            decide: (view, id) => {
                seen.push([view.clock, view.placeOf(id), view.present(view.placeOf(id))]);
                view.present(view.placeOf(id)).push('junk');
                return [];
            }},
        {id: 'alias', appliesTo: h => h.kind === 'thing',
            horizon: view => 50 - view.clock % 50,
            decide: (view, id) => {
                if (view.clock % 50) return [];
                const s = view.state(id);
                if (!s) { const row = {n: 0}; return [{op: 'state', holder: id, value: {a: row, b: row}}]; }
                s.a.n++;
                return [{op: 'state', holder: id, value: s}];
            }},
    ],
};
const rules = composeSubstrate({packs: [pack]});
const start = () => createWorld(rules, {holders: [{id: 'a', kind: 'place', quantities: {gas: 0}}, {id: 'b', kind: 'place', quantities: {gas: 0}},
    {id: 'm', kind: 'body', place: 'a'}, {id: 'box', kind: 'thing', place: 'a'}]});

test('a decision made ready by a later one acts at the next minute, in one jump as in steps', () => {
    const w = start(), before = JSON.stringify(w);
    const jump = advanceWorld(rules, w, 430).world;
    let steps = w;
    while (steps.clock < 430) steps = advanceWorld(rules, steps, steps.clock + 1).world;
    assert.equal(JSON.stringify(jump), JSON.stringify(steps));
    assert.equal(jump.holders.a.quantities.gas, 0);
    assert.equal(jump.holders.a.ledger.gas['t.speed:vent:a'], -100);
    assert.equal(JSON.stringify(w), before, 'the input world is left alone');
});

test('a value held twice in a state stays held twice from one call to the next', () => {
    let w = advanceWorld(rules, start(), 50).world;
    w = advanceWorld(rules, w, 100).world;
    w = advanceWorld(rules, w, 150).world;
    const s = w.holders.box.state['t.speed'];
    assert.deepEqual([s.a.n, s.b.n], [2, 2]);
    assert.equal(s.a, s.b);
});

test('presence follows a move, and a returned world is the caller’s to change', () => {
    let w = advanceWorld(rules, start(), 5).world;
    w = applyWorldOps(rules, w, [{op: 'move', holder: 'm', to: 'b'}], 'test');
    w.holders.box.place = 'b'; // by hand, between calls
    seen.length = 0;
    advanceWorld(rules, w, 6);
    assert.deepEqual(seen.at(-1), [6, 'b', ['box', 'm']]);
});

test('a minute in a world of 150 resting things stays cheap', () => {
    const idle = composeSubstrate({packs: [{id: 't.rest', quantities: pack.quantities, reads: ['gas'],
        laws: [{id: 'rest', appliesTo: h => h.kind === 'place', decide: (view, id) => (view.present(id), [])}]}]});
    let w = createWorld(idle, {holders: [{id: 'a', kind: 'place'}, ...Array.from({length: 150}, (_, i) =>
        ({id: `t${i}`, kind: 'thing', place: 'a', quantities: {gas: 1}, properties: {}}))]});
    let best = Infinity;
    for (let i = 0; i < 40; i++) {
        const t = performance.now();
        w = advanceWorld(idle, w, w.clock + 1).world;
        best = Math.min(best, performance.now() - t);
    }
    assert.ok(best < 5, `${best.toFixed(2)} ms`); // about 0.3 ms on a quiet machine
});
