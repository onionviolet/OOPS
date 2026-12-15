import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../src/harvest.js';
import {createStreams,keyedUnit} from '../src/seeded_streams.js';
const ctx={clock:0,skill:0,tool:100};
test('the shortage hint and the whole or partial harvest agree on both sides of the yield change',()=>{
    for(const skill of [24,25])for(const choice of ['whole','fang']){
        const {outputs}=h.planHarvest(specimen(),choice,{...ctx,skill});
        const count=h.harvestPartCount('fang',skill);
        assert.equal(count,skill===25?3:2);
        assert.equal(outputs.find(row=>row.part==='fang').count,count);
        assert.equal(h.harvestPartCount('pelt',skill),1);
    }
});
const specimen=(damage={hits:1,crits:0,overkill:0,type:'physical'})=>h.drawSpecimen({species:'Wolf rat',key:'kill1',clock:0,damage},()=>.5);
test('species partition replaces only supported drops, wall body plan is distinct',()=>{assert.equal(h.replacedHarvestDrop('Wolf rat','Rat pelt'),true);assert.equal(h.replacedHarvestDrop('Elite wolf rat guardian','Weak monster bone'),false);assert.equal(h.replacedHarvestDrop('Wolf','Wolf pelt'),false);assert.deepEqual(h.partNames('Wall rat'),['tail','fang']);});
test('same saved seed and kill key replay specimen without mutable cursor',()=>{const a={rng:1,streams:createStreams(12)},b=structuredClone(a);const draw=s=>h.drawSpecimen({species:'Wolf rat',key:'k123',clock:6},k=>keyedUnit(s,'loot@base.frontier',k));assert.deepEqual(draw(a),draw(b));assert.deepEqual(a,b);assert.equal(a.streams.cells['loot@base.frontier'],undefined);});
test('preview is pure and whole versus single part conserve outputs, time and XP',()=>{const s=specimen(),before=structuredClone(s),whole=h.planHarvest(s,'whole',ctx),one=h.planHarvest(s,'tail',ctx);assert.deepEqual(s,before);assert.equal(whole.outputs.length,3);assert.equal(one.outputs.length,1);assert.ok(whole.minutes>one.minutes);assert.equal(h.planHarvest(s,'whole',{...ctx,tool:0}).minutes,whole.minutes*2);assert.equal(h.planHarvest(s,'fang',{...ctx,skill:25}).outputs[0].count,3);assert.ok(whole.xp>one.xp);assert.equal(one.outputs[0].count,1);assert.throws(()=>h.planHarvest(s,'gland',ctx));});
test('overkill hits critical and type reduce completeness, skill tool freshness affect quality',()=>{const clean=specimen(),messy=specimen({hits:10,crits:3,overkill:2,type:'fire'});assert.equal(h.harvestGrade(clean,ctx,'pelt').completeness,'whole');assert.equal(h.harvestGrade(messy,ctx,'pelt').completeness,'scraps');for(const damage of [{hits:2,crits:0,overkill:0,type:'physical'},{hits:1,crits:1,overkill:0,type:'physical'},{hits:1,crits:0,overkill:1,type:'physical'},{hits:1,crits:0,overkill:0,type:'fire'}])assert.ok(h.harvestGrade(specimen(damage),ctx,'pelt').integrity<100);assert.ok(h.harvestGrade(clean,{...ctx,skill:80},'pelt').quality>h.harvestGrade(clean,ctx,'pelt').quality);assert.ok(h.harvestGrade(clean,{...ctx,tool:0},'pelt').quality<h.harvestGrade(clean,ctx,'pelt').quality);assert.ok(h.harvestGrade(clean,{...ctx,clock:240},'pelt').quality<h.harvestGrade(clean,ctx,'pelt').quality);});
test('take one consumes specimen, cancel returns it, pending slot reserved at cap',()=>{const state=h.createHarvest();for(let i=0;i<h.HARVEST_CAP;i++)h.addCarcass(state,{...specimen(),key:`k${i}`},ctx);h.beginHarvest(state,'Wolf rat','tail',ctx);h.addCarcass(state,{...specimen(),key:'overflow'},ctx);assert.equal(state.left,1);h.cancelHarvest(state);assert.equal(state.lots['Wolf rat'].length,24);h.beginHarvest(state,'Wolf rat','tail',ctx);const out=h.advanceHarvest(state,1,ctx);assert.equal(out[0].outputs.length,1);assert.equal(state.lots['Wolf rat'].length,23);});
test('manual processing takes the exact selected specimen and a stale key never falls through to its replacement',()=>{const state=h.createHarvest(),first={...specimen(),key:'first',born:3},chosen={...specimen({hits:8,crits:2,overkill:1,type:'blunt'}),key:'chosen',born:11};h.addCarcass(state,first,ctx);h.addCarcass(state,chosen,ctx);const plan=h.beginHarvest(state,'Wolf rat','tail',ctx,false,'chosen');assert.equal(state.job.specimen.key,'chosen');assert.equal(plan.outputs[0].completeness,h.harvestGrade(chosen,ctx,'tail').completeness);h.cancelHarvest(state);assert.deepEqual(state.lots['Wolf rat'].map(s=>s.key),['chosen','first']);const before=structuredClone(state);assert.throws(()=>h.beginHarvest(state,'Wolf rat','tail',ctx,false,'vanished'),/no longer available/);assert.deepEqual(state,before);});
test('age affects freshness quality while damage affects completeness; cancellation and reload keep birth clock',()=>{const clean=specimen(),old={...clean,key:'old',born:0},fresh={...clean,key:'fresh',born:230},damaged=specimen({hits:12,crits:2,overkill:1,type:'fire'});const freshGrade=h.harvestGrade(fresh,{...ctx,clock:230},'pelt'),oldGrade=h.harvestGrade(old,{...ctx,clock:230},'pelt'),damageGrade=h.harvestGrade(damaged,{...ctx,clock:0},'pelt');assert.ok(oldGrade.quality<freshGrade.quality);assert.equal(oldGrade.completeness,freshGrade.completeness);assert.ok(damageGrade.integrity<100);assert.ok(damageGrade.quality>h.harvestGrade(damaged,{...ctx,clock:240},'pelt').quality);const state=h.createHarvest();h.addCarcass(state,old,ctx);h.beginHarvest(state,'Wolf rat','tail',ctx,false,'old');h.cancelHarvest(state);const reloaded=h.validateHarvest(JSON.parse(JSON.stringify(state)),230);assert.equal(reloaded.lots['Wolf rat'][0].born,0);assert.equal(reloaded.lots['Wolf rat'][0].key,'old');assert.equal(h.harvestGrade(reloaded.lots['Wolf rat'][0],{...ctx,clock:230},'pelt').freshness,oldGrade.freshness);});
test('long tick records the actual completion minute and does not advance the next auto job',()=>{const setup=()=>{const s=h.createHarvest();h.addCarcass(s,{...specimen(),key:'first'},ctx);h.beginHarvest(s,'Wolf rat','tail',ctx);return s;};const long=setup(),small=setup();h.advanceHarvest(long,10,{...ctx,clock:10});h.advanceHarvest(small,1,{...ctx,clock:1});h.advanceHarvest(small,9,{...ctx,clock:10});assert.equal(long.last.clock,1);assert.deepEqual(long.last.outputs,small.last.outputs);const next={...specimen(),key:'next'};long.auto=true;h.addCarcass(long,next,ctx);h.advanceHarvest(long,10,{...ctx,clock:20});assert.equal(long.job.specimen.key,'next');assert.equal(long.job.remaining,4);});
test('ten thousand kills keep lot bounded and auto overflow preserves finished outputs, exact replay',()=>{const run=()=>{const s=h.createHarvest();s.auto=true;let parts=0;for(let i=0;i<10000;i++){const out=h.addCarcass(s,{...specimen(),key:`k${i}`},ctx);parts+=out?.outputs.reduce((n,p)=>n+p.count,0)??0;h.advanceHarvest(s,1,{...ctx,clock:i}).forEach(o=>parts+=o.outputs.reduce((n,p)=>n+p.count,0));assert.ok(s.lots['Wolf rat'].length+Number(!!s.job)<=24);}return {s,parts};};const a=run(),b=run();assert.deepEqual(a,b);assert.equal(a.s.left,0);assert.equal(a.parts,a.s.processed*4);});
test('material keys bound stack cardinality and mixed recipe quality follows actual spends',()=>{const key=h.gradedKey('Rat pelt',85,'whole');assert.equal(h.validateGradedKey(key).quality,85);for(const k of ['{"id":"Rat pelt","quality":86,"completeness":"whole"}','{"id":"Wolf pelt","quality":85,"completeness":"whole"}'])assert.throws(()=>h.validateGradedKey(k));assert.equal(h.consumedHarvestQuality([{items:[{item:{quality:50},count:2},{item:{quality:100},count:8}]}],[{count:6}],1),85);assert.equal(h.consumedHarvestQuality([{items:[{item:{},count:6}]}],[{count:6}],1),null);});
test('damage record remembers all landed strikes and overkill after zero clamp',()=>{let d=h.damageRecord(null,{health:20,maxHealth:20,damage:5,hits:2});d=h.damageRecord(d,{health:15,maxHealth:20,damage:35,critical:true,type:'cut'});assert.deepEqual(d,{hits:3,crits:1,overkill:1,type:'cut'});});
test('optional owner loads unchanged and pending/completed state JSON roundtrip validates',()=>{assert.equal(h.validateHarvest(undefined),null);const s=h.createHarvest();h.addCarcass(s,specimen(),ctx);h.beginHarvest(s,'Wolf rat','whole',ctx);const saved=structuredClone(s);assert.deepEqual(h.validateHarvest(saved),s);h.advanceHarvest(saved,4,{...ctx,clock:4});assert.equal(saved.processed,1);assert.deepEqual(h.validateHarvest(JSON.parse(JSON.stringify(saved))),saved);});
test('import rejects newer owners bad specimen grade future freshness duplicate claims and cap overflow',()=>{const good=h.createHarvest();h.addCarcass(good,specimen(),ctx);for(const mutation of [s=>s.schema=2,s=>s.revision=2,s=>s.lots['Wolf rat'][0].draw=2,s=>s.lots['Wolf rat'][0].damage.hits=-1,s=>s.lots['Wolf rat'][0].born=1,s=>s.lots['Wolf rat'].push(structuredClone(s.lots['Wolf rat'][0])),s=>s.lots['Wolf rat']=Array(25).fill(s.lots['Wolf rat'][0])]){const bad=structuredClone(good);mutation(bad);assert.throws(()=>h.validateHarvest(bad,0));}assert.throws(()=>h.validateHarvestEnvelope({inventories:{chest:{'{"id":"Rat pelt","quality":5,"completeness":"whole"}':{count:1}}}}));const envelope={harvest:good,inventory:{[h.gradedKey('Rat pelt',85,'whole')]:{count:1}}};assert.equal(h.validateHarvestEnvelope(envelope,0),envelope);});
test('pending reserved slot survives long fight and cancel at cap without exceeding cap',()=>{const s=h.createHarvest();for(let i=0;i<h.HARVEST_CAP;i++)h.addCarcass(s,{...specimen(),key:`s${i}`},ctx);h.beginHarvest(s,'Wolf rat','whole',ctx);for(let i=0;i<10000;i++)h.addCarcass(s,{...specimen(),key:`overflow${i}`},ctx);h.validateHarvest(s);h.cancelHarvest(s);h.validateHarvest(s);assert.equal(s.lots['Wolf rat'].length,24);assert.equal(s.left,10000);});
test('legacy quality-only material keys are preserved without a newly imposed grade restriction',()=>{for(const id of h.GRADED_IDS){const key=JSON.stringify({id,quality:68});assert.deepEqual(h.validateGradedKey(key),{id,quality:68});}});
test('loot-stream specimen flood persists halfway then replays exact next specimens outputs and counters',()=>{const run=()=>{let s=h.createHarvest(),rng={rng:1,streams:createStreams(941)};s.auto=true;const inventory={};for(let i=0;i<10000;i++){if(i===5000){s=JSON.parse(JSON.stringify(s));rng=JSON.parse(JSON.stringify(rng));h.validateHarvest(s);}const carcass=h.drawSpecimen({species:h.HARVEST_SPECIES[i%5],key:`kill:${i}`,clock:i,damage:{hits:1+i%20,crits:Math.min(i%3,1+i%20),overkill:(i%6)/3,type:['physical','cut','blunt','fire','magic'][i%5]}},key=>keyedUnit(rng,'loot@base.frontier',key));const grant=plan=>plan?.outputs.forEach(o=>inventory[o.item_key]=(inventory[o.item_key]??0)+o.count);grant(h.addCarcass(s,carcass,{...ctx,clock:i}));h.advanceHarvest(s,1,{...ctx,clock:i}).forEach(grant);h.validateHarvest(s,i);}return {s,inventory,rng};};assert.deepEqual(run(),run());});
test('processing keeps the original work total across tool changes and current-format restoration',()=>{
 const s=h.createHarvest();h.addCarcass(s,specimen(),ctx);h.beginHarvest(s,'Wolf rat','whole',ctx);
 assert.equal(s.job.total,4);h.advanceHarvest(s,1,{...ctx,clock:1,tool:0});assert.equal(s.job.total,4);assert.equal(s.job.remaining,3);
 const restored=JSON.parse(JSON.stringify(s));h.validateHarvest(restored,1);assert.equal(restored.job.total,4);
 assert.throws(()=>h.validateHarvest({...restored,job:{...restored.job,total:2}},1));
 const legacy=structuredClone(restored);delete legacy.job.total;assert.equal(h.validateHarvest(legacy,1),legacy,'old remaining-only work remains valid without invented progress');
});

