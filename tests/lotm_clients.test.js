import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,run,wait,at,holds,save,hostOver,registry,ctx} from './lotm_helpers.js';
import {setSimulationProgram} from '../src/simulation.js';
import {LOTM_LOCATIONS as L} from '../src/book_world_lotm_ids.js';
import {INGREDIENT_BY_NAME} from '../src/book_world_lotm_bench.js';
import {setSeq7Loaded,seq7Loaded} from '../src/book_world_lotm_seq7.js';
import {validateLotmState} from '../src/book_world_lotm_state.js';
import {validateLotmEnvelope} from '../src/book_world_lotm_envelope.js';
import {LOTM_CLIENTS} from '../src/lotm_client_visits.js';
import {lotmNextStep,lotmFirstRows} from '../src/lotm_first_steps.js';

const ok=p=>{assert.ok(validateLotmState(p.state));assert.ok(validateLotmEnvelope(save(p)));return p;};
const pass=(p,m)=>{const to=p.state.clock+m;for(let i=0;p.state.clock<to&&i<60;i++)p=wait(p,to-p.state.clock);return p;};
const nextDay=p=>pass(p,1440-p.state.clock%1440);
const sleep=p=>{at(p,L.lodging);p=pass(run(p,'sleep'),120);return at(p,L.workroom);};
const view=p=>hostOver(p).host.view();
const desk=p=>view(p).clients,who=(p,id)=>desk(p).rows.find(r=>r.id===id);
const money=p=>p.external.money;
// Growing up takes seconds, so each kind of life is raised once and copied.
const raised=new Map(),copyOf=(key,raise)=>{if(!raised.has(key))raised.set(key,raise());return structuredClone(raised.get(key));};
const clown=(coins=0)=>copyOf('clown'+coins,()=>raiseClown(coins));
function raiseClown(coins){let p=run(fresh(coins),'report_in');for(const id of ['accept_allocation','ingest'])p=run(p,id);p=pass(run(p,'lesson'),5);
 const read=()=>{p=pass(run(p,'act_reading'),10);};read();read();p=sleep(p);read();read();read();p=run(p,'act_refusal');
 p=pass(run(run(p,'request_assessment'),'request_exam_seer'),60);p=sleep(run(p,'ingest_clown'));return nextDay(p);}
const act=(p,id)=>run(p,id.replace(/^book\.lotm\./,''));
const readFor=(p,id)=>pass(act(p,who(p,id).actions[0].id),10);
const answer=(p,id,key)=>act(p,who(p,id).actions.find(a=>a.id.endsWith('.'+key)).id);

test('no client comes before the second potion, and other lives never see a desk',()=>{
 assert.equal(desk(run(fresh(0),'report_in')),null);
 assert.equal(desk(fresh(0,'civil')),null);
});

test('a reading shows the sign first, then a choice with its cost; two people a day',()=>{
 let p=clown();assert.deepEqual(desk(p).rows.map(r=>r.id),['edda','bram']);
 assert.equal(who(p,'edda').saw,null);assert.equal(who(p,'edda').actions.length,1);
 p=readFor(p,'edda');const e=who(p,'edda');assert.match(e.saw,/fourth/);assert.equal(e.actions.length,3);assert.ok(e.actions.every(a=>a.cost));
 assert.equal(money(p),0,'reading alone pays nothing');
 p=answer(p,'edda','say');assert.equal(money(p),30);assert.equal(who(p,'edda'),undefined,'one question a day each');
 p=answer(readFor(p,'bram'),'bram','none');assert.equal(money(p),30,'no fee when you couldn\'t tell');
 assert.equal(desk(p).rows.length,0,'Mr. Pell has to wait for tomorrow');assert.match(desk(p).none,/come in 1 day/);
 p=nextDay(ok(p));assert.deepEqual(desk(p).rows.map(r=>r.id),['bram','pell'],'the two places go by turns');
 p=nextDay(p);assert.deepEqual(desk(p).rows.map(r=>r.id),['pell','edda'],'nobody is kept away by a person you ignore');
});

test('an answer is reported once, with its fee printed on the choice beforehand',()=>{
 const said=[],p=readFor(clown(),'edda'),{host,box}=hostOver(p,{logMessage:t=>said.push(t)});host.tick(0);
 assert.deepEqual(host.view().clients.rows.find(r=>r.id==='edda').actions.map(a=>a.cost.split('.')[0]),['30 pence','60 pence','No fee']);
 host.act('book.lotm.client.edda.e1.soft');host.tick(1);
 assert.equal(said.filter(t=>/straight from your desk/.test(t)).length,1);assert.equal(money(box.p),60);
});

