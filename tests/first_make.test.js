import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {startNeighbors} from '../src/neighbors.js';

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

    await g.call('start_dialogue', 'oldCraftsman');
    for (const line of ['hello', 'learn']) await g.call('start_textline', line);
    const lesson = text('#action_box') + text('#location_actions_div') + text('#talk_view_host') + text('#location_description_div');
    assert.match(lesson, /axe/i, 'Wend names the tool');
    assert.match(lesson, /outskirts/i, 'and where to start');
    assert.match(lesson, /handle/i, 'and what to make');
    await g.call('end_dialogue'); await g.settle();

    assert.match(await next(), /axe/i);
    const axe = Object.keys(n.character.getItems()).find(k => /Old axe/.test(k));
    presses += 2; await g.call('equip_item', axe); await g.settle();
    assert.match(await next(), /Cut wood on the outskirts/);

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
        await g.call('closeCraftingWindow'); await g.settle();
        if (!count('Processed rough wood')) await press('[onclick*=start_activity]', /Gather wood on the outskirts/);
    }
    assert.ok(count('Processed rough wood') > 0);
    assert.match(await next(), /handle/);
    await g.call('openCraftingWindow'); await g.settle();
    await press('[data-crafting_category="woodworking"][data-crafting_subcategory="components"] [data-recipe_id="Short hilt"] button', /Craft|1/);
    assert.ok(count('Simple wooden short handle') > 0, 'made it');
    assert.doesNotMatch(await next(), /handle|logs|Wend/, 'and Right now lets go');
    await g.save(); await g.reload();
    assert.doesNotMatch(await next(), /handle|logs|Wend/, 'and stays gone after a reload');
    assert.deepEqual(g.errors, []);
});
