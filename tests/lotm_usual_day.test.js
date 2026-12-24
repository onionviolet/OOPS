import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,run,wait,hostOver,at,save,ctx} from './lotm_helpers.js';
import {LOTM_LOCATIONS as L} from '../src/book_world_lotm_ids.js';
import {validateLotmState} from '../src/book_world_lotm_state.js';
import {validateLotmEnvelope} from '../src/book_world_lotm_envelope.js';
import {harmState,setHarmState,restReading} from '../src/harm_state.js';
import {startRest} from '../src/book_world_lotm_harm.js';
import {clientsView} from '../src/lotm_clients.js';
import {awayBankDomain,configureAwayBank,spendAwayBank} from '../src/away_bank_domain.js';
import {encodeSaveFile,importSaveFile} from '../src/save_files.js';
import {Game_Time} from '../src/game_time.js';

const watch='merit_cold_room_watch',copy='merit_case_file_copy',errand='errand_evernight';
const hand=[watch,copy,errand,'walk_workroom_lodging',...Array(4).fill('sleep'),'walk_lodging_workroom'];
const full=id=>'book.lotm.'+id;
const pass=(p,n)=>{
 const end=p.state.clock+n;
 while(p.state.clock<end){const old=p.state.clock;p=wait(p,end-old);assert.ok(p.state.clock>old);}
 return p;
};
const nextDay=p=>pass(p,1440-p.state.clock%1440);
const sleep=p=>at(pass(run(at(p,L.lodging),'sleep'),120),L.workroom);
const desk=p=>clientsView(p.state,ctx(p).facts,id=>({id})).rows;
const seed=()=>run(run(run(fresh(),'report_in'),'accept_allocation'),'ingest');
const learned=new Map();
function clerk(raised=false){
 if(!learned.has(raised)){
  let p=seed();
  for(const [id,m] of [[watch,60],[copy,30],[errand,20]])p=pass(run(p,id),m);
  if(raised){
   p=pass(run(p,'lesson'),5);
   for(let i=0;i<5;i++){if(i===2)p=sleep(p);p=pass(run(p,'act_reading'),10);}
   p=run(p,'act_refusal');
   p=pass(run(run(p,'request_assessment'),'request_exam_seer'),60);
   p=sleep(run(p,'ingest_clown'));
  }
  learned.set(raised,nextDay(p));
 }
 return structuredClone(learned.get(raised));
}
const job=x=>x.box.p.state.simulation.jobs.find(j=>j.actorId==='player');
const program=x=>x.box.p.state.simulation.programs.player;
const press=(x,key='start')=>x.host.act('usual.'+key);
const advance=(x,n)=>{
 const before=x.box.p.state.clock;
 x.box.p=pass(x.box.p,n);
 x.host.tick(x.box.p.state.clock-before);
 x.host.continueDay();
};
const finish=x=>advance(x,job(x).due-x.box.p.state.clock);
const reload=x=>{
 const {p,harm}=JSON.parse(JSON.stringify({p:x.box.p,harm:harmState()}));
 assert.ok(validateLotmState(p.state));assert.ok(validateLotmEnvelope(save(p)));
 setHarmState(harm);
 let restoring=true;
 const y=hostOver(p,{restoring:()=>restoring});
 y.host.restoreSleep();restoring=false;
 assert.equal(y.box.sleeping,x.box.sleeping);
 return y;
};
function seeVisitors(x){
 const visits=[];
 while(desk(x.box.p).length){
  const c=desk(x.box.p)[0],a=c.actions[0];
  visits.push([c.id,c.visit,a.id]);
  x.host.act(a.id);if(job(x))finish(x);
  assert.ok(visits.length<=4);
 }
 return visits;
}
test.afterEach(()=>setHarmState(null));

