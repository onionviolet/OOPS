import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteMender,MENDER_SOURCE,repairerLots,repairerLabel} from '../src/material_apprentice.js';
import {quoteHideTreatment,treatmentOf,samePreparationQuote} from '../src/material_treatment.js';
import {createExpansionState} from '../src/expansion_engine.js';
import {initializeExpedition,expeditionRegistry as registry} from '../src/expedition_content.js';
import {createSimulationState} from '../src/simulation_contracts.js';
import {applySimulationEffects} from '../src/simulation_effects.js';
import {queryCapabilities} from '../src/capabilities.js';
import {loadNative} from './helpers/native_loader.mjs';
const pelt='{"id":"Rat pelt"}',log='{"id":"Rough wood log"}',oil='{"id":"Lamp oil"}';
test('W1 exact treatments feed real native tool carriers and advancement; alternatives remain useful',async()=>{
 const native=await loadNative(`import {item_templates,Tool} from './src/items.js';item_templates['Portable leatherworking kit']=new Tool({id:'Portable leatherworking kit',name:'Portable leatherworking kit',value:30,quality:100,equip_slot:'sickle'});export {getItemFromKey} from './src/items.js';`,{logLevel:'error'});
 const stock={[pelt]:9,[log]:2,[oil]:1};
 for(const treatment of ['smoked','oiled']){
  const prepared=quoteHideTreatment({treatmentId:treatment,inventory:stock,skillLevel:5,clock:1000,world:'base.frontier'}).receive[0].key;
  const state=initializeExpedition(createExpansionState(73));state.simulation={...createSimulationState(73),enrolledAt:0};state.simulation.people.player={life:'alive',inventory:'native',location:'Village',bornAt:0};
  const input={state,inventory:{[prepared]:3,[log]:1},world:'base.frontier',location:'Village',craftsmanHere:true,blocked:'',materialClock:1005,capability:0};
  assert.equal(quoteMender({...input,action:'tool'}).eligible,false);
  state.actors.player.facts['mender.methodsKnown']=true;state.actors.player.facts['mender.repairShift']=true;
  const q=quoteMender({...input,action:'tool'});assert.equal(q.eligible,true);const tool=q.receive[0].key;assert.equal(JSON.parse(tool).lineage.history.at(-1).at,1005,'Native material chronology uses its material clock, not elapsed expansion time');
  assert.equal(native.getItemFromKey(tool).getInventoryKey(),tool);// A3 proposal: kit quality follows the prepared hide's properties (smoke keeps more fiber).
  assert.equal(native.getItemFromKey(tool).quality,treatment==='oiled'?65:75);
  const a=quoteMender({...input,action:'advance'});assert.equal(a.spend[0].count,treatment==='oiled'?1:2);
  const plan={state,gameplay:{player:{inventory:{},skills:{},reputation:{}}},external:{money:0},acquisitions:[],unlocks:[]};
  applySimulationEffects(plan,a.effects,{actorId:'player'},registry,'mender:1');assert.ok(state.actors.player.sources[MENDER_SOURCE]);
  const capability=queryCapabilities(state,registry,{actorId:'player'}, {})['frontier.fitted_repair'].value;
  const fine=quoteMender({...input,inventory:{[prepared]:1,[tool]:1},action:'fine',capability});
  // A3 proposal: a lining needs a supple hide. Smoke sets rat pelt at stiffness 20, past the lining limit; oil leaves it at 0.
  if(treatment==='smoked'){assert.equal(fine.eligible,false);assert.match(fine.reason,/Too stiff for a lining/);continue;}
  assert.equal(fine.eligible,true);assert.equal(JSON.parse(fine.receive[0].key).quality,85);
  const loose=JSON.stringify({id:'Portable leatherworking kit',quality:40});
  const either={...input,inventory:{[prepared]:2,[loose]:1,[tool]:1},action:'fine:oiled',capability};
  assert.match(quoteMender(either).reason,/Choose a kit/);
  const first=quoteMender({...either,toolKey:loose}),second=quoteMender({...either,toolKey:tool});
  const grades=[first,second].map(offer=>{
   const lining=JSON.parse(offer.receive[0].key);
   assert.equal(lining.lineage.history.at(-1).parameters.tool,offer.toolKey);
   assert.deepEqual(offer.spend,[{key:prepared,count:1}]);
   assert.ok(repairerLabel('fine','oiled',prepared,JSON.parse(offer.toolKey).quality).includes('quality '+lining.quality));
   return lining.quality;
  });
  assert.ok(grades[0]<grades[1]);
  assert.equal(samePreparationQuote(first,second),false);
  assert.equal(quoteMender({...either,inventory:{[prepared]:2,[tool]:1},toolKey:loose}).eligible,false);
  assert.equal(quoteMender({...either,toolKey:tool,toolCondition:k=>k===tool?0:100}).eligible,false);
  assert.equal(treatmentOf(prepared),treatment);assert.equal(quoteMender({...input,inventory:{[prepared]:1,[tool]:1},action:'fine',capability,toolCondition:()=>0}).eligible,false);
  const saved=JSON.parse(JSON.stringify(state));assert.deepEqual(saved.actors.player.sources,state.actors.player.sources);
 }
});

