import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpansionState,loadExpansionState,advanceSimulation} from '../src/expansion_engine.js';
import {initializeExpedition,expeditionRegistry as registry} from '../src/expedition_content.js';
import {beginBodyRecord} from '../src/body_progression.js';
import {beginFeatureObjects,commitFeatureObjectCommand,previewFeatureObjectCommand,featureObjectPresentation} from '../src/feature_expansion_objects_host.js';
import {projectFeatureCommands,featureWorkControls} from '../src/feature_expansion_host.js';
import {dryingShelf,shelfChoices} from '../src/read_models/drying_shelf.js';
import {cancelSimulationJob} from '../src/simulation.js';
import {FEATURE_OBJECT_KEYS as K,FEATURE_OBJECT_IDS as I} from '../src/feature_expansion_objects.js';
const body={id:'native.player.body',form:'human',ownerId:'player',controllerId:'player',hands:2,mobile:true};
const ctx=p=>({actorId:'player',external:p.external,gameplay:p.gameplay,vitals:p.vitals||{player:{health:100,max_health:100,stamina:100,max_stamina:100}},
    facts:{location:'Village','village.elderMet':true,'village.craftsmanMet':true},nativeBody:body,nativeAlive:true,nativeReady:true});
function base(){return {state:initializeExpedition(createExpansionState(17)),external:{money:100},gameplay:{player:{inventory:{},skills:{},reputation:{}}}};}
const act=(p,id)=>commitFeatureObjectCommand(p.state,registry,{id},ctx(p));
const advance=(p,n)=>{
    const c=ctx(p);
    const next=advanceSimulation(p.state,registry,n,p.external,p.gameplay,{player:{...c,vitals:c.vitals.player}});
    return {...next,vitals:next.vitals??c.vitals};
};
const restore=p=>({...structuredClone(p),state:loadExpansionState(JSON.parse(JSON.stringify(p.state)),registry)});
const stock=(p,k)=>p.gameplay.player.inventory[k]||0;

// Unit setup isolates the lesson and observation independently. The browser
// route earns both in Tidemark and buys the stave in the same Village life.
const power='tidemark.counterweight',line='feature_objects.install_line';
function pupil({saw=true,lesson=true,inspected=true,sound=1,kits=1,sap=0}={}){
    let p=base();
    p=beginBodyRecord(p.state,registry,ctx(p));
    p.state.simulation.people.player.body=structuredClone(body);
    p=beginFeatureObjects(p.state,registry,ctx(p));
    const bag=p.gameplay.player.inventory,s=p.state.simulation,a=p.state.actors.player;
    for(const [key,n] of [[K.sound,sound],[K.kit,kits],[K.sap,sap],[K.wet,2]])if(n)bag[key]=n;
    if(saw){
        a.completed['tidemark.inspect_floats']=1;
        s.knowledge.player['tidemark.floats']={stage:'seen',value:'One shared line.',at:p.state.clock,cause:'simulation:1'};
    }
    if(lesson){
        a.completed['tidemark.lesson']=1;
        s.powers.player??={};
        s.powers.player[power]={revision:1,owned:true,mastery:0,fragments:[],executions:2,cause:'simulation:1',lineage:[],readyAt:p.state.clock};
    }
    if(inspected)p=advance(act(p,'feature_objects.inspect'),2);
    return p;
}
const phase=p=>p.state.worlds[I.world].facts['feature_objects.joint'];
const preview=(p,id=line)=>previewFeatureObjectCommand(p.state,registry,id,ctx(p));
const cancel=p=>cancelSimulationJob(p.state,registry,p.state.simulation.jobs[0].id,ctx(p));
const bag=p=>[stock(p,K.sound),stock(p,K.kit),stock(p,K.sap),stock(p,K.wet)];
function view(p){
    const c=ctx(p),objects=featureObjectPresentation(p.state,registry,c);
    const actions=projectFeatureCommands(p.state,registry,c,{groups:[I.group]});
    const work=featureWorkControls(p.state,registry,[I.group],c);
    return shelfChoices(dryingShelf(p.state,c,objects),[...actions,...work.actions]);
}
const row=(v,id)=>v.rows.find(r=>r.id===id);

