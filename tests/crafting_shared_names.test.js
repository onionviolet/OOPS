import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {localVariants} from '../src/craft_sources.js';
import {createCraftState, freezeMaterials} from '../src/craft_state.js';
import {frontierCatalogue} from '../src/craft_content_frontier.js';
import {materialKey, projectCrafting, quoteCrafting, stageCrafting, villageSources} from '../src/crafting_frontier_runtime.js';

const STRONG = 'gen:reedherb:2a9ecc36efc95f7a', WEAK = 'gen:reedherb:8b09a06ec92af385';
const context = {clock: 600, world: 'base.frontier', location: 'Village', blocked: '', root: 11};
// An older save: root 11 drew two different herbs and called both Silver rushwort.
function oldSave(order = [STRONG, WEAK]) {
    const herbs = localVariants(villageSources, 'village-herbs', {root: 11, world: 'base.frontier', location: 'Village'}).reedherb
        .map(m => ({...m, name: 'Silver rushwort'}));
    let owner = createCraftState({world: 'base.frontier', life: 0});
    for(const id of order) owner = freezeMaterials(owner, frontierCatalogue, [herbs.find(m => m.id === id)]);
    const inventory = Object.fromEntries(herbs.map(m => [materialKey(m, 60), 6]));
    return {owner, inventory, key: Object.fromEntries(herbs.map(m => [m.id, materialKey(m, 60)]))};
}
async function withPanel(save, run, depth) {
    const previous = globalThis.document, dom = createDom();
    dom.loadHTML('<html><body><div id="main_content"></div></body></html>'); globalThis.document = dom.document;
    try {
        const {createCraftingHome} = await import('../src/crafting_home.js'), staged = [];
        const home = createCraftingHome({
            read: () => ({...projectCrafting(save.owner, save.inventory), ...context, discovered: true, ...(depth ? {depth: depth(save.owner)} : {})}),
            quote: request => quoteCrafting(save.owner, save.inventory, request, context), forecast: () => ({verdict: 'untried'}),
            execute: quoted => {const r = stageCrafting(save.owner, save.inventory, quoted, context); staged.push(r); return r;},
        });
        home.render();
        await run({panel: dom.document.getElementById('crafting_engine_home'), dom, staged});
    } finally {globalThis.document = previous;}
}

test('two saved herbs with one name are numbered, and the numbers do not depend on which was found first', () => {
    for(const order of [[STRONG, WEAK], [WEAK, STRONG]]) {
        const {owner, inventory, key} = oldSave(order), rows = projectCrafting(owner, inventory).materials;
        assert.equal(rows.find(r => r.key === key[STRONG]).name, 'Silver rushwort (1)');
        assert.equal(rows.find(r => r.key === key[WEAK]).name, 'Silver rushwort (2)');
        assert.deepEqual([owner.materials[STRONG].name, owner.materials[WEAK].name], ['Silver rushwort', 'Silver rushwort'], 'the save is untouched');
    }
});

test('a herb that shares its name with nothing has no number', () => {
    const {owner, inventory, key} = oldSave([STRONG]);
    delete inventory[key[WEAK]];
    assert.equal(projectCrafting(owner, inventory).materials[0].name, 'Silver rushwort');
});

test('the bench lists, examines and spends each of them on its own', async () => {
    const save = oldSave();
    await withPanel(save, ({panel, dom, staged}) => {
        const boxes = [...panel.querySelectorAll('[data-craft-material]')];
        assert.equal(boxes.length, 2, 'two rows, not one merged row');
        assert.match(panel.textContent, /Silver rushwort \(1\) · 6 carried/);
        assert.match(panel.textContent, /Silver rushwort \(2\) · 6 carried/);
        assert.deepEqual([...panel.querySelectorAll('[data-craft-examine]')].map(b => b.dataset.craftExamine).sort(), Object.values(save.key).sort());
        const weak = boxes.find(b => b.dataset.craftMaterial === save.key[WEAK]);
        weak.checked = true; weak.dispatchEvent(new dom.classes.Event('change'));
        assert.match(panel.querySelector('[data-craft-detail]').textContent, /Silver rushwort \(2\)/);
        panel.querySelector('[data-craft-commit]').click();
        assert.deepEqual(staged[0].items.filter(i => i.amount < 0).map(i => i.key), [save.key[WEAK]]);
    });
});

test('feed order, a finished batch and the notebook use the same numbers', async () => {
    const {setDepthOwner, depthView} = await import('../src/craft_depth_domain.js');
    const {freshDepth} = await import('../src/crafting_frontier_runtime.js');
    const {recordTrial} = await import('../src/craft_experiment_log.js');
    const save = oldSave();
    // Any mix of both that comes out as a drink will do.
    let made, request;
    for(const [a, b] of [[1, 1], [2, 1], [4, 1], [6, 1], [6, 3], [6, 6]]) for(const level of [1, 2, 3]) {
        if(made && !made.failure) break;
        request = {type: 'craft', inputs: [{key: save.key[STRONG], qty: a}, {key: save.key[WEAK], qty: b}], process: [{op: 'steep', level}]};
        made = stageCrafting(save.owner, save.inventory, quoteCrafting(save.owner, save.inventory, request, context), context);
    }
    assert.equal(made.failure, null);
    save.owner = made.state;
    for(const i of made.items) save.inventory[i.key] = (save.inventory[i.key] ?? 0) + i.amount;
    const fresh = freshDepth();
    setDepthOwner({...fresh, log: recordTrial(fresh.log, {materials: [WEAK], process: request.process.map(p => [p.op, p.level]), seen: ['oral.stamina'], at: 600})});
    try {
        await withPanel(save, ({panel, dom}) => {
            const composition = panel.querySelector('[data-craft-composition]').textContent;
            assert.match(composition, /Silver rushwort \(1\)/); assert.match(composition, /Silver rushwort \(2\)/);
            assert.match(panel.querySelector('[data-craft-deduction]').textContent, /^Silver rushwort \(2\) →/);
            const layered = panel.querySelector('#crafting_layered'); layered.checked = true; layered.dispatchEvent(new dom.classes.Event('change')); layered.onchange?.();
            for(const id of [WEAK, STRONG]) {
                const box = [...panel.querySelectorAll('[data-craft-material]')].find(b => b.dataset.craftMaterial === save.key[id]);
                box.checked = true; box.dispatchEvent(new dom.classes.Event('change'));
            }
            assert.equal(panel.querySelector('[data-craft-feed-order]').textContent, 'Feed order: 1. Silver rushwort (2) → 2. Silver rushwort (1)');
        }, owner => depthView(600, owner));
    } finally {setDepthOwner(null);}
});

test('choosing nothing and choosing too many lots are refused for different reasons', () => {
    const {owner} = oldSave(), inventory = {}, inputs = [];
    for(let quality = 40; quality < 53; quality++) {const key = JSON.stringify({...JSON.parse(materialKey({id: STRONG}, quality))}); inventory[key] = 1; inputs.push({key, qty: 1});}
    const reason = list => quoteCrafting(owner, inventory, {type: 'craft', inputs: list, process: [{op: 'steep', level: 1}]}, context).reason;
    assert.match(reason([]), /at least one material/);
    assert.match(reason(inputs), /more than 12 different lots/);
    assert.equal(reason(inputs.slice(0, 12)), '');
});
