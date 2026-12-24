import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fresh,run,wait,hostOver,at,save,ctx} from './lotm_helpers.js';
import {LOTM_LOCATIONS as L} from '../src/book_world_lotm_ids.js';
import {validateLotmState} from '../src/book_world_lotm_state.js';
import {validateLotmEnvelope} from '../src/book_world_lotm_envelope.js';
import {harmState,setHarmState,restReading} from '../src/harm_state.js';
import {startRest} from '../src/book_world_lotm_harm.js';
import {clientsView} from '../src/lotm_clients.js';

const watch='merit_cold_room_watch', id='book.lotm.'+watch;
const pass=(p,n)=>{
 const end=p.state.clock+n;
 while(p.state.clock<end){const before=p.state.clock;p=wait(p,end-before);assert.ok(p.state.clock>before);}
 return p;
};
const tomorrow=p=>pass(p,1440-p.state.clock%1440);
const sleep=p=>at(pass(run(at(p,L.lodging),'sleep'),120),L.workroom);
const view=p=>hostOver(p).host.view();
const desk=p=>clientsView(p.state,ctx(p).facts,id=>({id})).rows;
const bram=p=>desk(p).find(r=>r.id==='bram');
const read=p=>pass(run(p,'client.bram.'+bram(p).visit+'.read'),10);
const answer=(p,key)=>run(p,'client.bram.'+bram(p).visit+'.'+key);
const reload=p=>{
 const saved=JSON.parse(JSON.stringify({...p,harm:harmState()}));
 assert.ok(validateLotmState(saved.state));assert.ok(validateLotmEnvelope(save(saved)));
 setHarmState(saved.harm);delete saved.harm;
 return saved;
};
let base;
function raised(){
 if(base)return structuredClone(base);
 let p=run(fresh(500),'report_in');
 for(const k of ['accept_allocation','ingest','lesson'])p=run(p,k);
 p=pass(p,5);
 for(let i=0;i<5;i++){if(i===2)p=sleep(p);p=pass(run(p,'act_reading'),10);}
 p=run(p,'act_refusal');
 p=pass(run(run(p,'request_assessment'),'request_exam_seer'),60);
 base=tomorrow(sleep(run(p,'ingest_clown')));
 return structuredClone(base);
}
const told=key=>answer(read(raised()),key);
const start=(key='none')=>run(tomorrow(told(key)),watch);
const scene=p=>view(p).merit.bram;
const choose=(p,key)=>{
 const {host,box}=hostOver(p,{planTime:m=>pass(p,m)});
 host.act('book.lotm.client.bram.watch.'+key);return box.p;
};
const tick=(p,n,log=[])=>{
 const {host,box}=hostOver(p,{logMessage:s=>log.push(s)});
 box.skipping=true;host.tick(0);box.p=pass(box.p,n);host.tick(n);return box.p;
};
const balance=p=>view(p).merit.balance;
const stop=p=>{const {host,box}=hostOver(p);host.cancel(p.state.simulation.jobs[0].id);return box.p;};
const shift=(choice,key='none')=>pass(choose(pass(start(key),30),choice),choice==='lamp'?50:30);
const cases={stove:[60,1],lamp:[80,2],keep:[60,2]};
async function enable(t){
 const {setBramWatchLoaded}=await import('../src/lotm_bram_watch.js');
 setBramWatchLoaded(true);t.after(()=>{setBramWatchLoaded(false);setHarmState(null);});
}

// Captured with the unmodified Release 2 tree at f9a2d212c. Include pending work,
// the whole saved branch, purse, inventory and player-facing work and desk quotes.
test('default off matches ten days on Release 2',()=>{
 const digest=createHash('sha256');
 let p=told('soft');
 for(let day=0;day<10;day++){
  p=pass(run(tomorrow(p),watch),30);
  for(const m of [0,30]){
   p=pass(p,m);const v=view(p);
   // Only the words have changed since then, so put the old ones back before comparing.
   digest.update(JSON.stringify([p,v.jobs,v.merit,v.clients]).replaceAll('until the hour was up','while the lamps burned low').replaceAll('on the shelf.','on the shelf (an authored stock).'));
  }
 }
 assert.equal(digest.digest('hex'),'15d5d98294ce3b2ab3d23a4468036956f1a10f38eddaa4d9d374be72501dd40f');
});

