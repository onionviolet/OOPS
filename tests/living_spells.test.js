import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeSubstrate, createWorld, advanceWorld, applyWorldOps, serializeWorld, restoreWorld} from '../src/world_substrate.js';
import {applyEffect} from '../src/world_effects.js';
import {createSkyPack, skyQuantities} from '../src/world_sky.js';
import {packDraw, drawsOf} from '../src/engine_records.js';
import {createMatterPack, ground, lot, weigh} from '../src/living_village/matter.js';
import {createSpells} from '../src/living_village/spells_book.js';
import {GAUGES, PARTS, compose, handledOp, say, signature} from '../src/living_village/spells.js';

const DAY = 1440, T0 = DAY * 3 + 1080, every = Object.keys(PARTS);
const kit = ({airAt = null, rainAt = () => false, ...opts} = {}) => {
    const S = createSpells(opts), rules = composeSubstrate({packs: [createSkyPack({rainAt}), createMatterPack({airAt}), S.pack], draw: packDraw(drawsOf('spells'))});
    const world = (...holders) => { let w = advanceWorld(rules, createWorld(rules, {clock: T0, holders: [{id: 'sky', kind: 'place', tags: ['sky'], quantities: skyQuantities(T0, {rainAt})}, ...holders]}), T0 + 1).world;
        for (const id of ['ann', 'ben']) if (w.holders[id]) w = S.begin(rules, w, id, {parts: every}).world; return w; };
    const wait = (w, m) => { const r = advanceWorld(rules, w, w.clock + m); assert.equal(r.pending, false); return r.world; };
    const cast = (w, steps, it, other, more = {}) => S.cast(rules, w, {by: 'ann', steps, it, other, ...more});
    return {S, rules, world, wait, cast};
};
const K = kit(), take = (what, from, x = {}) => ({do: 'take', what, from, ...x}), put = (into, x = {}) => ({do: 'put', into, ...x});
const until = (cue, then, feed = 20) => ({do: 'until', cue, feed, then}), when = (cue, then, x = {}) => ({do: 'when', cue, then, ...x});
const q = (w, id, n) => w.holders[id].quantities[n] ?? 0, person = (id, p = 'barn', v = 100) => lot(id, 'body', {bulk: 60, vitality: v}, p, {called: id});
const barn = () => [ground('barn'), person('ann'), person('ben'), lot('sack', 'grain', {grain: 20, humidity: 60}, 'barn', {called: 'sack'}), lot('bean', 'plant', {bulk: 6}, 'barn', {called: 'bean', spot: 'sill'}),
    lot('jar', 'clay', {bulk: 5}, 'barn', {holds: 20, called: 'jar', spot: 'shelf'}), lot('stove', 'stone', {bulk: 60, temperature: 200}, 'barn', {called: 'stove', spot: 'stove'}),
    lot('anvil', 'iron', {bulk: 60, temperature: 200}, 'barn', {called: 'anvil', spot: 'yard'}), lot('door', 'wood', {bulk: 40}, 'barn', {called: 'door', spot: 'door'})];
const ok = r => { assert.equal(r.ok, true, (r.why ?? []).join(' ')); return r; };
const bytes = w => JSON.stringify(serializeWorld(w));

test('one drying spell, a soaked sack and a living plant: the difference is matter’s, and a revised spell suits both', () => {
    const dry = [take('water', 'it'), put('here')]; let w = K.world(...barn());
    for (const id of ['sack', 'bean', 'sack']) w = ok(K.cast(w, dry, id)).world;
    w = K.wait(w, DAY);
    assert.ok(q(w, 'sack', 'humidity') < 15 && q(w, 'sack', 'condition') > 95 && q(w, 'sack', 'stock:grain') === 20);
    assert.ok(q(w, 'bean', 'vitality') < 96 && q(w, 'bean', 'humidity') < 15);
    const kind = [take('water', 'it', {stop: 'dry'}), put('other', {what: 'water', stop: 'moist'}), put('here')], r = ok(K.cast(w, kind, 'door', 'bean')); // a third thing nobody planned: a wet door
    assert.equal(r.ok, true);
    let v = K.world(...barn()); v = ok(K.cast(v, dry, 'bean')).world;
    for (let i = 0; i < 2; i++) v = ok(K.cast(v, kind, 'sack', 'bean')).world;
    v = K.wait(v, DAY);
    assert.ok(q(v, 'sack', 'humidity') <= 20 && q(v, 'bean', 'vitality') >= 98 && q(v, 'bean', 'humidity') > 40, JSON.stringify([v.holders.sack.quantities, v.holders.bean.quantities]));
});