test('a softened reading comes back days later, and she remembers it',()=>{
 let p=clown();p=answer(readFor(p,'edda'),'edda','soft');assert.equal(money(p),60);p=nextDay(nextDay(p));
 assert.match(who(p,'edda').ask,/^Edda wants you to know how fast the new machine goes/);assert.equal(who(p,'edda').back,false);
 p=nextDay(p);const back=who(p,'edda');assert.equal(back.back,true);assert.match(back.ask,/fourth payment/);assert.equal(back.actions.length,2);
 assert.deepEqual(lotmFirstRows(view(p)).filter(r=>/\.client\./.test(r.id)&&/Edda/.test(r.label)).map(r=>[r.label,r.detail]),[['See Edda Marsh','Came back about a reading']]);
 const paid=answer(structuredClone(p),'edda','pay');assert.equal(money(paid),0);
 assert.equal(who(nextDay(nextDay(ok(paid))),'edda').visit,'e2','she goes on with what she was asking');
 let gone=answer(structuredClone(p),'edda','stand');assert.equal(money(gone),60);for(let i=0;i<4;i++){gone=nextDay(gone);assert.equal(who(gone,'edda'),undefined);}
 const broke=structuredClone(p);broke.external.money=20;assert.equal(who(broke,'edda').actions.find(a=>a.id.endsWith('.pay')).eligible,false);
});

test('a sign you have read stays on the desk through a save, and state is checked',()=>{
 let p=readFor(clown(),'edda');p=ok(JSON.parse(JSON.stringify(p)));assert.match(who(p,'edda').saw,/fourth/);
 p=nextDay(p);assert.match(who(p,'edda').saw,/fourth/,'an unanswered sign waits');
 const bad=structuredClone(p.state);bad.actors.player.facts['book.lotm.client.edda.next']='nowhere';assert.throws(()=>validateLotmState(bad),/Edda Marsh/);
});

test('every choice in every visit runs, pays what it prints and leads somewhere',()=>{
 for(const c of LOTM_CLIENTS)for(const [id,v] of Object.entries(c.visits))for(const [key,o] of Object.entries(v.choices)){
  if(o.pence>0&&!v.reckoning)assert.match(o.cost,/./);
  if(o.pence<0)assert.match(o.cost,new RegExp(String(-o.pence)));
  if(!v.reckoning)assert.ok(c.visits[v.next]&&!c.visits[v.next].reckoning,`${c.id}.${id} goes on`);
  if(o.back)assert.ok(c.visits[o.back.id].reckoning);
  if(key==='none'&&!v.reckoning)assert.equal(o.pence,0);
 }
 const start=clown(5000);for(const key of ['say','soft','none']){let p=structuredClone(start);
  for(let day=0;day<7;day++){p=sleep(p);
   for(let i=0;i<2;i++){const r=desk(p).rows[0];if(!r)break;if(!r.back&&!r.saw)p=readFor(p,r.id);p=answer(p,r.id,who(p,r.id).back?(day%2?'pay':'stand'):key);}
   p=nextDay(ok(p));}
  assert.ok(money(p)>0);}
});

test('merit work is once a day, says when it comes back, and buys a Clown the recipe and one rare material',()=>{
 const was=seq7Loaded();setSeq7Loaded(true);
 try{
  let p=clown();for(let i=0;i<6;i++)p=pass(run(p,i%2?'act_clown_mimic':'act_clown_turn'),20);const store=q=>view(q).merit.store.map(r=>r.id);
  assert.deepEqual(store(p).slice(0,2),['fool_7_sheet','panther_fluid']);
  assert.ok(!store(run(fresh(0),'report_in')).includes('fool_7_sheet'),'a path that can\'t use it isn\'t shown it');
  p=pass(run(p,'merit_cold_room_watch'),60);assert.throws(()=>run(p,'merit_cold_room_watch'));
  assert.match(view(p).merit.missions.find(m=>m.id==='cold_room_watch').action.reasons[0],/Done for today\. Hale has another in \d+ h/);
  assert.match(lotmNextStep(view(p)).how,/costs 20 merit, and you have 2/);
  while(view(p).merit.balance<40){p=nextDay(p);p=pass(run(p,'merit_cold_room_watch'),60);}
  assert.equal(lotmNextStep(view(p)).control,'book.lotm.merit_buy_fool_7_sheet');
  p=run(p,'merit_buy_fool_7_sheet');assert.equal(view(p).goal.recipe,true);assert.throws(()=>run(p,'merit_buy_fool_7_sheet'));
  assert.throws(()=>run(at(structuredClone(p),L.docks),'bf_buy_fool_7'),'the broker can\'t sell it to you twice');
  p=run(at(p,L.workroom),'merit_buy_panther_fluid');assert.equal(holds(p,INGREDIENT_BY_NAME['Spinal fluid of an evil-stripe black panther'].key),1);
  const g=view(p).goal;assert.equal(g.forMerit.length,0);assert.equal(g.pence,3913+391*3+52);
  assert.match(lotmNextStep(view(p)).line,/rest of the Magician dose/);
  p.external.money=9000;p=at(ok(p),L.docks);for(const x of g.forMoney)p=run(p,`bf_ing_${x.slug}`);p=at(p,L.workroom);
  assert.equal(lotmNextStep(view(p)).control,'book.lotm.bf_start_fool_7');ok(run(p,'bf_start_fool_7'));
 }finally{setSeq7Loaded(was);}
});