test('old saves learn only finished work, remember order, removals and sleep',()=>{
 let x=hostOver(seed());
 assert.ok(!x.host.view().usual);assert.throws(()=>press(x));
 x.host.act(full(errand));assert.ok(!x.host.view().usual);
 finish(x);assert.deepEqual(x.host.view().usual.order,['errand']);
 assert.throws(()=>press(x,'toggle.watch'));
 x=reload(hostOver(clerk()));
 assert.deepEqual(x.host.view().usual.order,['watch','copy','errand']);
 press(x,'toggle.copy');press(x,'up.errand');press(x,'less');
 x=reload(x);
 assert.deepEqual(x.host.view().usual.order,['errand','watch']);
 press(x);
 for(const id of [errand,watch,hand[3],'sleep','sleep','sleep',hand.at(-1)]){
  assert.equal(job(x).commandId,full(id));finish(x);
 }
 assert.ok(!job(x));assert.equal(x.host.view().usual.sleeps,3);
});

test('ten real days by hand and on repeat match at every step, including mid-job reloads and every visitor',()=>{
 function play(auto){
  setHarmState(null);
  let x=hostOver(clerk(true));
  startRest(x.box.p.state);
  const days=[];
  for(let d=0;d<10;d++){
   const visits=seeVisitors(x),steps=[];
   if(auto)press(x);
   for(const id of hand){
    if(!auto){
     if(id.startsWith('walk_'))x.host.move('lotm.move.'+(id===hand[3]?'lodging':'workroom'));
     else x.host.act(full(id));
    }
    assert.equal(job(x)?.commandId,full(id),JSON.stringify(program(x)));
    if(auto){advance(x,1);x=reload(x);}
    finish(x);
    const {state,external,gameplay}=x.box.p;
    const {clock,actors,simulation:s}=state;
    steps.push(structuredClone({clock,money:external.money,skills:gameplay.player.skills,resources:actors.player.resources,
     completed:actors.player.completed,powers:s.powers.player,energy:s.energies.player,notes:s.knowledge.player,
     rest:restReading({expansion:state,harm:harmState()})}));
   }
   assert.ok(!job(x));assert.equal(x.box.p.state.simulation.people.player.location,L.workroom);
   days.push({visits,steps});
   if(d<9)advance(x,1440-x.box.p.state.clock%1440);
  }
  return days;
 }
 const manual=play(false),auto=play(true);
 assert.deepEqual(auto,manual);
 assert.ok(manual.flatMap(d=>d.visits).length>0);
 console.log('Ten days, chore presses',hand.length*10,10,'desk presses',manual.flatMap(d=>d.visits).length);
});

test('a visitor now or at the next day boundary blocks work without deciding anything',()=>{
 const x=hostOver(clerk(true)),before=desk(x.box.p);
 press(x);assert.match(program(x).reason,/desk/);assert.deepEqual(desk(x.box.p),before);
 seeVisitors(x);
 x.host.move('lotm.move.lodging');finish(x);
 x.host.act(full('sleep'));finish(x);
 x.host.move('lotm.move.workroom');finish(x);
 advance(x,1440-x.box.p.state.clock%1440-60);press(x,'resume');
 assert.match(program(x).reason,/due/);assert.ok(!job(x));
 advance(x,60);assert.ok(!job(x));assert.ok(desk(x.box.p).length);
 seeVisitors(x);press(x,'resume');assert.equal(job(x).commandId,full(watch));
});

test('no second payment on retry, drop or manual detour',()=>{
 let x=hostOver(clerk());
 press(x);assert.throws(()=>press(x));advance(x,5);
 x.host.cancel(job(x).id);x=reload(x);assert.equal(program(x).status,'paused');
 press(x,'resume');finish(x);
 assert.equal(job(x).commandId,full(copy));press(x,'drop');finish(x);assert.ok(!job(x));
 // What was already done today is passed over, not asked about.
 assert.match(x.host.view().usual.summary,/^Errand, then .* Already done today: watch, copy\.$/);
 press(x);assert.equal(job(x).commandId,full(errand));assert.ok(validateLotmState(x.box.p.state));
 press(x,'drop');
 assert.equal(x.box.p.state.actors.player.completed[full(watch)],2);
});