test('nothing is made: every stuff balances to the unit, crumbs only lose, and goods never move', () => {
    const list = [[take('water', 'it'), put('other')], [take('heat', 'other'), put('it')], [take('heat', 'all'), put('it'), take('water', 'it', {much: 'half'}), put('all')], [take('water', 'here'), put('it'), put('me')],
        [take('wear', 'it'), put('other')], [take('growth', 'it'), put('other')], [take('water', 'it'), take('heat', 'other'), put('me')], [until('dawn', [take('heat', 'other'), put('it', {stop: 'warm', what: 'heat'}), put('other')])]];
    for (const steps of list) for (const [it, other] of [['sack', 'jar'], ['bean', 'stove'], ['jar', 'bean'], ['stove', 'sack']]) {
        const w = K.world(...barn()), r = ok(K.cast(w, steps, it, other)), sums = {};
        for (const b of r.books) sums[b.stuff] = (sums[b.stuff] ?? 0) + b.units;
        for (const s of Object.keys(sums)) assert.equal(sums[s] + (r.crumbs[s] ?? 0), 0, `${say(steps)} ${it} ${s}`);
        for (const n of Object.values(r.crumbs)) assert.ok(n > 0);
        for (const id of Object.keys(w.holders)) for (const g of ['grain', 'wood', 'bread', 'coin']) assert.equal(q(r.world, id, `stock:${g}`), q(w, id, `stock:${g}`));
    }
    // The amounts on the holders agree with the books: water in vessels, sacks and air, in hundredths of a unit.
    const w = K.world(...barn()), r = ok(K.cast(w, [take('water', 'it'), put('other')], 'sack', 'jar'));
    const wet = x => (q(x, 'sack', 'humidity') * weigh(x.holders.sack)) + q(x, 'jar', 'stock:water') * 100 + q(x, 'ann', 'film') * 10;
    assert.equal(wet(w), wet(r.world) + (r.crumbs.water ?? 0));
});

test('order and nesting change what happens', () => {
    const run = (steps, it = 'sack', other = 'jar', m = 300) => { const w = ok(K.cast(K.world(...barn()), steps, it, other)).world; return JSON.stringify([15, m].map(n => Object.values(K.wait(w, n).holders).map(h => h.quantities))); };
    const three = [take('water', 'it'), put('other', {stop: 'damp', what: 'water'}), put('here')], warm = [take('heat', 'other'), put('it', {stop: 'warm', what: 'heat'}), put('here')];
    assert.notEqual(run(three), run([three[0], three[2], three[1]]));
    assert.notEqual(run(warm, 'sack', 'stove', 5), run([warm[0], warm[2], warm[1]], 'sack', 'stove', 5));
    const pair = [take('water', 'it', {much: 'little'}), put('here')];
    assert.equal(new Set([run(pair), run([until({hours: 4}, pair)]), run([when({hours: 2}, pair)]), run([when({hours: 2}, [until({hours: 2}, pair)])])]).size, 4);
});

test('lasting spells: one jump, many steps and saves between give the same bytes', () => {
    let w = K.world(...barn(), lot('loaf', 'bread', {bread: 10}, 'barn', {called: 'loaf', spot: 'table'}));
    w = ok(K.cast(w, [until({of: 'it', is: 'dry'}, [take('water', 'it', {much: 'little'}), put('here')], 12)], 'sack')).world;
    w = ok(K.S.cast(K.rules, w, {by: 'ben', steps: [when({of: 'it', is: 'dry'}, [take('water', 'other'), put('it', {what: 'water', stop: 'moist'}), put('other')], {each: true, feed: 15})], it: 'bean', other: 'sack'})).world;
    w = ok(K.S.cast(K.rules, w, {by: 'ben', steps: [until({days: 3}, [{do: 'bar', what: 'rot', way: 'in', on: 'it'}])], it: 'loaf'})).world;
    w = ok(K.cast(w, [when('dawn', [take('heat', 'other'), put('it')], {each: true, feed: 12})], 'loaf', 'stove')).world;
    const end = w.clock + 10 * DAY, once = bytes(advanceWorld(K.rules, w, end).world);
    let odd = w, i = 0;
    while (odd.clock < end) { odd = K.wait(odd, Math.min(odd.clock < w.clock + 200 ? 1 : [59, 1, 240, 733, 17][i % 5], end - odd.clock)); if (i++ % 3 === 0) odd = restoreWorld(K.rules, JSON.parse(bytes(odd))); }
    assert.equal(bytes(odd), once);
    const later = JSON.parse(once); assert.ok(!Object.values(later.holders).some(h => h.state['v.spells']?.standing?.some(r => r.left < 0)));
});

