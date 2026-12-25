import test from 'node:test';
import assert from 'node:assert/strict';
import {projectNearbyContext,canOpenCurrentWorkStation,villageIntroduction} from '../src/nearby_context_view.js';

test('the Village list keeps the name and job on one line without abbreviating a warning or an unfamiliar name',()=>{
    for(const [name,title,role] of [['Old Hesk','village elder','elder'],['Wend','old craftsman','craftsman'],['Dunstan','village trader','trader']]){
        const subject={name:name+', the '+title,kind:'person'};
        assert.deepEqual(villageIntroduction(subject,''),{name,role});
        assert.equal(villageIntroduction(subject,'Finish talking.'),null);
        assert.equal(villageIntroduction({...subject,kind:'service'},''),null);
        assert.equal(subject.name,name+', the '+title);
    }
    assert.equal(villageIntroduction({kind:'person',name:'Dessa Harrow, the traveling mender'},''),null);
});

test('only present, unintroduced people of the same public role share a numbered Meet label',()=>{
    const first={kind:'person',id:'traveler_3',name:'Unmet traveler',role:'hill courier'};
    const other={...first,id:'traveler_4'},named={...first,id:'traveler_1',name:'Mira'};
    const people=[named,first,other];
    assert.equal(villageIntroduction(first,first.role,people).meet,'Meet hill courier 1');
    assert.equal(villageIntroduction(other,other.role,people).name,'Hill courier 2');
    assert.equal(villageIntroduction(other,other.role,[named,other]).name,'Hill courier');
    assert.equal(villageIntroduction(named,named.role,people).full,'Mira, hill courier');
    assert.equal(villageIntroduction(first,'Finish talking.',people),null);
});

test('a resumed ordinary work station opens its own panel without freeing occupied travel, dialogue or other stations',()=>{
 const commandId='book.lotm.merit_case_file_copy',location='Tingen supervised workroom';
 const state={pending:[],simulation:{people:{player:{location}},sessions:{},jobs:[{actorId:'player',commandId}]}};
 const station={id:'lotm-workroom',module:'lotm'},options={location,commands:new Map([[commandId,{group:'book_lotm',location}]])};
 const before=structuredClone(state);
 assert.equal(canOpenCurrentWorkStation(station,state,options),true);
 assert.deepEqual(state,before,'navigation quote does not change work');
 assert.equal(canOpenCurrentWorkStation(station,state,{...options,nativeBusy:true}),false,'native dialogue or activity stays occupied');
 assert.equal(canOpenCurrentWorkStation({module:'other'},state,options),false,'unrelated station stays blocked');
 assert.equal(canOpenCurrentWorkStation(station,state,{...options,location:'Elsewhere'}),false);
 state.simulation.jobs[0].commandId='book.lotm.walk_workroom_lodging';
 assert.equal(canOpenCurrentWorkStation(station,state,options),false,'travel does not gain a station exception');
 state.simulation.jobs[0].commandId=commandId;state.pending.push({context:{actorId:'player'}});
 assert.equal(canOpenCurrentWorkStation(station,state,options),false,'other pending work stays occupied');
 state.pending=[];state.simulation.sessions.player={};
 assert.equal(canOpenCurrentWorkStation(station,state,options),false,'an encounter keeps its boundary');
});

