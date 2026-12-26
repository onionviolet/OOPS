// A seeded search through the real pot code: many ways of brewing, counted by what comes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld} from '../src/world_substrate.js';
import {createMatterPack, ground, lot} from '../src/living_village/matter.js';
import {address, drawU32} from '../src/gen_kit.js';
import {BREW_RESIDUES, brewRecord, createBrewPack, finish, herbLot, start, step} from '../src/living_village/brews.js';
import {herbTable, SPECIES} from '../src/living_village/brews_herbs.js';
import {total} from '../src/living_village/brews_core.js';

const rules = composeSubstrate({packs: [createMatterPack({residues: BREW_RESIDUES}), createBrewPack()]});
const HERBS = Object.keys(SPECIES);
// What a village wants from a bottle, in points in the whole bottle.
const PROBLEMS = {keepGrain: ['keep', 1000], mendWound: ['mend', 800], coolFever: ['cool', 800], warmChill: ['warm', 600], mendStool: ['bind', 700], greaseFence: ['oil', 600], hurrySeedling: ['quicken', 600], cleanWound: ['bite', 600]};

function world(seed) {
    const w = createWorld(rules, {clock: 1440, holders: [ground('k', {temperature: 18}), brewRecord(seed, 'k'), lot('pot', 'clay', {bulk: 5}, 'k', {holds: 20}),
        lot('barrel', 'clay', {bulk: 5, water: 40}, 'k', {holds: 300}), lot('cask', 'clay', {bulk: 5, oil: 40}, 'k', {holds: 100}),
        lot('wood', 'wood', {wood: 40}, 'k'), ...HERBS.map(h => herbLot(h, h, 20, 'k'))]});
    return advanceWorld(rules, w, w.clock + 1).world;
}
function recipeAt(seed, i) {
    const r = (n, what) => drawU32(seed, address('search', i, what)) % n;
    const herbs = [HERBS[r(HERBS.length, 'a')]], oil = r(4, 'oil') === 0;
    if (r(3, 'two') === 0) herbs.push(HERBS[r(HERBS.length, 'b')]);
    return {herbs, liquid: oil ? 'oil' : 'water', n: [3, 5, 8][r(3, 'n')], water: [8, 12][r(2, 'w')], chop: r(2, 'chop') === 1,
        fire: ['cold', 'warm', 'low', 'simmer', 'boil'][r(5, 'fire')], minutes: [20, 60, 150][r(3, 't')], stir: r(2, 'stir') === 1};
}
function run(base, c) {
    let w = start(rules, base, {pot: 'pot'}).world;
    const S = a => { const r = step(rules, w, 'pot', a, {advance: advanceWorld}); assert.ok(r.ok, r.notes.join()); w = r.world; };
    S({do: 'pour', from: c.liquid === 'oil' ? 'cask' : 'barrel', liquid: c.liquid, n: c.water});
    for (const h of c.herbs) S({do: 'add', from: h, n: c.n, chop: c.chop});
    if (c.fire !== 'cold') S({do: 'heat', fire: c.fire, fuel: 'wood'});
    for (let t = 0; t < c.minutes; t += c.stir ? 20 : c.minutes) { if (c.stir) S({do: 'stir'}); S({do: 'wait', minutes: c.stir ? Math.min(20, c.minutes - t) : c.minutes}); }
    S({do: 'strain'});
    const out = finish(rules, w, 'pot', {bottle: 'b'});
    return out.ok ? out.world.holders.b.state['v.brews'] : {holds: {}, char: 0};
}
const solved = label => Object.entries(PROBLEMS).filter(([, [e, need]]) => (label.holds[e] ?? 0) >= need &&
    !(e !== 'bite' && (label.holds.bite ?? 0) > (label.holds[e] ?? 0))).map(([name]) => name);
const signature = label => Object.entries(label.holds).map(([e, n]) => [e, Math.min(3, Math.floor(n / 500))]).filter(x => x[1]).sort().join(';') || 'nothing';

test('a seeded search finds many different useful brews and no one recipe that does it all', () => {
    const began = performance.now(), report = [];
    for (const seed of [11, 23, 47]) {
        const base = world(seed), tally = new Map(), best = {}, seen = new Set(), N = 350;
        let useful = 0, mostSolved = 0, sludge = 0, mostName = '';
        const cost = c => c.n * c.herbs.length + (c.fire === 'cold' ? 0 : Math.ceil(c.minutes / 20)) + (c.stir ? 1 : 0);
        for (let i = 0; i < N; i++) {
            const c = recipeAt(seed, i), label = run(base, c), sig = signature(label), wins = solved(label);
            seen.add(sig);
            if (sig === 'nothing') sludge++;
            if (wins.length) { useful++; tally.set(sig, (tally.get(sig) ?? 0) + 1); }
            if (wins.length > mostSolved) { mostSolved = wins.length; mostName = `${c.herbs.join('+')} ${c.liquid} ${c.fire} ${c.minutes}m x${c.n}`; }
            for (const p of wins) if (!best[p] || cost(c) < best[p].cost) best[p] = {cost: cost(c), herb: c.herbs.join('+'), fire: c.fire, liquid: c.liquid};
        }
        const winners = Object.values(best).map(b => b.herb), top = Math.max(0, ...[...new Set(winners)].map(h => winners.filter(x => x === h).length));
        report.push({seed, tried: N, distinct: seen.size, usefulRuns: useful, distinctUseful: tally.size, duplicateUseful: useful - tally.size,
            nothing: sludge, problemsSolved: Object.keys(best).length, mostProblemsByOneBrew: mostSolved, thatBrew: mostName, cheapestWinsByOneHerb: top,
            best: Object.fromEntries(Object.entries(best).map(([p, b]) => [p, `${b.herb}/${b.liquid}/${b.fire}/${b.cost}`]))});
    }
    const ms = performance.now() - began;
    console.log(JSON.stringify({ms: Math.round(ms), report}, null, 1));
    for (const r of report) {
        assert.ok(r.distinctUseful >= 15 && r.problemsSolved >= 6, JSON.stringify(r));
        assert.ok(r.mostProblemsByOneBrew <= 3 && r.cheapestWinsByOneHerb <= 3, JSON.stringify(r));
    }
    assert.ok(new Set(report.map(r => r.best.keepGrain)).size >= 2, 'the herb to reach for differs between worlds');
    assert.ok(ms < 60_000, `${ms}`);
});

test('three worlds, the same way of brewing, a different herb keeps grain best', () => {
    const way = h => ({herbs: [h], liquid: 'water', n: 6, water: 10, chop: true, fire: 'simmer', minutes: 60, stir: false});
    const winners = [1, 4, 5].map(seed => {
        const base = world(seed);
        const table = herbTable(seed);
        const rows = HERBS.filter(h => table[h].gives.some(g => g.effect === 'keep')).map(h => [h, run(base, way(h)).holds.keep ?? 0]).sort((a, b) => b[1] - a[1]);
        return rows[0][0];
    });
    console.log('winners', winners.join(', '));
    assert.equal(new Set(winners).size, 3, winners.join());
});