test('a cough at 30 minutes depends on the first answer and the watch start day',async t=>{
 await enable(t);
 assert.equal(scene(pass(run(tomorrow(raised()),watch),30)),undefined);
 assert.equal(scene(pass(run(told('soft'),watch),30)),undefined);
 for(const [key,words] of [['say',/kept off/i],['soft',/rest/i],['none',/fifth/i]]){
  const p=reload(pass(reload(start(key)),29));assert.equal(scene(p),undefined);
  assert.throws(()=>choose(p,'keep'));
  const s=scene(reload(pass(p,1)));assert.match(s.text,words);assert.ok(s.text.split(/\s+/).length<=60);
  assert.deepEqual(s.choices.map(a=>a.label.match(/[12] merit/)?.[0]),['1 merit','2 merit','2 merit']);
  assert.match(s.choices[1].label,/20 min/);
 }
 // A later answer must not move the date of b1.
 const later=answer(read(tomorrow(told('none'))),'none');
 assert.match(scene(pass(run(later,watch),30)).text,/fifth/i);
});
for(const [key,[minutes,pay]] of Object.entries(cases))test(key+' pays exactly once across reloads, never above two merit an hour',async t=>{
 await enable(t);
 let p=reload(start());const before=p.state.clock;
 p=reload(choose(reload(pass(p,30)),key));assert.equal(scene(p),undefined);assert.throws(()=>choose(p,key));
 p=reload(pass(p,minutes-31));assert.equal(balance(p),0);
 p=reload(pass(p,1));assert.equal(balance(p),pay);assert.equal(p.state.clock-before,minutes);
 assert.ok(balance(p)*60<=2*(p.state.clock-before));
 assert.throws(()=>choose(p,key));assert.equal(balance(tick(p,10)),pay);
 for(let i=1;i<=3;i++){
  p=pass(run(tomorrow(p),watch),30);assert.equal(scene(p),undefined);
  p=reload(pass(p,30));assert.equal(balance(p),pay+2*i);
 }
});
test('stopping before the cough permits a retry, stopping after it gives no reward or repeat',async t=>{
 await enable(t);
 const retry=pass(run(stop(pass(start(),29)),watch),30);assert.ok(scene(retry));
 for(const key of ['',...Object.keys(cases)]){
  const p=reload(stop(key?choose(retry,key):retry));assert.equal(balance(p),0);
  assert.equal(scene(pass(run(p,watch),30)),undefined);
  assert.equal(answer(read(p),'none').external.money,p.external.money);
 }
});
test('skipping time preserves the choice after pay, expiry speaks once even over a missed day',async t=>{
 await enable(t);const before=reload(start());
 const mid=reload(tick(before,35));assert.ok(scene(mid));
 const paid=reload(tick(mid,40));assert.equal(balance(paid),2);assert.deepEqual(scene(paid),scene(tick(before,75)));
 for(const key of Object.keys(cases)){
  const p=reload(choose(paid,key));assert.equal(balance(p),cases[key][1]);
  assert.equal(p.state.clock-paid.state.clock,key==='lamp'?20:0);assert.throws(()=>choose(p,key));
 }
 for(const p of [before,paid]){
  const lines=[];let after=reload(tick(p,2880,lines));after=tick(after,1,lines);
  assert.equal(scene(after),undefined);assert.equal(balance(after),2);assert.throws(()=>choose(after,'keep'));
  assert.equal(lines.filter(x=>/Bram went home\.$/.test(x)).length,1);
  assert.equal(scene(pass(run(after,watch),30)),undefined);
 }
});
test('only completed later watches 2 and 4 cost half Rest and announce it before starting',async t=>{
 await enable(t);
 const level=p=>restReading({expansion:p.state,harm:harmState()}).level;
 for(const key of ['keep','stove','lamp']){
  let p=shift(key);
  for(let i=1;i<=4;i++){
   p=tomorrow(p);setHarmState(null);startRest(p.state);
   const shared=key==='stove'&&i%2===0;
   const job=view(p).merit.missions.find(m=>m.action.id===id);
   assert.equal(/half the Rest/.test(job.action.label),shared);
   if(shared)p=stop(tick(run(p,watch),10));
   const before=level(p);p=reload(tick(reload(tick(run(p,watch),30)),30));
   assert.equal(before-level(p),(shared?30:60)/960);
   const after=level(p);p=tick(run(p,'merit_case_file_copy'),30);
   assert.equal(after-level(p),30/960);
  }
 }
});
test('Bram mentions the door once, or pays 60 once even for no answer',async t=>{
 await enable(t);
 for(const choice of ['lamp','keep'])for(const reply of ['none','say']){
  let p=reload(shift(choice));const money=p.external.money;
  assert.equal(/door shut/.test(bram(p).ask),choice==='keep');
  p=reload(read(p));const fee=choice==='lamp'||reply==='say'?60:0;
  const action=bram(p).actions.find(a=>a.id.endsWith('.'+reply));
  assert.equal(action.pence,fee);if(fee)assert.match(action.cost,/^60 pence/);
  p=reload(answer(p,reply));assert.equal(p.external.money-money,fee);
  for(let i=0;i<6&&!bram(p);i++)p=tomorrow(p);
  assert.doesNotMatch(bram(p).ask,/door shut/);
  assert.equal(answer(read(p),'none').external.money-money,fee);
 }
});
test('the same two places, visitors and questions over sixty days',async t=>{
 function calendar(on=false){
  let p=told('none');const visits=[];
  for(let day=0;day<60;day++){
   p=tomorrow(p);
   if(day===0){p=pass(run(p,watch),30);if(on)p=choose(p,'lamp');p=pass(p,50);}
   p=sleep(p);
   const rows=desk(p);assert.ok(rows.length<=2);
   visits.push(rows.map(c=>[c.id,c.visit]));
   for(const row of rows){
    const stem='client.'+row.id+'.'+row.visit+'.';
    if(!row.back)p=pass(run(p,stem+'read'),10);
    p=run(p,stem+(row.back?'pay':'none'));
   }
  }
  return visits;
 }
 const off=calendar();await enable(t);assert.deepEqual(calendar(true),off);
});

