import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDom} from '../scripts/headless/dom.mjs';
import {configureUiPorts} from '../src/ui_ports.js';
import {createReturnDigestRow} from '../src/return_digest_ui.js';
import {normalizeLocalLife, localLifeAction, localLifeWaiting, localLifeNews} from '../src/absorb_c2/local_life.js';
import {startNeighbors, neighborWorld} from '../src/neighbors.js';

function setup(t) {
    const c = {worldId:'base.frontier', location:'Village', alive:true, idle:true, day:1, clock:15, calendarMinute:735, money:10};
    let state = normalizeLocalLife({schema:1, encounter:'runner'});
    function act(id) {
        const plan = localLifeAction(state, c, id);
        if (plan.ok === false) throw Error(plan.messages.join(' '));
        state = plan.state;
        c.money += plan.native.money;
        return plan;
    }
    const talked = [];
    configureUiPorts({returnWaiting:() => localLifeWaiting(state,c,act), talkTo:id => talked.push(id)});
    t.after(() => configureUiPorts(null));
    const card = () => {
        const row = createReturnDigestRow({doc:createDom().document, markRead() {}});
        const update = bank => row.update(null, {bank:{bankedMinutes:0, lastReturn:{minutes:60, dropped:0}, lastSpend:'Spent 9 h of banked time.', ...bank}});
        update();
        return {update, node:row.node, choice:id => row.node.querySelector(`[data-return-action="${id}"]`)};
    };
    return {c, act, card, talked, state:() => state, reload() {state = normalizeLocalLife(JSON.parse(JSON.stringify(state))); return card();}};
}

