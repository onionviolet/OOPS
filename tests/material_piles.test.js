import test from 'node:test';
import assert from 'node:assert/strict';
import {pileWords} from '../src/material_choice_view.js';
import {pileFromOneTry, componentInputLots, recipeMaterialOutput} from '../src/processed_materials.js';

const world = 'base.frontier', board = 'Processed rough wood', base = 'Simple wooden shield base';
const sawn = clock => recipeMaterialOutput({resultId: board, recipeId: board, count: 1, clock, world,
    allocations: [{item_key: JSON.stringify({id: 'Rough wood log'}), count: 1}]});

test('boards sawn at different times stay in separate piles, and the page says so', () => {
    const inventory = Object.fromEntries([1000, 1020].map(clock => [sawn(clock), {count: 1, item: {id: board}}]));
    assert.equal(Object.keys(inventory).length, 2);
    // Today's rule: a shield base takes one pile, a medium handle adds them up. If that changes, these words must go.
    assert.equal(componentInputLots(inventory, sawn(1000), base, world, () => true).length, 1);
    assert.equal(componentInputLots(inventory, sawn(1000), 'Simple wooden medium handle', world, () => true).length, 2);
    assert.equal(pileFromOneTry(board, base, world), 3);
    assert.equal(pileFromOneTry(board, 'Simple wooden medium handle', world), 0);
    assert.equal(pileFromOneTry('Iron ingot', 'Iron short blade', world), 1);
    assert.equal(pileWords({need: 6, name: board, total: 14, piles: 12, best: 2, perTry: 3}),
        'You carry 14 Processed rough wood in 12 piles. This takes all 6 from one pile, and your biggest has 2. '
        + 'Each try at making it starts a new pile of at most 3, so what you make yourself can’t fill this yet.');
});

test('the warning also comes before any wood is spent, and not when a pile is enough', () => {
    assert.match(pileWords({need: 6, name: board, total: 0, piles: 0, best: 0, perTry: 3}), /^This takes all 6 Processed rough wood from one pile\. Each try/);
    assert.equal(pileWords({need: 6, name: board, total: 9, piles: 2, best: 7, perTry: 3}), '');
    assert.equal(pileWords({need: 3, name: board, total: 1, piles: 1, best: 1, perTry: 3}), '');
});
