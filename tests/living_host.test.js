// The living Village's host: enrolment, time, saves, goods across the pack, and what waits while the player cannot answer.
// A small stand-in for the game keeps the native side of every plan, so both sides of each trade can be counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {domainRegistry} from '../src/domain_registry.js';
import {DAY, PACKS, stock} from '../src/living_village/vocabulary.js';
import {blocked as blockedNow, advanceTo, amountIn, bring, callsNow, change, configureLivingVillage, dunstan, enrol, packText, packVillage, readEngine, unpackVillage, villageNow} from '../src/living_village/host.js';
import {callsHere, cardWays, folkNow, placeNow, villageAct, villageDigestRows} from '../src/living_village/view.js';
import {handsAct, handsView, lessonFrom, readBack} from '../src/living_village/view_hands.js';
import {potView, pressPot} from '../src/living_village/view_pot.js';
import {waiting} from '../src/living_village/people.js';
import {applyEngineOps} from '../src/engine_world.js';
import {landState, skyAt} from '../src/living_village/host_sky.js';
import {isRainingOnDay} from '../src/weather_calendar.js';
import {SCENE} from '../src/living_village/scene.js';

const P = PACKS.people, GOODS = ['bread', 'flour', 'grain', 'coin'];
const domain = domainRegistry.list().find(d => d.id === 'living_village');
const morning = {clock: 0, minuteOfDay: 480, root: 12345};
const key = id => JSON.stringify({id});
const person = (v, id) => v.engine.world.holders[id].state[P];
const isPerson = h => h.tags.includes('v.person');
const everything = (v, good) => Object.values(v.engine.world.holders).reduce((n, h) => n + (h.quantities[stock(good)] ?? 0), 0);
const booked = (v, good) => {
    const b = person(v, 'v.books'), sum = side => Object.values(side).reduce((n, row) => n + (row[good] ?? 0), 0);
    return sum(b.in) - sum(b.out);
};
const same = (a, b) => assert.equal(packVillage(a).engine, packVillage(b).engine);

/** The native side: a pack, a purse, a clock, a place. `write` false makes the next save fail. */
function game({inventory = {}, money = 500, place = 'Village', clock = 0} = {}) {
    const g = {inventory, money, place, world: 'base.frontier', clock, write: true, logs: [], neighbors: null};
    g.at = (at = g.clock) => { const m = 480 + at, d = Math.floor(m / DAY); return {year: 999 + Math.floor((3 + Math.floor(d / 30)) / 12), month: (3 + Math.floor(d / 30)) % 12 + 1, day: 1 + d % 30, hour: Math.floor(m % DAY / 60), minute: m % 60, day_count: 1 + Math.floor(m / DAY)}; };
    g.commit = plan => {
        domain.stage(plan);
        if (!g.write) throw Error('The save did not go through.');
        g.inventory = plan.gameplay.player.inventory; g.money = plan.external.money; g.clock = plan.state.clock;
        plan.absorbPublish?.();
        return plan;
    };
    g.plan = (minutes = 0) => ({state: {clock: g.clock + minutes, rng: 9, actors: {player: {worldId: g.world}}}, external: {money: g.money},
        gameplay: {player: {inventory: structuredClone(g.inventory)}}, ...(minutes ? {calendar: g.at(g.clock + minutes)} : {})});
    g.pass = minutes => g.commit(g.plan(minutes));
    g.has = id => g.inventory[key(id)] ?? 0;
    domain.load(null);
    configureLivingVillage({plan: minutes => g.plan(minutes), commit: g.commit, writable: () => true, idle: () => true, location: () => g.place, world: () => g.world,
        root: () => ({clock: g.clock}), calendar: () => g.at(), localLife: () => ({neighbors: g.neighbors}), logMessage: t => g.logs.push(t), assertSpend: () => {},
        templates: Object.fromEntries(['Stale bread', 'Fresh bread', 'Flour', 'Courtyard grain', 'Rough wood log'].map(id => [id, {getInventoryKey: () => key(id)}])),
        actor: () => ({money: g.money, getItems: () => Object.fromEntries(Object.entries(g.inventory).map(([k, count]) => [k, {count}])), getFullStats: () => ({strength: 10})})});
    return g;
}

/** Everything on offer to the player just now: with each person here, and at the barn. */
const offered = () => { const c = cardWays(Object.values(folkNow()).filter(r => r.here).map(r => r.id)); return [...c.ways, ...c.dark, ...(placeNow().barn?.ways ?? [])]; };

