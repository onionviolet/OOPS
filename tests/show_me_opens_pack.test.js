// A step about your gear with the pack left on the Usable tab: Show me has to bring the weapon into view.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../scripts/headless/runner.mjs';

test('Show me for the weapon leaves a tab that hides it', async t => {
    const game=await boot(null,{seed:87,heroName:'Pack check'});t.after(()=>game.close());
    const doc=game.document;
    await game.click('[data-nearby-verb="talk:villageElder"]');
    for(const id of ['hello','what happened','ask to leave 1','need to','starting gear','sword']) await game.click(`[data-textline="${id}"]`);
    await game.call('end_dialogue');
    await game.step(1);
    const list=doc.getElementById('inventory_content_div'), sword=()=>list.querySelector('[data-character_item*="Cheap iron long blade"]');
    await game.click('.inventory-tabs [data-category="usable"]');
    await game.step(1);
    assert.match(doc.getElementById('next_step').textContent,/Hold the weapon/);
    assert.notEqual(game.hiddenReason(sword()),null,'the Usable tab hides the weapon');
    await game.click('button[aria-label^="Show me: Hold the weapon"]');
    assert.equal(list.dataset.inventoryCategory,'all','the tab that shows the weapon');
    assert.equal(game.hiddenReason(sword()),null,'and the weapon is in view');
    assert.deepEqual(game.errors,[]);
});
