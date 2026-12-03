import assert from 'node:assert/strict';
import test from 'node:test';
import {advanceEngineWorld, applyEngineOps, serializeEngineWorld} from '../src/engine_world.js';
import {recordsOf} from '../src/knowledge_record.js';
import {canalContinuityRun as run} from '../src/world_packs/canal_continuity_run.js';

const play = (e,...ids) => ids.reduce((state,id) => run.act(state,id),e);
const restore = e => run.restore(JSON.parse(JSON.stringify(serializeEngineWorld(e))));
const facts = e => Object.fromEntries(run.view(e).facts);
const who = (e,id) => e.world.holders[id];
const item = (e,id) => who(e,id).properties.canal_holder;
const coin = (e,id) => who(e,id).quantities['stock:canal_coin'];
const powers = (e,id) => who(e,id).state['canal.powers'];
const flame = (e,id) => powers(e,id)?.['canal.signal_flame'];
const quote = (e,id) => run.view(e).actions.find(row => row.id === id);
const start = () => play(run.create(),'sign','relay');

test('Mina lends motor control without transferring ownership, knowledge, or parts of Rell’s pledge', () => {
    const e = restore(start());
    assert.equal(who(e,'mina').properties.mind_controller,'rell');
    assert.equal(who(e,'mina').properties.canal_owner,'mina');
    assert.equal(who(e,'blue_ferry_seal').properties.canal_owner,'etta');
    assert.equal(item(e,'blue_ferry_seal'),'rell');
    assert.equal(item(e,'rell_copper_lantern'),'rell');
    assert.equal(coin(e,'dry_seal_pledge'),4);
    assert.ok(recordsOf(e.world,'mina')['canal.handwheel']);
    assert.equal(recordsOf(e.world,'rell')['canal.handwheel'],undefined);
    assert.equal(recordsOf(e.world,'mina')['canal.destination'],undefined);
    assert.equal(quote(e,'crank'),undefined);
    const ended = advanceEngineWorld(e,e.world.clock+14).engine;
    assert.equal(who(ended,'mina').properties.mind_controller,undefined);
    assert.equal(item(ended,'blue_ferry_seal'),'rell');
    assert.equal(coin(ended,'dry_seal_pledge'),4);
});

test('the borrowed flame can deliver, can be suppressed while the lease stays active, and expires independently', () => {
    const copied = play(start(),'copy');
    const source = flame(copied,'neri');
    assert.equal(flame(copied,'mina').taken.from,'neri');
    assert.equal(source.owned,true);
    const delivered = play(copied,'signal');
    assert.equal(item(delivered,'etta_medicine'),'etta');
    const suppressed = restore(play(copied,'ground'));
    assert.match(quote(suppressed,'signal').reason,/holding this power shut/i);
    assert.equal(run.act(suppressed,'signal'),suppressed);
    assert.equal(flame(suppressed,'neri').suppressed,undefined);
    const taught = restore(play(suppressed,'ask'));
    assert.equal(recordsOf(taught.world,'rell')['canal.handwheel'].source.by,'mina');
    const recovered = play(taught,'handover');
    assert.equal(quote(recovered,'signal').reason,undefined);
    assert.equal(flame(recovered,'mina').taken.until,flame(copied,'mina').taken.until);
    assert.equal(item(play(recovered,'signal','close'),'etta_medicine'),'etta');
    const lapsed = restore(play(taught,'wait'));
    assert.equal(flame(lapsed,'mina'),undefined);
    assert.equal(flame(lapsed,'neri').owned,true);
    assert.equal(who(lapsed,'mina').properties.mind_controller,'rell');
    assert.match(quote(lapsed,'signal').reason,/expired/i);
    const closed = restore(play(lapsed,'crank','close'));
    assert.equal(coin(closed,'rell'),6);
    assert.equal(coin(closed,'etta'),0);
    assert.equal(coin(closed,'dry_seal_pledge'),0);
    assert.equal(recordsOf(closed.world,'rell')['canal.handwheel'].source.by,'mina');
    assert.equal(item(closed,'etta_medicine'),'etta');
    assert.equal(item(closed,'blue_ferry_seal'),'etta');
});

