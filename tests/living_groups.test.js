// Groups on their own: a small stand-in for the people pack answers whatever it is asked, so each law of a group can be
// put to the test in milliseconds. tests/living_groups_village.test.js runs the same pack among the real people.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../src/engine_world.js';
import {createGroupsPack, withGroupRecord} from '../src/living_village/groups.js';
import {answerGroup, groupWaiting, playerGroup} from '../src/living_village/groups_play.js';
import {chronicle, known, overheard, reputation, why} from '../src/living_village/groups_say.js';

const DAY = 1440, V = 'v.people', GOODS = ['bread', 'flour', 'grain', 'coin'];
const tr = {honest: 6, bold: 5, proud: 5, warm: 6, mouth: 6, thrift: 5, craft: 5, spite: 5};
/** Everybody lives in one square, comes when called, sits up when asked, and says yes unless `mind` says otherwise. */
function stub(mind) {
    return {id: V, revision: 0, quantities: [], publishes: ['group.answer', 'plan.made', 'plan.done', 'word.told'], hears: ['group.ask', 'group.duty', 'group.sworn', 'goods.moved', 'word.seen'], reads: ['stock'], writes: [],
        reactors: [{id: 'answer', on: ['group.ask'], appliesTo: h => h.tags.includes('v.person'), react: (v, id, {detail: a}) => {
            if (a.to !== id) return []; const r = mind(id, a, v) ?? 5, n = typeof r === 'number' ? {v: r} : r;
            return [{op: 'publish', kind: 'group.answer', place: v.placeOf(id), by: id, detail: {ask: a.id, who: id, whole: n.v, days: 20, pro: n.v > 0 ? ['food', n.v] : null, con: n.v > 0 ? null : ['wrong', n.v], ...n}}];
        }}, {id: 'sit', on: ['group.duty'], appliesTo: h => h.tags.includes('v.person'), react: (v, id, {detail: d}) => d.to === id && d.way === 'toil' ? [{op: 'publish', kind: 'word.seen', place: v.placeOf(id), by: id, detail: {deed: {id: `dt${v.clock}${id}`, k: 'helped', by: id, to: d.x}}}] : d.to !== id || d.way !== 'guard' ? [] : [
            {op: 'publish', kind: 'plan.made', place: v.placeOf(id), by: id, detail: {id: `n${v.clock}${id}`, way: 'guard', at: d.h, with: []}}, {op: 'publish', kind: 'plan.done', place: v.placeOf(id), by: id, detail: {id: `n${v.clock}${id}`, way: 'guard', good: true}}]},
        {id: 'sworn', on: ['group.sworn'], appliesTo: h => h.tags.includes('v.person'), react: (v, id, {detail: d}) => d.to !== id ? [] : [{op: 'state', holder: id, value: {...v.state(id), sworn: [...(v.state(id).sworn ?? []), d]}}]}]};
}
const FOLK = {ada: {mouth: 9}, bren: {}, cole: {mouth: 4}, dot: {}, ed: {}};
function square({goods = {}, folk = FOLK, keeps = {}, ovens = null, mind = () => 5} = {}) {
    const names = [...Object.keys(folk), 'player'], thing = (id, tag, state, quantities = {}) => ({id, kind: 'thing', place: 'square', tags: [tag], quantities, state: {[V]: state}});
    const holders = [{id: 'square', kind: 'place', tags: ['v.place'], state: {[V]: {name: 'the well'}}}, thing('v.annals', 'v.record', {}), thing('field.crop', 'v.field', {}, {'stock:grain': 100}), thing('wheel', 'v.tool', {}, {condition: 10})];
    for (const p of names) {
        const has = {bread: 9, flour: 0, grain: 0, coin: 100, ...goods[p]};
        holders.push({id: p, kind: 'body', place: 'square', tags: ['person', 'v.person'], quantities: {}, state: {[V]: {id: p, h: p, name: p === 'player' ? 'you' : p[0].toUpperCase() + p.slice(1), they: p === 'player' ? ['you', 'you', 'your'] : ['she', 'her', 'her'], keeps: p === 'player' ? 'player' : keeps[p] ?? 'day', tr: {...tr, ...folk[p]}}}});
        holders.push(thing(`h.${p}`, 'v.house', {id: p, name: p === 'player' ? 'you' : p[0].toUpperCase() + p.slice(1), at: 'square', members: [p], mouths: p === 'player' ? 0 : 1, loaf: 5, oven: !ovens || ovens.includes(p), player: p === 'player', works: []}, Object.fromEntries(GOODS.map(g => [`stock:${g}`, has[g]]))));
    }
    const packs = [stub(mind), createGroupsPack()], cfg = {ownPacks: packs, packs: packs.map(p => p.id)};
    let e = createEngineWorld({...cfg, ...withGroupRecord({clock: 0, holders})}), n = 0;
    const w = {cfg, get e() { return e; }, set e(x) { e = x; }, to(day) { e = advanceEngineWorld(e, Math.round(day * DAY)).engine; return w; },
        did(k, by, to, more = {}) { e = applyEngineOps(e, [{op: 'publish', kind: 'word.seen', place: 'square', by: by ?? 'v', detail: {deed: {id: `d${++n}`, k, by, to, ...more}}}], 'test'); return `d${n}`; },
        act(a) { e = applyEngineOps(e, playerGroup(e, a), 'player'); return w.to((e.world.clock + 4) / DAY); },
        reply(id, c) { e = applyEngineOps(e, answerGroup(e, id, c), 'player'); return w; },
        S: () => e.world.holders['v.groups'].state['v.groups'], log: k => e.world.holders['v.groups.told'].state['v.groups'].list.filter(r => !k || r.k === k),
        group: () => w.S().list[0], has: (h, g) => e.world.holders[h].quantities[`stock:${g}`], total: g => Object.values(e.world.holders).reduce((s, h) => s + (h.quantities[`stock:${g}`] ?? 0), 0), set(h, g, k) { e = applyEngineOps(e, [{op: 'set', holder: `h.${h}`, quantity: `stock:${g}`, amount: k}], 'test'); return w; }};
    return w;
}
const FULL = {}, HARD = {bren: {bread: 0}, cole: {bread: 0}};
/** Three people who have been helping one another out, with two of them going without. */
function lean(opt = {}) { const w = square({goods: HARD, ...opt}); if ((opt.goods ?? HARD) !== FULL) w.to(1.2).did('hungry', 'bren'); w.to(1.3).did('gave', 'ada', 'bren', {g: 'bread', n: 2}); w.to(2.3).did('gave', 'ada', 'cole', {g: 'bread', n: 2}); w.did('gave', 'ada', 'cole', {g: 'bread', n: 1}); w.to(3.3).did('gave', 'dot', 'bren', {g: 'bread', n: 2}); return w; }
function robbed(opt = {}) { const w = square({goods: {dot: {coin: 5}}, ...opt}); w.to(1.3).did('missing', null, 'bren', {g: 'bread', n: 3}); w.did('warned', 'ada', 'bren'); w.to(2.3).did('missing', null, 'bren', {g: 'bread', n: 2}); w.did('stood', 'dot', 'bren'); return w; }