test('the three choices and prices sit with the running watch and a click changes its countdown',async t=>{
 await enable(t);
 const {createDom}=await import('../scripts/headless/dom.mjs');
 const dom=createDom();dom.loadHTML('<html><body><div id="home"></div></body></html>');
 for(const k of ['document','window','Node','HTMLElement','MutationObserver','Event','CustomEvent']){
  if(dom.window?.[k]&&!globalThis[k])globalThis[k]=dom.window[k];
 }
 globalThis.document=dom.document;globalThis.MutationObserver??=class{observe(){} disconnect(){}};
 globalThis.IntersectionObserver??=class{observe(){} disconnect(){}};
 const {createLotmPanel}=await import('../src/book_world_lotm_ui.js');
 const {host,box}=hostOver(pass(start('soft'),29)),home=document.getElementById('home');
 const ui=createLotmPanel({read:()=>host.view(),act:host.act,cancel:host.cancel,home,readOwed:()=>null});
 const rows=()=>[...home.querySelectorAll('button[data-lotm^="book.lotm.client.bram.watch."]')];
 ui.render();assert.equal(rows().length,0);
 box.p=pass(box.p,1);ui.render();
 const progress=home.querySelector('[data-lotm-job]');assert.match(progress.textContent,/30 min left/);
 assert.equal(rows().length,3);
 assert.deepEqual(rows().map(b=>b.textContent),scene(box.p).choices.map(a=>a.label));
 assert.match(rows()[0].parentNode.textContent,/every second watch/);
 assert.match(rows()[1].parentNode.textContent,/60 pence/);
 assert.ok(rows().every(b=>progress.parentNode.parentNode.contains(b)&&!b.disabled));
 rows()[1].click();assert.equal(rows().length,0);
 assert.match(home.querySelector('[data-lotm-job]').textContent,/80 min.*50 min left/);
});

test('a failed late payment can be retried, and a watch across midnight ages by the cough',async t=>{
 const old=reload(told('say'));
 await enable(t);
 const p=pass(run(tomorrow(old),watch),60);
 const {host}=hostOver(p,{persist:()=>{throw Error('write failed');}});
 assert.throws(()=>host.act('book.lotm.client.bram.watch.stove'),/write failed/);
 assert.equal(balance(p),2);assert.equal(balance(choose(reload(p),'stove')),1);
 const nearMidnight=pass(tomorrow(old),1395);
 const lines=[],mid=tick(run(nearMidnight,watch),30,lines);
 assert.ok(scene(mid));
 const paid=tick(reload(mid),30,lines);
 assert.equal(balance(paid),2);assert.equal(scene(paid),undefined);
 assert.equal(lines.filter(x=>/Bram went home\.$/.test(x)).length,1);
});

test('a debt is separate from the promised reading, even if the debt is waived',async t=>{
 await enable(t);
 let p=tomorrow(shift('lamp','say'));
 for(let i=0;i<4&&!bram(p);i++)p=tomorrow(p);
 assert.equal(bram(p).visit,'owes');
 const waived=answer(p,'stand');
 assert.equal(waived.external.money,p.external.money);
 let next=tomorrow(reload(waived));
 for(let i=0;i<4&&!bram(next);i++)next=tomorrow(next);
 assert.equal(answer(read(next),'none').external.money,p.external.money+60);
});

