import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpansionState,createContentRegistry,validateExpansionState} from '../src/expansion_engine.js';
import {DRAINAGE_SITUATION,drainageLayout,drainageLocation,drainageGate,drainageView,quoteDrainage,stageDrainage,validateDrainage} from '../src/drainage_site.js';
import {fresh as freshPledges,trialView} from '../src/pledges.js';
const registry=createContentRegistry({worlds:[{id:'base.frontier'}],simulation:{situations:[DRAINAGE_SITUATION]}}),wood='{"id":"Rough wood log"}',coal='{"id":"Charcoal"}',rope='{"id":"Survey rope"}',ore='{"id":"Iron ore"}';
function rig(seed=13){let p={state:createExpansionState(seed),external:{money:0},gameplay:{player:{inventory:{[wood]:2,[coal]:30,[rope]:1},skills:{Perception:{xp:0,enabled:true}},reputation:{}}}},location='Village',stats={health:60,max_health:60,stamina:40,max_stamina:40,strength:12},body={id:'native.player.body',form:'human',hands:2,mobile:true,ownerId:'player',controllerId:'player'};
 const context=()=>({root:p.state,clock:p.state.clock,world:'base.frontier',location,body,alive:true,ready:true,stats,inventory:p.gameplay.player.inventory,trialLearning:0,channels:0});
 return {get p(){return p;},context,go(i){location=typeof i==='number'?drainageLocation(i):i;if(p.state.simulation)p.state.simulation.people.player.location=location;},act(r){const c=context(),q=quoteDrainage(p.state,r,c);assert.equal(q.eligible,true,q.reason);const next=structuredClone(p);next.state.clock+=q.minutes;const result=stageDrainage(next,r,c,registry);p=result.plan;stats={...stats,stamina:stats.max_stamina-(p.native?.staminaToFull||0),health:stats.max_health-(p.native?.hpToFull||0)};validateExpansionState(p.state,registry);return result;},reload(){p=JSON.parse(JSON.stringify(p));validateDrainage(p.state);},stats(v){stats={...stats,...v};},view:()=>drainageView(p.state,context())};}