/** One small village for each way in: what people did, and what came of it. The same deeds with another cast give the second. */
const day = (w, d, ...a) => w.to(d + 0.3).did(...a);
const WAYS_IN = {
    pot: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d]), goods: {[b]: {bread: 0}, [c]: {bread: 0}}}); day(w, 1, 'gave', a, b, {g: 'bread', n: 2}); day(w, 2, 'gave', a, c, {g: 'bread', n: 1}); w.did('gave', d, b, {g: 'bread', n: 1}); day(w, 3, 'gave', a, b, {g: 'bread', n: 1}); return w; },
    tab: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d]), goods: {[b]: {bread: 0}, [c]: {bread: 1}}}); day(w, 1, 'lent', a, b, {g: 'bread', n: 3}); day(w, 2, 'lent', d, c, {g: 'bread', n: 2}); w.did('lent', a, c, {g: 'bread', n: 1}); day(w, 3, 'lent', d, b, {g: 'bread', n: 2}); return w; },
    turns: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d]), goods: {[b]: {bread: 0}}}); day(w, 1, 'helped', a, b); w.did('hungry', b); day(w, 2, 'helped', b, c); w.did('helped', c, a); day(w, 3, 'helped', d, b); return w; },
    oven: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d]), ovens: [a], goods: {[a]: {bread: 20, flour: 60}, [b]: {bread: 0, flour: 30}, [c]: {bread: 1, grain: 60}}}); day(w, 1, 'pooled', b, a); day(w, 2, 'pooled', c, a); w.did('pooled', b, a); day(w, 3, 'pooled', d, a); return w; },
    watch: ([a, b, c]) => { const w = square({folk: cast([a, b, c])}); day(w, 1, 'missing', null, b, {g: 'bread', n: 3}); w.did('warned', a, b); day(w, 2, 'missing', null, b, {g: 'bread', n: 2}); w.did('stood', c, b); return w; },
    claim: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d])}); day(w, 1, 'warned', a, b); day(w, 2, 'raided', d, b, {g: 'bread', n: 6}); w.did('warned', c, b); day(w, 3, 'raided', d, b, {g: 'bread', n: 5}); return w; },
    shun: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d])}); for (const [i, p] of [a, b, c].entries()) day(w, i + 1, 'refused', d, p); return w; },
    bargain: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d])}); for (const i of [1, 2, 3]) day(w, i, 'dear', d, null, {g: 'bread', n: 36 + 3 * i}); return w; },
    take: ([a, b, c, d]) => { const w = square({folk: cast([a, b, c, d]), goods: {[a]: {bread: 0}, [b]: {bread: 0}}}); day(w, 1, 'raided', a, d, {g: 'bread', n: 6, with: [b]}); return w; },
    omen: ([a, b, c]) => { const w = square({folk: cast([a, b, c]), goods: {[b]: {bread: 0}, [c]: {bread: 0}}}); for (const d of [2, 12]) { day(w, d, 'stalled', null, null); day(w, d + 1, 'gave', a, c, {g: 'bread', n: 1}); w.e = applyEngineOps(w.e, [{op: 'add', holder: 'wheel', quantity: 'condition', amount: 30}], 'mended'); w.to(d + 3); } return w; }};
