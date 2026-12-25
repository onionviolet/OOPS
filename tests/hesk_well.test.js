// The well: three answers that cost different things, and a rat nobody has to guess at.
import test from 'node:test';
import assert from 'node:assert/strict';
import {startNeighbors, normalizeNeighbors, neighborWorld, neighborAction, neighborAdvance, neighborView, neighborFlags, awayNews} from '../src/neighbors.js';
import {CHAPTERS} from '../src/neighbors_content.js';
import {normalizeLocalLife, localLifeAction, localLifeView} from '../src/absorb_c2/local_life.js';

const at = (day, over = {}) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, clock: (day - 1) * 1440 + 540,
    calendarMinute: day * 1440 + 540, day, money: 100, have: () => 9, level: () => 0, ...over});
const hesk = (s, day) => neighborView(s, at(day)).people.find(p => p.id === 'hesk');
const offer = (s, day, id) => hesk(s, day).trouble?.options.find(o => o.id.endsWith(`:${id}`));
function help(s, day, id) {
    const done = neighborAction(s, at(day), `help:${id}`);
    assert.equal(done.ok, true, `${id}: ${done.messages}`);
    if (!done.state.work) return {...done, said: done.messages.join(' ')};
    const ended = neighborAdvance(done.state, at(day), CHAPTERS[done.state.work.t].help.find(o => o.id === done.state.work.c).work);
    return {...ended, ok: true, native: {...ended.native, items: done.native.items}, said: ended.messages.join(' ')};
}
const rat = /rat/;

test('each answer shows its own price before the click', () => {
    const s = startNeighbors(1);
    assert.match(offer(s, 1, 'look').cost, /Perception 2/);
    assert.match(offer(s, 1, 'haul').cost, /4 h/);
    const stand = offer(s, 1, 'stand').cost;
    for (const part of [/1\.5 h/, /2 .*Stale bread/, /no midday bread today or tomorrow/, /millers/]) assert.match(stand, part);
    assert.equal(hesk(s, 1).trouble.options.length, 3, 'the old answers are not offered again');
});

test('every road ends with the player knowing about the rat', () => {
    assert.match(help(startNeighbors(1), 1, 'hesk.well:haul').said, rat);
    const seen = neighborAction(startNeighbors(1), at(1, {level: () => 2}), 'help:hesk.well:look');
    assert.match(seen.messages.join(' '), rat);
    const stood = help(startNeighbors(1), 1, 'hesk.well:stand');
    assert.doesNotMatch(stood.said, rat, 'nobody has been down yet');
    assert.match(stood.said, /tomorrow/);
    const told = neighborAdvance(stood.state, at(2), 1440).messages.join(' ');
    assert.match(told, rat);
    assert.match(told, /your word/);
    assert.doesNotMatch(told, /without you/);
    assert.ok(awayNews(neighborWorld(stood.state, 2)).some(n => rat.test(n.text)), 'someone coming back is told too');
    for (const rule of CHAPTERS['hesk.well'].alone.slice(0, 1)) assert.match(rule.news, rat);
    const alone = CHAPTERS['hesk.well'].alone.at(-1).news;
    assert.match(alone, rat);
});

test('backing Hesk costs bread, two middays and the millers', () => {
    const {state, native} = help(startNeighbors(1), 1, 'hesk.well:stand');
    assert.deepEqual(native.items, [{item_id: 'Stale bread', count: 2, spend: true}]);
    assert.equal(neighborWorld(state, 1).regard.pennicks, -1);
    assert.equal(neighborWorld(state, 1).regard.hesk, 2);
    assert.deepEqual([1, 2, 3].map(d => neighborFlags(state, d).wellShut), [true, true, false]);
    const life = normalizeLocalLife({schema: 1, neighbors: state});
    for (const day of [1, 2]) {
        const noon = at(day, {calendarMinute: day * 1440 + 750});
        const meal = localLifeAction(life, noon, 'meal');
        assert.equal(meal.ok, false);
        assert.match(meal.messages[0], /well/);
        const view = localLifeView(life, noon), row = view.rows.find(r => r.id === 'meal');
        assert.equal(row.disabled, true);
        assert.ok(view.commitments.some(line => /No midday bread.*well/.test(line)), 'said on the page, not only on hover');
        assert.ok(!row.later, 'and said once');
    }
    assert.equal(localLifeAction(life, at(3, {calendarMinute: 3 * 1440 + 750}), 'meal').ok, true);
    // Nobody else's answer shuts the bread table.
    assert.equal(neighborFlags(help(startNeighbors(1), 1, 'hesk.well:haul').state, 1).wellShut, false);
});

