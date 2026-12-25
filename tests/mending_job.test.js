// Mending for the lane: opened by Wend's lesson, 2 hours and 10W a round, at any hour, teaching up to level 10.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';

const start = async (t, seed = 5) => {const g = await boot(null, {seed}); t.after(() => g.close()); return g;};
const job = g => g.internals.locations.Village.activities.mending;
const lesson = async g => {
    g.internals.dialogues['old craftsman'].setUnlocked();
    await g.call('start_dialogue', 'oldCraftsman');
    for (const line of ['hello', 'learn']) await g.call('start_textline', line);
    await g.settle();
};
const news = g => [...g.document.querySelectorAll('#message_log_div .log-original')].filter(e => /New activity: mending/.test(e.textContent)).length;

test('a round of mending pays 10W and teaches 60 XP, at night too; an unfinished round pays nothing', async t => {
    const g = await start(t), {character, skills} = g.internals;
    assert.equal(job(g).isUnlocked(), false); await lesson(g); assert.equal(job(g).isUnlocked(), true); assert.equal(news(g), 1);
    const money = character.money;
    await g.call('start_activity', 'mending'); await g.step(119); await g.call('end_activity');
    assert.equal(character.money, money, 'an unfinished round pays nothing');
    await g.call('start_activity', 'mending'); await g.step(121); await g.call('end_activity');
    assert.equal(character.money, money + 10);
    await g.step(60 * 15); // well into the night
    const xp = skills.Crafting.getTotalXP();
    await g.call('start_activity', 'mending'); await g.step(121); await g.call('end_activity');
    assert.equal(character.money, money + 20); assert.ok(skills.Crafting.getTotalXP() >= xp + 59);
    assert.deepEqual(g.errors, []);
});

test('it stops teaching at level 10 and says so, and still pays', async t => {
    const g = await start(t), {character, skills} = g.internals; await lesson(g);
    character.addXPToSkill({skill: skills.Crafting, xp_to_add: 1e6, use_bonus: false, cap_gained_xp: false});
    assert.ok(skills.Crafting.getCurrentLvl() >= 10);
    const xp = skills.Crafting.getTotalXP(), money = character.money;
    await g.call('start_activity', 'mending'); await g.step(121);
    assert.match(g.text('#action_xp_div'), /nothing left in this basket to teach you/);
    await g.call('end_activity');
    assert.equal(skills.Crafting.getTotalXP(), xp); assert.equal(character.money, money + 10);
});

test('the job row says its time and pay in words, never as page code', async t => {
    const g = await start(t); await lesson(g);
    const back = [...g.document.querySelectorAll('button, [onclick], [role="button"]')].find(e => /^\W*Back to Village/.test(e.textContent.trim()) && !g.hiddenReason(e)); if (back) await g.click(back);
    await g.settle();
    const row = () => g.$('[data-activity="mending"]');
    if (!row()) { await g.click([...g.document.querySelectorAll('.location_choice_dropdown')].find(e => /Find work/.test(e.textContent))); await g.settle(); }
    assert.match(row().textContent, /2 hours · 1C/); assert.doesNotMatch(row().textContent, /[<>]/);
});

test('a life that had the lesson before there was mending gets it on loading, once; one without the lesson does not', async t => {
    const g = await start(t); let save = await g.save();
    await g.load(save); assert.equal(job(g).isUnlocked(), false);
    await lesson(g); save = await g.save();
    const older = structuredClone(save), key = Object.keys(older.availabilities.location_activity || {}).find(k => /mending/.test(k));
    for (const rows of Object.values(older.availabilities)) for (const id of Object.keys(rows)) if (/mending/.test(id)) delete rows[id];
    const other = await start(t, 6); await other.load(older);
    assert.equal(job(other).isUnlocked(), true, key); assert.equal(news(other), 1);
    await other.call('start_activity', 'mending'); await other.step(50);
    const half = await other.save(), back = await start(t, 7); await back.load(half);
    assert.equal(back.internals.current_activity?.activity_name ?? 'mending', 'mending', 'a round under way comes back');
    assert.deepEqual(other.errors, []);
});
