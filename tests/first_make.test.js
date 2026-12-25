import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {neighborView, startNeighbors} from '../src/neighbors.js';
import {nextStep} from '../src/first_hour.js';
import {firstMake, firstMakeFacts, openingRecipe} from '../src/first_make.js';

// A tester sanded Wend's chair, took his lesson, and found nothing to do with it in 40 presses. This is that life: no
// pelts, no linen, only what he hands over. It has to reach one finished thing by what the page says.
test('a life that sanded the chair is told what to make first, and can make it', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    const save = await g.save(), day = save['current time'].day_count;
    save.absorb_local_life.neighbors = {...startNeighbors(day), acts: [{d: day, t: 'wend.roof', c: 'shingle'}, {d: day + 1, t: 'wend.chair', c: 'sand'}]};
    // The opening's first two talks are behind this life, so Right now has something to say.
    await g.load(save); await g.step(24 * 60);
    const n = g.internals, text = sel => (g.text(sel) || '').replace(/\s+/g, ' ');
    const count = id => Object.values(n.character.getItems()).filter(r => r.item.id === id).reduce((s, r) => s + r.count, 0);
    for (const line of ['hello', 'what happened', 'where am i', 'dont remember', 'ask to leave 1', 'need to']) {
        await g.call('start_dialogue', 'villageElder');
        try { await g.call('start_textline', line); } catch { /* not every line is offered */ }
        await g.call('end_dialogue');
    }
    // The card reads again on a press or each second of real time; headless steps only move the game's clock.
    const next = async () => { await g.step(1); g.document.body.click(); await g.settle(); return text('#next_step'); };
    let presses = 0;
    const press = async (sel, words) => {
        const all = [...g.document.querySelectorAll(sel)], b = all.find(e => words.test(e.textContent.replace(/\s+/g, ' ')) && !e.disabled);
        assert.ok(b, `a button that says ${words}`);
        presses++; b.click(); await g.settle();
    };

    const bench = async () => { for (let i = 0; i < 40 && g.$('#making_in_actions') && !g.$('#making_in_actions').hidden; i++) await g.step(10); await g.settle(); };
    await g.call('start_dialogue', 'oldCraftsman');
    for (const line of ['hello', 'learn']) await g.call('start_textline', line);
    const lesson = text('#action_box') + text('#location_actions_div') + text('#talk_view_host') + text('#location_description_div');
    assert.match(lesson, /axe/i, 'Wend names the tool');
    assert.match(lesson, /outskirts/i, 'and where to start');
    assert.match(lesson, /handle/i, 'and what to make');

    assert.match(await next(), /axe/i);
    const axe = Object.keys(n.character.getItems()).find(k => /Old axe/.test(k));
    presses += 2; await g.call('equip_item', axe); await g.settle();
    assert.match(await next(), /Cut wood on the outskirts/);
    // Show me works straight from his last words: it leaves the talk, which would otherwise cover the work it points at.
    await press('#next_step button', /Show me/); await g.step(1); await g.settle();
    assert.equal(g.document.activeElement?.dataset.activity, 'woodcutting', 'the keys are on the work itself');

    // Nothing in the bag yet: the page still opens on what the lesson was about, not on a 4% try.
    await g.call('openCraftingWindow'); await g.settle();
    assert.match(text('#crafting_detail'), /Processed rough wood/);
    assert.match(text('#crafting_detail'), /Rough wood log/, 'a material he has named is not "unfamiliar"');
    await g.call('closeCraftingWindow'); await g.settle();

    await press('[onclick*=start_activity]', /Gather wood on the outskirts/);
    assert.match(await next(), /of 2 logs/);
    // Sawing can spoil every log. Go back for more, as a player would.
    for (let trip = 0; trip < 6 && !count('Processed rough wood'); trip++) {
        for (let h = 0; h < 40 && count('Rough wood log') < 2; h++) await g.step(30);
        assert.ok(count('Rough wood log') >= 2);
        assert.match(text('#message_log_div'), /Gained "?Rough wood log/, 'gathering says what you got');
        assert.match(await next(), /Stop woodcutting/);
        await g.call('openCraftingWindow'); await g.settle();
        assert.match(text('#crafting_detail'), /Stop [a-z ]+ first/, 'a full pair of hands is named, not "busy elsewhere"');
        await g.call('closeCraftingWindow'); await g.settle();
        await press('#action_end_div', /Stop/);
        assert.match(await next(), /Saw your logs into boards/);
        await g.call('openCraftingWindow'); await g.settle();
        assert.match(text('#crafting_detail'), /Processed rough wood/);
        await press('#crafting_detail button', /^All/);
        assert.match(await next(), /Making Processed rough wood/, 'the step names what is being made');
        await g.call('closeCraftingWindow'); await g.settle();
        await bench();
        if (!count('Processed rough wood')) await press('[onclick*=start_activity]', /Gather wood on the outskirts/);
    }
    assert.ok(count('Processed rough wood') > 0);
    assert.match(await next(), /handle/);
    await g.call('openCraftingWindow'); await g.settle();
    await press('[data-crafting_category="woodworking"][data-crafting_subcategory="components"] [data-recipe_id="Short hilt"] button', /Craft|1/);
    await bench();
    assert.ok(count('Simple wooden short handle') > 0, 'made it');
    assert.match(await next(), /Ask Old Hesk to let you trade/, 'the stall is shut to a life that never asked about gear');
    const open = () => n.traders['village trader'].getAvailabilityComponent().getStatus().is_unlocked;
    assert.ok(!open());
    await g.call('start_dialogue', 'villageElder');
    for (const line of ['starting gear', 'none', 'equipment']) await g.call('start_textline', line);
    await g.call('end_dialogue'); await g.settle();
    assert.match(await next(), /Sell a handle to Dunstan/, 'and is told where it is worth money');
    assert.ok(open(), 'at a market that is open now');
    await g.save(); await g.reload();
    assert.match(await next(), /Sell a handle to Dunstan/, 'still, after a reload');
    await g.call('start_trade', 'villageTrader'); await g.settle();
    const handle = [...g.document.querySelectorAll('#inventory_content_div [data-character_item]')].find(row => row.dataset.character_item.includes('Simple wooden short handle'));
    await g.call('add_to_selling_list', {item_key: handle.dataset.character_item, count: 1}); await g.call('accept_trade'); await g.settle(); await g.call('exit_trade'); await g.settle();
    assert.doesNotMatch(await next(), /handle|logs|Wend/, 'and Right now lets go once one is sold');
    assert.deepEqual(g.errors, []);
});

