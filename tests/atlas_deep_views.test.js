import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deepRoute} from '../prototypes/world-atlas/deep-routes.mjs';
import {away, curve, farthest, longestWait, room, signIds, spot} from '../prototypes/world-atlas/arcs-shape.mjs';
import {missed, alsoOnMind, changes, deed, lens, matterAt, mind, readMoment, signsBy, writeMoment} from '../prototypes/world-atlas/shoes-then.mjs';

const checkout = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const realDir = join(checkout.replace(/[\\/]\.worktrees[\\/][^\\/]+$/, ''), '.local/atlas-1226/lore');
const get = (path, method = 'GET') => deepRoute({method}, new URL(path, 'http://127.0.0.1'));
const chapterOf = at => Number(/^c(\d+)p\d+$/.exec(at)?.[1] ?? Infinity);
function useLore(t, dir) {
    const before = process.env.ATLAS_LORE_DIR;
    process.env.ATLAS_LORE_DIR = dir;
    t.after(() => { if (before === undefined) delete process.env.ATLAS_LORE_DIR; else process.env.ATLAS_LORE_DIR = before; });
}

/** Read straight from the file, with none of the page's own code: every sentence, and the first chapter it may be seen in. */
function sentences(lore) {
    const first = new Map();
    const put = (value, chapter) => { if (typeof value === 'string' && value.length > 3) first.set(value, Math.min(first.get(value) ?? Infinity, chapter)); };
    for (const person of lore.people) {
        put(person.name, chapterOf(person.first)); put(person.line, chapterOf(person.first));
        if (person.lineAfter) put(person.lineAfter, chapterOf(person.after));
        if (person.nameAfter) put(person.nameAfter, chapterOf(person.after));
    }
    for (const passage of lore.passages ?? []) put(passage.firstRead, chapterOf(passage.at));
    for (const event of lore.events) {
        const end = chapterOf(event.at);
        for (const field of ['title', 'what', 'changed', 'otherReading', 'open']) put(event[field], end);
        put(event.teaser, chapterOf(event.askedFrom));
        for (const step of event.chain) { put(step.what, end); put(step.because, end); }
        for (const role of event.roles) {
            const seen = Math.max(end, role.knewAt ? chapterOf(role.knewAt) : 0, ...role.at.map(chapterOf));
            for (const field of ['did', 'knew', 'gains', 'pays']) put(role[field], seen);
        }
        for (const hint of event.hints) { put(hint.firstRead, chapterOf(hint.at)); for (const field of ['secondRead', 'why']) put(hint[field], Math.max(end, chapterOf(hint.at))); }
    }
    for (const part of lore.parts ?? []) put(part.title, part.from);
    return [...first];
}
function strings(value, out = []) {
    if (typeof value === 'string') out.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(item => strings(item, out));
    return out;
}
/** What a page at `limit` says that it should not. */
function leaks(lore, body, limit) {
    const said = strings(JSON.parse(body)), whole = new Set(said);
    return [...sentences(lore).filter(([text, chapter]) => chapter > limit && whole.has(text)).map(([text]) => text),
        ...said.flatMap(text => [...text.matchAll(/\bc(\d+)p\d+\b/g)]).filter(found => Number(found[1]) > limit).map(found => found[0])];
}

for (const book of ['hp1', 'ri1', 'hps']) test(`${book}: at every limit, nothing past it is in any answer`, {skip: !existsSync(join(realDir, book + '.json')) && 'the private reading is not on this computer'}, t => {
    useLore(t, realDir);
    const lore = JSON.parse(readFileSync(join(realDir, book + '.json'), 'utf8'));
    let held = 0;
    for (let limit = 1; limit <= lore.chapters; limit++) {
        const answer = get(`/data/deep/${book}?through=${limit}`);
        assert.equal(answer.status, 200);
        assert.deepEqual(leaks(lore, answer.body, limit), [], `limit ${limit}`);
        assert.ok(JSON.parse(answer.body).events.every(event => chapterOf(event.at) <= limit));
        held += sentences(lore).filter(([, chapter]) => chapter > limit).length;
        // The check itself must be able to fail: the last chapter's answer passed off as this one's.
        if (limit === Math.floor(lore.chapters / 2)) assert.ok(leaks(lore, get(`/data/deep/${book}?through=${lore.chapters}`).body, limit).length > 20);
    }
    assert.ok(held > 1000, 'there was something to hold back');
    // The pages themselves carry no reading at all.
    const everything = sentences(lore).map(([text]) => text).filter(text => text.length > 20);
    for (const path of ['/arcs', '/arcs.mjs', '/arcs-shared.mjs', '/arcs-shape.mjs', '/arcs.css', '/shoes', '/shoes.mjs', '/shoes-then.mjs', '/shoes.css']) {
        const body = String(get(`${path}?book=${book}&through=1`).body);
        assert.equal(everything.find(text => body.includes(text)), undefined, path);
    }
});

