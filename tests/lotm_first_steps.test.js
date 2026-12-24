import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, hostOver, run, wait, at} from './lotm_helpers.js';
import {LOTM_IDS as I} from '../src/book_world_lotm_ids.js';
import {lotmNextStep, lotmFirstRows} from '../src/lotm_first_steps.js';

// The real workroom view at each point of a new clerk's life: the guide may only name what the panel can do.
const life = (profile = 'probationer', money = 480) => {
    const {host, box} = hostOver(fresh(money, profile));
    const step = () => lotmNextStep(host.view());
    const go = (...ids) => { for (const id of ids) box.p = run(box.p, id); };
    return {host, box, step, go, pass: minutes => { box.p = wait(box.p, minutes); }, move: place => { box.p = at(box.p, place); }};
};
const enabled = (host, id) => {
    const v = host.view();
    return [...v.actions, ...v.moves, ...(v.merit?.missions || []).map(m => m.action)].some(a => a.id === id && a.eligible);
};

test('a new clerk is sent to report, then offered the choice in full', () => {
    const {host, step, go} = life();
    assert.equal(step().control, 'book.lotm.report_in');
    assert.match(step().line, /^Report to the supervisor/);
    assert.ok(enabled(host, step().control));
    go('report_in');
    const choice = step();
    assert.match(choice.line, /^Choose/);
    assert.match(choice.how, /Seer/); assert.match(choice.how, /Corpse Collector/); assert.match(choice.how, /one path for life/i);
    assert.match(choice.how, /decline/i);
    assert.ok(enabled(host, choice.control));
});

