// Quiet farming draws nobody: four months beside a full barn that no neighbour has seen or heard of. On its own because it is long.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEngineWorld, createEngineWorld} from '../src/engine_world.js';
import {createPeoplePack, waiting} from '../src/living_village/people.js';
import {createScene} from '../src/living_village/scene.js';

const P = 'v.people', pack = createPeoplePack(), run = (e, days) => advanceEngineWorld(e, days * 1440).engine, log = e => e.world.holders['v.annals'].state[P].list;
const village = change => createEngineWorld({ownPacks: [pack], packs: [pack.id], drawRoot: 7, ...createScene(change)});

test('a full barn nobody knows about draws nobody for 120 days', () => {
    const e = run(village({houses: {player: {goods: {grain: 5000, bread: 200, flour: 900}}}}), 120), q = e.world.holders['h.player'].quantities;
    assert.deepEqual([q['stock:grain'], q['stock:bread'], q['stock:flour']], [5000, 200, 900]);
    for (const p of ['dunstan', 'red', 'gray', 'hesk', 'wend', 'harl', 'corrie']) assert.ok(!Object.keys(e.world.holders[p].state[P].b).some(k => k.startsWith('player:')), `${p} has heard`);
    assert.ok(!log(e).some(r => r.o?.h === 'player'));
    assert.equal(waiting(e).filter(w => ['raid', 'steal'].includes(w.kind)).length, 0);
});