test('the Pennicks are two people', () => {
    const {state} = help(startNeighbors(1), 1, 'hesk.well:stand');
    const words = id => neighborView(state, at(1)).people.find(p => p.id === id).words;
    assert.equal(words('pennicks'), 'are short with you');
    assert.equal(words('hesk'), 'trusts you');
});

test('hauling water is for the whole lane', () => {
    const {regard} = neighborWorld(help(startNeighbors(1), 1, 'hesk.well:haul').state, 1);
    for (const who of ['hesk', 'pennicks', 'harl', 'wend', 'dunstan']) assert.equal(regard[who], 1, who);
});

test('the day after, Hesk or the millers: one of them, not both', () => {
    const stood = help(startNeighbors(1), 1, 'hesk.well:stand').state;
    assert.equal(hesk(stood, 2).trouble.id, 'hesk.ledge');
    const side = neighborWorld(help(stood, 2, 'hesk.ledge:beside').state, 2).regard;
    const spare = neighborWorld(help(stood, 2, 'hesk.ledge:spare').state, 2).regard;
    assert.ok(side.hesk > spare.hesk && spare.pennicks > side.pennicks && side.pennicks < 0 && spare.pennicks >= 2);
    for (const o of ['beside', 'spare']) assert.ok(offer(stood, 2, o).cost, 'what it loses is on the button');
    // Said nothing: Hesk still goes on to his letter.
    assert.equal(neighborWorld(stood, 6).open.hesk.id, 'hesk.letter');
});

test('your name is worth something later, only if you gave it', () => {
    let s = help(help(startNeighbors(1), 1, 'hesk.well:stand').state, 2, 'hesk.ledge:spare').state;
    s = normalizeNeighbors(JSON.parse(JSON.stringify(s)));
    assert.equal(hesk(s, 3).trouble.id, 'hesk.letter');
    assert.equal(offer(s, 3, 'sign').disabled, false);
    const signed = help(s, 3, 'hesk.letter:sign');
    assert.deepEqual([signed.native.money, signed.native.items], [0, []]);
    assert.match(signed.said, /well/);
    assert.equal(neighborWorld(signed.state, 4).open.hesk.id, 'hesk.feast');
    const hauled = help(startNeighbors(1), 1, 'hesk.well:haul').state;
    assert.equal(offer(hauled, 2, 'sign'), undefined);
    assert.equal(neighborAction(hauled, at(2), 'help:hesk.letter:sign').ok, false);
});

test('old saves: an answer already given keeps its words and gains nothing', () => {
    for (const [c, words] of [['listen', 'You ate with Hesk and believed him. He had the lane boil its water on your say so.'],
        ['boil', 'You kept the lane in boiled water until the well ran clean again. People noticed who carried it.']]) {
        const s = normalizeNeighbors({schema: 1, since: 1, told: 1, acts: [{d: 1, t: 'hesk.well', c}], work: null, lessons: {}});
        const w = neighborWorld(s, 2);
        assert.equal(w.news.find(n => n.chapter === 'hesk.well').text, words);
        assert.deepEqual(w.regard, {hesk: c === 'listen' ? 1 : 2});
        assert.equal(w.open.hesk.id, 'hesk.letter');
        assert.equal(offer(s, 2, 'sign'), undefined);
        assert.ok(!awayNews(w).some(n => rat.test(n.text)));
        assert.equal(neighborAction(startNeighbors(1), at(1), `help:hesk.well:${c}`).ok, false, 'not on offer any more');
    }
});

test('old saves: water already being hauled gets finished, and an open well stays open', () => {
    const busy = normalizeNeighbors({schema: 1, since: 1, told: 1, acts: [], work: {t: 'hesk.well', c: 'boil', minutes: 100}, lessons: {}});
    const done = neighborAdvance(busy, at(1), 200);
    assert.deepEqual(done.state.acts, [{d: 1, t: 'hesk.well', c: 'boil'}]);
    const late = startNeighbors(17);
    assert.equal(hesk(late, 18).trouble.id, 'hesk.well');
    assert.equal(neighborWorld(help(late, 18, 'hesk.well:stand').state, 19).open.hesk.id, 'hesk.ledge');
});

test('Harl can always climb: she is never laid up while the well is being settled', () => {
    for (const since of [1, 17]) for (const d of [0, 1, 2]) {
        const s = help(startNeighbors(since), since + d, 'hesk.well:stand').state;
        assert.equal(neighborFlags(s, since + d + 1).harlHurt, false);
    }
});