test('the Seer path runs dose, lesson, readings and rest, each from its own control', () => {
    const {host, step, go, pass, move} = life();
    go('report_in', 'accept_allocation');
    assert.equal(step().control, 'book.lotm.ingest');
    assert.match(step().how, /can't be undone/);
    go('ingest');
    assert.equal(step().control, 'book.lotm.lesson');
    assert.match(step().how, /5 min/);
    go('lesson');
    assert.equal(step().control, undefined, 'Nothing to press while the lesson runs');
    assert.match(step().how, /5 min left/);
    pass(5);
    assert.equal(step().control, 'book.lotm.act_reading');
    assert.match(step().how, /0 of 6/);
    go('act_reading'); pass(10); go('act_reading'); pass(10);
    // Refusing a request spends nothing, so an empty pool still leaves that one act.
    assert.equal(step().control, 'book.lotm.act_refusal');
    go('act_refusal');
    assert.equal(step().control, 'lotm.move.lodging');
    assert.match(step().line, /^Sleep/); assert.match(step().how, /0 of 3/);
    assert.ok(enabled(host, step().control));
    move(I.lodging ?? 'Tingen probationer lodging');
    assert.equal(step().control, 'book.lotm.sleep');
    go('sleep'); pass(120);
    assert.equal(step().control, 'lotm.move.workroom');
    assert.match(step().how, /3 of 6/);
});

test('declining the dose leads to paid work and keeps the offer in sight', () => {
    const {host, step, go} = life();
    go('report_in', 'decline');
    assert.equal(step().control, 'book.lotm.errand_evernight');
    assert.match(step().how, /12 pence/); assert.match(step().how, /dose/);
    assert.ok(enabled(host, step().control));
});

test('the other path and the other churches get steps from the same rules', () => {
    const cc = life(); cc.go('report_in', 'accept_allocation_cc', 'ingest_cc');
    assert.match(cc.step().control, /^book\.lotm\.act_/);
    assert.match(cc.step().how, /0 of 4/);
    for (const profile of ['storm', 'machinery']) {
        const {host, step} = life(profile);
        assert.match(step().control, /^book\.lotm\.report_in_/, profile);
        assert.ok(enabled(host, step().control), profile);
    }
});

test('before the report, the page still shows what the report opens', () => {
    const {host} = life(), rows = lotmFirstRows(host.view(), {});
    assert.deepEqual(rows.filter(r => r.state === 'ready').map(r => r.id), ['book.lotm.report_in']);
    const near = rows.filter(r => r.state === 'near');
    assert.ok(near.some(r => r.verb === 'work') && near.some(r => r.verb === 'travel'));
    assert.ok(near.every(r => /Report in first/.test(r.gap)));
});

test('the first page lists what can be done now, the guided one first, and never fires a choice by itself', () => {
    const {host, go} = life(); go('report_in');
    const opened = [], rows = lotmFirstRows(host.view(), {open: id => opened.push(id)});
    assert.equal(rows[0].id, lotmNextStep(host.view()).control);
    const ready = rows.filter(r => r.state === 'ready');
    assert.ok(ready.length >= 5);
    assert.ok(ready.some(r => r.verb === 'work' && /merit/.test(r.detail)));
    assert.ok(ready.every(r => r.act === undefined && enabled(host, r.id)));
    assert.ok(rows.every(r => !/[(·]/.test(r.label)), 'A label is the act. Its price and time sit beside it.');
    assert.ok(rows.every(r => !/proposal|canon/.test(r.detail)), 'No builder\'s words in a price');
    rows[0].open(); assert.deepEqual(opened, [rows[0].id]);
    assert.ok(rows.filter(r => /ordinary ice/.test(r.label)).every(r => r.state === 'rest'), 'Another place\'s goods are not close by');
});

test('nothing shows outside a new clerk\'s life', () => {
    for (const v of [null, {}, {enrolled: false, actions: []}, {enrolled: true, resident: true, actions: []}]) {
        assert.equal(lotmNextStep(v), null); assert.deepEqual(lotmFirstRows(v, {}), []);
    }
});

test('after the second potion the guide still has something to say', () => {
    const {host, step, go, pass, move} = life();
    go('report_in', 'accept_allocation', 'ingest', 'lesson'); pass(5);
    for (let i = 0; i < 40 && !step()?.control?.endsWith('ingest_clown'); i++) {
        const now = step();
        if (!now.control) pass(30);
        else if (now.control.startsWith('lotm.move.')) move(host.view().moves.find(m => m.id === now.control).to);
        else go(now.control.replace('book.lotm.', ''));
    }
    go('ingest_clown');
    const open = step();
    assert.equal(open.id, 'open'); assert.match(open.line, /No set goal/);
    assert.match(open.how, /Paid work: .* \d+ pence/); assert.match(open.how, /docks is 20 min away/);
    assert.ok(enabled(host, open.control));
    // With the longer ladder loaded, the panel offers the second potion's own acts.
    const v = host.view(), act = {id: 'book.lotm.act_clown_turn', label: 'Play the fool for the dockhands: a tumble · 20 min', duration: 20, eligible: true};
    const role = lotmNextStep({...v, actions: [...v.actions, act]});
    assert.equal(role.control, act.id); assert.match(role.how, /settles the second potion/);
});

test('a released dose is never forgotten: away from the workroom the guide leads back to it', () => {
    const {host, step, go, pass, move} = life();
    go('report_in', 'accept_allocation', 'ingest', 'lesson'); pass(5);
    for (let i = 0; i < 40 && !step()?.control?.endsWith('ingest_clown'); i++) {
        const now = step();
        if (!now.control) pass(30);
        else if (now.control.startsWith('lotm.move.')) move(host.view().moves.find(m => m.id === now.control).to);
        else go(now.control.replace('book.lotm.', ''));
    }
    assert.match(step().line, /^Drink the Clown dose\.$/); assert.doesNotMatch(step().how, /Declining/);
    move(host.view().moves.find(m => m.id === 'lotm.move.docks').to);
    assert.match(step().line, /Go back to the workroom and drink the Clown dose/);
    assert.ok(enabled(host, step().control));
});

test('Reports says what came of an act, counts the ones that settle a potion, and repeats nothing on load', () => {
    const said = [], p = fresh(480), {host, box} = hostOver(p, {logMessage: text => said.push(text)});
    const pass = minutes => { box.p = wait(box.p, minutes); host.tick(minutes); };
    host.act('book.lotm.report_in'); host.act('book.lotm.accept_allocation'); host.act('book.lotm.ingest');
    assert.match(said.at(-1), /^The dose is gone for good/);
    host.act('book.lotm.lesson'); assert.match(said.at(-1), /^The dose/, 'Nothing is said before the work is done'); pass(5);
    assert.match(said.at(-1), /^You can now deliberately look/);
    host.act('book.lotm.act_reading'); pass(10); assert.match(said.at(-1), /You read for a client .* in you a little more each time\. 1 of 6 done\.$/);
    host.act('book.lotm.act_reading'); pass(10); assert.equal(said.at(-1), 'You read for a client and kept it vague: a hint, never a promise. 2 of 6 done.');
    host.act('book.lotm.merit_cold_room_watch'); pass(60); pass(1440 - box.p.state.clock % 1440); host.act('book.lotm.merit_cold_room_watch'); pass(60);
    assert.match(said.at(-1), /^You sat with the covered dead.*Merit earned: \d+\.$/, 'a shift done again still says what it paid');
    const count = said.length; host.tick(5); assert.equal(said.length, count);
    const again = [], next = hostOver(box.p, {logMessage: text => again.push(text)}); next.host.tick(1); next.host.tick(1);
    assert.deepEqual(again, []);
});

test('with nothing to buy for their own path, a Gravedigger is sent to work that pays money, not merit', () => {
    const {host, step, go, pass, move} = life();
    go('report_in', 'accept_allocation_cc');
    for (let i = 0; i < 60 && step()?.id !== 'open'; i++) {
        const now = step();
        if (!now.control) pass(30);
        else if (now.control.startsWith('lotm.move.')) move(host.view().moves.find(m => m.id === now.control).to);
        else go(now.control.replace('book.lotm.', ''));
    }
    const open = step();
    assert.match(open.line, /No set goal/); assert.match(open.control, /\.errand_/);
    assert.match(open.how, /\d+ pence/); assert.doesNotMatch(open.how, /merit/i);
});
