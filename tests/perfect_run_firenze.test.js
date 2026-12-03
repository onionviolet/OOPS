import assert from 'node:assert/strict';
import test from 'node:test';
import {serializeEngineWorld} from '../src/engine_world.js';
import {ryanFirenzeRun as run} from '../src/world_packs/perfect_run_firenze.js';

const play = (e, ...ids) => ids.reduce((e, id) => run.act(e, id), e);
const restore = e => run.restore(JSON.parse(JSON.stringify(serializeEngineWorld(e))));
const facts = e => Object.fromEntries(run.view(e).facts);
const anchor = e => e.world.holders.ryan.state['perfect_run.anchor'];
const live = () => play(run.create(), 'arm', 'energize');

test('cancel returns the probe with the accelerator off and the earlier checkpoint still active', () => {
    const start = run.create(), pending = restore(play(start, 'arm'));
    assert.equal(anchor(pending).snapshot.world.clock, 0);
    assert.equal(pending.world.holders.rabbit_probe.place, 'firenze.chamber');
    assert.equal(run.act(pending, 'reload'), pending);
    const cancelled = play(pending, 'cancel');
    assert.deepEqual(anchor(cancelled), anchor(start));
    assert.equal(cancelled.world.holders.rabbit_probe.place, 'firenze.bench');
    assert.equal(facts(cancelled).Accelerator, 'Off · hatch closed · alarm quiet');
    assert.deepEqual(run.view(restore(cancelled)), run.view(cancelled));
});

test('a native fatal breach restores the replaced checkpoint, both bodies, and the NPC’s earlier observations', () => {
    const trial = live();
    assert.equal(anchor(trial).name, 'Inside the live trial');
    assert.equal(anchor(trial).snapshot.world.clock, trial.world.clock);
    assert.equal(Object.hasOwn(anchor(trial).snapshot.world.holders.ryan.state, 'perfect_run.anchor'), false);
    assert.equal(facts(trial)['Last known save point'], 'Before the trial');
    assert.equal(run.act(trial, 'reload'), trial);
    const dead = restore(play(trial, 'open', 'read'));
    assert.equal(facts(dead).Ryan, 'Dead in the breach');
    assert.equal(facts(dead).Alchemo, 'Dead in the breach');
    assert.match(facts(dead)['Alchemo remembers'], /probe moving/);
    assert.match(facts(dead).Accelerator, /open · alarm on/);
    const returned = restore(play(dead, 'reload'));
    assert.equal(returned.world.clock, trial.world.clock);
    for(const holder of ['firenze.lab', 'alchemo']) {
        assert.deepEqual(returned.world.holders[holder], trial.world.holders[holder]);
    }
    assert.equal(facts(returned).Ryan, 'Alive');
    assert.equal(facts(returned)['Last known save point'], 'Inside the live trial');
    assert.match(facts(returned)['Alchemo remembers'], /Stable readings.*no breach/);
    assert.match(facts(returned)['You remember'], /fatal breach/);
    assert.equal(facts(returned).Accelerator, 'Live · hatch closed · alarm quiet');
    assert.equal(returned.world.holders.rabbit_probe.place, 'firenze.chamber');
    assert.match(facts(returned)['Through the hatch'], /cannot tell/);
    assert.equal(facts(returned).Returns, '1');
    assert.equal(run.act(returned, 'reload'), returned);
});

test('the returned attempt can shut down before the hatch opens and settle a fresh report once', () => {
    const start = live();
    assert.equal(run.act(start, 'freeze'), start);
    const breach = play(start, 'open');
    const timely = restore(play(breach, 'withdraw', 'verify'));
    assert.equal(facts(timely).Returns, '0');
    assert.match(run.view(timely).result, /rabbit moved/);
    assert.equal(timely.world.holders.rabbit_probe.place, 'firenze.bench');

    const returned = play(breach, 'read', 'reload');
    const settled = restore(play(returned, 'freeze', 'verify'));
    assert.equal(facts(settled).Accelerator, 'Off · hatch closed · alarm quiet');
    assert.equal(facts(settled).Camera, 'Checked with Alchemo · no readable footage');
    assert.match(run.view(settled).result, /He saw no breach/);
    assert.equal(settled.world.holders.rabbit_probe.place, 'firenze.chamber');
    assert.equal(run.act(settled, 'verify'), settled);
    assert.equal(run.act(settled, 'reload'), settled);
});