test('stops before danger, decisions, depleted stamina, short funds, expiring duties and missing support',()=>{
 for(const [change,pattern] of [
  [(p,c)=>{c.vitals.player.health=0;},/danger/i],
  [(p,c)=>{c.vitals.player.stamina=0;},/strength/i],
  [p=>{p.state.simulation.events.choice={actorId:'player',mode:'decision',status:'open',discoveredBy:['player']};},/answer/i],
  [p=>{p.state.simulation.people['book.lotm.supervisor'].location=L.docks;},/watch/i],
  [(p,c,d)=>{d.push({open:true,shutsIn:60});},/promise/i],
  [(p,c,d)=>{d.push({standing:true,status:'due',policy:'pay_on_time',amount:p.external.money+1,shutsIn:59});},/money/i]
 ]){
  const p=clerk(),c=structuredClone(ctx(p)),duties=[];
  change(p,c,duties);
  const x=hostOver(p,{context:()=>c,duties:()=>({items:duties})});
  press(x);assert.equal(program(x).status,'paused');assert.match(program(x).reason,pattern);assert.ok(!job(x));
 }
});

test('the save between settlement and the next host tick cannot pay twice',()=>{
 let x=hostOver(clerk());press(x);
 x.box.p=pass(x.box.p,60);x=reload(x);
 assert.equal(program(x).commandId,full(copy));assert.ok(!job(x));
 x.host.continueDay();x.host.continueDay();
 assert.equal(job(x).commandId,full(copy));
 assert.equal(x.box.p.state.actors.player.completed[full(watch)],2);
});

test('a decision mid-watch pauses the list even if the job later finishes',()=>{
 const x=hostOver(clerk());press(x);advance(x,5);
 x.box.p.state.simulation.events.choice={actorId:'player',mode:'decision',status:'open',discoveredBy:['player']};
 x.host.tick(0);x.host.continueDay();assert.match(program(x).reason,/answer/);
 delete x.box.p.state.simulation.events.choice;
 finish(x);assert.ok(!job(x));press(x,'resume');assert.equal(job(x).commandId,full(copy));
});

test('a bank spend stops at a pause and leaves the rest banked',async()=>{
 const x=hostOver(clerk()),duties=[];
 const y=hostOver(x.box.p,{duties:()=>({items:duties})});
 press(y);
 configureAwayBank({root:()=>y.box.p.state,persist:fn=>fn(),fastForward:async(n,o)=>{
  duties.push({open:true,shutsIn:20});
  if(o.continueWhile())finish(y);
  assert.ok(!o.continueWhile());
 }});
 awayBankDomain.load({schema:1,bankedMinutes:200,remainderMs:0});
 assert.equal((await spendAwayBank('all')).consumed,60);
 assert.equal(awayBankDomain.save().bankedMinutes,140);
 assert.equal(program(y).status,'paused');
});

test('export and import a sleeping routine and refuse a substituted command',async()=>{
 let x=hostOver(clerk());press(x);
 for(let i=0;i<4;i++)finish(x);
 advance(x,6);assert.ok(x.box.sleeping);
 const p=x.box.p,storage={setItem(k,v){this.value=v;}};
 const envelope={'game version':'v0.5.5.30','current time':new Game_Time({year:999,month:4,day:1,hour:8,minute:0}),character:{name:'Hero',money:p.external.money,xp:{total_xp:0},inventory:{},equipment:{}},
  skills:{Literacy:{total_xp:0}},locations:{},activities:{},dialogues:{},traders:{},enemy_killcount:{},...save(p),harm:harmState()};
 await importSaveFile(encodeSaveFile(JSON.stringify(envelope)),{currentVersion:'v0.5.5.30',storage,key:'test',preflight:validateLotmEnvelope});
 p.state=JSON.parse(storage.value).expansion;x=reload(x);finish(x);
 assert.equal(job(x).commandId,full('sleep'));
 program(x).route[1]=full('client.bram.b1.say');
 assert.throws(()=>validateLotmState(x.box.p.state));
});

