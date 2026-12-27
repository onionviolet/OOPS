// Groups among the real people: what formed in eight places that start differently, what it came from, how long it lasted
// and why it stopped; that taking away the cause or the person takes away the group; and what all of it costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {createPeoplePack} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';
import {createPlace, packsFor} from '../src/living_village/places.js';
import {createGroupsPack, withGroupRecord} from '../src/living_village/groups.js';
import {withGroups} from '../src/living_village/groups_people.js';
import {chronicle, overheard} from '../src/living_village/groups_say.js';

const DAY = 1440, P = 'v.people', G = 'v.groups', GOODS = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'], OLD = 'an old boundary stone';
const config = (groups = createGroupsPack()) => { const people = withGroups(createPeoplePack()); return {ownPacks: [people, groups], packs: [people.id, groups.id]}; };
const found = (scene, drawRoot, groups) => createEngineWorld({...config(groups), drawRoot, ...withGroupRecord(scene)}), village = (change, root, groups) => found(createScene(change), root, groups);
const run = (e, days) => { const r = advanceEngineWorld(e, Math.round(days * DAY)); assert.equal(r.pending, false); return r.engine; };
const told = e => e.world.holders['v.groups.told'].state[G].list, S = e => e.world.holders['v.groups'].state[G], save = e => JSON.stringify(serializeEngineWorld(e));
const held = (hs, g) => hs.reduce((n, h) => n + (h.quantities?.[`stock:${g}`] ?? 0), 0), sum = (side, g) => Object.values(side).reduce((n, row) => n + (row[g] ?? 0), 0);
const NONE = {bread: 0, flour: 0, grain: 0, coin: 0, stool: 0, wood: 0}, heard = (h, g, n, ps) => ps.map(p => [p, h, g, n, 'harl', 'harl']);
const HUNGRY = {field: {ripe: 0, poor: 5}, houses: {pennicks: {goods: NONE, missed: 3}, wend: {goods: NONE, missed: 3}, dunstan: {goods: NONE}, harl: {goods: {bread: 3, coin: 20}}, hesk: {goods: {...NONE, bread: 24}}},
    word: heard('hesk', 'bread', 24, ['gray', 'wend']), ties: [['hesk', 'gray', -8, 0, OLD], ['hesk', 'wend', -8, 0, OLD], ['hesk', 'red', -8, 0, OLD], ['gray', 'hesk', -4, 1, OLD], ['wend', 'hesk', -4, 1, OLD]]};
const FULL_SHELF = {field: {poor: 30}, houses: {hesk: {goods: {grain: 160, bread: 9, flour: 60}}}, word: [...heard('hesk', 'grain', 160, ['dunstan', 'gray', 'wend']), ...heard('hesk', 'bread', 9, ['dunstan', 'gray', 'wend'])]};
const FED = {field: {ripe: 200, poor: 100}, houses: {dunstan: {goods: {bread: 20, flour: 200}}, pennicks: {goods: {bread: 20, flour: 220, grain: 200}}, hesk: {goods: {bread: 12, flour: 60, grain: 120}}, wend: {goods: {bread: 14, coin: 400}}, harl: {goods: {bread: 14, coin: 400}}}};
const STARTS = {
    'the cart held up nine days': [{cart: {hold: 9}}, 1], 'a poor harvest': [{field: {poor: 35}}, 4], 'the baker broke': [{houses: {dunstan: {goods: {coin: 0, flour: 0, bread: 2}}}}, 1], 'the wheel stopped': [{tools: {wheel: {sound: 18}}}, 2],
    'the watch hurt in a poor year': [{hurt: ['harl'], field: {poor: 45}}, 2], 'one full larder in a bad year': [FULL_SHELF, 4], 'nothing in the field, one shelf full': [HUNGRY, 4], 'another place altogether': [304, 304]};
