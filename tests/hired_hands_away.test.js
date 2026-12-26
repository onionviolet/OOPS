import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpansionState} from '../src/expansion_engine.js';
import {initializeExpedition, expeditionRegistry as registry} from '../src/expedition_content.js';
import {commitManagement} from '../src/management/host.js';
import {I, K} from '../src/management/shared.js';
import {domainRegistry} from '../src/domain_registry.js';
import {configureHiredHands, onFarmFlow, AWAY_FARM} from '../src/hired_hands.js';
import {PLOT_JOB} from '../src/hired_hands_plot.js';
import {configureAwayBank} from '../src/away_bank_domain.js';
import {returnDigest} from '../src/return_digest.js';

// The plot while the game is closed. Only the hired work catches up: the game clock never moves here. Money and stock are test values.
const MIN = 60000, HOUR = 60 * MIN, DAY_REAL = 24 * HOUR;
const body = {id: 'native.player.body', form: 'human', ownerId: 'player', controllerId: 'player', hands: 2, mobile: true};
const ctx = p => ({actorId: 'player', external: p.external, gameplay: p.gameplay, vitals: p.vitals || {player: {health: 100, max_health: 100, stamina: 100, max_stamina: 100}},
    facts: {location: 'Village'}, nativeBody: body, nativeAlive: true, nativeReady: true, managementPlayerLocation: 'Village', managementPlayerAlive: true, managementHost: true});
const run = (p, id) => { const out = commitManagement(p.state, registry, {id}, ctx(p), p.state.sequence); return {...out, vitals: out.vitals || p.vitals}; };

