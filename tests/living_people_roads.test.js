// What happens between houses: goods carried in somebody's arms, trouble that nobody arranged, and calls at the
// player's door that wait until the player could really have answered.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {answer, chronicle, createPeoplePack, heardCall, onTheRoad, overheard, playerDoes, stopFor, waiting, why} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';
import {PARTS, handledOp} from '../src/living_village/spells.js';
import {composeSubstrate, createWorld} from '../src/world_substrate.js';
import {BREWS} from '../src/living_village/brews.js';
import {brewFor} from '../src/living_village/brews_port.js';
import {createMatterPack, embody, ground, pourOp} from '../src/living_village/matter.js';
import {brewPort, spellPort} from '../src/living_village/plans.js';
import {createSpells} from '../src/living_village/spells_book.js';

const DAY = 1440, P = 'v.people', pack = createPeoplePack(), FOOD = ['bread', 'flour', 'grain', 'wood', 'cloth', 'stool', 'coin'];
const village = (change = {}, drawRoot = 7) => createEngineWorld({ownPacks: [pack], packs: [pack.id], drawRoot, ...createScene(change)});
const run = (e, days) => advanceEngineWorld(e, Math.round(days * DAY)).engine, to = (e, at) => advanceEngineWorld(e, at).engine;
const log = e => e.world.holders['v.annals'].state[P].list, held = (e, g) => Object.values(e.world.holders).reduce((n, h) => n + (h.quantities[`stock:${g}`] ?? 0), 0);
const YEARS = {}, poorYear = (root, days, poor = 35) => YEARS[`${root} ${days} ${poor}`] ??= run(village({field: {poor}}, root), days);
// Nothing here is arranged, so the root that shows a thing may move when people change. Look where it was, then in the others.
const somewhere = (poor, days, first, pick) => { for (const root of [first, 1, 2, 3, 4, 5, 6, 7, 8]) { const e = poorYear(root, days, poor), r = log(e).find(r => pick(r, e)); if (r) return {e, r}; } assert.fail('it happens in none of eight years'); };
const after = (e, ops) => applyEngineOps(e, ops, 'player');

test('what is carried is on the road: seen there, helped along or taken, and never in two places', t => {
    let e = village(), met = null, saw = 0;
    for (let at = 400; at < 6 * DAY && !met; at += 9) { e = to(e, at); const rows = onTheRoad(e); saw += rows.length; met = rows.find(r => r.until && r.until - at >= 8 && Object.values(r.goods)[0] >= 12) ?? null; }
    assert.ok(met, 'somebody is out with a load'); t.diagnostic(`${met.name} at ${met.at} for ${met.to} with ${JSON.stringify(met.goods)}`);
    const [g, n] = Object.entries(met.goods)[0], house = e.world.holders[met.who].state[P].h;
    assert.equal(e.world.holders[met.who].quantities[`stock:${g}`], n, 'it is in their arms and nowhere else');
    const sum = x => FOOD.map(k => held(x, k)).join(), help = after(e, playerDoes(e, {do: 'carry', to: met.who})), rob = after(e, playerDoes(e, {do: 'waylay', to: met.who, g, n: 5, arms: 20}));
    assert.equal(sum(help), sum(e)); assert.equal(sum(rob), sum(e)); assert.equal(rob.world.holders[met.who].quantities[`stock:${g}`], n - 5);
    assert.ok(help.world.holders[met.who].quantities.wake < e.world.holders[met.who].quantities.wake, 'two carry faster than one');
    assert.ok(rob.world.holders[met.who].state[P].ties.player.l < 0); const home = x => run(x, x.world.clock / DAY + 0.4).world.holders[`h.${house}`].quantities[`stock:${g}`];
    assert.ok(home(rob) < home(e), 'and that much less gets home');
});

test('the same walk with full arms takes longer than with empty ones', () => {
    const home = n => { const s = createScene(), w = s.holders.find(h => h.id === 'wend'); w.place = 'field'; w.quantities['stock:grain'] = n; let e = createEngineWorld({ownPacks: [pack], packs: [pack.id], drawRoot: 7, ...s}), at = 360; while (e.world.holders.wend.place !== 'workshop' && at < 1400) e = to(e, ++at); return at; };
    const full = home(30), empty = home(0); assert.ok(full > empty, `${full} against ${empty}`);
});