const cast = ps => Object.fromEntries(ps.map((p, i) => [p, {mouth: 9 - 2 * i, bold: 4 + i}])), CASTS = [['ada', 'bren', 'cole', 'dot'], ['fern', 'gil', 'hob', 'ivy']];

test('ten ways in, one rule: what they had been doing for each other, or had done to them, decides what they go on to do', () => {
    for (const [kind, make] of Object.entries(WAYS_IN)) { const w = make(CASTS[0]).to(kind === 'omen' ? 17 : 6.6), n = w.log('named')[0]; assert.equal(n?.custom, kind, `${kind}: ${w.log().map(r => r.k)}`); }
});

test('with the names hidden, two groups that began for different reasons cannot be mixed up', t => {
    const tales = Object.entries(WAYS_IN).flatMap(([kind, make]) => CASTS.map(ps => { const w = make(ps).to(kind === 'omen' ? 34 : 24), text = chronicle(w.e)[0].text, names = w.S().list.concat(w.S().past).flatMap(g => g.names.map(n => n.words));
        const hidden = [...names, ...ps.map(p => p[0].toUpperCase() + p.slice(1))].sort((a, b) => b.length - a.length).reduce((s, n) => s.replaceAll(n[0].toUpperCase() + n.slice(1), 'X').replaceAll(n, 'X'), text).replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|\w+ty(-\w+)?|\d+|\w+th|first|second|third|next)\b/g, '#').replace(/X’s?/g, 'X').replace(/X(, X)*( and X)?/g, 'X');
        return {kind, text, lines: hidden.split(/(?<=[.:]) /).map(s => s.replace(/^(On the # day|# days later|The # day|By the # day) /, '').toLowerCase()).filter(s => s.split(' ').length > 4), words: new Set(hidden.toLowerCase().match(/[a-z’]{4,}/g))}; }));
    const alike = (a, b) => [...a.words].filter(w => b.words.has(w)).length / new Set([...a.words, ...b.words]).size; let worst = 0;
    for (const a of tales) { const rest = tales.filter(b => b !== a).sort((x, y) => alike(a, y) - alike(a, x)); assert.equal(rest[0].kind, a.kind, `${a.kind} reads like ${rest[0].kind}:\n${a.text}\n${rest[0].text}`);
        for (const b of rest.filter(b => b.kind !== a.kind)) { worst = Math.max(worst, alike(a, b)); assert.deepEqual(a.lines.filter(l => b.lines.includes(l)), [], `${a.kind} and ${b.kind} share a sentence`); } }
    t.diagnostic(`no sentence in common between kinds; the two most alike share ${Math.round(100 * worst)}% of their words`);
});

test('nothing forms without a cause: no shared acts, no need, two people, or nobody who would', () => {
    assert.equal(square().to(20).S().list.length, 0);
    assert.equal(lean({goods: FULL}).to(12).S().list.length, 0, 'the same kindnesses among people with full larders are only manners');
    const two = square({goods: HARD}); for (const d of [1, 2, 3, 4]) two.to(d + 0.3).did('gave', 'ada', 'bren', {g: 'bread', n: 1}); assert.equal(two.to(9).S().list.length, 0);
    assert.equal(lean({mind: () => -5}).to(12).S().list.length, 0); assert.equal(lean({mind: (p, a) => a.what === 'start' && p === 'ada' ? 5 : -5}).to(14).S().ideas.length, 0, 'and one person’s idea is dropped');
});

test('it has a name from its cause, a real box, a deed people saw and members with reasons of their own', () => {
    const w = lean().to(5), g = w.group(), e = w.log('named')[0]; assert.equal(g.meet.place, 'square'); assert.ok(Object.keys(g.stakes).length >= 3); assert.equal(w.S().seen[e.deed].k, 'done');
    w.to(9); const box = w.e.world.holders[w.group().box]; assert.equal(box.place, 'square'); assert.ok(w.log('shared').some(r => r.took.some(([p]) => p === 'bren' || p === 'cole')));
    assert.match(chronicle(w.e)[0].text, /Ada had given Cole bread twice/); assert.ok(chronicle(w.e)[0].text.includes(g.name.words)); assert.match(why(w.e, e.id), /put a box down/); assert.equal(why(w.e, 'ge999'), null);
    assert.ok(reputation(w.e, g.id).some(r => r.heard), 'somebody outside has seen or heard of it');
});

test('no group outlives its reasons: when fewer than two still want it, it ends at that meeting and the box is shared out', () => {
    let done = false; const w = lean({mind: () => done ? -5 : 5}).to(9), all = GOODS.map(g => w.total(g)); assert.ok(w.group()); done = true; w.to(17);
    assert.equal(w.S().list.length, 0); assert.equal(w.S().past.length >= 1, true); assert.equal(Object.keys(w.e.world.holders).some(id => id.startsWith('box.')), false); assert.deepEqual(GOODS.map(g => w.total(g)), all);
    const fed = lean().to(6); for (const p of Object.keys(FOLK)) fed.set(p, 'bread', 4); fed.to(26); assert.equal(fed.S().list.some(g => g.customs.some(c => c.k === 'pot') && !g.customs.some(c => c.k === 'supper')), false, 'a pool nobody needs stops, or has turned into something else');
});

test('drift: the pool turns to suppers when the lean time ends, and the watch starts to charge', () => {
    const w = lean().to(6); for (const p of Object.keys(FOLK)) w.set(p, 'bread', 12); w.to(20); assert.ok(w.log('custom').some(r => r.c === 'supper')); assert.ok(w.log('supper').length > 1);
    const guard = robbed().to(14), levy = guard.log('custom').find(r => r.c === 'levy'); assert.ok(levy, guard.log().map(r => r.k).join()); assert.equal(levy.x, 'bren'); assert.ok(guard.to(26).log('paid').length); assert.ok(guard.has('h.bren', 'coin') < 100);
});

test('a split: those who cannot stand a change walk out together and go on in the old way', () => {
    const w = robbed({mind: (p, a) => a.what === 'vote' && ['bren', 'cole', 'ed'].includes(p) ? {v: -20, whole: -9} : 5}); w.did('missing', null, 'cole', {g: 'bread', n: 1}); w.did('missing', null, 'ed', {g: 'bread', n: 1}); w.to(16);
    const s = w.log('split')[0], v = w.log('voted down').some(r => r.c === 'levy'); assert.ok(s || v);
    if (s) { const [a, b] = w.S().list; assert.ok(!a.customs.some(c => c.k === 'levy') !== !b.customs.some(c => c.k === 'levy')); assert.equal(Object.keys(a.stakes).some(p => b.stakes[p]), false); }
});

test('a betrayal makes a rule: the box comes up short, whoever minded it is blamed, and they count aloud from then on', () => {
    const w = lean({mind: (p, a) => a.what === 'dip' ? 5 : a.what === 'vote' ? -5 : 5, goods: {bren: {bread: 0}, cole: {bread: 0}}}).to(5), g = w.group(); w.to(7);
    w.e = applyEngineOps(w.e, playerGroup(w.e, {do: 'put', id: g.id, g: 'bread', n: 6}), 'player'); w.to(7.1); assert.ok(w.has(g.box ?? w.group().box, 'bread') >= 6);
    const keeper = w.group().keeper; w.e = applyEngineOps(w.e, playerGroup(w.e, {do: 'take', id: g.id, g: 'bread', n: 4}), 'player'); assert.equal(w.log('robbed').length, 1); void keeper;
    const night = lean().to(7); const h = night.group(); night.to(7.95); night.e = applyEngineOps(night.e, playerGroup(night.e, {do: 'put', id: h.id, g: 'bread', n: 6}), 'player'); night.e = applyEngineOps(night.e, playerGroup(night.e, {do: 'take', id: h.id, g: 'bread', n: 5}), 'player');
    const minded = night.group().keeper; night.to(12); assert.equal(night.log('found out')[0].by, minded, 'nobody saw the player'); assert.ok(night.group().customs.some(c => c.k === 'rule')); assert.notEqual(night.group().keeper, minded);
    assert.equal(chronicle(night.e, 0, Infinity, {knows: 'player'}).some(p => p.text.includes('You took')), false);
});

test('the player: asked in, refusing, joining, putting something to them, being followed, leaving', () => {
    const mk = () => { const w = lean(); w.did('gave', 'player', 'bren', {g: 'bread', n: 2}); return w.to(5); };
    const w = mk(), ask = groupWaiting(w.e).find(r => r.kind === 'join'); assert.ok(ask); assert.match(ask.text, /put in what you can/); assert.equal(w.group().stakes.player, undefined, 'nobody joins them while they think about it');
    const no = mk().reply(ask.id, 'no'); assert.equal(no.to(12).group().stakes.player, undefined);
    const yes = mk().reply(ask.id, 'yes'); assert.ok(yes.to(5.2).group().stakes.player); assert.ok(known(yes.e).find(g => g.in).text.includes('you'));
    yes.to(6.6); for (let i = 0; i < 8; i++) yes.act({do: 'put', id: yes.group().id, g: 'bread', n: 1}); yes.to(13); assert.equal(yes.group().lead, 'player', JSON.stringify(yes.group().follow));
    yes.act({do: 'leave', id: yes.group().id}); assert.equal(yes.group().stakes.player, undefined); assert.equal(yes.group().lead, null);
    const face = lean().to(6.5); face.act({do: 'join', id: face.group().id, to: Object.keys(face.group().stakes)[0]}); assert.ok(face.group().stakes.player);
    const shut = lean({mind: (p, a) => a.what === 'let in' ? -4 : 5}).to(6.5); shut.act({do: 'join', id: shut.group().id, to: Object.keys(shut.group().stakes)[0]}); assert.equal(shut.group().stakes.player, undefined);
});

test('they come to the player too: asked for it back, the player gives it or keeps it, and keeping it is remembered', () => {
    const mk = () => { const w = square({goods: {player: {bread: 9}}}); day(w, 1, 'warned', 'ada', 'bren'); day(w, 2, 'raided', 'player', 'bren', {g: 'bread', n: 5}); w.did('warned', 'cole', 'bren'); for (let d = 3; d < 8 && !groupWaiting(w.e).some(r => r.kind === 'claim'); d += 0.25) w.to(d); return w; };
    const w = mk(), ask = groupWaiting(w.e).find(r => r.kind === 'claim'); assert.match(ask.text, /They want back five loaves for Bren/); const had = w.has('h.player', 'bread');
    assert.equal(mk().to(12).has('h.player', 'bread'), had, 'nothing is taken while they wait'); w.reply(ask.id, 'yes'); assert.equal(w.has('h.player', 'bread'), had - 5); assert.equal(w.to(12).S().list.some(g => g.kind === 'claim'), false);
    const no = mk(); for (let d = 8; d < 20; d += 0.25) { const q = groupWaiting(no.e).find(r => r.kind === 'claim'); if (q) no.reply(q.id, 'no'); no.to(d); } assert.ok(no.log('named').some(r => r.kd === 'shun' && r.x === 'player'), no.log().map(r => r.k).join());
});

test('the player breaks one by its people, its goods or its name, never by a number', () => {
    const w = lean({goods: {...HARD, player: {coin: 300}}}).to(6.5), g = w.group(), n = Object.keys(g.stakes).length, before = w.total('coin');
    for (const p of Object.keys(g.stakes)) if (w.group()) w.act({do: 'offer', id: g.id, to: p, n: 50}); assert.equal(w.S().list.length, 0, `${n} people walked away`); assert.equal(w.total('coin'), before); assert.equal(w.S().past.at(-1).ended.why.why.k, 'bought');
    const firm = lean({goods: {...HARD, player: {coin: 300}}, mind: (p, a) => a.what === 'offer' ? -3 : 5}).to(6.5), h = firm.group(); firm.act({do: 'offer', id: h.id, to: Object.keys(h.stakes)[0], n: 50}); assert.equal(firm.has('h.player', 'coin'), 300); assert.ok(firm.group());
});

test('telling: only what the player knows, and only to somebody who is there', () => {
    const w = robbed({mind: (p, a) => p === 'ed' && ['start', 'join'].includes(a.what) ? -5 : 5}).to(18.6), g = w.group(), e = w.log('custom').find(r => r.c === 'levy'); assert.ok(e);
    assert.throws(() => playerGroup(w.e, {do: 'tell', id: g.id, to: 'ed', about: e.id}), /not heard that yourself/);
    w.act({do: 'join', id: g.id, to: Object.keys(g.stakes)[0]}); w.act({do: 'tell', id: g.id, to: 'ed', about: e.id}); assert.equal(reputation(w.e, g.id).find(r => r.who === 'ed').thinks, 'does not know what to think', 'one good word and one bad one');
    assert.ok(w.e.world.holders.ed.state[V].sworn.some(s => s.l < 0));
});

test('one jump is many steps, through a save and a restore; goods conserve on the way', () => {
    const run = step => { const w = robbed(); for (const d of [3.4, 3.5]) w.to(d).did('gave', 'ada', 'cole', {g: 'bread', n: 1}); const start = GOODS.map(g => w.total(g)); for (let t = w.e.world.clock; t < 24 * DAY;) { t = Math.min(24 * DAY, t + step); w.e = advanceEngineWorld(w.e, t).engine; if (step === DAY) w.e = restoreEngineWorld(JSON.parse(JSON.stringify(serializeEngineWorld(w.e))), w.cfg); } assert.deepEqual(GOODS.map(g => w.total(g)), start); return JSON.stringify(serializeEngineWorld(w.e)); };
    const jump = run(30 * DAY); assert.equal(run(DAY), jump); assert.equal(run(7), jump);
});

test('a save carries its own numbers, and strangers in it are left alone', () => {
    const w = robbed({goods: {dot: {coin: 5}, bren: {coin: 500}}}).to(16), raw = JSON.parse(JSON.stringify(serializeEngineWorld(w.e))), S = raw.world.holders['v.groups'].state['v.groups'], c = S.list[0].customs.find(c => c.k === 'levy'); c.n = 7; S.whatever = {kept: true};
    raw.world.holders['v.groups'].state['v.other'] = 1; w.e = restoreEngineWorld(raw, w.cfg); w.to(32); assert.ok(w.log('paid').some(r => r.asked === 7)); assert.deepEqual(w.S().whatever, {kept: true}); assert.equal(w.e.world.holders['v.groups'].state['v.other'], 1);
});

test('the laws name nobody and use no arithmetic that differs between browsers', () => {
    for (const f of ['groups.js', 'groups_ways.js', 'groups_say.js', 'groups_play.js', 'groups_people.js']) { const text = readFileSync(new URL(`../src/living_village/${f}`, import.meta.url), 'utf8');
        assert.doesNotMatch(text, /Math\.(exp|log|pow|sin|cos|random)|Date\.now|—/, f); assert.doesNotMatch(text, /Dunstan|Pennick|\bRed\b|\bGray\b|Hesk|Wend|Harl|Corrie/, `${f} names someone`); }
    assert.doesNotMatch(readFileSync(new URL('../src/living_village/groups.js', import.meta.url), 'utf8'), /from '\.\/(people|plans|matter|spells|brews)/, 'packs do not import each other');
    assert.equal(overheard(lean().to(4.52).e, 'square', {since: 9999}).length > 0, true);
});
