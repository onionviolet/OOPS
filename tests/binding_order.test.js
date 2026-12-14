import test from 'node:test';
import assert from 'node:assert/strict';
import {startOrder,workOrder,readOrder,orderFact} from '../src/binding_order.js';

const make=(target=3,budget=20,reserve=0)=>startOrder({target,budget,reserve},
    {eligible:true,repeat:'fold',spend:[{key:'lot'}]},'Fold');
function play(ticks,initial=make(),left=3) {
    let order=initial;
    for(const n of ticks) order=workOrder(order,n,{stock:()=>left,quote:o=>({eligible:true,minutes:o.done===2?4:5,spend:[{key:'lot'}]}),finish:()=>left--});
    return {order,left};
}
test('one-minute and batched work agree through practice, with no double charge after loading',()=>{
    const whole=play([60]);
    assert.deepEqual(whole,play(Array(60).fill(1)));
    assert.equal(whole.order.spent,14);
    assert.equal(whole.left,0);
    const partial=play([3]).order;
    const restored=readOrder({[orderFact]:JSON.stringify(partial)});
    assert.deepEqual(play([11],restored),whole);
    assert.deepEqual(play([60],{...partial,status:'paused'}).order.partial,3);
});
test('reserve and time budget protect the next full unit',()=>{
    assert.match(play([20],make(3,20,2)).order.reason,/reserve/);
    assert.equal(play([20],make(3,20,2)).left,2);
    assert.equal(play([20],make(3,9)).order.spent,5);
    assert.throws(()=>make(0));
    assert.throws(()=>make(2.2));
    assert.throws(()=>readOrder({[orderFact]:JSON.stringify({...make(),done:5})}));
});

import {sameGradeLot} from '../src/binding_order.js';
test('an order that allows substitutes moves to a carried lot of the same grade when its lot runs out',()=>{
    const lot=(q,batch)=>JSON.stringify({id:'Rat pelt',quality:q,completeness:'damaged',lineage:{batch}});
    const a=lot(80,1),b=lot(80,2),c=lot(75,3);
    const stock={[a]:1,[b]:1,[c]:4};
    assert.equal(sameGradeLot(a,stock),b);
    assert.equal(sameGradeLot(a,{[a]:0,[c]:4}),null,'a weaker lot is never swapped in');
    const order=startOrder({target:2,budget:20,reserve:0},{eligible:true,repeat:'fold',spend:[{key:a}]},'Fold');
    const used=[];
    const run=refill=>workOrder(order,20,{stock:k=>stock[k]||0,refill,
        quote:o=>({eligible:(stock[o.key]||0)>0,reason:'Choose a carried hide.',minutes:5,spend:[{key:o.key}]}),
        finish:offer=>{stock[offer.spend[0].key]--;used.push(offer.spend[0].key);}});
    const done=run(k=>sameGradeLot(k,stock));
    assert.equal(done.status,'finished');assert.equal(done.done,2);assert.deepEqual(used,[a,b]);
});
