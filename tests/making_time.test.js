// Making things takes game time, can be stopped, and never costs material for a piece that isn't finished.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {craftMinutes, CRAFT_TIME} from '../src/craft_time.js';

const row = (category, subcategory, id) => `[data-crafting_category="${category}"][data-crafting_subcategory="${subcategory}"] [data-recipe_id="${id}"]`;
const SHIRT = row('crafting', 'equipment', 'Shirt');
const have = (g, id) => Object.values(g.internals.character.getItems()).filter(r => r.item.id === id).reduce((n, r) => n + r.count, 0);
async function start(t, items) {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    g.internals.global_flags.is_crafting_unlocked = true;
    g.internals.character.addToInventory(items); await g.step(1);
    return g;
}
async function press(g, subcategory, where, amount) {
    await g.call('openCraftingWindow'); await g.settle();
    await g.call('switchCraftingRecipesPage', 'crafting'); await g.call('switchCraftingRecipesSubpage', subcategory); await g.settle();
    if (!g.$(`${where} .selectable_material`) || g.$(where).children[1].classList.contains('folded_material_list')) { g.$(where).children[0].click(); await g.settle(); }
    if (!g.$(`${where} .selectable_material`)) await g.call('updateDisplayedMaterialChoice', {category: 'crafting', subcategory, recipe_id: g.$(where).dataset.recipe_id});
    await g.click(`${where} [data-material-craft="${amount}"]`); await g.settle();
}
const strip = g => g.$('#making_in_actions');

test('one rule sets the time from the recipe', () => {
    assert.equal(craftMinutes({category: 'crafting', subcategory: 'equipment', material: {material_id: 'Linen cloth', count: 5}}), 900);
    assert.equal(craftMinutes({category: 'crafting', subcategory: 'components', material: {material_id: 'Piece of wolf rat leather', count: 5}}), 300);
    assert.equal(craftMinutes({category: 'woodworking', subcategory: 'components', material: {material_id: 'Processed rough wood', count: 1}}), 60);
    assert.equal(craftMinutes({category: 'woodworking', subcategory: 'items'}), 20);
    assert.equal(craftMinutes({category: 'crafting', subcategory: 'equipment'}), 20, 'fitting two finished parts');
    for (const category of CRAFT_TIME.instant) assert.equal(craftMinutes({category, subcategory: 'items'}), 0);
});

test('two vests take fifteen hours each, and stopping keeps the first and the cloth for the second', async t => {
    const g = await start(t, [{item_id: 'Linen cloth', count: 10}]);
    await press(g, 'equipment', SHIRT, 1);
    await g.click('#making_in_actions button'); await g.settle();
    assert.equal(have(g, 'Linen cloth'), 10, 'stopping at once costs nothing');
    assert.match(g.text(`${SHIRT} [data-material-craft="1"]`), /15 h/, 'the button says how long before the press');
    assert.match(g.text(`${SHIRT} [data-material-craft="Infinity"]`), /All ×2 · 1 day 6 h/, 'and so does the one for all of them');
    assert.equal(g.$(`${SHIRT} [data-material-craft="5"]`), null, 'no button for five when there is cloth for two');
    await press(g, 'equipment', SHIRT, 'Infinity');
    assert.equal(have(g, 'Linen vest'), 0); assert.equal(have(g, 'Linen cloth'), 10);
    assert.match(strip(g).textContent, /Making Linen vest 1 of 2/);
    await g.step(899); assert.equal(have(g, 'Linen vest'), 0, 'not a minute early');
    await g.step(1); assert.equal(have(g, 'Linen vest'), 1); assert.equal(have(g, 'Linen cloth'), 5);
    await g.step(300);
    assert.match(strip(g).textContent, /2 of 2, 10 h left/);
    await g.click('#making_in_actions button'); await g.settle();
    assert.equal(have(g, 'Linen vest'), 1); assert.equal(have(g, 'Linen cloth'), 5);
    assert.equal(strip(g).hidden, true);
    await g.step(1200); assert.equal(have(g, 'Linen vest'), 1, 'nothing goes on after a stop');
    await g.save(); await g.reload();
    await press(g, 'equipment', SHIRT, 1); await g.step(599); assert.equal(have(g, 'Linen vest'), 1);
    await g.step(1); assert.equal(have(g, 'Linen vest'), 2, 'the five hours already in it still count'); assert.equal(have(g, 'Linen cloth'), 0);
    assert.deepEqual(g.errors, []);
});

test('nothing else starts while a piece is being made, and a save carries the work on', async t => {
    const g = await start(t, [{item_id: 'Linen cloth', count: 5}]);
    await press(g, 'equipment', SHIRT, 1); await g.step(400);
    await g.call('start_trade', 'villageTrader');
    assert.match(g.text('#message_log_div'), /Finish or stop making Linen vest/);
    await g.save(); await g.reload();
    assert.match(g.text('#making_in_actions'), /8 h 20 min left/);
    await g.importFile(await g.exportFile());
    assert.match(g.text('#making_in_actions'), /8 h 20 min left/, 'and so does an exported life');
    await g.step(499); assert.equal(have(g, 'Linen vest'), 0);
    await g.step(1); assert.equal(have(g, 'Linen vest'), 1); assert.equal(have(g, 'Linen cloth'), 0);
    await g.save(); await g.reload(); await g.step(1000);
    assert.equal(have(g, 'Linen vest'), 1, 'the finished piece is made once');
    assert.deepEqual(g.errors, []);
});