const demo = () => ({schema: 'lore/1', book: 'demo', world: 'demo', title: 'Demo', chapters: 10, edition: '', passages: [],
    people: [{id: 'ann', name: 'Ann', first: 'c1p1', line: 'A cook.', after: 'c8p2', lineAfter: 'She lit it.', secret: 'UNKNOWN FIELD'}],
    events: [{id: 'e1', at: 'c8p2', title: 'Ann did it', what: 'What.', changed: 'CHANGED', teaser: 'Who lit the oven?', askedFrom: 'c4p2', gossip: 'UNKNOWN FIELD',
        chain: [{at: 'c5p1', kind: 'cause', what: 'STEP', who: ['ann'], because: 'BECAUSE'}], otherReading: 'OTHER', open: 'OPEN',
        roles: [{who: 'ann', role: 'mover', did: 'Lit it.', knew: 'All of it.', knewAt: 'c5p1', gains: 'GAINS', pays: 'PAYS', at: ['c5p1', 'c7p1'], note: 'UNKNOWN FIELD'}],
        hints: [{at: 'c2p1', kind: 'planted', firstRead: 'Smoke.', secondRead: 'Hers.', strength: 'strong', sure: 'clear', why: 'WHY'}]}]});

test('only named fields go out, and a missing or odd limit shows nothing', t => {
    const dir = mkdtempSync(join(tmpdir(), 'atlas-deep-'));
    t.after(() => rmSync(dir, {recursive: true, force: true}));
    mkdirSync(join(dir, 'lore')); writeFileSync(join(dir, 'lore/demo.json'), JSON.stringify(demo()));
    useLore(t, join(dir, 'lore'));
    assert.doesNotMatch(get('/data/deep/demo?through=10').body, /UNKNOWN|CHANGED|STEP|BECAUSE|OTHER|OPEN|GAINS|PAYS|WHY/);
    assert.match(get('/data/deep/demo?through=10').body, /All of it/);
    const early = get('/data/deep/demo?through=7');
    assert.doesNotMatch(early.body, /Ann did it|Smoke|Hers|All of it|Lit it|She lit it/);
    assert.deepEqual(JSON.parse(early.body).questions, [{at: 'c4p2', text: 'Who lit the oven?'}]);
    for (const search of ['', '?through=', '?through=0', '?through=-1', '?through=1e3', '?through=5&through=10', '?limit=10']) assert.equal(get('/data/deep/demo' + search).status, 400, search);
    for (const path of ['/data/deep/', '/data/deep/none?through=3', '/data/deep/..%2Fdemo?through=3', '/data/deep/demo%2f..%2fdemo?through=3']) assert.equal(get(path).status, 404, path);
    assert.equal(get('/data/deep/demo?through=3', 'POST').status, 405);
    for (const path of ['/', '/trail', '/arcsx', '/data/lore/demo?through=3', '/arcs.test.js']) assert.equal(get(path), null, path);
});

test('one curve per event at rest, and the longest wait opens first', () => {
    const hint = (at, kind = 'planted') => ({at, kind});
    const a = {id: 'a', at: 'c10p1', hints: [hint('c2p1', 'misdirection'), hint('c6p1')]}, b = {id: 'b', at: 'c12p1', hints: [hint('c3p1')]}, c = {id: 'c', at: 'c13p1', hints: []};
    assert.equal(farthest(a).at, 'c6p1');
    assert.equal(farthest({hints: [hint('c2p1', 'misdirection')]}).at, 'c2p1');
    assert.equal(longestWait([a, b, c]), b);
    assert.equal(longestWait([c]), c);
    assert.equal(longestWait([]), null);
    assert.deepEqual(signIds([hint('c2p1'), hint('c2p1'), hint('c3p1')]), ['c2p1', 'c2p1-2', 'c3p1']);
    assert.ok(spot('c3p500') < spot('c4p1') && spot('c3p2') < spot('c3p9'));
    const arc = curve(100, 500, {width: 1000, base: 300, over: 200, under: 60}, false);
    assert.ok(away(arc, 300, 300 - arc.ry) < 1 && away(arc, 300, 280) > 30);
    assert.equal(away(arc, 300, 340), Infinity);
    assert.deepEqual(room([{x: 50, w: 20}, {x: 60, w: 20}, {x: 90, w: 20}]).map(label => label.x), [50, 90]);
});

