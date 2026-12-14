import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneParagraphs,lotmTaskSummary} from '../src/ui/lotm_task_summary.js';
const arc={id:'fixture.arc',title:'Current situation',next:{id:'fixture.buy',label:'Collect supplies',place:'fixture.market'},aftermath:'A known receipt.'};
test('current action terms and blockers come from the admitted quote, without changing it',()=>{
 const view={arc,objectActs:[{id:'fixture.buy',label:'Collect supplies · 4 min · 16 pence',eligible:false,reasons:['You need the quoted funds.']}],moves:[]},before=structuredClone(view);
 const m=lotmTaskSummary(view);assert.equal(m.terms,'4 min · 16 pence');assert.equal(m.targetId,'fixture.buy');assert.equal(m.reason,'You need the quoted funds.');assert.equal(m.aftermath,'A known receipt.');assert.deepEqual(view,before);
});
test('the running task shows its actual remaining work instead of treating its occupied recipients as missing',()=>{
 const view={arc,objectActs:[{id:arc.next.id,label:'Collect supplies · 4 min',eligible:false,reasons:['A participant is working.','A participant is working.']}],jobs:[{id:'job.1',commandId:arc.next.id,label:'Collect supplies',left:2,cancellable:true}]},before=structuredClone(view);
 const m=lotmTaskSummary(view);assert.equal(m.reason,'');assert.equal(m.next,'In progress: Collect supplies');assert.equal(m.terms,'2 min');assert.equal(m.targetId,null);assert.equal(m.workId,'job.1');assert.equal(m.link,'Show current work');assert.deepEqual(view,before);
 const other=lotmTaskSummary({...view,jobs:[{...view.jobs[0],commandId:'fixture.other'}]});assert.equal(other.reason,'A participant is working.');assert.equal(other.targetId,arc.next.id);
 const fixed=lotmTaskSummary({...view,jobs:[{...view.jobs[0],cancellable:false}]});assert.equal(fixed.targetId,null);assert.equal(fixed.workId,'job.1');
});
test('off-site task links the current native walk instead of inventing an action or travelling',()=>{
 const m=lotmTaskSummary({arc,objectActs:[],moves:[{id:'fixture.walk',to:'fixture.market',label:'Walk to Market · 2 min',eligible:true,reasons:[]}]});
 assert.equal(m.targetId,'fixture.walk');assert.equal(m.link,'Show the walk to this task');assert.equal(m.terms,'2 min');assert.match(m.route,/Walk to Market/);
 assert.equal(lotmTaskSummary({arc,objectActs:[],moves:[]}).targetId,null);
});
test('completed and absent arcs do not expose future commands or fabricate progression',()=>{
 assert.equal(lotmTaskSummary({}),null);const m=lotmTaskSummary({arc:{...arc,next:null,done:true,conclusion:'Current boundary.'}});assert.equal(m.targetId,null);assert.equal(m.next,'This arc is complete.');assert.equal(m.conclusion,'Current boundary.');assert.equal(m.terms,'');
});

import {localMoneyLabel} from '../src/ui/local_money_label.js';
test('Tingen balances keep their actual pence units without converting other worlds',()=>{
 for(const amount of[0,16,-9,480])assert.equal(localMoneyLabel(amount,'book.lotm.tingen'),`${amount} pence`);assert.equal(localMoneyLabel(1,'book.lotm.tingen'),'1 penny');assert.equal(localMoneyLabel(16,'base.frontier'),null);
});

test('a blocked timed task links its existing known wait target without inventing one',()=>{
 const view={arc:{...arc,next:{...arc.next,readyAt:420}},objectActs:[{id:arc.next.id,label:'Unpack · 2 min',eligible:false,reasons:['Wait for the chimes.']}],waits:[{id:'wait.until.420',at:420}]};assert.equal(lotmTaskSummary(view).waitId,'wait.until.420');assert.equal(lotmTaskSummary({...view,waits:[]}).waitId,null);
});

