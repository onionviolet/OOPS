import test from 'node:test';
import assert from 'node:assert/strict';
import {spineFixture} from './helpers/story_spine.js';
import {advanceGeneratedPeople,generatedPeopleView,interactGeneratedPerson,validateGeneratedPeople} from '../src/generated_people.js';
import {planStoryRequest,publishStoryRequest,salientRequestPerson,validateStoryRequests} from '../src/story_requests.js';
import {patchRef,patchRequest,supplyMatches} from '../src/traveler_supplies.js';
import {menderStock} from '../src/ui/traveler_supplies.js';
import {harvestedMaterialOutput} from '../src/processed_materials.js';
import {decodeSaveFile,encodeSaveFile} from '../src/save_files.js';

const target='traveler_2',day=1440;
const plain=JSON.stringify({id:'Rat pelt'});
function harvest(key,clock=0){
    return harvestedMaterialOutput({key,born:0,species:'Starving wolf rat'},
        {part:'pelt',quality:75,completeness:'damaged',count:1,item_key:plain},
        {clock,skill:0,tool:50}).item_key;
}
const first=harvest('test:a'),second=harvest('test:b'),later=harvest('test:c',1);
const person=s=>s.people.find(p=>p.id===target),stock=e=>e.inventories.person.main_character;
const ask=e=>e.generated_people.storyRequests.requests.at(-1);
const request=(e,action,args={})=>planStoryRequest(e,{action,id:ask(e)?.id,...args}).envelope;
const give=(s,key=second)=>interactGeneratedPerson(s,target,'help',{suppliedItem:'Rat pelt',supplyKey:key});
const offer=e=>request(e,'raise',{issuer:target});
function fixture(){
    const {envelope:e}=spineFixture(19,{revision:2});
    assert.ok(patchRequest(person(e.generated_people).goal));
    stock(e)[first]={count:1};stock(e)[second]={count:1};
    return e;
}
const accepted=()=>request(offer(fixture()),'take');
function delivery(e,key=second,canSupply=()=>true){
    return planStoryRequest(e,{action:'deliver',id:ask(e).id,itemKey:key,canSupply});
}
const roundTrip=e=>decodeSaveFile(encodeSaveFile(JSON.stringify(e)),'v0.6');

