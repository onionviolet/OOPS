import test from 'node:test';
import assert from 'node:assert/strict';
import {COPPER_WHISTLE_ID,COPPER_WHISTLE_KEY,copperWhistleItem,copperWhistleGrantEffects} from '../src/lotm_copper_whistle.js';
import {validateSimulationEffect} from '../src/simulation_contracts.js';
import {applySimulationEffects} from '../src/simulation_effects.js';
import {fresh,registry,holds} from './lotm_helpers.js';
import {loadNative} from './helpers/native_loader.mjs';

const grant=p=>applySimulationEffects({state:p.state,gameplay:p.gameplay,external:p.external,acquisitions:[]},copperWhistleGrantEffects(),{actorId:'player'},registry,'book.lotm.test.copper_whistle');

test('the copper whistle template registers, keeps the item key, and is unique and unsellable',async()=>{
 const n=await loadNative(`import './src/data/expedition_items.js';export {item_templates} from './src/items.js';`,{logLevel:'error'});
 const t=n.item_templates[COPPER_WHISTLE_ID];
 assert.ok(t);
 assert.equal(t.getName(),'Copper whistle');
 assert.equal(t.getInventoryKey(),COPPER_WHISTLE_KEY);
 assert.ok(t.tags.unique&&t.tags.unsellable);
 assert.ok(t.value>0,'verifier: value stays a positive integer');
 assert.doesNotMatch(t.description,/zombie|corpse|rise|dead|cemeter/i);
 assert.equal(t.description,copperWhistleItem.description);
});

test('the grant effect validates and puts one whistle in the player inventory',()=>{
 const effects=copperWhistleGrantEffects();
 assert.deepEqual(effects,[{type:'item',actor:'player',key:COPPER_WHISTLE_KEY,amount:1}]);
 effects.forEach(validateSimulationEffect);
 const p=fresh(500);
 assert.equal(holds(p,COPPER_WHISTLE_KEY),0);
 grant(p);
 assert.equal(holds(p,COPPER_WHISTLE_KEY),1);
});

test('an old save without the whistle needs no migration: no whistle key, nothing else changes',()=>{
 const p=fresh(500);
 p.gameplay.player.inventory[JSON.stringify({id:'book.lotm.silver_amulet_blank'})]=2;
 const before=structuredClone(p.gameplay.player.inventory);
 assert.equal(holds(p,COPPER_WHISTLE_KEY),0);
 assert.deepEqual(p.gameplay.player.inventory,before);
 grant(p);
 assert.deepEqual({...p.gameplay.player.inventory,[COPPER_WHISTLE_KEY]:undefined},{...before,[COPPER_WHISTLE_KEY]:undefined});
});
