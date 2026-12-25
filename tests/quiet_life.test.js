import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';
import {startNeighbors} from '../src/neighbors.js';

// The life a tester played on 2026-12-25: armed by the elder, a roof mended, nothing fought. The card must follow the Village
// through a real job, and go back to the field the moment something has been killed.
test('Next step follows a quiet life through the Village and leaves a fighting one alone', async t => {
    const g = await boot(null, {seed: 23}); t.after(() => g.close());
    const save = await g.save(), day = save['current time'].day_count;
    save.absorb_local_life.neighbors = {...startNeighbors(day), acts: [{d: day, t: 'wend.roof', c: 'shingle'}]};
    await g.load(save);
    for (const line of ['hello', 'what happened', 'where am i', 'dont remember', 'ask to leave 1', 'need to']) {
        await g.call('start_dialogue', 'villageElder');
        try { await g.call('start_textline', line); } catch { /* not every line is offered */ }
        await g.call('end_dialogue');
    }
    const next = async () => { await g.step(1); g.document.body.click(); await g.settle(); return g.text('#next_step').replace(/\s+/g, ' '); };
    assert.match(await next(), /Lend Old Hesk a hand: the taste of the well\..*The field can wait/);
    g.document.querySelector('#next_step button').click(); await g.settle();
    const haul = [...g.document.querySelectorAll('[data-neighbor-action]')].find(b => /Haul and boil water/.test(b.textContent));
    haul.click(); await g.settle();
    assert.match(await next(), /Haul and boil water for the whole lane: 4 h to go/);
    await g.step(4 * 60);
    assert.match(await next(), /Wend and Old Hesk will have more for you tomorrow\..*Until then/);
    const fought = await g.save(); fought.enemy_killcount = {'Starving wolf rat': 1}; await g.load(fought);
    assert.doesNotMatch(await next(), /Lend|Until then/);
});
