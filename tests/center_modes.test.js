import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCenterModes, createCenterReturnLabel} from '../src/center_modes.js';
test('identity refresh preserves the active task, return stack and stop callbacks',()=>{
 let frame,stops=0;const modes=createCenterModes((mode,depth,destination,direction)=>{frame={mode,depth,destination,direction};});
 modes.open('workspace:inventory');modes.open('crafting',()=>stops++);
 modes.refresh();assert.deepEqual(frame,{mode:'crafting',depth:2,destination:'workspace:inventory',direction:'refresh'});
 assert.equal(stops,0);assert.equal(modes.mode,'crafting');
 modes.back();assert.equal(stops,1);assert.equal(modes.mode,'workspace:inventory');
});
test('center navigation restores mixing after nested native modes and Back stops native work once', () => {
    let shown, stopped=0;
    const modes=createCenterModes(mode=>shown=mode);
    modes.open('mixing'); modes.open('crafting',()=>{stopped++;modes.local();});
    modes.open('crafting',()=>{stopped++;modes.local();});
    modes.back(); assert.equal(stopped,1); assert.equal(shown,'mixing');
    modes.back(); assert.equal(shown,'local'); assert.equal(modes.back(),false);
});
test('UR9: a rejected stop keeps the current view and return destination, then allows one successful retry', () => {
    let frame, attempts = 0, reject = true;
    const modes = createCenterModes((mode, depth, destination) => {frame = {mode, depth, destination};});
    modes.open('workspace:inventory');
    modes.open('crafting', () => {attempts++; if (reject) throw new Error('save rejected');});
    const before = {...frame};
    assert.throws(() => modes.back(), /save rejected/);
    assert.equal(modes.mode, 'crafting'); assert.deepEqual(frame, before);
    reject = false;
    assert.equal(modes.back(), true);
    assert.equal(modes.mode, 'workspace:inventory'); assert.equal(attempts, 2);
    assert.equal(modes.back(), true); assert.equal(modes.mode, 'local');
    assert.equal(modes.back(), false); assert.equal(attempts, 2, 'leaving the reference cannot repeat the craft stop');
});

test('native redraw can replace a popped dialogue branch without losing its Back route', () => {
    const modes=createCenterModes(()=>{});
    modes.open('mixing');
    modes.open('dialogue',()=>modes.open('dialogue'));
    modes.back(); assert.equal(modes.mode,'dialogue');
    modes.local(); assert.equal(modes.mode,'mixing');
    modes.close('mixing'); assert.equal(modes.mode,'local');
});
test('revisiting a borrowed panel keeps its original history entry mounted until final return', () => {
    const returned=[];const modes=createCenterModes(()=>{});
    modes.open('workspace:inventory',()=>returned.push('inventory'));
    modes.open('workspace:journal',()=>returned.push('journal'));
    modes.open('workspace:inventory',()=>returned.push('inventory'));
    modes.back();assert.equal(modes.mode,'workspace:journal');assert.deepEqual(returned,[]);
    modes.back();assert.equal(modes.mode,'workspace:inventory');assert.deepEqual(returned,['journal']);
    modes.back();assert.deepEqual(returned,['journal','inventory']);
});
test('native completion beneath inspection preserves the reference and removes the obsolete return destination',()=>{
    const modes=createCenterModes(()=>{});modes.open('reading');modes.open('workspace:inventory');
    modes.local();assert.equal(modes.mode,'workspace:inventory');modes.back();assert.equal(modes.mode,'local');
    modes.open('crafting');modes.open('workspace:journal');modes.close('crafting');assert.equal(modes.mode,'workspace:journal');modes.back();assert.equal(modes.mode,'local');
});

test('structured movement updates local return without replacing named panel destinations', () => {
    let label;
    const nav = createCenterReturnLabel(value => {label = value;}, () => 'Village');
    nav.draw('workspace:beginning');
    assert.equal(label, '← Back to Village');
    nav.setPlace('Children’s hospital room');
    assert.equal(label, '← Back to Children’s hospital room');
    nav.setPlace('School corridor');
    assert.equal(label, '← Back to School corridor');
    nav.draw('workspace:inventory', 'Your beginning');
    nav.setPlace('Third-floor girls’ washroom');
    assert.equal(label, '← Back to Your beginning');
    nav.draw('reading');
    assert.equal(label, '← Back to Third-floor girls’ washroom · Stop reading');
    nav.setPlace(null);
    assert.equal(label, '← Back to Village · Stop reading');
});

test('an open panel keeps its destination current when a fight returns the player to the Village',()=>{
    let place='Infested field',label;
    const nav=createCenterReturnLabel(value=>{label=value;},()=>place);
    nav.draw('workspace:carcass-processing');
    assert.equal(label,'← Back to Infested field');
    place='Village';
    nav.refresh();
    assert.equal(label,'← Back to Village');
    nav.draw('workspace:inventory','Gear workshop');
    place='Shack';
    nav.refresh();
    assert.equal(label,'← Back to Gear workshop');
});

test('Back inside a dialogue topic names the person it returns to, and outside one names the place', () => {
    let shown;
    const modes = createCenterModes((mode, depth, destination, direction, backName) => {shown = backName;});
    modes.open('dialogue', () => {}); assert.equal(shown, undefined, 'the talk itself goes back to the place');
    modes.open('dialogue', () => modes.open('dialogue', () => {}), 'Old Hesk'); assert.equal(shown, 'Old Hesk');
    modes.back(); assert.equal(shown, undefined);
    assert.match(readFileSync(new URL('../src/display.js', import.meta.url), 'utf8'),
        /open\('dialogue', \(\) => window\.end_dialogue\(\), textlines \?/, 'a topic view passes the name');
});
