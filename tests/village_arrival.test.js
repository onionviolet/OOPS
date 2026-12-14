import test from 'node:test';
import assert from 'node:assert/strict';
import {villageWork} from '../src/ui/village_arrival.js';

const frame=(binding,extra={})=>({
    actions:[{id:'gear-workshop'}],
    workshop:{discovered:true,binding,repairer:[{id:'lesson',quote:{eligible:false}}]},
    ...extra
});
const binding={raw:[{key:'a'},{key:'b'}],methods:[]};
const saved={method:'fold',saved:{name:'Light lining',allowChange:false},repeat:{eligible:false}};

test('a fresh start gets no fake resume and a visible craftsman can point to the actual prerequisite',()=>{
    const first=frame(null);
    assert.equal(villageWork(first),null);
    first.people=[{id:'oldCraftsman'}];
    assert.deepEqual(villageWork(first),{line:'Hide preparation',label:'See requirements',section:'repairer'});
    first.workshop.repairer[0].quote.eligible=true;
    assert.equal(villageWork(first).label,'Review lesson');
    first.actions[0].disabled=true;
    assert.equal(villageWork(first),null);
    first.actions[0].disabled=false;
    first.workshop.discovered=false;
    assert.equal(villageWork(first),null);
});

test('lot counts are separate from item quantities and an untagged result promises no success',()=>{
    assert.equal(villageWork(frame({...binding,raw:[]})),null);
    const old=frame({...binding,previous:'tore at the fold'});
    assert.deepEqual(villageWork(old),{line:'Binding · 2 hide lots',label:'Review result',section:'binding'});
    assert.equal(villageWork(frame({...binding,raw:[{key:'one',label:'Pelt ×7'}]})).line,'Binding · 1 hide lot');
    assert.equal(villageWork(frame({...binding,methods:[{method:'brace',label:'Reinforce with saved trim'}]})).line,
        'Learned · Reinforce with saved trim');
});

test('the saved name and allowed changes stay paired with the right section, without choosing a substitute',()=>{
    const alternative={method:'brace',saved:{name:'Strong lining',allowChange:true},repeat:{eligible:true}};
    const f=frame({...binding,methods:[saved,alternative]});
    const before=structuredClone(f);
    assert.deepEqual(villageWork(f),{line:'Strong lining · Substitutes allowed',label:'Review method',section:'method-brace'});
    assert.deepEqual(f,before);
    assert.deepEqual(villageWork(frame({...binding,methods:[saved]})),{
        line:'Light lining · Exact lot only',label:'Review method',section:'method-fold'
    });
});

test('an unfinished order, a torn fold or saved strip takes priority over general method review',()=>{
    const b={...binding,methods:[saved],trim:true,previousKind:'try',
        order:{status:'paused',name:'Travel kit',done:1,target:3}};
    assert.deepEqual(villageWork(frame(b)),{line:'Travel kit · 1 of 3 kits · Paused',label:'Review order',section:'binding'});
    b.order.status='working';
    assert.match(villageWork(frame(b)).line,/Working$/);
    b.order.status='finished';
    assert.equal(villageWork(frame(b)).line,'The last fold tore.');
    b.previousKind='cut';
    assert.equal(villageWork(frame(b)).line,'Reinforcing strip saved');
});
