// A rat pelt's own page has to answer "what is this for?" before you sell it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {knownRecipeVariants, knownUseLinks, knownUsesHTML} from '../src/recipe_connections.js';
import {craftingLockWords, busyReason} from '../src/locked_control.js';
import {datedLotName} from '../src/harvest_pack.js';
import {emptyMaterialWords} from '../src/crafting_selection_detail.js';
import {loadNative} from './helpers/native_loader.mjs';

const N = await loadNative('export {getItemFromKey} from "./src/items.js"; export {planProcessedMaterial} from "./src/material_lineage.js"; export {gradedKey} from "./src/harvest.js";');

const on = () => true;
const recipes = {
    butchering: {items: {Leather: {name: 'Leather', isUnlocked: on, materials: [{material_id: 'Pelt', count: 6}], result: {result_id: 'Leather'}}}},
    crafting: {equipment: {
        Shirt: {name: 'Shirt', isUnlocked: on, recipe_type: 'component', materials: [{material_id: 'Leather', count: 5, result_id: 'Vest'}]},
        Shoes: {name: 'Shoes', isUnlocked: on, recipe_type: 'component', materials: [{material_id: 'Leather', count: 2, result_id: 'Boots'}, {material_id: 'Snakeskin', count: 2, result_id: 'Snake boots'}]},
    }},
};
const templates = {Pelt: {id: 'Pelt'}, Leather: {id: 'Leather'}, Vest: {}, Boots: {}};
const uses = known => knownUseLinks(templates.Pelt, knownRecipeVariants(recipes, id => known.includes(id), templates), {recipes, isKnown: id => known.includes(id)});

test('a use says how many it takes', () => {
    assert.deepEqual(uses(['Pelt']).map(u => [u.label, u.note]), [['Leather · butchering', 'Takes 6.']]);
});

test('and what the result goes into, once you own something made from it', () => {
    assert.equal(uses(['Pelt', 'Vest'])[0].note, 'Takes 6. Then 2 make Shoes, 5 make Shirt.');
    assert.doesNotMatch(uses(['Pelt', 'Vest'])[0].note, /nake/, 'nothing about what you have not met');
});

test('the item panel beside the inventory says it too', () => {
    const isKnown = id => ['Pelt', 'Vest'].includes(id);
    assert.match(knownUsesHTML(templates.Pelt, knownRecipeVariants(recipes, isKnown, templates), {recipes, isKnown}), /Leather · butchering <small>Takes 6\. Then 2 make Shoes, 5 make Shirt\.<\/small><\/button>/);
});

test('a skinned pelt says when, not which program step made it', () => {
    const raw = N.gradedKey('Rat pelt', 60, 'whole');
    const made = (id, at) => N.getItemFromKey(N.planProcessedMaterial({stock: {[raw]: 1}, inputs: [{item_key: raw, count: 1}], output: {id: 'Rat pelt', family: 'animal-hide', count: 1},
        process: {id, revision: 1, at, world_id: 'base.frontier', parameters: {}}, sourceFacts: {[raw]: {born: 12, origin_world: 'base.frontier'}}}).item_key).description;
    const text = made('harvest.pelt', 1500);
    assert.match(text, /Skinned 02\/01 01:00\./);
    assert.doesNotMatch(text, /harvest\.|cohort|game minute|1500|ungraded/);
    const smoked = made('hide.smoked', 1500);
    assert.match(smoked, /smoked/);
    assert.doesNotMatch(smoked, /cohort|game minute|hide\./);
});

test('the sell list dates a lot instead of numbering it', () => {
    assert.equal(datedLotName('Rat pelt (whole, 60% quality) · batch 1500', 1500), 'Rat pelt (whole, 60% quality) · 02/01 01:00');
    assert.equal(datedLotName('Stale bread', undefined), 'Stale bread');
});

test('locked crafting names what is missing: the craft, or the bench', () => {
    assert.equal(craftingLockWords(false), 'You haven’t learned to craft yet. Wend will teach you once you clear the rats from the Infested field and tell Old Hesk. He also teaches people who help him: look for his jobs under Village folk.');
    assert.match(craftingLockWords(true), /^No crafting station is available here\./);
    // Busy hands are the reason then, not a missing bench.
    assert.equal(craftingLockWords(true, true), 'Finish or stop your current work first.');
    assert.equal(craftingLockWords(false, true), craftingLockWords(false));
    assert.match(busyReason({working: true}), /^Finish your current work first\. Looking through the Journal doesn’t stop it\.$/);
    assert.equal(busyReason({talking: true, working: true}), 'Finish the conversation first.');
    assert.doesNotMatch(busyReason(), /Journal/); // a fight, a trade or sleep
});

test('a recipe with nothing to pick says so', () => {
    assert.equal(emptyMaterialWords(0), 'You haven’t found anything to make this from yet.');
    assert.equal(emptyMaterialWords(2), 'Select a material to review the result and its quality.');
});
