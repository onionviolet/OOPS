// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/talk_stays_open.test.js
// Old Hesk hands over the first weapon in the middle of his talk. Putting it on there used to redraw the Village over
// the talk while the game still counted it as going on, and every Talk button stayed locked until a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';

async function armed(t) {
    const game=await boot(null,{seed:87,heroName:'Talk check'});t.after(()=>game.close());
    await game.click('[data-nearby-verb="talk:villageElder"]');
    for(const id of ['hello','what happened','ask to leave 1','need to','starting gear','sword']) await game.click(`[data-textline="${id}"]`);
    const key=Object.keys(game.internals.character.getItems()).find(k=>k.includes('Cheap iron long blade'));
    assert.ok(key,'the elder has handed over the sword');
    return {game,key,talk:()=>game.document.querySelector('[data-nearby-verb="talk:villageElder"]'),line:()=>game.document.querySelector('[data-textline="equipment"]')};
}

test('putting on the first weapon in the middle of the talk leaves the talk on the page', async t => {
    const {game,key,talk,line}=await armed(t);
    await game.call('equip_item',key);
    assert.ok(game.internals.character.getEquipment().weapon,'the sword is on');
    assert.ok(line(),'the elder is still talking');
    await game.click('[data-textline="equipment"]');
    await game.call('unequip_item','weapon');
    assert.ok(game.document.querySelector('.end_dialogue_button'),'there is a way to finish the talk');
    await game.call('end_dialogue');await game.step(1);
    assert.equal(talk().disabled,false,'and then anyone can be talked to again');
});

test('walking out in the middle of a talk ends it', async t => {
    const {game,talk}=await armed(t);
    await game.call('change_location',{location_id:'Infested field'});await game.step(1);
    assert.equal(game.internals.current_location.id,'Infested field');
    await game.call('change_location',{location_id:'Village'});await game.step(1);
    assert.equal(talk().disabled,false);
});
