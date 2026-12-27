// What an attacker found on December 26, one short test each. The number is the finding's.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSubstrate, createWorld, advanceWorld, applyWorldOps, serializeWorld, restoreWorld} from '../src/world_substrate.js';
import {createSkyPack, skyQuantities} from '../src/world_sky.js';
import {createMatterPack, ground, lot, weigh} from '../src/living_village/matter.js';
import {createSpells} from '../src/living_village/spells_book.js';
import {PARTS, compose, handledOp, hashOf, say, signature} from '../src/living_village/spells.js';

const DAY = 1440, T0 = DAY * 3 + 540, S = createSpells(), every = Object.keys(PARTS), q = (w, id, n) => w.holders[id].quantities[n] ?? 0;
const kit = airAt => { const rules = composeSubstrate({packs: [createSkyPack({rainAt: () => false}), createMatterPack({airAt}), S.pack]});
    return {rules, world: (...hs) => { let w = advanceWorld(rules, createWorld(rules, {clock: T0, holders: [{id: 'sky', kind: 'place', tags: ['sky'], quantities: skyQuantities(T0, {rainAt: () => false})}, ...hs]}), T0 + 1).world; if (w.holders.ann) w = S.begin(rules, w, 'ann', {parts: every}).world; return w; },
        wait: (w, m) => { const r = advanceWorld(rules, w, w.clock + m); assert.equal(r.pending, false); return r.world; }}; };
const K = kit(null), {rules: R, world, wait} = K, cast = (w, steps, it, other, more) => S.cast(R, w, {by: 'ann', steps, it, other, ...more}), read = (w, steps, it, other) => S.readBack(w, {by: 'ann', steps, it, other}), set = (w, holder, quantity, amount) => applyWorldOps(R, w, [{op: 'set', holder, quantity, amount}], 'x');
const take = (what, from, x = {}) => ({do: 'take', what, from, ...x}), put = (into, x = {}) => ({do: 'put', into, ...x}), until = (cue, then, feed = 20) => ({do: 'until', cue, feed, then}), when = (cue, then, x = {}) => ({do: 'when', cue, then, ...x});
const sure = (w, steps) => { const v = structuredClone(w), c = compose(steps); v.holders.ann.state['v.spells'].mind.works[hashOf(signature(c.steps))] = {steps: c.steps, tries: 25, good: 0}; return v; };
const P = (id, v = 100, p = 'r', x = {}) => lot(id, 'body', {bulk: 60, vitality: v}, p, {called: id[0].toUpperCase() + id.slice(1), ...x}), stove = lot('stove', 'stone', {bulk: 60, temperature: 300}, 'r', {called: 'stove', spot: 'a'}), salt = lot('salt', 'cloth', {bulk: 6, 'residue:salt': 90}, 'r', {called: 'salt sack', spot: 'b'});
const room = (...x) => [ground('r', {humidity: 65}), P('ann'), P('ben'), stove, salt, lot('sack', 'grain', {grain: 20, humidity: 60}, 'r', {called: 'sack', spot: 'f'}), lot('loaf', 'bread', {bread: 40, 'residue:mould': 28}, 'r', {called: 'loaf', spot: 'c'}), lot('jar', 'clay', {bulk: 5, water: 8}, 'r', {holds: 20, called: 'jar', spot: 'j'}), lot('bean', 'plant', {bulk: 7, growth: 40}, 'r', {called: 'bean', spot: 's'}), lot('crock', 'clay', {bulk: 6, condition: 55}, 'r', {called: 'crock', spot: 'k'}), ...x];
const row = w => w.holders.sack.state['v.spells'].standing[0];