test('shopping texture stays on its current admitted ready action, without changing characters or inventing a later quote',()=>{
 const ready={arc:{...arc,id:'first_excursion_gathering',next:{...arc.next,id:'book.lotm.excursion.market'}},objectActs:[{id:'book.lotm.excursion.market',label:'Collect supplies · 5 min · 16 pence',flavour:'Even a short shopping list has a bottom line.',eligible:true}],jobs:[]};
 const before=structuredClone(ready),shown=lotmTaskSummary(ready);
 assert(shown.flavour);assert.equal(shown.terms,'5 min · 16 pence');assert.deepEqual(ready,before);
 const blocked=lotmTaskSummary({...ready,objectActs:[{...ready.objectActs[0],eligible:false,reasons:['Need funds.']}]});
 assert.equal(blocked.flavour,'');assert.equal(blocked.reason,'Need funds.');assert.equal(blocked.state,'Not ready yet');
 assert.equal(lotmTaskSummary({...ready,objectActs:[{...ready.objectActs[0],eligible:false,reasons:[]}]}).state,'Not ready yet');
 const running=lotmTaskSummary({...ready,jobs:[{commandId:ready.arc.next.id,label:'Collect supplies',left:2,cancellable:true}]});
 assert.equal(running.flavour,'');assert.equal(running.termsLabel,'Time left');
 const elsewhere=lotmTaskSummary({...ready,objectActs:[],moves:[{id:'fixture.walk',to:arc.next.place,label:'Walk to Market · 2 min',eligible:true}]});
 assert.equal(elsewhere.flavour,'');assert.equal(elsewhere.terms,'2 min');assert.equal(elsewhere.termsLabel,'Walk first');assert.doesNotMatch(elsewhere.route,/16 pence|2 min/);
 assert.equal(lotmTaskSummary({...ready,arc:{...ready.arc,id:'fixture.other'}}).flavour,shown.flavour,'authored texture is not gated on a hard-coded arc id');
 assert.equal(lotmTaskSummary({...ready,objectActs:[{...ready.objectActs[0],flavour:undefined}]}).flavour,'','no authored texture means no invented line');
});

test('prepared-room explanation stays current and work inspection remains separate from cancellation',()=>{
 const action={id:'book.lotm.excursion.calm',label:'Calm yourself · 3 min · no stock spent',description:'The outcome is unknown.',flavour:'An unusually precise bit of housekeeping.',eligible:true};
 const view={arc:{...arc,id:'first_excursion_gathering',next:{...arc.next,id:action.id}},objectActs:[action],jobs:[]},before=structuredClone(view);
 const ready=lotmTaskSummary(view);assert.equal(ready.context,action.description);assert.match(ready.flavour,/housekeeping/);assert.equal(ready.workId,null);assert.deepEqual(view,before);
 const busy=lotmTaskSummary({...view,jobs:[{id:'job.preparation',commandId:action.id,label:'Prepare',left:2,cancellable:false}]});
 assert.equal(busy.workId,'job.preparation');assert.equal(busy.targetId,null);assert.equal(busy.context,'');assert.equal(busy.flavour,'');
 assert.equal(lotmTaskSummary({...view,objectActs:[]}).context,'');
 assert.equal(lotmTaskSummary({...view,objectActs:[{...action,eligible:false}]}).flavour,'');
 const next=lotmTaskSummary({...view,arc:{...view.arc,next:{...view.arc.next,id:'fixture.later'}}});assert.equal(next.context,'');assert.equal(next.flavour,'');
});


test('a second known destination preserves the main recommendation and uses current walk terms',()=>{
 const walk={id:'fixture.market.walk',to:'fixture.market',label:'Walk to Municipal market · 2 min · Nearby',eligible:true};
 const view={arc:{...arc,next:{id:'fixture.read',label:'Try the free reading',place:'fixture.tent'},alternatives:[{walkId:walk.id,label:'Or go straight to the market',actionLabel:'Buy mutton and vegetables'}]},moves:[walk],jobs:[]};
 const before=structuredClone(view),model=lotmTaskSummary(view);
 assert.equal(model.next,'Next: Try the free reading');assert.equal(model.alternatives.length,1);
 assert.equal(model.alternatives[0].walkLabel,walk.label);assert.deepEqual(view,before);
 assert.equal(lotmTaskSummary({...view,moves:[{...walk,eligible:false}]}).alternatives.length,0);
 assert.equal(lotmTaskSummary({...view,moves:[]}).alternatives.length,0);
 assert.equal(lotmTaskSummary({...view,jobs:[{id:'fixture.working',commandId:'fixture.other'}]}).alternatives.length,0);
 assert.equal(lotmTaskSummary({...view,arc:{...view.arc,next:null,done:true}}).alternatives.length,0);
});

