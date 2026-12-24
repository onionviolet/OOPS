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
  if(!v.reckoning)assert.ok(v.resume?v.next===null:c.visits[v.next]&&!c.visits[v.next].reckoning,`${c.id}.${id} goes on`);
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
 // The fog reading waits for Bram's return, so Lyle's letter comes a day later.
 const {seen}=weeks(19,'say'),further=seen.filter(r=>r.kind==='further');
 assert.deepEqual(seen.filter(r=>r.id==='bram'&&['r6','u1','t1'].includes(r.visit)).map(r=>[r.day,r.visit]),
  [[16,'r6'],[18,'u1'],[19,'t1']]);
 assert.deepEqual(further.map(r=>r.name).sort(),['Bram Coyle','Edda Marsh','Mr. Pell']);
 assert.equal(seen.some(r=>r.kind==='sent'),false);
 assert.match(further.find(r=>r.id==='bram').ask,/Dr\. Lyle has written/);
});
test('a person who has nothing to go on from what you said is never shown an assembled visit',()=>{
 const {seen}=weeks(16,'none');
 for(const [id,key] of [['bram','b6'],['edda','e7']]){
  const visits=seen.filter(r=>r.id===id).map(r=>r.visit);
  assert.equal(visits.filter(v=>v===key).length,1);
  assert.ok(visits.indexOf(key)<visits.indexOf('u1'));
 }
 assert.equal(seen.some(r=>r.kind==='sent'||r.kind==='further'),false);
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
 f['book.lotm.client.edda.next']='w1';f['book.lotm.client.edda.told.e7']='none';p=answer(readFor(p,'edda'),'edda','say');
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

const reload=p=>ok(JSON.parse(JSON.stringify(p)));
const laterDesk=(place,doctor='say')=>{
 const p=clown(500),f=p.state.actors.player.facts;
 for(const [id,letter] of [['bram','b'],['edda','e']]){
  const prefix='book.lotm.client.'+id+'.';
  f[prefix+'next']=place==='b5'?letter+'5':place;
  for(let i=1;i<=(place==='b5'?4:5);i++)f[prefix+'told.'+letter+i]=i===1?'soft':'say';
 }
 f['book.lotm.client.bram.told.b2']=doctor;
 return reload(p);
};
for(const place of ['b5','f1','t1','u1','u2','w1','w2']){
 test('Release 2 desk at '+place+' asks each new question once and resumes where it left off',()=>{
  let p=laterDesk(place);
  if(place==='b5'){
   for(const id of ['edda','bram'])p=answer(readFor(p,id),id,'none');
   p=nextDay(p);
  }
  const seen={bram:[],edda:[]};
  const keptStreets=p.state.actors.player.facts['book.lotm.client.bram.told.b5']!=='say';
  for(let day=0;day<9;day++){
   for(const r of desk(p).rows){
    if(!seen[r.id])continue;
    seen[r.id].push(r.visit);
    if(seen[r.id].length===1)assert.equal(r.visit,r.id==='bram'?'b6':'e7');
    p=answer(readFor(p,r.id),r.id,'none');
   }
   p=nextDay(sleep(reload(p)));
  }
  for(const [id,question] of [['bram','b6'],['edda','e7']]){
   assert.equal(seen[id].filter(v=>v===question).length,1);
   const expected=id==='bram'&&keptStreets?[question,'b7']:[question];
   assert.deepEqual(seen[id].slice(0,expected.length+1),[...expected,place==='b5'?'f1':place]);
   if(id==='bram')assert.equal(seen[id].filter(v=>v==='b7').length,Number(keptStreets));
  }
 });
}

test('an older reading already started or read finishes before a new question',()=>{
 let p=laterDesk('u1');
 const key='book.lotm.client.edda.told.e7';
 // Start the unchanged weather job, then restore the facts available in Release 2.
 p.state.actors.player.facts[key]='none';
 p=pass(run(p,'client.edda.u1.read'),5);
 delete p.state.actors.player.facts[key];
 p=reload(p);
 assert.equal(who(p,'edda').visit,'u1');
 p=reload(pass(p,5));
 assert.match(who(p,'edda').saw,/Grey/);
 p=answer(p,'edda','none');
 assert.equal(who(nextDay(nextDay(reload(p))),'edda').visit,'e7');
});

test('the doctor Bram saw changes his opening, even before a late second opinion',()=>{
 assert.match(who(laterDesk('w2','none'),'bram').ask,/Dr. Lyle/);
 assert.doesNotMatch(who(laterDesk('u1'),'bram').ask,/Dr. Lyle/);
 const p=laterDesk('f1','soft'),f=p.state.actors.player.facts;
 f['book.lotm.client.bram.back.r2']=true;
 assert.match(who(p,'bram').ask,/Dr. Lyle/);
 f['book.lotm.client.bram.back.r2']=false;
 assert.doesNotMatch(who(p,'bram').ask,/Dr. Lyle/);
});

for(const [id,question,key,days,words] of [
 ['bram','b6','say',4,/said it.d hurt/],['bram','b6','soft',3,/said I.d be glad after/],['edda','e7','say',4,/Glad to do it, you said/]
])test(id+' remembers '+key+' after a saved reading and collects just one refund',()=>{
 let p=laterDesk('w1');
 for(const other of LOTM_CLIENTS)if(other.id!==id)p.state.actors.player.facts['book.lotm.client.'+other.id+'.gone']=true;
 p=reload(pass(run(p,'client.'+id+'.'+question+'.read'),5));
 assert.equal(who(p,id).saw,null);
 p=pass(p,5);
 const sign=who(p,id).saw;
 assert.match(sign,id==='bram'?/rail.*stairs/:/loaf.*feet/);
 p=reload(p);
 assert.equal(who(p,id).saw,sign);
 assert.equal(who(p,id).actions.length,3);
 p=answer(p,id,key);assert.equal(money(p),560);
 for(let i=1;i<days;i++){p=nextDay(p);assert.equal(who(p,id),undefined);}
 p=reload(nextDay(p));const back=who(p,id);
 assert.ok(back.back);assert.match(back.ask,words);
 p=reload(answer(p,id,'pay'));assert.equal(money(p),500);
 assert.throws(()=>run(p,'client.'+id+'.'+back.visit+'.pay'));
 assert.equal(who(nextDay(p),id),undefined);
 assert.equal(money(p),500);
});

test('ten days away leave two places, with each person’s oldest debt first',()=>{
 let p=laterDesk('b5');
 for(const id of ['edda','bram'])p=answer(readFor(p,id),id,'say');
 p=nextDay(sleep(p));
 p=answer(readFor(p,'bram'),'bram','soft');
 p=nextDay(sleep(p));
 p=answer(readFor(p,'edda'),'edda','say');
 const start=p.state.clock;
 p=reload(pass(p,14400));
 assert.equal(p.state.clock,start+14400);
 const paid={bram:[],edda:[]};
 for(let i=0;i<4;i++){
  const rows=desk(p).rows;
  assert.ok(rows.length<=2);
  if(!i)assert.equal(rows.length,2);
  for(const r of rows){
   if(r.back){paid[r.id].push(r.visit);p=reload(answer(p,r.id,'pay'));}
   else p=answer(readFor(p,r.id),r.id,'none');
  }
  assert.equal(desk(p).rows.length,0);
  p=nextDay(sleep(p));
 }
 assert.deepEqual(paid,{bram:['r5','r6b'],edda:['r5','r7']});
 assert.equal(money(p),500);
});

test('an unanswered sign waits ahead of an old complaint, which still comes before the next question',()=>{
 let p=laterDesk('b5');
 p=answer(readFor(p,'edda'),'edda','say');
 p=nextDay(nextDay(p));
 p=readFor(p,'edda');
 // The fourth day brings the complaint due, even though it is the
 // other two clients' turn. An unanswered reading keeps her place.
 p=reload(nextDay(nextDay(p)));
 assert.match(who(p,'edda').saw,/loaf/);
 p=answer(p,'edda','soft');assert.equal(money(p),600);
 p=reload(nextDay(p));
 assert.equal(who(p,'edda').visit,'r5');
 p=reload(answer(p,'edda','pay'));assert.equal(money(p),540);
 assert.equal(who(nextDay(p),'edda').visit,'f1');
});

test('Mr. Pell remembers his first letter when he asks about Miss Avery again',()=>{
 for(const [key,words] of [['say',/letter opener/],['soft',/opened/],['none',/postman/]]){
  let p=clown(500);
  const f=p.state.actors.player.facts;
  f['book.lotm.client.pell.next']='u1';
  f['book.lotm.client.edda.gone']=true;
  const first=who(p,'pell').ask;
  p=answer(readFor(p,'pell'),'pell',key);
  // Resume on the next letter, with the previous answer intact.
  p.state.actors.player.facts['book.lotm.client.pell.next']='w1';
  p.state.actors.player.facts['book.lotm.client.pell.back.ru']=false;
  p.state.clock+=6*1440;
  const again=who(reload(p),'pell');
  assert.notEqual(again.ask,first);
  assert.match(again.ask,/Miss Avery/);
  assert.match(again.ask,words);
 }
});

const bramKey='book.lotm.client.bram.';
function beforeOffer(place,lung){
 const p=laterDesk(place),f=p.state.actors.player.facts;
 f[bramKey+'told.b5']='soft';
 if(lung)f[bramKey+'told.b6']=lung;
 return reload(p);
}
test('a save past the lung question gets the offer once and keeps its place',()=>{
 for(const place of ['f1','t1','u1','u2','w1','w2']){
  let p=beforeOffer(place,'none');
  assert.equal(who(p,'bram').visit,'b7',place);
  p=reload(answer(readFor(p,'bram'),'bram','none'));
  assert.equal(money(p),500);
  assert.equal(p.state.actors.player.facts[bramKey+'next'],place);
  // Project the old cursor once every visit is due. The away test below runs the clock.
  p.state.clock+=10*1440;
  assert.equal(who(reload(p),'bram').visit,place);
 }
});
test('the offer waits for an older reading even across a reload',()=>{
 let p=beforeOffer('u1','none');
 const key=bramKey+'told.b7';
 p.state.actors.player.facts[key]='none';
 p=pass(run(p,'client.bram.u1.read'),5);
 delete p.state.actors.player.facts[key];
 p=reload(pass(reload(p),5));
 assert.match(who(p,'bram').saw,/ring round/);
 p=answer(p,'bram','none');
 assert.equal(who(pass(p,4*1440),'bram').visit,'b7');
});
test('Bram cannot inspect for the company that took his streets',()=>{
 let p=laterDesk('b5');
 p=answer(readFor(p,'bram'),'bram','say');
 p=nextDay(p);
 p=answer(readFor(p,'bram'),'bram','none');
 p=pass(p,2*1440);
 assert.match(who(p,'bram').ask,/streets off me/);
 p=reload(answer(p,'bram','pay'));
 assert.equal(who(pass(p,10*1440),'bram').visit,'f1');
});
for(const lung of ['say','soft','none'])test('the inspector offer after the lung answer '+lung,()=>{
 let p=beforeOffer('w1');
 const f=p.state.actors.player.facts;
 f['book.lotm.client.edda.gone']=f['book.lotm.client.pell.gone']=true;
 p=answer(readFor(p,'bram'),'bram',lung);
 if(lung!=='none'){
  p=reload(pass(p,10*1440));
  assert.equal(who(p,'bram').visit,lung==='say'?'r6':'r6b');
  p=reload(answer(p,'bram','pay'));
 }
 for(let day=1;day<4;day++){p=nextDay(p);assert.equal(who(p,'bram'),undefined);}
 p=nextDay(p);
 const row=who(p,'bram');
 assert.equal(row.visit,'b7');
 assert.match(row.ask,/inspector/);
 assert.match(row.ask,{say:/drained Bram's lung/,soft:/^Bram has a letter/,none:/more than a little/}[lung]);
 p=reload(pass(run(p,'client.bram.b7.read'),5));
 assert.equal(who(p,'bram').saw,null);
 p=reload(pass(p,5));
 const sign=who(p,'bram');
 assert.match(sign.saw,/ladder/);
 assert.match(sign.saw,/friend's name.*fine/);
 assert.deepEqual(sign.actions.map(a=>a.pence),[60,60,0]);
 for(const key of ['say','soft','none']){
  let q=reload(answer(structuredClone(p),'bram',key));
  const paid=key!=='none';
  assert.equal(money(q),paid?560:500);
  if(!paid){
   assert.equal(q.state.actors.player.facts[bramKey+'told.b7'],'none');
   assert.equal(who(pass(q,5*1440),'bram').visit,'w1');
   continue;
  }
  if(lung==='none'){
   const at=q.state.clock;
   q=reload(pass(q,10*1440));
   assert.equal(q.state.clock,at+10*1440);
  }else{
   q=pass(q,3*1440);
   assert.equal(who(q,'bram'),undefined);
   q=reload(nextDay(q));
  }
  const back=who(q,'bram');
  assert.equal(back.who,key==='soft'?'lamp inspector':'lamplighter');
  assert.equal(back.visit,key==='say'?'r7':'r7b');
  assert.match(back.ask,key==='say'?/said.*fine.*ladder/:/said.*ladder.*oldest friend/);
  const gone=reload(answer(structuredClone(q),'bram','stand'));
  assert.equal(gone.state.actors.player.facts[bramKey+'gone'],true);
  // Two days on, somebody else mentions him in the job he now holds.
  let later=reload(gone);delete later.state.actors.player.facts['book.lotm.client.edda.gone'];
  later.state.clock+=2*1440;
  assert.match(who(later,'edda').ask,key==='soft'?/inspects every lamp/:/lights the lamp by your door last/);
  q=reload(answer(q,'bram','pay'));
  assert.equal(money(q),500);
  assert.throws(()=>run(q,'client.bram.'+back.visit+'.pay'));
  q.state.clock+=5*1440;
  const resumed=who(q,'bram');
  assert.equal(resumed.visit,'w1');
  assert.equal(resumed.who,back.who);
  if(key==='soft')assert.match(resumed.ask,/oil for/);
 }
});

test('a settling potion occupies the bench only and still needs a hand to bottle it',()=>withSeq7(()=>{
 let p=at(shopper(),L.docks);
 for(const x of view(p).goal.forMoney)p=run(p,'bf_ing_'+x.slug);
 p=nextDay(sleep(at(p,L.workroom)));
 while(desk(p).rows.length){
  const a=desk(p).rows[0].actions[0];
  p=act(p,a.id);if(p.state.simulation.jobs.length)p=pass(p,10);
 }
 const x=hostOver(run(p,'bf_start_fool_7'));
 assert.throws(()=>x.host.act('book.lotm.bf_collect_fool_7'));
 x.host.act('usual.start');
 assert.equal(x.box.p.state.simulation.jobs[0]?.commandId,'book.lotm.merit_cold_room_watch');
 x.box.p=pass(x.box.p,60);x.host.tick(60);
 assert.equal(x.host.view().goal.dose,false);
 assert.ok(x.host.view().goal.brewing);
}));

const replies=['say','soft','none'];
const small=new Set(['u1','u2','w1','w2','ru']);
for(const [policy,minimum,quiet] of [['say',29,[19]],['soft',27,[16,19]],['none',18,[15,19,20]],['mixed',27,[]]]){
 test('returning clients: twenty days of '+policy+' answers',()=>{
  let p=clown(500),stakes=0;
  const openings=new Set();
  for(let day=1;day<=20;day++){
   const rows=desk(p).rows;
   assert.ok(rows.length<=2);
   if(!rows.length)assert.ok(quiet.includes(day),'new empty day '+day);
   for(const r of rows){
    const key=r.name+' '+r.ask;
    assert.ok(!openings.has(key),key);
    openings.add(key);
    if(!small.has(r.visit))stakes++;
    if(!r.back)p=readFor(p,r.id);
    p=answer(p,r.id,r.back?'pay':policy==='mixed'?replies[day%3]:policy);
   }
   p=nextDay(sleep(p));
  }
  assert.ok(stakes>=minimum,stakes+' visits with stakes');
 });
}

// Old saves kept the first answer and totals for each later choice, but no order across choices.
function oneClient(id,place){
 const p=clown(500),f=p.state.actors.player.facts;
 for(const c of LOTM_CLIENTS)if(c.id!==id)f['book.lotm.client.'+c.id+'.gone']=true;
 f['book.lotm.client.'+id+'.next']=place;
 f['book.lotm.client.edda.told.e7']='none';
 f[bramKey+'told.b6']=f[bramKey+'told.b7']='none';
 return p;
}
const cases=[
 ['edda',1,[/wet sheets/,/stove/,/window/]],
 ['edda',2,[/sleeves/,/patient/,/church/]],
 ['bram',1,[/every star/,/rings/,/river/]],
 ['bram',2,[/the gloves I bought/,/too blue/i,/kettle/]],
 ['pell',1,[/for bills/,/opened/,/side of the street/]],
 ['pell',2,[/dictionary/,/sevens/,/Friday/]]
];
for(const [id,n,words] of cases)test('returning clients: '+id+' question '+n+' follows the latest answer through reload',()=>{
 const base='book.lotm.client.'+id+'.',u='u'+n,w='w'+n;
 const first=who(oneClient(id,u),id).ask;
 const check=(row,i)=>{
  assert.notEqual(row.ask,first);
  assert.match(row.ask,words[i]);
  if(i===2)assert.doesNotMatch(row.ask,/you saw|you said|you told/i);
 };
 for(const [i,prior] of replies.entries()){
  let p=oneClient(id,w);
  const f=p.state.actors.player.facts;
  f[base+'told.'+u]=prior;
  if(n===1&&prior==='say')f[base+'back.ru']=false;
  const second=who(reload(p),id);
  check(second,i);
  p=reload(pass(run(p,'client.'+id+'.'+w+'.read'),5));
  p=reload(pass(p,5));
  assert.equal(who(p,id).ask,second.ask);
  assert.ok(who(p,id).saw);
  for(const [j,latest] of replies.entries()){
   let q=reload(answer(structuredClone(p),id,latest));
   // Skip over the other topic. Its answer displaced the shared last reply.
   const facts=q.state.actors.player.facts;
   facts[base+'next']=w;
   facts[base+'did']='w'+(3-n)+'.none';
   if(n===1&&latest==='say')facts[base+'back.ru']=false;
   q.state.clock+=10*1440;
   // Even when there is an older, different reply in the totals, the
   // most recent one is known after answering on this version.
   q.state.actors.player.completed[base+w+'.'+replies[(j+1)%3]]=1;
   const later=who(reload(q),id);
   check(later,j);
   if(j!==i)assert.notEqual(later.ask,second.ask);
   // Without that new fact a single recorded choice is still unambiguous.
   delete facts[base+'told.'+w];
   delete q.state.actors.player.completed[base+w+'.'+replies[(j+1)%3]];
   const third=who(reload(q),id);
   check(third,j);
   // The same answer twice running still isn't met with the same words.
   assert.notEqual(third.ask,second.ask);
  }
 }
});
test('returning clients: older mixed replies do not identify a last answer',()=>{
 for(const [id,n,words] of cases){
  const p=oneClient(id,'w'+n),base='book.lotm.client.'+id+'.';
  p.state.actors.player.facts[base+'told.u'+n]='say';
  for(const key of ['soft','none'])p.state.actors.player.completed[base+'w'+n+'.'+key]=1;
  const row=who(reload(p),id);
  assert.ok(row.ask);
  for(const word of words)assert.doesNotMatch(row.ask,word);
  assert.doesNotMatch(row.ask,/you saw|you said|you told/i);
 }
});
test('returning clients: a second broken promise brings different words',()=>{
 for(const id of ['edda','bram','pell']){
  let p=oneClient(id,'w1');
  p=answer(readFor(p,id),id,'say');
  p=nextDay(nextDay(reload(p)));
  const first=who(p,id);
  assert.equal(first.visit,'ru');
  p=answer(p,id,'pay');
  for(let n=2;n<=3;n++){
   p.state.actors.player.facts['book.lotm.client.'+id+'.next']='w1';
   p=pass(sleep(p),5*1440);
   p=answer(readFor(p,id),id,'say');
   p=nextDay(nextDay(reload(p)));
   const repeat=who(p,id);
   assert.equal(repeat.visit,'ru');
   assert.notEqual(repeat.ask,first.ask);
   assert.match(repeat.ask,n===2?/twice/:/three times/);
   p=answer(p,id,'pay');
  }
 }
});
test('returning clients: no fog visit before Bram calls up from the street',()=>{
 for(const place of ['u1','w1']){
  let p=oneClient('bram',place);
  delete p.state.actors.player.facts[bramKey+'told.b6'];
  p=reload(answer(readFor(p,'bram'),'bram','say'));
  p=nextDay(nextDay(p));
  assert.equal(who(p,'bram'),undefined);
  assert.match(desk(p).none,/2 days/);
  p=reload(nextDay(nextDay(p)));
  assert.equal(who(p,'bram').visit,'r6');
  p=answer(p,'bram','pay');
  p.state.clock+=5*1440;
  assert.equal(who(reload(p),'bram').visit,place);
 }
});

test('returning clients: an old fog reading in progress still belongs to Bram',()=>{
 for(const place of ['u1','w1']){
  let p=oneClient('bram',place);
  p=pass(run(p,'client.bram.'+place+'.read'),5);
  const f=p.state.actors.player.facts;
  f[bramKey+'told.b6']='say';
  f[bramKey+'back.r6']=true;
  p=reload(pass(reload(p),5));
  assert.match(who(p,'bram').saw,/ring round/);
  p=reload(answer(p,'bram','none'));
  p.state.simulation.knowledge.player[bramKey+'slip.r6']={...p.state.simulation.knowledge.player[bramKey+'said'],at:p.state.clock-1440};
  assert.equal(who(pass(p,3*1440),'bram').visit,'r6');
 }
});

test('returning clients: an unsettled promise does not prove what happened',()=>{
 for(const [id,expected] of [['edda',/pegged out all eleven/],['bram',/took double/],['pell',/letter opener/]]){
  const p=oneClient(id,'w1');
  p.state.actors.player.facts['book.lotm.client.'+id+'.told.u1']='say';
  const row=who(reload(p),id);
  assert.match(row.ask,expected);
  assert.doesNotMatch(row.ask,/rained|wet|star|bills/);
 }
});
test('returning clients: an inspector still says why he wants the oil',()=>{
 const p=oneClient('bram','w1');
 p.state.actors.player.facts[bramKey+'told.b7']='soft';
 assert.match(who(reload(p),'bram').ask,/spare oil for the men/);
});
