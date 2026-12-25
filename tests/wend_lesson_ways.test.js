import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {CHAPTERS} from '../src/neighbors_content.js';
import {helpWonLesson, neighborAction, neighborView, startNeighbors} from '../src/neighbors.js';
import {nextStep} from '../src/first_hour.js';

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
    for (const id of ['pelts', 'cloth', 'sand']) assert.doesNotMatch(option(state, {...c, crafts: true}, id).cost, /teach/);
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