test('a bar stops anybody and the weather, runs out, and can be picked apart by someone with breath to spare', () => {
    const F = kit({airAt: t => t % DAY > 1260 || t % DAY < 420 ? -8 : 8}), field = () => [ground('barn', {open_air: true}), person('ann'), person('ben'), lot('bean', 'plant', {bulk: 12}, 'barn', {called: 'bean'}), lot('sack', 'grain', {grain: 20, humidity: 60}, 'barn', {called: 'sack'})];
    const bar = [until('dawn', [{do: 'bar', what: 'heat', way: 'out', on: 'it'}])], bare = F.wait(F.world(...field()), 900), kept = F.wait(ok(F.cast(F.world(...field()), bar, 'bean')).world, 900);
    assert.ok(q(kept, 'bean', 'vitality') > q(bare, 'bean', 'vitality') + 4);
    let w = ok(K.cast(K.world(...barn()), [until('dawn', [{do: 'bar', what: 'water', way: 'out', on: 'it'}])], 'sack')).world;
    const thief = {by: 'ben', steps: [take('water', 'it'), put('here')], it: 'sack'}, stopped = ok(K.S.cast(K.rules, w, thief));
    assert.equal(stopped.did, false); assert.match(stopped.seen.join(' '), /Somebody has barred/);
    const undone = ok(K.S.cast(K.rules, stopped.world, {by: 'ben', steps: [{do: 'loosen', on: 'it'}], it: 'sack'}));
    assert.ok(undone.cost.breath > 1); assert.equal(ok(K.S.cast(K.rules, undone.world, thief)).did, true);
    assert.equal(K.wait(w, DAY).laws.length, 0);
});

test('a jar by the door keeps the sound nobody heard, and says who made it', () => {
    let w = ok(K.cast(K.world(...barn()), [until('dawn', [take('sound', 'it'), put('other')], 12)], 'door', 'jar')).world;
    assert.ok(applyEffect(K.rules, w, {verb: 'add', object: 'force', amount: 1, target: {shape: 'holder', id: 'door'}, by: 'x'}, 'x').world.laws.some(f => f.scope === 'door' && f.params.object === 'noise'));
    w = applyWorldOps(K.rules, K.wait(w, 200), [handledOp('barn', 'door', 'ben', 'opened', 'a creak')], 'ben');
    w = K.wait(w, DAY); assert.ok(!w.laws.some(f => f.params.object === 'noise'));
    const r = ok(K.cast(w, [take('sound', 'it'), put('me')], 'jar')); assert.match(r.seen.join(' '), /a creak, .*ben/);
    assert.equal(r.world.holders.jar.state['v.spells']?.sounds?.length ?? 0, 0);
    // The other way to know: whoever touched it is wearing it.
    let v = K.world(...barn(), lot('salt', 'cloth', {bulk: 8, 'residue:salt': 90}, 'barn', {called: 'salt sack', spot: 'far'}));
    v = ok(K.cast(v, [when('touched', [take('salt', 'other'), put('them')])], 'door', 'salt')).world;
    v = applyWorldOps(K.rules, v, [handledOp('barn', 'door', 'ben', 'opened')], 'ben'); assert.ok(q(v, 'ben', 'residue:salt') > q(v, 'ann', 'residue:salt'));
});

test('people keep what is theirs: no taking without a yes, and healing costs somebody', () => {
    const w = K.world(...barn().map(h => h.id === 'ben' ? person('ben', 'barn', 60) : h)), ease = [take('hurt', 'it'), put('me')];
    const no = ok(K.cast(w, ease, 'ben')); assert.equal(no.did, false); assert.match(no.seen.join(' '), /not said yes/);
    const yes = ok(K.cast(w, ease, 'ben', undefined, {willing: ['ben']})); assert.equal(q(yes.world, 'ben', 'vitality') - 60, 100 - q(yes.world, 'ann', 'vitality'));
    assert.equal(ok(K.cast(w, [take('water', 'all'), put('here')], 'ben')).books.some(b => b.id === 'ben'), false);
});

