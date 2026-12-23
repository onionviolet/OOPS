import test from 'node:test';
import assert from 'node:assert/strict';
import {materialGroups,mergeNeeds,onePerName,feedOrder} from '../src/crafting_home.js';

const lot = (key, name, state = 'untried', count = 1) => ({key, name, count, props: [{label: 'sap', state, value: state === 'known' ? 3 : undefined}]});

test('lots that read the same share a row until an examination tells them apart', () => {
    const same = materialGroups([lot('a', 'Low rushwort'), lot('b', 'Low rushwort'), lot('c', 'Low reed', 'untried', 2)]);
    assert.deepEqual(same.map(g => [g.lots[0].name, g.count]), [['Low rushwort', 2], ['Low reed', 2]]);
    assert.equal(materialGroups([lot('a', 'Low rushwort', 'known'), lot('b', 'Low rushwort')]).length, 2);
});
test('a quantity spread over lots reads as one need', () => {
    const rows = [lot('a', 'Low rushwort'), lot('b', 'Low rushwort')];
    assert.deepEqual(mergeNeeds([{key: 'a', qty: 1}, {key: 'b', qty: 1}], rows), [{label: 'Low rushwort', have: 2, need: 2}]);
    assert.equal(onePerName([{name: 'Low rushwort', cost: 1}, {name: 'Low rushwort', cost: 1}]).length, 1);
});

test('feed order names each material once, at its first position', () => {
    const rows = [{key: 'a1', id: 'a'}, {key: 's', id: 's'}, {key: 'a2', id: 'a'}];
    assert.deepEqual(feedOrder(['a1', 's', 'a2'], rows).map(m => m.key), ['a1', 's']);
});