test('a Village begins on the day the life has reached, one day into its own affairs', () => {
    const start = {clock: 40 * DAY, minuteOfDay: 14 * 60}, v = enrol({...start, root: 1}), w = v.engine.world;
    assert.equal(w.clock % DAY, 14 * 60);
    // Its own count of days runs one ahead: they have had one morning already, so they are met in the middle of something.
    assert.equal(Math.floor(w.clock / DAY), 41);
    assert.ok(person(v, 'v.annals').list.length > 0 && person(v, 'v.annals').list.every(e => e.at >= 40 * DAY));
    assert.equal(person(v, 'v.scene').cart.next, 40 + SCENE.cart.first, 'the first cart is still days off');
    const next = advanceTo(v, w.clock + 3 * DAY);
    assert.ok(Object.values(person(next, 'red').b).every(r => r.at >= 40 * DAY));
    assert.notEqual(packVillage(next).engine, packVillage(advanceTo(enrol({...start, root: 2}), w.clock + 3 * DAY)).engine, 'two lives do not share one Village');
});

test('minute by minute, day by day and in one jump come to the same Village', () => {
    const from = enrol(morning), end = 480 + 9 * DAY, jump = advanceTo(from, end);
    let days = from, live = from;
    for (let d = 1; d <= 9; d++) days = advanceTo(days, 480 + d * DAY);
    for (let m = 481; m <= end; m++) if (m >= live.due) live = advanceTo(live, m);
    live = advanceTo(live, end);
    same(jump, days);
    same(jump, live);
    assert.equal(jump.stale, live.stale);
});

test('the slice comes back as it was, stays small, and one from a newer game is left alone', () => {
    const v = advanceTo(enrol(morning), 480 + 28 * DAY), slice = JSON.parse(JSON.stringify(packVillage(v))), size = JSON.stringify(slice).length;
    assert.ok(size < 60_000, `${size} characters`);
    const back = unpackVillage(slice);
    same(v, back);
    same(advanceTo(v, 480 + 30 * DAY), advanceTo(back, 480 + 30 * DAY));
    const g = game(), newer = {schema: 9, engine: 'x', more: 1}, loud = console.error;
    console.error = () => {};
    try { domain.load(newer); } finally { console.error = loud; }
    g.pass(60);
    assert.equal(villageNow(), null);
    assert.deepEqual(domain.save(), newer, 'written back untouched');
    assert.equal(folkNow(), null);
});

test('an old save with no Village enrols on its first minute, and a new life starts clean', () => {
    const g = game({clock: 12 * DAY});
    assert.equal(domain.save(), undefined);
    g.pass(1);
    assert.equal(Math.floor(villageNow().engine.world.clock / DAY), 13);
    g.pass(2 * DAY);
    assert.ok(domain.save());
    domain.load(domain.initialState());
    assert.equal(villageNow(), null);
    assert.equal(domain.save(), undefined);
});

test('a save that fails leaves the Village, the pack and the purse where they were', () => {
    const g = game({inventory: {[key('Flour')]: 20}});
    g.pass(1);
    const before = villageNow();
    g.write = false;
    assert.throws(() => g.pass(600));
    assert.equal(villageNow(), before);
    assert.throws(() => villageAct('put:flour:20'));
    assert.equal(villageNow(), before);
    assert.equal(g.has('Flour'), 20);
    assert.equal(amountIn(villageNow(), 'player', 'flour'), 0);
    g.write = true;
    g.pass(600);
    villageAct('put:flour:20');
    assert.equal(g.has('Flour'), 0);
    assert.equal(amountIn(villageNow(), 'player', 'flour'), 20);
});

test('goods and coin add up over sixty days, with the player trading in and out', () => {
    const g = game({inventory: {[key('Courtyard grain')]: 80, [key('Stale bread')]: 9}, money: 2000});
    g.pass(1);
    const base = x => everything(villageNow(), x) - booked(villageNow(), x), start = Object.fromEntries(GOODS.map(x => [x, base(x)]));
    const native = () => ({bread: g.has('Stale bread') + g.has('Fresh bread'), flour: g.has('Flour'), grain: g.has('Courtyard grain'), coin: g.money}), first = native();
    let trades = 0;
    for (let d = 0; d < 60; d++) {
        g.place = d % 3 ? 'Village' : 'Eastern mill';
        g.pass(240);
        let ways = offered();
        for (const kind of ['buy', 'sell', 'put', 'give', 'hire', 'out']) {
            const way = ways.find(w => w.id.startsWith(kind) && !w.reason);
            if (way && (d + kind.length) % 2) { villageAct(way.id); trades++; ways = offered(); }
        }
        g.pass(1200);
        for (const x of GOODS) assert.equal(base(x), start[x], `${x} on day ${d}`);
    }
    assert.ok(trades > 30, `${trades} trades`);
    // What the Village booked as coming from or going to the player is what the player's own pack lost or gained.
    const books = person(villageNow(), 'v.books'), last = native();
    for (const x of GOODS) {
        const name = x === 'coin' ? 'your purse' : 'your pack';
        assert.equal((books.in[name]?.[x] ?? 0) - (books.out[name]?.[x] ?? 0), first[x] - last[x], x);
    }
});

