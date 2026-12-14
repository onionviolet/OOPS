import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpansionState} from '../src/expansion_engine.js';
import {createDurability,canonicalDurabilityKey} from '../src/absorb_e2/durability.js';
import {SALVAGE,inspectGarment,quoteSalvage,stageSalvage} from '../src/absorb_p23/salvage/salvage.js';
import {leatherworkView} from '../src/absorb_p23/salvage/workbench.js';
import {componentCraftEntries} from '../src/processed_materials.js';
import {loadNative} from './helpers/native_loader.mjs';
import {kitLabel} from '../src/ui/kit_use.js';
import {resultRange} from '../src/crafting_selection_detail.js';

const key=(id,quality,copy)=>JSON.stringify({id,quality,e2_instance:copy});
const pants=key('Cheap leather pants',40),weak=key(SALVAGE.tool,40),sound=key(SALVAGE.tool,65);
const world='base.frontier',maker={world,location:'Village'};
function bench() {
    const context={state:createExpansionState(62),...maker,money:35,skillLevel:1,equipment:{player:{}},favorites:{},
        durability:createDurability({schema:1,enabled:false}),getItem:JSON.parse,
        gameplay:{player:{inventory:{[weak]:1,[sound]:1,[pants]:2},skills:{Crafting:{enabled:true,xp:0}},reputation:{}}}};
    const host={history:()=>context.saved,context:()=>context,known:()=>true,canCraft:()=>true,canSpend:()=>true};
    const view=(selection={},where=maker)=>{
        const stock=Object.fromEntries(Object.entries(context.gameplay.player.inventory).map(([k,count])=>[k,{item:JSON.parse(k),count}]));
        return leatherworkView(stock,host,context.durability,where,{open:true,...selection});
    };
    return {context,view,host};
}
test('inspect isolates one carried garment while durability is off, keeping the other, time, skill and money',async()=>{
    const {context:c,view}=bench();
    const native=await loadNative(`
        import {item_templates,Tool} from './src/items.js';
        import {salvageItemSpecifications} from './src/absorb_p23/salvage/salvage.js';
        for(const spec of salvageItemSpecifications)item_templates[spec.id]=new Tool({...spec,name:spec.id});
        export {getItemFromKey} from './src/items.js';
    `,{logLevel:'error'});
    c.getItem=native.getItemFromKey;
    c.favorites[pants]=true;
    assert.match(view({toolKey:sound}).reason,/favorite/);
    assert.throws(()=>inspectGarment(c,pants),/favorite/);
    delete c.favorites[pants];
    assert.equal(view({toolKey:sound}).inspect,true);
    const initial=structuredClone(c.gameplay);
    const {copyKey,plan}=inspectGarment(c,pants);
    assert.deepEqual(c.gameplay,initial);
    assert.equal(c.durability.serialize().nextId,1);
    assert.equal(canonicalDurabilityKey(copyKey),pants);
    assert.equal(plan.gameplay.player.inventory[pants],1);
    assert.equal(plan.gameplay.player.inventory[copyKey],1);
    assert.equal(plan.state.clock,c.state.clock);
    assert.equal(plan.external.money,c.money);
    assert.equal(plan.gameplay.player.skills.Crafting.xp,0);
    assert.equal(plan.nativePatch.equipment_durability.enabled,false);
    c.gameplay=plan.gameplay;c.state=plan.state;c.durability=createDurability(plan.nativePatch.equipment_durability);
    assert.match(view({toolKey:sound}).reason,/Choose a garment/);
    assert.throws(()=>inspectGarment(c,copyKey),/inspection/);
    assert.equal(view({toolKey:weak,itemKey:copyKey}).action.count,1);
    assert.equal(view({toolKey:sound,itemKey:copyKey}).action.count,2);
});
test('disappearing stock never selects another physical copy, and closed or busy workshops do not inspect',()=>{
    const {context:c,view,host}=bench(),inventory=c.gameplay.player.inventory;
    assert.match(view().reason,/Choose the kit/);
    delete inventory[weak];
    assert.equal(view().kit.key,sound);
    assert.equal(view({toolKey:weak}).kit,null);
    assert.equal(view({itemKey:'stale'}).item,null);
    host.context=()=>{throw Error('should not quote');};
    assert.equal(view({open:false}).action,undefined);
    assert.match(view({}, {...maker,blocked:'still busy'}).reason,/busy/);
    assert.match(view({}, {...maker,location:'Shack'}).reason,/Village/);
    delete inventory[sound];assert.equal(view(),null);
});
test('only actual leather from the last receipt offers its product, even among similar pairs',()=>{
    const {context:c,view,host}=bench(),copy=key('Cheap leather pants',40,'e2.9');
    c.gameplay.player.inventory[copy]=1;
    const offer=quoteSalvage(c,{recipe:SALVAGE.reclaim,itemKey:copy,toolKey:sound,sequence:c.state.sequence});
    const p=stageSalvage({...c,materialClock:100},{...offer,itemKey:copy});
    c.gameplay=p.gameplay;c.state=p.state;c.saved=p.nativePatch.p23_salvage;
    const leather=p.receipt.outputKey,stock=c.gameplay.player.inventory;
    assert.equal(view().shoes.key,leather);
    host.canSpend=()=>false;assert.equal(view().shoes,undefined);host.canSpend=()=>true;
    host.known=()=>false;assert.equal(view().shoes,undefined);host.known=()=>true;
    const pair=componentCraftEntries({parsedKey:{id:'Cheap leather shoes'},allocations:[{item_key:leather,count:2}],crafted:{65:1},clock:101,world})[0].item_key;
    delete stock[leather];stock[key('Cheap leather shoes',65)]=1;
    assert.equal(view().made,undefined);
    stock[pair]=1;assert.equal(view().made.key,pair);
    delete stock[pair];assert.equal(view().made,undefined);
});
test('the physical vest retains its separate survey lesson and conditional bounty',()=>{
    const {context:c,view}=bench(),vest=key('Leather vest',100,'e2.12');
    c.gameplay.player.inventory[vest]=1;
    const offer=view({toolKey:sound,itemKey:vest}).action;
    assert.ok(offer.lesson);assert.equal(offer.bounty,5);
    assert.equal(offer.material,'Piece of wolf leather');
    assert.equal(offer.shoes,'Enough for Shoes.');
    const plan=stageSalvage(c,{...quoteSalvage(c,{recipe:SALVAGE.salvage,itemKey:vest,toolKey:sound,sequence:c.state.sequence}),itemKey:vest});
    c.gameplay=plan.gameplay;c.state=plan.state;c.saved=plan.nativePatch.p23_salvage;
    assert.equal(view().shoes.key,plan.receipt.outputKey);
    assert.notEqual(view().shoes.key,SALVAGE.material);
    assert.equal(view().shoes.pieces,plan.receipt.outputCount);
});
test('a traded kit has no fictional maker or date, and only changing values show a range',()=>{
    assert.equal(kitLabel({key:sound}),'Quality 65');
    assert.equal(resultRange(0,0),'0');
    assert.equal(resultRange(1.05,1.05),'1.05');
    assert.equal(resultRange(3,5),'3 - 5');
});
