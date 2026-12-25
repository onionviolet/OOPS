import test from 'node:test';
import assert from 'node:assert/strict';
import {dockRows, dockPlace, whoNeeds, LOG_TAKES_OVER, tailOf, tailFor, TAIL_LINES, isDivider, undoubled} from '../src/reports_dock.js';

const next = {line: 'Talk to the elder.', how: 'In Local actions.'};
const today = {clock: 'Mon, Summer, Morning · 08:00', place: 'Village', open: ['Fishing'], running: {count: 0, nextIn: null}};

test('a short log shares its column with the next step and the day', () => {
    const rows = dockRows({logLines: 3, next, today});
    assert.deepEqual(rows.map(r => r.kind), ['next', 'clock', 'open']);
    assert.match(rows[1].text, /Village/);
});
test('once the log has enough lines it takes the column, and only the next step stays above it', () => {
    assert.deepEqual(dockRows({logLines: LOG_TAKES_OVER, next, today}).map(r => r.kind), ['next']);
    assert.deepEqual(dockRows({logLines: LOG_TAKES_OVER, next: null, today}), []);
});
test('an active fight takes the briefing slot even when the log is full', () => {
    const fight = 'Auto-fighting at Infested field';
    for (const logLines of [0, LOG_TAKES_OVER]) {
        assert.deepEqual(dockRows({logLines, next, today, fight}), [{kind: 'fight', text: fight}]);
    }
    assert.equal(dockRows({logLines: 0, next, today})[0].kind, 'next');
});
test('a fight you are losing says so in the briefing slot, with the way out', () => {
    const rows = dockRows({logLines: 0, next, today, fight: 'Auto-fighting at Infested field', leave: 'You are out of stamina.'});
    assert.deepEqual(rows.map(r => r.kind), ['fight', 'leave']);
    assert.equal(rows[1].text, 'You are out of stamina.');
    assert.equal(dockRows({logLines: 0, next, today, leave: 'stale'}).some(r => r.kind === 'leave'), false, 'no advice outside a fight');
});
test('running commitments appear only when there are some', () => {
    const rows = dockRows({logLines: 0, next: null, today: {...today, open: [], running: {count: 2, nextIn: 30}}});
    assert.deepEqual(rows.map(r => r.kind), ['clock', 'running']);
});

test('where the place header already shows the clock, the card keeps only the day note (UIC146)', () => {
    assert.deepEqual(dockRows({logLines: 0, next: null, today, headerHasClock: true}).map(r => r.kind), ['open']);
    const noted = dockRows({logLines: 0, next: null, today: {...today, note: 'Market day'}, headerHasClock: true});
    assert.deepEqual(noted[0], {kind: 'clock', label: 'Today', text: 'Market day'});
});

test('the tail of the log travels with the save as plain text, capped, and only shows in the world it came from (M2)', () => {
    const many = Array.from({length: TAIL_LINES + 6}, (_, i) => `  line\n${i} `);
    const slice = tailOf(many, 'native');
    assert.equal(slice.lines.length, TAIL_LINES);
    assert.equal(slice.lines.at(-1), `line ${TAIL_LINES + 5}`);
    assert.equal(tailOf(['', '  '], 'native'), undefined, 'an empty log writes no save key');
    assert.deepEqual(tailFor(slice, 'book.other'), [], "another life's lines stay out");
    assert.deepEqual(tailFor(null, 'native'), [], 'a save without the slice loads as before');
    assert.equal(tailFor(slice, 'native').length, TAIL_LINES);
});

test('a day or place divider is not part of the saved tail, so save, reload, save changes nothing (M2)', () => {
    assert.equal(isDivider('[ Home · 01/04/999, Summer, Mon ]'), true);
    assert.equal(isDivider('  [ Entering Wild willow stand ] '), true);
    assert.equal(isDivider('You hit Wolf rat for 1 bludgeoning'), false);
});

test('UIC189: a tail saved with each line twice shows each line once', () => {
    assert.equal(undoubled('Started a new quest: Lost memoryStarted a new quest: Lost memory'), 'Started a new quest: Lost memory');
    assert.equal(undoubled('Hit hit'), 'Hit hit', 'a line that only looks repetitive stays');
    assert.deepEqual(tailFor({world: 'native', lines: ['abcabc', 'Done.']}, 'native'), ['abc', 'Done.']);
});

