// Two players stayed up for the herb bed on the wrong night. Hesk and a search now name the night.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';
import {fieldView, lunarWindow} from '../src/absorb_p23/field_familiarity/index.js';
import {localLifeAction, localLifeView, normalizeLocalLife} from '../src/absorb_c2/local_life.js';

const at = (day, hour = 0, minute = 0) => ({year: 999, month: 4, day, hour, minute, day_count: day});
const bed = (calendar, raw) => fieldView(raw, {worldId: 'base.frontier', location: 'Village', alive: true, idle: true, knownSite: true, clock: 0, calendar});
const village = (calendar, herbBed) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, day: calendar.day_count, clock: calendar.hour * 60, calendarMinute: calendar.hour * 60, money: 0, perception: 0, herbBed});

test('Old Hesk says the bed opens at the new moon, in his own words', () => {
    const line = readFileSync(new URL('../src/data/dialogues.js', import.meta.url), 'utf8').match(/"p23 moon bed": new Textline\((.*)\)/)[1];
    assert.match(line, /Ask about the moonlit herb bed/, 'the bed keeps its name');
    assert.match(line, /new moon/i);
    assert.match(line, /midnight/);
    assert.match(line, /four/, 'and when it is too late');
});

test('on a wrong night the bed gives the wait the game already works out', () => {
    const night = at(2, 2, 4), w = lunarWindow(night);
    assert.equal(w.open, false);
    assert.match(bed(night).summary, /^The herb bed opens in 12 days 21 h.*, at the new moon, from midnight to 04:00\.$/);
    const open = at(w.next.day_count);
    assert.equal(lunarWindow(open).open, true);
    assert.match(bed(open).summary, /open until 04:00/);
});

test('looking around says so too, once Hesk has told you of the bed', () => {
    const night = at(2, 2, 4), words = bed(night).summary, fresh = normalizeLocalLife(undefined);
    const told = localLifeAction(fresh, village(night, {open: false, words}), 'look');
    assert.ok(told.messages.join(' ').includes(words));
    assert.ok(!/herb bed/i.test(localLifeAction(fresh, village(night, null), 'look').messages.join(' ')), 'and says nothing of a bed you have not heard of');
    const done = structuredClone(fresh); done.searches.Village.found = true;
    assert.equal(localLifeView(done, village(night, {open: false, words})).summary, `Nothing left to find here. ${words} It’s under Herb bed and pastimes, here in the Village.`);
    assert.equal(localLifeView(done, village(night, null)).summary, 'Nothing left to find here.');
});

test('on the right night, looking around points to where the bed is searched', () => {
    const night = at(lunarWindow(at(2)).next.day_count, 1), words = bed(night).summary;
    const text = localLifeAction(undefined, village(night, {open: true, words}), 'look').messages.join(' ');
    assert.match(text, /open until 04:00\. It’s under Herb bed and pastimes/);
});

test('in the game: the answer is kept, the bed says where it is, and a greyed search says why', async t => {
    const g = await boot(null, {seed: 3}); t.after(() => g.close());
    await g.call('start_dialogue', 'villageElder');
    for (const line of ['hello', 'what happened', 'where am i', 'dont remember']) await g.call('start_textline', line);
    assert.doesNotMatch(g.text('.talk-told'), /Golmoon/, 'nothing kept before you ask');
    await g.call('start_textline', 'p23 moon bed');
    assert.match(g.text('.talk-told'), /Golmoon, by the path.*Herb bed and pastimes/s);
    await g.call('end_dialogue'); await g.save(); await g.reload();
    await g.call('start_dialogue', 'villageElder');
    assert.match(g.text('.talk-told'), /Golmoon, by the path/, 'and after a reload');
    assert.ok(g.$('[data-textline="p23 moon bed"]'), 'you can still ask again');
    await g.call('end_dialogue'); await g.step(1);
    const panel = g.$('#p23_tranche_four_panel'), search = () => panel.querySelector('[data-p23-local="gather"]');
    assert.match(panel.querySelector('summary').textContent, /Herb bed and pastimes/);
    panel.querySelector('[data-p23-local="scout"]').click(); await g.settle(); await g.step(1);
    assert.ok(search().disabled);
    assert.equal(search().nextElementSibling.textContent, 'Stop scouting first.');
    assert.equal((panel.textContent.match(/Stop scouting first/g) || []).length, 1, 'said once, not under every button');
    panel.querySelector('[data-p23-local="stopScout"]').click(); await g.settle();
    assert.doesNotMatch(panel.textContent, /Stop scouting first/);
    assert.deepEqual(g.errors, []);
});

test('no activity shows the player its code name', async () => {
    const {activities, activityWords} = await import('../src/activities.js');
    for (const name of Object.keys(activities)) assert.doesNotMatch(activityWords(name), /[_A-Z]/, name);
    assert.equal(activityWords('lunar_gathering'), 'searching the herb bed');
});
