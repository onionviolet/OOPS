import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {boot} from '../../scripts/headless/runner.mjs';

// Tingen's cast file loads beside the boot. Its places once landed wherever the boot had got to, so two saves of the
// same game could list the same places in a different order.
const CAST = '/private_packs/lotm-cast/', isCast = id => id.startsWith('lotm.place.cast');
test('the order of places in a save does not depend on when the cast file arrives', async t => {
    if (!existsSync(new URL('../../private_packs/lotm-cast/cast.json', import.meta.url))) return t.skip('Local private fixture unavailable');
    const orders = [];
    for (const [name, fetchDelay] of [['cast first', path => path.startsWith(CAST) ? 0 : 60], ['cast late', path => path.startsWith(CAST) ? 4000 : 0]]) {
        const game = await boot(null, {seed: 5, heroName: null, fetchDelay});
        try {
            let save = await game.save();
            for (let tries = 0; tries < 100 && !Object.keys(save.locations).some(isCast); tries++) { await delay(200); save = await game.save(); }
            orders.push([name, Object.keys(save.locations), Object.keys(save.availabilities.location)]);
        } finally { game.close(); }
    }
    assert.ok(orders.every(row => row[1].some(isCast)), 'the cast places are in both saves');
    assert.deepEqual(orders[0].slice(1), orders[1].slice(1));
});