test('Dunstan’s shelf is his larder, and he buys only what his purse can pay for', () => {
    const g = game({inventory: {[key('Flour')]: 200}, money: 1000});
    g.pass(1);
    const {trade} = domain.commands, row = (id, count) => ({item_key: key(id), count});
    const quote = more => ({vendorId: 'villageTrader', buy: [], sell: [], buyValue: 0, sellValue: 0, village: {buy: 0, sell: 0}, ...more});
    assert.equal(dunstan.count('Stale bread') + dunstan.count('Fresh bread'), amountIn(villageNow(), 'dunstan', 'bread'));
    const purse = dunstan.purse(), n = dunstan.count('Stale bread'), price = dunstan.unit('Stale bread', 'buy') * n;
    let plan = g.plan();
    trade(plan, quote({buy: [row('Stale bread', n)], buyValue: price, village: {buy: price, sell: 0}}), price);
    g.commit(plan);
    assert.equal(dunstan.count('Stale bread'), 0);
    assert.equal(dunstan.purse(), purse + price);
    assert.throws(() => trade(g.plan(), quote({buy: [row('Stale bread', 1)], buyValue: 18, village: {buy: 18, sell: 0}}), 18), /no longer has/);
    plan = g.plan();
    assert.throws(() => trade(plan, quote({sell: [row('Flour', 200)], sellValue: 1000, village: {buy: 0, sell: 1000}}), 0), /turns out his purse/);
    assert.equal(plan.village, undefined);
});

test('an empty shelf changes what the houses that lived off it do', () => {
    const to = 480 + 6 * DAY, from = advanceTo(enrol(morning), 600);
    const plans = v => person(v, 'v.annals').list.filter(e => e.k === 'plan').map(e => `${e.by} ${e.way} ${e.o.x ?? e.o.h ?? ''}`);
    const bare = {...change(from, T => T.use('dunstan', 'bread', 99, 'your pack')), stale: 0};
    assert.notDeepEqual(plans(advanceTo(bare, to)), plans(advanceTo(from, to)));
});

test('nobody comes to a door that cannot be answered from another world', () => {
    const g = game({money: 0});
    g.pass(1);
    // A hard week, and everyone who is short has seen sixty loaves in the player's barn.
    const hard = change(villageNow(), T => {
        for (const h of ['wend', 'harl', 'dunstan', 'pennicks', 'hesk']) for (const x of GOODS) T.use(h, x, 999, 'lost');
        T.make('player', 'bread', 60, 'your pack');
        for (const x of ['wend', 'harl', 'gray']) {
            const m = T.write(x), row = {n: 60, at: T.clock, from: 'eyes', root: x, sure: 96};
            m.b['player:bread'] = row; m.ties.player = {l: 5, t: 5, why: null}; m.stir.push({key: 'player:bread', was: null, now: 60, from: 'eyes', root: x});
        }
    });
    const c = {world: 'base.frontier', place: 'Village', minuteOfDay: 0, day: 1, neighbors: null, root: 9};
    let callers = 0, home = hard;
    for (let h = 1; h <= 96; h++) { home = bring(home, {...c, clock: 1 + h * 60}); callers = Math.max(callers, waiting(home.engine).length); }
    assert.ok(callers > 0, 'with the player at home somebody comes');
    const gone = {...c, world: 'lotm.tingen', place: 'Elsewhere'};
    let v = bring(hard, {...gone, clock: 2});
    assert.equal(v.away, 1);
    for (let h = 1; h <= 96; h++) { v = bring(v, {...gone, clock: 1 + h * 60}); assert.equal(waiting(v.engine).length, 0); }
    v = bring(v, {...gone, clock: 1 + 6 * DAY});
    assert.ok(v.engine.world.clock > 4 * DAY, 'the Village lived on');
    assert.equal(amountIn(v, 'player', 'bread'), 60, 'and nothing left the barn');
    const back = bring(v, {...c, clock: 2 + 6 * DAY});
    assert.equal(back.away, 0);
    assert.equal(person(back, 'h.player').player, true);
    assert.ok(back.news, 'and there is something to tell');
});

test('what the Village stories settled reaches the people once, and nothing is written back', () => {
    const g = game();
    g.neighbors = {schema: 1, since: 1, told: 1, acts: [], work: null, lessons: {}};
    g.pass(1);
    const liking = () => person(villageNow(), 'wend').ties.player?.l ?? 0, before = liking();
    g.neighbors = {...g.neighbors, acts: [{d: 1, t: 'favor', c: 'wend', gain: 3}]};
    const frozen = JSON.stringify(g.neighbors);
    g.pass(1);
    assert.equal(liking(), before + 3);
    g.pass(1);
    assert.equal(liking(), before + 3);
    assert.equal(JSON.stringify(g.neighbors), frozen);
});

test('grain put by with nobody about draws nobody, and telling one person starts it round', () => {
    const know = tell => {
        const g = game({inventory: {[key('Courtyard grain')]: 400}});
        g.pass(150);
        assert.match(villageAct('put:grain:400'), /Nobody was about/);
        if (tell) villageAct(offered().find(w => w.id.startsWith('show:')).id);
        g.place = 'Forest';
        for (let d = 0; d < 28; d++) g.pass(DAY);
        return Object.values(villageNow().engine.world.holders).filter(h => isPerson(h) && h.id !== 'player' && h.state[P].b['player:grain']?.n).map(h => h.id);
    };
    assert.deepEqual(know(false), [], 'a month of silence');
    assert.ok(know(true).length > 1, 'told once, it goes round');
});

