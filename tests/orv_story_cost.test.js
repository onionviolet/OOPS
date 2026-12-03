import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEngineOps, serializeEngineWorld} from '../src/engine_world.js';
import {orvStoryCostRun as run} from '../src/world_packs/orv_story_cost_run.js';

test('Brocade cannot substitute spending one resource for the other', () => {
    const start = run.create();
    for (const quantity of ['energy:orv-memory-probability', 'stock:orv-memory-coin-purse']) {
        const short = applyEngineOps(start, [{op: 'add', holder: 'brocade', quantity, amount: -1}], 'test-unavailable-reserve');
        const before = serializeEngineWorld(short);
        assert.throws(() => run.act(short, 'see-memory'), /both her allocated Probability and her purse/);
        assert.deepEqual(serializeEngineWorld(short), before);
    }
    const paid = run.restore(serializeEngineWorld(run.act(start, 'see-memory')));
    assert.throws(() => run.act(paid, 'see-memory'), /unavailable/);
    assert.equal(paid.world.holders['bug-slaughter'].properties.orv_story_owner, 'tentacio');
});

test('Bug Slaughter depends on the earned Story and relative status', () => {
    const actions = ['see-memory', 'face-tentacio', 'raise-cap', 'defeat-tentacio', 'claim-story', 'later', 'try-bookmark'];
    const eligible = actions.reduce((engine, action) => run.act(engine, action), run.create());
    const equal = applyEngineOps(eligible,
        [{op: 'property', holder: 'nobles', property: 'orv_local_status', value: 3}], 'test-peer-status');
    assert.throws(() => run.act(equal, 'open-story'), /weaker target/);
    const wrongOwner = applyEngineOps(eligible,
        [{op: 'property', holder: 'bug-slaughter', property: 'orv_story_owner', value: 'tentacio'}], 'test-wrong-owner');
    assert.throws(() => run.act(wrongOwner, 'open-story'), /needs its holder/);
    const opened = run.act(eligible, 'open-story');
    assert.equal(opened.world.laws[0].source, 'bug-slaughter');
});