test('in a very poor year somebody hungry stops a neighbour with his arms full, and that is a story', t => {
    const {e, r} = somewhere(15, 19, 6, r => r.way === 'waylay' && r.k === 'done'), line = why(e, r.id); t.diagnostic(line);
    assert.ok(r.n > 0); assert.match(line, /on the road/); assert.ok(e.world.holders[r.x].state[P].deeds.some(d => d.k === 'robbed' && d.by === r.by), 'and they know who it was');
});

test('opening, lifting and taking is published in the shape tied spells listen for', () => {
    const e = run(village(), 6), rows = e.world.chain.filter(c => c.kind === 'thing.handled'), like = handledOp('p', 'h', 'x', 'opened', 'a latch');
    assert.ok(rows.length); for (const r of rows) { assert.deepEqual(Object.keys(r.detail).sort(), Object.keys(like.detail).sort()); assert.ok(e.world.holders[r.detail.holder] && r.place); }
});

test('raids nobody arranged: one is called off for a reason, one goes ahead', t => {
    const off = somewhere(15, 19, 5, r => r.k === 'drop' && r.way === 'raid' && r.because.k !== 'rival'), went = somewhere(30, 35, 5, r => r.way === 'raid' && (r.k === 'done' || r.no === 'stood'));
    for (const {e, r} of [off, went]) t.diagnostic(`day ${Math.floor(r.at / DAY) + 1} ${r.k}: ${why(e, r.id)}`);
    assert.match(why(off.e, off.r.id), /gave that up/); assert.ok(went.r.with.length, 'nobody goes alone'); assert.ok(went.r.word === undefined && log(went.e).findLast(r => r.k === 'plan' && r.way === 'raid' && r.by === went.r.by && r.at < went.r.at).word[0].from, 'and it rests on something somebody saw or was told');
});

test('people look, and change course: a thief leaves a poor shelf alone', t => {
    const {e, r} = somewhere(15, 19, 3, r => r.no === 'pity'), line = chronicle(e, 0, Infinity, {most: 999}).find(s => s.events.includes(r.id)).text; t.diagnostic(line);
    assert.match(line, /was all there was on it, and went home without|left everything where it was/); assert.ok(!log(e).some(x => x.k === 'missing' && x.by !== r.by && x.g === r.o.g && x.at > r.at && x.at - r.at < DAY / 3), 'and nothing is short in the morning');
});

test('a handshake over money has money in it, and nobody brokers one that is already made', t => {
    const e = poorYear(3, 24), all = log(e).filter(r => r.k === 'done' && r.way === 'mediate'), r = all.find(r => r.terms); assert.ok(r); t.diagnostic(why(e, r.id));
    assert.ok(r.terms.n > 0 && Math.abs(r.terms.left - r.terms.n) <= 1);
    for (const a of all) for (const b of all) if (a !== b && [a.x, a.y].sort().join() === [b.x, b.y].sort().join()) assert.ok(Math.abs(a.at - b.at) >= 6 * DAY);
});

test('a bolt is remembered: whoever has felt it does not try that door again', () => {
    const {e} = somewhere(30, 35, 5, r => r.no === 'bolted'), met = log(e).filter(r => r.no === 'bolted'); assert.ok(met.length);
    for (const m of met) assert.ok(!log(e).some(r => r.k === 'plan' && r.way === 'steal' && r.by === m.by && r.o.h === m.o.h && r.at > m.at && r.at - m.at < 10 * DAY), `${m.by} went back`);
});

const YARD = {field: {ripe: 0, poor: 5}, houses: {player: {goods: {bread: 30}}, pennicks: {goods: {bread: 0, flour: 0, grain: 0, coin: 0, stool: 0, wood: 0}, missed: 3}, wend: {goods: {bread: 0, flour: 0, grain: 0, coin: 0, stool: 0, wood: 0}, missed: 3}, dunstan: {goods: {bread: 0, flour: 0, grain: 0, coin: 0}}, harl: {goods: {bread: 3, coin: 20}}, hesk: {goods: {bread: 2, flour: 0, grain: 0, coin: 0}}},
    word: ['gray', 'wend', 'red'].map(p => [p, 'player', 'bread', 30, 'harl', 'harl']), ties: ['gray', 'wend', 'red', 'harl', 'hesk'].map(p => [p, 'player', -6, 0, 'the way the farm was bought'])};
