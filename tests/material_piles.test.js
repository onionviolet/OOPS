// Piles of the same stock add up for every part, whenever each was made.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pileWords} from '../src/material_choice_view.js';
import {componentChoices, componentInputLots, recipeMaterialOutput} from '../src/processed_materials.js';
import {boot} from '../scripts/headless/runner.mjs';

const world = 'base.frontier', board = 'Processed rough wood', base = 'Simple wooden shield base', all = () => true;
const sawn = clock => recipeMaterialOutput({resultId: board, recipeId: board, count: 1, clock, world,
    allocations: [{item_key: JSON.stringify({id: 'Rough wood log'}), count: 1}]});
const bag = (id, rows) => Object.fromEntries(rows.map(([key, count]) => [key, {count, item: {id, quality: JSON.parse(key).quality, getInventoryKey: () => key}}]));
const pelt = 'Processed rat pelt', cape = 'Rat pelt cape';
const hide = (at, quality, facts = {}, process_id = pelt) => JSON.stringify({id: pelt, quality, lineage: {facts: {quality, ...facts}, history: [{process_id, at}]}});

test('boards sawn at different times make one shield base, and one row stands for them all', () => {
    const own = bag(board, [[sawn(1000), 2], [sawn(1020), 1], [JSON.stringify({id: board}), 3]]);
    const lots = componentInputLots(own, sawn(1020), base, world, all);
    assert.deepEqual(lots[0], {item_key: sawn(1020), count: 1}, 'the chosen pile goes first');
    assert.equal(lots.reduce((n, l) => n + l.count, 0), 6);
    assert.equal(componentInputLots(own, sawn(1020), base, world, k => k !== sawn(1000)).length, 2, 'a held pile is left alone');
    const rows = componentChoices(Object.values(own), base, world, all, sawn(1020));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].entry.item.getInventoryKey(), sawn(1020), 'the row keeps the pile you had chosen');
    assert.equal(componentChoices(Object.values(own), base, world, k => k !== sawn(1000)).length, 2, 'a held pile keeps a row of its own');
});

test('a different quality, condition or treatment, or a tracked origin, is not the same stock', () => {
    const own = bag(pelt, [[hide(1, 80), 2], [hide(2, 80), 3], [hide(3, 75), 5], [hide(4, 80, {treatment: 'smoked'}), 5],
        [hide(5, 80, {completeness: 'damaged'}), 5], [hide(6, 80, {}, 'mender.reclaim'), 5]]);
    assert.deepEqual(componentInputLots(own, hide(1, 80), cape, world, all), [{item_key: hide(1, 80), count: 2}, {item_key: hide(2, 80), count: 3}]);
    assert.equal(componentInputLots(own, hide(6, 80, {}, 'mender.reclaim'), cape, world, all).length, 1);
    assert.equal(componentChoices(Object.values(own), cape, world, all).length, 5);
});

test('the page only explains a shortfall when there is enough in all but not of one kind', () => {
    assert.equal(pileWords({need: 12, name: pelt, total: 14, kinds: 3, best: 8}),
        'You carry 14 Processed rat pelt of 3 different kinds. This takes 12 of the same quality and treatment, and the most you have of one is 8.');
    assert.equal(pileWords({need: 6, name: board, total: 14, kinds: 1, best: 14}), '');
    assert.equal(pileWords({need: 12, name: pelt, total: 9, kinds: 3, best: 4}), '', 'simply too few needs no lesson');
    assert.equal(pileWords({need: 6, name: pelt, total: 9, kinds: 2, best: 7}), '');
});

test('own-sawn boards make a shield base; stopping or reloading on the way touches no pile', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true;
    const mine = id => Object.entries(g.internals.character.getItems()).filter(([, r]) => r.item.id === id).map(([key, r]) => [key, r.count]);
    const piles = () => Object.fromEntries(mine(board)), bases = () => mine(base).reduce((n, [, count]) => n + count, 0);
    g.internals.character.addToInventory(Array.from({length: 7}, (_, i) => ({item_key: sawn(1000 + i * 20), count: 2}))); await g.step(1);
    const row = '[data-crafting_category="woodworking"][data-crafting_subcategory="components"] [data-recipe_id="Shield base"]';
    const open = async () => {
        await g.call('openCraftingWindow');
        await g.call('switchCraftingRecipesPage', 'woodworking'); await g.call('switchCraftingRecipesSubpage', 'components'); await g.settle();
        if (g.$(row).children[1].classList.contains('folded_material_list')) { g.$(row).children[0].click(); await g.settle(); }
    };
    const press = async amount => { await open(); await g.click(`${row} [data-material-craft="${amount}"]`); await g.settle(); };
    const stop = async () => { await g.click('#making_in_actions button'); await g.settle(); };
    const before = piles();
    assert.equal(Object.keys(before).length, 7);
    await open();
    assert.equal(g.$$(`${row} .selectable_material`).length, 1);
    assert.match(g.text(`${row} .selectable_material`), /14\/6 carried · 2 attempts/);
    assert.equal(g.$(`${row} .material_piles`), null);
    await press('Infinity'); await g.step(200); await stop();
    assert.deepEqual(piles(), before, 'Stop leaves the same piles with the same counts');
    await press('Infinity'); await g.step(60); await g.save(); await g.reload();
    assert.deepEqual(piles(), before, 'so does a save in the middle');
    await g.step(99); assert.equal(bases(), 0);
    await g.step(1); assert.equal(bases(), 1);
    await g.step(30); await stop();
    const left = piles();
    assert.equal(Object.values(left).reduce((n, count) => n + count, 0), 8, 'one base takes six boards, and stopping the second takes none');
    assert.ok(Object.entries(left).every(([key, count]) => before[key] === count), 'whole piles go first, one after another');
    await g.importFile(await g.exportFile());
    assert.deepEqual(piles(), left);
    assert.deepEqual(g.errors, []);
});