test('F1 one mistake hurts and never takes anybody from well to dying; the read-back says how much, and is right', () => {
    let seed = 9, hurt = 0; const rnd = n => { seed = Math.imul(seed, 1103515245) + 12345 >>> 0; return (seed >>> 8) % n; }, at = ['it', 'other', 'me', 'here', 'all'], ids = ['stove', 'sack', 'loaf', 'jar', 'bean', 'crock', 'salt'];
    for (let i = 0; i < 260; i++) {
        const what = ['heat', 'heat', 'push', 'salt', 'rot', 'water', 'hurt'][rnd(7)], steps = [take(what, what === 'push' ? 'me' : at[rnd(5)]), ...(rnd(5) ? [put(at[rnd(5)], rnd(3) ? {} : {how: 'skin'})] : [])], it = ids[rnd(7)], other = ids[rnd(7)];
        const w = rnd(2) ? sure(world(...room()), steps) : world(...room()), b = read(w, steps, it, other), r = cast(w, steps, it, other), fell = 100 - q(r.world, 'ann', 'vitality');
        assert.ok(Math.abs(fell - r.harm) <= 1.01 && Math.abs(b.harm - r.harm) <= 1, `${say(steps)} ${it} ${other}: said ${b.harm}, was ${fell}`);
        for (const re of [/burn/, /bruise/, /sting/, /ill with it/]) assert.equal(re.test(b.expect.filter(l => /^(It will|You will)/.test(l)).join()), re.test(r.seen.filter(l => /^(It |You are ill)/.test(l)).join()), `${b.expect} | ${r.seen}`);
        assert.ok(q(wait(r.world, 480), 'ann', 'vitality') >= 70, `${say(steps)} ${it} ${q(wait(r.world, 480), 'ann', 'vitality')}`); hurt += fell >= 2;
    }
    assert.ok(hurt > 15, 'it still hurts');
    const b = read(world(...room()), [take('heat', 'it')], 'stove'); assert.match(b.expect.join(' '), /burn your hands. Call it a day mending/); assert.deepEqual(b.offers.map(o => o.why), ['take less'], 'and offers a kinder way'); assert.ok(read(world(...room()), b.offers[0].steps, 'stove').harm < b.harm);
    assert.equal(read(world(...room()), [take('water', 'it')], 'sack').offers[0].text, 'Take the water out of the sack, then put it into the air in here.');
});

test('F1, F23 nought is down, not dead: no casting, no sink, no more spilled on them, up again in hours and sooner with company', () => {
    const w = world(ground('r'), ground('far'), P('ann', 0), P('ben', 100, 'far'), stove, salt), near = world(ground('r'), P('ann', 0), P('ben'), stove, salt), low = x => q(x, 'ann', 'vitality') < 10;
    assert.match(cast(w, [take('heat', 'it'), put('here')], 'stove').why[0], /down/); assert.equal(S.consider(w, 'ann', {it: 'stove', want: 'cool'}).length, 0);
    let b = S.begin(R, near, 'ben', {parts: every}).world; const r = S.cast(R, b, {by: 'ben', steps: [take('salt', 'other'), put('it')], it: 'ann', other: 'salt', willing: ['ann']}); assert.equal(q(r.world, 'ann', 'residue:salt'), 0); assert.match(r.seen.join(), /is down/);
    assert.ok(low(wait(w, 180)) && !low(wait(near, 180)) && !low(wait(w, 360))); assert.ok(q(wait(w, 10 * DAY), 'ann', 'vitality') > 80);
    let tied = cast(world(...room()), [when({hours: 2}, [take('heat', 'other'), put('it')])], 'sack', 'stove').world; tied = set(tied, 'ann', 'vitality', 0); assert.ok(q(wait(tied, 121), 'ann', 'temperature') < 38);
});

test('F2 traces wear off a body, and a slight one does not stop it healing', () => {
    let w = world(ground('r'), P('ann', 90), salt); w = set(w, 'ann', 'residue:salt', 3);
    assert.equal(q(wait(w, 3 * DAY), 'ann', 'residue:salt'), 0); assert.equal(q(wait(w, 4 * DAY), 'ann', 'vitality'), 100);
    const tub = lot('tub', 'clay', {bulk: 9, water: 20}, 'r', {holds: 40, called: 'tub'}), v = set(world(ground('r'), P('ann'), tub), 'ann', 'residue:salt', 4), r = S.wash(R, v, 'ann', 'tub'); assert.equal(q(r.world, 'ann', 'residue:salt'), 0); assert.ok(q(r.world, 'tub', 'residue:salt') > 0);
});

