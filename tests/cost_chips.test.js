import test from 'node:test';
import assert from 'node:assert/strict';
import {counted, costTags, priceWords, shortNames} from '../src/ui/cost_chips.js';

const item = (amount, label, use = 'uses') => ({kind: 'item', id: label, label, amount, use, listed: true}), says = (...takes) => costTags({takes}).map(t => t.text);
test('each thing an act takes is one short tag, after the time', () => {
    const essence = {kind: 'energy', id: 'primeval', label: 'Rank-one primeval essence', amount: 3, use: 'uses', listed: true};
    assert.deepEqual(costTags({label: 'Refine', duration: 30, takes: [essence, item(2, 'Primeval stone', 'gives')]}).map(t => t.text), ['30 min', '3 essence', '2 stones']);
    assert.deepEqual(costTags({label: 'Study it · 5 min', duration: 5, takes: [item(1, 'Lattice keepsake · study specimen', 'borrows')]}).map(t => t.text), ['needs 1 keepsake']);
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
    assert.deepEqual(says(item(1, 'Shelter gloves', 'borrows')), ['needs 1 pair of gloves']); assert.equal(counted(2, 'leaf'), '2 leaves'); assert.equal(counted(1, 'teeth'), '1 tooth'); assert.equal(counted(1, 'glass'), '1 glass');
});

test('"costs" is what you lose and "needs" is what you keep, each thing once, and the two never mix', () => {
    const act = {label: 'Bind', costs: [], takes: [item(2, 'Primeval stone', 'gives'), item(1, 'Shelter gloves', 'borrows'), {kind: 'energy', id: 'e', label: 'Soul essence', amount: 3, use: 'uses', listed: true}, item(5, 'Half stone · 5 parts left'), item(4, 'Moon Orchid petal · opening lot'), item(6, 'Wolf meat · jin')]};
    assert.deepEqual(priceWords(act), ['costs 2 Primeval stones, 3 Soul essence, 5 Half stones (5 parts left), 4 Moon Orchid petals, 6 jin of Wolf meat', 'needs 1 pair of Shelter gloves']);
    assert.deepEqual(priceWords({label: 'Lend', takes: [item(1, 'School wand', 'returns')]}), ['hand back 1 School wand']); assert.deepEqual(priceWords({label: 'Set', takes: [item(1, 'Iron plate', 'leaves')]}), ['leave 1 Iron plate']);
    assert.deepEqual(priceWords({label: 'Rest', takes: []}), []); assert.deepEqual(priceWords({label: 'Old', costs: ['2 coins']}), ['costs 2 coins']);
});
