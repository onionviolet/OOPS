import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {renderFigure, figureText, validateFigureSpec} from '../src/ui/figure.js';
import {observerView} from '../src/observer_view.js';
import {knowledgeView, knowsLine, knowsRows, knowsCases, caseLine, knowsGlance, knowsByDay, knowsFilter, knowsListSplit, knowsDayLabel} from '../src/knowledge_view.js';
import {knowledgeFixtureState, SEALED_LINE, KNOWLEDGE_FIXTURE} from '../src/ui/preview/fixtures/knowledge.js';

const view = state => knowledgeView(observerView(state), {clock: state.clock});
const textOf = n => n.textContent ?? [...n.children].map(textOf).join(' ');
const drawn = spec => {
    const dom = createDom(); dom.loadHTML('<html><body><div id="host"></div></body></html>');
    const host = dom.document.getElementById('host');
    renderFigure(host, spec, {text: true});
    return textOf(host);
};

test('a sealed truth held elsewhere never reaches the rows, the board, its text form or the drawing', () => {
    const v = view(knowledgeFixtureState());
    const surfaces = [JSON.stringify(v.rows), v.rows.map(knowsLine).join('\n'), JSON.stringify(v.board), figureText(v.board), drawn(v.board)];
    for (const surface of surfaces) {
        assert.ok(!surface.includes(SEALED_LINE), 'sealed line leaked');
        assert.ok(!surface.includes('Hollis'), 'sealed name leaked');
    }
    // The seat still sees its own lines, so the absence is not an empty render.
    assert.ok(v.rows.some(r => r.text.includes('bell rope was cut')));
    assert.match(drawn(v.board), /bell rope was cut/);
});

test('a truth reaches the board only once the seat itself receives it', () => {
    const state = knowledgeFixtureState();
    state.simulation.knowledge.player['divination.reveal'] = {stage: 'understood', value: SEALED_LINE, at: state.clock, cause: 'scry.reveal'};
    assert.ok(view(state).rows.some(r => r.text === SEALED_LINE && r.certainty === 'known'));
});

test('one known, guessed and open grammar with provenance and dates', () => {
    const rows = knowsRows(observerView(knowledgeFixtureState()), {clock: knowledgeFixtureState().clock});
    const by = key => rows.find(r => r.key === key);
    assert.equal(by('harbor.rope.cut').certainty, 'known');
    assert.equal(by('harbor.rope.cut').provenance, 'You saw it');
    assert.equal(by('harbor.rope.cut').when, 'yesterday');
    assert.equal(by('harbor.warden.word').provenance, 'You were told');
    assert.equal(by('inference.bell.someone').certainty, 'guessed');
    assert.match(knowsLine(by('inference.bell.someone')), /^Guessed: .*doubt: the lock could have been picked\)$/);
    assert.equal(by('divination.ledger.signal').certainty, 'open');
    assert.match(by('divination.ledger.signal').provenance, /smoke reading; nothing answered/);
    assert.equal(by('divination.tide.interpretation').provenance, 'Divined by water bowl');
    assert.equal(by('intent:bell').intent, 'active');
    assert.equal(by('intent:ledger').certainty, 'open');
});

test('the board draws evidence links and stays a valid figure with a legend in words', () => {
    const v = view(knowledgeFixtureState());
    const spec = validateFigureSpec(v.board);
    assert.ok(spec.edges.length >= 3, 'rope, warden word and the tide sign each support a reading');
    const text = figureText(v.board);
    assert.match(text, /Key: ● filled means known/);
    assert.match(text, /Key: · pending means guessed/);
    assert.match(text, /Key: \? unknown means open/);
    assert.deepEqual(KNOWLEDGE_FIXTURE.nodes.length, v.board.nodes.length);
});

test('an empty seat shows a plain empty line and no invented open questions', () => {
    const v = view({clock: 0, actors: {player: {facts: {}}}, simulation: {knowledge: {warden: {'x': {stage: 'seen', value: 'hidden', at: 0, cause: 'c'}}}}});
    assert.equal(v.rows.length, 0);
    assert.equal(v.board.nodes.length, 0);
    assert.match(figureText(v.board), /Nothing learned yet/);
});

test('a long column is capped on the board and points to the list', () => {
    const knowledge = Object.fromEntries(Array.from({length: 9}, (_, i) => [`k${i}`, {stage: 'seen', value: `Fact number ${i}`, at: i, cause: 'c'}]));
    const v = view({clock: 10, actors: {player: {facts: {}}}, simulation: {knowledge: {player: knowledge}}});
    assert.equal(v.rows.length, 9);
    assert.equal(v.board.nodes.length, 6);
    assert.match(figureText(v.board), /3 more known lines are in the list/);
});

