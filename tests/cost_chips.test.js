import test from 'node:test';
import assert from 'node:assert/strict';
import {costTags, readCost, shortNames} from '../src/ui/cost_chips.js';

test('a cost becomes one short tag, and the same thing twice becomes the sum', () => {
    const e = '1 Rank-one primeval essence', costs = [e, e, e, '2 × Primeval stone to recipient'];
    assert.deepEqual(costTags({label: 'Refine', duration: 30, costs}).map(t => t.text), ['30 min', '3 essence', 'give 2 stone']);
    assert.deepEqual(costTags({label: 'Study it · 5 min', duration: 5, costs: ['Entrust 1 × Lattice keepsake · study specimen for this work']}).map(t => t.text), ['lend 1 keepsake']);
    assert.deepEqual(costTags({label: 'Chores · 120 min', duration: 120}), [], 'the name already says how long');
    assert.match(costTags({costs})[0].full, /^Uses 3 Rank-one primeval essence$/);
});

test('no short name could mean two things, and an unknown shape is shown whole', () => {
    const n = shortNames(['1 × Blue moon orchid', '1 × Red moon orchid', '4 coins', '1 × Flask of Cure for Boils']);
    assert.equal(n.get('Blue moon orchid'), 'Blue moon orchid'); assert.equal(n.get('Red moon orchid'), 'Red moon orchid'); assert.equal(n.get('coins'), 'coins'); assert.equal(n.get('Flask of Cure for Boils'), 'Flask of Cure for Boils');
    assert.equal(readCost('a favor owed').name, 'a favor owed'); assert.equal(costTags({costs: ['a favor owed']})[0].text, 'a favor owed');
});

test('one of something named in the plural never reads "1 slugs"', () => {
    assert.deepEqual(costTags({costs: ['1 × stewed horned slugs', '2 × dried nettles', '1 × glass']}).map(t => t.text), ['slugs ×1', '2 nettles', '1 glass']);
});
