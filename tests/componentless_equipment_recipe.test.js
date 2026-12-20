import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNative} from './helpers/native_loader.mjs';

const {recipes, item_templates} = await loadNative(
    'export {recipes} from "./src/crafting_recipes.js";export {item_templates} from "./src/items.js";',
    {prefix: 'componentless-recipe-'});

// Cape templates are Cape instances with no `.cape` flag; the recipe once read that flag
// and crashed with "result_class is not a constructor" for every variant.
test('every componentless recipe material crafts its listed result', () => {
    const componentless = Object.values(recipes.crafting.equipment)
        .filter(recipe => recipe.recipe_type === 'componentless');
    assert.ok(componentless.length > 0);
    for(const recipe of componentless) {
        for(const {material_id, result_id} of recipe.materials) {
            const made = recipe.getResult(item_templates[material_id], 1);
            assert.equal(made.id, result_id, `${recipe.name} from ${material_id}`);
            assert.equal(made.equip_slot, item_templates[result_id].equip_slot);
            assert.equal(made.constructor, item_templates[result_id].constructor);
        }
    }
});