const frame=()=>({place:'Village',people:[{id:'elder',name:'Village elder',role:'Neighbor',met:true,traits:['patient']},{id:'visitor',name:'Unmet traveler',met:false,traits:['private trait'],relationship:'private relationship'}],services:[{id:'clerk',name:'Supply clerk'}],things:[{id:'mixing',name:'Mixing counter',description:'Mix ingredients.'},{id:'projects',name:'Projects'},{id:'hidden',name:'Sealed subject',known:false}],actions:[{id:'talk:elder',target:'elder',label:'Talk with elder'},{id:'mixing',target:'mixing',label:'Open mixing',disabled:true,reason:'Busy'}]});
test('nearby representation separates admitted people and stations without changing source or executing commands',()=>{
 const input=frame(),before=structuredClone(input),view=projectNearbyContext(input,'mixing','A quiet village. Paths lead outward.');
 assert.deepEqual(view.people.map(p=>p.id),['elder','visitor']);assert.deepEqual(view.services.map(p=>p.id),['clerk','mixing']);
 assert.equal(view.subject.actions[0],input.actions[1]);assert.equal(view.subject.actions[0].disabled,true);
 assert.equal(view.descriptionLead,'A quiet village. Paths lead outward.');assert.equal(view.selectedId,'mixing');assert.deepEqual(input,before);
 assert.doesNotMatch(JSON.stringify(view),/private trait|private relationship|Sealed subject|Projects/);
});
test('a disappearing selection is reconciled without selecting or acting on a sibling',()=>{
 const input=frame();assert.equal(projectNearbyContext(input,'elder').selectedId,'elder');
 input.people=input.people.filter(p=>p.id!=='elder');const view=projectNearbyContext(input,'elder');
 assert.equal(view.selectedId,null);assert.equal(view.subject,null);assert.equal(view.missing,true);
 assert.equal(view.people[0].id,'visitor');
});
test('admitted conversation owns inspection while native work remains untouched',()=>{
 const input=frame();input.dialogue='elder';input.work={id:'native-job',remaining:17};const before=structuredClone(input);
 assert.equal(projectNearbyContext(input,'mixing').selectedId,'elder');assert.deepEqual(input,before);
 assert.equal(projectNearbyContext({...input,dialogue:null},'mixing').selectedId,'mixing');
});
test('service identities deduplicate and no absent routes, hours or danger are manufactured',()=>{
 const input=frame();input.things.push({id:'clerk',name:'Duplicate clerk'});
 const view=projectNearbyContext(input);assert.equal(view.services.filter(s=>s.id==='clerk').length,1);
 assert.equal(view.subject,null);assert.doesNotMatch(view.summary,/way|night|open|danger/);
});

test('PX46: a place account shows once; a short one whole, a long one as its first sentence plus the rest behind More', () => {
    const short = projectNearbyContext({place: 'Stand', people: [], services: [], things: []}, null, 'An unclaimed willow stand. Could you make a shelter here?');
    assert.equal(short.descriptionLead, 'An unclaimed willow stand. Could you make a shelter here?'); assert.equal(short.descriptionRest, ''); assert.equal(short.summary, '');
    const long = projectNearbyContext({place: 'Stand', people: [], services: [], things: []}, null, 'First. ' + 'More words here. '.repeat(30));
    assert.equal(long.descriptionLead, 'First.'); assert.ok(long.descriptionRest.startsWith('More words')); assert.doesNotMatch(long.descriptionRest, /^First/);
});

test('UIC127: the ways out join people and stations in one list, each with its own act', async () => {
    const {projectNearbyContext, placeExits} = await import('../src/nearby_context_view.js');
    const place = (id, extra = {}) => ({id, name: id, tags: {safe_zone: true}, canBeStarted: () => true, ...extra});
    const here = {id: 'Flat', connected_locations: [{location: place('Street')}, {location: place('Sewer', {tags: {}})},
        {location: place('Trial', {is_challenge: true})}, {location: place('Sealed', {canBeStarted: () => false})}]};
    const exits = placeExits(here, {}, {Flat: {Street: 5, Sewer: 90}});
    assert.deepEqual(exits.map(e => [e.id, e.act, e.role]), [['go:Street', 'Go to Street', '5 min away'], ['go:Sewer', 'Enter Sewer', '1 h 30 min away · Not safe']]);
    assert.deepEqual(placeExits(null, {}), [], 'a fight has no ways out');
    const model = projectNearbyContext({place: 'Flat', people: [], things: [], exits,
        actions: exits.map(e => ({id: e.id, target: e.id, label: e.act}))}, 'go:Street', 'A small flat.');
    assert.equal(model.summary, '2 ways out');
    assert.equal(model.subject.kind, 'exit');
    assert.deepEqual(model.subject.actions.map(a => a.label), ['Go to Street']);
    assert.equal(model.subjects.length, 2, 'a place with ways out is not an empty place');
});

