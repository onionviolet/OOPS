import test from 'node:test';
import assert from 'node:assert/strict';
import {createNextStepCard, nextStep, FIRST_HOUR_STEPS} from '../src/first_hour.js';
const at = (tasks, extra = {}) => nextStep({tasks, armed: false, fought: false, ...extra})?.id;
test('opening line follows the quest task flags and the elder\'s own lines', () => {
    assert.equal(at([false, false, false, false, false]), 'ask-elder');
    // task 1 is hidden: answered the first question but not yet sent to the field
    assert.equal(at([true, false, false, false, false]), 'ask-to-leave');
    const sent = [true, true, false, false, false];
    assert.equal(at(sent), 'get-weapon');
    assert.equal(at(sent, {armed: true}), 'fight-rats');
    assert.equal(at(sent, {weaponChosen: true}), 'fight-rats', 'going without a weapon is an answer');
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
test('a whole farm order can supply a concrete lead after the cave, only on the known road', () => {
    const order=Object.freeze({need:50,have:50,pay:6000});
    const ready={tasks:[true,true,true,false],location:'Village',order};
    assert.equal(nextStep(ready).destination,'Forest road');
    assert.match(nextStep(ready).line,/Deliver 50 Bonemeal for (6S|6000 coins)/);
    assert.equal(nextStep({...ready,location:'Forest road'}).destination,'Town outskirts');
    assert.equal(nextStep({...ready,location:'Town outskirts'}).destination,'Town farms');
    assert.equal(nextStep({...ready,location:'Town farms'}).person,'farmSupervisor');
    assert.equal(nextStep({...ready,location:'Slums'}).id,'journal');
    assert.equal(nextStep({...ready,order:{...order,have:49}}).id,'journal');
    assert.equal(nextStep({...ready,order:null}).id,'journal');
    assert.equal(nextStep({...ready,order:{...order,have:51}}).id,'farm-order');
    assert.match(nextStep({...ready,order:{have:30,need:30,pay:3000}}).line,/Deliver 30 Bonemeal for (3S|3000 coins)/);
    assert.equal(nextStep({...ready,tasks:[true,true,false],fieldCleared:true,fieldReported:true,caveCleared:true}).id,'report-cave');
    assert.equal(nextStep({...ready,tasks:[true,true,true,true]}),null);
});
test('every step names its place in words and a known module', () => {
    for (const row of FIRST_HOUR_STEPS) {
        assert.ok(row.line.length > 5 && row.how.length > 10, row.id);
        assert.ok(['local-actions', 'records', 'focus', 'belongings'].includes(row.where), row.id);
    }
    assert.equal(nextStep(null), null);
});
test('low health puts rest before the next fight, and a healthy hero is sent on',()=>{
    const sent=[true,true,false,false,false], hurt={armed:true,location:'Village',hp:16,maxHp:61};
    const rest=nextStep({tasks:sent,...hurt});
    assert.equal(rest.id,'rest-first');
    assert.match(rest.line,/16\/61/);
    assert.match(rest.how,/returns on its own/);
    assert.equal(rest.where,undefined,'waiting offers no Show me');
    assert.equal(nextStep({tasks:sent,...hurt,bed:true}).destination,'Shack');
    assert.match(nextStep({tasks:sent,...hurt,location:'Forest road'}).how,/Village/);
    assert.equal(nextStep({tasks:sent,...hurt,hp:31}).id,'fight-rats');
    // Talking and carrying steps do not wait for health.
    assert.equal(nextStep({tasks:sent,armed:false,hp:6,maxHp:61}).id,'get-weapon');
});

test('the way back to Old Hesk changes with the conversation, not only with the quest', () => {
    const make = (talk, topic) => {
        const doc = {activeElement: null, querySelector: q => {
            if (/data-topic-id="/.test(q)) return topic && q.includes(`"${topic.id}"`) ? {textContent: topic.text, getClientRects: () => [1], focus() {}} : null;
            if (q.endsWith('[data-talk-person="villageElder"]')) return talk ? {getClientRects: () => [1]} : null;
            return null;
        }, createElement: () => ({dataset: {}, append() {}, setAttribute() {}, textContent: '', hidden: false})};
        const host = {ownerDocument: doc, dataset: {}, querySelector: () => null, prepend() {}};
        const spans = []; const create = doc.createElement;
        doc.createElement = tag => {const e = create(tag); e.tag = tag; spans.push(e); return e;};
        createNextStepCard({host, read: () => ({tasks: [true, false, false]}), show() {}});
        return spans.find(e => e.tag === 'span').textContent + ' ' + spans.find(e => e.tag === 'small').textContent;
    };
    assert.match(make(false), /^Talk to Old Hesk again\. Under People, choose Talk/);
    assert.match(make(true), /^Keep talking to Old Hesk\./);
    assert.equal(make(true, {id: 'need to', text: 'But I want to leave'}), 'Tell Old Hesk you want to leave. Choose “But I want to leave”.');
    assert.equal(make(true, {id: 'need to', text: 'I can do more.'}), 'Tell Old Hesk you want to leave. Choose “I can do more”.');
});
