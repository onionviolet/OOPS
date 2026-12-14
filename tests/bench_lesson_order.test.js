// W-OOPS3 (Dec 14): the bench lesson was offered before the player had met the old craftsman,
// who hands over the old tools in his first talk. The lesson now waits for that talk.
import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteMender} from '../src/material_apprentice.js';

const state = () => ({clock: 0, actors: {player: {facts: {}, sources: {}}}});
const lesson = extra => quoteMender({action: 'lesson', state: state(), inventory: {}, world: 'base.frontier', location: 'Village', craftsmanHere: true, ...extra});

test('the bench lesson waits until the craftsman has handed over his tools', () => {
    const before = lesson({craftsmanTaught: false});
    assert.equal(before.eligible, false);
    assert.match(before.reason, /Talk with the old craftsman first/);
    assert.equal(lesson({craftsmanTaught: true}).eligible, true);
});
test('the repair shift is not gated by the first talk, and a caller without the flag keeps the old behaviour', () => {
    assert.equal(lesson({}).eligible, true);
    const s = state(); s.actors.player.facts['mender.methodsKnown'] = true;
    assert.equal(quoteMender({action: 'shift', state: s, inventory: {}, world: 'base.frontier', location: 'Village', craftsmanHere: true, craftsmanTaught: false}).eligible, true);
});
