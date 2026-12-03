import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createContentRegistry,createExpansionState,advanceSimulation,loadExpansionState} from '../src/expansion_engine.js';
import {compileStructuredPack,mergeStructuredPack} from '../src/structured_pack_definitions.js';
import {beginStructuredCampaign,planStructuredSelection} from '../src/structured_pack_runtime.js';
import {requireStructuredContent} from '../src/structured_pack_state.js';
import {commitSimulationCommand,previewSimulationCommand} from '../src/simulation.js';
import {wanderingInnDoor, WANDERING_INN_DOOR} from '../src/world_packs/book_wandering_inn_door.js';

const id=name=>`${WANDERING_INN_DOOR}.${name}`;
const key=JSON.stringify({id:id('potion_sample')});
const hash=value=>'sha256:'+createHash('sha256').update(JSON.stringify(value)).digest('hex');

function begin(){
    const registry=createContentRegistry({worlds:[{id:'base.frontier',label:'Home'}]});
    const compiled=compileStructuredPack(wanderingInnDoor,registry);
    mergeStructuredPack(compiled,registry);
    const d={...compiled.definition,contentHash:hash(wanderingInnDoor),
        starts:wanderingInnDoor.starts.map(s=>({...s,snapshotHash:hash(s)}))};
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
    return {get state(){return plan.state;},get bag(){return plan.gameplay.player.inventory;},
        get position(){return plan.state.simulation.people.player.location;},
        get budget(){return plan.state.worlds[id('world')].facts[id('door_charge')];},
        get link(){return plan.state.actors[id('moore')].resources[id('pooled_link')];},
        act(n){plan=commitSimulationCommand(plan.state,registry,{id:id(n)},context(n));},
        preview:n=>previewSimulationCommand(plan.state,registry,id(n),context(n)),
        reload(){plan.state=loadExpansionState(JSON.parse(JSON.stringify(plan.state)),registry);
            requireStructuredContent(record,new Map([[d.id,d]]),plan.state);},
        tick(){plan=advanceSimulation(plan.state,registry,2,plan.external,plan.gameplay,
            {player:{...context(),vitals:plan.vitals.player}});}
    };
}

function runOut(run){
    for(const n of ['out_first','take_sample','return_early','out_last','check_door'])run.act(n);
    assert.equal(run.position,id('stitchworks'));
    assert.equal(run.budget,0);
}

test('after reload an empty doorway keeps the traveler and their sample in the actual shop',()=>{
    const run=begin();runOut(run);run.reload();
    assert.equal(run.preview('return_early').eligible,false);
    assert.equal(run.preview('return_after_link').eligible,false);
    assert.equal(run.preview('deliver_sample').eligible,false);
    assert.equal(run.bag[key],1);
    assert.equal(run.state.simulation.knowledge.player[id('reopened')],undefined);
    assert.equal(run.state.simulation.knowledge[id('octavia')]?.[id('blank_wall')],undefined);
});

test('the pending recovery requires the real supplier at the inn and pays once after retry',()=>{
    const run=begin();runOut(run);run.act('wait_for_link');run.reload();
    run.state.simulation.people[id('moore')].location=id('stitchworks');
    run.tick();
    assert.equal(run.budget,0);assert.equal(run.link,1);
    assert.equal(run.position,id('stitchworks'));
    assert.equal(run.state.actors.player.completed[id('wait_for_link')],undefined);
    run.state.simulation.people[id('moore')].location=id('inn');
    run.act('wait_for_link');run.tick();run.reload();
    assert.equal(run.link,0);assert.equal(run.budget,2);
    assert.equal(run.position,id('stitchworks'));
    assert.equal(run.preview('wait_for_link').eligible,false);
    run.act('return_after_link');run.act('deliver_sample');run.reload();
    assert.equal(run.position,id('inn'));assert.equal(run.budget,1);
    assert.equal(run.bag[key],undefined);
    assert.equal(run.state.simulation.owners[id('lyonette')][key],1);
    assert.equal(run.state.simulation.owners[id('octavia')][key],undefined);
    assert.equal(run.preview('deliver_sample').eligible,false);
});
