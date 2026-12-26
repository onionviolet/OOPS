import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {trailRoute} from '../prototypes/world-atlas/trail-routes.mjs';
import {view} from '../prototypes/world-atlas/trail-view.mjs';
import {readingRows} from '../prototypes/world-atlas/trail-event.mjs';
import {guesses, verdict} from '../prototypes/world-atlas/trail-guess.mjs';
import {tellSteps} from '../prototypes/world-atlas/trail-tell.mjs';
import {nameWords, plainMoment} from '../prototypes/world-atlas/trail-plain.mjs';
import {chapterName, plainPlaces} from '../prototypes/world-atlas/trail-dom.mjs';

const hint = (at, extra = {}) => ({at, kind: 'planted', firstRead: 'FIRST ' + at, secondRead: 'SECOND ' + at, strength: 'strong', why: 'WHY ' + at, ...extra});
const lore = () => ({
    schema: 'lore/1', book: 'demo', world: 'demo', title: 'Demo', chapters: 10, edition: '', passages: [{at: 'c1p4', firstRead: 'Ann sweeps the kitchen floor'}, {at: 'c5p5', firstRead: 'The cat sleeps by the door.'}, {at: 'c5p6', firstRead: 'Kitchen (duration: one day)'}], secretNote: 'UNKNOWN FIELD',
    parts: [{title: 'Part A', from: 1, to: 4}, {title: 'LATER PART', from: 5, to: 10}],
    people: [
        {id: 'ann', name: 'Ann', first: 'c1p1', line: 'A cook.', after: 'c8p2', lineAfter: 'THE CULPRIT'},
        {id: 'bo', name: 'LATE COMER', first: 'c6p1', line: 'New.', after: '', lineAfter: 'BROKEN AFTER'}],
    events: [
        {id: 'e1', at: 'c3p3', title: 'Bread burns', what: 'It burns.', changed: 'No bread.', teaser: 'Will it rise?', askedFrom: 'c1p2',
            chain: [], roles: [], hints: [hint('c1p2'), hint('c2p1')], otherReading: '', open: ''},
        {id: 'e2', at: 'c8p2', title: 'ANN DID IT', what: 'WHAT', changed: 'CHANGED', teaser: 'Who lit the oven?', askedFrom: 'c4p2', gossip: 'UNKNOWN FIELD',
            chain: [{at: 'c5p1', kind: 'cause', what: 'STEP', who: ['ann'], because: 'BECAUSE'}, {at: 'c2p1', kind: 'choice', what: 'STEP', who: ['ann'], because: 'BECAUSE'}],
            roles: [{who: 'ann', role: 'mover', did: 'DID', knew: 'KNEW', knewAt: 'c2p1', gains: 'GAINS', pays: 'PAYS', at: ['c5p1', 'c9p1']}],
            hints: [hint('c2p1', {firstRead: 'FIRST c2p1'}), hint('c4p1', {kind: 'misdirection', sure: 'maybe'}), hint('c7p7'), hint('nowhere')],
            otherReading: 'OTHER', open: 'OPEN'}],
});
const LATER = /THE CULPRIT|LATE COMER|LATER PART|ANN DID IT|WHAT|CHANGED|STEP|BECAUSE|DID|KNEW|GAINS|PAYS|OTHER|OPEN|c4p1|c7p7|c8p2|BROKEN|UNKNOWN|misdirection|maybe/;

