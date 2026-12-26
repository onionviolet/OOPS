import test from 'node:test';
import assert from 'node:assert/strict';
import {createCenterModes} from '../src/center_modes.js';
import {recipeRowSummary, recipeStateWord} from '../src/crafting_visibility.js';
import {startNeighbors, neighborAction, neighborView, HANDS_BUSY} from '../src/neighbors.js';

const frame = idle => ({worldId: 'base.frontier', location: 'Village', alive: true, idle, clock: 100, day: 3, calendarMinute: 3 * 1440 + 600, money: 500, have: () => 99, lots: () => [], level: () => 20});

test('recipes opened over work go back to the work, and stay open when it ends', () => {
    const stopped = [], modes = createCenterModes(() => {});
    modes.open('activity', () => stopped.push('activity'));
    modes.open('crafting', () => stopped.push('crafting'));
    modes.back();
    assert.equal(modes.mode, 'activity');
    assert.deepEqual(stopped, ['crafting']); // leaving the recipes never stops the job
    modes.open('crafting', () => {});
    modes.local(); // the job ran out
    assert.equal(modes.mode, 'crafting');
    modes.local(); // moving on closes it like before
    assert.equal(modes.mode, 'local');
});

test('recipes opened with free hands still close when the place is drawn again', () => {
    const modes = createCenterModes(() => {});
    modes.open('crafting', () => {});
    modes.local();
    assert.equal(modes.mode, 'local');
});

test('a recipe you could make says so during work, and is not counted as ready', () => {
    const state = {available: false, waiting: true, amount: 3, requirements: [{missing: false}], reasons: ['your hands are busy']};
    assert.equal(recipeRowSummary(state).short, '3 once free');
    assert.equal(recipeStateWord(state), 'blocked');
});

test('Village folk can be read about during work and nothing they offer can be started', () => {
    const state = startNeighbors(1), before = structuredClone(state), busy = frame(false);
    const offers = neighborView(state, frame(true)).people.flatMap(p => p.trouble?.options || []).filter(o => !o.disabled);
    assert.ok(offers.length > 0);
    // What is told is the same either way, so the next step on screen does not change with the work.
    assert.deepEqual(neighborView(state, busy), neighborView(state, frame(true)));
    for (const offer of offers) {
        const result = neighborAction(state, busy, offer.id);
        assert.equal(result.ok, false);
        assert.deepEqual(result.messages, [HANDS_BUSY]);
        assert.deepEqual(result.state, before);
    }
    assert.equal(neighborAction(state, frame(true), offers[0].id).ok, true);
});
