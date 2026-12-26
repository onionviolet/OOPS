// A short seeded search through the real pot code. The full one, with the reading bot, is a script.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld} from '../src/world_substrate.js';
import {createMatterPack, ground, lot} from '../src/living_village/matter.js';
import {address, drawU32} from '../src/gen_kit.js';
import {BREW_RESIDUES, brewRecord, createBrewPack, finish, herbLot, start, step} from '../src/living_village/brews.js';
import {herbTable, SPECIES} from '../src/living_village/brews_herbs.js';

const rules = composeSubstrate({packs: [createMatterPack({residues: BREW_RESIDUES}), createBrewPack()]});
const HERBS = Object.keys(SPECIES);
function world(seed, herbs = HERBS) {
    const w = createWorld(rules, {clock: 1440, holders: [ground('k', {temperature: 18}), brewRecord(seed, 'k'), lot('pot', 'clay', {bulk: 5}, 'k', {holds: 20}),
        lot('barrel', 'clay', {bulk: 5, water: 20}, 'k', {holds: 300}), lot('wood', 'wood', {wood: 10}, 'k'), ...herbs.map(h => herbLot(h, h, 10, 'k'))]});
    return advanceWorld(rules, w, w.clock + 1).world;
}
function run(base, c) {
    let w = start(rules, base, {pot: 'pot'}).world;
    const S = a => { const r = step(rules, w, 'pot', a, {advance: advanceWorld}); assert.ok(r.ok, r.notes.join()); w = r.world; };
    S({do: 'pour', from: 'barrel', n: 10});
    S({do: 'add', from: c.herb, n: c.n, chop: true});
    S({do: 'heat', fire: c.fire, fuel: 'wood'});
    S({do: 'wait', minutes: c.minutes});
    S({do: 'strain'});
    return finish(rules, w, 'pot', {bottle: 'b'}).world.holders.b.state['v.brews'].holds;
}

test('a short seeded search: different useful brews, and no one herb does everything', () => {
    const base = world(23), seen = new Set(), winners = {};
    for (let i = 0; i < 48; i++) {
        const r = (n, what) => drawU32(23, address('short', i, what)) % n;
        const c = {herb: HERBS[r(HERBS.length, 'h')], n: [5, 8][r(2, 'n')], fire: ['warm', 'simmer', 'boil'][r(3, 'f')], minutes: [20, 40][r(2, 't')]};
        for (const [effect, points] of Object.entries(run(base, c))) if (points >= 700) { seen.add(`${c.herb}:${effect}`); (winners[c.herb] ??= new Set()).add(effect); }
    }
    assert.ok(seen.size >= 8, `${seen.size}`);
    assert.ok(Object.values(winners).every(s => s.size <= 2));
});

test('three worlds, the same way of brewing, a different herb keeps grain best', () => {
    const winners = [1, 4, 5].map(seed => {
        const keepers = HERBS.filter(h => herbTable(seed)[h].gives.some(g => g.effect === 'keep')), base = world(seed, keepers);
        return keepers.map(h => [h, run(base, {herb: h, n: 6, fire: 'simmer', minutes: 60}).keep ?? 0]).sort((a, b) => b[1] - a[1])[0][0];
    });
    assert.equal(new Set(winners).size, 3, winners.join());
});
