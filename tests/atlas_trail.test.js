import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {weigh} from '../prototypes/world-atlas/trail-accounts.mjs';
import {comparisonFor, routesFor, trailRoute} from '../prototypes/world-atlas/trail-routes.mjs';
import {view} from '../prototypes/world-atlas/trail-view.mjs';
import {readingRows, summary} from '../prototypes/world-atlas/trail-event.mjs';
import {asksWho, guesses, splitQuestion, verdict, visits} from '../prototypes/world-atlas/trail-guess.mjs';
import {knowing, nameFor} from '../prototypes/world-atlas/trail-known.mjs';
import {tellSteps} from '../prototypes/world-atlas/trail-tell.mjs';
import {nameWords, plainMoment} from '../prototypes/world-atlas/trail-plain.mjs';
import {chapterName, curl, pixel, plainPlaces} from '../prototypes/world-atlas/trail-dom.mjs';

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
    assert.deepEqual(half.said, ['You caught 1 of 2.', 'One false trail fooled you.', 'You suspected LATE COMER. Ann made it happen.']);
    assert.equal(half.missed.at, 'c7p7');
    assert.deepEqual(tell({marks: ['c2p1', 'c7p7'], suspect: 'ann'}), {said: ['You caught all 2.', 'You suspected Ann, who made it happen.'], missed: null});
});

test('a story sentence leads and the question is the heading', () => {
    assert.deepEqual(splitQuestion('Ann burns the bread. Who lit the oven?'), {lead: 'Ann burns the bread.', question: 'Who lit the oven?'});
    assert.deepEqual(splitQuestion('Who was R.A.B., and what became of the locket?'), {lead: '', question: 'Who was R.A.B., and what became of the locket?'});
    assert.deepEqual(splitQuestion('Who told Mr. Filch?').lead, '');
    assert.deepEqual(['Who searched the vault?', 'Somebody sent them. Who, and what for?', 'Who is Nicolas Flamel?', 'Bo came too. Who was he?', 'What is in the box?', 'Ann knows a man who bakes. Why is she pleased?'].map(asksWho), [true, true, false, false, false, false]);
});

test('a visit remembers the limit, the last place and the answers seen, and can be forgotten', () => {
    const store = shelf(), been = visits('demo', store);
    assert.deepEqual(been.get(), {limit: 0, last: '', seen: [], known: false});
    been.reach(8); been.open('c8p2'); been.see('c8p2'); been.see('c8p2');
    assert.deepEqual(been.get(), {limit: 8, last: 'c8p2', seen: ['c8p2'], known: false});
    been.know(true);
    assert.deepEqual(been.get(), {limit: 8, last: 'c8p2', seen: ['c8p2'], known: true});
    been.forget();
    assert.deepEqual(been.get(), {limit: 8, last: '', seen: [], known: false});
    store.setItem('atlas-turning-points-visit:demo', '{"limit":-4,"seen":"all","known":"yes"}');
    assert.deepEqual(been.get(), {limit: 0, last: '', seen: [], known: false});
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
    assert.deepEqual(JSON.parse(get('/data/lore').body).books.map(book => [book.book, book.shelf, book.newest, book.note]), [['demo', 'Unsorted', false, '']]);
    writeFileSync(join(process.env.ATLAS_LORE_DIR, 'ri1.json'), JSON.stringify({...lore(), book: 'ri1', world: 'ri', title: 'Another'}));
    const books = JSON.parse(get('/data/lore').body).books;
    assert.deepEqual(books.map(book => [book.book, book.shelf]), [['ri1', 'Mystery & intrigue'], ['demo', 'Unsorted']]);
    assert.match(books[0].note, /never settles/);
});