test('finite routine counts settled outputs across pause reload resume and exact overflow boundary',()=>{
 const s=h.createHarvest();for(let i=0;i<24;i++)h.addCarcass(s,{...specimen(),key:`routine:${i}`},ctx);
 h.setHarvestRoutine(s,2,0);h.advanceHarvest(s,1,{...ctx,clock:1});assert.ok(s.job);
 // The pending carcass reserves the final completion when overflow arrives.
 const extra=h.addCarcass(s,{...specimen(),key:'overflow-a'},ctx);assert.equal(extra.outputs.length,3);assert.equal(s.routine.completed,1);
 h.addCarcass(s,{...specimen(),key:'overflow-b'},ctx);assert.equal(s.left,1);assert.equal(s.routine.completed,1);
 h.pauseHarvestRoutine(s);const restored=JSON.parse(JSON.stringify(s));h.validateHarvest(restored,1);
 h.advanceHarvest(restored,4,{...ctx,clock:5});assert.equal(restored.routine.completed,2);assert.equal(restored.routine.status,'complete');assert.equal(restored.auto,false);assert.equal(restored.job,null);
 assert.equal(Object.values(restored.routine.outputs).reduce((a,b)=>a+b,0),8);h.validateHarvest(restored,5);
 assert.throws(()=>h.resumeHarvestRoutine(restored));const bad=structuredClone(restored);bad.routine.completed++;assert.throws(()=>h.validateHarvest(bad,5));
});
test('paused routine resumes with remaining target and cancel returns the pending exact carcass',()=>{
 const s=h.createHarvest();for(let i=0;i<3;i++)h.addCarcass(s,{...specimen(),key:`resume:${i}`},ctx);
 h.setHarvestRoutine(s,3,0);h.advanceHarvest(s,1,ctx);h.pauseHarvestRoutine(s);h.advanceHarvest(s,4,{...ctx,clock:4});assert.equal(s.routine.completed,1);assert.equal(s.job,null);
 h.resumeHarvestRoutine(s);h.advanceHarvest(s,1,{...ctx,clock:5});const pending=s.job.specimen.key;h.cancelHarvestRoutine(s);assert.equal(s.routine.status,'cancelled');assert.equal(s.auto,false);assert.ok(s.lots['Wolf rat'].some(x=>x.key===pending));h.validateHarvest(s,5);
 const stages=h.harvestWorkStages({specimen:specimen(),choice:'whole',total:8});assert.deepEqual(stages.map(x=>x.duration),[4,2,2]);
});