test('a door is answered from the barn first and the pack after, and a way that cannot be paid says so', () => {
    const g = game({inventory: {[key('Stale bread')]: 1}});
    g.pass(1);
    // Wend at the door, asking to borrow three loaves.
    domain.load(packVillage(change(villageNow(), T => {
        const m = T.write('wend'), door = T.edit('door'), id = `w${door.next++}`, want = {days: 3, coin: 9, top: 'food'}, until = T.clock + 700;
        m.plan = {id: 'n9', way: 'borrow', o: {way: 'borrow', x: 'player', g: 'bread', n: 3}, score: 9, rests: [], steps: [{do: 'ask', at: 'holding', t: T.clock}], i: 0, th: 'n9', held: until, door: id, want};
        door.list.push({id, kind: 'borrow', by: 'wend', to: 'player', with: [], h: 'player', g: 'bread', n: 3, at: T.clock, until, plan: 'n9', th: 'n9', want, word: []});
        T.step('wend', 'holding');
    })));
    let door = callsHere().doors[0];
    assert.match(door.ways[0].reason, /only a loaf/);
    assert.equal(door.ways.at(-1).reason, '');
    assert.equal(door.who, 'Wend');
    assert.equal(callsNow(villageNow()).length, 1);
    g.inventory[key('Stale bread')] = 5;
    door = callsHere().doors[0];
    assert.match(villageAct(door.ways[0].id), /You lend Wend three loaves/);
    assert.equal(g.has('Stale bread'), 2);
    assert.match(placeNow().owed.join(), /Wend owes you three loaves/);
});

test('news while away is told once, and rows for Reports stay inside the time asked about', () => {
    const g = game();
    g.pass(1);
    const from = g.clock;
    g.place = 'Town square';
    for (let d = 0; d < 12; d++) g.pass(DAY);
    const rows = villageDigestRows(from, g.clock);
    assert.ok(rows.length && rows.length <= 3);
    assert.ok(rows.every(r => r.at > from && r.at <= g.clock && r.text));
    g.place = 'Village';
    g.pass(1);
    assert.ok(placeNow().away.length);
    villageAct('read');
    assert.equal(placeNow().away.length, 0);
    assert.ok(readEngine(packVillage(villageNow()).engine).world.holders.wend);
});

// ---- groups ----
const NONE = {bread: 0, flour: 0, grain: 0, coin: 0, stool: 0, wood: 0}, OLD = 'an old boundary stone', word = (h, g, n, ps) => ps.map(p => [p, h, g, n, 'harl', 'harl']);
const HUNGRY = {field: {ripe: 0, poor: 5}, houses: {pennicks: {goods: NONE, missed: 3}, wend: {goods: NONE, missed: 3}, dunstan: {goods: NONE}, harl: {goods: {bread: 3, coin: 20}}, hesk: {goods: {...NONE, bread: 24}}}, word: word('hesk', 'bread', 24, ['gray', 'wend']),
    ties: [['hesk', 'gray', -8, 0, OLD], ['hesk', 'wend', -8, 0, OLD], ['hesk', 'red', -8, 0, OLD], ['gray', 'hesk', -4, 1, OLD], ['wend', 'hesk', -4, 1, OLD]]};
const groups = v => v.engine.world.holders['v.groups'].state[PACKS.groups];
/** Every word the player could read just now, cards opened. */
const onScreen = g => { const rows = folkNow(), cards = Object.values(rows ?? {}).map(r => cardWays([r.id])); return JSON.stringify([rows, callsHere(), placeNow(), cards, villageDigestRows(g.clock - 2 * DAY, g.clock)]); };

test('an old save without groups or land is given their records and nothing else of it is touched', () => {
    // A trouble that is still there after the third day, when the records are taken away: in HUNGRY both groups have formed by then.
    const v = advanceTo(enrol({...morning, scene: {hurt: ['harl'], field: {poor: 45}}}), 3 * DAY), slice = packVillage(v), saved = readEngine(slice.engine);
    delete saved.world.holders['v.groups']; delete saved.world.holders['v.groups.told']; delete saved.world.holders['v.land']; saved.packs = saved.packs.filter(p => ![PACKS.groups, PACKS.field].includes(p));
    const old = unpackVillage({...slice, engine: packText(saved)}), now = old.engine.world.holders;
    assert.ok(now['v.groups'] && now['v.groups.told'] && now['v.land']);
    for (const [id, h] of Object.entries(saved.world.holders)) assert.deepEqual(now[id], h, id);
    const later = advanceTo(old, old.engine.world.clock + 25 * DAY); assert.ok(groups(later).list.length + groups(later).past.length > 0, 'and they can form');
});

