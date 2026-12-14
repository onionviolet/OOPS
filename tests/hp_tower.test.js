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

function visit(now, arrival=0, location=top) {
    const state=term(now,location);
    state.simulation.knowledge.player[TOWER+'.arrival']={at:term(arrival).clock};
    return state;
}

test('a punctual climb still requires joining, even when the player waits upstairs or goes back',()=>{
    assert.match(towerView(visit(0)).response,/23:00.*Join by 23:15/);
    assert.match(towerView(visit(15)).response,/Last minute to join/);
    assert.match(towerView(visit(15,15)).response,/Last minute to join/);
    for(const location of [top,hall]) {
        const late=JSON.parse(JSON.stringify(visit(16,0,location)));
        const missed=towerView(late);
        assert.match(missed.response,/23:00.*Entry closed at 23:15/);
        assert.equal(missed.today,'Astronomy missed · entry closed at 23:15');
        assert.equal(missed.lesson,null);
    }
    const back=towerView(visit(10,0,hall));
    assert.equal(back.response,'Last climb · 23:00');
    assert.match(back.forecast,/23:20.*closed/);
    assert.match(towerView(visit(85,16,hall)).response,/23:16.*closed the door/);
    assert.equal(towerView(term(85)),null);
});

test('a real lesson runs after cutoff, stopping releases it and finishing after midnight proves the work',()=>{
    const s=visit(16);
    const job={actorId:'player',commandId:TOWER+'.attend',due:term(75).clock};
    s.simulation.jobs=[job];
    assert.match(towerView(s).response,/Astronomy in progress/);
    assert.equal(towerView(s).today,undefined);
    for (const change of [{actorId:'friend'},{commandId:TOWER+'.descend'},{due:s.clock}]) {
        s.simulation.jobs=[{...job,...change}];
        assert.match(towerView(s).response,/Entry closed/);
    }
    s.simulation.jobs=[];
    assert.equal(towerView(s).lesson,null);
    s.clock=term(65).clock;
    assert.equal(towerView(s).closed,true);
    assert.equal(towerView(s).today,undefined);
    const stamp=s.simulation.knowledge.player[HP_LEAD_DAY+'.last_lesson']={at:job.due,value:'Astronomy: notes'};
    assert.equal(towerView(s).lesson,null);
    s.clock=job.due;
    assert.equal(towerView(s).lesson,stamp.value);
    s.simulation.people.player.location=hall;
    assert.match(towerView(s).response,/You finished Astronomy/);
    stamp.value='Herbology: other notes';
    assert.equal(towerView(s).response,'Last climb · 23:00');
    assert.equal(towerView(s).closed,false);
    stamp.value='Astronomy: older work';
    stamp.at=term(-60).clock;
    assert.equal(towerView(s).lesson,null);
});

test('a new Wednesday does not inherit an old invitation, missed entry or completed class',()=>{
    const week=7*1440;
    for(const old of [0,16]) {
        const s=visit(week-10,old,hall);
        if(!old) s.simulation.knowledge.player[HP_LEAD_DAY+'.last_lesson']={at:term(60).clock,value:'Astronomy: notes'};
        assert.equal(towerView(s).lesson,null);
        assert.equal(towerView(s).response,undefined);
        assert.match(towerView(s).forecast,/23:00.*still enter/);
        s.clock+=10;
        s.simulation.people.player.location=top;
        assert.match(towerView(s).response,/Join by 23:15/);
        assert.equal(towerView(s).lesson,null);
    }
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
