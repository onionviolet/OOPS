import test from 'node:test';
import assert from 'node:assert/strict';
import {nextStep, FIRST_HOUR_STEPS} from '../src/first_hour.js';
const at = (tasks, extra = {}) => nextStep({tasks, armed: false, fought: false, ...extra})?.id;
test('opening line follows the quest task flags and the elder\'s own lines', () => {
    assert.equal(at([false, false, false, false, false]), 'ask-elder');
    // task 1 is hidden: answered the first question but not yet sent to the field
    assert.equal(at([true, false, false, false, false]), 'ask-to-leave');
    const sent = [true, true, false, false, false];
    assert.equal(at(sent), 'get-weapon');
    assert.equal(at(sent, {armed: true}), 'fight-rats');
    // A4: a weapon carried but not held points at Inventory first; holding it moves on to the field.
    assert.equal(at(sent, {armed: true, wielding: false}), 'equip-weapon');
    assert.equal(at(sent, {armed: true, wielding: true}), 'fight-rats');
    assert.equal(at(sent, {armed: true, fieldCleared: true}), 'report-field');
    assert.equal(at(sent, {fieldCleared: true, fieldReported: true}), 'clear-cave');
    assert.equal(at(sent, {fieldCleared: true, fieldReported: true, caveCleared: true}), 'report-cave');
    assert.equal(at([true, true, true, false, false]), 'journal');
    assert.equal(at([true, true, true, true, false]), undefined);
});
test('a cleared field never sends the player back for a weapon or to the field', () => {
    assert.equal(at([true, true, false, false, false], {fieldCleared: true}), 'report-field');
});
test('each revealed cave room uses its own count, including after an interrupted visit',()=>{
    const state={tasks:[true,true,false],fieldCleared:true,fieldReported:true,location:'Nearby cave'};
    const first={name:'Cave room',cleared:3,total:25};
    const room=nextStep({...state,cave:first});
    assert.equal(room.destination,'Cave room');
    assert.match(room.line,/3\/25/);
    assert.match(room.how,/Enter/);
    assert.doesNotMatch(room.line+room.how,/Cave depths|Go beside Nearby cave/);
    const cave={name:'Cave depths',cleared:39,total:40};
    const depths=nextStep({...state,cave});
    assert.equal(depths.destination,'Cave depths');
    assert.match(depths.line,/39\/40.*One left/);
    assert.equal(nextStep({...state,cave:{...cave,cleared:0}}).destination,'Cave depths');
    const village=nextStep({...state,cave,location:'Village'});
    assert.equal(village.destination,'Nearby cave');
    assert.match(village.how,/Go beside Nearby cave/);
    assert.match(village.line,/39\/40/);
    assert.doesNotMatch(nextStep({...state,location:'Village',cave:{...first,cleared:0}}).line,/Cave room/);
    assert.equal(nextStep({...state,cave,caveCleared:true}).id,'report-cave');
    assert.equal(nextStep({...state,cave,tasks:[true,true,true],caveCleared:true}).id,'journal');
    assert.equal(nextStep({...state,cave:first}).destination,'Cave room','steps are independent across saves');
});
test('every step names its place in words and a known module', () => {
    for (const row of FIRST_HOUR_STEPS) {
        assert.ok(row.line.length > 5 && row.how.length > 10, row.id);
        assert.ok(['local-actions', 'records', 'focus', 'belongings'].includes(row.where), row.id);
    }
    assert.equal(nextStep(null), null);
});