// Plays the desk for some days with one answer to everything, and returns every visit in order.
function weeks(days,key,back='pay',start=clown(9000)){
 let p=start;const seen=[];
 for(let day=1;day<=days;day++){p=sleep(p);
  for(let i=0;i<2;i++){const r=desk(p).rows[0];if(!r)break;seen.push({day,...r});if(!r.back&&!r.saw)p=readFor(p,r.id);p=answer(p,r.id,r.back?back:key);}
  p=nextDay(ok(p));}
 return {p,seen};
}
test('someone you softened a reading for sends a person who has heard how it went',()=>{
 const {seen}=weeks(16,'soft'),sent=seen.filter(r=>r.kind==='sent');
 assert.deepEqual([...new Set(sent.map(r=>r.name))].sort(),['Joss Fenner','Miss Crewe','Mrs. Tolley']);
 assert.match(sent.find(r=>r.id==='edda').ask,/^Edda says you told her steam\./,'the last softened answer is the one they heard about');
 assert.equal(seen.some(r=>r.kind==='further'),false,'nobody was told the truth, so nobody asks what comes next');
});
test('someone you told the truth asks about the next step of the same trouble, and sends nobody',()=>{
 const {seen}=weeks(16,'say'),further=seen.filter(r=>r.kind==='further');
 assert.deepEqual(further.map(r=>r.name).sort(),['Bram Coyle','Edda Marsh','Mr. Pell']);
 assert.equal(seen.some(r=>r.kind==='sent'),false);
 assert.match(further.find(r=>r.id==='bram').ask,/Dr\. Lyle has written/);
});
test('a person who has nothing to go on from what you said is never shown an assembled visit',()=>{
 const {seen}=weeks(16,'none');assert.equal(seen.some(r=>r.kind==='sent'||r.kind==='further'),false);
});
test('when someone leaves for good the others mention it for a few days, and only then',()=>{
 let p=clown(9000);p=answer(readFor(p,'edda'),'edda','soft');for(let i=0;i<3;i++)p=nextDay(p);
 p=answer(p,'edda','stand');
 const asks=n=>{let q=p;for(let i=0;i<n;i++)q=nextDay(q);return desk(q).rows.map(r=>r.ask).join(' | ');};
 assert.doesNotMatch(asks(1),/Edda Marsh/);assert.match(asks(2),/Edda Marsh tells people she paid you for an answer and got a hint\./);
 assert.equal(asks(2).match(/Edda Marsh tells/g).length,1,'one person says it');assert.doesNotMatch(asks(5),/Edda Marsh/);
});
test('the small questions are asked once at the old pace, then only every five days',()=>{
 const {seen}=weeks(26,'soft'),edda=seen.filter(r=>r.id==='edda'&&!r.back),first=edda.findIndex(r=>r.kind==='again');
 assert.ok(first>0);const again=edda.slice(first);assert.ok(again.length>=1);
 for(let i=1;i<again.length;i++)assert.ok(again[i].day-again[i-1].day>=5);
 const once=edda.slice(0,first).map(r=>r.visit);assert.equal(new Set(once).size,once.length,'nothing repeats before that');
});