test('coming back reads people first, then the next step, and leaves the day’s clock for later', () => {
    const people = [{id: 'oldCraftsman', name: 'Wend'}, {id: 'villageElder', name: 'Old Hesk'}, {id: 'pennicks', name: 'The Pennicks'}];
    const next = {line: 'Clear the Nearby cave.', how: ''}, today = {clock: '04:00', open: ['Shop'], later: [], running: {count: 0}};
    const rows = dockRows({logLines: 0, next, today, back: true, needing: people});
    assert.deepEqual(rows.map(r => r.kind), ['due', 'next']);
    assert.equal(rows[0].text, 'Wend, Old Hesk and the Pennicks could use a hand.');
    assert.equal(rows[0].who, 'oldCraftsman');
    assert.equal(whoNeeds([...people, {name: 'Dunstan'}]), 'Wend, Old Hesk and 2 others could use a hand.');
    // What ends today still says so, ahead of the next step.
    const urgent = dockRows({logLines: 0, next, today, back: true, needing: people, due: [{id: 'oldCraftsman', name: 'Wend', title: 'The leaking roof'}]});
    assert.deepEqual(urgent.map(r => [r.kind, r.label]), [['due', 'Ends today'], ['next', 'Next step']]);
    assert.deepEqual(dockRows({logLines: 0, next: null, today, back: true, needing: []}), []);
});

test('the saved tail leaves blow-by-blow combat behind and keeps the outcome', async () => {
    const {isStrikeLine} = await import('../src/reports_dock.js');
    const combat = kind => ({classList: {contains: c => c === 'message_combat'}, dataset: {logKind: kind}});
    assert.equal(isStrikeLine('Wolf rat misses you ×3', combat('hero_missed')), true);
    assert.equal(isStrikeLine('Hero has lost consciousness', combat('hero_defeat')), false);
    // Rows restored from an older tail carry no kind, only their words.
    for(const line of ['Wolf rat was hit [CRIT] for 1 slashing damage', 'Hero evaded an attack', 'Hero was hit for 7 piercing damage']) assert.equal(isStrikeLine(line), true, line);
    for(const line of ['You and Wend shingled the workshop.', 'Title earned: Back Again.', 'Hero obtained "Cheap iron sword x1"']) assert.equal(isStrikeLine(line), false, line);
});

test('in a fight the next step stays only when it is about this fight, and the way out is not said twice', () => {
    const next = {line: 'Infested field: 2 of 15 cleared.', how: 'What you cleared stays cleared.', here: true};
    const rows = leave => dockRows({logLines: 0, next, today: null, fight: 'Auto-fighting at Infested field', leave});
    assert.deepEqual(rows('').map(r => r.kind), ['fight', 'progress']);
    assert.equal(rows('')[1].hint, next.how);
    assert.deepEqual(rows('Withdraw and rest.').map(r => r.kind), ['fight', 'progress', 'leave']);
    assert.equal(rows('Withdraw and rest.')[1].hint, undefined);
});

// On a phone the card went into a column that is not drawn there, so nothing said what to do next (2026-12-25).
test('the next step is on the page at every width: with the return, in Reports, or in its own card on a stacked page', () => {
    const at = facts => dockPlace({parity: 'r3', back: false, fight: null, columns: true, notice: false, ...facts});
    assert.deepEqual(at({}), {stacked: false, away: false, nextInDock: true});
    assert.deepEqual(at({back: true}), {stacked: false, away: true, nextInDock: true});
    assert.deepEqual(at({parity: '', back: true}), {stacked: true, away: true, nextInDock: true});
    assert.deepEqual(at({parity: ''}), {stacked: true, away: false, nextInDock: false}, 'its own card shows it');
    assert.equal(at({parity: '', back: true, notice: true}).nextInDock, false);
    assert.equal(at({columns: false, parity: ''}).nextInDock, true, 'the classic layout keeps it in Reports');
});
