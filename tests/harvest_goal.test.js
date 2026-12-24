import test from 'node:test';
import assert from 'node:assert/strict';
import * as h from '../src/harvest.js';
import {stageFurnaceStep} from '../src/patient_furnace.js';
import {boot} from '../scripts/headless/runner.mjs';
import {domainRegistry} from '../src/domain_registry.js';
import {configureResourceDomains,setHarvestOwner} from '../src/native_resources_domain.js';

const ctx = clock => ({clock,skill:0,tool:100});
const rat = (key,overkill=0,species='Wolf rat') => h.drawSpecimen({key,species,clock:0,
    damage:{hits:1,crits:0,overkill,type:'physical'}},()=>.5);
function lot(...stock) {
    const s=h.createHarvest();
    for(const specimen of stock) h.addCarcass(s,specimen,ctx(0));
    return s;
}
const mixed=()=>lot(rat('first',1),rat('second'),rat('third'));
const reload=s=>h.validateHarvest(JSON.parse(JSON.stringify(s)));
const tick=(s,clock)=>h.advanceHarvest(s,1,ctx(clock));

test('same lot, one whole pelt vs three carcasses, including the start tick',()=>{
    function run(n,goal){
        const s=mixed(),pelts=[];
        h.setHarvestRoutine(s,n,0,goal);
        let minutes=0;
        while(s.auto&&minutes<20) for(const plan of tick(s,++minutes))
            pelts.push(plan.outputs.find(o=>o.part==='pelt').completeness);
        assert.equal(reload(s).routine.status,'complete');
        assert.equal(s.job,null);
        return {minutes,pelts,left:s.lots['Wolf rat']};
    }
    assert.deepEqual(run(1,'whole'),{minutes:9,pelts:['damaged','whole'],left:[rat('third')]});
    assert.deepEqual(run(3),{minutes:13,pelts:['damaged','whole','whole'],left:[]});
    assert.deepEqual(run(1,'any'),{minutes:5,pelts:['damaged'],left:[rat('second'),rat('third')]});
});

test('whole first stops before restart, old in-progress orders round-trip without a goal',()=>{
    for(const goal of ['whole',undefined]){
        const s=lot(rat('first'),rat('spare'));
        h.setHarvestRoutine(s,1,0,goal);
        tick(s,1);
        if(!goal) assert.ok(!('peltGoal' in s.routine));
        const saved=reload(s);
        assert.deepEqual(saved,s);
        h.advanceHarvest(saved,4,ctx(5));
        assert.equal(saved.job,null);
        assert.equal(saved.lots['Wolf rat'][0].key,'spare');
        assert.equal(saved.auto,false);
    }
});

test('pause, finish damaged, reload, resume or cancel the next carcass',()=>{
    const s=mixed();
    h.setHarvestRoutine(s,1,0,'whole');
    tick(s,1);
    h.pauseHarvestRoutine(s);
    h.advanceHarvest(s,4,ctx(5));
    const paused=reload(s);
    assert.equal(paused.routine.status,'paused');
    assert.equal(h.harvestProgress(paused.routine).damaged,1);
    h.resumeHarvestRoutine(paused);
    tick(paused,6);
    const cancel=reload(paused);
    h.cancelHarvestRoutine(cancel);
    assert.equal(reload(cancel).routine.status,'cancelled');
    assert.deepEqual(cancel.lots['Wolf rat'],[rat('second'),rat('third')]);
    h.advanceHarvest(paused,4,ctx(10));
    assert.equal(reload(paused).routine.status,'complete');
    assert.equal(paused.routine.completed,2);
});

test('empty stock waits through scraps and a peltless rat, malformed goals and false completion fail load',()=>{
    const s=lot(rat('bad',2),rat('bare',0,'Wall rat'));
    h.setHarvestRoutine(s,1,0,'whole');
    for(let i=1;i<=10;i++)tick(s,i);
    assert.equal(reload(s).routine.status,'active');
    assert.deepEqual(h.harvestProgress(s.routine),{value:0,whole:0,damaged:0,scraps:1});
    for(const change of [{peltGoal:'fang'},{peltGoal:null},{peltGoal:{}},{extra:1},{peltGoal:'any'}]){
        const bad=structuredClone(s);
        Object.assign(bad.routine,change);
        assert.throws(()=>reload(bad));
    }
    h.addCarcass(s,rat('later'),ctx(11));
    for(let i=12;i<=16;i++)tick(s,i);
    assert.equal(reload(s).routine.status,'complete');
});