test('nobody in the yard at night gives up because the player was not there to be asked', t => {
    let e = village(YARD), call = null;
    for (let guard = 0; guard < 400 && !call && e.world.clock < 9 * DAY; guard++) {
        const {now, next} = stopFor(e); call = now.find(c => c.must); if (call) break;
        for (const c of now) e = after(e, answer(e, c.id, 'no')); e = to(e, Math.min(next, e.world.clock + 180));
        assert.ok(e.world.clock <= next, 'the host is told where to stop before it gets there');
    }
    assert.ok(call, 'they came'); assert.equal(call.at, e.world.clock, 'and the clock stood still on that very minute'); t.diagnostic(waiting(e).find(w => w.id === call.id).text);
    const bread = x => x.world.holders['h.player'].quantities['stock:bread'], before = bread(e), fails = x => log(x).filter(r => r.k === 'fail' && r.no === 'unanswered').length;
    const alone = to(e, call.until + 30); assert.equal(bread(alone), before); assert.equal(fails(alone), 0, 'it has not lapsed');
    const again = to(alone, call.at + DAY + 1), who = [call.by, ...waiting(e).find(w => w.id === call.id).with]; for (const w of waiting(again).filter(w => w.by === call.by && w.kind === call.kind)) assert.ok([w.by, ...w.with].every(y => again.world.holders[y].place === 'holding') && who.includes(w.by), 'whoever is said to be in the yard is in the yard'); assert.ok(waiting(again).some(w => w.kind === call.kind) || log(again).some(r => r.k === 'drop' && r.because.k === 'fed'), 'they are back the next night, or have eaten');
    const heard = to(after(e, heardCall(e, [call.id])), call.until + 30); assert.equal(fails(heard), 1, 'seen and left alone is an answer'); assert.equal(bread(heard), before);
});

test('the same news is told once in a place within four days, in more than one manner', t => {
    let lines = 0; const manner = {};
    for (const root of [1, 3]) {
        const e = run(village({}, root), 28), rows = ['lane', 'shop', 'mill', 'elder', 'gate', 'workshop'].flatMap(p => overheard(e, p, {since: 1e6}).map(r => ({...r, p}))); lines += rows.length;
        const what = r => r.text.replace(/^[^“]*/, '');
        for (const a of rows) for (const b of rows) if (a !== b && a.p === b.p && Math.abs(a.at - b.at) < 4 * DAY) assert.notEqual(what(a), what(b));
        for (const r of rows) (manner[r.who] ??= new Set()).add(what(r)); assert.equal(new Set(rows.map(r => r.text)).size > rows.length * 0.8, true);
    }
    assert.ok(lines > 20 && Object.keys(manner).length >= 5); t.diagnostic(Object.entries(manner).map(([w, s]) => `${w}: ${[...s][0]}`).join(' '));
});

test('every story is made of events that happened, each told in one place', () => {
    const e = poorYear(3, 24), ids = new Map(log(e).map(r => [r.id, r])), seen = new Set(), stories = chronicle(e, 0, Infinity, {most: 999});
    for (const s of stories) { assert.ok(s.events.length); for (const id of s.events) { assert.ok(ids.has(id)); assert.ok(!seen.has(id), 'told twice'); seen.add(id); } const at = s.events.map(id => ids.get(id).at); assert.ok(Math.min(...at) >= s.from - 4 * DAY && Math.max(...at) <= s.to); }
    assert.equal(new Set(stories.map(s => s.text)).size, stories.length);
});

test('suspicion falls on somebody, right or wrong, and they are not served at that counter', t => {
    const {e, r} = somewhere(35, 24, 3, (r, e) => r.k === 'missing' && r.who && r.by === 'dunstan' && !log(e).some(x => x.k === 'done' && x.way === 'steal' && x.by === r.who && r.at - x.at < DAY && x.at < r.at)); t.diagnostic(why(e, r.id));
    // The same morning at the counter, with and without a guess about who was in the larder.
    const start = village({houses: {wend: {goods: {bread: 0, coin: 300}}, pennicks: {oven: false}, hesk: {oven: false}}}), blamed = {...start, world: structuredClone(start.world)};
    blamed.world.holders.dunstan.state[P].deeds.push({id: 'd900s', k: 'stole', by: 'wend', to: 'dunstan', g: 'bread', n: 3, at: 0, pl: 'shop', from: 'dunstan', root: 'dunstan', sure: 45, guess: 1, told: []});
    const at = x => log(run(x, 2)).filter(r => r.by === 'wend' && r.way === 'buy').map(r => `${r.k} ${r.no ?? ''}`), served = run(start, 2).world.holders['h.wend'].quantities['stock:coin'];
    assert.ok(served < 300 && !at(start).some(k => k.includes('refused')), at(start).join()); assert.ok(at(blamed).some(k => k.includes('refused')), at(blamed).join());
});