test('Dunstan records only the latest shown pelt and its visible grade', () => {
    const state = h.createHarvest();
    h.finishHarvest(state, specimen(), 'pelt', ctx);
    const oldSave = structuredClone(state);
    assert.equal(h.validateHarvest(oldSave, 1), oldSave);
    assert.throws(() => h.recordPeltAppraisal(state, {clock: 1, traderCanSeePelt: false}), /Bring the last pelt/);
    assert.deepEqual(state, oldSave);
    h.recordPeltAppraisal(state, {clock: 1, traderCanSeePelt: true});
    const visible = h.lastHarvestPelt(state);
    assert.deepEqual(state.last.appraisal, {observer: 'villageTrader', at: 1, quality: visible.quality,
        completeness: visible.completeness});
    const reload = JSON.parse(JSON.stringify(state));
    assert.deepEqual(h.validateHarvest(reload, 1), state);
    assert.throws(() => h.recordPeltAppraisal(state, {clock: 1, traderCanSeePelt: true}));
    assert.throws(() => h.validateHarvest(reload, 0));
    assert.throws(() => h.validateHarvest({...reload, last: {...reload.last,
        appraisal: {...reload.last.appraisal, cause: 'some hidden result'}}}, 1));
    h.finishHarvest(state, {...specimen(), key: 'next'}, 'tail', {...ctx, clock: 2});
    assert.equal(h.lastHarvestPelt(state), null);
    assert.equal(state.last.appraisal, undefined);
});
