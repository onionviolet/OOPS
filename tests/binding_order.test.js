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