test('any raw rat pelt fits the existing one-pelt need, recorded harvest or not, and a treated or altered one does not',()=>{
    const goal=person(fixture().generated_people).goal;
    assert.equal(supplyMatches(goal,first),true);
    assert.equal(supplyMatches(goal,plain),true);
    assert.equal(supplyMatches(goal,JSON.stringify({id:'Rat pelt',quality:75})),true); // graded before harvests were recorded
    const dressed=JSON.parse(first);dressed.lineage.facts.treatment='oil';
    const foreign=JSON.parse(first);foreign.lineage.history[0].world_id='other';
    const mismatch=JSON.parse(first);mismatch.quality=70;
    for(const key of [null,'Rat pelt','{',JSON.stringify({id:'Rat tail'}),JSON.stringify({id:'Rat tail',quality:75}),
        JSON.stringify(dressed),JSON.stringify(foreign),JSON.stringify(mismatch),JSON.stringify({...JSON.parse(first),uid:1})]){
        assert.equal(supplyMatches(goal,key),false);
    }
    assert.equal(supplyMatches({...goal,grade:'whole'},second),false);
    assert.equal(supplyMatches({...goal,quantity:2},second),false);
    assert.equal(supplyMatches(goal,later,0),false);
});
test('a graded pelt from an old save is offered, handed over once, saved and loaded',()=>{
    const old=JSON.stringify({id:'Rat pelt',quality:75,completeness:'damaged'});
    let e=fixture();delete stock(e)[first];delete stock(e)[second];stock(e)[old]={count:1};
    const goal=person(e.generated_people).goal;
    assert.deepEqual(menderStock(goal,{bag:stock(e)},()=>true).map(r=>[r.key,r.available]),[[old,true]]);
    e=request(offer(roundTrip(e)),'take');
    const done=delivery(e,old).envelope;
    assert.equal(person(done.generated_people).possessions.toolRoll.key,old);
    assert.equal(stock(done)[old],undefined);
    const back=roundTrip(done);
    validateStoryRequests(back.generated_people,back.expansion);validateGeneratedPeople(back.generated_people);
    assert.throws(()=>delivery(back,old));
});
test('a favorite and a locked harvest remain in stock but never substitute for each other',()=>{
    const e=fixture(),goal=person(e.generated_people).goal;
    const stockView=menderStock(goal,{bag:stock(e),favorites:{[first]:true}},()=>false);
    assert.equal(stockView.length,2);
    assert.deepEqual(stockView.map(x=>[x.count,x.available]),[[1,false],[1,false]]);
    assert.deepEqual(menderStock(goal,{bag:stock(e)},k=>k===second).filter(r=>r.available).map(r=>r.key),[second]);
});
test('the public card funds its own issuer without redirecting to another met traveler',()=>{
    const e=fixture(),s=e.generated_people,p=person(s);
    assert.equal(salientRequestPerson(s,e.expansion).id,'traveler_1');
    const offered=offer(e);
    assert.equal(ask(offered).issuer,target);assert.equal(ask(offered).held,p.goal.reward);
    assert.deepEqual(offered.generated_people.people[0],s.people[0]);
    assert.throws(()=>offer(offered),/unmet/);
    assert.throws(()=>give(offered.generated_people),/reserved/);
    p.met=false;
    assert.throws(()=>offer(e),/unmet/);
    const unseen=generatedPeopleView(s).find(p=>p.id===target);
    assert.equal(unseen.name,'Unmet traveler');assert.equal(unseen.goal,null);
    assert.ok(!unseen.toolRoll&&!unseen.returnAt);
});
test('direct help pays once, preserves the whole key and uses the pelt only on the first departure',()=>{
    const start=fixture().generated_people,p=person(start),before=structuredClone(start);
    const {state,reward}=give(start);
    assert.deepEqual(start,before);assert.equal(reward,p.goal.reward);
    assert.equal(person(state).possessions.coins,p.possessions.coins-reward);
    assert.equal(person(state).possessions.toolRoll.key,second);
    assert.equal(person(state).possessions.supplies['Rat pelt'],1);
    assert.equal(person(advanceGeneratedPeople(state,3*day-1)).possessions.toolRoll.patchedAt,null);
    const away=advanceGeneratedPeople(state,3*day),traveler=person(away);
    assert.equal(traveler.status,'on_road');assert.deepEqual(traveler.possessions.supplies,{});
    const projected=generatedPeopleView(away).find(p=>p.id===target);
    assert.ok(!projected.toolRoll);assert.equal(projected.returnAt,5*day);
    const returned=advanceGeneratedPeople(away,5*day);
    assert.deepEqual(generatedPeopleView(returned).find(p=>p.id===target).toolRoll,
        {key:second,receivedAt:0,patchedAt:3*day,requestId:null});
    assert.throws(()=>give(returned),/actual supply/);
    const later=advanceGeneratedPeople(returned,122*day);
    assert.deepEqual(advanceGeneratedPeople(state,122*day),later);
    assert.deepEqual(person(later).possessions,traveler.possessions);
});
test('a later visit packs the roll at the end of that visit and settling uses it once',()=>{
    const s=fixture().generated_people;
    assert.throws(()=>give(advanceGeneratedPeople(s,4*day)),/away/);
    const visit=advanceGeneratedPeople(s,6*day),{state}=give(visit);
    assert.equal(person(advanceGeneratedPeople(state,8*day)).possessions.toolRoll.patchedAt,8*day);
    const settled=interactGeneratedPerson(advanceGeneratedPeople(state,6*day+20),target,'settle').state;
    const resident=person(advanceGeneratedPeople(settled,13*day));
    assert.equal(resident.status,'resident');
    assert.equal(resident.possessions.toolRoll.patchedAt,6*day+20);
    assert.deepEqual(resident.possessions.supplies,{});
    assert.throws(()=>interactGeneratedPerson(settled,target,'settle'),/offering/);
});
test('old fulfilled count-only saves retain their previous stock without a made-up patch',()=>{
    const e=fixture(),{state}=give(e.generated_people,plain);
    delete person(state).possessions.toolRoll;
    e.generated_people=state;
    const old=advanceGeneratedPeople(roundTrip(e).generated_people,5*day);
    assert.equal(person(old).possessions.supplies['Rat pelt'],1);assert.ok(!person(old).possessions.toolRoll);
    assert.ok(!generatedPeopleView(old).find(p=>p.id===target).toolRoll);
});
test('the reserved delivery cannot use another stack, a favorite, a locked lot or a stale command',()=>{
    const e=accepted(),before=structuredClone(e);
    assert.throws(()=>delivery(e,second,()=>false),/unavailable/);
    assert.throws(()=>planStoryRequest(e,{action:'deliver',id:ask(e).id,itemKey:second}),/unavailable/);
    assert.throws(()=>planStoryRequest(e,{action:'deliver',id:ask(e).id,itemKey:second,canSupply:()=>true,expectedSequence:0}),/changed/);
    assert.throws(()=>delivery(e,'{}'),/ordinary/);
    assert.deepEqual(e,before);
    const favorite=structuredClone(e);favorite.favourite_items={[second]:true};
    assert.throws(()=>delivery(favorite),/favorite/);
    delete stock(e)[second];assert.throws(()=>delivery(e),/Bring one/);
    assert.equal(stock(e)[first].count,1);
    assert.equal(ask(e).held,person(e.generated_people).goal.reward);
    assert.equal(e.character.money,before.character.money);
});
test('declining after a long absence refunds the named person and keeps both harvested lots',()=>{
    const e=accepted();
    e.generated_people=advanceGeneratedPeople(e.generated_people,3*day);
    assert.throws(()=>delivery(e),/return/);
    assert.throws(()=>request(e,'decline'),/return/);
    const returned=roundTrip(e);
    returned.generated_people=advanceGeneratedPeople(returned.generated_people,5*day);
    assert.equal(ask(returned).held,ask(e).reward);
    const kept=request(returned,'decline');
    assert.equal(person(kept.generated_people).possessions.coins,person(fixture().generated_people).possessions.coins);
    assert.equal(ask(kept).held,0);assert.equal(kept.character.money,e.character.money);
    assert.deepEqual(stock(kept),stock(e));assert.ok(!person(kept.generated_people).possessions.toolRoll);
    const fresh=request(offer(kept),'take');
    assert.notEqual(ask(fresh).id,ask(kept).id);
    const paid=delivery(fresh).envelope;
    assert.equal(ask(paid).status,'delivered');
    assert.equal(person(paid.generated_people).possessions.toolRoll.receivedAt,5*day);
});
test('a failed write cannot publish the spend or payment and the retry moves just the named pelt',()=>{
    const e=accepted(),plan=delivery(e),next=plan.envelope,r=ask(next),published=[];
    assert.equal(next.character.money,e.character.money+r.reward);
    assert.equal(r.held,0);assert.equal(person(next.generated_people).possessions.toolRoll.requestId,r.id);
    assert.deepEqual(stock(next),{[first]:{count:1}});
    assert.equal(stock(e)[second].count,1);assert.equal(ask(e).held,r.reward);
    const ports={publishSupply:(k,n)=>published.push([k,n]),publishReward:n=>published.push(n)};
    assert.throws(()=>publishStoryRequest(plan,{...ports,persist(){throw Error('disk full');}}),/disk full/);
    assert.deepEqual(published,[]);
    publishStoryRequest(plan,{...ports,persist:s=>published.push(JSON.parse(s))});
    assert.deepEqual(published,[JSON.parse(JSON.stringify(next)),[second,1],r.reward]);
    assert.throws(()=>delivery(next),/already settled/);
    const receipt=next.expansion.loreHistory.receipts.find(v=>v.id===r.receiptId);
    assert.ok(second.length>240);const ref=patchRef(r.id,second);
    assert.notEqual(ref,patchRef(r.id,first));assert.ok(ref.length<240);
    assert.deepEqual(receipt.applied.map(d=>[d.owner,d.key,d.delta]),[
        ['player',ref,-1],[target,ref,1],['player','wood',r.reward],['escrow:'+r.id,'wood',-r.reward]
    ]);
});
test('received, used and returned are valid literal files, with both sides of the receipt bound to the retained key',()=>{
    const e=delivery(accepted()).envelope;
    for(const at of [0,3*day,5*day,22*day]){
        e.generated_people=advanceGeneratedPeople(e.generated_people,at);
        const copy=roundTrip(e);
        assert.deepEqual(copy.generated_people,e.generated_people);
        assert.deepEqual(copy.expansion.loreHistory,e.expansion.loreHistory);
        assert.equal(person(copy.generated_people).possessions.toolRoll.key,second);
        const swapped=structuredClone(copy);
        person(swapped.generated_people).possessions.toolRoll.key=first;
        assert.throws(()=>validateStoryRequests(swapped.generated_people,swapped.expansion),/request/);
        const wrong=structuredClone(copy);
        wrong.expansion.loreHistory.receipts[0].applied[1].key=patchRef(ask(copy).id,first);
        assert.throws(()=>validateStoryRequests(wrong.generated_people,wrong.expansion));
    }
});
test('a patch cannot predate the harvest, leave another loose pelt or claim a different request',()=>{
    const e=delivery(accepted()).envelope,received=e.generated_people;
    const broken=change=>{
        const state=structuredClone(received),p=person(state);
        change(p.possessions.toolRoll,p);
        assert.throws(()=>validateGeneratedPeople(state));
    };
    broken(roll=>roll.key=later);broken(roll=>roll.receivedAt=-1);
    broken(roll=>roll.patchedAt=0);broken(roll=>roll.requestId='unpaid');
    broken((_,p)=>delete p.possessions.supplies['Rat pelt']);
    broken((_,p)=>p.goal.fulfilled=false);
    const packed=advanceGeneratedPeople(received,5*day);
    person(packed).possessions.supplies['Rat pelt']=1;
    assert.throws(()=>validateGeneratedPeople(packed));
    person(received).possessions.toolRoll.requestId='request:2';
    assert.throws(()=>validateStoryRequests(received,e.expansion));
});
test('an open Give review drops a missing lot, ignores detached controls and survives a failed save',async()=>{
    const {createDom}=await import('../scripts/headless/dom.mjs');
    const {registerGeneratedPeople,restoreGeneratedPeople}=await import('../src/generated_people_ui.js');
    const {unregisterWorkspaceModule}=await import('../src/workspace_layout.js');
    const dom=createDom(),previous=globalThis.document;
    dom.loadHTML('<html><body><div id="main_content"></div></body></html>');
    globalThis.document=dom.document;
    const create=document.createElement.bind(document),nodes=[];
    document.createElement=tag=>{const n=create(tag);if(tag==='details')nodes.push(n);return n;};
    let e=fixture(),owner,fail=true,travel=false;
    delete e.generated_people.storyRequests;
    restoreGeneratedPeople(e);
    const published=[];
    try{
        owner=registerGeneratedPeople({
            read:()=>({seed:19,at:0,expansion:e.expansion,canWrite:true,inVillage:!travel,busy:false}),
            save:()=>JSON.stringify(e),
            persist:text=>{if(fail)throw Error('disk full');e=JSON.parse(text);restoreGeneratedPeople(e);},
            itemKey:id=>JSON.stringify({id}),canSupply:k=>!!stock(e)[k],
            supplyStock:()=>({bag:stock(e),favorites:e.favourite_items}),
            publishSupply:(k,n)=>published.push([k,n]),publishReward:n=>published.push(n)
        });
        const panel=nodes.find(n=>n.id==='generated_people_panel');
        document.getElementById('main_content').append(panel);
        const row=()=>panel.querySelector('[data-generated-person="traveler_2"]');
        const picker=()=>row().querySelector('select');
        const commit=()=>row().querySelector('[data-generated-action="help"]');
        const choose=k=>{picker().value=k;picker().onchange();};
        assert.ok(commit().disabled);
        assert.equal(new Set(picker().options.map(o=>o.textContent)).size,3);
        choose(second);assert.equal(commit().disabled,false);
        owner.render();assert.equal(picker().value,second);
        const stale=commit();delete stock(e)[second];owner.render();
        assert.equal(picker().value,'');assert.ok(commit().disabled);
        stale.click();assert.deepEqual(published,[]);
        stock(e)[second]={count:1};owner.render();assert.equal(picker().value,'');
        choose(second);e.favourite_items={[second]:true};commit().click();
        assert.deepEqual(published,[]);assert.equal(stock(e)[second].count,1);
        assert.equal(picker().value,'');assert.ok(commit().disabled);
        e.favourite_items={};owner.render();choose(second);commit().click();
        assert.match(panel.textContent,/disk full/);assert.deepEqual(published,[]);
        assert.equal(picker().value,second);assert.equal(stock(e)[second].count,1);
        fail=false;commit().click();assert.deepEqual(published,[[second,1],person(e.generated_people).goal.reward]);
        assert.equal(stock(e)[first].count,1);assert.equal(stock(e)[second],undefined);
        assert.ok(!commit());assert.ok(row().querySelector('[data-tool-roll]'));
        travel=true;owner.render();assert.ok(!row().querySelector('[data-tool-roll]'));
    }finally{
        owner?.destroy();unregisterWorkspaceModule('village-travelers');
        restoreGeneratedPeople({});globalThis.document=previous;
    }
});