test('practice reaches further for less, spills less, and earns a name', () => {
    let w = K.world(ground('barn'), person('ann'), lot('heap', 'grain', {grain: 100, humidity: 80}, 'barn', {called: 'heap'}), lot('vat', 'iron', {bulk: 90}, 'barn', {called: 'vat', holds: 900}));
    const steps = [take('water', 'it'), put('other')], reach = [], act = {by: 'ann', steps, it: 'heap', other: 'vat'}; let early;
    early = K.S.name(K.rules, ok(K.cast(w, steps, 'heap', 'vat')).world, 'ann', K.S.quote(w, act).work); assert.equal(early.ok, false);
    for (let i = 0; i < 21; i++) { const r = ok(K.cast(w, steps, 'heap', 'vat')); const got = -r.books.filter(b => b.id === 'heap').reduce((n, b) => n + b.units, 0); reach.push([got, r.cost.breath, r.skill, q(r.world, 'ann', 'film') - q(w, 'ann', 'film')]);
        w = applyWorldOps(K.rules, K.wait(r.world, DAY), [{op: 'set', holder: 'heap', quantity: 'humidity', amount: 80}, {op: 'set', holder: 'vat', quantity: 'stock:water', amount: 0}, {op: 'set', holder: 'ann', quantity: 'film', amount: 0}], 'refill'); }
    const [a, z] = [reach[0], reach.at(-1)]; assert.ok(z[0] >= 3 * a[0] && z[1] / z[0] < 0.75 * a[1] / a[0] && z[3] < a[3], JSON.stringify([a, z]));
    assert.equal(K.S.name(K.rules, w, 'ann', K.S.quote(w, act).work).name, 'plain wringing');
});

test('a world where heat clings to iron: the same spell, other laws, by data alone', () => {
    const steps = [take('heat', 'it'), put('other')], odd = kit({laws: {cling: [{stuff: 'heat', material: 'iron', times: 4}]}});
    const cost = (k, id) => { const r = ok(k.cast(k.world(...barn()), steps, id, 'sack')); return [r.cost.breath, r.seen.join(' ')]; };
    assert.equal(cost(K, 'stove')[0], cost(K, 'anvil')[0]); assert.equal(cost(odd, 'stove')[0], cost(K, 'stove')[0]);
    assert.ok(cost(odd, 'anvil')[0] >= 3 * cost(K, 'anvil')[0]); assert.match(cost(odd, 'anvil')[1], /holds hard/);
});

test('three ways to pay, each with its own sting', () => {
    const steps = [take('water', 'it'), put('other')], w = K.world(...barn(), lot('stick', 'wood', {bulk: 6}, 'barn', {called: 'stick', spot: 'hand'})), a = ok(K.cast(w, steps, 'sack', 'jar')), slow = ok(K.cast(w, steps, 'sack', 'jar', {pay: 'slow'})), thing = ok(K.cast(w, steps, 'sack', 'jar', {pay: 'focus', focus: 'stick'}));
    assert.ok(slow.cost.breath < a.cost.breath && slow.minutes > 5 * a.minutes);
    assert.ok(thing.cost.breath === a.cost.breath / 2 && q(thing.world, 'stick', 'condition') < 90, 'it bears half');
    assert.match(K.cast(w, steps, 'sack', 'jar', {pay: 'focus', focus: 'stove'}).why[0], /more than you can carry/);
    assert.match(K.cast(w, steps, 'door', 'jar', {pay: 'focus', focus: 'sack'}).why[0], /goods/);
    let tired = w, n = 0; while (n < 30) { const r = K.cast(tired, steps, 'sack', 'jar'); if (!r.ok) { assert.match(r.why[0], /breath/); break; } tired = r.world; n++; }
    assert.ok(n < 30); assert.ok(q(K.wait(tired, 600), 'ann', 'energy:stamina') > q(tired, 'ann', 'energy:stamina') + 20);
});