// What Bram says at the door has to agree with what he and his wife say at the desk.
const words=p=>{const s=scene(p);return s&&[s.text,...s.choices.flatMap(c=>[c.label,c.detail||''])].join(' ');};
const until=(p,visit)=>{for(let i=0;i<8&&bram(p)?.visit!==visit;i++)p=tomorrow(p);assert.equal(bram(p)?.visit,visit);return p;};

test('the lamp needs cleaning whatever you told him, and at any hour, since you can always go and see to it',async t=>{
 await enable(t);
 for(const key of ['say','soft','none'])assert.match(scene(pass(start(key),30)).text,/lamp by the door is black with soot/i);
});
test('with no answer from you the fifth street is already gone, and cleaning his lamp never says otherwise',async t=>{
 await enable(t);
 assert.match(scene(pass(start('none'),30)).text,/fifth street.*younger man/i);
 const ask=bram(until(shift('lamp','none'),'b2')).ask;
 assert.match(ask,/younger man/);assert.match(ask,/sixty/);assert.doesNotMatch(ask,/left me the street|keeps the street/i);
});
test('he is not under the lamp on the days his wife says he was in bed, and is back after',async t=>{
 await enable(t);
 const p=until(tomorrow(told('soft')),'r1');
 assert.equal(scene(pass(run(p,watch),30)),undefined);
 const up=pass(run(answer(p,'pay'),watch),30);
 assert.match(scene(up).text,/two days/i);
});
test('he takes no turn at your watch while he is in bed',async t=>{
 await enable(t);
 let p=shift('stove','soft');
 p=pass(run(tomorrow(p),watch),60);p=tomorrow(p);
 const label=q=>view(q).merit.missions.find(m=>m.action.id===id).action.label;
 assert.equal(bram(p).visit,'r1');assert.doesNotMatch(label(p),/Bram/);
 assert.match(label(answer(p,'pay')),/Bram/);
});
test('the scene belongs to his first two questions, not to a day weeks later',async t=>{
 await enable(t);
 let p=told('none');
 for(const v of ['b2','b3'])p=answer(read(until(p,v)),'none');
 assert.equal(scene(pass(run(tomorrow(p),watch),30)),undefined);
});
test('once the hour is paid the choices say what they cost now, and only while you are still there',async t=>{
 await enable(t);
 const paid=pass(start('say'),60);
 assert.match(words(paid),/back/);assert.doesNotMatch(words(paid),/half hour|2 merit, no extra time/);
 assert.equal(scene(at(paid,L.lodging)),undefined);
 assert.throws(()=>choose(at(paid,L.lodging),'stove'),/door/);
 assert.ok(scene(at(at(paid,L.lodging),L.workroom)));
});
test('each choice answers you at once',async t=>{
 await enable(t);
 for(const c of scene(pass(start('say'),30)).choices)assert.ok(c.said?.length>20,c.key);
});

test('Right now says he is at the door and Show me leads to the choices, before and after the hour is paid',async t=>{
 await enable(t);
 const {lotmNextStep}=await import('../src/lotm_first_steps.js');
 const p=pass(start('say'),29);assert.equal(lotmNextStep(view(p)).id,'busy');
 const mid=pass(p,1);
 for(const q of [mid,pass(mid,30)]){
  const step=lotmNextStep(view(q));
  assert.match(step.line,/Bram Coyle.*door/);assert.equal(step.control,scene(q).choices[0].id);
 }
 assert.equal(lotmNextStep(view(choose(mid,'keep'))).id,'busy');
});

test('Reports says once that somebody is at the door, and a man you never saw leaves in words that explain themselves',async t=>{
 await enable(t);
 const came=/coughing outside, at the cold room door/;
 let lines=[];
 let p=tick(start('say'),29,lines);assert.equal(lines.filter(x=>came.test(x)).length,0);
 p=reload(tick(p,1,lines));p=reload(tick(p,5,lines));p=tick(p,25,lines);
 assert.equal(lines.filter(x=>came.test(x)).length,1,'once, across a reload and the end of the hour');
 assert.ok(scene(p));assert.equal(balance(p),2);
 lines=[];tick(start('say'),2880,lines);
 assert.equal(lines.filter(x=>came.test(x)).length,0,'he has already gone');
 assert.match(lines.find(x=>/Bram went home/.test(x)),/door/);
});