test('signs sit among moments that were not signs, all before the event, once each', () => {
    const data = view(lore(), 10), rows = readingRows(data.events[1], data);
    assert.deepEqual(rows.map(row => [row.at, !!row.sign]), [['c1p2', false], ['c1p4', false], ['c2p1', true], ['c4p1', true], ['c5p5', false], ['c7p7', true]]);
    assert.deepEqual(rows[0].belongs.map(event => event.id), ['e1']);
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

test('a list shows the question until the answer has been opened, or the reader says they know the book', () => {
    const store = shelf(), been = visits('demo', store), {events, parts} = view(lore(), 10), names = () => events.map(event => nameFor(event, knowing('demo', store), parts));
    assert.deepEqual(names().map(name => [name.told, name.label, name.detail]), [[false, 'Will it rise?', 'Asked in book 1, chapter 1'], [false, 'Who lit the oven?', 'Asked in book 1, chapter 4']]);
    been.see('c8p2');
    assert.deepEqual(names().map(name => name.label), ['Will it rise?', 'ANN DID IT']);
    assert.equal(knowing('else', store).told(events[1]), false, 'kept per book');
    been.know(true);
    assert.deepEqual(names().map(name => [name.label, name.detail]), [['Bread burns', 'Book 1, chapter 3'], ['ANN DID IT', 'Book 2, chapter 4']]);
    been.know(false);
    assert.deepEqual(names().map(name => name.told), [false, true], 'hiding them again keeps the ones opened one by one');
    been.forget();
    assert.deepEqual(names().map(name => name.told), [false, false]);
    assert.doesNotMatch(JSON.stringify(nameFor({...events[1], teaser: ''}, knowing('demo', store), parts)), /ANN DID IT/, 'no question to show is no reason to show the answer');
});

test('a sign of another turning point is not called ordinary, whatever its wording', () => {
    const odd = lore(), all = {limit: 10, chapters: 10};
    odd.passages.push({at: 'c1p2', firstRead: 'The same paragraph in quite other words.'}, {at: 'c2p2', firstRead: 'Ann sees the sign again.'});
    const data = view(odd, 10), rows = readingRows(data.events[1], data), at = place => rows.find(row => row.at === place);
    assert.deepEqual([at('c1p2').sign, at('c1p2').belongs.map(event => event.title)], [undefined, ['Bread burns']]);
    assert.deepEqual(at('c5p5').belongs, []);
    assert.equal(at('c2p2'), undefined, 'a note in the next paragraph tells the same moment again');
    assert.equal(readingRows(data.events[1], data, ['c2p2']).find(row => row.at === 'c2p2').beside, true, 'one the reader marked stays, and is not called ordinary');
    assert.equal(summary(rows, true, 0, all), '2 signs, 1 false trail, 1 sign of something else, 2 ordinary moments.');
    assert.equal(summary(rows, true, 0, {limit: 8, chapters: 10}), '2 signs, 1 false trail, 1 sign of something else, 2 other moments.');
});

const real = join(resolve(dirname(fileURLToPath(import.meta.url)), '..').replace(/[\\/]\.worktrees[\\/][^\\/]+$/, ''), '.local/atlas-1226/lore/hp1.json');
test('most of what sits among the signs is plain, and the rest comes from the turning point closest to this one', () => {
    const full = lore(), who = id => ({who: id, role: 'mover', did: '', knew: '', knewAt: '', gains: '', pays: '', at: []});
    full.passages = Array.from({length: 30}, (_, index) => ({at: `c6p${index * 3 + 1}`, firstRead: `Ann washes ${index + 1} plates.`}));
    const other = (id, person, chapter) => ({...full.events[0], id, at: `c7p${id}`, title: 'T' + id, roles: [who(person)], hints: Array.from({length: 9}, (_, index) => hint(`c${chapter}p${index * 3 + 20}`))});
    full.events = [other(1, 'bo', 1), other(2, 'ann', 3), {...full.events[1], roles: [who('ann')], hints: Array.from({length: 9}, (_, index) => hint(`c5p${index * 3 + 40}`))}];
    const data = view(full, 10), rows = readingRows(data.events.at(-1), data).filter(row => !row.sign), elsewhere = rows.filter(row => row.belongs.length);
    assert.deepEqual([rows.length, elsewhere.length], [9, 3]);
    assert.ok(elsewhere.every(row => row.belongs[0].title === 'T2'));
});

test('hp1: no kept sign is ever counted as an ordinary moment', {skip: !existsSync(real) && 'the private reading is not on this computer'}, () => {
    const file = JSON.parse(readFileSync(real, 'utf8')), kept = new Map();
    for (const event of file.events) for (const hint of event.hints) kept.set(hint.at, [...kept.get(hint.at) ?? [], event.title]);
    for (const limit of [8, 13, 17]) {
        const data = view(file, limit), open = new Set(data.events.map(event => event.title));
        for (const event of data.events) for (const row of readingRows(event, data)) if (!row.sign) {
            const others = (kept.get(row.at) ?? []).filter(title => open.has(title));
            assert.deepEqual(row.belongs.map(other => other.title).sort(), others.sort(), `${limit}: ${event.title}, ${row.at}`);
        }
    }
    const data = view(file, 17), event = data.events.find(item => /last room/.test(item.title)), dream = readingRows(event, data, ['c7p133']).find(row => row.at === 'c7p133');
    assert.match(dream.belongs[0].title, /back of Quirrell/);
});

test('marks are curly on screen, straight in the pixel face, and stored as they were typed', () => {
    assert.equal(curl(`Quirrell's turban doesn't "talk" ('no').`), 'Quirrell’s turban doesn’t “talk” (‘no’).');
    assert.equal(curl(`"It's the '90s," she said. 'Tis.`), '“It’s the ’90s,” she said. ’Tis.');
    assert.equal(curl('Already Harry’s “own”'), 'Already Harry’s “own”');
    assert.equal(pixel('Harry’s “cup”').asIs, `Harry's "cup"`);
});

test('setting a witness aside changes only the argument, never what happened', () => {
    const event = view(lore(),3).events[0];
    const sources = [{at:'c1p2',line:'Ada’s report',secret:'private'},{at:'c3p3',line:'The record'}];
    const pair = {turn:event.at,sources,question:'Who knew?',left:'The witness',right:'The record',both:'Both',secret:'private'};
    const found = comparisonFor(event,[pair],3);
    assert.ok(found);
    assert.doesNotMatch(JSON.stringify(found),/private/);
    assert.equal(weigh(found,true,false),'The witness');
    assert.equal(weigh(found,false,true),'The record');
    assert.match(weigh(found,false,false),/Neither/);
    assert.equal(weigh(found,true,true),'Both');
    assert.equal(event.title,'Bread burns');
    assert.equal(comparisonFor(event,[pair],2),null);
    for (const bad of [{sources:[sources[0],sources[0]]},{sources:[sources[0],{at:'c2p9',line:'Unrelated'}]},
        {both:'See chapter 4'},{turn:'c4p1'},{left:''}]) assert.equal(comparisonFor(event,[{...pair,...bad}],3),null);
});

test('a route comparison requires a single edition and two checked accounts by the turn', () => {
    const turn = 'c3p5', spots = ['c1p1', 'c3p5', 'c3p6'];
    const pack = {key:'demo', edition:'match', index:new Map(spots.map((at, i) => [at, i]))};
    const paths = spots.slice(0,2).map(at => ({at, result:'A coin', line:'The baker pays.', extra:'hidden'}));
    const route = {turn, link:'See routes', question:'Who pays?', hub:'Oven', stops:['Hill','River'], cases:[{name:'Fare',paths}]};
    const story = {book:'demo', edition:'match', reread:{spots}, routes:[route]};
    const read = () => routesFor({at:turn}, story, 3, pack);
    assert.doesNotMatch(JSON.stringify(read()), /hidden/);
    assert.equal(read().cases[0].paths.length,2);
    assert.equal(routesFor({at:turn}, story, 2, pack),null);
    assert.equal(routesFor({at:turn}, story, 3, {...pack,edition:'other'}),null);
    assert.equal(routesFor({at:'c3p6'}, story, 3, pack),null);
    paths[1].at = 'c3p6';
    assert.equal(read(),null);
    paths[1].at = turn;
    pack.index.delete(turn);
    assert.equal(read(),null);
});
