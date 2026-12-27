// The living Village's host: enrolment, time, saves, goods across the pack, and what waits while the player cannot answer.
// A small stand-in for the game keeps the native side of every plan, so both sides of each trade can be counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {domainRegistry} from '../src/domain_registry.js';
import {DAY, PACKS, stock} from '../src/living_village/vocabulary.js';
import {advanceTo, amountIn, bring, callsNow, change, configureLivingVillage, dunstan, enrol, packVillage, readEngine, unpackVillage, villageNow} from '../src/living_village/host.js';
import {callsHere, cardWays, folkNow, placeNow, villageAct, villageDigestRows} from '../src/living_village/view.js';
import {waiting} from '../src/living_village/people.js';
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
    g.at = (at = g.clock) => { const m = 480 + at; return {year: 999, month: 4, day: 1, hour: Math.floor(m % DAY / 60), minute: m % 60, day_count: 1 + Math.floor(m / DAY)}; };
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
    configureLivingVillage({plan: () => g.plan(), commit: g.commit, writable: () => true, idle: () => true, location: () => g.place, world: () => g.world,
        root: () => ({clock: g.clock}), calendar: () => g.at(), localLife: () => ({neighbors: g.neighbors}), logMessage: t => g.logs.push(t), assertSpend: () => {},
        templates: Object.fromEntries(['Stale bread', 'Fresh bread', 'Flour', 'Courtyard grain'].map(id => [id, {getInventoryKey: () => key(id)}])),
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
        for (const kind of ['buy', 'sell', 'put', 'give', 'hire', 'out']) {
            const way = offered().find(w => w.id.startsWith(kind) && !w.reason);
            if (way && (d + kind.length) % 2) { villageAct(way.id); trades++; }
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