test('F3 nobody unwilling comes to harm, however sure the hands: a start, a wet sleeve, a pinch of salt', () => {
    for (const [steps, other] of [[[take('push', 'me'), put('it')]], [[take('heat', 'other'), put('it')], 'stove'], [[take('heat', 'other'), put('it', {how: 'skin'})], 'stove'], [[take('salt', 'other'), put('it')], 'salt'], [[take('rot', 'other'), put('it')], 'loaf'], [[take('water', 'other'), put('it')], 'jar'], [[take('push', 'me'), put('all')]], [[take('heat', 'other'), put('all', {how: 'skin'})], 'stove']]) {
        let w = sure(world(...room()), steps); for (let i = 0; i < 3; i++) { w = cast(set(set(w, 'ann', 'energy:stamina', 40), 'stove', 'temperature', 300), steps, 'ben', other).world; assert.equal(q(w, 'ben', 'vitality'), 100, say(steps)); } assert.ok(q(wait(w, 2 * DAY), 'ben', 'vitality') >= 99, say(steps)); }
    const w = world(...room()); assert.match(cast(w, [take('push', 'me'), put('it')], 'ben').seen.join(), /looks round for who did it/); assert.ok(q(cast(w, [take('water', 'other'), put('it')], 'ben', 'jar').world, 'ben', 'film') > 20);
});

test('F4 a knot holds only where it was tied, and asks again before it touches anybody', () => {
    const trap = [when('touched', [take('water', 'here'), take('heat', 'here'), put('them', {how: 'skin'}), {do: 'tug'}])], far = ground('far');
    let w = cast(world(...room(far)), trap, 'crock').world; w = applyWorldOps(R, w, [{op: 'move', holder: 'crock', to: 'far'}, {op: 'move', holder: 'ben', to: 'far'}], 'carried'); w = applyWorldOps(R, w, [handledOp('far', 'crock', 'ben', 'lifted')], 'ben');
    assert.ok(!w.chain.some(r => r.kind === 'spell.tug')); assert.equal(w.holders.crock.state['v.spells']?.standing, undefined); assert.ok(w.chain.some(r => r.kind === 'spell.ended' && r.detail.why === 'carried off'));
    const ease = [when({hours: 3}, [take('hurt', 'it'), put('me')])], start = set(world(...room()), 'ben', 'vitality', 60), laid = cast(start, ease, 'ben', undefined, {willing: ['ben']}).world, no = S.agree(R, laid, {who: 'ben', to: 'ann', days: 0}).world;
    assert.ok(q(wait(laid, 181), 'ben', 'vitality') > 75); assert.ok(q(wait(no, 181), 'ben', 'vitality') < 65, 'he changed his mind');
    assert.equal(cast(S.agree(R, start, {who: 'ben', to: 'ann'}).world, [take('hurt', 'it'), put('me')], 'ben').did, true, 'a yes said beforehand will do');
});

