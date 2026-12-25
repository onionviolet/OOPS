import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {CHAPTERS} from '../src/neighbors_content.js';
import {giftLots, helpWonLesson, lessonOffer, neighborAction, neighborView, startNeighbors} from '../src/neighbors.js';
import {nextStep} from '../src/first_hour.js';
import {gradedKey} from '../src/harvest.js';

const at = (day, have = {}, extra = {}) => ({location: 'Village', alive: true, idle: true, day, clock: day * 1440, calendarMinute: day * 1440 + 480, money: 500, have: id => have[id] || 0, level: () => 0, ...extra});
// Wend's roof is done on day 1, so his chair opens on day 2.
const chair = (have, extra) => {
    const roof = neighborAction(startNeighbors(1), at(1, {'Rough wood log': 3}), 'help:wend.roof:timber');
    assert.ok(roof.ok);
    return {state: roof.state, c: at(2, have, extra)};
};
const option = (state, c, id) => neighborView(state, c).people.find(p => p.id === 'wend').trouble.options.find(o => o.id.endsWith(':' + id));

test('the chair says what Wend gives back before anything is spent, and only to someone he has not taught', () => {
    const {state, c} = chair({'Rat pelt': 3, 'Linen cloth': 1});
    for (const id of ['pelts', 'cloth', 'sand']) assert.match(option(state, c, id).cost, /Wend will then teach you to craft/);
    assert.match(option(state, c, 'pelts').cost, /3 rat pelts/i);
    for (const id of ['pelts', 'cloth', 'sand']) assert.doesNotMatch(option(state, {...c, crafts: true, taught: true}, id).cost, /teach/);
    assert.match(option(state, {...c, crafts: true}, 'pelts').cost, /teach you to gather/, 'a life that crafted before the lesson still has gathering to learn');
    const short = option(state, at(2, {'Rat pelt': 2}), 'pelts');
    assert.ok(short.disabled); assert.match(short.reason, /have 2/);
});

test('pelts, linen or work each win the lesson; money and a job put down do not', () => {
    const {state, c} = chair({'Rat pelt': 3, 'Linen cloth': 1});
    assert.equal(helpWonLesson(state), false, 'the roof alone does not');
    for (const id of ['pelts', 'cloth']) assert.equal(helpWonLesson(neighborAction(state, c, 'help:wend.chair:' + id).state), true, id);
    const begun = neighborAction(state, c, 'help:wend.chair:sand').state;
    assert.equal(helpWonLesson(begun), false);
    assert.equal(helpWonLesson(neighborAction(begun, c, 'stop').state), false);
});

test('missing the chair never locks the lesson away: a later trouble that comes round again gives it too', () => {
    for (const id of ['wend.salvage', 'wend.apprentice', 'wend.commission', 'wend.tools'])
        assert.ok(CHAPTERS[id].help.some(o => o.teaches && !o.skill && !o.regard), id);
});

test('the next step names Wend as soon as he has something to teach, but not from inside the field', () => {
    const s = {tasks: [true, true, false, false], location: 'Village', wendWaits: true, fieldCleared: false, armed: true, wielding: true, weaponChosen: true};
    assert.equal(nextStep(s).id, 'learn-to-craft');
    assert.match(nextStep(s).line, /Wend/);
    assert.notEqual(nextStep({...s, wendWaits: false}).id, 'learn-to-craft');
    assert.match(nextStep({...s, crafts: true}).line, /teach you to gather/);
    assert.equal(nextStep({...s, location: 'Infested field', field: {cleared: 3, total: 15}}).id, 'in-field');
});

for (const [name, item, count, choice] of [['pelts', 'Rat pelt', 3, 'pelts'], ['linen', 'Linen cloth', 1, 'cloth']])
    test(`in the game, ${name} for the chair opens Wend's talk, his lesson opens crafting, and a reload keeps both`, async t => {
        const g = await boot(null, {seed: 23}); t.after(() => g.close());
        const save = await g.save(), day = save['current time'].day_count;
        // The roof is done today, so the chair opens tomorrow.
        save.absorb_local_life.neighbors = {...startNeighbors(day), acts: [{d: day, t: 'wend.roof', c: 'timber'}]};
        await g.load(save); await g.step(24 * 60);
        const wend = () => g.internals.dialogues['old craftsman'];
        assert.equal(wend().isUnlocked(), false);
        g.internals.character.addToInventory([{item_id: item, count}]);
        g.$('#neighbors_panel').open = true; g.$('[data-neighbor="wend"]').open = true; await g.step(1);
        g.$(`[data-neighbor-action="help:wend.chair:${choice}"]`).click(); await g.settle();
        assert.equal(Object.values(g.internals.character.getItems()).some(r => r.item.id === item), false, 'paid');
        assert.equal(wend().isUnlocked(), true);
        await g.save(); await g.reload();
        assert.equal(wend().isUnlocked(), true, 'the open door survives a reload');
        await g.call('start_dialogue', 'oldCraftsman');
        for (const line of ['hello', 'learn']) await g.call('start_textline', line);
        await g.call('end_dialogue');
        await g.save(); await g.reload();
        assert.equal(g.internals.global_flags.is_crafting_unlocked, true);
        assert.ok(g.$('.choice_craft'), 'the Crafting button is there');
        assert.ok(Object.values(g.internals.character.getItems()).some(r => r.item.id === 'Old axe'), 'he hands over his old tools');
        assert.deepEqual(g.errors, []);
    });

