import test from 'node:test';
import assert from 'node:assert/strict';
import {TOWER,towerView,towerFacts,towerExtension} from '../src/hp_tower.js';
import {HP_LEAD_DAY,hpTodayClass,hpDayFacts,hpDayFact} from '../src/book_world_hp_day.js';
import {HP_LEAD_DAY_COMMANDS} from '../src/world_packs/book_hp_lead_day.js';

const hall='book.hp.lead.school_hall', top=TOWER+'.landing';
const term=(minute,location=hall,day=67)=>({
    clock:day*1440+23*60+minute-480,
    actors:{player:{worldId:'book.hp.lead.world',facts:{'hp.lead.house':'gryffindor','hp.lead.atSchool':true}}},
    simulation:{people:{player:{location}},knowledge:{player:{'book.hp.lead.opening':{at:0}}}}
});
const context={structuredNative:{extensions:[{id:TOWER}]}};
const facts=(s,c=context)=>({...hpDayFacts(s),...towerFacts(s,c)});
const enter=hpDayFact('astronomy','startable');

test('only an adopted walk replaces direct admission and the tower uses the existing inclusive cutoff',()=>{
    assert.equal(facts(term(0),{})[enter],true);
    assert.equal(facts(term(0))[enter],false);
    assert.equal(facts(term(15,top))[enter],true);
    assert.equal(facts(term(16,top))[enter],false);
    assert.equal(facts(term(-11))[TOWER+'.can_climb'],false);
    assert.equal(facts(term(-10))[TOWER+'.can_climb'],true);
    assert.match(towerView(term(5)).forecast,/23:15.*still enter/);
    assert.match(towerView(term(6)).forecast,/23:16.*closed/);
    assert.equal(towerView(term(0,hall,68)),null);
    assert.equal(towerView(term(0,hall,144)),null);
    assert.equal(facts(term(-840,hall,68))[hpDayFact('herbology','startable')],true);
});

test('the arrival receipt, not the current time, preserves the response and never fabricates schoolwork',()=>{
    for(const [minute,response] of [[0,/waved/],[15,/let you in/],[16,/closed the door/]]) {
        const back=term(85);
        const records=back.simulation.knowledge.player;
        records[TOWER+'.arrival']={at:term(minute).clock};
        records[HP_LEAD_DAY+'.last_lesson']={at:term(-60).clock,value:'Astronomy: older work'};
        const returned=towerView(JSON.parse(JSON.stringify(back)));
        assert.match(returned.response,response);
        assert.equal(returned.lesson,null);
        assert.equal(returned.ready,false);
    }
    assert.equal(towerView(term(85)),null);
});

test('the physical lesson uses the timetable rewards and can always be left after the cutoff',()=>{
    const e=towerExtension({id:'book.hp.lead',revision:1,contentHash:'unused'});
    const [up,lesson,down]=e.commands;
    assert.deepEqual(e.dependsOn,[HP_LEAD_DAY]);
    assert.deepEqual(lesson.effects,HP_LEAD_DAY_COMMANDS.find(c=>c.id===HP_LEAD_DAY+'.attend_astronomy').effects);
    assert.equal(up.duration,10);
    assert.equal(up.cancellation,'refund');
    assert.equal(down.location,top);
    assert.equal(down.effects[0].location,hall);
    assert.ok(!JSON.stringify(down.requires).includes(enter));
});

test('Today follows the same timetable through the last minute and remembers a missed climb only that day',()=>{
    assert.equal(hpTodayClass(term(-10)), 'Astronomy at 23:00');
    assert.equal(hpTodayClass(term(15)), 'Astronomy · enter by 23:15');
    assert.equal(hpTodayClass(term(16)), '');
    const s=term(16,top);
    s.simulation.knowledge.player[TOWER+'.arrival']={at:s.clock};
    assert.equal(towerView(s).today,'Astronomy missed · arrived at 23:16');
    s.clock+=44;
    assert.equal(towerView(s).today,undefined);
    assert.equal(hpTodayClass(s),'Herbology at 09:00');
});
