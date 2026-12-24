// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/return_gives_way.test.js
// The return panel heads the centre column until you do something else. Starting a talk is something else.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';

test('starting a talk gives it the whole column', async t => {
    let game=await boot(null,{seed:87,heroName:'Return check'});
    await game.step(5);
    const save=await game.save();
    await game.close();
    // Closed two days ago: only the day in the stamp moves.
    save.saved_at=new Date(Date.parse(save.saved_at.slice(0,10)+'T12:00:00Z')-2*864e5).toISOString().slice(0,10)+save.saved_at.slice(10);
    game=await boot(save,{seed:87});t.after(()=>game.close());
    const doc=game.document;
    await game.step(1);await game.settle(1100);
    assert.ok(doc.getElementById('return_panel')?.isConnected,'back after two days, the panel is up');
    await game.click('[data-nearby-verb="talk:villageElder"]');await game.settle(300);
    assert.ok(!doc.getElementById('return_panel')?.isConnected,'the talk has the column');
    assert.ok(doc.querySelector('.talk-view'));
    assert.deepEqual(game.errors,[]);
});
