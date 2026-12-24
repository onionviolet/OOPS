// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/bread_show_me.test.js
// "Eat Stale bread" with the pack left on the Gear tab: Show me has to bring the bread into view.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';

test('Show me for the bread leaves a tab that hides it', async t => {
    const game=await boot(null,{seed:87,heroName:'Bread check'});t.after(()=>game.close());
    const doc=game.document;
    await game.click('[data-nearby-verb="talk:villageElder"]');
    for(const id of ['hello','what happened','ask to leave 1','need to','starting gear','sword']) await game.click(`[data-textline="${id}"]`);
    await game.call('end_dialogue');
    const {character,item_templates}=game.internals;
    await game.call('equip_item',Object.keys(character.getItems()).find(k=>k.includes('Cheap iron long blade')));
    for(const [key,row] of Object.entries(character.getItems())) if(row.item.tags.equippable) await game.call('equip_item',key);
    character.addToInventory([{item_key:item_templates['Stale bread'].getInventoryKey(),count:2}]);
    await game.step(1);
    const card=doc.getElementById('next_step'), list=doc.getElementById('inventory_content_div');
    await game.click('.inventory-tabs [data-category="equipment"]');
    await game.step(1);
    assert.match(card.textContent,/Eat Stale bread/);
    assert.equal(list.dataset.inventoryCategory,'equipment');
    await game.click('button[aria-label^="Show me: Eat Stale bread"]');
    assert.equal(list.dataset.inventoryCategory,'all','the tab that shows the bread');
    assert.equal(game.hiddenReason(list.querySelector('[data-character_item*="Stale bread"]')),null,'and the bread is in view');
    assert.deepEqual(game.errors,[]);
});
