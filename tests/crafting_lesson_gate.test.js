import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {gradedKey} from '../src/harvest.js';

// One rule for the button, the "Known uses" link and the craft action: Wend's lesson opens the stations.
const LEATHER = {category: 'butchering', subcategory: 'items', recipe_id: 'Piece of wolf rat leather'};
const ROW = '[data-crafting_category="butchering"][data-crafting_subcategory="items"] [data-recipe_id="Piece of wolf rat leather"]';
const pelts = g => Object.values(g.internals.character.getItems()).filter(r => r.item.id === 'Rat pelt').reduce((n, r) => n + r.count, 0);
const follow = async g => {
    await g.call('openCraftingWindow'); await g.call('switchCraftingRecipesPage', 'butchering');
    await g.call('switchCraftingRecipesSubpage', 'items'); await g.click(ROW);
};

test('an old Village life with six pelts and no item log: nothing is spent before Wend, one try spends six after', async t => {
    const g = await boot(null, {seed: 19}); t.after(() => g.close());
    g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 6}]);
    const save = await g.save(); delete save.item_log; save['game version'] = 'v0.5.5.8'; for (const slice of ['skills', 'activities', 'dialogues', 'traders', 'locations', 'stances']) save[slice] ??= {};
    save.character.inventory = {'Rat pelt': {count: 6}}; save.global_flags = {...save.global_flags, is_crafting_unlocked: false};
    await g.load(save);
    assert.equal(pelts(g), 6);
    assert.equal(g.$('.choice_craft'), null, 'no crafting button yet');
    await follow(g);
    assert.match(g.text('#crafting_detail'), /Wend/, 'the page says who teaches this');
    assert.doesNotMatch(g.text('#crafting_detail'), /Ready:/);
    // The craft action itself, not only its button.
    await g.call('useRecipe', g.$(ROW + ' *'), 1); await g.settle();
    assert.equal(pelts(g), 6, 'an attempt spends nothing');

    g.internals.global_flags.is_crafting_unlocked = true;
    await follow(g);
    assert.match(g.text('#crafting_detail'), /Ready:/);
    const n = g.internals, sold = Object.entries(n.character.getItems()).filter(([, r]) => r.item.id === 'Rat pelt').map(([item_key, r]) => ({item_key, item_count: r.count}));
    n.character.removeFromInventory(sold);
    await g.save(); await g.reload();
    assert.equal(pelts(g), 0);
    await follow(g);
    assert.match(g.text('#crafting_detail'), /0\/6|missing 6 Rat pelt/, 'the discovery survives selling and a reload');
    g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 7}]);
    await follow(g);
    await g.click('#crafting_detail [data-craft-commit]'); await g.step(60); await g.settle();
    assert.equal(pelts(g), 1, 'one try spends exactly six');
    assert.deepEqual(g.errors, []);
});

test('a life that crafted through a link before the lesson was needed keeps crafting; one started since does not get round Wend', async t => {
    const g = await boot(null, {seed: 19}); t.after(() => g.close());
    g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 12}]);
    const old = await g.save(); old.total_crafting_attempts = 1; delete old.global_flags.crafting_needs_lesson;
    await g.load(old);
    assert.equal(g.internals.global_flags.is_crafting_unlocked, true);
    assert.equal(g.internals.global_flags.is_gathering_unlocked, false, 'Wend still has his tools and gathering to give');
    await follow(g); await g.click('#crafting_detail [data-craft-commit]'); await g.step(60); await g.settle();
    assert.equal(pelts(g), 6);
    await g.save(); await g.reload();
    assert.equal(g.internals.global_flags.is_crafting_unlocked, true, 'and it lasts');

    const fresh = await g.save(); fresh.total_crafting_attempts = 1; fresh.global_flags = {...fresh.global_flags, is_crafting_unlocked: false};
    await g.load(fresh);
    assert.equal(g.internals.global_flags.is_crafting_unlocked, false, 'leatherwork at the Village bench is not the lesson');
    assert.deepEqual(g.errors, []);
});

test('a failed try says what it used up and what another takes', async t => {
    const g = await boot(null, {seed: 19}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true;
    const log = () => g.text('#message_log_div');
    for (let i = 0; i < 12 && !/Failed to create/.test(log()); i++) {
        g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 6}]);
        await follow(g); await g.click('#crafting_detail [data-craft-commit]'); await g.step(60); await g.settle();
    }
    assert.match(log(), /Failed to create Piece of wolf rat leather x1\. That used up 6 Rat pelt\. Another try takes 6 Rat pelt and works about \d+% of the time\./);
});

test('the result of a try dates the pelts it spent; it never shows their batch number', async t => {
    const g = await boot(null, {seed: 19}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true;
    const at = 518010000, born = at - 180, world = 'base.frontier', facts = {born, origin_world: world, quality: 60, completeness: 'whole'};
    const specimen = {species: 'Wolf rat', key: `well-count:${born}`, born, draw: .5, size: 'ordinary', condition: 'ordinary', variant: 'ordinary', damage: {hits: 1, crits: 0, overkill: 0, type: 'physical'}};
    const item_key = JSON.stringify({id: 'Rat pelt', quality: 60, completeness: 'whole', lineage: {schema: 'oops.processed-material', revision: 1, family: 'animal-hide', facts,
        history: [{process_id: 'harvest.pelt', revision: 1, at, world_id: world, parameters: {skill: 0, tool: 0, part: 'pelt', yield: 12},
            inputs: [{item_key: JSON.stringify({id: 'harvested-carcass', specimen: specimen.key}), count: 1, facts: {born, origin_world: world, evidence: {specimen, processed_at: at}}}]}]}});
    g.internals.character.addToInventory([{item_key, count: 6}]);
    await follow(g); await g.click('#crafting_detail [data-craft-commit]'); await g.step(60); await g.settle();
    assert.match(g.text('#crafting_detail'), /Spent 6 Rat pelt \(whole, 60%\)/);
    assert.doesNotMatch(g.text('#crafting_detail'), /batch \d/);
});

test('a life that never beat a rat is still told where more pelts come from, once Hesk has named the field', async t => {
    const g = await boot(null, {seed: 20}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true;
    const field = g.internals.locations['Infested field'];
    assert.equal(field.isUnlocked(), false, 'a fresh life has not been sent there yet');
    g.internals.character.addToInventory([{item_key: gradedKey('Rat pelt', 60, 'whole'), count: 6}]);
    await follow(g); await g.click('#crafting_detail [data-craft-commit]'); await g.step(60); await g.settle();
    assert.doesNotMatch(g.text('#crafting_detail'), /Infested field/, 'a closed field is not given away');
    field.setUnlocked(); await follow(g);
    assert.match(g.text('#crafting_detail'), /Rat pelt 0\/6.*Process 6 carcasses for Rat pelt ×1 each\. .*Wolf rat \(Infested field\)\./);
    assert.doesNotMatch(g.text('#crafting_detail'), /No source met/);
});