test('the alternative button finds the existing walk without starting travel or shopping',async()=>{
 const {createDom}=await import('../scripts/headless/dom.mjs');
 const {renderLotmTaskSummary}=await import('../src/ui/lotm_task_summary.js');
 const previous=globalThis.document;globalThis.document=createDom().document;
 try{
  const walk={id:'fixture.market.walk',label:'Walk to Municipal market · 2 min',eligible:true};
  const view={arc:{...arc,alternatives:[{walkId:walk.id,label:'Or go straight to the market',actionLabel:'Buy mutton and vegetables'}]},moves:[walk],jobs:[]};
  const calls=[],before=JSON.stringify(view);
  const section=renderLotmTaskSummary(view,{findControl:(...args)=>calls.push(args),findWork:()=>assert.fail('no work started')});
  const option=section.querySelector('[data-lotm-task-alternative]');assert.ok(option);
  assert.match(option.textContent,/2 min/);assert.match(option.textContent,/Buy mutton and vegetables/);
  const button=option.querySelector('button');assert.equal(button.type,'button');assert.match(button.textContent,/Show walk/);
  button.click();assert.deepEqual(calls,[[walk.id,{focusAction:true}]]);assert.equal(JSON.stringify(view),before);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('long scene breaks preserve every sentence and leave quoted speech intact',()=>{
 const first='The room was quiet enough for him to hear the sound of footsteps on the landing outside the door.';
 const next='He turned and waited for the knock, but the sound had stopped at the head of the stairs.';
 const quote='“'+first+' '+next+'”';
 assert.deepEqual(sceneParagraphs(first+' '+next+'\n'+quote),[first,next,quote]);
});

test('a first decision presents the full command once and keeps the reveal out of its heading',async()=>{
 const {createDom}=await import('../scripts/headless/dom.mjs');
 const {renderLotmTaskSummary}=await import('../src/ui/lotm_task_summary.js');
 const previous=globalThis.document;globalThis.document=createDom().document;
 try{
  const action={id:arc.next.id,eligible:true,label:'Listen for the footsteps at the end of the corridor · 1 min'};
  const section=renderLotmTaskSummary({at:'Landing',arc:{...arc,completed:0,title:'The reveal'},objectActs:[action]},{
   renderAction:(a,max)=>{assert.equal(max,Infinity);const b=document.createElement('button');b.textContent=a.label;return b;}
  });
  assert.equal(section.querySelector('h3').textContent,'Landing');
  assert.equal(section.querySelector('button').textContent,action.label);
  assert.doesNotMatch(section.textContent,/Next:|The reveal/);
 }finally{globalThis.document=previous;}
});

test('The free offer keeps its outcome for the result and one visible timed walk can replace a detour link',async()=>{
 const {createDom}=await import('../scripts/headless/dom.mjs');
 const {renderLotmTaskSummary}=await import('../src/ui/lotm_task_summary.js');
 const {TENT_READING}=await import('../src/lotm_tent_refusal.js');
 const previous=globalThis.document;globalThis.document=createDom().document;
 try{
  const read={id:TENT_READING,description:'Unseen result',eligible:true,label:'Read · 5 min'};
  const walk={id:'walk',to:arc.next.place,label:'Walk to market · 2 min',eligible:true};
  const situation={...arc,next:read,alternatives:[{walkId:walk.id,label:'Or shop first',actionLabel:'Buy food'}]};
  const view={arc:situation,objectActs:[read],moves:[walk],jobs:[]},before=structuredClone(view);
  assert.doesNotMatch(lotmTaskSummary(view).context,/Unseen result/);
  const calls=[];
  const renderWalk=id=>{
   assert.equal(id,walk.id);
   const b=document.createElement('button');b.dataset.lotm=id;b.textContent=walk.label;
   b.onclick=()=>calls.push(id);return b;
  };
  const first=renderLotmTaskSummary(view,{renderWalk});
  const alt=first.querySelector('[data-lotm-task-alternative]');
  assert.equal(alt.querySelectorAll('button').length,1);assert.match(alt.textContent,/Walk to market · 2 min/);
  assert.deepEqual(calls,[]);alt.querySelector('button').onclick();assert.deepEqual(calls,['walk']);
  assert.deepEqual(view,before);
  const next=renderLotmTaskSummary({...view,arc:{...arc,aftermath:read.description}},{renderWalk});
  assert.match(next.textContent,/Collect supplies/);assert.match(next.textContent,/Unseen result/);
  assert.equal(next.querySelectorAll('button').length,1);assert.doesNotMatch(next.textContent,/Walk first|Travel next|Show the walk/);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
