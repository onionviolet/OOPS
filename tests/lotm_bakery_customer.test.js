import test from 'node:test';
import assert from 'node:assert/strict';
import {bakeryCustomerPack,bakeryCustomerLeftSquare,bakeryCustomerTravelPlace,bakeryCustomerFacts,bakeryCustomerHere,settleBakeryCustomer,BAKERY_CUSTOMER as C} from '../src/lotm_bakery_customer.js';
import {tentIncidentData,tentIncidentFacts,defineTentIncidentCommands,tentIncidentView} from '../src/lotm_tent_incident.js';
import {CIRCUS_NOTICE as N} from '../src/lotm_circus_notice.js';
import {compileCastSchedule} from '../src/cast_schedule.js';
import {castCalendar} from '../src/lotm_cast_calendar.js';
import {applySimulationEffects} from '../src/simulation_effects.js';
import {createSimulationRegistry} from '../src/simulation_contracts.js';
import {commitSimulationCommand,previewSimulationCommand} from '../src/simulation.js';
import {advanceSimulation} from '../src/expansion_engine.js';
import {fresh,ctx,registry,I} from './lotm_helpers.js';
import {applySituationEffect} from '../src/causal_situations.js';
import {castObjectCommands} from '../src/book_world_lotm_cast_host.js';
const bakery='fixture.place.bakery',tent='fixture.place.tent',square='fixture.place.square',local='lotm.early_tingen.local_probationer@1',situation='book.lotm.tingen.canon_beside';
const pack=bakeryCustomerPack({places:[{id:bakery,indexId:'lotm.place.sline-bakery'},{id:tent,indexId:'lotm.place.fortune-tent'},{id:square,indexId:'lotm.place.civic-square'}],
 people:[{id:I.supervisor,indexId:'lotm.person.circus-fortune-teller'},{id:I.member,indexId:'lotm.person.animal-trainer-fortune-teller'},{id:I.stormOfficer,indexId:'lotm.person.wendy-sline'}],
 host:{profile:{id:local}},bindings:{schedule:[{actor:I.stormOfficer,place:bakery,day:2,from:420,to:720,source:'fill',label:'I'}]}});
const data=tentIncidentData(pack),schedule=compileCastSchedule(data.customer.schedule);
const commands=defineTentIncidentCommands(data,{worldId:I.world,group:'book_lotm',situationId:situation});
const defs=createSimulationRegistry({commands,situations:[{id:situation,revision:1,label:'Fixture bakery',initialPhase:'present',phases:['present'],privateTruth:{role:'fixture'},context:{worldId:I.world,instanceId:'fixture.bakery',continuityId:situation,eraId:'fixture.era',regionId:'fixture.region'},participants:['player']}]});
for(const [id,d] of defs.commands)registry.simulation.commands.set(id,d);
for(const [id,d] of defs.situations)registry.simulation.situations.set(id,d);
castObjectCommands.push(...commands);
function sync(p){const place=bakeryCustomerTravelPlace(p.state,data.customer)??schedule.whereabouts(C.id,castCalendar(p.state)).place;if(place&&(place!==square||!bakeryCustomerLeftSquare(p.state)))p.state.simulation.people[C.id].location=place;
 settleBakeryCustomer(p.state,data.customer,(effects,cause)=>applySimulationEffects(p,effects,{actorId:'player',worldId:I.world},null,cause));return p;}
let baseline;
function setup({posted=false,away=false,minute=C.from}={}){
 if(!baseline){let first=fresh(10);first.state.lotm.entryProfile=local;first.state.lotm.initializedAt=0;
  const c=ctx(first);baseline=keep(first,advanceSimulation(first.state,registry,1440+C.from,first.external,first.gameplay,{player:{...c,vitals:c.vitals.player}}));}
 let p=structuredClone(baseline);
 if(minute>C.from){const c=ctx(p);p=keep(p,advanceSimulation(p.state,registry,minute-C.from,p.external,p.gameplay,{player:{...c,vitals:c.vitals.player}}));}
 p.state.simulation.people[C.id]=structuredClone(p.state.simulation.people[I.member]);p.state.actors[C.id]=structuredClone(p.state.actors[I.member]);
 p.state.simulation.people.player.location=away?tent:bakery;p.state.simulation.people[I.stormOfficer].location=bakery;
 p.state.actors[I.stormOfficer].resources[N.posted]=posted?1:0;p.state.actors.player.facts['book.lotm.tent.hired']=true;
 applySituationEffect(p.state,{type:'situation',situationId:situation,operation:'begin'},registry.simulation,'fixture.bakery');return sync(p);}