test('retained copying sheets and clarification reopen their current workroom after restore',()=>{
 const location='Tingen supervised workroom',station={id:'lotm-workroom',module:'lotm'};
 for(const commandId of ['book.lotm.copy_file.sheet','book.lotm.copy_file.ask']){
  const state={pending:[],simulation:{people:{player:{location}},sessions:{},jobs:[{actorId:'player',commandId}]}};
  const options={location,commands:new Map([[commandId,{group:'book_lotm',location}]])},before=structuredClone(state);
  assert.equal(canOpenCurrentWorkStation(station,state,options),true);assert.deepEqual(state,before);
  assert.equal(canOpenCurrentWorkStation(station,state,{...options,nativeBusy:true}),false);
  assert.equal(canOpenCurrentWorkStation(station,state,{...options,location:'Other desk'}),false);
 }
});

test('UIC127, PRS1: a person outside the Village goes by what the action list calls them', async () => {
    const {heardName} = await import('../src/nearby_context_view.js');
    assert.equal(heardName('Talk to the suspicious man'), 'The suspicious man');
    assert.equal(heardName('Talk with Old Hesk.'), 'Old Hesk');
    assert.equal(heardName('Enter the shop'), '');
});

test('Village overview keeps route cost, warnings and crossings while inspection keeps the arrival estimate',async()=>{
    const {boardHint}=await import('../src/nearby_context_view.js');
    const model=projectNearbyContext({...frame(),exits:[
        {id:'field',name:'Field',role:'18 min away · arrive 08:18 · Not safe'},
        {id:'crossing',name:'Door',role:'Another world · a new life there',boardRole:'New life'},
        {id:'dock',name:'Dock',role:'Visit · same life',boardRole:'Same life'},
        {id:'trail',name:'Trail',role:'Ferry crossing'}
    ]},'field');
    assert.equal(boardHint(model.exits[0]),'18 min away · Not safe');
    assert.equal(boardHint(model.exits[1]),'New life');
    assert.equal(model.exits[1].role,'Another world · a new life there');
    assert.equal(boardHint(model.exits[2]),'Same life');
    assert.equal(model.exits[2].role,'Visit · same life');
    assert.equal(boardHint(model.exits[3]),'Ferry crossing');
    assert.match(model.subject.role,/arrive 08:18/);
    assert.equal(boardHint(model.services[1]),'Busy');
    assert.equal(model.services[1].role,'Mix ingredients.');
});

test('a road walk reads the same whether or not a conversation has the center',async()=>{
    const {roadWalkHint}=await import('../src/nearby_context_view.js');
    const exit=Object.freeze({kind:'exit',role:'1 h 14 min away · arrive 11:18'});
    assert.equal(roadWalkHint(exit),'1 h 14 min');
    assert.equal(exit.role,'1 h 14 min away · arrive 11:18');
    assert.equal(roadWalkHint({kind:'exit',role:'1 h away'}),'1 h');
    assert.equal(roadWalkHint({kind:'exit',role:'38 min away · arrive 05:48 · Not safe'}),'38 min away · Not safe');
});

