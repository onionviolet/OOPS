import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {LOTM_IDS} from '../src/book_world_lotm_ids.js';
import {TENT,TENT_COMMANDS as A} from '../src/lotm_tent_incident.js';
import {CIRCUS_NOTICE as N} from '../src/lotm_circus_notice.js';
import {dayTime,localDay,leadDay,leadSceneOffers,tentReport,workPlan,bakeryLine,bakeryReturn} from '../src/lotm_day.js';
import {BE_PROFILE_ID} from '../src/seat_profiles.js';
import {TENT_REFUSAL,TENT_READING,TENT_DECLINE,DIRECT_GROCERIES} from '../src/lotm_tent_refusal.js';
import {dayEntry,dayWait,makeDayPanel,tentReply,actionPreview} from '../src/ui/lotm_day.js';

const localProfile='fixture.beside',bakery='bakery',baker='baker',place='tent',reader='reader',origin=323;
const data={localProfile,reader,place,notice:{localProfile,bakery,baker,schedule:{
    whereabouts:(_,calendar)=>({place:calendar.calendar.hour<12?bakery:'away'}),
}}};
function setup(at='home',elapsed=0){
    return {clock:origin+elapsed,lotm:{entryProfile:localProfile,initializedAt:origin},
        actors:{player:{worldId:LOTM_IDS.world,facts:{},completed:{},resources:{}}},
        simulation:{people:{player:{location:at},[baker]:{location:bakery}},jobs:[],relationships:{},knowledge:{player:{}}}};
}
function trained(elapsed=2423){
    const s=setup('home',elapsed);
    s.actors.player.facts[TENT.prefix+'witness']=true;
    s.actors.player.facts[TENT.prefix+'response']='clarified';
    s.simulation.relationships[reader]={player:{axes:{trust:1}}};
    return s;
}
function spare(){
    const s=setup(bakery,2449);
    s.actors.player.completed[N.visit]=1;
    s.simulation.knowledge.player[N.visit+'.seen']={stage:'seen',at:origin+532};
    s.actors.player.resources[N.stock]=1;
    s.actors.player.facts[TENT.prefix+'paid']=true;
    s.actors.player.facts['book.lotm.circus_notice.collected']=true;
    return s;
}
test('A lead needs their own visit and an admitted walk to see a return. No private local errands cross over.',()=>{
    const s=setup('street',528),returnWalk={to:place,minutes:2},seen={returnWalk,visited:true};
    assert.equal(leadDay(s,data,seen),null);
    s.lotm.entryProfile=BE_PROFILE_ID;
    assert.equal(localDay(s,data),null);
    assert.equal(leadDay(s,data,{returnWalk}),null);
    assert.equal(leadDay(s,data,{visited:true}),null);
    assert.equal(leadDay(s,data,{visited:true,returnWalk:{to:bakery}}),null);
    const day=leadDay(s,data,seen);
    assert.ok(day.errandFirst);
    assert.equal(day.bakery,undefined);
    assert.equal(day.carried,undefined);
    assert.equal(workPlan(day,2).arrival,530);
    assert.deepEqual(workPlan(day,2).options.map(r=>r.id),[A.inquire]);
    s.simulation.jobs.push({actorId:'player',commandId:'book.lotm.cast_walk_x',due:s.clock+2});
    assert.equal(workPlan(leadDay(s,data,seen),2),null);
    s.simulation.jobs=[];
    s.clock=origin+TENT.workClose;
    assert.equal(leadDay(s,data,seen),null);
    s.actors.player.worldId='other';
    s.simulation.people.player.location=place;
    assert.equal(leadDay(s,data,seen),null);
});
test('At 16:25 the same introduction saves both lives fifteen minutes. A reading alone never earns it.',()=>{
    const s=trained(2425);
    s.simulation.people.player.location=place;
    const quote=workPlan(localDay(s,data));
    s.lotm.entryProfile=BE_PROFILE_ID;
    s.actors.player.completed[TENT_READING]=1;
    delete s.actors.player.facts[TENT.prefix+'witness'];
    assert.deepEqual(workPlan(leadDay(s,data)),quote);
    assert.deepEqual(quote.options.map(o=>[o.finish,o.fits]),[[2445,true],[2460,false]]);
    delete s.actors.player.facts[TENT.prefix+'response'];
    assert.deepEqual(workPlan(leadDay(s,data)).options.map(o=>o.id),[A.inquire]);
    s.actors.player.facts[TENT.prefix+'response']='clarified';
    s.simulation.relationships[reader].player.axes.trust=0;
    assert.deepEqual(workPlan(leadDay(s,data)).options.map(o=>o.id),[A.inquire]);
});
test('A shopper keeps the refusal without stale directions displacing the job, closing or payment',()=>{
    const s=setup(place,521),actor=s.actors.player,incident={readerPresent:true,status:'First offer'};
    s.lotm.entryProfile=BE_PROFILE_ID;
    const line=(job)=>tentReport(leadDay(s,data),incident,job?[{commandId:job}]:[]);
    assert.equal(line(),'First offer');
    actor.completed[TENT_REFUSAL]=1;
    assert.match(line(),/still on your list/);
    actor.completed['book.lotm.excursion.market']=1;
    assert.match(line(),/bought the groceries/);
    s.clock=origin+TENT.nextDay;
    assert.equal(leadDay(s,data).errandFirst,false);
    assert.match(line(),/without a reading/);
    assert.match(line(A.inquire),/asking/);
    actor.facts[TENT.prefix+'hired']=true;
    assert.match(line(),/arranged/);
    assert.match(line(A.flyers),/distributing/);
    s.clock=origin+TENT.workClose;
    assert.match(line(),/ended/);
    actor.facts[TENT.prefix+'paid']=true;
    assert.match(line(),/paid two pence/);
    assert.equal(workPlan(leadDay(s,data)),null);
    assert.equal(tentReport(null,incident),'First offer');
});
test('Show the one available sale and keep a disabled alternative from claiming the shopping is already done',()=>{
    const s=setup(place,523);
    s.lotm.entryProfile=BE_PROFILE_ID;
    const via={id:'book.lotm.excursion.market',eligible:false},direct={id:DIRECT_GROCERIES,eligible:false};
    const offers=[via,direct];
    assert.deepEqual(leadSceneOffers(leadDay(s,data),offers),offers,'keep blockers when no purchase is available');
    direct.eligible=true;
    assert.deepEqual(leadSceneOffers(leadDay(s,data),offers),[direct]);
    via.eligible=true;
    assert.deepEqual(leadSceneOffers(leadDay(s,data),offers),offers,'never suppress an actionable choice');
    direct.eligible=false;
    assert.deepEqual(leadSceneOffers(leadDay(s,data),offers),[via]);
});
test('A direct shopping detour does not draw a card, expose the outcome or open the later reply',()=>{
    const s=setup(place,529);
    s.lotm.entryProfile=BE_PROFILE_ID;
    s.actors.player.completed[DIRECT_GROCERIES]=1;
    const first={id:TENT_READING,eligible:true,description:'Unobserved result'};
    const later={id:TENT_DECLINE,eligible:false};
    assert.doesNotMatch(actionPreview(first),/Unobserved/);
    assert.deepEqual(leadSceneOffers(leadDay(s,data),[first,later]),[first]);
    s.actors.player.completed[TENT_READING]=1;
    assert.deepEqual(leadSceneOffers(leadDay(s,data),[later]),[later]);
});
test('Only an available answer to the active conversation moves next to it',()=>{
    const s=setup(place,520);s.lotm.entryProfile=BE_PROFILE_ID;
    const day=leadDay(s,data),read={id:TENT_READING},skip={id:TENT_REFUSAL,eligible:true};
    assert.equal(day.workAt,origin+TENT.nextDay);
    const view={day,arc:{next:read},jobs:[],objectActs:[read,skip]};
    assert.equal(tentReply(view),skip);
    assert.equal(tentReply({...view,jobs:[{commandId:read.id}]}),null);
    assert.equal(tentReply({...view,day:null}),null);
    assert.equal(tentReply({...view,objectActs:[skip]}),null);
    skip.eligible=false;assert.equal(tentReply(view),null);
    const leave={id:TENT_DECLINE},clarify={id:A.clarify,eligible:true};
    assert.equal(tentReply({...view,arc:{next:leave},objectActs:[leave,clarify]}),clarify);
});
test('Only a current Tingen local sees the entry. A list of walks is no introduction.',()=>{
    const s=setup(),day=localDay(s,data);
    assert.equal(workPlan(day,2),null);
    assert.equal(bakeryLine(day),'');
    let visits=0;
    const frame={worldId:LOTM_IDS.world,history:s};
    const entry=dayEntry(frame,day,()=>visits++);
    assert.equal(entry.length,1);assert.equal(entry[0].verbs.length,1);assert.equal(visits,0);
    entry[0].verbs[0].run();assert.equal(visits,1);
    s.simulation.people.player.location=place;
    assert.deepEqual(dayEntry(frame,day),[]);
    assert.deepEqual(dayEntry({...frame,worldId:'another'},day),[]);
    s.lotm.entryProfile='another life';
    assert.equal(localDay(s,data),null);
    s.lotm.entryProfile=localProfile;s.actors.player.worldId='away';
    assert.equal(localDay(s,data),null);
});
test('No information from a reserved destination before arrival or from somebody else’s meeting',()=>{
    const s=setup(place,2423);
    s.simulation.jobs.push({actorId:'player',commandId:'book.lotm.cast_walk_somewhere',due:s.clock+2});
    assert.equal(workPlan(localDay(s,data)),null);
    s.simulation.jobs[0].actorId='other';
    assert.deepEqual(workPlan(localDay(s,data)).options.map(o=>o.id),[A.inquire]);
    s.simulation.relationships[reader]={player:{axes:{trust:1}}};
    assert.equal(localDay(s,data).introduced,false);
    const earlier=trained();
    earlier.simulation.relationships[reader].player.axes.trust=0;
    assert.equal(localDay(earlier,data).introduced,false);
    earlier.simulation.people.player.location=bakery;
    assert.equal(bakeryLine(localDay(earlier,data)),'');
});
test('An introduction earns time, never a fee. The closing minute cannot pay.',()=>{
    const s=trained(),before=structuredClone(s),day=localDay(s,data);
    const {options,arrival}=workPlan(day,2);
    assert.equal(arrival,2425);
    assert.deepEqual(options.map(o=>[o.id,o.setup,o.round,dayTime(o.finish),o.fits]),[
        [A.referral,5,15,'16:45',true],[A.inquire,20,15,'17:00',false]]);
    assert.equal(workPlan(day,1).options[1].fits,true);
    assert.equal(workPlan(day,17).options[0].fits,false);
    assert.equal(workPlan(day,37).closed,true);
    assert.deepEqual(s,before);
    assert.equal(dayTime(1440),'00:00');
    const early=workPlan(localDay(trained(528),data),2);
    assert.ok(early.opening);assert.equal(dayTime(early.options[0].finish),'09:00');
    assert.equal(workPlan(day,null),null);
});
test('A local offer must still be available. Quote native duration and retire paid work.',()=>{
    const day=localDay(trained(2425),data);
    const options=workPlan(day,0,[{id:A.referral,eligible:false},{id:A.inquire,eligible:true,duration:19}]).options;
    assert.deepEqual(options.map(o=>[o.id,o.finish,o.fits]),[[A.inquire,2459,true]]);
    assert.equal(workPlan(day,0,[]).options.length,0);
    assert.equal(workPlan({...day,hired:true},0,[{id:A.flyers,eligible:true,duration:15}]).options[0].finish,2440);
    assert.equal(workPlan({...day,paid:true}),null);
});
test('A return is the previous observation time in this life. Presence and stock are checked again.',()=>{
    const s=spare(),before=structuredClone(s),visit=bakeryReturn(s,data);
    assert.deepEqual(visit,{at:origin+3412,known:true,label:'08:52 · last visit with Wendy'});
    assert.deepEqual(s,before);
    assert.match(bakeryLine(localDay(s,data)),/in your bag/);
    s.clock=visit.at;
    assert.equal(bakeryReturn(s,data),null,'no wait while posting is possible');
    s.simulation.people[baker].location='away';
    assert.equal(bakeryReturn(s,data).at,visit.at+1440,'no promise of presence');
    for(const change of [
        s=>delete s.simulation.knowledge.player[N.visit+'.seen'],
        s=>s.simulation.knowledge.player[N.visit+'.seen'].at=origin-1,
        s=>s.simulation.knowledge.player[N.visit+'.seen'].at=s.clock+1,
        s=>s.actors.player.resources[N.stock]=0,
        s=>s.actors.player.completed[N.post]=1,
        s=>s.actors.player.completed[N.visit]=0,
        s=>s.simulation.people.player.location=place,
        s=>s.lotm.entryProfile='other',
        s=>s.simulation.jobs.push({actorId:'player',commandId:'book.lotm.cast_walk_arriving',due:s.clock+1}),
    ]){const t=spare();change(t);assert.equal(bakeryReturn(t,data),null);}
});
test('Wait labels use the offered time, including a final minute and exact hours.',()=>{
    const label='Wait until Ask the circus about tomorrow’s work · ';
    for(const [duration,result] of [[1,'1 min'],[60,'1 h'],[963,'16 h 3 min']])
        assert.equal(dayWait({label:label+duration+' min',duration}),'Wait for circus work · '+result);
});
test('Time refresh retains a walk review. Losing eligibility, leaving or removing the route cannot spend it.',()=>{
    const dom=createDom();dom.loadHTML('<html><body></body></html>');globalThis.document=dom.document;
    const spent=[],ui=makeDayPanel({walk:id=>spent.push(id),walkButton:()=>document.createElement('button')});
    const day=localDay(trained(),data);
    const moves=[place,bakery,'a','b'].map(to=>({to,id:'to.'+to,destination:to===place||to===bakery?to:'Gate',minutes:2,eligible:true}));
    const view={day,moves,jobs:[],objectActs:[]};
    assert.deepEqual([...ui.render(view)],['to.tent','to.bakery']);
    document.body.append(ui.section);
    const select=ui.section.querySelector('select'),go=ui.section.querySelector('[data-day-go]');
    assert.ok(go.hidden);
    assert.deepEqual([...select.querySelectorAll('option')].slice(1).map(o=>o.textContent),['Gate · 2 min · 1 of 2','Gate · 2 min · 2 of 2']);
    select.value='to.b';select.onchange();
    assert.deepEqual(spent,[]);assert.equal(go.disabled,false);
    ui.update({...view,day:{...day,elapsed:2438}});
    assert.match(ui.section.textContent,/17:00Too late/);assert.equal(select.value,'to.b');
    go.onclick();assert.deepEqual(spent,['to.b']);
    ui.render({...view,moves:moves.map(m=>({...m,eligible:false,reasons:['Busy.']}))});
    assert.equal(select.value,'to.b');assert.equal(go.disabled,true);go.onclick();
    ui.render({...view,day:{...day,at:'a'}});assert.ok(go.hidden);go.onclick();
    select.value='to.a';select.onchange();
    ui.render({...view,moves:moves.slice(0,2)});go.onclick();
    assert.deepEqual(spent,['to.b']);
});