test('a group nobody has given away is on no line of the screen, and one that asks at the door is answered there', () => {
    let hidden = 0, met = 0, asked = 0;
    for (const root of [2, 4]) for (const place of ['Village', 'Infested field']) {
        const g = game({place: 'Village', inventory: {[key('Stale bread')]: 6}});
        domain.load(packVillage(enrol({...morning, root, scene: HUNGRY}))); g.place = place;
        for (let half = 0; half < 40; half++) {
            g.place = half % 5 === 4 ? 'Village' : place; g.pass(720);
            const text = onScreen(g), v = villageNow(), S = groups(v), mind = JSON.stringify(person(v, 'player').deeds);
            for (const x of [...S.list, ...S.past]) {
                const names = [x.name.words, ...(x.names ?? []).map(n => n.words)], knows = v.named[x.id] || x.stakes?.player || S.heard.player?.[x.id]?.length || names.some(n => mind.includes(n));
                // The name of a group that hides says nothing about who is in it, unless the player was told who gave it the name.
                const shut = x.w === 'taking' && !x.stakes?.player, namers = person(v, 'player').deeds.filter(d => names.some(n => (d.does ?? '').includes(n))).map(d => d.by);
                if (shut) for (const r of Object.values(folkNow())) if (!namers.includes(r.id)) for (const n of names) assert.ok(!JSON.stringify(cardWays([r.id])).includes(n), `${r.name}’s card gives away ${n}`);
                const p = placeNow(); if (shut && p) for (const n of names) assert.ok(!JSON.stringify([p.lately, p.away, p.groups, villageDigestRows(g.clock - 2 * DAY, g.clock)]).includes(n), `what came of things gives away ${n}`);
                if (knows) { met++; continue; }
                hidden++; for (const n of names) { const at = text.toLowerCase().indexOf(n.toLowerCase()); assert.ok(at < 0, `${n} shows on day ${Math.floor(g.clock / DAY) + 1}: ${text.slice(Math.max(0, at - 160), at + 60)}`); }
            }
            const door = callsHere().doors.find(d => d.id.startsWith('gw')); if (door && door.ways[0] && !door.ways.at(-1).reason) { const before = groups(v).door.length; villageAct(door.ways.at(asked++ % 2 ? 0 : -1).id); assert.equal(groups(villageNow()).door.length, before - 1); }
        }
    }
    assert.ok(hidden > 20 && met > 0, `${hidden} hidden, ${met} met, ${asked} asked`);
});

test('whoever a card says can be asked to let the player in can be asked, however late they are up', () => {
    // Somebody sits up on the eleventh night here, hours past when they are usually asleep.
    let late = 0; const g = game(); domain.load(packVillage(enrol({...morning, root: 2, scene: HUNGRY}))); for (let h = 0; h < 252; h++) g.pass(60);      // hour by hour, as somebody playing would
    for (let h = 0; h < 8; h++) {
        g.pass(60); if (blockedNow()) continue;
        for (const w of offered().filter(w => w.id.startsWith('gjoin:') && !w.reason)) {
            const v = villageNow(), m = person(v, w.id.split(':')[2]), kept = packVillage(v), clock = g.clock; if (m.busy || m.plan?.up) late++;
            assert.match(villageAct(w.id), /have to think about it/); g.clock = clock; domain.load(kept);
        }
    }
    assert.ok(late > 0, 'somebody was up late');
});

test('a box at the well is there to see: a loaf in and a loaf out keep every loaf, and it is said who would see', () => {
    const g = game({inventory: {[key('Stale bread')]: 3}}); let v = enrol({...morning, root: 3, scene: {field: {poor: 35}}}), made = null;
    for (let d = 0; d < 28 && !made; d++) { v = advanceTo(v, v.engine.world.clock + DAY); made = groups(v).list.find(x => x.box && x.customs.some(c => c.k === 'pot')); }
    assert.ok(made, 'a bad harvest brings a box out');
    // Carried to the well, wherever they first set it down, so the player can walk up to it.
    const S = structuredClone(groups(v)); S.list.find(x => x.id === made.id).meet.place = 'lane';
    v = change(v, T => T.step(made.box, 'lane')); v = {...v, engine: applyEngineOps(v.engine, [{op: 'state', holder: 'v.groups', pack: PACKS.groups, value: S}], 'test')};
    g.clock = v.engine.world.clock - v.shift; domain.load(packVillage(v)); g.pass(1);
    const box = () => placeNow().groups.find(x => x.key === made.id), pick = kind => box().ways.find(w => w.id.startsWith(`${kind}:`) && w.id.includes(':bread:'));
    assert.ok(box(), 'seen, with nobody having told the player anything');
    const loaves = () => everything(villageNow(), 'bread') + g.has('Stale bread') - booked(villageNow(), 'bread'), before = loaves();
    assert.match(pick('gput').cost, /see/);
    villageAct(pick('gput').id); assert.equal(g.has('Stale bread'), 2); assert.match(box().aside, /loa/);
    villageAct(pick('gtake').id); assert.equal(g.has('Stale bread'), 3);
    assert.equal(loaves(), before);
});

