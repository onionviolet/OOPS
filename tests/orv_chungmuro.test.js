import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEngineOps, serializeEngineWorld} from '../src/engine_world.js';
import {orvChungmuroRun as run} from '../src/world_packs/orv_chungmuro_run.js';

test('Chungmuro cost and contract ownership are prerequisites, with failed settlements leaving no partial changes', () => {
    const arrival = run.create();
    assert.throws(() => run.act(arrival, 'order'), /unavailable/);
    const gold = run.act(arrival, 'upgrade');
    const short = applyEngineOps(gold, [{op: 'add', holder: 'dokja', quantity: 'stock:orv-coin', amount: -1001}], 'test-short-wallet');
    const before = serializeEngineWorld(short);
    assert.throws(() => run.act(short, 'buy'), /payment or handover is unavailable/);
    assert.deepEqual(serializeEngineWorld(short), before);

    const bought = run.restore(serializeEngineWorld(run.act(gold, 'buy')));
    assert.equal(bought.world.holders.dokja.quantities['stock:orv-command'], 0);
    assert.throws(() => run.act(bought, 'order'), /unavailable/);
    const supplied = run.act(run.act(bought, 'sign'), 'send-aid');
    const differentContract = applyEngineOps(supplied,
        [{op: 'property', holder: 'contract', property: 'orv_contract_subject', value: 'sangah'}], 'test-incorrect-subject');
    assert.throws(() => run.act(differentContract, 'order'), /protective order is unavailable/);
    const intervened = run.act(supplied, 'order');
    assert.throws(() => run.act(run.restore(serializeEngineWorld(intervened)), 'order'), /unavailable/);
    assert.equal(intervened.world.holders.dokja.quantities['stock:orv-command'], 9);
});