test('learning: by watching, by going too far, from a person who may have it wrong, and by taking apart what you saw', () => {
    const S = K.S; let w = K.world(...barn(), lot('new', 'body', {bulk: 60}, 'barn', {called: 'the new hand'})); w = S.begin(K.rules, w, 'new').world;
    assert.match(K.S.cast(K.rules, w, {by: 'new', steps: [take('water', 'it')], it: 'sack'}).why[0], /not learned to hold water/);
    let r = S.observe(K.rules, w, 'new', 'stove'); r = S.observe(K.rules, K.wait(r.world, 240), 'new', 'stove'); assert.deepEqual(r.learned.map(x => x.part), ['heat']); w = r.world;
    w = S.learn(K.rules, w, 'new', {parts: ['water']}).world; const c = ok(S.cast(K.rules, w, {by: 'new', steps: [take('water', 'it'), put('here')], it: 'bean'}));
    const l = S.look(K.rules, K.wait(c.world, DAY), 'new'); assert.ok(l.learned.some(x => x.part === 'stop'), l.lines.join(' '));
    // Seen used, then worked out one part at a time.
    w = ok(K.cast(l.world, [until({hours: 3}, [take('heat', 'other'), put('it')])], 'sack', 'stove')).world; const steps = [];
    for (let i = 0; i < 5; i++) { const b = S.breakDown(K.rules, w, 'new'); steps.push(b.learned.length); w = b.world; if (b.done) break; }
    assert.ok(steps.length > 1 && S.known(w, 'new').includes('until')); assert.equal(Object.values(S.mindOf(w, 'new').works).filter(x => x.from === 'ann').length, 1);
    // A rough teacher slips; a sure one does not. Nobody is told which it was.
    const lesson = [take('water', 'it', {stop: 'dry'}), put('other'), put('here')]; let slips = 0, sure = 0;
    for (let i = 0; i < 40; i++) { let v = K.world(...barn()); v = K.wait(v, i); v = ok(K.cast(v, lesson, 'sack', 'jar')).world; const id = signature(compose(lesson).steps), work = K.S.quote(v, {by: 'ann', steps: lesson, it: 'sack', other: 'jar'}).work;
        const t = S.teach(K.rules, v, {from: 'ann', to: 'ben', work}); assert.equal(t.ok, true); if (!t.faithful) { slips++; assert.notEqual(signature(S.mindOf(t.world, 'ben').works[t.work].steps), id); }
        v.holders.ann.state['v.spells'].mind.works[work].tries = 25; if (S.teach(K.rules, v, {from: 'ann', to: 'ben', work}).faithful) sure++; }
    assert.ok(slips > 10 && slips < 35 && sure === 40, `${slips} ${sure}`);
});

test('read-back is one sentence judged by eye: it warns, and it does not give away what cannot be seen', () => {
    const w = K.world(...barn(), lot('loaf', 'bread', {bread: 10, 'residue:mould': 6}, 'barn', {called: 'loaf', spot: 'table'})), b = K.S.readBack(w, {by: 'ann', steps: [take('water', 'it')], it: 'sack'});
    assert.equal(b.text, 'Take the water out of the sack.'); assert.match(b.expect.join(' '), /goes to you/); assert.match(b.expect.join(' '), /never tried/);
    assert.match(K.S.readBack(w, {by: 'ann', steps: [take('rot', 'it'), put('other')], it: 'loaf', other: 'sack'}).expect.join(' '), /nothing would come/, 'mould too young to see stays a secret');
    const hidden = ok(K.S.cast(K.rules, w, {by: 'ben', steps: [until('dawn', [{do: 'bar', what: 'water', way: 'out', on: 'it'}])], it: 'sack'})).world;
    assert.equal(K.S.quote(hidden, {by: 'ann', steps: [take('water', 'it'), put('here')], it: 'sack'}).does, true, 'nor does somebody else’s bar show');
    const steps = [when('touched', [until('dawn', [take('heat', 'it'), put('other')])])]; assert.equal(say(steps, {it: 'the door', other: 'the jar'}), 'Wait, and when somebody touches the door (until dawn, keep on (take the heat out of the door, then put it into the jar)).');
});

test('somebody with a plan can weigh it up: options from what they know and see, and the same cast', () => {
    const w = K.world(...barn()), options = K.S.consider(w, 'ben', {it: 'sack', want: 'dry', most: 12}); assert.ok(options.length >= 3 && options[0].other === 'jar' && options.some(o => o.risk === 'bean'));
    const o = options[0], r = ok(K.S.cast(K.rules, w, {by: 'ben', steps: o.steps, it: o.it, other: o.other})); assert.ok(q(r.world, 'sack', 'humidity') < 60);
    assert.deepEqual(K.S.consider(w, 'ben', {it: 'sack', want: 'dry', most: 12}), options);
    const none = {...w, holders: {...w.holders, ben: {...w.holders.ben, state: {}}}}; assert.deepEqual(K.S.consider(none, 'ben', {it: 'sack', want: 'dry'}), []);
});