test('there is one weather: the Village stands under the rain the calendar shows, in steps and in one jump', () => {
    const steps = game(); let wet = 0;
    for (let q = 0; q < 4 * 28; q++) {
        steps.pass(DAY / 4);
        const w = villageNow().engine.world, sky = skyAt(landState(w).cal, w.clock), rains = isRainingOnDay(steps.at().day_count);
        if (Math.floor(steps.clock / DAY) === Math.floor((w.clock - villageNow().shift) / DAY)) { assert.equal(['rain', 'snow'].includes(sky), rains, `day ${steps.at().day_count}`); wet += rains; }
    }
    assert.ok(wet > 20);
    const far = packVillage(villageNow()).engine, jump = game(); jump.pass(DAY / 4); jump.pass(27 * DAY + DAY * 3 / 4); assert.equal(packVillage(villageNow()).engine, far);
});

// ---- hands and the pot ----
test('hands are learned by watching, a hurtful spell says so first and offers a kinder one, and being put down passes', () => {
    const g = game({inventory: {[key('Rough wood log')]: 6}}); g.pass(1);
    assert.equal(handsView().begun, false); assert.deepEqual(handsView().works, []);
    handsAct('wet'); assert.match(handsAct('watch', 'y.washing'), /You could hold water/); assert.equal(handsView().begun, true);
    handsAct('stoke'); assert.match(handsAct('watch', 'y.stove'), /You could hold heat/);
    for (const [what, from] of [['water', 'y.washing'], ['heat', 'y.stove']]) { handsAct('wet'); handsAct('stoke'); handsAct('cast', {what, from, to: 'here'}); }
    // The worst thing at hand: a stove full of fire, straight into yourself.
    for (let i = 0; i < 2; i++) handsAct('stoke');
    const bad = {what: 'heat', from: 'y.stove', to: 'me'}, said = readBack(bad); assert.ok(said.ok);
    if (said.harm > 0) assert.ok(said.expect.length > 1);
    const day = g.clock, line = handsAct('cast', bad), me = villageNow().engine.world.holders.player;
    assert.ok(me.properties.alive !== false && me.quantities.vitality > 0); if (/grey/.test(line)) assert.ok(g.clock - day >= 60 && g.clock - day <= 740);
    assert.equal(blockedNow(), '');
});
test('a lesson is given by somebody who likes the player, and by nobody else', () => {
    const g = game(); g.pass(1);
    assert.match(lessonFrom('dunstan').reason, /know you better/); assert.throws(() => handsAct('ask', 'dunstan', 'heat'), /would rather not/);
    g.neighbors = {schema: 1, since: 1, told: 1, acts: [{d: 1, t: 'favor', c: 'dunstan', gain: 6}], work: null, lessons: {}}; g.pass(1);
    assert.equal(lessonFrom('dunstan').reason, ''); handsAct('ask', 'dunstan', 'heat'); assert.ok(handsView().stuffs.includes('heat'));
});
test('the pot: one walk along the hedge a day, nothing from nothing, and a bottle that runs out', () => {
    const g = game({inventory: {[key('Rough wood log')]: 1}}); g.pass(1);
    pressPot('pot:pick'); assert.throws(() => pressPot('pot:pick'), /today/);
    pressPot('pot:split'); assert.equal(g.has('Rough wood log'), 0); assert.throws(() => pressPot('pot:split'), /no log/);
    const herb = () => Object.values(villageNow().engine.world.holders).reduce((n, h) => n + (h.quantities['stock:herb'] ?? 0) + (h.quantities['stock:compost'] ?? 0), 0), had = herb();
    pressPot('pot:pour'); const add = potView().baskets[0].ways[0].id; pressPot(add); pressPot('pot:heat:simmer'); pressPot('pot:wait:30'); assert.equal(herb(), had);
    pressPot('pot:strain'); pressPot('pot:finish'); let n = 0;
    while (potView().bottles.length && n < 20) { const b = potView().bottles[0]; pressPot(b.ways.findLast(w => !w.reason).id); n++; }
    assert.ok(n > 0 && n < 14, `${n} uses`);
    const v = villageNow(); domain.load(packVillage(v)); assert.equal(packVillage(villageNow()).engine, packVillage(v).engine);
});

