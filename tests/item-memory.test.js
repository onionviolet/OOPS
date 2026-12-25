import test from 'node:test';
import assert from 'node:assert/strict';
import {recordAcquisitions} from '../src/acquisition.js';
import {createExpansionState} from '../src/expansion_engine.js';
import {persistExpansionPlan} from '../src/expansion_persistence.js';
import {FORT, registerFortRecipes} from '../src/fork_fort_content.js';
import {stageNativeTrade} from '../src/native_trade_transaction.js';
import {knownRecipeVariants, knownUseLinks} from '../src/recipe_connections.js';
import {encodeSaveFile, importSaveFile} from '../src/save_files.js';
import {prepareV06Save} from '../src/save_migration.js';

const key = id => JSON.stringify({id});
const linen = key(FORT.linen);
const getItem = inventoryKey => ({id: JSON.parse(inventoryKey).id});
const fixture = () => ({
    'game version': 'v0.6', 'current location': 'Village',
    'current time': {year: 999, month: 4, day: 1, hour: 8, minute: 0},
    character: {name: 'Hero', money: 10, xp: {total_xp: 0}, equipment: {}},
    locations: {}, npcs: {},
    levels: {person: {main_character: {total_xp: 0, skill_xp: {}}}},
    inventories: {
        person: {main_character: {[linen]: {count: 1}}},
        trader: {villageTrader: {[key(FORT.wool)]: {count: 1}}},
    },
    availabilities: {recipe: {[FORT.linenRecipe]: 1, [FORT.woolRecipe]: 0}},
    global_flags: {is_crafting_unlocked: false},
});

async function importAndReload(save) {
    let bytes;
    await importSaveFile(encodeSaveFile(JSON.stringify(save)), {
        currentVersion: 'v0.6', key: 'synthetic save',
        preflight: prepareV06Save,
        storage: {setItem(_key, value) { bytes = value; }},
    });
    return prepareV06Save(JSON.parse(bytes));
}

function uses(save, id) {
    const recipes = {crafting: {items: {}}, smelting: {items: {}}};
    registerFortRecipes({recipes, ItemRecipe: class {
        constructor(definition) { Object.assign(this, definition); }
        isUnlocked() { return Boolean(save.availabilities.recipe[this.id] & 1); }
    }});
    const isKnown = itemId => save.item_log?.[itemId]?.number > 0;
    return knownUseLinks({id}, knownRecipeVariants(recipes, isKnown, {}), {recipes, isKnown});
}

function sellLastLinen(save) {
    const player = {[linen]: 1};
    const quote = {vendorId: 'villageTrader', region: 'Village', buy: [], buyValue: 0,
        sell: [{item_key: linen, count: 1}], sellValue: 2};
    const plan = stageNativeTrade({
        state: createExpansionState(), gameplay: {player: {inventory: player, skills: {}, reputation: {}}},
        owners: {player, vendor: {[key(FORT.wool)]: 1}}, money: save.character.money,
        market: {}, itemLog: save.item_log, quote, currentQuote: quote, getItem,
    });
    return JSON.parse(persistExpansionPlan(plan, {
        createSave: () => JSON.stringify(save), key: 'synthetic save', storage: {setItem() {}},
        bindings: {player: {category: 'person', id: 'main_character'}},
        ownershipBindings: {vendor: {category: 'trader', id: 'villageTrader'}},
    }));
}

async function assertRememberedAfterSale(save) {
    const learnedUses = uses(save, FORT.linen);
    assert.deepEqual(learnedUses.map(use => use.label), ['Unravel fort linen · crafting']);
    const restored = await importAndReload(sellLastLinen(save));
    assert.deepEqual(restored.inventories.person.main_character, {});
    assert.equal(restored.inventories.trader.villageTrader[linen].count, 1);
    assert.deepEqual(restored.item_log, save.item_log);
    assert.deepEqual(uses(restored, FORT.linen), learnedUses);
    assert.deepEqual(restored.availabilities, save.availabilities);
    assert.equal(restored.global_flags.is_crafting_unlocked, false);
}

test('a logged linen use survives selling the last piece and importing the save', async () => {
    const save = fixture();
    save.item_log = recordAcquisitions({}, [{key: linen, count: 4}], getItem);
    await assertRememberedAfterSale(await importAndReload(save));
});

test('import remembers held linen from a save without an item log, including after sale and reload', async () => {
    const save = fixture();
    const restored = await importAndReload(save);
    assert.equal(restored.item_log?.[FORT.linen]?.number, 1);
    assert.equal(restored.item_log[FORT.wool], undefined, 'vendor stock is not player knowledge');
    assert.deepEqual(restored.availabilities, save.availabilities);
    assert.equal(restored.global_flags.is_crafting_unlocked, false);
    assert.equal(Object.hasOwn(save, 'item_log'), false);
    await assertRememberedAfterSale(restored);
});

test('a legacy character inventory can recover a pelt without opening a locked recipe', async () => {
    const save = fixture();
    save['game version'] = 'v0.5.5.30';
    save.character.inventory = {[key('Rat pelt')]: {count: 2}, [linen]: {count: 1}};
    save.skills = {};
    save.activities = {};
    save.dialogues = {};
    save.traders = {};
    save.availabilities.recipe[FORT.linenRecipe] = 0;
    const restored = await importAndReload(save);
    assert.equal(restored.item_log?.['Rat pelt']?.number, 2);
    assert.equal(restored.item_log?.[FORT.linen]?.number, 1);
    assert.deepEqual(uses(restored, FORT.linen), []);
    assert.equal(restored.global_flags.is_crafting_unlocked, false);
});

test('the native loader still owns pre-log versions and current repairs are idempotent', () => {
    const save = fixture();
    save.character.inventory = {[linen]: {count: 2}};
    save['game version'] = 'v0.5.5.8';
    assert.equal(prepareV06Save(save).item_log, undefined);
    save['game version'] = 'v0.5.5.9';
    const repaired = prepareV06Save(save);
    assert.equal(repaired.item_log[FORT.linen].number, 2);
    assert.deepEqual(prepareV06Save(repaired).item_log, repaired.item_log);
});
