import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createContentRegistry,createExpansionState,advanceSimulation,loadExpansionState} from '../src/expansion_engine.js';
import {compileStructuredPack,mergeStructuredPack} from '../src/structured_pack_definitions.js';
import {beginStructuredCampaign,planStructuredSelection} from '../src/structured_pack_runtime.js';
import {requireStructuredContent} from '../src/structured_pack_state.js';
import {commitSimulationCommand,previewSimulationCommand} from '../src/simulation.js';
import {revivalHunter, REVIVAL_HUNTER} from '../src/world_packs/book_revival_hunter.js';

const id=name=>`${REVIVAL_HUNTER}.${name}`;
const hash=value=>'sha256:'+createHash('sha256').update(JSON.stringify(value)).digest('hex');

function begin(){
    const registry=createContentRegistry({worlds:[{id:'base.frontier',label:'Home'}]});
    const compiled=compileStructuredPack(revivalHunter,registry);
    mergeStructuredPack(compiled,registry);
    const d={...compiled.definition,contentHash:hash(revivalHunter),
        starts:revivalHunter.starts.map(s=>({...s,snapshotHash:hash(s)}))};
    const initial={registry,actorId:'player',worldId:'base.frontier',nativeAlive:true,nativeReady:true,
        nativeBody:{id:'native.body',ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult'},
        facts:{location:'Village'},external:{money:0},gameplay:{player:{inventory:{},skills:{},reputation:{}}},
        vitals:{player:{health:60,max_health:60,stamina:40,max_stamina:40}},equipment:{player:{}}};
    const selected=planStructuredSelection(createExpansionState(281),d,initial);
    const {record,plan:b}=beginStructuredCampaign(selected.plan.state,d,initial,null,selected.selection);
    let plan=b;
    const context=n=>{
        const p=plan.state.simulation.people.player;
        return {...initial,worldId:d.world.id,nativeBody:p.body,facts:{location:p.location},
            external:plan.external,gameplay:plan.gameplay,vitals:plan.vitals,
            targetId:registry.simulation.commands.get(id(n))?.targetId,
            structuredNative:{...record,bound:true,bodyId:p.body.id}};
    };
    return {get state(){return plan.state;},get powers(){return plan.state.simulation.powers.player;},
        get position(){return plan.state.simulation.people.player.location;},
        get facts(){return plan.state.worlds[id('world')].facts;},
        get life(){return plan.state.simulation.people.player.life;},
        act(n){plan=commitSimulationCommand(plan.state,registry,{id:id(n)},context(n));},
        preview:n=>previewSimulationCommand(plan.state,registry,id(n),context(n)),
        reload(){plan.state=loadExpansionState(JSON.parse(JSON.stringify(plan.state)),registry);
            requireStructuredContent(record,new Map([[d.id,d]]),plan.state);},
        tick(minutes,host=context()){plan=advanceSimulation(plan.state,registry,minutes,plan.external,plan.gameplay,
            {player:{...host,vitals:plan.vitals?.player||initial.vitals.player}});}
    };
}


test('the killing blow grants the only new skill and returns to the previous day in the first scene',()=>{
    const run=begin();
    run.act('post_comment');
    assert.equal(run.facts[id('comment_posted')],true);
    run.act('go_out');
    assert.equal(run.facts[id('minutes_before_death')],0);
    assert.equal(run.powers[id('returners_clockwork')],undefined);
    run.act('witness');
    assert.equal(run.life,'alive');
    assert.equal(run.position,id('studio'));
    assert.equal(run.facts[id('comment_posted')],false);
    assert.equal(run.facts[id('minutes_before_death')],1440);
    const copied=run.powers[id('returners_clockwork')];
    assert.equal(copied.owned,true);
    assert.equal(copied.donor,id('yoo_soo_ha'));
    assert.equal(run.state.simulation.powers[id('yoo_soo_ha')][id('returners_clockwork')].owned,true);
    assert.deepEqual(Object.keys(run.state.simulation.checks).filter(x=>x.includes(id('penalty_ends'))),[]);
    assert.equal(run.preview('witness').eligible,false);
    run.reload();
    assert.deepEqual(run.powers[id('returners_clockwork')],copied);
});

test('the Class E penalty saves while the body cannot act and must end before the copied power can be used',()=>{
    const run=begin();
    for(const n of ['post_comment','go_out','witness','next_trial','enter_trial','approach_doll'])run.act(n);
    const copied=run.powers[id('careful_of_fire')];
    const checks=()=>Object.keys(run.state.simulation.checks).filter(x=>x.includes(id('penalty_ends'))).length;
    assert.equal(copied.donor,id('hellfire_maiden'));
    assert.equal(run.position,id('mansion'));
    assert.equal(run.life,'incapacitated');
    assert.equal(checks(),1);
    assert.equal(run.preview('return_trial').eligible,false);
    run.reload();
    run.tick(1);
    assert.equal(run.life,'incapacitated');
    assert.equal(checks(),1);
    assert.throws(()=>run.tick(1,{}),/exact source-world location adapter/);
    assert.equal(run.life,'incapacitated');
    assert.equal(checks(),1);
    run.tick(1);
    assert.equal(run.life,'alive');
    assert.equal(run.position,id('hotel'));
    assert.equal(run.facts[id('minutes_before_death')],1440);
    assert.equal(checks(),0);
    assert.deepEqual(run.powers[id('careful_of_fire')],copied);
    run.act('return_trial');
    assert.equal(run.position,id('mansion'));
    assert.equal(run.powers[id('careful_of_fire')].executions,1);
    assert.equal(run.preview('approach_doll').eligible,false);
    assert.equal(run.state.simulation.knowledge[id('hellfire_maiden')]?.[id('penalty')],undefined);
    run.tick(20);
    assert.equal(run.position,id('mansion'));
    assert.equal(run.powers[id('careful_of_fire')].executions,1);
});