// ---- the player-facing layer, after an attacker had a go at it ----
const ILL_WAYS = ['steal', 'raid', 'waylay', 'warn', 'dissuade'];
/** What the player could know of one line of the annals, worked out here from their own mind alone. */
function knowable(v, e) {
    const mine = person(v, 'player').deeds.filter(d => d.by), all = person(v, 'v.annals').list, word = x => !!x.deed && mine.some(d => d.id === x.deed);
    const touched = x => x.by === 'player' || word(x) || [x.x, x.o?.x, x.o?.h, x.to].includes('player') && ['done', 'fail'].includes(x.k);
    return touched(e) || !!e.th && (mine.some(d => d.plan === e.th) || e.k === 'plan' && all.some(x => x.th === e.th && touched(x)));
}
test('no line the player reads names a theft they have not seen, been told or been hit by, and no Why only repeats', () => {
    let lines = 0, plots = 0;
    for (let root = 1; root <= 4; root++) {
        const g = game({money: 90000}); domain.load(packVillage(enrol({...morning, root}))); g.pass(1);
        for (let t = 0; t < 8 * 6; t++) {
            g.pass(240);
            // The shelf and the mill are bought out as fast as they fill.
            const shelf = ['dunstan', 'pennicks'].flatMap(h => ['bread', 'flour'].map(x => [h, x, amountIn(villageNow(), h, x)])).filter(r => r[2]);
            if (t % 3 === 0 && shelf.length) { const plan = g.plan(); plan.village = change(villageNow(), T => { for (const [h, x, n] of shelf) T.use(h, x, n, 'your pack'); }); g.commit(plan); }
            const v = villageNow(), place = placeNow(), annals = person(v, 'v.annals').list;
            plots += annals.some(e => e.k === 'plan' && ['steal', 'raid'].includes(e.way) && !knowable(v, e));
            for (const row of [...place.lately, ...place.away, ...villageDigestRows(g.clock - 2 * DAY, g.clock)]) {
                lines++;
                const es = annals.filter(e => (row.events ?? []).includes(e.id));
                for (const e of es) if (ILL_WAYS.includes(e.way) || e.k === 'missing') assert.ok(knowable(v, e), `told of ${e.k} ${e.way} by ${e.by}: ${row.text}`);
                if (/mind to go to .* in the night|to come along and take|came away with|counted the larder/.test(row.text)) assert.ok(es.some(e => knowable(v, e)), row.text);
                for (const s of (row.why ?? '').split(/(?<=\.)\s+/).filter(Boolean)) assert.ok(!row.text.toLowerCase().includes(s.toLowerCase().replace(/\.$/, '')), `Why repeats: ${s}`);
            }
            assert.ok(!Object.values(folkNow()).some(r => cardWays([r.id]).ways.some(w => /that you |about you\b/.test(w.label))), 'the player is never offered as the news');
        }
    }
    assert.ok(lines > 40 && plots > 5, `${lines} lines read while ${plots} looks had a plan the player did not know of`);
});

test('a damaged Village never stops the life: it is set aside in the save, met afresh, and said once', () => {
    const good = packVillage(advanceTo(enrol(morning), 480 + 3 * DAY)), broken = edit => { const e = readEngine(good.engine); edit(e.world.holders); return {...good, engine: packText(e)}; };
    const cases = [{...good, seen: null, marks: null, named: null}, {...good, story: null}, {...good, shift: 'x'}, broken(h => delete h.dunstan), broken(h => delete h['h.dunstan']), broken(h => delete h['v.annals']), {...good, engine: good.engine.slice(0, 900)}, {...good, engine: ''}];
    const loud = console.error; console.error = () => {};
    try {
        for (const [i, slice] of cases.entries()) {
            const g = game({clock: 3 * DAY});
            assert.doesNotThrow(() => { domain.validate(slice); domain.load(structuredClone(slice)); });
            assert.deepEqual(domain.save(), slice, `case ${i}: kept until there is a new one`);
            g.pass(60);
            assert.ok(villageNow() && folkNow() && placeNow(), `case ${i}: met afresh`);
            domain.tick();
            assert.equal(g.logs.filter(l => /old record is kept/.test(l)).length, 1);
            assert.deepEqual(domain.save().aside, slice);
            domain.load(domain.save()); g.pass(1);
            assert.deepEqual(domain.save().aside, slice, 'and stays set aside');
        }
    } finally { console.error = loud; }
});