test('bad input never throws; it explains', () => {
    const w = K.world(...barn()), junk = [null, undefined, 7, 'x', [], [null], [[]], {do: 'take'}, [{do: 'sing'}], [take('gold', 'it')], [take('water', 'moon')], [take('__proto__', 'it')], [take('water', {at: 'it', only: 'x'})], [until('touched', [])], [when({hours: -1}, [take('heat', 'it')])],
        [when({is: 'constructor'}, [1])], [put('it')], [take('water', 'it', {stop: 'hot'})], [take('water', 'them')], Array(30).fill(take('heat', 'it')), [until('dawn', [until('dawn', [until('dawn', [until('dawn', [take('heat', 'it')])])])])], [take('push', 'it')], [{do: 'bar', what: 'hurt', on: 'it'}], [until('dawn', [take('heat', 'it')], 1e9)]];
    for (const steps of junk) { const c = compose(steps); assert.equal(c.ok, false, JSON.stringify(steps)); assert.ok(c.why.every(x => typeof x === 'string' && x)); const act = {by: 'ann', steps, it: 'sack'};
        for (const r of [K.S.cast(K.rules, w, act), K.S.quote(w, act), K.S.readBack(w, act)]) { assert.equal(r.ok, false); assert.ok(r.why.length); } }
    const good = [take('water', 'it'), put('other')];
    for (const act of [null, {}, {by: 'nobody', steps: good}, {by: 'door', steps: good}, {by: 'ann', steps: good, it: 'ghost'}, {by: 'ann', steps: good, it: 'sack'}, {by: 'ann', work: 'zzz'}, {by: 'ann', steps: good, it: 'sack', other: 'jar', pay: 'focus'}]) { const r = K.S.cast(K.rules, w, act); assert.equal(r.ok, false); assert.ok(r.why[0]); assert.equal(r.world, w); }
    // Any legal sentence on any pair does something or says why not.
    const stuffs = ['heat', 'water', 'rot', 'salt', 'smoke', 'growth', 'wear', 'hurt', 'sound'], at = ['it', 'other', 'me', 'here', 'box', 'inside', {at: 'all', only: 'lifeless'}], ids = ['sack', 'bean', 'jar', 'stove', 'door', 'ben', 'barn', 'ann'];
    let n = 0; for (const s of stuffs) for (const [i, from] of at.entries()) for (const [j, into] of at.entries()) { const it = ids[n % 8], other = ids[(n * 3 + 1) % 8], r = K.cast(w, n++ % 5 ? [take(s, from), put(into, j % 2 ? {how: 'skin'} : {})] : [when({hours: i + 1}, [take(s, from), put(into)])], it, other); assert.equal(r.ok, true, r.why.join()); assert.ok(r.did || r.why.length, `${s} ${JSON.stringify([from, into])} ${it}`); assert.ok(!/undefined|null|NaN/.test(r.seen.join(' ')), r.seen.join(' ')); }
    assert.equal(K.wait(w, 1).clock, w.clock + 1);
});

test('a notebook from any save opens, keeps its own numbers, and two pages can be compared', () => {
    const S = K.S; let w = ok(K.cast(K.world(...barn()), [take('water', 'it'), put('here')], 'sack')).world; w = ok(K.cast(w, [take('water', 'it'), put('here')], 'bean')).world;
    const c = S.compare(w, 'ann', 1, 2); assert.equal(c.diffs.length, 1); assert.match(c.lines.join(' '), /same words.*Different things/s);
    const m = S.mindOf(w, 'ann'); assert.deepEqual(S.notebook(JSON.parse(JSON.stringify(m))), m);
    for (const raw of [null, 3, [], {works: {a: {steps: 'x'}, b: null}, log: [1, {n: 'q'}], parts: {water: 1, dragons: {}}, breath: {max: 'lots'}, watching: 5}]) assert.ok(S.notebook(raw).breath.max > 0);
    assert.equal(S.notebook({breath: {max: 77, per: 1}}).breath.max, 77);
    const old = structuredClone(w); delete old.holders.ann.state['v.spells'].mind.next; old.holders.ann.state['v.spells'].mind.later_idea = 1; assert.equal(ok(K.cast(old, [take('heat', 'other'), put('it')], 'sack', 'stove')).ok, true);
});

test('no dashes, no names, no clocks, no curves in the source', () => {
    for (const f of ['spells', 'spells_hands', 'spells_book']) { const text = readFileSync(new URL(`../src/living_village/${f}.js`, import.meta.url), 'utf8'); assert.doesNotMatch(text, /\u2014|\u2013| -- |Date\.now|Math\.(random|exp|log|pow|sin|cos)|Dunstan|Red\b|Hesk|Wend/); }
    assert.ok(Object.keys(GAUGES).length > 15);
});