test('overflow counts actual pelts and releases a pending automatic job at capacity',()=>{
    const s=lot(...Array.from({length:h.HARVEST_CAP},(_,i)=>rat(String(i))));
    h.setHarvestRoutine(s,1,0,'whole');
    tick(s,1);
    h.addCarcass(s,rat('extra',1),ctx(2));
    assert.equal(h.harvestProgress(s.routine).value,0);
    assert.ok(s.job);
    h.addCarcass(s,rat('last'),ctx(3));
    assert.equal(reload(s).routine.status,'complete');
    assert.equal(s.job,null);
    assert.equal(s.lots['Wolf rat'].length,h.HARVEST_CAP);
    assert.deepEqual(s.lots['Wolf rat'][0],rat('0'));
});

test('Patient Furnace spends through damage and keeps the remaining bank',()=>{
    const harvest=mixed(),world='base.frontier';
    h.setHarvestRoutine(harvest,1,0,'whole');
    const snapshot={harvest,world,clock:0,context:ctx(0),cheats:{held:{'patient-furnace':{card:{state:{away:{assigned:true,world,bank:20,spent:0}}}}}}};
    const gameplay={player:{inventory:{},skills:{Butchering:{enabled:true,xp:0}}}};
    for(let i=1;i<=9;i++){
        const plan=stageFurnaceStep({state:{clock:i},gameplay},snapshot);
        Object.assign(snapshot,plan.nativePatch,{clock:i,context:ctx(i)});
        if(i===5)assert.equal(snapshot.harvest.routine.status,'active');
    }
    const away=snapshot.cheats.held['patient-furnace'].card.state.away;
    assert.equal(away.bank,11);
    assert.match(away.stop,/finished/);
    assert.equal(snapshot.harvest.lots['Wolf rat'].length,1);
});

test('ordinary play keeps carcasses as default and explains a short pelt order after reload',async t=>{
    const g=await boot(null,{seed:19});
    t.after(()=>g.close());
    const save=await g.save();
    save.harvest=lot(rat('first',1));
    save.availabilities.skill.Butchering=1;
    await g.load(save);
    g.$('#harvest_panel').open=true;
    const goal=g.$('[data-harvest-goal]');
    assert.equal(goal.value,'carcasses');
    goal.value='whole';
    g.$('[data-harvest-target]').value='1';
    g.$('[data-harvest="routine"]').click();
    await g.step(1);
    await g.step(g.snapshot().harvest.job.remaining);
    await g.save();
    await g.reload();
    const text=g.$('[data-harvest-routine]').textContent;
    assert.match(text,/0 of 1 whole pelt · 1 damaged/);
    assert.match(text,/Still need 1 whole pelt/);
    assert.deepEqual(g.errors,[]);
});

test('only a carcass started or finished takes the full save; the minutes between just count down',()=>{
    const s=lot(rat('first'),rat('second'));
    s.auto=true;
    let clock=0,saves=0;
    configureResourceDomains({harvestWritable:()=>true,harvestAutomaticReady:()=>true,harvestReady:()=>true,
        harvestContext:()=>ctx(clock),grantHarvest:()=>{},logMessage:text=>assert.fail(text),
        harvestTransaction:run=>{saves++;run();}});
    setHarvestOwner(s);
    const other=lot(rat('first'),rat('second'));other.auto=true;
    for(clock=1;clock<=30;clock++) {
        domainRegistry.tick(1);
        h.advanceHarvest(other,1,ctx(clock));
        assert.deepEqual(s,other,'the same state minute by minute');
    }
    assert.equal(s.processed,2);
    assert.equal(s.job,null);
    assert.equal(saves,3,'start, finish and start, finish');
    setHarvestOwner(null);
});