const knows=(p,id,key)=>p.state.simulation.knowledge[id]?.[key];
const context=(p)=>{const c=ctx(p,C.id);return {...c,facts:{...c.facts,...tentIncidentFacts(p.state,data)}};};
const keep=(p,out)=>({...p,state:out.state,external:out.external??p.external,gameplay:out.gameplay??p.gameplay});
const start=(p,id=C.answer)=>keep(p,commitSimulationCommand(p.state,registry,{id},context(p)));
function step(p){p=keep(p,advanceSimulation(p.state,registry,1,p.external,p.gameplay,{player:{...context(p),vitals:context(p).vitals.player}}));return sync(p);}
test('bread errand happens without any posted notice, without circus knowledge or rewards',()=>{
 const p=setup();assert.equal(bakeryCustomerHere(p.state,data.customer),true);assert.ok(knows(p,C.id,C.visit));assert.equal(knows(p,C.id,C.read),undefined);
 assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.interested'],false);assert.match(tentIncidentView(p.state,data).status,/wraps his bread/);assert.equal(p.external.money,10);
});
test('a reserved walking destination does not grant a witness before arrival',()=>{
 const p=setup();
 p.state.actors[I.stormOfficer].resources[N.posted]=1;
 p.state.simulation.jobs.push({actorId:'player',commandId:'book.lotm.cast_walk_tent_bakery',due:p.state.clock+1});
 sync(p);
 assert.ok(knows(p,C.id,C.read));
 assert.equal(knows(p,'player',C.read+'.witness'),undefined);
 assert.doesNotMatch(tentIncidentView(p.state,data).status,/Edwin/);
 assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.interested'],false);
 p.state.simulation.jobs.pop();
 sync(p);
 assert.equal(knows(p,'player',C.read+'.witness'),undefined);
 assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.interested'],true);
});
test('physical notice teaches Edwin and the optional answer gives the actual enquiry route',()=>{
 let p=setup({posted:true});assert.ok(knows(p,C.id,C.read));assert.ok(knows(p,'player',C.read+'.witness'));
 assert.match(tentIncidentView(p.state,data).status,/Perhaps I should ask/);
 assert.equal(previewSimulationCommand(p.state,registry,C.answer,context(p)).visible,true);
 p=step(start(p));assert.match(knows(p,C.id,C.directions).value,/asked the reader at the circus tent/);assert.equal(p.state.simulation.relationships[C.id]?.player,undefined);
 assert.match(tentIncidentView(p.state,data).status,/already told him/);assert.doesNotMatch(tentIncidentView(p.state,data).status,/Perhaps I should ask/);
 assert.equal(previewSimulationCommand(p.state,registry,C.answer,context(p)).visible,false,'spent directions action retires');
 const again=JSON.stringify(p);sync(p);assert.equal(JSON.stringify(p),again);p=JSON.parse(JSON.stringify(p));assert.ok(knows(p,C.id,C.directions));
});
test('Edwin reads while player is away; later arrival discovers his question without gaining a past witness',()=>{
 const p=setup({posted:true,away:true});assert.ok(knows(p,C.id,C.read));assert.equal(knows(p,'player',C.read+'.witness'),undefined);
 p.state.clock+=3;p.state.simulation.people.player.location=bakery;sync(p);assert.equal(knows(p,'player',C.read+'.witness'),undefined);
 assert.match(tentIncidentView(p.state,data).status,/Perhaps I should ask/);assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.interested'],true);
});
test('late visit grants no invented past reading and a posting flag without paper teaches nothing',()=>{
 let p=setup({posted:true,minute:C.to+10});assert.equal(knows(p,C.id,C.read),undefined);assert.equal(bakeryCustomerHere(p.state,data.customer),false);assert.throws(()=>start(p));
 p=setup();p.state.actors.player.facts[N.posted]=true;sync(p);assert.equal(knows(p,C.id,C.read),undefined);
 p.state.actors[I.stormOfficer].resources[N.posted]=1;sync(p);assert.ok(knows(p,C.id,C.read),'a real paper posted during the stop is read');
});
test('early departure and too-late answers give Edwin no directions; uninformed worker cannot answer',()=>{
 let p=setup({posted:true});p=start(p);p.state.simulation.people[C.id].location=tent;p=step(p);assert.equal(knows(p,C.id,C.directions),undefined);
 p=setup({posted:true,minute:C.to-1});assert.throws(()=>start(p));
 p=setup({posted:true});delete p.state.actors.player.facts['book.lotm.tent.hired'];assert.throws(()=>start(p));
});
test('away reader can be met at his next stop without giving the player a past witness',()=>{
 let p=setup({posted:true,away:true});for(let i=0;i<15;i++)p=step(p);
 assert.equal(p.state.simulation.people[C.id].location,square);p.state.simulation.people.player.location=square;
 const scene=tentIncidentView(p.state,data);assert.equal(scene.title,'At Municipal Square');assert.match(scene.status,/leave the square at 10:00/);assert.match(scene.status,/notice at the bakery/);
 assert.equal(knows(p,'player',C.read+'.witness'),undefined);assert.throws(()=>start(p),'bakery action remains physically bound');
 p=step(start(p,C.answerSquare));assert.ok(knows(p,C.id,C.directions));assert.equal(knows(p,'player',C.read+'.witness'),undefined);
 assert.match(tentIncidentView(p.state,data).status,/already told him/);assert.doesNotMatch(tentIncidentView(p.state,data).status,/Perhaps I should ask/);
 assert.equal(previewSimulationCommand(p.state,registry,C.answerSquare,context(p)).visible,false);
 assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.answered'],true,'both places read one answer record');
});
test('late square body cannot imply indefinite presence or answer after departure',()=>{
 let p=setup({posted:true,away:true});for(let i=0;i<C.squareUntil-C.from-1;i++)p=step(p);
 p.state.simulation.people.player.location=square;assert.throws(()=>start(p,C.answerSquare),'last-minute answer cannot finish before departure');
 p=step(p);assert.equal(p.state.simulation.people[C.id].location,square,'fixture retains stale saved body');
 assert.equal(tentIncidentView(p.state,data),null);assert.equal(bakeryCustomerFacts(p.state,data.customer)['bakery.customer.here'],false);assert.throws(()=>start(p,C.answerSquare));
 assert.equal(knows(p,C.id,C.directions),undefined);
});