let wall = 1.8e12, box, writable = true, commits = 0, flows = [];
const stamp = ms => { const d = new Date(ms), z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}_${z(d.getMinutes())}_${z(d.getSeconds())}`; };
const realNow = Date.now;
test.before(() => { Date.now = () => wall; onFarmFlow((plan, f) => flows.push(f)); });
test.after(() => { Date.now = realNow; });

const stock = (k = K.grain) => box.gameplay.player.inventory[k] || 0;
const rec = () => domainRegistry.project('hired_hands').hires[0];
const cmd = (name, args) => domainRegistry.command('hired_hands', name)(args);
const envelope = () => ({...JSON.parse(JSON.stringify(domainRegistry.save({}))), saved_at: stamp(wall)});
const open = env => { domainRegistry.load(env); domainRegistry.tick(0); };
// Close the game for `ms` of real time and open it again.
const away = (ms, env = envelope()) => { wall += ms; open(env); };
const live = (minutes, step = 1) => { for (let i = 0; i < minutes; i += step) { box.state.clock += step; domainRegistry.tick(step); } };

function setup({money = 300, seeds = 4, hand = I.orin} = {}) {
    let p = {state: initializeExpedition(createExpansionState(17)), external: {money}, gameplay: {player: {inventory: {}, skills: {}, reputation: {}}}};
    p = run(run(p, I.begin), 'mg.farm.rent_plot');
    for (let i = 0; i < seeds; i++) p = run(p, 'mg.supply.seed');
    box = p; writable = true; commits = 0;
    configureHiredHands({plan: () => structuredClone(box), commit: plan => { commits++; box = plan; }, writable: () => writable, logMessage: () => {}});
    domainRegistry.load({});
    // The hand is met where they stand; this fixture only needs them in the same place.
    const people = box.state.simulation.people; people[hand].location = people.player.location;
    cmd('hire', {jobId: PLOT_JOB, hand, crop: 'grain'});
    flows = [];
}
// Grain in = kept in the store + sown back + paid as wages + sold.
function balanced(before) {
    const sum = k => flows.reduce((n, f) => n + f[k], 0);
    assert.equal(sum('cameIn'), (stock() - before) + sum('sown') + sum('wagesCrop') + sum('sold'), 'grain in equals kept, sown, paid and sold');
    return sum;
}
const snapshot = () => ({grain: stock(), seed: stock(K.seed), money: box.external.money, cycleAt: rec().cycleAt, workedTo: rec().workedTo, paidThrough: rec().paidThrough, status: rec().status, market: box.market});

for (const [name, ms, grain, wages] of [['10 minutes', 10 * MIN, 0, 0], ['8 hours', 8 * HOUR, 40, 16], ['3 days', 3 * DAY_REAL, 56, 32], ['3 weeks', 21 * DAY_REAL, 56, 32]]) {
    test(`closed ${name}: the plot has worked, the calendar has not moved`, () => {
        setup();
        const money = box.external.money, clock = box.state.clock;
        away(ms);
        assert.equal(box.state.clock, clock);
        assert.equal(stock(), grain);
        assert.equal(money - box.external.money, wages);
        assert.equal(rec().workedTo - rec().since, Math.min(ms / 1000, 28 * 1440));
        assert.equal(rec().status, 'active');
        balanced(0);
        assert.equal(commits <= 2, true, 'one write for the whole absence, after the hire');
    });
}

test('one absence equals many, and an open tab for the same time', () => {
    const results = [];
    for (const chunks of [1, 8, 480]) { setup(); for (let i = 0; i < chunks; i++) away(8 * HOUR / chunks); results.push(snapshot()); }
    setup(); live(28800, 60); results.push(snapshot());
    for (const other of results.slice(1)) assert.deepEqual(other, results[0]);
});

test('a standing sell order sells the same while closed as it would in one stretch or many, and keeps what it was told to', () => {
    const results = [];
    for (const chunks of [1, 16]) { setup(); cmd('order', {jobId: PLOT_JOB, sellAbove: 10}); for (let i = 0; i < chunks; i++) away(8 * HOUR / chunks); results.push(snapshot()); balanced(0); }
    assert.deepEqual(results[1], results[0]);
    assert.equal(results[0].grain, 10);
    assert.equal(results[0].market.Village['Courtyard grain'][0].sold, 30);
});

test('an empty purse at 28 days: the hand takes grain and stays', () => {
    setup({seeds: 1, hand: I.sela}); box.external.money = 0;
    away(3 * DAY_REAL);
    assert.equal(box.external.money, 0); assert.equal(rec().status, 'active');
    const sum = balanced(0);
    assert.equal(sum('cameIn'), 45); assert.equal(sum('sown'), 9); assert.equal(sum('wagesCrop'), 8); assert.equal(stock(), 28);
});

test('mid-job and away from a safe place it still works: nothing about where you closed is asked', () => {
    setup();
    configureHiredHands({plan: () => structuredClone(box), commit: plan => { box = plan; }, writable: () => true, idle: () => false, blocked: () => 'You are busy.', logMessage: () => {}});
    box.state.simulation.people.player.location = 'Shack';
    away(8 * HOUR);
    assert.equal(stock(), 40);
});

test('save, export and import midway land on the same result; quick reloads count the time once', () => {
    setup(); away(8 * HOUR); const whole = snapshot();
    setup();
    const closed = envelope(); wall += 3 * HOUR; domainRegistry.load(closed); // nothing ticked yet
    const exported = JSON.stringify(envelope()); // the save made before the first tick already carries the time
    domainRegistry.load({});
    open(JSON.parse(exported));
    away(5 * HOUR);
    assert.deepEqual(snapshot(), whole);
    for (let i = 0; i < 50; i++) away(0);
    assert.deepEqual(snapshot(), whole, 'reloading adds nothing');
});

test('a device clock set back counts nothing, then and after it is put right', () => {
    setup(); away(8 * HOUR); const after = snapshot();
    const env = envelope();
    wall -= DAY_REAL; open(env);
    assert.deepEqual(snapshot(), after);
    const behind = envelope();
    assert.equal(behind.hired_hands.wall > wall, true);
    wall += DAY_REAL; open(behind);
    assert.deepEqual(snapshot(), after, 'the day that was already counted is not counted again');
    assert.equal(Object.hasOwn(envelope().hired_hands, 'wall'), false, 'an honest clock writes no wall time');
});

test('two tabs: the read-only one writes nothing, and the owner counts the time once', () => {
    setup(); const env = envelope(), before = snapshot();
    wall += 8 * HOUR; writable = false; open(env);
    assert.deepEqual({grain: stock(), money: box.external.money}, {grain: before.grain, money: before.money});
    writable = true; open(env);
    assert.equal(stock(), 40);
});

test('banked time the plot already worked is not worked again when it is played; after it, play counts as usual', async () => {
    setup({seeds: 1});
    // The bank banks one game minute per closed real minute; playing it runs the clock.
    configureAwayBank({root: () => box.state, persist: fn => fn(), writable: () => true, furnaceAssigned: () => false,
        fastForward: async n => { for (let i = 0; i < n; i++) { box.state.clock++; domainRegistry.tick(1); } }});
    open({...envelope(), awayBank: {schema: 1, bankedMinutes: 30, remainderMs: 0}});
    away(8 * HOUR);
    assert.equal(domainRegistry.project('awayBank').bankedMinutes, 510, '30 from before and 480 from this absence');
    const worked = rec().workedTo;
    await domainRegistry.command('awayBank', 'spend')('all');
    assert.equal(rec().workedTo - worked, 30, 'only the time banked before the hand counted any of it');
    live(100);
    assert.equal(rec().workedTo - worked, 130);
});

test('an old save with a hire keeps its standing crop and packets', () => {
    setup();
    const clock = box.state.clock = 20000;
    const old = {family: 'hired_hands@1', hires: {[PLOT_JOB]: {hand: I.orin, name: 'Orin', wage: 8, crop: 'grain', pace: 2 / 3, since: 18000, workedTo: clock, paidThrough: clock + 9000,
        cycleAt: clock - 1000, status: 'active', endedAt: null, endReason: null, earned: 8, cycles: 0, yielded: 0}}, reports: []};
    box.gameplay.player.inventory = {[K.seed]: 3};
    open({hired_hands: old, saved_at: stamp(wall)});
    assert.equal(rec().cycleAt, clock - 1000);
    live(1880);
    assert.equal(stock(), 4); assert.equal(stock(K.seed), 3, 'the packets stay in the store');
    assert.equal(rec().cycleAt, clock - 1000 + 2880);
});

test('pace 0 is the old behaviour: a closed game does nothing', () => {
    setup(); AWAY_FARM.pace = 0;
    try { away(3 * DAY_REAL); assert.equal(stock(), 0); assert.equal(rec().workedTo, rec().since); }
    finally { AWAY_FARM.pace = 1; }
});

test('the return page shows one passage until it is marked read, even with no time passed on the calendar', () => {
    setup(); box.state.clock = 500; away(8 * HOUR);
    const read =seenAt => returnDigest(box.state, registry, {seenAt});
    const d = read(box.state.clock - 1);
    assert.equal(d.visible, true);
    assert.equal(d.groups.length, 1);
    assert.equal(d.groups[0].lines[0].text, 'Orin looked after the plot and brought in 40 grain. Your store holds 40 grain. Orin took 16 coins in wages. The bed is sown again from the last harvest.');
    assert.equal(/week|day|month|—/.test(d.text), false);
    assert.equal(read(box.state.clock).visible, false);
});

test('reopening after the longest absence costs under 0.2 s of farm work', () => {
    setup(); cmd('order', {jobId: PLOT_JOB, sellAbove: 0});
    const env = envelope(); wall += 21 * DAY_REAL;
    const t = performance.now(); open(env); const ms = performance.now() - t;
    console.log(`# reopen farm work ${ms.toFixed(1)} ms`);
    assert.equal(ms < 200, true);
});