/** Somebody at the barn, or at the door with a question. */
const caller = (kind, n = 3) => packVillage(change(enrol(morning), T => {
    const m = T.write('wend'), door = T.edit('door'), id = `w${door.next++}`, want = {days: 3, coin: 9, top: 'food'}, until = T.clock + 120;
    T.make('player', 'bread', 8, 'your pack');
    m.plan = {id: 'n9', way: kind, o: {way: kind, ...(kind === 'steal' ? {h: 'player'} : {x: 'player'}), g: 'bread', n}, score: 9, rests: [], steps: [{do: kind === 'steal' ? 'take' : 'ask', at: 'holding', t: T.clock}], i: 0, th: 'n9', held: until, door: id, want};
    door.list.push({id, kind, by: 'wend', to: 'player', with: [], h: 'player', g: 'bread', n, at: T.clock, until, plan: 'n9', th: 'n9', want, word: []});
    T.step('wend', 'holding'); T.sleep('wend', until);
}));
test('a call the player has seen and leaves alone is answered by that, the same in steps as in one jump', () => {
    const run = steps => { const g = game(); domain.load(caller('steal')); g.pass(1); assert.match(callsHere().doors[0].text, /Do nothing and \S+ takes? it/); for (const m of steps) g.pass(m); return villageNow(); };
    const jump = run([300]), walk = run([60, 58, 1, 1, 180]);
    assert.equal(amountIn(jump, 'player', 'bread'), 5, 'what he came for is gone');
    assert.ok(!waiting(jump.engine).some(w => w.plan === 'n9'));
    same(jump, walk);
    for (const press of [false, true]) {
        const g = game(); domain.load(caller('borrow')); g.pass(1);
        const liking = () => person(villageNow(), 'wend').ties.player?.l ?? 0, before = liking();
        if (press) villageAct(callsHere().doors[0].ways.find(w => w.label === 'Leave it unanswered').id); else g.pass(130);
        g.pass(5);
        assert.ok(liking() < before, 'thought less of');
        assert.ok(!waiting(villageNow().engine).some(w => w.plan === 'n9'));
        assert.equal(amountIn(villageNow(), 'player', 'bread'), 8);
    }
    const g = game({place: 'Forest'}); domain.load(caller('steal')); g.pass(1);
    assert.ok(!person(villageNow(), 'v.door').list[0].heard, 'nobody is answered for who never saw it');
});

test('taking costs the walk and says so first; a bare shelf is not offered, or is found bare, and is no raid', () => {
    const g = game(); g.pass(1);
    const believe = (house, n) => { const plan = g.plan(); plan.village = change(villageNow(), T => { T.write('player').b[`${house}:bread`] = {n: 6, at: T.clock, from: 'eyes', root: 'player', sure: 96}; const have = T.amt(house, 'bread'); if (n < have) T.use(house, 'bread', have - n, 'lost'); else T.make(house, 'bread', n - have, 'found'); }); g.commit(plan); };
    const at = house => offered().filter(w => /^(take|raid):/.test(w.id) && w.id.split(':')[1] === house);
    believe('dunstan', 0);
    assert.ok(!at('dunstan').some(w => w.id.includes(':bread:')), 'the counter is in plain sight');
    believe('wend', 0);
    const way = at('wend')[0]; assert.match(way.cost, /\d.*min/);
    const before = g.clock, deeds = () => person(villageNow(), 'v.annals').list.filter(e => e.by === 'player').length, had = deeds();
    assert.match(villageAct(way.id), /there is no bread on it/);
    assert.ok(g.clock > before && deeds() === had);
    assert.ok(!at('wend').length, 'and now they know');
    assert.match(offered().find(w => w.id.startsWith('ask:')).cost, /min/);
});

test('the yard names what a person would, offers watching only where something is going on, and says once why there is no fire', () => {
    const g = game(); g.pass(1);
    const thing = id => handsView().things.find(t => t.id === id);
    assert.equal(thing('h.player').name, 'your barn');
    assert.ok(thing('y.washing').stirring && !thing('y.stove').stirring && !thing('h.player').stirring);
    handsAct('wet');
    if (potView().pot.some(w => w.id === 'pot:pour' && !w.reason)) pressPot('pot:pour');
    assert.match(potView().fire, /no wood/);
    assert.deepEqual(potView().pot.filter(w => w.id.startsWith('pot:heat:') && w.id !== 'pot:heat:cold'), []);
});

test('neighbours have their own crafts, and the player writes down a brew, makes it again and gives it to a friend', () => {
    const g = game({inventory: {[key('Rough wood log')]: 4}}); g.pass(1);
    assert.ok(person(villageNow(), 'harl').arts.brews && person(villageNow(), 'hesk').arts.spells);
    g.neighbors = {schema: 1, since: 1, told: 1, acts: ['hesk', 'wend', 'harl', 'dunstan'].map(c => ({d: 1, t: 'favor', c, gain: 6})), work: null, lessons: {}}; g.pass(1);
    for (const id of ['pot:pick', 'pot:split', 'pot:split', 'pot:pour']) pressPot(id);
    pressPot(potView().baskets[0].ways[0].id); pressPot('pot:heat:simmer'); pressPot('pot:wait:30'); pressPot('pot:strain'); pressPot('pot:finish');
    const bottle = () => potView().bottles[0], way = kind => bottle().ways.find(w => w.id.startsWith(`pot:${kind}:`) && !w.reason);
    pressPot(way('keep').id);
    assert.equal(potView().recipes.length, 1); assert.ok(!way('keep'), 'written once');
    let had = bottle().n;
    const friend = bottle().ways.find(w => w.id.startsWith('pot:give:') && !w.reason);
    assert.ok(friend, 'somebody about agrees'); pressPot(friend.id);
    assert.ok((bottle()?.n ?? 0) < had);
    handsAct('fill'); pressPot('pot:wash');
    const again = potView().recipes[0].way, before = g.clock, bottles = potView().bottles.length;
    if (!again.reason) { pressPot(again.id); assert.equal(potView().bottles.length, bottles + 1); assert.ok(g.clock > before); }
    else assert.match(again.reason, /need/);
});