test('directions before the detour change physical arrival, while late directions and silence keep the delivery',()=>{
 function until(p,minute){while(p.state.clock<1440+minute)p=step(p);return p;}
 const base=until(setup({posted:true,away:true}),C.to+1);
 base.state.simulation.people.player.location=square;
 const before=JSON.stringify(base);
 let early=step(start(JSON.parse(before),C.answerSquare));
 early.state.simulation.people.player.location=bakery;
 early=until(early,C.detour);
 assert.equal(knows(early,C.id,C.intention).value,'tent');
 assert.equal(knows(early,C.id,C.arrival),undefined);
 early=until(JSON.parse(JSON.stringify(early)),C.detour+C.walk);
 assert.equal(early.state.simulation.people[C.id].location,tent);
 assert.equal(knows(early,'player',C.observed),undefined);
 early.state.simulation.people.player.location=tent;
 sync(early);
 assert.match(knows(early,'player',C.observed).value,/circus tent/);
 const landed=JSON.stringify(early);sync(early);assert.equal(JSON.stringify(early),landed);
 for(const late of [true,false]){
  let p=until(JSON.parse(before),C.detour+1);
  if(late)p=step(start(p,C.answerSquare));
  p.state.simulation.people.player.location=tent;
  p=until(p,C.squareUntil+C.walk);
  assert.equal(!!knows(p,C.id,C.directions),late);
  assert.equal(knows(p,C.id,C.arrival).value,'delivery');
  assert.equal(p.state.simulation.people[C.id].location,bakery);
  assert.equal(knows(p,'player',C.observed),undefined);
 }
 const old=JSON.parse(before);
 old.state.clock=1440+C.squareUntil+C.walk+1;
 sync(old);
 assert.equal(knows(old,C.id,C.intention),undefined);
 assert.equal(knows(old,C.id,C.arrival),undefined);
});

