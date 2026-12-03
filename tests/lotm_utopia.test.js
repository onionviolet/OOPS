import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEngineOps, serializeEngineWorld} from '../src/engine_world.js';
import {lotmUtopiaRun as run} from '../src/world_packs/lotm_utopia_run.js';

test('the Curtain and the witness have separate eligibility, and rerouting changes a link without moving a body', () => {
    const start = run.act(run.create(), 'agree');
    const cut = applyEngineOps(start, [{op: 'law_remove', id: 'castle-reach'}], 'castle-unavailable');
    assert.throws(() => run.act(cut, 'graft'), /Curtain cannot/);
    const grafted = run.act(start, 'graft');
    assert.equal(grafted.world.links[0].to, 'utopia-lobby');
    assert.equal(grafted.world.holders.wendel.place, 'mi9-washroom');
    const withdrawn = applyEngineOps(grafted,
        [{op: 'property', holder: 'wendel', property: 'utopia_willing', value: false}], 'witness-withdraws');
    assert.throws(() => run.act(withdrawn, 'cross'), /choose to answer/);
});

test('a surviving Castle connection restores the door without restoring the supported duty', () => {
    const actions = ['agree', 'graft', 'cross', 'register', 'interruption', 'ask-again', 'inspect-receipt'];
    const stopped = actions.reduce((engine, action) => run.act(engine, action), run.create());
    const noMeans = applyEngineOps(stopped, [{op: 'law_remove', id: 'castle-reach'}], 'castle-unavailable');
    assert.throws(() => run.act(noMeans, 'lift'), /Curtain cannot/);
    const restored = run.act(run.restore(serializeEngineWorld(stopped)), 'lift');
    assert.equal(restored.world.links[0].to, 'mi9-quarters');
    assert.equal(restored.world.holders.biles.place, 'utopia-lobby');
    assert.equal(restored.world.holders['arrival-receipt'].properties.utopia_countersigned, false);
    assert.deepEqual(restored.world.laws.map(law => law.id), ['castle-reach']);
});