// ---- other packs' crafts and moves, through the ports ----

const S = createSpells(), matter = createMatterPack({goods: ['stool']}), OPEN = ['lane', 'field', 'woods', 'gate', 'road'];
// A working learned the way the player learns it, and done forty times since.
const lesson = (() => {
    const rules = composeSubstrate({packs: [matter, S.pack]}), world = createWorld(rules, {clock: 0, holders: [ground('p'), embody({id: 'x', kind: 'body', place: 'p', tags: []}, 'body')]});
    const r = S.learn(rules, S.begin(rules, world, 'x', {parts: Object.keys(PARTS)}).world, 'x', {steps: [{do: 'take', what: 'wear', from: 'it', stop: 'whole'}, {do: 'put', into: 'other'}]}), two = S.learn(rules, r.world, 'x', {steps: [{do: 'take', what: 'water', from: 'it', stop: 'dry'}, {do: 'put', into: 'other'}]}), mind = two.world.holders.x.state['v.spells'];
    for (const w of [r.work, two.work]) Object.assign(mind.mind.works[w], {tries: 40, good: 40}); return mind;
})();
const solid = h => h.kind === 'place' ? {...h, ...ground(h.id, OPEN.includes(h.id) ? {open_air: true} : {}), tags: h.tags, state: h.state} : h.tags.includes('v.person') ? embody(h, 'body')
    : h.tags.includes('v.house') ? embody({...h, properties: {bulk: 200, ...h.properties}}, 'wood') : h.id === 'wheel' ? embody({...h, properties: {bulk: 80}}, 'wood') : h;
function crafted(change, ports, tweak = () => {}) {
    const pack = createPeoplePack(ports), scene = createScene(change); scene.holders = scene.holders.map(solid);
    scene.holders.push(embody({id: 'beam', kind: 'thing', place: 'mill', tags: [], properties: {bulk: 60}, quantities: {}}, 'wood')); scene.holders.push(embody({id: 'tub', kind: 'thing', place: 'gate', tags: [], properties: {bulk: 5, holds: 40}, quantities: {'stock:water': 0}}, 'clay')); tweak(id => scene.holders.find(h => h.id === id));
    const own = [pack, matter, S.pack]; return {own, e: createEngineWorld({ownPacks: own, packs: own.map(p => p.id), drawRoot: 7, ...scene})};
}

test('a worn wheel: the miller who knows a working uses it, the one who does not mends by hand', t => {
    const go = arts => run(crafted({tools: {wheel: {sound: 30}}, arts}, {means: [spellPort(S)], pour: pourOp}).e, 4), can = go({gray: {spells: lesson}}), cannot = go({});
    const fixes = e => log(e).filter(r => r.k === 'done' && ['craft', 'mend'].includes(r.way)), a = fixes(can)[0], b = fixes(cannot)[0];
    t.diagnostic(why(can, a.id)); t.diagnostic(why(cannot, b.id));
    assert.deepEqual([a.by, a.way, a.it], ['gray', 'craft', 'wheel']); assert.equal(b.way, 'mend'); assert.ok(!log(cannot).some(r => r.way === 'craft'), 'nobody dreams it up');
    assert.ok(can.world.holders.beam.quantities.condition < cannot.world.holders.beam.quantities.condition, 'the wear went somewhere'); assert.ok(can.world.holders.wheel.quantities.condition > 40);
    assert.ok(a.at < b.at, 'and it was quicker');
});