test('F6 a knot, a notebook or a place this build cannot read lapses quietly; the clock goes on', () => {
    const base = cast(world(...room()), [until('dawn', [take('sound', 'it'), put('other')])], 'sack', 'jar').world;
    const harms = {empty: h => { h.sack.state['v.spells'].standing = {}; }, nothing: h => { h.sack.state['v.spells'].standing = [null]; }, ...Object.fromEntries(['then', 'bind', 'fields', 'due', 'end', 'left', 'by', 'cue'].map(k => [k, h => { delete h.sack.state['v.spells'].standing[0][k]; }])),
        gauge: h => { h.sack.state['v.spells'].standing[0].cue = {of: 'it', is: 'gone'}; }, stuff: h => { h.sack.state['v.spells'].standing[0].then = [{do: 'take', what: 'light', from: 'it'}]; }, per: h => { h.ann.state['v.spells'].mind.breath.per = .5; }, perText: h => { h.ann.state['v.spells'].mind.breath.per = 'x'; }, seen: h => { h.ann.state['v.spells'].mind.seen = 4; },
        sig: h => { h.r.state['v.matter'].sig = 5; }, flows: h => { h.r.state['v.matter'].flows = {a: null}; }, rest: h => { h.sack.state['v.matter'] = {r: {humidity: 'x'}, owe: 'y'}; }, due: h => { h.r.state['v.matter'].due = 'soon'; }, slice: h => { h.r.state['v.matter'] = 7; }};
    for (const [name, f] of Object.entries(harms)) { const raw = JSON.parse(JSON.stringify(serializeWorld(base))); f(raw.holders); let w = wait(restoreWorld(R, raw), 10); w = applyWorldOps(R, w, [handledOp('r', 'sack', 'ben', 'touched', 'a scrape')], 'ben'); assert.equal(cast(w, [take('heat', 'other'), put('it')], 'sack', 'stove').ok, true, name); assert.ok(S.readBack(w, {by: 'ann', steps: [take('water', 'it')], it: 'sack'}).ok && Array.isArray(S.feel(w, 'ann', 'sack')), name);
        if (['nothing', 'then', 'gauge', 'stuff', 'empty'].includes(name)) { assert.equal(w.holders.sack.state['v.spells']?.standing, undefined, name); if (!['nothing', 'empty'].includes(name)) assert.ok(!w.laws.some(l => l.id.startsWith('hush.')), `${name}: its hush goes with it`); }
        const end = w.clock + 2 * DAY; assert.equal(JSON.stringify(serializeWorld(wait(w, 2 * DAY))), JSON.stringify(serializeWorld(wait(wait(w, 77), end - w.clock - 77))), name); }
});

test('F9 a ripe row keeps what made it ripe; a green one can still be hurried', () => {
    const O = kit(() => 20), rowOf = (i, g) => lot(`b${i}`, 'plant', {bulk: 12, growth: g, humidity: 85}, 'r', {called: `row ${i}`, spot: `s${i}`, yields: 'grain', yield_amount: 12}), w = O.world(ground('r', {open_air: true, temperature: 20}), P('ann'), rowOf(0, 100), rowOf(1, 10), rowOf(2, 80));
    const go = other => S.cast(O.rules, w, {by: 'ann', steps: [take('growth', 'other'), put('it')], it: 'b1', other}); assert.equal(go('b0').did, false); assert.match(go('b0').seen.join(), /done its growing/); assert.ok(q(go('b2').world, 'b1', 'growth') > 15);
});

test('F10 a thing that pays is one you can carry, no goods, and it pays half', () => {
    const w = world(...room(lot('wall', 'stone', {bulk: 400}, 'r', {called: 'wall', spot: 'w'}), lot('stick', 'wood', {bulk: 6}, 'r', {called: 'stick', spot: 'h'}))), st = [take('water', 'it'), put('here')], pay = focus => cast(w, st, 'sack', undefined, {pay: 'focus', focus});
    assert.equal(pay('wall').ok, false); assert.equal(pay('loaf').ok, false); const r = pay('stick'); assert.ok(r.cost.breath * 2 >= cast(w, st, 'sack').cost.breath && r.cost.wear > 3);
    const one = [until({days: 5}, [take('heat', 'it', {stop: 'cold'}), put('here')], 40)]; assert.ok(cast(w, one, 'loaf', undefined, {pay: 'focus', focus: 'stick'}).cost.breath >= 20, 'no week of cold for a breath');
});

