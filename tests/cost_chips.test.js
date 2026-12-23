import test from 'node:test';
import assert from 'node:assert/strict';
import {counted, costTags, readCost, shortNames} from '../src/ui/cost_chips.js';

test('a cost becomes one short tag, and the same thing twice becomes the sum', () => {
    const e = '1 Rank-one primeval essence', costs = [e, e, e, '2 × Primeval stone to recipient'];
    assert.deepEqual(costTags({label: 'Refine', duration: 30, costs}).map(t => t.text), ['30 min', '3 essence', '2 stones']);
    assert.deepEqual(costTags({label: 'Study it · 5 min', duration: 5, costs: ['Entrust 1 × Lattice keepsake · study specimen for this work']}).map(t => t.text), ['lend 1 keepsake']);
    assert.deepEqual(costTags({label: 'Chores · 120 min', duration: 120}), [], 'the name already says how long');
    assert.match(costTags({costs})[0].full, /^Uses 3 Rank-one primeval essence$/);
});

test('no short name could mean two things, and an unknown shape is shown whole', () => {
    const n = shortNames(['1 × Blue moon orchid', '1 × Red moon orchid', '4 coins', '1 × Flask of Cure for Boils']);
    assert.equal(n.get('Blue moon orchid'), 'Blue moon orchid'); assert.equal(n.get('Red moon orchid'), 'Red moon orchid'); assert.equal(n.get('coins'), 'coins'); assert.equal(n.get('Flask of Cure for Boils'), 'Flask of Cure for Boils');
    assert.equal(readCost('a favor owed').name, 'a favor owed'); assert.equal(costTags({costs: ['a favor owed']})[0].text, 'a favor owed');
});

test('every tag has one form, number first, with the right plural', () => {
    const says = (...costs) => costTags({costs}).map(t => t.text);
    assert.deepEqual(says('1 × Stewed horned slugs', '2 × Dried nettles', '1 × Crushed snake fangs'), ['1 slug', '2 nettles', '1 fang']);
    assert.deepEqual(says('2 × Primeval stone to recipient', '3 stamina'), ['2 stones', '3 stamina']); assert.deepEqual(says('1 × Primeval stone'), ['1 stone']);
    assert.deepEqual(says('2 × Jar of spirit lees'), ['2 jars of spirit lees']); assert.deepEqual(says('1 × Flask of Cure for Boils'), ['1 flask of Cure for Boils']);
    assert.deepEqual(says('Entrust 1 × Shelter gloves for this work'), ['lend 1 pair of gloves']); assert.equal(counted(2, 'leaf'), '2 leaves'); assert.equal(counted(1, 'teeth'), '1 tooth'); assert.equal(counted(1, 'glass'), '1 glass');
});