const sent = {tasks: [true, true, false, false], armed: true, wielding: true, weaponChosen: true, location: 'Village', field: {cleared: 0, total: 15}};
test('a player who has helped a neighbour is offered that way on beside the field', () => {
    assert.equal(nextStep(sent).id, 'fight-rats', 'someone who has not met it is not told');
    const both = nextStep({...sent, neighbour: {job: 'A chair for someone', teaches: true}});
    assert.match(both.line, /Help Wend.*teach you to craft and gather.*Or clear the wolf rats/);
    assert.match(nextStep({...sent, wielding: false, neighbour: {job: 'A chair for someone', teaches: true}}).how, /press Equip/, 'the way to the field keeps its own advice');
    assert.match(nextStep({...sent, neighbour: {working: 'Sand it smooth', left: '1.5 h to go'}}).line, /Sand it smooth: 1.5 h to go/);
    assert.match(nextStep({...sent, neighbour: {tomorrow: true}}).how, /Wend will have more for you tomorrow/);
    assert.equal(nextStep({...sent, location: 'Infested field', neighbour: {teaches: true}}).id, 'in-field', 'never from inside the field');
    assert.equal(nextStep({...sent, fieldCleared: true, neighbour: {teaches: true}}).id, 'report-field');
});

test('Wend says there is more tomorrow only when there is, and only to someone who helped him', () => {
    const c = day => ({location: 'Village', alive: true, idle: true, day, calendarMinute: day * 1440 + 480, money: 500, have: () => 0, level: () => 0});
    const wend = (state, day) => neighborView(state, c(day)).people.find(p => p.id === 'wend');
    const start = startNeighbors(1);
    assert.equal(wend(start, 1).tomorrow, false, 'his roof still leaks today');
    const helped = {...start, acts: [{d: 1, t: 'wend.roof', c: 'shingle'}]};
    assert.equal(wend(helped, 1).tomorrow, true);
    assert.ok(wend(helped, 2).trouble, 'and the next day he does');
    assert.equal(wend(helped, 2).tomorrow, false);
});

test('Crafting opens on what is ready with fair odds, then on what is one known thing short', () => {
    const row = (recipe_id, state, chance, known = true) => ({recipe_id, state, chance, known});
    assert.equal(openingRecipe([row('wool', 'near', 0.04, false), row('fish', 'ready', 0.5), row('board', 'ready', 0.3)]).recipe_id, 'fish');
    assert.equal(openingRecipe([row('wool', 'near', 0.9, false), row('board', 'near', 0.3)]).recipe_id, 'board', 'something never seen is no lead');
    assert.equal(openingRecipe([row('wool', 'near', 0.04)]), null);
});

test('the first thing to make starts from what the life holds and stops once anything is made', () => {
    const item = (id, count, equip_slot) => ({item: {id, equip_slot}, count}), part = f => firstMake(firstMakeFacts({taught: true, equipment: {}, ...f}));
    const axe = item('Old axe', 1, 'axe');
    assert.equal(part({items: {axe}}), 'hold');
    assert.equal(part({items: {}, equipment: {axe: {}}}), 'cut');
    assert.equal(part({items: {a: item('Rough wood log', 2)}}), 'saw');
    assert.equal(part({items: {a: item('Processed rough wood', 1)}}), 'shape');
    assert.equal(part({items: {}}), '', 'no axe, no wild goose chase');
    assert.equal(part({items: {axe}, taught: false}), '');
    assert.equal(part({items: {axe}, successes: 9}), '', 'a life that crafts already');
    assert.equal(part({items: {axe}, ever: id => id === 'Simple wooden short handle' ? 1 : 0}), '');
    assert.equal(part({items: {axe}, successes: 1, ever: id => id === 'Processed rough wood' ? 1 : 0}), 'hold', 'boards are a step, not the thing');
});