const prepare=seed=>{const r=rig(seed);r.act({id:'scout'});r.go(0);r.act({id:'inspect'});r.go(1);r.act({id:'inspect'});return r;};
test('seeded authored-room layouts vary, stay connected and admit a reachable movable-object objective',()=>{
 const variants=new Set();for(let seed=0;seed<256;seed++){const l=drainageLayout(seed);variants.add(JSON.stringify(l));assert.equal(new Set(l.rooms.map(r=>r.x+','+r.y)).size,l.rooms.length);const seen=new Set([0]);let more=true;while(more){more=false;for(const [a,b]of l.edges)if(a!==5&&b!==5&&(seen.has(a)||seen.has(b))){const n=seen.size;seen.add(a);seen.add(b);if(seen.size>n)more=true;}}assert.equal(seen.size,5);assert.ok(l.edges.some(([a,b])=>a===1&&b===2)&&l.edges.some(([a,b])=>a===2&&b===3));}assert.ok(variants.size>=8);
});
test('native-world truth and actual observations remain distinct; support methods conserve material custody and persist',()=>{
 const r=prepare();assert.equal(r.view().map.nodes.length>=3,true);const publicFrame=JSON.stringify(r.view());assert.doesNotMatch(publicFrame,/"seed"|"remaining":4|"kind":"deposit"/);assert.equal(drainageGate(r.p.state),false);
 r.act({id:'rope'});assert.equal(r.p.gameplay.player.inventory[rope],undefined);assert.equal(drainageGate(r.p.state),true);r.reload();r.act({id:'recover_rope'});assert.equal(r.p.gameplay.player.inventory[rope],1);assert.equal(drainageGate(r.p.state),false);
 r.act({id:'push',to:2});r.go(2);r.act({id:'inspect'});r.go(3);r.act({id:'inspect'});assert.equal(r.view().plateBody,true);assert.equal(drainageGate(r.p.state),false,'leaving your own weight behind cannot be a travel route');r.go(2);r.act({id:'push',to:3});assert.equal(drainageGate(r.p.state),true);r.reload();assert.equal(drainageGate(r.p.state),true);
 const other=prepare();other.act({id:'brace'});assert.equal(other.p.gameplay.player.inventory[wood],undefined);assert.equal(drainageGate(other.p.state),true);other.reload();assert.equal(drainageGate(other.p.state),true);
});
test('explicit attended regional time earns a bounded lesson; finite searches keep source/cargo/loss and risk coherent',()=>{
 const r=prepare(31);r.act({id:'brace'});r.go(5);r.act({id:'inspect'});const initial=quoteDrainage(r.p.state,{id:'search',approach:'quick'},r.context()).risk;const clock=r.p.state.clock;for(let i=0;i<3&&!r.view().lesson;i++)r.act({id:'watch'});assert.ok(r.view().lesson);assert.ok(r.p.state.clock>clock);assert.ok(quoteDrainage(r.p.state,{id:'search',approach:'quick'},r.context()).risk<initial);
 while(r.p.state.worlds['base.frontier'].facts['drainage.remaining']){r.stats({stamina:40});r.act({id:'search',approach:'careful',kit:false});r.reload();}
 const f=r.p.state.worlds['base.frontier'].facts;assert.equal(f['drainage.remaining']+f['drainage.removed']+f['drainage.washed'],4);assert.equal(r.p.gameplay.player.inventory[ore]||0,f['drainage.removed']);assert.equal(r.view().cleared,true);assert.equal(quoteDrainage(r.p.state,{id:'search',approach:'quick'},r.context()).eligible,false);r.go('Village');r.go(5);assert.equal(r.view().remaining,0);
});
test('real failed field work feeds the same bounded learning reader used by tempering, independently of fear',()=>{
 let failed;for(let seed=1;seed<80&&!failed;seed++){const r=prepare(seed);r.act({id:'brace'});r.go(5);r.act({id:'inspect'});while(r.p.state.worlds['base.frontier'].facts['drainage.remaining']){r.stats({stamina:40});r.act({id:'search',approach:'quick',kit:false});if(r.p.state.actors.player.resources['cultivation.fieldFailures']){failed=r;break;}}}assert.ok(failed);
 const n=failed.p.state.actors.player.resources['cultivation.fieldFailures'],s=freshPledges(),skills={combat:1,equilibrium:0,persistence:0},plain=trialView(s,skills),learned=trialView(s,{...skills,fieldLearning:n});assert.ok(learned.risk<plain.risk);assert.equal(s.trial.pressure,0);assert.ok(failed.context().stats.health>=1);validateDrainage(failed.p.state);
});
test('reward caps do not forbid inspection and weak supported bodies pay actual greater handling effort',()=>{
 const r=prepare();r.p.gameplay.player.skills.Perception.enabled=false;const xp=r.p.gameplay.player.skills.Perception.xp;r.go(2);r.act({id:'inspect'});assert.equal(r.p.gameplay.player.skills.Perception.xp,xp);r.go(1);const ordinary=quoteDrainage(r.p.state,{id:'push',to:2},r.context());r.stats({strength:4});const weak=quoteDrainage(r.p.state,{id:'push',to:2},r.context());assert.ok(weak.minutes>ordinary.minutes&&weak.stamina>ordinary.stamina);
});

test('a shortage uses the name Inventory shows, and stamina is not quoted rounded down',()=>{
 const r=prepare();r.p.gameplay.player.inventory[wood]=1;
 const c={...r.context(),itemName:id=>id==='Rough wood log'?'Rat wood log':id};
 assert.equal(quoteDrainage(r.p.state,{id:'brace'},c).reason,'You need 2 × Rat wood log. You carry 1.');
 r.stats({stamina:0.9});assert.doesNotMatch(quoteDrainage(r.p.state,{id:'push',to:2},r.context()).reason,/you have \d/);
});

test('resting says how much stamina it really gave back',()=>{
 let seed=1;while(drainageLayout(seed).rooms[4].kind!=='dry')seed++;
 const r=prepare(seed);r.act({id:'brace'});r.go(5);r.act({id:'inspect'});r.go(4);
 if(!r.view().actions.some(a=>a.id==='rest'))r.act({id:'inspect'});
 r.stats({stamina:30});assert.match(r.act({id:'rest'}).message,/get three stamina back/);
 r.stats({stamina:39});assert.match(r.act({id:'rest'}).message,/are back to full stamina/);
});
