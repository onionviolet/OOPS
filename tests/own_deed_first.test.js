import test from 'node:test';
import assert from 'node:assert/strict';
import {startNeighbors, neighborAction, neighborView, latestDeed} from '../src/neighbors.js';
import {deedShown, withHeard, tailOf} from '../src/reports_dock.js';

const frame = day => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, clock: 100, day, calendarMinute: day * 1440 + 600, money: 500, have: () => 99, lots: () => [], level: () => 20});
const free = view => view.people.flatMap(p => p.trouble?.options || []).find(o => !o.disabled && !/ of work/.test(o.cost));

test('the outcome of your own deed leads, until it is read, replaced or two days old', () => {
    const start = startNeighbors(1);
    assert.equal(latestDeed(start, 3), null, 'nothing done, nothing said, whatever others did');
    const offer = free(neighborView(start, frame(3))), {state, messages} = neighborAction(start, frame(3), offer.id);
    const deed = latestDeed(state, 3);
    assert.equal(deed.text, messages[0], 'the same sentence the log carries');
    assert.equal(latestDeed(state, 4).key, deed.key);
    assert.equal(latestDeed(state, 5), null);
    assert.equal(deedShown({deed, heard: ''}), deed.text);
    assert.equal(deedShown({deed, heard: deed.key}), '');
    assert.equal(deedShown({deed: {key: '4|hesk|x', text: 'Next.'}, heard: deed.key}), 'Next.');
});

test('a fight, or a welcome shown in Reports, keeps the head of the column', () => {
    const deed = {key: 'k', text: 'It held.'};
    assert.equal(deedShown({deed, heard: '', fight: 'Wolf rat'}), '');
    assert.equal(deedShown({deed, heard: '', back: true}), '');
});

test('what was read is saved beside the tail and adds nothing to a life that read nothing', () => {
    const tail = tailOf(['A line.'], 'native');
    assert.deepEqual(withHeard(tail, '', 'native'), tail);
    assert.equal(withHeard(undefined, '', 'native'), undefined);
    assert.deepEqual(withHeard(tail, 'k', 'native'), {world: 'native', lines: ['A line.'], heard: 'k'});
    assert.deepEqual(withHeard(undefined, 'k', 'native'), {world: 'native', lines: [], heard: 'k'});
});