test('no lesson, no observed floats, or no local inspection means no adapted brace',()=>{
    for(const missing of [{lesson:false},{saw:false},{inspected:false},{sound:0},{kits:0}]){
        const p=pupil(missing),before=structuredClone(p);
        assert.equal(preview(p).eligible,false,JSON.stringify(missing));
        assert.throws(()=>act(p,line));
        assert.deepEqual(p,before);
    }
});
test('reserve a local sound stave and the owned survey kit, never sap or the original power',()=>{
    let p=pupil({sap:1});
    const learned=structuredClone(p.state.simulation.powers.player[power]);
    assert.equal(preview(p).eligible,true);
    const started=act(p,line);
    assert.deepEqual(bag(started),[0,0,1,2]);
    assert.equal(phase(started),'leaking');
    assert.equal(started.vitals.player.stamina,p.vitals.player.stamina-2);
    const held=restore(advance(started,4));
    assert.equal(phase(held),'leaking');
    assert.deepEqual(bag(held),[0,0,1,2]);
    const stopped=cancel(held);
    assert.deepEqual(bag(stopped),[1,1,1,2]);
    assert.equal(phase(stopped),'leaking');
    assert.equal(stopped.vitals.player.stamina,p.vitals.player.stamina);
    const done=restore(advance(act(stopped,line),5));
    assert.equal(phase(done),'braced');
    assert.deepEqual(bag(done),[0,0,1,2]);
    assert.deepEqual(done.state.simulation.powers.player[power],learned);
    assert.equal(done.state.actors.player.completed[line],1);
    assert.ok(done.state.simulation.knowledge[I.miri]['feature_objects.installation']);
    assert.equal(preview(done).visible,false);
    assert.throws(()=>act(done,line));
    assert.equal(preview(done,'feature_objects.dry_shelf').eligible,false);
    const working=act(done,'feature_objects.dry_braced');
    assert.equal(working.state.simulation.jobs[0].due-working.state.clock,4);
    assert.equal(working.vitals.player.stamina,done.vitals.player.stamina-1);
    assert.equal(stock(advance(working,4),K.sound),1);
});
test('ordinary local sap still braces without harbor knowledge and earns the same shelf use',()=>{
    const p=pupil({saw:false,lesson:false,sap:1});
    assert.equal(preview(p).visible,false);
    const done=restore(advance(act(p,'feature_objects.install_brace'),5));
    assert.equal(phase(done),'braced');
    assert.deepEqual(bag(done),[0,1,0,2]);
    assert.equal(preview(done,'feature_objects.dry_braced').eligible,true);
    const normal=act(p,'feature_objects.dry_shade');
    assert.equal(normal.state.simulation.jobs[0].due-normal.state.clock,6);
    assert.equal(normal.vitals.player.stamina,p.vitals.player.stamina-2);
    assert.equal(stock(advance(normal,6),K.sound),2);
});
test('a missing teacher at completion refunds inputs and leaves the joint unbraced',()=>{
    const p=act(pupil(),line);
    p.state.actors[I.miri].facts['feature_objects.willing']=false;
    const done=advance(p,5);
    assert.deepEqual(bag(done),[1,1,0,2]);
    assert.equal(phase(done),'leaking');
    assert.ok(!done.state.actors.player.completed[line]);
});

test('review shows no adaptation before the lesson and explains a missed observation without spending',()=>{
    assert.equal(row(view(pupil({lesson:false})),'install_line'),undefined);
    const p=pupil({saw:false,sap:1}),copy=structuredClone(p),v=view(p);
    assert.deepEqual(p,copy);
    assert.equal(row(v,'install_brace').eligible,true);
    assert.equal(row(v,'install_line').eligible,false);
    assert.match(row(v,'install_line').reason,/Inspect the floats/);
    const ready=pupil({sap:1}),choice=view(ready);
    for(const id of ['install_line','install_brace']){
        const d=registry.simulation.commands.get('feature_objects.'+id);
        assert.equal(row(choice,id).eligible,true);
        assert.ok(choice.terms.includes(d.duration+' min'));
        assert.ok(choice.terms.includes(-d.costs.find(c=>c.type==='vital').amount+' stamina'));
    }
    const work=view(advance(act(ready,line),4));
    assert.deepEqual(work.rows.map(r=>r.id),['cancel']);
    assert.match(work.lead,/1 min left/);
    assert.match(work.stock,/survey kit held/);
    const away={...ctx(p),facts:{location:'Tidemark landing'}};
    assert.equal(dryingShelf(p.state,away,featureObjectPresentation(p.state,registry,away)),null);
});

test('the shelf describes a refused trade without disclosing counts or treating lack of money as a stockout',()=>{
    const p=pupil({sound:0});
    p.gameplay.player.inventory[K.log]=1;
    p.external.money=1;
    const poor=view(p);
    assert.match(row(poor,'borrow').reason,/2 coins/);
    assert.match(row(poor,'buy_sound').reason,/2 coins/);
    p.external.money=10;
    const seller=p.state.simulation.owners[I.miri];
    delete seller[K.sharp];
    const noTools=view(p);
    assert.equal(row(noTools,'observe_alignment').eligible,true);
    assert.equal(row(noTools,'borrow'),undefined);
    assert.match(noTools.progress,/No standard loan/);
    delete seller[K.sound];
    const sold=view(p);
    assert.equal(row(sold,'observe_alignment'),undefined);
    assert.match(row(sold,'borrow').reason,/No standard loan/);
    assert.match(row(sold,'buy_sound').reason,/no sound stave/);
    assert.doesNotMatch(JSON.stringify(sold),/Insufficient|feature_objects\.miri/);
});

test('spent orders never offer to pay again even with another pair in hand',()=>{
    let p=advance(act(pupil({kits:7}),line),5);
    for(let i=0;i<2;i++)p=advance(act(p,'feature_objects.deliver_kits'),2);
    const v=view(p),delivery=row(v,'deliver_kits');
    assert.equal(stock(p,K.kit),2);
    assert.equal(delivery.eligible,false);
    assert.match(delivery.reason,/no more orders/);
    assert.doesNotMatch(v.detail,/fill Eda/);
    assert.throws(()=>act(p,'feature_objects.deliver_kits'));
});

test('the shelf uses the actual yield, keeps the guide distinct, and never spends a loan as an owned tool',()=>{
    let p=pupil({sound:2,sap:1});
    const items=p.gameplay.player.inventory;
    items[K.log]=2;
    items[K.broad]=1;
    const first=view(p);
    assert.match(row(first,'cut_broad_own').terms,/3 wet staves/);
    assert.equal(row(first,'kit_broad_own'),undefined);
    p=act(p,'feature_objects.borrow');
    const loan=view(p);
    assert.match(row(loan,'cut_sharp_loan').terms,/Loan.*2 wet staves/);
    assert.equal(row(loan,'kit_sharp_loan').eligible,true);
    assert.equal(row(loan,'cut_sharp_own'),undefined);
    p=advance(act(p,'feature_objects.cut_sharp_loan'),4);
    const worn=view(p);
    assert.equal(row(worn,'return_dull').eligible,true);
    assert.equal(row(worn,'cut_sharp_loan'),undefined);
    assert.match(row(worn,'cut_broad_own').terms,/3 wet staves/);
});