test('cases gather a line of thought with its clues, readings, open questions and plan in that order', () => {
    const v = view(knowledgeFixtureState());
    assert.equal(v.glance, '4 known · 3 guessed · 1 open · 1 plan');
    const bell = v.cases.find(c => c.id === 'inference.bell');
    assert.deepEqual(bell.rows.map(r => r.certainty), ['known', 'known', 'guessed', 'guessed']);
    assert.equal(bell.status, 'You mean to act');
    assert.match(bell.label, /^Thinking about: Someone with a key/);
    assert.equal(caseLine(bell.rows.at(-1)), 'You mean to act on it.');
    assert.equal(v.cases.find(c => c.id === 'divination.ledger').status, '1 open');
    assert.equal(v.cases.find(c => c.id === 'divination.tide').label, 'Asked by water bowl');
    const loose = v.cases.at(-1);
    assert.equal(loose.id, 'loose');
    assert.deepEqual(loose.rows.map(r => r.key), ['harbor.bell.silent']);
    // Every row lands in exactly one case, so the case view hides nothing the list shows.
    assert.equal(v.cases.flatMap(c => c.rows).length, v.rows.length);
    assert.ok(!JSON.stringify(v.cases).includes(SEALED_LINE));
});

test('a host can name its cases; an empty seat has one plain glance line', () => {
    const rows = knowsRows(observerView(knowledgeFixtureState()), {});
    assert.equal(knowsCases(rows, {labels: {'inference.bell': 'Who silenced the bell'}}).find(c => c.id === 'inference.bell').label, 'Who silenced the bell');
    assert.equal(knowsGlance([]), 'Nothing learned yet.');
    assert.match(knowsLine(rows.find(r => r.key === 'inference.bell.someone')), /from 2 clues/);
});

test('day shelves: newest first, labelled by age, newest two open, nothing lost to the cap', () => {
    const row = (key, at) => ({key, at, text: key, certainty: 'known'});
    const rows = [...Array.from({length: 120}, (_, i) => row(`t${i}`, 3 * 1440 + i)), row('y', 2 * 1440 + 5), row('old', 1440), row('older', 5), row('nodate', undefined), row('nan', NaN)];
    const shelves = knowsByDay(rows, {clock: 3 * 1440 + 500});
    assert.deepEqual(shelves.map(s => s.label), ['Today', 'Yesterday', '2 days ago', '3 days ago', 'No date']);
    assert.deepEqual(shelves.map(s => s.open), [true, true, false, false, false]);
    assert.equal(shelves[0].shown, 50);
    assert.equal(shelves[0].hidden, 70);
    assert.equal(shelves.reduce((n, s) => n + s.shown + s.hidden, 0), rows.length);
    assert.deepEqual(shelves.at(-1).rows.map(r => r.key), ['nodate', 'nan']);
    assert.equal(knowsByDay([]).length, 0);
    assert.equal(knowsByDay(rows, {clock: 3 * 1440 + 500, open: 3})[2].open, true);
});

test('find bar: text matches the shown line case-insensitively, never hidden keys, and chips narrow by basis', () => {
    const row = (key, text, extra = {}) => ({key, at: 1440 + key.length, text, certainty: 'known', certaintyLabel: 'Known', provenance: 'You saw it', depth: 'seen', evidence: [], when: 'today', uncertainty: '', ...extra});
    const rows = [row('secret.vault.key', 'The bell rope was cut'), row('b', 'A lantern burns', {provenance: 'You were told'}), row('c', 'Maybe the baker lied', {certainty: 'guessed', certaintyLabel: 'Guessed', provenance: 'You worked it out'}), row('d', 'Who rang it?', {certainty: 'open', certaintyLabel: 'Open', provenance: 'Asked by tarot; nothing answered'})];
    assert.equal(knowsFilter(rows), rows);
    assert.equal(knowsFilter(rows, {text: '  ', basis: null}), rows);
    assert.deepEqual(knowsFilter(rows, {text: 'BELL ROPE'}).map(r => r.key), ['secret.vault.key']);
    assert.deepEqual(knowsFilter(rows, {text: 'vault'}), [], 'a hidden key must not match');
    assert.deepEqual(knowsFilter(rows, {basis: 'told'}).map(r => r.key), ['b']);
    assert.deepEqual(knowsFilter(rows, {basis: 'worked'}).map(r => r.key), ['c']);
    assert.deepEqual(knowsFilter(rows, {basis: 'open'}).map(r => r.key), ['d']);
    assert.deepEqual(knowsFilter(rows, {text: 'the', basis: 'guessed'}).map(r => r.key), ['c']);
    // Filter first, then shelve: no match is lost to the cap or the shelving.
    const many = Array.from({length: 120}, (_, i) => row(`k${i}`, i % 2 ? 'odd note' : 'even note', {at: 3 * 1440 + i}));
    const hits = knowsFilter(many, {text: 'ODD'}), shelves = knowsByDay(hits, {clock: 3 * 1440 + 500});
    assert.equal(hits.length, 60);
    assert.equal(shelves.reduce((n, s) => n + s.shown + s.hidden, 0), hits.length);
});