function setup(t) {
    const dir = mkdtempSync(join(tmpdir(), 'atlas-trail-'));
    const before = {ATLAS_LORE_DIR: process.env.ATLAS_LORE_DIR, ATLAS_TEXT_DIR: process.env.ATLAS_TEXT_DIR};
    mkdirSync(join(dir, 'lore')); mkdirSync(join(dir, 'text'));
    writeFileSync(join(dir, 'lore/demo.json'), JSON.stringify(lore()));
    writeFileSync(join(dir, 'lore/broken.json'), '{"schema":');
    writeFileSync(join(dir, 'text/shard_demo_ch001-002.txt'), '=== Chapter 1: One | book 1\np1: Alpha.\np2: Beta.\np3: Gamma.\n=== 第2章 二 | book 1\np1: Delta.\n');
    writeFileSync(join(dir, 'text/shard_demo_ch003-010.txt'), '=== Chapter 3: Three\np1: LATER TEXT\n');
    process.env.ATLAS_LORE_DIR = join(dir, 'lore');
    process.env.ATLAS_TEXT_DIR = join(dir, 'text');
    t.after(() => {
        for (const [key, value] of Object.entries(before)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
        rmSync(dir, {recursive: true, force: true});
    });
}
const get = (path, method = 'GET') => trailRoute({method}, new URL(path, 'http://127.0.0.1'));

test('nothing past the limit is in the answer, and unknown fields never are', t => {
    setup(t);
    const early = get('/data/lore/demo?through=3');
    assert.equal(early.status, 200);
    assert.doesNotMatch(early.body, LATER);
    const data = JSON.parse(early.body);
    assert.deepEqual(data.events.map(event => event.title), ['Bread burns']);
    assert.doesNotMatch(get('/data/lore').body, LATER);
    assert.deepEqual(data.questions, []);
    assert.deepEqual(JSON.parse(get('/data/lore/demo?through=4').body).questions, [{at: 'c4p2', text: 'Who lit the oven?'}]);
});

test('before the event, a sign is only an ordinary moment', t => {
    setup(t);
    const body = get('/data/lore/demo?through=7').body;
    assert.ok(JSON.parse(body).passages.every(item => Object.keys(item).join() === 'at,text'));
    assert.doesNotMatch(body, /SECOND (c4p1|c7p7)|misdirection|THE CULPRIT/);
});

test('a partly reread book never names a reread chapter past the limit', t => {
    setup(t);
    writeFileSync(join(process.env.ATLAS_LORE_DIR, 'demo.json'), JSON.stringify({...lore(), reread: {chapters: [1, 2, 9], of: 10}}));
    assert.deepEqual(JSON.parse(get('/data/lore/demo?through=3').body).reread.chapters, [1, 2]);
    assert.deepEqual(JSON.parse(get('/data/lore/demo?through=10').body).reread, {chapters: [1, 2, 9], of: 10});
    assert.doesNotMatch(get('/data/lore').body, /reread/);
});

const shelf = () => { const kept = new Map(); return {getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key), kept}; };

test('guesses are kept per book and per question, survive broken storage, and clear', () => {
    const store = shelf(), one = guesses('demo', store), other = guesses('else', store);
    one.toggle('c1p2', 'c2p1'); one.toggle('c1p2', 'c4p1'); one.toggle('c1p2', 'c4p1'); one.suspect('c4p2', 'ann');
    assert.deepEqual([one.get('c1p2'), one.get('c4p2'), other.get('c1p2')], [{marks: ['c2p1'], suspect: ''}, {marks: [], suspect: 'ann'}, {marks: [], suspect: ''}]);
    one.clear('c1p2'); assert.equal(one.any(), true);
    one.clearAll(); assert.equal(store.kept.size, 0);
    store.kept.set('atlas-turning-points-guess:demo', '{"c1p2":'); assert.deepEqual(one.get('c1p2').marks, []);
    assert.deepEqual(guesses('demo', {getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }, removeItem() {}}).get('x').marks, []);
});

test('the guess is told plainly against the book', () => {
    const data = view(lore(), 10), event = data.events[1], rows = readingRows(event, data), isMaybe = row => row.sure === 'maybe';
    const tell = guess => verdict({rows, guess: {marks: [], suspect: '', ...guess}, event, people: data.people, isMaybe});
    assert.deepEqual(tell({}), {said: [], missed: null});
    const half = tell({marks: ['c2p1', 'c4p1', 'c1p4'], suspect: 'bo'});
    assert.deepEqual(half.said, ['You caught 1 of 2.', 'One false trail fooled you.', 'You suspected LATE COMER. It was Ann.']);
    assert.equal(half.missed.at, 'c7p7');
    assert.deepEqual(tell({marks: ['c2p1', 'c7p7'], suspect: 'ann'}), {said: ['You caught all 2.', 'You were right about Ann.'], missed: null});
});

test('a marked ordinary moment keeps its place among the signs', () => {
    const many = lore(); many.passages = Array.from({length: 40}, (_, index) => ({at: `c6p${index + 1}`, firstRead: `Ann washes ${index + 1} plates.`}));
    const data = view(many, 10), has = marks => readingRows(data.events[1], data, marks).some(row => row.at === 'c6p2');
    assert.deepEqual([has([]), has(['c6p2'])], [false, true]);
});