test('a long book is squeezed around a turning point, and every chapter can still be reached', () => {
    const event = {at: 'c60p1', hints: [{at: 'c20p1'}], roles: [{knewAt: 'c50p1'}, {knewAt: ''}]};
    for (const limit of [60, 70, 100, 1400]) {
        const scale = lens(event, limit);
        assert.equal(scale.squeezed, limit > 70, String(limit));
        assert.ok(Math.abs(scale.x(0)) < 1e-9 && Math.abs(scale.x(limit) - 1) < 1e-9);
        for (let chapter = 1; chapter <= limit; chapter++) {
            assert.ok(scale.x(chapter) > scale.x(chapter - 1));
            assert.equal(Math.round(scale.value(scale.x(chapter))), chapter);
        }
    }
    assert.ok(lens(event, 1400).x(60) - lens(event, 1400).x(20) > .65);
    assert.ok(lens({at: 'c2p1', hints: [], roles: []}, 1400).x(2) < .8);
});

test('a mind is shown only from where the book shows it, and never guessed', () => {
    const event = {id: 'e', at: 'c10p5', hints: [{at: 'c3p1'}, {at: 'c9p1'}], roles: [
        {who: 'ann', knew: 'Yes.', knewAt: 'c6p2', did: 'Did.', at: ['c4p1', 'c8p1']}, {who: 'bo', knew: 'No idea.', knewAt: '', did: '', at: []},
        {who: 'cy', knew: 'Knew all along.', knewAt: 'c14p1', did: '', at: []}, {who: 'di', knew: '', knewAt: '', did: 'Went.', at: []}]};
    const [ann, bo, cy, di] = event.roles, then = readMoment;
    assert.deepEqual(mind(ann, event, then('c5')), {state: 'later', from: 'c6p2'});
    assert.equal(mind(ann, event, then('c6p1')).state, 'later');
    assert.equal(mind(ann, event, then('c6p2')).text, 'Yes.');
    assert.deepEqual(mind(bo, event, then('c9')), {state: 'silent'});
    assert.deepEqual(mind(bo, event, then('c10')), {state: 'shown', text: 'No idea.', since: ''});
    assert.equal(mind(cy, event, then('c10')).state, 'later');
    assert.equal(mind(di, event, then('c99')).state, 'silent');
    assert.equal(deed(ann, event, then('c7')), '');
    assert.equal(deed(ann, event, then('c8')), 'Did.');
    assert.equal(deed(di, event, then('c9')), '');
    assert.equal(signsBy(event, then('c5')).length, 1);
    assert.deepEqual(changes([event], 'ann').map(writeMoment), ['c6p2', 'c10p5']);
    const next = {id: 'f', at: 'c20p1', hints: [], roles: [{who: 'ann', knew: 'More.', knewAt: 'c9p1', did: '', at: []}]};
    assert.equal(matterAt([event, next], 'ann', then('c9'), next), next);
    assert.equal(matterAt([event, next], 'ann', then('c9'), null), event);
    assert.equal(matterAt([event, next], 'ann', then('c15'), event), next);
    assert.equal(matterAt([event, next], 'zed', then('c9'), event), null);
    assert.deepEqual(alsoOnMind([event, next], 'ann', then('c9'), event), [next]);
    assert.equal(readMoment('c0'), null);
    assert.equal(readMoment('x'), null);
    assert.equal(writeMoment(readMoment('57')), 'c57');
});

test('what a person missed shows beside their belief only once the book has shown the truth of it', () => {
    const event = {id: 'e', at: 'c10p1', hints: []}, then = (chapter, paragraph = Infinity) => ({chapter, paragraph});
    const role = {who: 'ann', knew: 'It is safe.', knewAt: 'c4p1', gap: 'The bridge is cut.', gapAt: ['c6p2'], at: []};
    assert.deepEqual([3, 5, 6, 10].map(chapter => missed(role, event, then(chapter))), ['', '', 'The bridge is cut.', 'The bridge is cut.']);
    assert.deepEqual([9, 10].map(chapter => missed({...role, gapAt: []}, event, then(chapter))), ['', 'The bridge is cut.']);
    assert.equal(missed({...role, gap: undefined}, event, then(10)), '');
});