test('idle clock and unrelated sequence changes preserve reviewed preparation terms, while changed lots and grants require review',()=>{
 const prepared=quoteHideTreatment({treatmentId:'smoked',inventory:{[pelt]:6,[log]:2},skillLevel:5,clock:1000,world:'base.frontier'}).receive[0].key;
 const state=initializeExpedition(createExpansionState(73));
 state.actors.player.facts['mender.methodsKnown']=true;state.actors.player.facts['mender.repairShift']=true;
 const input={state,inventory:{[prepared]:3,[log]:1},world:'base.frontier',location:'Village',craftsmanHere:true,blocked:'',materialClock:1005};
 const tool=quoteMender({...input,action:'tool:smoked'}),advance=quoteMender({...input,action:'advance:smoked'});
 state.sequence++;
 const fresh=quoteMender({...input,action:'tool:smoked',materialClock:1010});
 assert.equal(samePreparationQuote(tool,fresh),true);
 assert.equal(JSON.parse(fresh.receive[0].key).lineage.history[0].at,1010);
 assert.equal(samePreparationQuote(advance,quoteMender({...input,action:'advance:smoked'})),true);
 const changed=structuredClone(fresh);changed.spend[0].key=pelt;
 assert.equal(samePreparationQuote(tool,changed),false,'another exact parent is a different offer');
 changed.spend=structuredClone(fresh.spend);changed.receive[0].count=2;
 assert.equal(samePreparationQuote(tool,changed),false,'a changed output count is a different offer');
 state.actors.player.sources[MENDER_SOURCE]={};
 assert.equal(samePreparationQuote(advance,quoteMender({...input,action:'advance:smoked'})),false,'already-earned fitting is revalidated');
});

test('repair work spends the selected lot, refusing depleted, short and mismatched lots',()=>{
 const batch=(clock,treatmentId='smoked')=>quoteHideTreatment({treatmentId,inventory:{[pelt]:3,[log]:1,[oil]:1},skillLevel:5,clock,world:'base.frontier'}).receive[0].key;
 const first=batch(100), second=batch(200), soft=batch(300,'oiled');
 const state=initializeExpedition(createExpansionState(73));
 state.actors.player.facts['mender.methodsKnown']=state.actors.player.facts['mender.repairShift']=true;
 const inventory={[first]:3,[second]:2,[soft]:1,[log]:1};
 const input={state,inventory,world:'base.frontier',location:'Village',materialClock:400,lotKey:second};
 const tool=quoteMender({...input,action:'tool:smoked'});
 assert.deepEqual(tool.spend,[{key:second,count:1},{key:log,count:1}]);
 assert.equal(JSON.parse(tool.receive[0].key).quality,75);
 assert.equal(samePreparationQuote(tool,quoteMender({...input,lotKey:first,action:'tool:smoked'})),false);
 const advance=lotKey=>quoteMender({...input,lotKey,action:'advance:smoked'});
 assert.deepEqual(advance(second).spend,[{key:second,count:2}]);
 inventory[second]=1;
 assert.match(advance(second).reason,/two smoked/);
 delete inventory[second];
 assert.match(advance(second).reason,/unavailable/);
 assert.equal(advance(soft).eligible,false);
 assert.deepEqual(quoteMender({...input,lotKey:soft,action:'advance:oiled'}).spend,[{key:soft,count:1}]);
 assert.equal(inventory[first],3);
});

test('the bench distinguishes pelt quality even for same-minute smoked lots',()=>{
 const batch=quality=>quoteHideTreatment({treatmentId:'smoked',inventory:{[JSON.stringify({id:'Rat pelt',quality})]:3,[log]:1},clock:100,world:'base.frontier'}).receive[0].key;
 const lots=repairerLots({[batch(60)]:{count:3},[batch(120)]:{count:3},[batch(undefined)]:{count:3}});
 assert.match(lots[0].label,/pelt quality 60/);
 assert.match(lots[1].label,/pelt quality 120/);
 assert.equal(lots[2].label,'Smoked · 3 left · batch 100');
});
