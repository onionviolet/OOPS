import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNative, STANCE_LOCATION_STUBS} from './helpers/native_loader.mjs';
import {createExpansionState} from '../src/expansion_engine.js';
import {initializeExpedition,expeditionRegistry as registry} from '../src/expedition_content.js';
import {createSimulationState} from '../src/simulation_contracts.js';
import {writeBinding} from '../src/binding_methods.js';
import {startOrder,readOrder,orderFact} from '../src/binding_order.js';

// The pure order test reads a live stock variable, so it cannot see staging. This drives the
// registered domain tick: every finished kit replaces plan.gameplay.player.inventory.
const wolf=JSON.stringify({id:'Wolf pelt'}),log=JSON.stringify({id:'Rough wood log'});
let native;
const load=async()=>native||=await loadNative(`
import {item_templates,Tool,getItemFromKey} from './src/items.js';
item_templates['Portable leatherworking kit']=new Tool({id:'Portable leatherworking kit',name:'Portable leatherworking kit',value:30,quality:100,equip_slot:'sickle'});
export {item_templates,getItemFromKey};
export {configureGearWorkshop} from './src/gear_workshop_domain.js';
export {domainRegistry} from './src/domain_registry.js';
export {equipmentDurability as durability} from './src/absorb_e2/durability.js';
export {setToolsState} from './src/tools_domain.js';
`,{stubs:STANCE_LOCATION_STUBS,logLevel:'error'});

async function bench({hides,reserve,target=10,budget=100,lot=wolf}) {
    const n=await load();n.durability.load({enabled:true});n.setToolsState(null);
    const items={};
    const give=(key,count)=>{items[key]={item:n.getItemFromKey(key),count};};
    give(lot,hides);give(log,40);
    const actor={id:'player',getItems:()=>items,getEquipment:()=>({}),
        addToInventory(rows){for(const r of rows){if(items[r.item_key])items[r.item_key].count+=r.count;else give(r.item_key,r.count);}},
        removeFromInventory(rows){for(const r of rows){items[r.item_key].count-=r.item_count;if(!items[r.item_key].count)delete items[r.item_key];}}};
    let root=initializeExpedition(createExpansionState(73));
    root.simulation={...createSimulationState(73),enrolledAt:0};
    root.simulation.people.player={life:'alive',inventory:'native',location:'Village',bornAt:0};
    const facts=root.actors.player.facts;
    Object.assign(facts,{'mender.methodsKnown':true,'mender.practice.fold':1,'mender.lastHide.fold':wolf});
    const saved=writeBinding(facts,{method:'fold',name:'Winter wraps',allowChange:lot!==wolf,expectedKey:wolf});
    facts[saved.key]=saved.value;
    const messages=[];
    n.configureGearWorkshop({actor:()=>actor,templates:n.item_templates,itemFactory:n.getItemFromKey,world:()=> 'base.frontier',location:()=> 'Village',
        skillLevel:()=>10,stationTier:()=>1,clock:()=>1000,writable:()=>true,idle:()=>true,blocked:()=>'',itemOwners:()=>[items],
        assertSpend:()=>{},persist:done=>done(),refresh:()=>{},logMessage:m=>messages.push(m),registry,
        root:()=>root,
        plan:()=>({state:structuredClone(root),external:{money:0},acquisitions:[],unlocks:[],
            gameplay:{player:{inventory:Object.fromEntries(Object.entries(items).map(([k,r])=>[k,r.count])),skills:{},reputation:{}}}}),
        commit:plan=>{
            root=plan.state;
            for(const k of Object.keys(items))if(!plan.gameplay.player.inventory[k])delete items[k];
            for(const [k,count] of Object.entries(plan.gameplay.player.inventory)){if(items[k])items[k].count=count;else give(k,count);}
        }});
    const offer={eligible:true,repeat:'fold',spend:[{key:lot,count:1}]};
    root.actors.player.facts[orderFact]=JSON.stringify(startOrder({target,budget,reserve},offer,'Winter wraps'));
    const tick=minutes=>n.domainRegistry.list().find(d=>d.id==='gear_workshop').tick(minutes);
    const order=()=>readOrder(root.actors.player.facts);
    const kits=()=>Object.entries(items).filter(([k])=>k.includes('Portable leatherworking kit')).reduce((s,[,r])=>s+r.count,0);
    return {tick,order,items,kits,messages};
}

test('one large tick finishes several kits and stops at the hide reserve, never below it',async()=>{
    const b=await bench({hides:12,reserve:7});
    b.tick(60); // room for twelve five-minute kits, as a sleeping tick delivers
    assert.equal(b.items[wolf].count,7,'exactly the reserve remains');
    assert.equal(b.kits(),5);
    assert.equal(b.order().done,5);
    assert.equal(b.order().status,'paused');
    assert.match(b.order().reason,/reserve/i);
    assert.equal(b.items[log].count,35);
});

test('the same tick split into small steps ends at the same stock',async()=>{
    const b=await bench({hides:12,reserve:7});
    for(let i=0;i<60;i++)b.tick(1);
    assert.equal(b.items[wolf].count,7);
    assert.equal(b.kits(),5);
});

test('a zero reserve may use the whole lot in one tick',async()=>{
    const b=await bench({hides:4,reserve:0,target:10});
    b.tick(60);
    assert.equal(b.items[wolf],undefined);
    assert.equal(b.kits(),4);
    assert.equal(b.order().done,4);
});

test('a torn substitute spends one attempt without claiming a finished kit',async()=>{
    const lot=JSON.stringify({id:'Rat pelt',quality:80,completeness:'scraps'});
    const b=await bench({lot,hides:1,reserve:0,target:1,budget:5});
    b.tick(2);
    assert.equal(b.order().partial,2);
    b.tick(3);
    assert.equal(b.items[lot],undefined);
    assert.equal(b.items[log].count,40);
    assert.equal(b.kits(),0);
    assert.equal(b.order().done,0);
    assert.equal(b.order().spent,5);
    assert.equal(b.order().partial,0);
    assert.equal(b.order().status,'finished');
    assert.match(b.messages.at(-1),/0 of 1 kit\. The hide tore/);
    b.tick(20);
    assert.equal(b.order().spent,5);
});