test('a hurt leg: what a neighbour brews is really brewed, and a poor recipe does poorly', t => {
    // The same book, the same hour on the fire; only the herb differs. In this world nettle mends and pine gum does nothing.
    const book = species => ({book: {herbs: {}, recipes: {'leg wash': {for: 'well', from: 'her mother', log: [{do: 'add', species, n: 2}, {do: 'pour', liquid: 'water', n: 6}, {do: 'heat', fire: 'low'}, {do: 'wait', minutes: 60}]}}}});
    const port = brewPort({slice: BREWS, brewFor, seed: 7}), store = {'stock:herb': 5, 'stock:wood': 9};
    const go = (arts, days = 0.6) => run(crafted({hurt: ['harl'], arts}, {means: [port], pour: pourOp}, at => { Object.assign(at('h.harl').quantities, store); at('tub').quantities['stock:water'] = 12; }).e, days), good = go({harl: {brews: book('nettle')}}, 0.525), poor = go({harl: {brews: book('pine_gum')}}, 3), none = go({}, 0.525);
    const end = e => log(e).filter(r => r.way === 'craft' && r.k !== 'plan'), left = e => [e.world.holders['h.harl'].quantities['stock:herb'], e.world.holders.tub.quantities['stock:water']], hurt = e => e.world.holders.harl.state[P].hurt;
    t.diagnostic(why(good, end(good)[0].id)); assert.equal(end(good)[0].k, 'done'); assert.equal(end(good)[0].by, 'harl'); assert.ok(hurt(good) < hurt(none));
    assert.deepEqual(left(good), [3, 6], 'herb and water are spent once'); assert.ok(!end(none).length); assert.deepEqual(left(none), [5, 12]); assert.deepEqual(end(good)[0].o.act.needs, {wood: 3, herb: 2});
    assert.equal(end(poor).length, 1, 'once, and not again'); assert.equal(end(poor)[0].no, 'weak'); assert.match(chronicle(poor, 0, Infinity, {most: 99}).map(s => s.text).join(' '), /leg wash for her own leg. It did nothing at all/);
});

test('what a working takes out goes somewhere, in the world and in the telling', t => {
    // A larder wringing wet, a tub beside it, and a neighbour who can move water.
    const scene = arts => crafted({arts}, {means: [spellPort(S)], pour: pourOp}, at => { Object.assign(at('h.wend').quantities, {humidity: 90}); at('h.wend').properties.bulk = 20; }), water = e => held(e, 'water');
    const e0 = (() => { const c = scene({wend: {spells: lesson}}); c.e.world.holders.tub.place = 'workshop'; return c.e; })(), e = run(e0, 2), r = log(e).find(r => r.way === 'craft' && r.k === 'done' && r.want === 'dry'); assert.ok(r); t.diagnostic(why(e, r.id));
    assert.ok(r.into, 'the record says where'); assert.match(chronicle(e, 0, Infinity, {most: 99}).map(s => s.text).join(' '), /out of his own larder with nothing but his hands and some breath\. (It went into|Most of it)/);
    const {in: came, out: went} = e.world.holders['v.books'].state[P], sum = side => Object.values(side).reduce((n, x) => n + (x.water ?? 0), 0); assert.equal(water(e), water(e0) + sum(came) - sum(went)); if (r.into === 'tub') assert.ok(water(e) > water(e0), 'and the tub is fuller');
});

test('goods poured by matter carry their mould, somebody minds, and the books still balance', t => {
    const make = pour => crafted({houses: {wend: {goods: {bread: 0, coin: 200}, missed: 1}}}, {pour}, at => { at('h.dunstan').quantities['residue:mould'] = 60; }).e;
    const e = run(make(pourOp), 12), m = log(e).find(r => r.k === 'mouldy'); assert.ok(m, 'somebody noticed'); t.diagnostic(why(e, m.id));
    assert.ok(e.world.holders[m.to].state[P].deeds.some(d => d.k === 'mouldy') || e.world.holders[m.to].state[P].ties[m.by], 'and remembers who it came from');
    const start = make(pourOp), books = e.world.holders['v.books'].state[P], sum = (side, g) => Object.values(side).reduce((n, r) => n + (r[g] ?? 0), 0);
    for (const g of ['flour', 'coin', 'wood', 'stool']) assert.equal(held(e, g), held(start, g) + sum(books.in, g) - sum(books.out, g), g);
    const plain = run(make(null), 12); assert.ok(!log(plain).some(r => r.k === 'mouldy'), 'the plain move has no mould to carry');
    for (const line of chronicle(e)) assert.doesNotMatch(line.text, /undefined|null/);
});

test('with every port in use, one jump is the same world as many steps and a restore', () => {
    const make = () => crafted({hurt: ['harl'], tools: {wheel: {sound: 30}}, arts: {gray: {spells: lesson}}}, {means: [spellPort(S)], pour: pourOp}), a = make(), one = run(a.e, 5);
    let e = a.e; for (let at = 377; at < 5 * DAY; at += 377) { e = advanceEngineWorld(e, at).engine; if (at === 377 * 6) e = restoreEngineWorld(JSON.parse(JSON.stringify(serializeEngineWorld(e))), {ownPacks: a.own, packs: a.own.map(p => p.id)}); } e = run(e, 5);
    assert.deepEqual(e.world, one.world);
});