test('shelved lines drop the when-part and the filter never matches it', () => {
    const row = {key: 'a', at: 1440, text: 'A lantern burns', certainty: 'known', certaintyLabel: 'Known', provenance: 'You saw it', depth: 'seen', evidence: [], when: 'today', uncertainty: ''};
    assert.match(knowsLine(row), /\(You saw it, today\)/);
    assert.equal(knowsLine(row, {shelved: true}), 'Known: A lantern burns (You saw it)');
    assert.deepEqual(knowsFilter([row], {text: 'today'}), []);
    assert.equal(knowsFilter([row], {text: 'lantern'}).length, 1);
});

test('one pool: the filter runs over every row, plans and case rows included, so both modes count the same', () => {
    const rows = knowsRows(observerView(knowledgeFixtureState()), {});
    const hits = knowsFilter(rows, {text: 'bell'}), keys = new Set(hits.map(r => r.key));
    const cases = knowsCases(rows);
    const inCases = cases.flatMap(c => c.rows.filter(r => keys.has(r.key)));
    const inList = [...knowsListSplit(rows.filter(r => keys.has(r.key))).open, ...knowsListSplit(rows.filter(r => keys.has(r.key))).rest, ...rows.filter(r => r.intent && keys.has(r.key))];
    assert.equal(inCases.length, hits.length);
    assert.equal(inList.length, hits.length);
    assert.ok(cases.length > 0 && hits.length < rows.length, 'filter narrows');
    const plan = rows.find(r => r.intent);
    if (plan) assert.equal(knowsFilter(rows, {text: plan.text.slice(0, 8)}).includes(plan), true);
});

test('one observation noted under two keys reads once in its case and keeps both keys reachable', () => {
    const base = {certainty: 'known', certaintyLabel: 'Known', provenance: 'Divined by Pendulum', depth: 'seen', method: 'Pendulum', when: '', uncertainty: '', evidence: [], caseId: 'divination.q', at: 5};
    const rows = [
        {...base, key: 'divination.q.attempt', text: 'The pendulum turns clockwise.'},
        {...base, key: 'divination.q.signal', text: 'The pendulum turns clockwise.'},
        {...base, key: 'divination.q.other', text: 'The pendulum stalls.'},
        {...base, key: 'divination.q.guess', text: 'The pendulum turns clockwise.', certainty: 'guessed', certaintyLabel: 'Guessed'},
    ];
    const c = knowsCases(rows).find(x => x.id === 'divination.q');
    const lines = c.rows.map(knowsLine);
    assert.equal(new Set(lines).size, lines.length, 'no repeated line');
    assert.equal(c.rows.length, 3, 'a differently labelled row still shows');
    const kept = c.rows.find(r => r.key === 'divination.q.attempt');
    assert.deepEqual(kept.alsoKeys, ['divination.q.signal']);
    assert.equal(rows.length, 4, 'input rows are untouched');
});

test('open rows are pinned and never repeated in the rest', () => {
    const r = (key, certainty, extra = {}) => ({key, certainty, at: 1, text: key, ...extra});
    const rows = [r('k', 'known'), r('o', 'open'), r('g', 'guessed'), r('plan', 'open', {intent: 'considering'})];
    const {open, rest} = knowsListSplit(rows);
    assert.deepEqual(open.map(x => x.key), ['o']);
    assert.deepEqual(rest.map(x => x.key), ['k', 'g']);
});

test('day labels: Today and Yesterday stay, older shelves carry the game day number', () => {
    assert.equal(knowsDayLabel(0, 66), 'Today');
    assert.equal(knowsDayLabel(1, 66), 'Yesterday');
    assert.equal(knowsDayLabel(51, 66), 'Day 15 \u00b7 51 days ago');
    assert.equal(knowsDayLabel(51, undefined), '51 days ago');
    const row = (key, at) => ({key, at, text: key, certainty: 'known'});
    const shelves = knowsByDay([row('a', 10 * 1440), row('b', 8 * 1440)], {clock: 10 * 1440 + 5, dayNumber: 66});
    assert.deepEqual(shelves.map(s => s.label), ['Today', 'Day 64 \u00b7 2 days ago']);
});
