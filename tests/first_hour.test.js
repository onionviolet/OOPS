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
        const line = typeof row.line === 'function' ? row.line({unworn: 'Cheap leather pants', meal: 'Stale bread', field: row.here ? {cleared: 1, total: 15} : undefined}) : row.line;
        const how = typeof row.how === 'function' ? row.how({}) : row.how;
        assert.ok(line.length > 5 && how.length > 10, row.id);
        assert.ok(row.here ? !row.where : ['local-actions', 'records', 'focus', 'belongings'].includes(row.where), row.id);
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
    assert.equal(nextStep({tasks:sent,...hurt,hp:31}).id,'rest-first','half health is where a visit ends, so it is no place to start one');
    assert.equal(nextStep({tasks:sent,...hurt,hp:57}).id,'fight-rats');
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

test('the guide prepares a new life for the field instead of only sending it there',()=>{
    const sent=[true,true,false], field={cleared:0,total:15,word:'wolf rat',warning:{line:'You’ll run out of stamina after about 2 wolf rats.'}};
    const offer=nextStep({tasks:sent,weapons:[{name:'battle hammer',groups:6.2},{name:'axe',groups:4.7},{name:'dagger',groups:1.8}],field});
    assert.equal(offer.id,'get-weapon');
    assert.match(offer.how,/About the spare weapon/);
    assert.match(offer.how,/battle hammer lasts longest: about 6 rats before you're out of stamina\. The others: axe 4, dagger 1\./,'the choice shows what each weapon is worth');
    assert.doesNotMatch(nextStep({tasks:sent}).how,/undefined|about NaN/);
    const armed={tasks:sent,armed:true,wielding:true,location:'Village',hp:60,maxHp:60,stamina:40,maxStamina:40,field};
    const wear=nextStep({...armed,unworn:'Cheap leather pants'});
    assert.equal(wear.id,'wear-armor');assert.match(wear.line,/Cheap leather pants/);assert.equal(wear.where,'belongings');
    const eat=nextStep({...armed,meal:'Stale bread'});
    assert.equal(eat.id,'fight-rats','a meal every hour must not hide how far the field is');
    assert.match(nextStep({...armed,meal:'Stale bread',field:{...field,cleared:4}}).line,/4\/15/);
    assert.match(eat.how,/Eat Stale bread from your Inventory first: for an hour/);
    assert.equal(nextStep({...armed,meal:'Stale bread',stamina:3}).id,'rest-first','eating while spent wastes the meal');
    const go=nextStep(armed);
    assert.equal(go.id,'fight-rats');
    assert.match(go.how,/run out of stamina after about 2 wolf rats/);
    assert.match(go.how,/stays cleared/,'a player who leaves early must know nothing is lost');
    assert.match(go.how,/Enter/);
    assert.match(nextStep({...armed,field:{...field,cleared:4}}).line,/4\/15/);
    assert.doesNotMatch(nextStep({...armed,field:{...field,warning:null}}).how,/run out/);
});
test('spent stamina also means rest first',()=>{
    const state={tasks:[true,true,false],armed:true,wielding:true,location:'Village',hp:60,maxHp:60,stamina:3,maxStamina:40};
    const rest=nextStep(state);
    assert.equal(rest.id,'rest-first');assert.match(rest.line,/stamina 3\/40/i);assert.doesNotMatch(rest.line,/health/i);
    assert.match(nextStep({...state,hp:20}).line,/health 20\/60.*stamina 3\/40/i);
    assert.equal(nextStep({...state,stamina:38}).id,'fight-rats');
});

test('the guide stays through the fight with what is cleared so far', () => {
    const state = {tasks: [true, true, false, false], armed: true, wielding: true, hp: 20, maxHp: 60, stamina: 2, maxStamina: 40,
        field: {cleared: 2, total: 15, warning: {line: 'x'}}};
    const step = nextStep({...state, location: 'Infested field'});
    assert.equal(step.id, 'in-field');
    assert.match(step.line, /2 of 15 cleared/);
    assert.match(step.how, /stays cleared/);
    assert.equal(step.here, true);
    assert.equal(step.where, undefined, 'nothing to show: the player is already there');
    assert.equal(nextStep({...state, location: 'Village'}).id, 'rest-first', 'back home, rest comes first');
    const cave = nextStep({...state, fieldCleared: true, fieldReported: true, location: 'Cave room', cave: {name: 'Cave room', cleared: 3, total: 10}});
    assert.equal(cave.here, true);
    assert.match(cave.line, /3 of 10 cleared/);
});

test('the cave says what it will cost before the hour of walking', () => {
    const state = {tasks: [true, true, false, false], fieldCleared: true, fieldReported: true, location: 'Village',
        cave: {name: 'Cave room', cleared: 0, total: 10, warning: {line: 'You’ll lose half your health after about 1 fight.'}}};
    assert.match(nextStep(state).how, /^You’ll lose half your health after about 1 fight\. Luck can make it sooner, so withdraw at half health: what you cleared stays cleared\./);
    assert.doesNotMatch(nextStep({...state, cave: {...state.cave, warning: null}}).how, /Withdraw/);
});
test('leaving after the weapon does not leave the armor unmentioned', () => {
    const state = {tasks: [true, true, false, false, false], armed: true, wielding: false, fought: false};
    const step = nextStep({...state, unworn: 'Cheap leather pants'});
    assert.match(step.line, /Hold the weapon.*put on your Cheap leather pants/);
    assert.match(step.how, /open each one and press Equip/);
    assert.doesNotMatch(nextStep(state).line, /put on/);
});

test('the field count under Next step changes with the one on top, not at the next look a second later', async () => {
    const {readFileSync} = await import('node:fs');
    const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
    const round = main.slice(main.indexOf('function finish_combat_round('), main.indexOf('function kill_target('));
    assert.match(round, /update_location_kill_count\(current_location\);\s*nextStepCard\?\.render\(\);/);
    assert.match(main, /nextStepCard=mountFirstHour\(/);
});

// A tester mended a roof, wanted no fight, and was sent straight back to the spear and the field (2026-12-25).
test('a life that works for its neighbours and has never fought is offered the Village, not the field', () => {
    const state = {tasks: [true, true, false, false, false], armed: true, wielding: false, unworn: 'Cheap leather pants', location: 'Village', fought: false};
    const job = {job: {who: 'pennicks', name: 'the Pennicks', left: 4}, words: 'Lend the Pennicks a hand: the silted millrace.'};
    const step = nextStep({...state, village: job});
    assert.equal(step.press, 'pennicks'); assert.equal(step.line, job.words);
    assert.match(step.how, /open Village folk and choose the Pennicks\. The field can wait/);
    assert.doesNotMatch(step.line + step.how, /weapon|Equip|last day/);
    assert.match(nextStep({...state, village: {...job, job: {...job.job, left: 1}}}).how, /Today is the last day/);
    assert.equal(nextStep({...state, village: job, hp: 10, maxHp: 60, wielding: true, unworn: ''}).id, 'village-day', 'rest before a fight is no use to it');

    const free = nextStep({...state, village: {tomorrow: [{who: 'wend', name: 'Wend'}], words: 'Wend will have more for you tomorrow.'}});
    assert.match(free.how, /Until then.*Before you go there, hold the weapon the elder gave you and put on your Cheap leather pants\.$/, 'a free day may lead to the field, so it says what to wear');
    assert.equal(free.where, undefined, 'waiting has nothing to press');

    const away = nextStep({...state, village: job, location: 'Wild willow stand'});
    assert.equal(away.destination, 'Village'); assert.equal(away.press, undefined);
    for (const fighting of [{fought: true, village: job}, {village: null}])
        assert.deepEqual(nextStep({...state, ...fighting}), nextStep(state), 'every other life keeps its route word for word');
    assert.equal(nextStep({...state, village: job, tasks: [false, false, false]}).id, 'ask-elder');
    assert.equal(nextStep({...state, village: job, location: 'Infested field', field: {cleared: 0, total: 15}}).id, 'in-field');
});

test('handles not yet sold come before the next job for a life that has never fought', () => {
    const state = {tasks: [true, true, false, false, false], armed: true, wielding: false, location: 'Village', fought: false, first: {taught: true, made: true, unsold: true},
        village: {job: {who: 'hesk', name: 'Old Hesk', left: 3}, words: 'Lend Old Hesk a hand.'}};
    const sell = nextStep(state);
    assert.equal(sell.id, 'first-sell'); assert.match(sell.line, /Dunstan/); assert.match(sell.focus, /start_trade/);
    const closed = nextStep({...state, tradeOpen: false, weaponChosen: true});
    assert.equal(closed.person, 'villageElder', 'the elder decides who trades here, so he comes first'); assert.match(closed.line, /let you trade/); assert.match(closed.how, /proper clothes/); assert.doesNotMatch(closed.how, /spare weapon/);
    assert.match(nextStep({...state, tradeOpen: false}).how, /spare weapon/, 'he only talks of gear once that is settled');
    assert.doesNotMatch(nextStep({...state, tradeOpen: false, first: {taught: true, made: true}, village: {tomorrow: [{who: 'wend', name: 'Wend'}], words: 'x'}}).how, /trade/, 'no trading named while the stall is shut');
    assert.equal(nextStep({...state, location: 'Hearthside cottage'}).destination, 'Village');
    assert.equal(nextStep({...state, first: {...state.first, unsold: false}}).id, 'village-day');
    assert.equal(nextStep({...state, village: {...state.village, job: {...state.village.job, left: 1}}}).id, 'village-day', 'work that ends today cannot wait');
    assert.equal(nextStep({...state, village: {working: {who: 'hesk'}, words: 'x'}}).id, 'lend-hand');
    assert.notEqual(nextStep({...state, fought: true}).id, 'first-sell', 'a fighter keeps the route they had');
});
test('sawing keeps back the logs a cottage needs', () => {
    const state = {tasks: [true, true, false, false, false], location: 'Village', fought: false, first: {taught: true, logs: 10, axe: 'worn'}};
    assert.match(nextStep(state).how, /press All\. Two logs nearly always/);
    assert.match(nextStep({...state, first: {...state.first, keep: 5}}).how, /side room needs 5 too, so press Craft 1 if you’re saving some, not All/);
});
