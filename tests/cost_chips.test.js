import test from 'node:test';
import assert from 'node:assert/strict';
import {counted, costTags, shortNames} from '../src/ui/cost_chips.js';

const item = (amount, label, use = 'uses') => ({kind: 'item', id: label, label, amount, use, listed: true}), says = (...takes) => costTags({takes}).map(t => t.text);
test('each thing an act takes is one short tag, after the time', () => {
    const essence = {kind: 'energy', id: 'primeval', label: 'Rank-one primeval essence', amount: 3, use: 'uses', listed: true};
    assert.deepEqual(costTags({label: 'Refine', duration: 30, takes: [essence, item(2, 'Primeval stone', 'gives')]}).map(t => t.text), ['30 min', '3 essence', '2 stones']);
    assert.deepEqual(costTags({label: 'Study it · 5 min', duration: 5, takes: [item(1, 'Lattice keepsake · study specimen', 'borrows')]}).map(t => t.text), ['borrows 1 keepsake']);
    assert.deepEqual(costTags({label: 'Chores · 120 min', duration: 120}), [], 'the name already says how long');
    assert.match(costTags({takes: [essence]})[0].full, /^Uses 3 Rank-one primeval essence$/);
});

test('no short name could mean two things', () => {
    const n = shortNames(['Blue moon orchid', 'Red moon orchid', 'coins', 'Flask of Cure for Boils']);
    assert.equal(n.get('Blue moon orchid'), 'Blue moon orchid'); assert.equal(n.get('Red moon orchid'), 'Red moon orchid'); assert.equal(n.get('coins'), 'coins'); assert.equal(n.get('Flask of Cure for Boils'), 'Flask of Cure for Boils');
});

test('every tag has one form, number first, with the right plural', () => {
    assert.deepEqual(says(item(1, 'Stewed horned slugs'), item(2, 'Dried nettles'), item(1, 'Crushed snake fangs')), ['1 slug', '2 nettles', '1 fang']);
    assert.deepEqual(says(item(3, 'Cold loaf')), ['3 loaves']); assert.deepEqual(says(item(1, 'Primeval stone')), ['1 stone']);
    assert.deepEqual(says(item(2, 'Jar of spirit lees')), ['2 jars of spirit lees']); assert.deepEqual(says(item(1, 'Flask of Cure for Boils')), ['1 flask of Cure for Boils']);
    assert.deepEqual(says(item(1, 'Shelter gloves', 'borrows')), ['borrows 1 pair of gloves']); assert.equal(counted(2, 'leaf'), '2 leaves'); assert.equal(counted(1, 'teeth'), '1 tooth'); assert.equal(counted(1, 'glass'), '1 glass');
});