test('after his lesson one field pelt becomes a leatherworking kit, by the way its own page gives, and the way stays open', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    const talk = async (who, lines) => {await g.call('start_dialogue', who); for (const line of lines) await g.call('start_textline', line); await g.call('end_dialogue');};
    await talk('villageElder', ['hello', 'what happened', 'where am i', 'dont remember']);
    g.internals.dialogues['old craftsman'].setUnlocked();
    const items = () => Object.values(g.internals.character.getItems());
    const page = () => [...g.$$('.inventory_item_control')].map(e => e.textContent).filter(t => /Rat pelt/.test(t)).join(' ');
    const press = async selector => {const b = g.$(selector); assert.ok(b && !b.disabled, selector); b.click(); await g.settle(); await g.step(1);};
    const pelt = gradedKey('Rat pelt', 60, 'whole');
    g.internals.character.addToInventory([{item_key: pelt, count: 2}, {item_id: 'Rough wood log', count: 1}]); await g.step(1);
    assert.doesNotMatch(page(), /prepare hides/, 'nothing before Wend teaches');

    await talk('oldCraftsman', ['hello', 'learn']); await g.step(1);
    assert.match(page(), /choose “Follow local people and work”, then take his lesson/);
    await press('[data-mender-action="enroll"]');
    await press('[data-mender-action="lesson"]');
    assert.match(page(), /bind one hide and one rough wood log/);

    const pick = [...g.$$('select')].find(s => s.getAttribute('aria-label') === 'Raw hide for binding' || [...s.options].some(o => o.value === pelt));
    pick.value = pelt; pick.dispatchEvent(new Event('change', {bubbles: true})); await g.settle();
    await press('[data-quoted-action="bind:fold"]');
    const kits = () => items().filter(r => r.item.id === 'Portable leatherworking kit').reduce((n, r) => n + r.count, 0);
    assert.equal(kits(), 1);
    assert.equal(items().filter(r => r.item.id === 'Rat pelt').reduce((n, r) => n + r.count, 0), 1, 'one pelt spent, not two');
    await g.save(); await g.reload();
    assert.equal(kits(), 1);
    assert.match(page(), /bind one hide and one rough wood log/, 'the way stays open after a reload');
    assert.deepEqual(g.errors, []);
});

test('the pelt and linen pages say what Wend wants, what it costs and what he teaches, only while it is true', () => {
    const fresh = startNeighbors(1), {state, c} = chair({});
    assert.match(lessonOffer(fresh, at(1), 'Rat pelt'), /^First help Wend with the leaking roof\. Then he could use 3 of these/);
    assert.match(lessonOffer(state, at(1), 'Linen cloth'), /^From tomorrow, Wend could use one of these/);
    assert.match(lessonOffer(state, c, 'Rat pelt'), /^Wend could use 3 of these.*won’t get them back.*teach you to craft and gather.*Village folk/);
    assert.equal(lessonOffer(state, c, 'Rough wood log'), '');
    assert.equal(lessonOffer(state, {...c, taught: true}, 'Rat pelt'), '');
    const given = neighborAction(state, at(2, {'Rat pelt': 3}), 'help:wend.chair:pelts').state;
    assert.equal(lessonOffer(given, c, 'Rat pelt'), '', 'nothing once the chair is done');
});

test('a gift takes the least valuable stacks first and never part of one', () => {
    const lots = [{key: 'fine', count: 2, value: 14}, {key: 'plain', count: 2, value: 6}, {key: 'torn', count: 1, value: 4}];
    assert.deepEqual(giftLots(lots, 4).map(l => [l.key, l.count]), [['torn', 1], ['plain', 2], ['fine', 1]]);
    assert.equal(giftLots(lots, 6), null);
});

test('field pelts of any quality count for Wend, the poorest go first, and a favourite is never taken', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    const save = await g.save(), day = save['current time'].day_count;
    save.absorb_local_life.neighbors = {...startNeighbors(day), acts: [{d: day, t: 'wend.roof', c: 'timber'}]};
    await g.load(save);
    const [fine, whole, torn] = [gradedKey('Rat pelt', 120, 'whole'), gradedKey('Rat pelt', 60, 'whole'), gradedKey('Rat pelt', 40, 'damaged')];
    g.internals.character.addToInventory([{item_key: fine, count: 1}, {item_key: whole, count: 2}, {item_key: torn, count: 1}]); await g.step(1);
    const page = () => [...g.$$('.inventory_item_control')].map(e => e.textContent).find(x => /Rat pelt/.test(x));
    assert.match(page(), /From tomorrow, Wend could use 3 of these/);
    await g.step(24 * 60);
    assert.match(page(), /\bWend could use 3 of these/); assert.doesNotMatch(page(), /From tomorrow/, 'the page keeps up with the days');
    g.$('#neighbors_panel').open = true; g.$('[data-neighbor="wend"]').open = true; await g.step(1);
    const pelts = () => g.$('[data-neighbor-action="help:wend.chair:pelts"]');
    assert.match(pelts().parentElement.textContent, /3 Rat pelts · worth 1C 6W, the least valuable you carry/);
    const favour = await g.save(); favour.favourite_items = {...favour.favourite_items, [whole]: true}; await g.load(favour); await g.step(1);
    assert.ok(pelts().disabled || pelts().getAttribute('aria-disabled') === 'true', 'two favourites leave too few');
    delete favour.favourite_items[whole]; await g.load(favour); await g.step(1);
    pelts().click(); await g.settle();
    assert.deepEqual(Object.entries(g.internals.character.getItems()).filter(([, r]) => r.item.id === 'Rat pelt').map(([k, r]) => [k, r.count]), [[fine, 1]]);
    assert.doesNotMatch(page(), /Wend could use/);
    assert.deepEqual(g.errors, []);
});