test('old waiting runner survives reload, one payment, later parcel through Hesk', t => {
    const f = setup(t);
    assert.match(f.card().node.textContent, /Village well/);
    const row = f.reload(), pay = row.choice('help');
    assert.match(pay.textContent, /\(5W, \+2 Perception XP.*ticket/);
    pay.click();
    pay.click();
    assert.equal(f.c.money, 5);
    assert.equal(f.state().runnerMealsIssued, 1);
    assert.match(row.node.textContent, /You pay 5W/);
    assert.equal(f.reload().choice('help'), null);
    f.c.day = 4;
    row.update();
    assert.match(row.node.textContent, /warned Harl/);
    row.choice('neighbor:claim:parcel').click();
    assert.match(row.node.textContent, /two golmoon leaves/);
    assert.equal(f.reload().choice('neighbor:claim:parcel'), null);
});

test('poor runner host can decline for free, cannot pay or answer outside Village', t => {
    const f = setup(t), row = f.card();
    f.c.location = 'Shack';
    row.choice('help').click();
    assert.ok(row.choice('decline').disabled);
    f.c.location = 'Village';
    f.c.money = 4;
    row.update();
    assert.ok(row.choice('help').disabled);
    assert.match(row.node.textContent, /costs 5W/);
    row.choice('decline').click();
    assert.equal(f.c.money, 4);
    assert.equal(f.state().runnerMealsIssued, 0);
    assert.match(row.node.textContent, /No matter/);
    assert.equal(f.reload().choice('decline'), null);
});

test('busy bank locks replies and a prior answer at the well invalidates mounted buttons', t => {
    const f = setup(t), row = f.card();
    row.update({busy:true});
    assert.ok(row.choice('help').disabled);
    row.update();
    const old = row.choice('help');
    f.act('decline');
    old.click();
    assert.equal(row.choice('help'), null);
    assert.equal(f.c.money, 10);
    assert.equal(f.state().declined, 1);
});

test('someone who never left is not told they were away, but does see who is at the well', t => {
    const f = setup(t), none = {bank:{bankedMinutes:0, lastReturn:null, lastSpend:''}};
    const row = createReturnDigestRow({doc:createDom().document, markRead() {}});
    row.update(null, none);
    assert.equal(row.node.hidden, false);
    assert.match(row.node.textContent, /Someone is waiting.*Corrie is at the Village well\./);
    assert.doesNotMatch(row.node.textContent, /away/);
    f.c.location = 'Shack';
    row.update(null, none);
    assert.equal(row.node.hidden, true);
    f.c.location = 'Village';
    f.act('decline');
    row.update(null, none);
    assert.equal(row.node.hidden, true);
    row.update(null, {bank:{bankedMinutes:60, lastReturn:{minutes:60, dropped:0}, lastSpend:''}});
    assert.equal(row.node.hidden, false);
    assert.match(row.node.textContent, /While you were away/);
});

test('what needs you in the Village is named once each: the runner, a neighbour, work that is done', () => {
    const c = {worldId:'base.frontier', location:'Village', alive:true, idle:true, day:1, clock:15, calendarMinute:735, money:10};
    const quiet = normalizeLocalLife({schema:1, neighbors:startNeighbors(1)});
    const open = Object.values(neighborWorld(quiet.neighbors, 1).open);
    const first = localLifeNews(quiet, c);
    assert.equal(first.filter(n => n.key.startsWith('trouble:')).length, open.length);
    assert.ok(open.length && first.every(n => n.why));
    assert.deepEqual(localLifeNews(normalizeLocalLife({schema:1}), c), first, 'a save that has not met the neighbours yet already knows what waits');
    const runner = localLifeNews({...quiet, encounter:'runner', hubDay:4}, c).find(n => n.key === 'runner:4');
    assert.match(runner.why, /Corrie/);
    const id = open[0].id, busy = {...quiet, neighbors:{...quiet.neighbors, work:{t:id, c:'x', minutes:1}}};
    assert.ok(first.some(n => n.key === 'free') && !localLifeNews(busy, c).some(n => n.key === 'free'));
    const night = localLifeNews(quiet, {...c, calendarMinute:120}).filter(n => n.key.startsWith('trouble:'));
    assert.ok(night.length === open.length && night.every(n => n.asleep), 'known at night, but nobody calls before six');
    assert.ok(first.every(n => !n.asleep && /^[A-Z]/.test(n.why)));
    for (let day = 2; day < 6; day++) assert.ok(localLifeNews(quiet, {...c, day}).every(n => /^[A-Z]/.test(n.why)));
    const busyHands = localLifeNews(quiet, {...c, idle:false});
    assert.ok(!busyHands.some(n => n.key === 'free'), 'work of your own counts too');
    assert.deepEqual(localLifeNews(quiet, {...c, location:'Forest road', idle:false}), []);
    assert.deepEqual(localLifeNews(quiet, {...c, location:'Forest road'}).map(n => n.key), ['free']);
    assert.deepEqual(localLifeNews(quiet, {...c, worldId:'book.lotm.tingen'}), []);
});


test('Talk on the runner reaches her own buttons, not whoever is first in Reports', t => {
    const f = setup(t), row = f.card();
    const hers = row.node.querySelector('[data-waiting-person="visitor_corrie"]');
    assert.deepEqual([...hers.querySelectorAll('button')].map(b => b.dataset.returnAction), ['help', 'decline']);
    const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
    // The press goes to her question in the middle (tests/visitor_answers.test.js), never to a card in Reports.
    assert.match(main, /localLifePanel\.answer\(person\)/);
    assert.doesNotMatch(main, /data-waiting-person/);
});

test('she is answered in person before Hesk hands over what she left', t => {
    const f = setup(t);
    f.act('help');
    f.c.day = 4;
    assert.equal(localLifeWaiting(f.state(), f.c, f.act).who, 'Hesk');
    const back = normalizeLocalLife({...f.state(), encounter:'runner', hubDay:4});
    assert.match(localLifeWaiting(back, f.c, f.act).who, /^Corrie/);
});

test('while you stand in the Village the card is one line that leads to her, since the middle asks the question', t => {
    const f = setup(t), here = {bankedMinutes:0, lastReturn:null, lastSpend:'Spent 9 h of banked time.'};
    const row = f.card();
    assert.ok(row.choice('help'), 'the full card greets you after time away');
    row.update(here);
    assert.equal(row.choice('help'), null);
    assert.doesNotMatch(row.node.textContent, /stand me a meal|Buy her/);
    const go = row.choice('talk');
    assert.equal(go.textContent, 'Talk with Corrie');
    go.click();
    assert.deepEqual(f.talked, ['visitor_corrie']);
    assert.equal(f.c.money, 10, 'going to her costs nothing');
    const again = f.reload(); again.update(here);
    assert.ok(again.choice('talk'), 'a reload with her question open still shows the way');
    f.c.idle = false; row.update(here);
    assert.ok(row.choice('talk').disabled);
    assert.match(row.node.textContent, /Finish your current action first/);
    f.c.idle = true; f.act('decline'); row.update(here);
    assert.equal(row.choice('talk'), null);
});

test('coming back after an hour away keeps the full card until you act on something', t => {
    const f = setup(t), row = f.card();
    assert.match(row.node.textContent, /stand me a meal/);
    row.node.dispatchEvent({type:'return-acted'});
    assert.equal(row.choice('help'), null);
    assert.ok(row.choice('talk'));
});
