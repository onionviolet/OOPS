// Cloth and logs from the Village home supplier may never be worth more at a stall than they cost.
// (Furniture sells for about its cost and falls after a few, so it cannot be run in circles.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {HOME_SUPPLIES} from '../src/home_content.js';
import {DIALS, TIERS, CAUSES} from '../src/economy_standing.js';
import {round_item_price} from '../src/misc.js';
import {loadNative} from './helpers/native_loader.mjs';

// Every reason a trader has to pay more, all at once: the best standing, the best district name, pity and a shortage.
const best = Math.max(...TIERS.map(t => t.sell)) * (1 + DIALS.regionRep.cap)
    * Object.values(CAUSES).reduce((n, c) => n * Math.max(1, c.sell), 1);

test('the home supplier never sells below what a trader could pay for the same thing', async () => {
    const {item_templates} = await loadNative(`export {item_templates} from './src/items.js';`);
    const cheap = [];
    for (const [id, row] of Object.entries(HOME_SUPPLIES)) {
        const paid = round_item_price(item_templates[id].getBaseValue() * best);
        if (row.price < paid) cheap.push(`${id}: costs ${row.price}, sells for up to ${paid}`);
    }
    assert.deepEqual(cheap, []);
});

test('a piece worth less than what goes into it says so, and one worth more stays quiet', async () => {
    const {lossWords} = await import('../src/material_choice_view.js'), money = n => `${n}W`;
    assert.equal(lossWords({sells: 98, inputs: 250, count: 5, name: 'Linen cloth', money}), 'A piece you make now would sell for about 98W. The 5 Linen cloth in it sell for 250W.');
    assert.equal(lossWords({sells: 30, inputs: 12, count: 1, name: 'Processed rough wood', money}), '');
    assert.equal(lossWords({sells: 0, inputs: 12, count: 1, name: 'Processed rough wood', money}), '');
});

test('the cloth row on the page says the loss in words, never as page code', async t => {
    const g = await boot(null, {seed: 5}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true; g.internals.character.addToInventory([{item_id: 'Linen cloth', count: 10}]); await g.step(1);
    await g.call('openCraftingWindow'); await g.settle(); await g.call('switchCraftingRecipesPage', 'crafting'); await g.call('switchCraftingRecipesSubpage', 'equipment'); await g.settle();
    const gloves = g.$('[data-crafting_subcategory="equipment"] [data-recipe_id="Gloves"]');
    if (!gloves.querySelector('.material_loss')) { gloves.children[0].click(); await g.settle(); }
    const loss = gloves.querySelector('.material_loss').textContent;
    assert.match(loss, /would sell for about .*The 2 Linen cloth in it sell for 10C/); assert.doesNotMatch(loss, /[<>]/);
});
