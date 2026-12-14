import test from 'node:test';
import assert from 'node:assert/strict';
import {hpSchoolCalendar, hpFacts, hpPupilView} from '../src/book_world_hp_facts.js';
import {hpCharmRows} from '../src/read_models/hp_charm_bridge.js';
import {hpSpellRows} from '../src/world_packs/book_hp_life_data.js';

import {pupilChoices,pupilToday,pupilResult} from '../src/read_models/hp_pupil.js';

const P='book.hp.school.';
function pupil(day=1,minute=540){
    return {clock:(day-1)*1440+minute-540,actors:{player:{worldId:P+'world'}},simulation:{
        knowledge:{player:{[P+'opening']:{at:0},[P+'timetable']:{},[P+'tutor_known']:{}}},powers:{player:{}}
    }};
}
const read=(s,c={})=>hpPupilView(s,c,hpSchoolCalendar(s));

test('the pupil can start through the displayed minute and the same class can settle later',()=>{
    for(const [name,m,until] of [['charms',629,'10:29'],['assessment',649,'10:49'],['plants',869,'14:29']]){
        const yes=pupil(1,m),late=pupil(1,m+1);
        assert.equal(read(yes)[name].until,until);
        assert.ok(read(yes)[name].open);
        assert.ok(hpFacts(yes)['hp.school.'+name+'Start']);
        assert.equal(hpFacts(late)['hp.school.'+name+'Start'],false);
        assert.equal(read(late)[name].open,false);
        assert.equal(read(late)[name].next,name==='plants'?'Tomorrow at 13:00':'Tomorrow at 09:00');
        assert.ok(hpFacts(late)[name==='plants'?'hp.school.plantsOpen':'hp.school.charmsOpen']);
    }
    const s=pupil(1,630);
    assert.match(hpCharmRows(s,hpSchoolCalendar(s),hpSpellRows)[0].value,/too little time/);
    assert.equal(read(s).plants.next,'Today at 13:00');
    assert.ok(read(s).assessment.open);
});

test('next class skips the weekend and stops after the last Friday in term',()=>{
    assert.equal(read(pupil(5,630)).charms.next,'Day 8 at 09:00');
    assert.equal(read(pupil(6)).assessment.next,'Day 8 at 09:00');
    assert.equal(read(pupil(7)).plants.next,'Tomorrow at 13:00');
    assert.equal(read(pupil(8,530)).charms.next,'Today at 09:00');
    assert.ok(read(pupil(68,629)).charms.open);
    assert.equal(read(pupil(68,630)).charms.next,null);
    assert.equal(read(pupil(68,630)).plants.next,'Today at 13:00');
    assert.equal(read(pupil(69)).plants.next,null);
    assert.equal(read(pupil(71)).assessment.next,null);
});

test('only the introduced pupil sees the posted lessons and their own materials',()=>{
    const s=pupil();
    const inv={};
    for(const [id,count] of [['paper',6],['feather',2],['raised_feather',1],['glass_shards',1],['glass_pane',2]])inv[JSON.stringify({id:P+id})]=count;
    s.simulation.powers.player[P+'repair_glass']={owned:true,mastery:2};
    s.simulation.knowledge.player[P+'assessed_repair.passed']={};
    const d=read(s,{gameplay:{player:{inventory:inv}}});
    assert.deepEqual([d.paper,d.feathers,d.rack,d.sets,d.panes],[6,2,1,1,2]);
    assert.deepEqual(d.repair,{learned:true,practice:2});
    assert.deepEqual([d.levitation.learned,d.passed,d.given],[false,true,false]);
    const prior=structuredClone(s);
    delete s.simulation.knowledge.player[P+'tutor_known'];
    assert.equal(read(s),null);
    delete prior.simulation.knowledge.player[P+'timetable'];
    assert.equal(read(prior),null);
    for(const world of ['book.hp.lead.world','book.hp.trade.world','base.frontier']){
        prior.actors.player.worldId=world;
        assert.equal(read(prior),null);
    }
});

