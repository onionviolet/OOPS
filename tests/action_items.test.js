import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNative} from './helpers/native_loader.mjs';
import {GRAIN_APPLE_ACTION} from '../src/village_grain_cart.js';

const {locations,dialogues,GameAction}=await loadNative(`
    export {locations} from "./src/data/locations.js";
    export {dialogues} from "./src/data/dialogues.js";
    export {GameAction} from "./src/models/game_action.js";
`);
const costs=(action,won)=>action.getItemCosts(won).map(([id,term])=>[id,term.count]);

test('declared handovers charge only the successful outcome',()=>{
    const handovers=Object.values(dialogues).flatMap(d=>Object.values(d.actions||{}));
    for(const [id,item,count] of [
        ['bonemeal1','Bonemeal',50],['bonemeal2','Bonemeal',50],
        ['swampcook deliver','Crab meat',60],['swamptailor deliver','Flax',200],
        ['swamptanner deliver 1','Alligator skin',60],['swamptanner deliver 2','Giant snake skin',60],
        ['swampscout help','Healing potion',1],
    ]) {
        const action=handovers.find(a=>a.action_id===id);
        assert.deepEqual(costs(action,true),[[item,count]],id);
        assert.deepEqual(costs(action,false),[],id);
    }
    const bridge=locations.Village.actions['bridge mat delivery'];
    assert.deepEqual(costs(bridge,true),[['Wood log',100],['Stone brick',500]]);
    assert.deepEqual(costs(bridge,false),[]);
    for(const action of [locations['Nearby cave'].actions['climb the mountain'],locations['Lake beach'].actions['rappel waterfall']]){
        assert.deepEqual(costs(action,true),[['Coil of rope',1]]);
        assert.deepEqual(costs(action,false),[]);
    }
});

test('a check alone charges nothing and an existing attempt cost is counted once',()=>{
    const cart=locations.Village.actions[GRAIN_APPLE_ACTION];
    assert.deepEqual(costs(cart,true),[['Apple',2]]);
    const example=new GameAction({action_id:'test.start-items',start_conditions:{items_by_id:{
        Wool:{count:2},Apple:{count:1,remove_on_fail:true},Flax:{count:3,remove_on_success:true}
    }}});
    assert.deepEqual(costs(example,true),[['Flax',3]]);
    assert.deepEqual(costs(example,false),[['Apple',1]]);
});
