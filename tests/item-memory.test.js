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
const getItem = JSON.parse;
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

function sellStacks(save, keys) {
    const player = Object.fromEntries(Object.entries(save.inventories.person.main_character)
        .map(([itemKey, item]) => [itemKey, item.count]));
    const quote = {vendorId: 'villageTrader', region: 'Village', buy: [], buyValue: 0,
        sell: keys.map(itemKey => ({item_key: itemKey, count: player[itemKey]})), sellValue: 2};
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
    const restored = await importAndReload(sellStacks(save, [linen]));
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

test('partial logs recover carried linen and graded pelts through repeated imports and final sale', async () => {
    const save = fixture();
    const lowPelt = JSON.stringify({id: 'Rat pelt', quality: 55});
    const highPelt = JSON.stringify({id: 'Rat pelt', quality: 95});
    const carried = save.inventories.person.main_character;
    carried[lowPelt] = {count: 2};
    carried[highPelt] = {count: 1};
    carried[key(FORT.brace)] = {count: 1};
    save.inventories.storage = {player: {[key(FORT.bone)]: {count: 1}}};
    save.item_log = recordAcquisitions({}, [{key: key(FORT.brace), count: 7}], getItem);
    const original = structuredClone(save);
    const expectedLog = {...save.item_log,
        [FORT.linen]: {id: FORT.linen, number: 1, quality_lowest: 0, quality_highest: 0},
        'Rat pelt': {id: 'Rat pelt', number: 3, quality_lowest: 55, quality_highest: 95},
    };

    assert.deepEqual(prepareV06Save(save).item_log, expectedLog);
    assert.deepEqual(save, original);
    const recovered = await importAndReload(save);
    assert.deepEqual(recovered.item_log, expectedLog);
    assert.deepEqual((await importAndReload(recovered)).item_log, expectedLog);
    const sold = sellStacks(recovered, [linen, lowPelt, highPelt]);
    const restored = await importAndReload(sold);
    assert.deepEqual(restored.inventories.person.main_character, {[key(FORT.brace)]: {count: 1}});
    assert.deepEqual(restored.inventories.trader.villageTrader[highPelt], {count: 1});
    assert.deepEqual(restored.item_log, expectedLog);
    assert.deepEqual(uses(restored, FORT.linen).map(use => use.label), ['Unravel fort linen · crafting']);
    assert.deepEqual(restored.availabilities, original.availabilities);
    assert.deepEqual(restored.global_flags, original.global_flags);
});

test('a legacy character inventory can recover a pelt without opening a locked recipe', async () => {
    const save = fixture();
    save['game version'] = 'v0.5.5.30';
    save.character.inventory = {[key('Rat pelt')]: {count: 2}, [linen]: {count: 1}};
    save.skills = {};
    save.activities = {};
    save.dialogues = {};
    save.traders = {};
    save.item_log = recordAcquisitions({}, [{key: key(FORT.brace), count: 4}], getItem);
    save.availabilities.recipe[FORT.linenRecipe] = 0;
    const restored = await importAndReload(save);
    assert.equal(restored.item_log?.['Rat pelt']?.number, 2);
    assert.equal(restored.item_log?.[FORT.linen]?.number, 1);
    assert.equal(restored.item_log[FORT.brace].number, 4);
    assert.deepEqual(uses(restored, FORT.linen), []);
    assert.deepEqual(restored.availabilities, save.availabilities);
    assert.equal(restored.global_flags.is_crafting_unlocked, false);
});

test('the native loader still owns item-log restoration before v0.5.5.9', () => {
    const save = fixture();
    save.character.inventory = {[linen]: {count: 2}};
    save['game version'] = 'v0.5.5.8';
    assert.equal(prepareV06Save(save).item_log, undefined);
    save['game version'] = 'v0.5.5.9';
    assert.equal(prepareV06Save(save).item_log[FORT.linen].number, 2);
    save['game version'] = 'v0.5.5.8';
    save.item_log = {};
    assert.deepEqual(prepareV06Save(save).item_log, {});
});

test('a carried stack with a zero or part count still loads, counted as the bag counts it', () => {
    for(const [count, found] of [[0, 1], [1.5, 2], [undefined, 1], [3, 3]]) {
        const save = {...fixture(), item_log: {Apple: {id: 'Apple', number: 2, quality_highest: 0, quality_lowest: 0}}};
        save.inventories.person.main_character = {[linen]: {count}};
        assert.equal(prepareV06Save(save).item_log[FORT.linen].number, found, `count ${count}`);
    }
});

test('an empty log stays empty', () => {
    assert.deepEqual(prepareV06Save({...fixture(), item_log: {}}).item_log, {});
});
