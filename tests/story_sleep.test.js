import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentRegistry,createExpansionState} from '../src/expansion_engine.js';
import {enrollSimulation,controllerWakeTimes} from '../src/simulation.js';
import {evaluateRule} from '../src/rules.js';
import {expeditionRegistry} from '../src/expedition_content.js';
const stage=value=>({fact:'situation.fixture.cart.phase',op:'eq',value});
// A helper whose story is over has nothing left to decide, so it should not be asked again every minute.
for(const [name,action,requires] of [['its plan waits on a story stage',{when:stage('offered')},undefined],['only its command waits on a story stage',{},stage('offered')]])
 test(`a helper sleeps once its story is over: ${name}`,()=>{
  const registry=createContentRegistry({worlds:[{id:'base.frontier'}],simulation:{
   people:[{id:'fixture.worker',revision:1,label:'Local worker',worldId:'base.frontier',location:'Village',inventory:'simulation'}],
   commands:[{id:'fixture.work',revision:1,label:'Work',actorId:'fixture.worker',duration:3,costs:[],effects:[],...(requires?{requires}:{})}],
   controllers:[{id:'fixture.controller',revision:1,label:'Work plan',actorId:'fixture.worker',interval:1,actions:[{commandId:'fixture.work',priority:1,...action}]}]}});
  const {state}=enrollSimulation(createExpansionState(37),registry,{actorId:'player',facts:{location:'Village'},external:{},gameplay:{player:{inventory:{},skills:{},reputation:{}}}});
  state.simulation.constructs={};
  state.simulation.situations={'fixture.cart':{phase:'done'}};
  assert.equal(controllerWakeTimes(state,registry).get('fixture.controller'),Infinity);
  state.simulation.situations['fixture.cart'].phase='offered';
  assert.equal(controllerWakeTimes(state,registry).get('fixture.controller'),1,'and wakes while the offer is open');
 });

// Every minute-by-minute helper in the game, read the way the game reads it.
const {commands,controllers,situations}=expeditionRegistry.simulation;
const helpers=[...controllers.values()].filter(d=>d.interval===1);
const isCommand=a=>!a.kind||a.kind==='command';
const conditions=a=>[a.when,isCommand(a)?commands.get(a.commandId)?.requires:null].filter(Boolean);
const leaves=rule=>rule.all||rule.any?(rule.all||rule.any).flatMap(leaves):rule.not?leaves(rule.not):[rule];
const story=fact=>/^situation\.(.+)\.phase$/.exec(fact)?.[1];
const used=d=>d.actions.flatMap(conditions).flatMap(leaves);
const storiesOf=d=>[...new Set(used(d).map(r=>story(r.fact)).filter(Boolean))];
const stagesOf=id=>{
 const known=situations.get(id)?.phases||[];
 return [...new Set([...known,...helpers.flatMap(used).filter(r=>story(r.fact)===id).map(r=>r.value),'no helper waits on this'])];
};
// Can this ever hold at these story stages? Anything that isn't a stage gets the benefit of the doubt.
const possible=(rule,stages)=>rule.all?rule.all.every(r=>possible(r,stages)):rule.any?rule.any.some(r=>possible(r,stages))
 :rule.not||!Object.hasOwn(stages,story(rule.fact)||'')?true:evaluateRule(rule,{[rule.fact]:stages[story(rule.fact)]}).met;
const combinations=ids=>ids.reduce((rows,id)=>rows.flatMap(row=>stagesOf(id).map(stage=>({...row,[id]:stage}))),[{}]);
const NOW=500;
function lifeWith(d,stages,facts={}) {
 return {clock:NOW,actors:{[d.actorId]:{facts}},simulation:{constructs:{},people:{[d.actorId]:{life:'alive'}},
  controllers:{[d.id]:{actorId:d.actorId,interval:1,due:NOW+1}},
  situations:Object.fromEntries(Object.entries(stages).map(([id,phase])=>[id,{phase}]))}};
}
const wakes=(d,stages,facts)=>controllerWakeTimes(lifeWith(d,stages,facts),expeditionRegistry).get(d.id);

