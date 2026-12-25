import test from 'node:test';
import assert from 'node:assert/strict';
import {createSleepWatch, sleepNote} from '../src/sleep_watch.js';
import {boot} from '../scripts/headless/runner.mjs';

test('sleep says once that you are rested, then speaks up after every whole day', () => {
    let minute = 1000, full = false, line = ''; const said = [];
    const watch = createSleepWatch({now: () => minute, rested: () => full, say: t => said.push(t), show: t => { line = t; }});
    watch.tick(); assert.equal(line, '', 'nothing to say while awake');
    watch.begin(); minute += 90; watch.tick();
    assert.equal(line, 'Asleep for 1 h 30 min. You’ll sleep until you press Wake up.'); assert.deepEqual(said, []);
    full = true; watch.tick(); watch.tick(); assert.equal(said.length, 1); assert.match(said[0], /fully rested/); assert.match(line, /fully rested/);
    minute += 1440; watch.tick(); watch.tick(); assert.equal(said.length, 2); assert.match(said[1], /another whole day/);
    watch.end(); minute += 5000; watch.tick(); assert.equal(said.length, 2);
    watch.begin({resumed: true}); minute += 60; watch.tick();
    assert.equal(line, sleepNote({slept: null, rested: true}), 'a page opened on a sleeper does not guess how long it was'); assert.equal(said.length, 2);
});

test('three days asleep in the game cannot pass without a word', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    await g.call('start_sleeping');
    const days = g.internals.current_game_time.day_count; await g.step(2 * 1440 + 30); await g.settle();
    if (g.internals.current_game_time.day_count < days + 2) await g.step(2 * 1440);
    const log = g.text('#message_log_div'); assert.match(log, /You’re fully rested\./); assert.equal(log.match(/slept through another whole day/g)?.length >= 2, true);
    assert.match(g.text('#sleep_note'), /^Asleep for .* until you press Wake up\.$/);
    await g.call('end_sleeping'); assert.equal(g.document.querySelector('#sleep_note'), null);
});