// A Clown with both merit goods, enough pence for the rest, standing in the workroom.
const shopper=()=>copyOf('shopper',raiseShopper);
function raiseShopper(){
 let p=clown();for(let i=0;i<6;i++)p=pass(run(p,i%2?'act_clown_mimic':'act_clown_turn'),20);
 while(view(p).merit.balance<40){p=nextDay(p);p=pass(run(p,'merit_cold_room_watch'),60);}
 p=run(run(p,'merit_buy_fool_7_sheet'),'merit_buy_panther_fluid');p.external.money=9000;return p;
}
const withSeq7=work=>{const was=seq7Loaded();setSeq7Loaded(true);try{work();}finally{setSeq7Loaded(was);}};
test('at the docks the guide buys each thing in turn, then sends you back to brew',()=>withSeq7(()=>{
 let p=shopper();assert.equal(lotmNextStep(view(p)).control,'lotm.move.docks');
 {const poor=structuredClone(p);poor.external.money=1472;const saving=lotmNextStep(view(poor));assert.equal(saving.id,'save');assert.match(saving.how,/pence from the broker at the docks, and you have 1,472\./,'while you save, it says who sells it');}
 p=at(p,L.docks);const need=view(p).goal.forMoney.length;
 for(let i=0;i<need;i++){const s=lotmNextStep(view(p));assert.match(s.control,/bf_ing_/);assert.match(s.how,/pence/);p=act(p,s.control);}
 assert.equal(lotmNextStep(view(p)).control,'lotm.move.workroom');
}));
test('an ingredient the broker has run out of is named, and never walked to',()=>withSeq7(()=>{
 const p=shopper(),[one]=view(p).goal.forMoney,left=q=>{const v=view(q);v.goal.forMoney=v.goal.forMoney.filter(x=>x.slug===one.slug).map(x=>({...x,stock:0}));v.goal.pence=one.pence;return lotmNextStep(v);};
 assert.notEqual(left(p).control,'lotm.move.docks');assert.match(left(p).how,/The broker has no true mist treant rhizome to sell\./);
 assert.match(left(at(p,L.docks)).how,/The broker has no true mist treant rhizome to sell\./);
}));
test('nothing is on the shopping list while the dose settles or once you hold it',()=>withSeq7(()=>{
 let p=at(shopper(),L.docks);for(const x of view(p).goal.forMoney)p=run(p,`bf_ing_${x.slug}`);
 p=run(at(p,L.workroom),'bf_start_fool_7');const clear=q=>{const g=view(q).goal;assert.deepEqual([g.forMerit,g.forMoney,g.pence],[[],[],0]);assert.doesNotMatch(lotmNextStep(view(q)).how,/costs [\d,]+ pence/);};
 clear(p);while(!view(p).goal.ready)p=pass(p,60);clear(p);p=run(p,'bf_collect_fool_7');assert.equal(view(p).goal.dose,true);clear(p);
 assert.match(lotmNextStep(view(p)).control,/drink_magician|move\.workroom/);
}));
test('two assignments queued in Release 1 are both paid, minute by minute, and a third waits for tomorrow',()=>{
 for(const [id,minutes,pay] of [['case_file_copy',30,1],['cold_room_watch',60,2]]){
  let p=nextDay(pass(run(clown(),'merit_case_file_copy'),30));const before=view(p).merit.balance,d=registry.simulation.commands.get(`book.lotm.merit_${id}`);
  const out=setSimulationProgram(p.state,registry,d.id,2,ctx(p,d.targetId),p.state.sequence);
  p={...p,state:out.state,external:out.external??p.external,gameplay:out.gameplay??p.gameplay};for(let i=0;i<minutes*2+5;i++)p=wait(p,1);
  assert.equal(p.state.simulation.programs.player.status,'complete');assert.equal(view(p).merit.balance-before,pay*2);
  assert.throws(()=>run(p,`merit_${id}`));
 }
});
test('an empty desk counts a complaint on its way as the next visit',()=>{
 // Edda alone, waiting five days for her small question, with a complaint due in two.
 let p=clown(9000);const f=p.state.actors.player.facts;for(const c of ['bram','pell'])f[`book.lotm.client.${c}.gone`]=true;
 f['book.lotm.client.edda.next']='w1';p=answer(readFor(p,'edda'),'edda','say');
 assert.match(desk(p).none,/Someone will come in 2 days\./);
 let days=0;while(!desk(p).rows.length){p=nextDay(p);days++;}
 assert.equal(days,2);assert.equal(who(p,'edda').back,true);
});
test('someone you settled a complaint with doesn’t open with how well it’s going',()=>{
 for(const c of LOTM_CLIENTS)for(const v of Object.values(c.visits))if(!v.kind)for(const [key,o] of Object.entries(v.choices)){
  const said=o.back&&c.visits[v.next]?.opens?.[key];if(said&&c.visits[o.back.id].since)assert.notEqual(c.visits[o.back.id].since,said);}
 let p=clown(9000);for(const c of ['bram','pell'])p.state.actors.player.facts[`book.lotm.client.${c}.gone`]=true;
 p=answer(readFor(p,'edda'),'edda','soft');
 assert.match(who(nextDay(p),'edda').ask,/how fast the new machine goes/,'she still has it the next day');
 for(let i=0;i<3;i++)p=nextDay(p);
 assert.equal(who(p,'edda').back,true);p=nextDay(answer(p,'edda','pay'));
 for(let i=0;i<4&&!who(p,'edda');i++)p=nextDay(p);
 assert.match(who(p,'edda').ask,/^The machine has gone back/);assert.doesNotMatch(who(p,'edda').ask,/how fast/);
});