test('the telling goes from the question to who paid, in reading order, one screen a paragraph', () => {
    const data = view(lore(), 10), steps = tellSteps(data.events[1], data, row => row.sure === 'maybe');
    assert.deepEqual(steps.map(step => [step.kind, step.at]), [['question', 'c4p2'], ['sign', 'c2p1'], ['sign', 'c4p1'], ['step', 'c5p1'], ['sign', 'c7p7'], ['event', 'c8p2'], ['people', 'c8p2'], ['people', 'c8p2']]);
    assert.equal(steps[1].then, 'BECAUSE');
});

test('a limit is required and must be one plain number', t => {
    setup(t);
    for (const query of ['', '?through=', '?through=0', '?through=-1', '?through=all', '?through=3&through=10', '?through=1e9']) {
        const reply = get('/data/lore/demo' + query);
        assert.equal(reply.status, 400, query);
        assert.doesNotMatch(reply.body, LATER);
    }
    assert.equal(JSON.parse(get('/data/lore/demo?through=5000').body).limit, 10);
});

test('the source text opens at the paragraph and stops at the limit', t => {
    setup(t);
    const found = JSON.parse(get('/data/passage?book=demo&at=c1p2&through=1').body);
    assert.deepEqual(found.text.map(item => item.text), ['Alpha.', 'Beta.', 'Gamma.']);
    assert.equal(JSON.parse(get('/data/passage?book=demo&at=c2p1&through=2').body).text[0].text, 'Delta.');
    const later = get('/data/passage?book=demo&at=c3p1&through=2');
    assert.equal(later.status, 404);
    assert.doesNotMatch(later.body, /LATER/);
    assert.equal(get('/data/passage?book=demo&at=c3p1').status, 400);
    assert.equal(get('/data/passage?book=demo&at=c1p99&through=2').status, 404);
});

test('other addresses pass through, odd names and writes are refused', t => {
    setup(t);
    assert.equal(get('/'), null);
    assert.equal(get('/trailing'), null);
    assert.equal(get('/trail').status, 200);
    assert.equal(get('/trail', 'POST').status, 405);
    for (const name of ['broken', 'missing', '..%2Fbooks', '__proto__']) assert.equal(get('/data/lore/' + name + '?through=3').status, 404);
    assert.equal(get('/trail-font/constructor').status, 404);
    assert.deepEqual(JSON.parse(get('/data/lore').body).books.map(book => book.book), ['demo']);
});

test('signs sit among moments that were not signs, all before the event, once each', () => {
    const data = view(lore(), 10), rows = readingRows(data.events[1], data);
    assert.deepEqual(rows.map(row => [row.at, !!row.sign]), [['c1p2', false], ['c1p4', false], ['c2p1', true], ['c4p1', true], ['c5p5', false], ['c7p7', true]]);
    assert.equal(rows[0].belongs.id, 'e1');
    assert.ok(rows.filter(row => !row.sign).every(row => !('secondRead' in row) && !('kind' in row)));
});

test('a different copy of the text is not opened as if it matched', t => {
    setup(t);
    writeFileSync(join(process.env.ATLAS_LORE_DIR, 'demo.json'), JSON.stringify({...lore(), edition: 'another'}));
    assert.equal(get('/data/passage?book=demo&at=c1p2&through=1').status, 409);
});

test('notes that do not read as a sentence are left out, the rest are lightly cleaned', () => {
    const names = nameWords([{name: 'Harry Potter'}, {name: 'Fang Yuan'}]);
    assert.equal(plainMoment('Harry pays five coins to the owl (from the text)', names), 'Harry pays five coins to the owl.');
    assert.equal(plainMoment('Fang Yuan sold the wine; price unknown', names), 'Fang Yuan sold the wine.');
    for (const note of ['Ministry keeps the world hidden (Hagrid)', 'Harry unconscious in hospital wing three days', 'Harry at Hogwarts two months by Halloween',
        'The classroom is an unused room near the stairs', 'House points: Harry 352', 'Forest path with thick trees', 'they went down at eleven']) assert.equal(plainMoment(note, names), '', note);
});

test('chapters are named the way the book prints them', () => {
    const parts = [{from: 1, to: 17}, {from: 18, to: 35}];
    assert.equal(chapterName(parts, 26), 'Book 2, chapter 9');
    assert.equal(chapterName([], 1204), 'Chapter 1,204');
    assert.equal(plainPlaces([], 'It comes out at c17p14.'), 'It comes out at chapter 17.');
});