test('F11 a body is no drain and no stove: rot makes you ill, and your own warmth is missed', () => {
    let w = world(...room()); const st = [take('rot', 'it'), put('me')]; let worst = 100; const said = read(w, st, 'loaf').expect.join(' ');
    for (let i = 0; i < 3; i++) { w = cast(set(w, 'ann', 'energy:stamina', 40), st, 'loaf').world; } for (let i = 0; i < 6; i++) { w = wait(w, 720); worst = Math.min(worst, q(w, 'ann', 'vitality')); }
    assert.ok(worst < 95 && worst > 40, `${worst}`); assert.match(said, /ill with it/); assert.ok(q(wait(w, 12 * DAY), 'ann', 'vitality') === 100 && q(wait(w, 12 * DAY), 'ann', 'residue:mould') === 0);
    const c = world(ground('r', {temperature: 2}), P('ann'), lot('stone', 'stone', {bulk: 60, temperature: 2}, 'r', {called: 'stone'})), warm = [take('heat', 'me'), put('it')], r = cast(sure(c, warm), warm, 'stone'); assert.match(r.seen.join(), /shivering|chilled/); assert.ok(q(wait(r.world, 120), 'ann', 'vitality') < 100);
});

test('F12 heat climbs at a price set by where it ends: cold air lights nothing, a hot stove still can', () => {
    const w = world(...room(lot('door', 'wood', {bulk: 40}, 'r', {called: 'door', spot: 'd'}), lot('kindling', 'straw', {straw: 2}, 'r', {called: 'kindling', spot: 'e'})));
    for (const x of [{how: 'skin'}, {how: 'skin', what: 'heat', stop: 'scorching'}]) for (const it of ['door', 'kindling']) { const st = [take('heat', 'here'), put('it', x)]; assert.ok(!cast(sure(w, st), st, it).world.holders[it].properties.burning); }
    const st = [take('heat', 'other'), put('it', {how: 'skin'})]; assert.match(read(w, st, 'kindling', 'stove').expect.join(), /set the kindling alight/); assert.equal(cast(w, st, 'kindling', 'stove').world.holders.kindling.properties.burning, true);
});