const sceneOf = c => typeof c === 'number' ? createPlace(c).scene : createScene(c), runs = {};
const elsewhere = seed => { const place = createPlace(seed), g = createGroupsPack(), own = [...packsFor(place, {only: 'people'}).ownPacks.map(p => p.id === P ? withGroups(p) : p), g]; return createEngineWorld({ownPacks: own, packs: own.map(p => p.id), drawRoot: seed, ...withGroupRecord(place.scene)}); };
const after = name => runs[name] ??= run(typeof STARTS[name][0] === 'number' ? elsewhere(STARTS[name][0]) : village(...STARTS[name]), 27);

test('what formed, from what, for how long and why it ended', t => {
    const kinds = new Set(), ends = new Set(); let n = 0;
    for (const name of Object.keys(STARTS)) {
        const e = after(name), L = told(e); if (!L.some(r => r.k === 'named')) t.diagnostic(`${name.padEnd(37)} | nothing formed`);
        for (const b of L.filter(r => r.k === 'named')) {
            const mine = L.filter(r => r.g === b.g), end = mine.find(r => r.k === 'end') ?? L.find(r => r.k === 'merged' && r.o === b.g), last = end?.last?.why ?? end?.why?.why?.con?.[0] ?? end?.why?.k ?? (end ? 'joined another' : null), became = mine.filter(r => r.k === 'custom').map(r => r.c);
            n++; kinds.add(b.kd); if (end) ends.add(`${b.kd} ${last}`);
            t.diagnostic(`${name.padEnd(37)} | ${b.kd.padEnd(7)} | ${b.name.words.padEnd(20)} | from ${b.rows.map(r => r.k ?? r.sign?.k).join(', ')} | ${b.ps.length} at first | day ${Math.floor(b.at / DAY) + 1} to ${end ? Math.floor(end.at / DAY) + 1 : 'now'} | ${became.join(', ') || 'stayed what it was'} | ${last ?? 'still going'}`);
            assert.ok(b.rows.length && b.ps.length >= 2 && Object.values(b.whys).every(w => w), `${b.name.words} came from nothing`);
        }
        for (const g of S(e).list) { assert.ok(Object.keys(g.stakes).length >= 2, `${g.name.words} goes on with nobody in it`); for (const [p, s] of Object.entries(g.stakes)) assert.ok(s.v > 0 && s.cold < 2 && s.miss < 4, `${p} has no reason to be in ${g.name.words}`); }
        const {in: came, out: went} = e.world.holders['v.books'].state[P], start = sceneOf(STARTS[name][0]).holders; for (const g of GOODS) assert.equal(held(Object.values(e.world.holders), g), held(start, g) + sum(came, g) - sum(went, g), `${name}: ${g}`);
        for (const p of chronicle(e)) { assert.ok(p.text.length > 60 && !/undefined|null|NaN|\[object|—/.test(p.text), p.text); assert.deepEqual(Object.keys(p).slice(0, 5), ['from', 'to', 'who', 'events', 'text']); if (name.startsWith('another')) assert.doesNotMatch(p.text, /the well|mill wheel|Rats/, p.text); }
        for (const pl of Object.keys(S(e).places)) for (const r of overheard(e, pl, {since: 40 * DAY})) assert.doesNotMatch(r.text, /undefined|null|NaN/, r.text);
    }
    assert.ok(n >= 8, `${n} groups`); assert.ok(kinds.size >= 5, [...kinds].join()); assert.ok(ends.size >= 3, [...ends].join());
});

test('a quiet, fed village for 120 days: nobody takes, nobody charges, nobody is leaned on', t => {
    const e = run(village(FED, 7), 120), L = told(e); t.diagnostic(L.filter(r => ['named', 'end'].includes(r.k)).map(r => `${r.k} ${r.name.words} (${r.kd}) day ${Math.floor(r.at / DAY) + 1}`).join('; ') || 'nothing formed');
    assert.equal(L.some(r => r.k === 'named' && ['take', 'claim', 'watch'].includes(r.kd) || ['took', 'paid', 'unpaid'].includes(r.k) || r.k === 'custom' && ['take', 'levy', 'lean', 'dun'].includes(r.c)), false);
});

test('take away the shortage or the person everybody goes to, and it does not start', t => {
    const FOOD = ['pot', 'tab', 'turns', 'oven'], name = Object.keys(STARTS).filter(n => !n.startsWith('another')).map(n => [n, told(after(n)).find(r => r.k === 'named' && FOOD.includes(r.kd))]).filter(r => r[1]).sort((a, b) => a[1].at - b[1].at)[0][0];
    const [change, root] = STARTS[name], b = told(after(name)).find(r => r.k === 'named' && FOOD.includes(r.kd)), day = Math.ceil(b.at / DAY) + 1, same = e => told(e).find(r => r.k === 'named' && FOOD.includes(r.kd));
    assert.equal(same(run(village({...FED, ties: change.ties}, root), day)), undefined, 'with full larders there is no need of one');
    const hub = Object.entries(b.rows.flatMap(r => r.ps).reduce((o, p) => (o[p] = (o[p] ?? 0) + 1, o), {})).sort((a, b) => b[1] - a[1])[0][0], rest = ['dunstan', 'red', 'gray', 'hesk', 'wend', 'harl'].filter(p => p !== hub);
    const cold = same(run(village({...change, ties: [...(change.ties ?? []), ...rest.flatMap(p => [[p, hub, -9, 0, OLD], [hub, p, -9, 0, OLD]])]}, root), day)); t.diagnostic(`${b.name.words} (${name}) needs ${hub}: without that, ${cold ? cold.name.words : 'nothing'}`); assert.ok(!cold || !cold.ps.includes(hub));
});

test('one jump of 28 days is 28 days of one through a save every night, and minutes round a meeting; groups cost under a tenth of a second', t => {
    const [change, root] = STARTS['nothing in the field, one shelf full'], copy = v => { if (v === null || typeof v !== 'object') return v; const o = Array.isArray(v) ? v.slice() : {...v}; for (const k in o) if (o[k] !== null && typeof o[k] === 'object') o[k] = copy(o[k]); return o; };
    // The law, the reactors and the engine's two copies of what they return, as a share of the Village: a busy machine slows both alike.
    let ms = 0; const g = createGroupsPack(), time = f => (...a) => { const at = performance.now(), r = f(...a); if (r.length) { copy(r); copy(r); } ms += performance.now() - at; return r; };
    for (const l of g.laws) { l.decide = time(l.decide); l.horizon = time(l.horizon); } for (const r of g.reactors) r.react = time(r.react);
    const first = village(change, root, g), at = performance.now(), e28 = run(first, 28), share = ms / (performance.now() - at), jump = save(e28); t.diagnostic(`${ms.toFixed(0)} ms here, ${(100 * share).toFixed(1)}% of the whole Village: ${(1500 * share).toFixed(0)} ms when it takes its second and a half`); assert.ok(share * 1500 < 100, `${share}`);
    let e = village(change, root); for (let d = 1; d <= 28; d++) e = restoreEngineWorld(JSON.parse(save(run(e, d))), config()); assert.equal(save(e), jump);
    let m = run(village(change, root), 7 + 1060 / DAY); const far = save(run(m, 7 + 1250 / DAY)); for (let t = 1061; t <= 1250; t++) m = run(m, 7 + t / DAY); assert.equal(save(m), far);
});

test('what a group handed round is not found missing in the morning, and what it taught is known', () => {
    let taught = 0; for (const n of Object.keys(STARTS)) { const e = after(n), moved = told(e).filter(r => ['shared', 'supper', 'paid', 'page', 'baked'].includes(r.k)), blamed = e.world.holders['v.annals'].state[P].list.filter(r => r.k === 'missing' && r.g === 'bread' && moved.some(m => r.at - m.at > 0 && r.at - m.at < DAY && [...(m.puts ?? []).map(p => p[0]), ...(m.out ?? []).map(p => p[0]), ...(m.ps ?? [])].includes(r.by)));
        assert.deepEqual(blamed, [], n); for (const r of told(e).filter(r => r.k === 'taught')) { taught++; assert.ok(e.world.holders[`h.${e.world.holders[r.to].state[P].h}`].state[P].works.some(w => w.id === r.work)); } }
});