test('no helper in the game sleeps while one of its actions could start',()=>{
 let seed=20261226,asleep=0;const draw=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/2147483648*n);};
 for(const d of helpers) {
  const rules=used(d),rows=combinations(storiesOf(d));
  for(let i=0;i<400;i++) {
   const stages=rows[i%rows.length],own={},all={};
   for(const r of rules) {
    const near=[r.value,typeof r.value==='number'?r.value-1:typeof r.value==='boolean'?!r.value:'other'];
    if(story(r.fact)) all[r.fact]=stages[story(r.fact)];
    else if(r.fact==='clock') all.clock=NOW;
    else if(draw(8)) {all[r.fact]=near[draw(4)?0:1];if(r.fact.startsWith('actor.'))own[r.fact.slice(6)]=all[r.fact];}
   }
   if(wakes(d,stages,own)<=NOW+1) continue;
   asleep++;
   for(const a of d.actions) {
    // The game asks an action's own condition and then its command's. Both have to hold.
    const starts=conditions(a).every(rule=>evaluateRule(rule,all).met);
    assert.ok(!starts,`${d.id} sleeps through ${a.commandId||a.kind} with ${JSON.stringify(all)}`);
   }
  }
 }
 assert.ok(asleep>1000,`the check has to meet sleeping helpers, met ${asleep}`);
});
test('a helper that waits on a story sleeps at every stage where none of its actions could start',()=>{
 let checked=0;
 for(const d of helpers) for(const stages of combinations(storiesOf(d))) {
  if(!storiesOf(d).length||d.actions.some(a=>conditions(a).length?conditions(a).every(rule=>possible(rule,stages)):true)) continue;
  checked++;
  assert.equal(wakes(d,stages),Infinity,`${d.id} is asked again every minute with its story at ${JSON.stringify(stages)}, and none of its actions could start`);
 }
 assert.ok(checked>=20,`met ${checked} finished stories`);
});

// These wait on facts worked out from the rest of the life (who has joined, what is in stock, a bell ringing). The game can't tell
// ahead of time when those change, so it asks every minute. Each one costs time in every long wait: add a name only with a reason.
const ASKED_EVERY_MINUTE=new Set([
 'book.lotm.workshop-bell.clerk-routine', 'book.paradise.campaign.hank_controller', 'book.paradise.campaign.krieg_controller',
 'village.helper_controller', 'field.survey_controller', 'field.works.spirit', 'field.works.artisan', 'field.works.courier', 'field.works.rack',
 'field.works.freighter', 'remainder_livelihood.orr_controller', 'remainder_livelihood.vale_controller', 'remainder_livelihood.lio_controller',
 'remainder_home.resident_controller', 'remainder_consequences.brin_collection', 'remainder_consequences.corin_route',
 'causal.story.mortal.courier_controller', 'causal.story.covenant.courier_controller', 'causal.story.anchor.courier_controller',
 'causal.story.witness_controller', 'causal.story.keeper_controller', 'world.completion.learning.neri_controller', 'lore.work.neri_controller',
 'lore.work.orr_controller', 'lore.warning.orr_controller', 'lore.warning.ressa_controller'
]);
test('a new helper can sleep, or is named here',()=>{
 const other=v=>typeof v==='number'?v-1:typeof v==='boolean'?!v:'other';
 for(const d of helpers) {
  const own=Object.fromEntries(used(d).filter(r=>r.fact.startsWith('actor.')).map(r=>[r.fact.slice(6),other(r.value)]));
  const rests=combinations(storiesOf(d)).some(stages=>wakes(d,stages,own)>NOW+1||wakes(d,stages)>NOW+1);
  assert.ok(rests||ASKED_EVERY_MINUTE.has(d.id),`${d.id} is asked every minute of the game, for good. Give its actions a condition on the clock, a story's stage or its own stored facts`);
  assert.ok(!rests||!ASKED_EVERY_MINUTE.has(d.id),`${d.id} can sleep now, take it off the list`);
 }
});
