// People who act for their own reasons. Each pair below changes one fact of the scene and checks that the
// decision it should move does move, and that somebody it has nothing to do with does the same as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, applyEngineOps, createEngineWorld} from '../src/engine_world.js';
import {answer, chronicle, createPeoplePack, overheard, playerDoes, quotesFor, waiting, why} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';

const DAY = 1440, P = 'v.people', pack = createPeoplePack();
const village = (change = {}, drawRoot = 7) => createEngineWorld({ownPacks: [pack], packs: [pack.id], drawRoot, ...createScene(change)});
const run = (e, days) => advanceEngineWorld(e, Math.round(days * DAY)).engine;
const log = e => e.world.holders['v.annals'].state[P].list;
const did = (e, who, k, way) => log(e).filter(r => r.by === who && (!k || r.k === k) && (!way || r.way === way));
const plans = (e, who) => did(e, who, 'plan').map(r => `${r.way} ${r.o.x ?? r.o.h ?? r.o.id ?? ''}`.trim());
const merge = (a, b) => { const o = structuredClone(a); for (const k in b) o[k] = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
const NONE = {bread: 0, flour: 0, grain: 0, coin: 0, stool: 0, wood: 0};
const WEND = {houses: {wend: {goods: NONE}}};         // a craftsman with nothing in the house
const OLD = 'an old boundary stone';
// A hungry lane, one full larder, and two people who have been told about it.
const HUNGRY = {field: {ripe: 0, poor: 5}, houses: {pennicks: {goods: NONE, missed: 3}, wend: {goods: NONE, missed: 3}, dunstan: {goods: NONE}, harl: {goods: {bread: 3, coin: 20}}, hesk: {goods: {...NONE, bread: 24}}},
    word: [['gray', 'hesk', 'bread', 24, 'harl', 'harl'], ['wend', 'hesk', 'bread', 24, 'harl', 'harl']],
    ties: [['hesk', 'gray', -8, 0, OLD], ['hesk', 'wend', -8, 0, OLD], ['hesk', 'red', -8, 0, OLD], ['gray', 'hesk', -4, 1, OLD], ['wend', 'hesk', -4, 1, OLD]]};

test('1. who heard about the barn: Wend comes to the door only if it was Wend who was told', () => {
    const barn = merge(WEND, {houses: {player: {goods: {bread: 30}}}}), told = p => run(village({...barn, word: [[p, 'player', 'bread', 30, 'harl', 'harl']]}), 1);
    const knows = told('wend'), not = told('red');
    assert.ok(plans(knows, 'wend').some(p => p.endsWith('player')), plans(knows, 'wend').join());
    assert.ok(!plans(not, 'wend').some(p => p.endsWith('player')), plans(not, 'wend').join());
    assert.deepEqual(plans(knows, 'hesk'), plans(not, 'hesk'), 'it is nothing to Hesk');
});

test('2. a full mill or a poor harvest: only the poor one sends the miller out asking', () => {
    const full = run(village(), 21), poor = run(village({field: {poor: 35}}), 21);
    const asked = e => ['red', 'gray'].flatMap(p => did(e, p, 'plan')).filter(r => ['borrow', 'hire', 'beg', 'steal'].includes(r.way)).length;     // either miller may be the one who goes
    assert.equal(asked(full), 0); assert.ok(asked(poor) >= 2, `${asked(poor)}`);
    const dog = e => did(e, 'gray', 'plan', 'dream')[0], paid = e => did(e, 'harl', 'done', 'repay')[0].x;
    assert.deepEqual([dog(full).o.id, dog(full).at], [dog(poor).o.id, dog(poor).at], 'the stray at the gate gets fed on the same morning');
    assert.deepEqual([paid(full), paid(poor)], ['hesk', 'hesk'], 'and Harl keeps her promise');
});

test('3. a dislike: Gray lends to a friend and turns away the same man when he cannot stand him', () => {
    const friend = run(village(WEND), 2), foe = run(village({...WEND, ties: [['gray', 'wend', -6, 2, OLD]]}), 2);
    assert.equal(did(friend, 'wend', 'done', 'borrow')[0].x, 'gray');
    const no = did(foe, 'gray', 'refuse')[0]; assert.deepEqual([no.to, no.why, no.over], ['wend', 'tie', OLD]);
    assert.equal(did(foe, 'wend', 'done', 'borrow')[0].x, 'hesk', 'so he goes to the next door');
    assert.deepEqual(plans(friend, 'red'), plans(foe, 'red'));
});

test('4. a purse: with coin he buys, without it he has to ask', () => {
    const coin = run(village({houses: {wend: {goods: {...NONE, coin: 120}}}}), 1), none = run(village(WEND), 1);
    assert.equal(plans(coin, 'wend')[0], 'buy dunstan'); assert.match(plans(none, 'wend')[0], /^borrow/);
    assert.deepEqual(plans(coin, 'red'), plans(none, 'red'));
});

test('5. a tool: a wheel close to stopping takes the miller off everything else', () => {
    const sound = run(village(), 1), worn = run(village({tools: {wheel: {sound: 20}}}), 1);
    assert.ok(!plans(sound, 'gray').includes('mend wheel')); assert.ok(plans(worn, 'gray').some(p => p.startsWith('mend')));
    assert.deepEqual(plans(sound, 'wend'), plans(worn, 'wend'));
});

test('6. a promise broken last month closes that door, and only that door', () => {
    const kept = run(village(WEND), 2), broken = run(village({...WEND, promises: [['wend', 'gray', 'bread', 3, -6, 'broken']]}), 2);
    assert.equal(did(kept, 'wend', 'done', 'borrow')[0].x, 'gray');
    assert.ok(!did(broken, 'wend', 'done', 'borrow').some(r => r.x === 'gray'));
    assert.deepEqual(plans(kept, 'dunstan'), plans(broken, 'dunstan'));
});

test('7. the cart held up: stools nobody has bought are not bread', () => {
    const stools = {houses: {wend: {goods: {coin: 30, stool: 3}}}, cart: {late: 1000, first: 1}};
    const came = run(village(stools), 5), late = run(village(merge(stools, {cart: {hold: 5}})), 5);
    const asking = e => plans(e, 'wend').filter(p => /^(borrow|hire|beg)/.test(p)).length;
    assert.equal(asking(came), 0); assert.ok(asking(late) > 0, plans(late, 'wend').join());
    assert.deepEqual(plans(came, 'hesk')[0], plans(late, 'hesk')[0]);
});

test('8. a hurt watch: nobody sits in the neighbour’s doorway, and the thief likes his chances better', () => {
    const well = run(village(HUNGRY), 1.8), hurt = run(village({...HUNGRY, hurt: ['harl']}), 1.8);     // later, somebody sees the leg and dresses it
    assert.ok(did(well, 'harl', 'plan', 'guard').length > 0); assert.equal(did(hurt, 'harl', 'plan', 'guard').length, 0);
    const odds = x => quotesFor(run(x, 0.55), 'gray').find(q => q.way === 'steal' && q.h === 'hesk').p;
    assert.ok(odds(village({...HUNGRY, hurt: ['harl']})) > odds(village(HUNGRY)), 'he has seen her limp');
    assert.deepEqual(plans(well, 'dunstan')[0], plans(hurt, 'dunstan')[0]);
});

test('9. word and company: a raid needs somebody told and somebody willing', () => {
    const both = run(village(HUNGRY), 1), untold = run(village({...HUNGRY, word: []}), 1), friendless = run(village({...HUNGRY, ties: [...HUNGRY.ties, ['gray', 'wend', -6, 1, OLD]]}), 1);
    assert.equal(did(both, 'wend', 'done', 'raid').length, 1);
    assert.equal(log(untold).filter(r => ['raid', 'steal'].includes(r.way)).length, 0, 'nobody goes for bread they never heard of');
    assert.equal(did(friendless, 'wend', 'done', 'raid').length, 0);
    assert.equal(did(both, 'harl', 'refuse').find(r => r.kind === 'raid').why, 'wrong');
    assert.ok(did(both, 'hesk', 'plan', 'guard').length, 'the one who refused told the one it was aimed at');
});

test('a full barn nobody knows about draws nobody for 120 days', () => {
    const e = run(village({houses: {player: {goods: {grain: 5000, bread: 200, flour: 900}}}}), 120), q = e.world.holders['h.player'].quantities;
    assert.deepEqual([q['stock:grain'], q['stock:bread'], q['stock:flour']], [5000, 200, 900]);
    for (const p of ['dunstan', 'red', 'gray', 'hesk', 'wend', 'harl', 'corrie']) assert.ok(!Object.keys(e.world.holders[p].state[P].b).some(k => k.startsWith('player:')), `${p} has heard`);
    assert.ok(!log(e).some(r => r.o?.h === 'player'));
    assert.equal(waiting(e).filter(w => ['raid', 'steal'].includes(w.kind)).length, 0);
});

test('the player is never moved by the laws: no plan, no step, no word said for them', () => {
    const e = run(village({...HUNGRY, hurt: ['harl']}), 6), me = e.world.holders.player;
    assert.equal(did(e, 'player').length, 0); assert.equal(me.state[P].plan, null); assert.equal(me.place, 'holding');
});

// ---- the player's door ----

const YARD = merge(HUNGRY, {houses: {hesk: {goods: {bread: 2}}, player: {goods: {bread: 30}}}, word: [['gray', 'player', 'bread', 30, 'harl', 'harl'], ['wend', 'player', 'bread', 30, 'harl', 'harl']],
    ties: [...HUNGRY.ties, ['gray', 'player', -5, 0, OLD], ['wend', 'player', -5, 0, OLD]]});
const untilDoor = (e, kind) => { for (let t = 0.25; t < 9; t += 0.05) { e = run(e, t); const w = waiting(e).find(w => w.kind === kind); if (w) return {e, w}; } return {e, w: null}; };

test('a raid at the player’s door waits, takes nothing by itself, and each answer lands differently', t => {
    const {e, w} = untilDoor(village(YARD), 'raid');
    assert.ok(w, 'they came'); t.diagnostic(w.text); t.diagnostic(w.ways.map(x => x.label).join(' / '));
    const bread = x => x.world.holders['h.player'].quantities['stock:bread'];
    assert.equal(bread(e), 30);
    assert.equal(bread(run(e, e.world.clock / DAY + 2)), 30, 'unanswered, they go home with nothing');
    const after = c => applyEngineOps(e, answer(e, w.id, c), 'player'), fed = after('feed'), let_ = after('let'), stood = applyEngineOps(e, answer(e, w.id, 'stand', {arms: 20}), 'player');
    assert.ok(bread(fed) >= 28 && bread(fed) < 30); assert.equal(bread(let_), 30 - w.n); assert.equal(bread(stood), 30);
    const like = x => x.world.holders[w.by].state[P].ties.player.l;
    assert.ok(like(fed) > like(let_)); assert.ok(!waiting(fed).some(x => x.id === w.id));
    for (const x of [fed, let_, stood]) run(x, x.world.clock / DAY + 1);
    assert.throws(() => answer(fed, w.id, 'feed'));
});

test('someone asks at the door, is lent to, and it becomes a promise', () => {
    const {e, w} = untilDoor(village(merge(WEND, {houses: {player: {goods: {bread: 30}}}, word: [['wend', 'player', 'bread', 30, 'harl', 'harl']], ties: [['wend', 'player', 4, 4, 'a kindness']]})), 'borrow');
    assert.ok(w); assert.match(w.text, /Wend is at the door/);
    const lent = applyEngineOps(e, answer(e, w.id, 'yes'), 'player');
    assert.ok(lent.world.holders['v.promises'].state[P].list.some(p => p.by === 'wend' && p.to === 'player' && p.n === w.n));
});

test('the player can feed, tell, hire and raid, and is judged for it like anyone else', () => {
    let e = run(village(merge(WEND, {houses: {player: {goods: {bread: 30}}}})), 0.5);
    const does = (x, a) => applyEngineOps(x, playerDoes(x, a), 'player'), like = (x, p) => x.world.holders[p].state[P].ties.player?.l ?? 0;
    assert.ok(like(does(e, {do: 'give', to: 'wend', g: 'bread', n: 3}), 'wend') >= like(e, 'wend'));
    const raid = does(e, {do: 'raid', to: 'hesk', g: 'bread', n: 2, arms: 20}); run(raid, 2);
    assert.ok(log(raid).some(r => r.by === 'player' && r.way === 'raid'));
    assert.ok(quotesFor(e).every(q => 'score' in q), 'the player weighs ways through the same quote');
});

// ---- reading it back ----

test('every commitment names the belief it rests on, and why() can say it', () => {
    const e = run(village(HUNGRY), 3);
    for (const r of log(e).filter(r => ['raid', 'steal'].includes(r.way) && r.k === 'plan')) {
        assert.ok(r.word.length, `${r.by} ${r.way} rests on nothing`); assert.ok(r.word[0].from);
        const said = why(e, r.id); assert.match(said, /had told|had seen/); assert.doesNotMatch(said, /undefined|null|NaN|—/);
    }
    const talk = ['lane', 'elder', 'mill', 'shop', 'gate', 'workshop'].flatMap(p => overheard(e, p, {since: 5 * DAY}));
    assert.ok(talk.length >= 5); for (const r of talk) assert.doesNotMatch(r.text, /undefined|null|NaN|—|  /);
});

test('a month reads as different events in clean sentences', t => {
    for (const root of [7, 2, 5]) {
        const e = run(village({}, root), 28), rows = chronicle(e);
        assert.ok(rows.length >= 5, `root ${root}: ${rows.length}`);
        assert.ok(new Set(rows.map(r => r.text)).size === rows.length);
        assert.ok(new Set(log(e).filter(r => r.k === 'done').map(r => r.way)).size >= 6, 'at least six kinds of thing got done');
        for (const r of rows) assert.doesNotMatch(r.text, /undefined|null|NaN|—|\bthey was\b|  |\.\./i, r.text);
        if (root === 7) for (const r of rows) t.diagnostic(r.text);
    }
});
