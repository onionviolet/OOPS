import assert from 'node:assert/strict';
import test from 'node:test';
import {loadNative} from './helpers/native_loader.mjs';
import {farmDelivery,farmTrade} from '../src/quest_delivery.js';

const {dialogues,quests}=await loadNative(`
    export {dialogues} from "./src/data/dialogues.js";
    export {quests} from "./src/quests.js";
`);
const {bonemeal1,bonemeal2}=dialogues['farm supervisor'].actions;
const key=JSON.stringify({id:'Bonemeal'}),quest=quests['Bonemeal delivery'];
const terms={key,quest,action:bonemeal1,items:{[key]:{count:51}},active:true};
const pick=(count,item_key=key)=>({item_key,count});

test('only a learned order shows its actual price, requirement and owned count',()=>{
    assert.equal(farmDelivery({...terms,active:false}),null);
    assert.equal(farmDelivery({...terms,action:null}),null);
    assert.deepEqual(farmDelivery(terms),{key,need:50,have:51,pay:6000});
    assert.deepEqual(farmDelivery({...terms,action:bonemeal2,active:false}),{key,need:50,have:51,pay:2500});
    assert.equal(farmDelivery({...terms,items:{}}).have,0);
    const revised={action_id:bonemeal1.action_id,getStartItems:()=>({Bonemeal:{count:30,remove_on_success:true}})};
    assert.equal(farmDelivery({...terms,action:revised}).need,30);
});
test('a pending deal previews only the net change without reserving the order',()=>{
    const order=Object.freeze(farmDelivery(terms)),other=pick(80,JSON.stringify({id:'Rat fang'}));
    assert.equal(farmTrade(null,[pick(1)],[]),null);
    assert.equal(farmTrade(order,[],[other]),null);
    assert.equal(farmTrade(order,[pick(1)],[pick(1)]),null);
    assert.deepEqual(farmTrade(order,[other,pick(1)],[pick(5)]),{have:51,after:47,need:50});
    assert.deepEqual(farmTrade(order,[pick(1)],[]),{have:51,after:52,need:50});
    assert.equal(terms.items[key].count,51);
});