test('workroom controls edit and start, then keep resume and drop beside the reason',async()=>{
 const {createDom}=await import('../scripts/headless/dom.mjs');
 const dom=createDom();dom.loadHTML('<html><body><div id="home"></div></body></html>');
 globalThis.document=dom.document;
 globalThis.MutationObserver??=class{observe(){}disconnect(){}};
 globalThis.IntersectionObserver??=class{observe(){}disconnect(){}};
 const {createLotmPanel}=await import('../src/book_world_lotm_ui.js');
 const x=hostOver(clerk(true)),{host}=x,home=document.getElementById('home');
 const ui=createLotmPanel({read:()=>host.view(),act:host.act,cancel:host.cancel,home,readOwed:()=>null});
 ui.render();
 const find=id=>home.querySelector('[data-lotm="'+id+'"]');
 assert.ok(find(full(watch)));assert.ok(find(full(errand)));
 const box=()=>home.querySelector('[data-lotm-usual]');
 // People come first: no day is offered while somebody waits at the desk.
 assert.ok(!find('usual.start'));
 seeVisitors(x);ui.render();
 assert.ok(!box().closest('[data-tab-off]'));
 assert.match(box().textContent,/Watch, copy, errand, then 8 h of sleep at home\. About 9 h 54 min\./);
 const deskBox=home.querySelector('[data-lotm-clients]');
 assert.ok(deskBox.compareDocumentPosition(box())&4,'the desk stands above the routine');
 box().querySelector('details').open=true;
 find('usual.less').click();assert.match(box().textContent,/6 h of sleep/);
 find('usual.up.errand').click();assert.match(box().textContent,/Watch, errand, copy/);
 find('usual.start').click();
 assert.match(box().textContent,/Now: watch\. Next: errand, copy, then 6 h of sleep at home\./);
 assert.equal(find('usual.drop').textContent,'Stop after this');
 finish(x);host.cancel(job(x).id);ui.render();
 assert.match(box().textContent,/Still to do: errand, copy/);
 assert.equal(find('usual.resume').textContent,'Carry on');assert.equal(find('usual.drop').textContent,'Drop the rest');
 find('usual.drop').click();assert.ok(find('usual.start'));
 assert.ok(find(full(watch)));assert.ok(find(full(errand)));
});

test('a stop for a visitor clears once the visitor has gone',()=>{
 const x=hostOver(clerk(true));press(x);
 assert.match(x.host.view().usual.reason,/at your desk/);
 seeVisitors(x);assert.match(x.host.view().usual.reason,/desk is clear/i);
 press(x,'resume');assert.equal(job(x).commandId,full(watch));
});

test('an open file for Hale says so where the button would be, and nothing is offered mid-job',()=>{
 let x=hostOver(clerk());
 x.host.act(full('copy_file.entrust'));assert.ok(!x.host.view().usual,'not offered while working');
 for(let i=0;i<20;i++)x.box.p=wait(x.box.p,1);x=reload(x);assert.ok(!job(x));
 const u=x.host.view().usual;
 assert.match(u.blocked,/file for Hale/);assert.match(u.blocked,/Work & merit/);
 assert.throws(()=>press(x),/file for Hale/);
});

test('a refused press is answered beside the button',async()=>{
 const {createLotmPanel}=await import('../src/book_world_lotm_ui.js');
 const x=hostOver(clerk()),home=document.createElement('div');document.body.append(home);
 const act=id=>{if(id==='usual.start')throw Error('The office is shut.');return x.host.act(id);};
 const ui=createLotmPanel({read:()=>x.host.view(),act,cancel:x.host.cancel,home,readOwed:()=>null});ui.render();
 home.querySelector('[data-lotm="usual.start"]').click();
 assert.match(home.querySelector('[data-lotm-usual]').textContent,/The office is shut\./);
});

test('a stopped day no longer lists a job finished by hand since',()=>{
 const x=hostOver(clerk());press(x);x.host.cancel(job(x).id);
 assert.match(x.host.view().usual.summary,/watch, copy, errand/);
 x.host.act(full(copy));finish(x);
 assert.match(x.host.view().usual.summary,/^Still to do: watch, errand,/);
 press(x,'resume');finish(x);assert.equal(job(x).commandId,full(errand));
});

test('walking back by hand during a stop finishes the trip without scheduling another walk',()=>{
 let tired=false;
 const x=hostOver(clerk(),{context:()=>{
  const c=structuredClone(ctx(x.box.p));if(tired)c.vitals.player.stamina=0;return c;
 }});
 press(x);
 for(let i=0;i<7;i++)finish(x);
 tired=true;finish(x);
 assert.match(program(x).reason,/strength/);
 tired=false;
 x.host.move('lotm.move.workroom');const y=reload(x);finish(y);
 assert.ok(!program(y));assert.ok(!job(y));
});