test('a firsthand warning can change the errand without teaching the player its outcome',()=>{
 const until=(p,minute)=>{while(p.state.clock<1440+minute)p=step(p);return p;};
 const base=until(setup({posted:true,away:true}),C.to+1);
 base.state.simulation.people.player.location=square;
 const worker=structuredClone(base);
 worker.state.actors.player.completed[data.customer.inquiry.command]=1;
 const visible=p=>previewSimulationCommand(p.state,registry,C.warn,context(p)).visible;
 assert.equal(visible(worker),false,'answer his question first');
 const referred=step(start(base,C.answerSquare));
 assert.equal(visible(referred),false,'having a job does not prove an ordinary wait');
 assert.throws(()=>start(referred,C.warn));
 const informed=step(start(worker,C.answerSquare));
 assert.ok(visible(informed));
 const late=until(structuredClone(informed),C.detour-1);
 assert.throws(()=>start(late,C.warn),'one minute is not enough to finish before his decision');
 const separated=start(structuredClone(informed),C.warn);
 separated.state.simulation.people[C.id].location=bakery;
 assert.equal(knows(step(separated),C.id,C.warning),undefined);
 let p=step(start(informed,C.warn));
 assert.ok(knows(p,C.id,C.warning));
 assert.equal(visible(p),false);
 assert.equal(knows(p,C.id,C.intention),undefined);
 assert.equal(knows(p,'player',C.observed),undefined);
 p.state.simulation.people.player.location=tent;
 p=until(JSON.parse(JSON.stringify(p)),C.squareUntil+C.walk);
 assert.equal(knows(p,C.id,C.arrival).value,'delivery');
 assert.equal(knows(p,'player',C.observed),undefined);
 p.state.simulation.people.player.location=bakery;
 sync(p);
 assert.match(knows(p,'player',C.observed).value,/queue would have made me late/);
 assert.match(tentIncidentView(p.state,data).status,/took your word/);
 assert.equal(p.external.money,10);
});

test('a short warning reaches Edwin without disclosing a wait, then detail can still change his decision',()=>{
 const until=(p,minute)=>{while(p.state.clock<1440+minute)p=step(p);return p;};
 const base=until(setup({posted:true,away:true}),C.to+1);
 base.state.simulation.people.player.location=square;
 assert.throws(()=>start(structuredClone(base),C.caution));
 const referred=step(start(structuredClone(base),C.answerSquare));
 const short=step(start(referred,C.caution));
 assert.ok(knows(short,C.id,C.concern));
 assert.throws(()=>start(structuredClone(short),C.caution));
 assert.throws(()=>start(structuredClone(short),C.warn),'a referral is no evidence of the queue');
 assert.equal(knows(short,C.id,C.warning),undefined);
 assert.equal(knows(short,C.id,C.intention),undefined);
 assert.match(tentIncidentView(short.state,data).status,/How long/);
 const atTent=until(short,C.detour+C.walk);
 assert.equal(knows(atTent,C.id,C.arrival).value,'tent');
 assert.equal(knows(atTent,'player',C.observed),undefined);
 base.state.actors.player.completed[data.customer.inquiry.command]=1;
 const informed=step(start(base,C.answerSquare));
 const tooLate=until(structuredClone(informed),C.detour-1);
 assert.throws(()=>start(tooLate,C.caution));
 const brief=step(start(informed,C.caution));
 const detail=step(start(JSON.parse(JSON.stringify(brief)),C.warn));
 assert.ok(knows(detail,C.id,C.warning));
 assert.throws(()=>start(structuredClone(detail),C.caution));
 assert.equal(knows(until(detail,C.squareUntil+C.walk),C.id,C.arrival).value,'delivery');
});

test('a firsthand account fits the last full minute, without revealing what Edwin will do',()=>{
 const until=(p,minute)=>{while(p.state.clock<1440+minute)p=step(p);return p;};
 const here=until(setup({posted:true,away:true}),C.detour-2);
 here.state.simulation.people.player.location=square;
 assert.throws(()=>start(structuredClone(here),C.fullAnswer));
 here.state.actors.player.completed[data.customer.inquiry.command]=1;
 const short=step(start(structuredClone(here),C.answerSquare));
 assert.throws(()=>start(structuredClone(short),C.warn));
 assert.throws(()=>start(until(structuredClone(here),C.detour-1),C.fullAnswer));
 const interrupted=start(structuredClone(here),C.fullAnswer);
 interrupted.state.simulation.people[C.id].location=bakery;
 const missed=step(interrupted);
 for(const k of [C.directions,C.warning])assert.equal(knows(missed,C.id,k),undefined);
 const both=step(start(here,C.fullAnswer));
 assert.equal(knows(both,C.id,C.directions).at,knows(both,C.id,C.warning).at);
 assert.equal(knows(both,'player',C.observed),undefined);
 assert.throws(()=>start(structuredClone(both),C.fullAnswer));
 assert.equal(knows(until(short,C.detour),C.id,C.intention).value,'tent');
 const later=until(JSON.parse(JSON.stringify(both)),C.squareUntil+C.walk);
 assert.equal(knows(later,C.id,C.arrival).value,'delivery');
 assert.equal(knows(later,'player',C.observed),undefined);
 later.state.simulation.people.player.location=bakery;
 sync(later);
 assert.match(knows(later,'player',C.observed).value,/queue would have made me late/);
});