test('an old save without this work, or with a damaged one, opens with nothing running', async t => {
    const g = await start(t, [{item_id: 'Linen cloth', count: 5}]);
    const save = await g.save();
    assert.equal('making' in save, false, 'an idle bench adds nothing to a save');
    await g.load({...save, making: {job: {name: 'Linen vest', total: -1}, begun: {left: 5}}});
    assert.equal(strip(g)?.hidden ?? true, true); assert.equal(have(g, 'Linen cloth'), 5);
    const {domainRegistry} = await import('../src/domain_registry.js'); await import('../src/making_domain.js');
    const domain = domainRegistry.list().find(d => d.id === 'making');
    for (const slice of [undefined, null, {}]) { domain.load(slice); assert.equal(domain.projection('label'), null); }
});

const wasNews = g => [...g.document.querySelectorAll('#message_log_div .log-original')].filter(e => /Making things now takes time/.test(e.textContent)).length;
test('a life that made things before is told once that it takes time now; a new life and one that never made anything are not', async t => {
    const g = await start(t, [{item_id: 'Linen cloth', count: 5}]);
    assert.equal(wasNews(g), 0);
    const save = await g.save(); assert.equal(save.global_flags.making_time_told, true);
    const before = structuredClone(save); delete before.global_flags.making_time_told;
    await g.load(before); assert.equal(wasNews(g), 0, 'nothing was ever made, so there is no news');
    before.total_crafting_attempts = 40;
    await g.load(before); assert.equal(wasNews(g), 1);
    assert.match(g.text('#message_log_div'), /1 h for each piece of wood, metal or leather, and 3 h for each piece of cloth/);
    const told = await g.save(); assert.equal(told.global_flags.making_time_told, true);
    const seen = wasNews(g); await g.load(told); assert.ok(wasNews(g) <= seen, 'loading again adds nothing');
    assert.deepEqual(g.errors, []);
});

test('a fight holds the work and it goes on afterwards; walking away stops it and keeps the time', async () => {
    const {domainRegistry} = await import('../src/domain_registry.js'), {configureMaking} = await import('../src/making_domain.js');
    const domain = domainRegistry.list().find(d => d.id === 'making'), made = [], said = [];
    let fight = false, place = 'home';
    configureMaking({place: () => place, writable: () => true, interrupted: () => fight, finish: job => made.push(job.name), log: text => said.push(text), refresh: () => {}});
    const vest = {category: 'crafting', subcategory: 'equipment', recipe_id: 'Shirt', name: 'Linen vest', keys: ['a'], total: 1, each: 900};
    domain.commands.begin(vest); domain.tick(100);
    fight = true; domain.tick(300); assert.equal(domain.projection('job').left, 800);
    fight = false; domain.tick(100); assert.equal(domain.projection('job').left, 700);
    place = 'road'; domain.tick(1); assert.equal(domain.projection('label'), null); assert.match(said.at(-1), /You stop making Linen vest/);
    place = 'home'; domain.commands.begin(vest); assert.equal(domain.projection('job').left, 700);
    domain.tick(700); assert.deepEqual(made, ['Linen vest']);
});

test('five asked for with logs for two says how many it can make now and how long those take', async t => {
    const g = await start(t, [{item_id: 'Rough wood log', count: 2}]), buttons = () => g.$$('#crafting_detail [data-craft-amount]').map(b => b.textContent);
    await g.call('openCraftingWindow'); await g.settle();
    await g.call('switchCraftingRecipesPage', 'woodworking'); await g.call('switchCraftingRecipesSubpage', 'items'); await g.settle();
    await g.click(row('woodworking', 'items', 'Processed rough wood')); await g.settle();
    assert.deepEqual(buttons(), ['5 (2 now) · 40 min', '10 (2 now) · 40 min', 'All · 40 min']);
    assert.match(g.text('#crafting_detail'), /20 min \(about 20 s real\)/, 'the page gives the wait in real time too, as gathering does');
    await g.click('#crafting_detail [data-craft-amount="5"]'); await g.settle();
    assert.match(strip(g).textContent, /1 of 2, 20 min left \(about 20 s real\)/);
    assert.equal(g.$('#crafting_detail .craft_goal'), null, 'one count and one way to stop while it runs');
    await g.step(40); assert.equal(strip(g).hidden, true);
    assert.match(g.$('#crafting_detail .craft_goal').textContent, /2\/5/, 'the rest of the five waits for more logs');
});

test('Next step names the piece being made', async () => {
    const {nextStep} = await import('../src/first_hour.js'), state = {tasks: [true, false], making: 'Making Linen vest, 13 h 20 min left'};
    assert.equal(nextStep(state).line, 'Making Linen vest, 13 h 20 min left.');
    assert.equal(nextStep({...state, making: null}).id, 'ask-to-leave');
});
