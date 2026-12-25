import test from 'node:test';
import assert from 'node:assert/strict';
import {benchUseWords} from '../src/hide_binding.js';

const item = (id, material_type) => ({id, material_type, getInventoryKey: () => JSON.stringify({id})});

test('a raw pelt points to Wend’s bench, but only once he has taught the player', () => {
    const pelt = item('Rat pelt', 'pelt');
    assert.equal(benchUseWords(pelt), '', 'nothing before his first lesson');
    // The bench hides his lesson behind its own first button, so the page names that button too.
    assert.match(benchUseWords(pelt, {taught: true}), /choose “Follow local people and work”, then take his lesson.*free/);
    assert.doesNotMatch(benchUseWords(pelt, {taught: true, following: true}), /Follow local people/);
    const known = benchUseWords(pelt, {taught: true, known: true});
    assert.match(known, /one hide and one rough wood log/);
    assert.match(known, /may tear/, 'the risk is said before anything is spent');
});

test('other things say nothing about the bench', () => {
    for (const other of [item('Rough wood log', 'wood'), item('Linen cloth', 'cloth'), item('Stale bread')]) assert.equal(benchUseWords(other, {taught: true, known: true}), '');
});