test('a witnessed wet crossing binds Rell to Etta and Neri can settle it once while Ivo remains away', () => {
    const handover = play(start(),'copy','handover');
    const blocked = applyEngineOps(handover,[{op:'link_set',id:'wet-passage',state:'closed'}],'test:closed_gate');
    assert.equal(run.act(blocked,'wet'),blocked);
    const breached = restore(play(handover,'wet'));
    assert.equal(who(breached,'ivo').place,'canal.upstream');
    assert.equal(item(breached,'blue_ferry_seal'),'mina');
    assert.equal(recordsOf(breached.world,'neri')['canal.seal_crossing'].believed.value,true);
    assert.match(facts(breached).Claim,/Rell owes Etta 2/);
    const separate = restore(play(breached,'return'));
    assert.equal(who(separate,'mina').properties.mind_controller,undefined);
    assert.equal(flame(separate,'mina').owned,true);
    assert.match(facts(separate).Claim,/Rell owes Etta 2/);

    const unauthorized = applyEngineOps(separate,[{op:'move',holder:'neri',to:'canal.upstream'}],'test:absent_witness');
    assert.equal(run.act(unauthorized,'settle'),unauthorized);
    const settled = restore(play(separate,'settle'));
    assert.equal(item(settled,'blue_ferry_seal'),'etta');
    assert.equal(item(settled,'rell_copper_lantern'),'rell');
    assert.equal(item(settled,'etta_medicine'),'etta');
    assert.equal(coin(settled,'rell'),4);
    assert.equal(coin(settled,'etta'),2);
    assert.equal(coin(settled,'dry_seal_pledge'),0);
    assert.match(facts(settled).Witness,/Neri saw/);
    assert.equal(facts(settled).Claim,undefined);
    assert.equal(run.act(settled,'settle'),settled);
});

test('Mina regains her body after her stock was used, and Rell owes the promise he signed while directing her hands', () => {
    const liability = e => who(e,'dry_seal_pledge').state['canal.pledge'].debts.rows;
    const tickets = (e,id) => who(e,id).quantities['stock:canal_dispatch_ticket'] ?? 0;
    const own = restore(start());
    assert.equal(tickets(own,'mina'),1);
    const dispatched = restore(play(own,'use_mina_ticket'));
    assert.equal(who(dispatched,'mina').properties.mind_controller,'rell');
    assert.equal(tickets(dispatched,'mina'),0);
    assert.equal(tickets(dispatched,'neri'),1);
    assert.equal(item(dispatched,'etta_medicine'),'etta');
    assert.equal(item(dispatched,'rell_copper_lantern'),'rell');
    assert.deepEqual(liability(dispatched).map(({id,debtor,creditor,source,amount}) => ({id,debtor,creditor,source,amount})),
        [{id:'canal.dispatch_promise',debtor:'rell',creditor:'etta',source:'mina',amount:1}]);
    assert.equal(recordsOf(dispatched.world,'neri')['canal.dispatch_promise'].source.by,'neri');
    assert.equal(quote(dispatched,'pay_promise'),undefined);
    const returned = restore(play(dispatched,'return','close'));
    assert.equal(who(returned,'mina').properties.mind_controller,undefined);
    assert.equal(who(returned,'mina').properties.canal_owner,'mina');
    assert.equal(tickets(returned,'mina'),0);
    assert.equal(coin(returned,'rell'),6);
    assert.equal(coin(returned,'etta'),0);
    assert.equal(item(returned,'blue_ferry_seal'),'etta');
    assert.equal(liability(returned).length,1,'the dry-seal pledge can close without settling Rell’s separate promise');
    const paid = restore(play(returned,'pay_promise'));
    assert.equal(coin(paid,'rell'),5);
    assert.equal(coin(paid,'etta'),1);
    assert.equal(coin(paid,'dry_seal_pledge'),0);
    assert.equal(tickets(paid,'mina'),0);
    assert.equal(tickets(paid,'neri'),1);
    assert.equal(liability(paid).length,0);
    assert.equal(run.act(paid,'pay_promise'),paid);
});

test('existing saves without a dispatch ticket keep the original dry and wet choices', () => {
    const old = serializeEngineWorld(start());
    delete old.world.holders.mina.quantities['stock:canal_dispatch_ticket'];
    const restored = run.restore(old);
    assert.equal(quote(restored,'use_mina_ticket'),undefined);
    assert.ok(quote(restored,'copy'));
    assert.ok(quote(restored,'handover'));
    const done = play(restored,'copy','signal','close');
    assert.equal(coin(done,'rell'),6);
    assert.equal(item(done,'etta_medicine'),'etta');
});