test('F17, F18, F19 words that can never do anything are not tied, big things are called big, and "it" has a name', () => {
    const w = world(...room(lot('bin', 'grain', {grain: 700, humidity: 60}, 'r', {called: 'grain bin', spot: 'n'}))), dead = [until('dawn', [take('hurt', 'it'), put('other')])], b = read(w, dead, 'sack', 'jar'), r = cast(w, dead, 'sack', 'jar');
    assert.match(b.expect.join(), /now or ever/); assert.equal(r.did, false); assert.ok(r.cost.breath <= 3 && !r.world.holders.sack.state['v.spells']?.standing); assert.doesNotMatch(r.seen.join(), /words hold/);
    const later = cast(w, [until('dawn', [take('rot', 'it'), put('other')])], 'sack', 'jar'); assert.match(later.seen.join(), /in case there is/, 'there may be rot by morning');
    const big = cast(w, [take('water', 'it'), put('here')], 'bin'); assert.match(big.seen.join(), /too big for your hands/); assert.doesNotMatch(big.seen.join(), /full/);
    const names = {it: 'the chest'}; assert.equal(say([take('water', 'inside'), put('box')], names), 'Take the water out of everything inside the chest, then put it into whatever holds the chest.'); assert.match(say([take('water', {at: 'all', only: 'rest'})], names), /everything here but the chest/); assert.match(say([when('dusk', [{do: 'tug'}], {each: true})], names), /^Every dusk \(/);
});

test('F20 going back to look takes in yourself and whoever else was caught in it', () => {
    const w = world(...room()), r = cast(w, [take('rot', 'it'), put('me')], 'loaf'); const v = set(set(r.world, 'ann', 'vitality', 60), 'ben', 'vitality', 100); assert.match(S.look(R, wait(v, 60), 'ann').lines.join(' '), /You are hurt/);
    const all = cast(w, [take('heat', 'other'), put('all')], 'jar', 'stove'), x = set(all.world, 'bean', 'vitality', 50); assert.match(S.look(R, wait(x, 5), 'ann').lines.join(' '), /plant|leaves/);
});

test('F21 three knots is three, however they are nested', () => {
    let w = world(...room()); const deep = [when({hours: 1}, [1, 2].map(h => when({hours: h + 5}, [take('heat', 'other'), put('it')], {feed: 1})), {feed: 6})], count = x => Object.values(x.holders).flatMap(h => h.state['v.spells']?.standing ?? []).length;
    const many = i => { w = cast(set(w, 'ann', 'energy:stamina', 40), deep, i, 'stove').world; }; ['sack', 'loaf', 'crock'].forEach(many); for (let i = 0; i < 8; i++) { w = wait(w, 60); assert.ok(count(w) <= 3, `${count(w)}`); }
    let v = cast(world(...room()), [when('touched', [when({hours: 9}, [take('heat', 'it'), put('here')], {feed: 1})], {each: true, feed: 20})], 'sack').world; for (let i = 0; i < 9; i++) v = applyWorldOps(R, wait(v, 3), [handledOp('r', 'sack', 'ben')], 'ben'); assert.ok(count(v) <= 3, `${count(v)}`);
});

test('the first evening: a curious person alone finds a second thing, what holds it, a shove and a tug; or can ask', () => {
    let w = world(...room(lot('kid', 'body', {bulk: 50}, 'r', {called: 'the new hand'}), lot('chest', 'wood', {bulk: 20}, 'r', {called: 'chest', spot: 'q'}), lot('cheese', 'bread', {bread: 4}, 'r', {in: 'chest', called: 'cheese'}), lot('ham', 'meat', {meat: 5, 'residue:salt': 25}, 'r', {called: 'ham', spot: 'u'}))); w = S.begin(R, w, 'kid').world; const by = 'kid', got = () => S.known(w, by), start = w.clock;
    const watch = (id, m) => { w = wait(S.observe(R, w, by, id).world, m); w = S.observe(R, w, by, id).world; }, go = (steps, it, other) => { const r = S.cast(R, w, {by, steps, it, other}); assert.equal(r.ok, true, r.why.join()); w = wait(r.world, r.minutes); return r; };
    assert.match(S.cast(R, w, {by, steps: [take('heat', 'it')], it: 'stove'}).why[0], /Sit by something hot.*ask somebody/s);
    watch('stove', 20); assert.ok(got().includes('heat')); go([take('heat', 'it'), put('here')], 'stove'); go([take('heat', 'here'), put('it')], 'jar'); assert.ok(got().includes('other') && got().includes('push'), got().join());
    go([take('heat', 'other'), put('it')], 'cheese', 'stove'); assert.ok(got().includes('box')); watch('ham', 10); watch('ham', 10); assert.ok(got().includes('salt')); assert.ok(w.clock - start < 180, 'inside three hours');
    const offer = S.ask(R, w, {from: 'ann', to: by}); assert.ok(offer.offers.includes('when') && !offer.offers.includes('heat')); const r = S.ask(R, w, {from: 'ann', to: by, part: 'when'}); assert.deepEqual(r.learned, ['when']); w = r.world; assert.equal(S.ask(R, w, {from: 'ann', to: by, part: 'until', agreed: false}).ok, false);
    go([when({hours: 1}, [take('heat', 'other'), put('it')])], 'jar', 'stove'); w = wait(w, 200); w = S.look(R, w, by).world; assert.ok(got().includes('tug'));
});

test('saying it over and over in one breath is not practice, and the air is no well', () => {
    let w = world(...room()); const st = [take('water', 'it', {much: 'little'}), put('here')]; for (let i = 0; i < 6; i++) w = cast(set(w, 'ann', 'energy:stamina', 40), st, 'sack').world; assert.equal(Object.values(S.mindOf(w, 'ann').works)[0].tries, 1);
    const r = cast(w, [take('water', 'here'), put('it')], 'jar'); assert.equal(r.did, false); assert.match(r.seen.join(), /too thin/); assert.ok(weigh(w.holders.stove) === 60);
});