test('an unsafe way out says what it would cost you, once you could know',async()=>{
    const {placeExits}=await import('../src/nearby_context_view.js');
    const field={id:'Field',name:'Field',tags:{combat_zone:true},canBeStarted:()=>true};
    const here={id:'Flat',connected_locations:[{location:field}]};
    const role=outlook=>placeExits(here,{}, {Flat:{Field:5}}, {}, outlook)[0].role;
    assert.equal(role(()=>({warning:{short:'Out of stamina after about 2 wolf rats'}})),'5 min away · Not safe: out of stamina after about 2 wolf rats');
    assert.equal(role(()=>null),'5 min away · Not safe: you don’t know yet what is in there');
    assert.equal(role(()=>({warning:null})),'5 min away · Not safe','a fight you can win in one visit keeps the plain word');
});

test('Village overview drops repeated labels and keeps useful roles and blocked reasons',async()=>{
    const {boardHint}=await import('../src/nearby_context_view.js');
    const person={kind:'person',name:'Dunstan, the village trader',role:'Merchant'};
    const clerk={kind:'service',name:'Waypost supply clerk',role:'Clerk',actions:[]};
    assert.equal(boardHint(person),'');
    assert.equal(boardHint({...person,name:'Dunstan'}),'Merchant');
    assert.equal(boardHint(clerk),'');
    assert.equal(boardHint({...clerk,role:'Back tomorrow'}),'Back tomorrow');
    assert.equal(boardHint({...clerk,actions:[{disabled:true,reason:'Closed'}]}),'Closed');
});

test('Here explains a shared restriction once while keeping different restrictions and travel warnings',async()=>{
    const {boardHint,sharedBoardBlock}=await import('../src/nearby_context_view.js');
    const blocked=label=>({label,disabled:true,reason:'Finish talking.'});
    const people={kind:'person',role:'Village neighbor',actions:[blocked('Talk with the elder')]};
    const homes={kind:'station',actions:[blocked('Open Homes')]};
    const exit={kind:'exit',role:'18 min away · arrive 08:18 · Not safe',actions:[{label:'Enter field'}]};
    const shared=sharedBoardBlock([people,homes,exit]);
    assert.equal(shared.line,'Talk / Open · Finish talking.');
    assert.equal(boardHint(homes,shared),'');
    assert.equal(boardHint(people,shared),'');
    assert.equal(boardHint(exit,shared),'18 min away · Not safe');
    assert.equal(sharedBoardBlock([homes,exit]),null);
    homes.actions[0].reason='Closed until dawn.';
    assert.equal(sharedBoardBlock([people,homes]),null);
    assert.equal(boardHint(homes),'Closed until dawn.');
    assert.equal(boardHint(people),'Finish talking.');
});

test('pressing your own home’s name goes there, and any other place still shows its details first',async t=>{
    const {createDom}=await import('../scripts/headless/dom.mjs'),{createNearbyContextView}=await import('../src/nearby_context_view.js');
    const dom=createDom();dom.loadHTML('<html><body></body></html>');const {document}=dom,went=[],chose=[],was=globalThis.document;globalThis.document=document;document.dispatchEvent=()=>true;t.after(()=>{if(was===undefined)delete globalThis.document;else globalThis.document=was;});
    const view=createNearbyContextView({document,choose:id=>chose.push(id),act:id=>went.push(id)});document.body.append(view.node);
    const exit=(id,home)=>({id:'go:'+id,name:id,safe:true,home,role:'5 min away · arrive 09:14'});
    const frame={inVillage:true,place:'Village',exits:[exit('Cottage',true),exit('Willows',false)],actions:['Cottage','Willows'].map(id=>({id:'go:'+id,target:'go:'+id,label:'Go to '+id}))};
    view.update({frame,here:true});
    const row=id=>view.node.querySelector(`[data-inspect-nearby="go:${id}"]`);
    assert.equal(row('Cottage').querySelector('small').textContent,'Go home · 5 min away');
    assert.equal(row('Willows').querySelector('small').textContent,'5 min away');
    row('Cottage').onclick();assert.deepEqual([went,chose],[['go:Cottage'],[]]);
    row('Willows').onclick();assert.deepEqual([went,chose],[['go:Cottage'],['go:Willows']]);
});