function classroom(minute,...names){
    const s=pupil(1,minute);
    const actions=names.map(name=>({id:P+name,eligible:true}));
    const paper={[JSON.stringify({id:P+'paper'})]:1};
    return {actions,extensions:[],jobs:[],canWrite:true,pupil:read(s,{gameplay:{player:{inventory:paper}}})};
}
test('Today uses eligible lessons, time left and stock, without scheduling a class or hinting at another life',()=>{
    const v=classroom(600,'lesson_charms','lesson_repair','study_notes','lesson_plants');
    assert.match(pupilToday(v),/Lessons.*10:29/);
    assert.match(pupilChoices(v).groups[0].hint,/Only one fits/);
    assert.match(pupilChoices(v).rows.get(P+'study_notes').detail,/last sheet/);
    v.actions[0].eligible=v.actions[1].eligible=false;
    assert.equal(pupilToday(v),'Plants at 13:00');
    v.jobs=[{commandId:P+'study_notes'}];
    assert.equal(pupilToday(v),'');
    v.jobs=[];
    v.pupil.paper=0;
    assert.equal(pupilToday(v),'');
    v.pupil=null;
    assert.equal(pupilToday(v),'');
    assert.equal(pupilChoices(v),null);
    assert.equal(pupilResult(v,P+'cast_repair_glass'),'');
    const early=classroom(599,'lesson_repair','lesson_charms');
    assert.ok(early.pupil.timeForBoth);
    assert.doesNotMatch(pupilChoices(early).groups[0].hint,/Only one/);
});

test('a learned lull needs time and a usable feather, even when no lessons remain',()=>{
    const v=classroom(630,'cast_levitation','rack_drill.slip','rack_drill.collect');
    v.extensions.push({id:P+'rack_drill',description:'Join',reasons:[]});
    const fan=()=>pupilChoices(v).groups.find(g=>g.id==='drill');
    assert.equal(fan(),undefined);
    Object.assign(v.pupil,{paper:0,levitation:{learned:true,practice:1},rack:1});
    assert.equal(fan().hint,'Join');
    v.extensions=[];
    v.pupil.drill={inTime:true,until:'10:31',basket:0};
    v.actions[0].eligible=false;
    assert.equal(pupilToday(v),'Fan lull · start by 10:31');
    v.actions[1].eligible=false;
    v.pupil.rack=0;
    v.pupil.drill.basket=3;
    assert.equal(pupilToday(v),'');
    assert.match(fan().next,/back from Mara/);
    assert.match(pupilChoices(v).rows.get(P+'cast_levitation').gap,/basket/);
    const s=pupil();
    s.simulation.powers.player[P+'levitation']={owned:true,mastery:1,executions:3};
    assert.match(hpCharmRows(s,hpSchoolCalendar(s),hpSpellRows,()=>0,3)[0].value,/basket/);
    v.pupil.feathers=1;
    v.actions[0].eligible=true;
    assert.match(pupilToday(v),/10:31/);
    v.jobs=[{commandId:P+'rack_drill.collect'}];
    assert.equal(pupilToday(v),'');
    v.jobs=[];
    v.pupil.drill.inTime=false;
    v.pupil.drill.expired=true;
    assert.equal(pupilToday(v),'');
    assert.match(fan().hint,/Too late/);
});

test('the same last set can fund assessment or a personal pane, then classroom work once earned',()=>{
    const v=classroom(649,'assessed_repair.assessment','assessed_repair.contribution','cast_repair_glass','practice_repair_glass');
    Object.assign(v.pupil,{repair:{learned:true,practice:1},sets:1});
    const glass=()=>pupilChoices(v).groups.find(g=>g.id==='glass');
    assert.match(glass().hint,/Last set.*assessment/);
    assert.deepEqual(glass().ids,[P+'assessed_repair.assessment',P+'cast_repair_glass']);
    assert.match(pupilToday(v),/Assessment.*10:49/);
    v.pupil.passed=true;
    v.actions[0].eligible=false;
    assert.match(glass().hint,/Last set.*Mara/);
    assert.deepEqual(glass().ids,[P+'assessed_repair.contribution',P+'cast_repair_glass']);
    v.pupil.sets=0;
    v.pupil.given=true;
    assert.match(glass().hint,/no complete sets/);
    assert.match(glass().next,/Mara received/);
});
test('learned methods still require real targets and unlearned ones need paper',()=>{
    const s=pupil();
    const count=n=>n==='raised_feather'?3:0;
    const rows=()=>hpCharmRows(s,hpSchoolCalendar(s),hpSpellRows,count);
    assert.match(rows()[0].value,/parchment/);
    for(const id of ['levitation','repair_glass'])s.simulation.powers.player[P+id]={owned:true,mastery:1,executions:1};
    assert.match(rows()[0].value,/Take a feather down/);
    assert.match(rows()[1].value,/complete set of shards/);
    assert.ok(rows().every(r=>!r.value.includes('Ready to cast')));
});
