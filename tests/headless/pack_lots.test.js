// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/pack_lots.test.js
// The pack draws a pile of harvest lots as one row. That is a view: the carried items must not change.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';
import {drawSpecimen,settledHarvestPlan} from '../../src/harvest.js';

test('one row for many lots opens, filters and closes without touching a carried item', async t => {
    const game=await boot(null,{seed:87,heroName:'Lot check'});t.after(()=>game.close());
    const {character}=game.internals, doc=game.document;
    for(let i=0;i<14;i++){
        const specimen=drawSpecimen({species:'Wolf rat',key:'lot-'+i,clock:i,damage:{hits:1,crits:0,overkill:0,type:'physical'}},()=>(i%5)/5);
        const plan=settledHarvestPlan(specimen,'pelt',{clock:i,skill:i%3*10,tool:0});
        character.addToInventory(plan.outputs.map(({item_key,count})=>({item_key,count})));
    }
    assert.ok(await game.save(),'the lots are ones the game can save');
    await game.step(1);
    const held=()=>Object.entries(character.getItems()).map(([key,row])=>[key,row.count]).sort();
    const before=held(),pelts=before.filter(([key])=>JSON.parse(key).id==='Rat pelt');
    assert.ok(pelts.length>=12,'enough separate lots to fold: '+pelts.length);
    // Trading and leaving redraws the carried list from the items.
    await game.call('start_trade','villageTrader');await game.call('exit_trade');
    const row=doc.querySelector('[data-harvest-group="Rat pelt"] > button');
    assert.ok(row,'the pile is one row');
    const units=pelts.reduce((n,[,count])=>n+count,0);
    assert.match(row.textContent,new RegExp('^Rat pelt ×'+units+', (mostly |\\d+ to )?\\d+%$'));
    const lots=()=>[...doc.querySelectorAll('#inventory_content_div > [data-harvest-part="Rat pelt"]')];
    assert.equal(lots().length,pelts.length,'every lot keeps its own row');
    row.click();
    assert.ok(lots().every(lot=>!lot.hasAttribute('data-harvest-folded')),'the exact lots open on press');
    row.click();
    assert.deepEqual(held(),before);
    await game.call('start_trade','villageTrader');
    assert.ok(lots().every(lot=>!lot.hasAttribute('data-harvest-folded')),'selling shows the exact lots');
    await game.call('exit_trade');
    assert.deepEqual(held(),before);
    assert.deepEqual(game.errors,[]);
});
