import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';

const quest='Bonemeal delivery',item=JSON.stringify({id:'Bonemeal'});
const packs=s=>s.inventories.person.main_character[item]?.count||0;
const terms=s=>[packs(s),s.character.money,s.character.reputation.Town??0,s.quests[quest].is_finished];

test('farm supervisor takes fifty per paid order and declines a short delivery',async t=>{
    const game=await boot(null,{seed:21,heroName:'Farm visitor'});
    t.after(()=>game.close());
    // A boundary fixture. The earned route and the trade choice run separately in Chrome.
    const farm=game.snapshot();
    farm['current location']='Town farms';
    farm.availabilities.location['Town farms']=1;
    farm.availabilities.action.bonemeal1=1;
    farm.availabilities.person.farmSupervisor=1;
    farm.availabilities.dialogue.farmSupervisor=1;
    farm.quests[quest]={is_active:true,is_finished:false,task_status:[{progress:{}}]};
    const talk=()=>game.click('[data-nearby-verb="talk:farmSupervisor"]');
    const give=n=>game.click('[data-location_action=bonemeal'+n+']');
    const visit=async n=>{
        farm.inventories.person.main_character[item]={count:n};
        await game.load(farm);
        await talk();
        const before=game.snapshot();
        assert.equal(packs(before),n);
        assert.ok(before.quests[quest].is_active);
        return before;
    };
    const short=await visit(49);
    await give(1);
    assert.deepEqual(terms(game.snapshot()),terms(short),'short of the order');
    const before=await visit(101);
    const purse=before.character.money;
    await give(1);
    const first=game.snapshot();
    assert.deepEqual(terms(first),[51,purse+6000,40,true]);
    assert.ok(first.character.xp.total_xp>before.character.xp.total_xp);
    await game.click('[data-textline="more bonemeal"]');
    await give(2);
    const second=game.snapshot();
    assert.deepEqual(terms(second),[1,purse+8500,40,true]);
    assert.equal(second.character.xp.total_xp,first.character.xp.total_xp);
    await give(2);
    assert.deepEqual(terms(game.snapshot()),terms(second),'the same stock cannot be sold twice');
    await game.save();
    await game.reload();
    assert.deepEqual(terms(game.snapshot()),terms(second),'saved after settlement');
});
