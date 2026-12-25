import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeLocalLife, advanceLocalLife as advanceWithStream, localLifeAction, localLifeView, localLifeQuestView, LOCAL_LIFE_BALANCE, VILLAGE_STANDING, villageStandingSentence, MEAL_SCHEDULE, localSearchMethod, recordLocalPurchases} from '../src/absorb_c2/local_life.js';
import {createLocalLifePanel} from '../src/absorb_c2/panel.js';
import {grantEarnedTitles, titleView} from '../src/titles.js';
import {createDiscoveryCuePolicy} from '../src/native_discovery_policy.js';

// absorb_c2: original fixture scope retained.
{
// Procgen requires a saved stream; calls that roll nothing get a fixed no-hit draw.
const advanceLocalLife=(raw,c,rng=()=>.999)=>advanceWithStream(raw,c,rng);
const frame=(overrides={})=>({worldId:'base.frontier',location:'Village',alive:true,idle:true,clock:0,calendarMinute:720,
    perception:0,money:20,foodPoisonRemaining:0,...overrides});
test('C2 compatibility: absent saves default empty; unsupported or malformed containers reject',()=>{
    const s=normalizeLocalLife();assert.equal(s.mealClaim,null);assert.equal(s.poisonMinutes,0);assert.equal(s.hubDay,null);
    assert.equal(s.searches.Village.found,false);
    assert.deepEqual(normalizeLocalLife(undefined),s);
    assert.throws(()=>normalizeLocalLife({schema:99,meals:8}),/Unsupported/);
    for(const malformed of [null,[],false,3,'saved']) assert.throws(()=>normalizeLocalLife(malformed),/Invalid/);
    assert.equal(normalizeLocalLife({mealClaim:-1,searches:{Village:{misses:1e8}}}).searches.Village.misses,100);
});
test('C2 source balance matches its balance file',()=>{
    const baseline=JSON.parse(readFileSync(new URL('../src/absorb_c2/balance.json',import.meta.url)));
    assert.deepEqual(baseline.searchAndExposure,LOCAL_LIFE_BALANCE);assert.deepEqual(baseline.meal,MEAL_SCHEDULE);
});
test('C2 exposure is played, bounded by actual remaining poison and replay resistant',()=>{
    let s=advanceLocalLife(undefined,frame({foodPoisonRemaining:20})).state;
    let p=advanceLocalLife(s,frame({clock:3,foodPoisonRemaining:2}));
    assert.equal(p.native.skillXp['Poison resistance'],.5);assert.equal(p.state.poisonMinutes,2);
    assert.deepEqual(advanceLocalLife(p.state,frame({clock:3,foodPoisonRemaining:20})).native.skillXp,{});
    assert.deepEqual(advanceLocalLife(p.state,frame({clock:5,worldId:'elsewhere',foodPoisonRemaining:20})).native.skillXp,{});
    assert.equal(s.poisonMinutes,0,'planning must not mutate the prior live state');
});
test('C2 five-minute searches persist misses, cap chance, and award a finite native item once',()=>{
    let s=localLifeAction(undefined,frame(),'look').state;
    let p=advanceLocalLife(s,frame({clock:4}),()=>.999);assert.equal(p.state.searches.Village.misses,0);
    p=advanceLocalLife(p.state,frame({clock:5}),()=>.999);assert.equal(p.state.searches.Village.misses,1);
    s=JSON.parse(JSON.stringify(p.state));assert.match(localLifeView(s,frame()).summaryDetail,/15%/);
    s.searches.Village.misses=100;
    assert.match(localLifeView(s,frame({perception:1e5})).summaryDetail,/40%/);
    p=advanceLocalLife(s,frame({clock:10}),()=>.39);assert.deepEqual(p.native.items,[{item_id:'Linen cloth',count:1}]);
    assert.equal(p.state.looking,false);assert.equal(localLifeAction(p.state,frame(),'look').ok,false);
    assert.deepEqual(advanceLocalLife(p.state,frame({clock:11})).native.items,[]);
});
test('a Watchcraft report leads to the existing well find once, with normal search time',()=>{
    const dark = {knowsWellLinen:true,illumination:0};
    const context = frame(dark);
    const started = localLifeAction(undefined,context,'look');
    assert.match(localLifeView(started.state,context).summary,/Tessa’s report/);
    assert.equal(localLifeView(undefined,context).rows[0].label,'Look around the well (10 min)');
    const noRoll = () => assert.fail('Known location should not roll for a loose find');
    const early = advanceLocalLife(started.state,frame({...dark,clock:9}),noRoll);
    assert.deepEqual(early.native.items,[]);
    const found = advanceLocalLife(early.state,frame({...dark,clock:10}),noRoll);
    assert.deepEqual(found.native.items,[{item_id:'Linen cloth',count:1}]);
    assert.match(found.messages[0],/linen.*well/);
    assert.equal(localLifeAction(found.state,context,'look').ok,false);
    assert.equal(localLifeView(found.state,context).rows[0].label,'Nothing left to find');
    const shack = frame({...dark,location:'Shack'});
    assert.equal(localLifeView(undefined,shack).rows[0].label,'Look around');
});
test('C2 interruptions and clock jumps never replay unbounded idle searches',()=>{
    let s=localLifeAction(undefined,frame(),'look').state;
    let p=advanceLocalLife(s,frame({clock:1000,idle:false}));assert.equal(p.state.looking,false);assert.deepEqual(p.native.items,[]);
    s=localLifeAction(undefined,frame(),'look').state;
    p=advanceLocalLife(s,frame({clock:1000}),()=>.999);assert.equal(p.state.searches.Village.misses,1);
    p=advanceLocalLife(p.state,frame({clock:1001,location:'Shack'}));assert.equal(p.state.looking,false);
    s=localLifeAction(undefined,frame({location:'Shack'}),'look').state;
    p=advanceLocalLife(s,frame({location:'Shack',clock:5}),()=>0);assert.deepEqual(p.native.items,[{item_id:'Stale bread',count:1}]);
});
test('C2 hub contact has common-clock cadence, saved misses and one daily occurrence',()=>{
    let s=advanceLocalLife(undefined,frame()).state;
    let p=advanceLocalLife(s,frame({clock:14}),()=>0);assert.equal(p.state.encounter,null);
    p=advanceLocalLife(p.state,frame({clock:15}),()=>.999);assert.equal(p.state.hubMisses,1);
    p=advanceLocalLife(JSON.parse(JSON.stringify(p.state)),frame({clock:30}),()=>.25);assert.equal(p.state.encounter,'runner');
    assert.equal(localLifeAction(p.state,frame({clock:30,money:4}),'help').ok,false);
    const before=structuredClone(p.state),help=localLifeAction(p.state,frame({clock:30}),'help');
    assert.deepEqual(p.state,before);assert.equal(help.native.money,-5);assert.equal(help.native.skillXp.Perception,2);
    assert.equal(advanceLocalLife(help.state,frame({clock:100}),()=>0).state.encounter,null);
    const decline=localLifeAction(p.state,frame({clock:30}),'decline');assert.equal(decline.native.money,0);
    p=advanceLocalLife(decline.state,frame({clock:110,calendarMinute:2160}),()=>0);assert.equal(p.state.encounter,'runner');
});
test('C2 free meal derives from native calendar, persists claim, and skips missed days',()=>{
    assert.equal(localLifeAction(undefined,frame({calendarMinute:719}),'meal').ok,false);
    assert.equal(localLifeAction(undefined,frame({calendarMinute:840}),'meal').ok,false);
    const p=localLifeAction(undefined,frame(),'meal');assert.equal(p.ok,true);assert.equal(p.state.mealClaim,0);
    assert.deepEqual(p.native.items,[{item_id:'Stale bread',count:1}]);
    const reload=JSON.parse(JSON.stringify(p.state));assert.equal(localLifeAction(reload,frame(),'meal').ok,false);
    const later=localLifeAction(reload,frame({calendarMinute:720+1440*10}),'meal');
    assert.equal(later.state.meals,2);assert.equal(later.native.items[0].count,1);
});
test('C2 no random rolls on rendering or invalid actions; rollback keeps claims and money unchanged',()=>{
    const s=normalizeLocalLife(),copy=structuredClone(s);
    assert.equal(localLifeView(s,frame({idle:false})).rows.every(r=>r.disabled),true);
    assert.equal(localLifeAction(s,frame({worldId:'elsewhere'}),'meal').ok,false);
    localLifeView(s,frame());localLifeAction(s,frame(),'meal');assert.deepEqual(s,copy);
    const retry=localLifeAction(s,frame(),'meal');assert.equal(retry.ok,true,'discarding a failed save plan does not consume a claim');
    const old={...s,lastClock:30,lastHubAttempt:0};
    assert.equal(advanceLocalLife(old,frame({clock:30}),()=>{throw new Error('load must not roll');}).state.encounter,null);
});
test('C2 panel reattaches after native location menu clears unchanged view',()=>{
    class Element {
        constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.parentElement=null;}
        append(...children){for(const child of children){child.remove();this.children.push(child);child.parentElement=this;}}
        remove(){if(this.parentElement){const list=this.parentElement.children;list.splice(list.indexOf(this),1);this.parentElement=null;}}
        replaceChildren(...children){for(const child of [...this.children])child.remove();this.append(...children);}
        setAttribute(){}
        addEventListener(){}
        querySelector(){return null;}
    }
    const prior=globalThis.document;
    globalThis.document={createElement:tag=>new Element(tag),activeElement:null};
    try {
        const container=new Element('div'),p=createLocalLifePanel({container,
            read:()=>({state:normalizeLocalLife(),context:frame()}),act:()=>{}});
        assert.equal(p.panel.parentElement,container);
        const body=p.panel.children[1],before=[...body.children];
        const ready=body.children.find(n=>n.dataset.localLifeAction&&!n.disabled);
        assert.ok(ready);
        assert.equal(p.panel.children[0].children[0].textContent,'Local life · '+ready.textContent.split(' · ')[0]);
        container.replaceChildren();assert.equal(p.panel.parentElement,null);
        p.render();assert.equal(p.panel.parentElement,container);
        assert.deepEqual(body.children,before,'unchanged view should reattach without rebuilding content');
        assert.equal(container.children.filter(n=>n===p.panel).length,1);
        p.render();assert.equal(container.children.length,1);p.destroy();
    } finally {if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

test('rows that cannot be used now are one line, each name keeping its reason on hover', async () => {
    const {createDom} = await import('../scripts/headless/dom.mjs');
    const prior=globalThis.document, doc=createDom().document;
    globalThis.document=doc;
    try {
        const container=doc.createElement('div'), context=frame({clock:1000,calendarMinute:390});
        const p=createLocalLifePanel({container,read:()=>({state:normalizeLocalLife(),context}),act:()=>{}});
        const buttons=[...p.panel.querySelectorAll('button')];
        assert.equal(buttons.filter(b=>b.disabled).length,0);
        const line=p.panel.querySelector('.local-life-later');
        assert.match(line.textContent,/^Later today: watch, market, bread\./);
        assert.match(line.textContent,/Not yet: .*parcel work/);
        const watch=line.querySelector('[data-local-life-action="watch"]');
        assert.match(watch.title,/Village watch: opens in/);
        assert.equal(watch.getAttribute('aria-disabled'),'true');
    } finally {if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

test('parcel first row and quest disclose the mill prerequisite until it is open',()=>{
 const s={pamphletRead:true};
 assert.match(localLifeView(s,frame({millUnlocked:false})).rows.find(r=>r.id==='parcel').label,/Cave room.*report/);
 assert.match(localLifeQuestView(s,{millUnlocked:false}).find(q=>q.id==='village.parcel').objective,/Cave room.*report/);
 assert.doesNotMatch(localLifeQuestView(s,{millUnlocked:true}).find(q=>q.id==='village.parcel').objective,/Before collecting/);
});

test('ongoing local search changes method as light/means change and retains completed work',()=>{
 let s=advanceLocalLife(undefined,frame({location:'Shack',illumination:60})).state;
 s=localLifeAction(s,frame({location:'Shack',illumination:60}),'look').state;
 s=advanceLocalLife(s,frame({location:'Shack',illumination:60,clock:2})).state;assert.equal(s.searchProgress,2);
 s=advanceLocalLife(s,frame({location:'Shack',illumination:0,clock:4})).state;assert.equal(s.searchProgress,3);
 const before=structuredClone(s),view=localLifeView(s,frame({location:'Shack',illumination:0,clock:4}));
 assert.match(view.summary,/too dark to look/);assert.match(view.summaryDetail,/feeling about/);assert.match(view.rows[0].label,/^Stop looking \(this one ends in 4 min\)$/);assert.deepEqual(s,before);
 s=normalizeLocalLife(JSON.parse(JSON.stringify(s)));assert.equal(s.searchProgress,3);
 const done=advanceLocalLife(s,frame({location:'Shack',illumination:0,nightVisionRatio:.5,clock:6}),()=>0);
 assert.equal(done.state.searches.Shack.found,true);assert.equal(done.native.items.length,1);
 assert.equal(localSearchMethod({illumination:0,nightVisionRatio:.5}).id,'visual');
 assert.equal(localSearchMethod({illumination:0}).id,'touch');
 assert.equal(localSearchMethod({illumination:80}).id,'visual');
 assert.equal(advanceLocalLife(done.state,frame({location:'Shack',illumination:0,clock:30}),()=>0).native.items.length,0);
});

}

// p23_life_loops: original fixture scope retained.
{
// Procgen requires a saved stream; calls that roll nothing get a fixed no-hit draw.
const advanceLocalLife=(raw,c,rng=()=>.999)=>advanceWithStream(raw,c,rng);
const c=(x={})=>({worldId:'base.frontier',alive:true,idle:true,location:'Village',clock:420,calendarMinute:420,money:20,perception:0,millUnlocked:true,...x});
test('life-loop schema upgrades old accounts without inventing historical time or purchases',()=>{
    for(const raw of [undefined,{schema:1},{schema:2,helped:1,runnerMealsIssued:1,runnerMealsUsed:0}]){
        const s=normalizeLocalLife(raw);assert.equal(s.schema,3);assert.equal(s.homeMinutes,0);assert.equal(s.itemsBought,0);
        assert.deepEqual(normalizeLocalLife(JSON.parse(JSON.stringify(s))),s);
    }
    assert.throws(()=>normalizeLocalLife({...normalizeLocalLife(),schema:4}),/Unsupported/);
    assert.throws(()=>normalizeLocalLife({...normalizeLocalLife(),itemsBought:-1}),/Invalid/);
    assert.throws(()=>normalizeLocalLife({...normalizeLocalLife(),parcelStep:4}),/Invalid/);
});
test('home minutes count only observed home steps and settled purchase quantities feed public titles',()=>{
    let s=advanceLocalLife(undefined,c({location:'Shack'})).state;
    s=advanceLocalLife(s,c({location:'Shack',clock:1860,calendarMinute:1860})).state;
    assert.equal(s.homeMinutes,1440);
    assert.equal(advanceLocalLife(s,c({clock:1870})).state.homeMinutes,1440);
    const p=recordLocalPurchases(s,25);assert.equal(s.itemsBought,0);assert.equal(p.itemsBought,25);
    assert.throws(()=>recordLocalPurchases(s,NaN));
    assert.deepEqual(grantEarnedTitles({}, {home_minutes:p.homeMinutes,items_bought:p.itemsBought},0),['homebody','local_customer','quiet_hour','pantry_keeper']);
    assert.equal(titleView({}, {items_bought:7}).find(r=>r.id==='local_customer').progress,7);
});
test('watch gates accept window, pays once at evening and permits later days without catch-up pay',()=>{
    assert.equal(localLifeAction(undefined,c({calendarMinute:419}),'watch').ok,false);
    assert.equal(localLifeAction(undefined,c({calendarMinute:600}),'watch').ok,false);
    const start=localLifeAction(undefined,c(),'watch');assert.equal(start.ok,true);
    let p=advanceLocalLife(start.state,c({clock:1199,calendarMinute:1199}),()=>.999);assert.equal(p.native.money,0);
    p=advanceLocalLife(p.state,c({clock:1200,calendarMinute:1200}),()=>.999);
    assert.equal(p.native.money,12);assert.equal(p.native.skillXp.Perception,3);assert.equal(p.state.watchShifts,1);
    assert.equal(advanceLocalLife(p.state,c({clock:1201,calendarMinute:1201}),()=>.999).native.money,0);
    assert.equal(localLifeAction(p.state,c({clock:1860,calendarMinute:1860}),'watch').ok,true);
    const missed=advanceLocalLife(start.state,c({clock:420+1440*7,calendarMinute:420+1440*7}),()=>.999);
    assert.equal(missed.state.watching,false);assert.equal(missed.native.money,0);
});
test('watch interrupted by work or travel never pays; saved active state resumes without replay',()=>{
    const start=localLifeAction(undefined,c(),'watch').state;
    for(const patch of [{idle:false},{location:'Shack'},{worldId:'other'},{alive:false}]){
        const p=advanceLocalLife(start,c({clock:421,...patch}));assert.equal(p.state.watching,false);assert.equal(p.native.money,0);
    }
    const reload=normalizeLocalLife(JSON.parse(JSON.stringify(start)));
    assert.deepEqual(advanceLocalLife(reload,c()).native.skillXp,{});
    assert.equal(localLifeAction(reload,c(),'stop_watch').state.watching,false);
});
test('weekly restock uses saved calendar claim, next opening and no stockpiling missed weeks',()=>{
    const at=c({calendarMinute:540});
    const p=localLifeAction(undefined,at,'market');assert.equal(p.ok,true);assert.equal(p.native.items[0].count,1);
    assert.equal(localLifeAction(JSON.parse(JSON.stringify(p.state)),at,'market').ok,false);
    const later=localLifeAction(p.state,c({calendarMinute:540+10080*10}),'market');assert.equal(later.native.items[0].count,1);
    assert.match(localLifeView(p.state,at).rows.find(r=>r.id==='market').label,/back in 7 days/);
});
test('chance visitor is rolled only on arrival, retained on meeting and pamphlet unlocks ordered relay',()=>{
    let s=advanceLocalLife(undefined,c()).state;
    s=advanceLocalLife(s,c({location:'Shack',clock:421}),()=>.999).state;
    const meet=advanceLocalLife(s,c({clock:422}),()=>0);assert.equal(meet.state.visitorMet,true);
    s=meet.state;assert.equal(localLifeAction(s,c(),'parcel').ok,false);
    s=localLifeAction(s,c(),'pamphlet').state;
    assert.equal(localLifeAction(s,c({millUnlocked:false}),'parcel').ok,false);
    s=localLifeAction(s,c(),'parcel').state;assert.match(localLifeQuestView(s).find(q=>q.id==='village.parcel').objective,/Eastern mill/);
    assert.equal(localLifeAction(s,c(),'parcel').ok,false);
    s=localLifeAction(s,c({location:'Eastern mill'}),'parcel').state;
    const finish=localLifeAction(s,c(),'parcel');assert.equal(finish.native.money,8);assert.equal(finish.state.parcelStep,3);
    assert.equal(localLifeAction(finish.state,c(),'parcel').ok,false);
    assert.match(localLifeAction(finish.state,c(),'mentor').messages[0],/relay is finished/);
    assert.equal(localLifeQuestView(finish.state).find(q=>q.id==='village.parcel').completed,true);
    assert.equal(advanceLocalLife(meet.state,c({clock:422}),()=>{throw Error('repeat clock');}).state.visitorMet,true);
});
test('search reports remaining finds and exhaustion; bleeding exposure trains Iron skin only on played ticks',()=>{
    const empty=normalizeLocalLife();assert.match(localLifeView(empty,c()).summary,/Something might be tucked away/);assert.doesNotMatch(localLifeView(empty,c()).summary,/\d/,'round 5: odds live in summaryDetail');
    empty.searches.Village.found=true;assert.match(localLifeView(empty,c()).summary,/Nothing left to find/);
    assert.equal(localLifeView(empty,c()).rows.find(r=>r.id==='look').disabled,true);
    empty.lastClock=420;
    const p=advanceLocalLife(empty,c({clock:425,bleedingRemaining:2}),()=>.999);
    assert.equal(p.native.skillXp['Iron skin'],.5);
    assert.equal(advanceLocalLife(p.state,c({clock:425,bleedingRemaining:2})).native.skillXp['Iron skin'],undefined);
});
test('title cue shares discovery policy but never responds to restored rows or duplicates',()=>{
    const policy=createDiscoveryCuePolicy({eventType:'native-title-discovery',singular:'Title earned',plural:'titles'});
    assert.equal(policy.take([{id:'homebody',known:true,label:'Homebody'}]),null);
    const e={type:'native-title-discovery',id:'homebody',known:true,label:'Homebody',settled:true};
    assert.equal(policy.take([e]).text,'Title earned: Homebody');assert.equal(policy.take([e]),null);
});

test('village notices completed service only: watch and relay receipts grant Village reputation once',()=>{
    const start=localLifeAction(undefined,c(),'watch');assert.match(start.messages[0],/\+2 Village reputation/);
    assert.deepEqual(start.native.reputation,{});
    assert.match(localLifeView(undefined,c()).rows.find(r=>r.id==='watch').label,/\+2 Village reputation/);
    let p=advanceLocalLife(start.state,c({clock:1199,calendarMinute:1199}));assert.deepEqual(p.native.reputation,{});
    p=advanceLocalLife(p.state,c({clock:1200,calendarMinute:1200}));
    assert.deepEqual(p.native.reputation,{Village:VILLAGE_STANDING.watch});assert.match(p.messages.at(-1),/\+2 Village reputation/);
    assert.deepEqual(advanceLocalLife(p.state,c({clock:1201,calendarMinute:1201})).native.reputation,{});
    assert.deepEqual(advanceLocalLife(p.state,c({clock:1200,calendarMinute:1200})).native.reputation,{});
    assert.deepEqual(advanceLocalLife(start.state,c({clock:421,location:'Shack'})).native.reputation,{});
    let s={...normalizeLocalLife(),pamphletRead:true};
    s=localLifeAction(s,c(),'parcel').state;
    const mill=localLifeAction(s,c({location:'Eastern mill'}),'parcel');assert.deepEqual(mill.native.reputation,{});
    assert.match(localLifeView(mill.state,c()).rows.find(r=>r.id==='parcel').label,/\+3 Village reputation/);
    const finish=localLifeAction(mill.state,c(),'parcel');
    assert.deepEqual(finish.native.reputation,{Village:VILLAGE_STANDING.relay});assert.match(finish.messages[0],/\+3 Village reputation/);
    assert.equal(localLifeAction(finish.state,c(),'parcel').ok,false);
});

test('leaving says what it costs; returning says what waits; the place remembers standing',()=>{
    const start=localLifeAction(undefined,c(),'watch');assert.match(start.messages[0],/forfeits the rest/);
    assert.match(localLifeView(undefined,c()).rows.find(r=>r.id==='watch').label,/leaving early forfeits them/);
    const on=advanceLocalLife(start.state,c({clock:480,calendarMinute:480}));
    assert.match(localLifeView(on.state,c({clock:480,calendarMinute:480})).rows.find(r=>r.id==='stop_watch').label,/60 minutes served; forfeits 1C 2W, 3 Perception XP and \+2 Village reputation/);
    const left=localLifeAction(on.state,c({clock:480,calendarMinute:480}),'stop_watch');
    assert.match(left.messages[0],/after 1 h: 1C 2W, 3 Perception XP and \+2 Village reputation forfeited\. Persistence XP already earned stays/);
    assert.match(advanceLocalLife(on.state,c({clock:481,calendarMinute:481,location:'Shack'})).messages[0],/interrupted after 1 h: 1C 2W/);
    // Relay: mid-relay rows say nothing is lost; before starting they say nothing extra.
    let s={...normalizeLocalLife(),pamphletRead:true};
    assert.doesNotMatch(localLifeView(s,c()).rows.find(r=>r.id==='parcel').label,/nothing is lost/);
    s=localLifeAction(s,c(),'parcel').state;
    assert.match(localLifeView(s,c({location:'Eastern mill'})).rows.find(r=>r.id==='parcel').label,/waits while you travel or rest; nothing is lost/);
    // Arrival note: only on an observed move into Village, never on load, a repeated clock or staying.
    let a=advanceLocalLife(undefined,c({clock:0,calendarMinute:500,location:'Shack'})).state;
    const back=advanceLocalLife(a,c({clock:30,calendarMinute:530}));
    assert.match(back.messages.find(m=>m.startsWith('Back in Village'))||'',/^Back in Village: The watch is taking volunteers until 10:00\.$/);
    assert.equal(advanceLocalLife(back.state,c({clock:31,calendarMinute:531})).messages.some(m=>m.startsWith('Back')),false);
    assert.equal(advanceLocalLife(a,c({clock:0,calendarMinute:500})).messages.some(m=>m.startsWith('Back')),false);
    assert.equal(advanceLocalLife(undefined,c({clock:5,calendarMinute:505})).messages.some(m=>m.startsWith('Back')),false);
    const relayBack=advanceLocalLife({...normalizeLocalLife(),pamphletRead:true,parcelStep:2,lastClock:0,lastLocation:'Eastern mill'},c({clock:60,calendarMinute:780}));
    assert.match(relayBack.messages.find(m=>m.startsWith('Back'))||'',/midday bread is on the table; the old craftsman expects your receipt/);
    const standingRelayBack=advanceLocalLife({...normalizeLocalLife(),parcelStarted:true,parcelStep:2,lastClock:0,lastLocation:'Eastern mill'},c({clock:60,calendarMinute:780,villageReputation:4}));
    assert.match(standingRelayBack.messages.find(m=>m.startsWith('Back'))||'',/the old craftsman expects your receipt/,'returning receipt is due through either admission route');
    // Description: silent for a Stranger, names actual service at Known Face.
    assert.equal(villageStandingSentence(undefined,3),'');
    assert.equal(villageStandingSentence({...normalizeLocalLife(),watchShifts:5},10),'People nod when you pass. They remember your 5 watch shifts.');
    assert.equal(villageStandingSentence({...normalizeLocalLife(),watchShifts:1,parcelRuns:2},50),'You are counted among the people who live here. They remember your 1 watch shift and 2 parcel relays.');
    assert.equal(villageStandingSentence({...normalizeLocalLife(),watchShifts:3},-5),'People here watch their purses when you pass.');
});

test('Village standing opens the elder\'s parcel work without closing the courier route',()=>{
    const stranger=localLifeView(undefined,c({villageReputation:2})).rows.find(r=>r.id==='parcel');
    assert.equal(stranger.disabled,true);
    assert.equal(stranger.detail,"Needs Known Face standing in Village (4 reputation); you are Stranger. The visiting courier's pamphlet also opens it.");assert.match(stranger.label,/once the village knows your face/);
    assert.equal(localLifeAction(undefined,c({villageReputation:2}),'parcel').ok,false);
    assert.equal(localLifeQuestView(undefined,c({villageReputation:2})).some(q=>q.id==='village.parcel'),false);
    // Courier route unchanged for a Stranger.
    const courier={...normalizeLocalLife(),pamphletRead:true};
    assert.equal(localLifeView(courier,c({villageReputation:0})).rows.find(r=>r.id==='parcel').disabled,false);
    // Two shifts (+4) make a Known Face: the row and the elder open the relay.
    const known=c({villageReputation:2*VILLAGE_STANDING.watch});
    const row=localLifeView(undefined,known).rows.filter(r=>r.id==='parcel');
    assert.equal(row.length,1);assert.equal(row[0].disabled,false);assert.match(row[0].label,/^Parcel relay 1\/3/);
    assert.match(localLifeAction(undefined,known,'mentor').messages[0],/^Elder: You have kept our watch; I can trust you with a parcel\./);
    assert.match(localLifeQuestView(undefined,known).find(q=>q.id==='village.parcel').description,/^The elder connects/);
    const started=localLifeAction(undefined,known,'parcel');assert.equal(started.ok,true);
    // A begun relay stays open if standing later falls.
    const fallen=c({location:'Eastern mill',villageReputation:-1});
    assert.equal(localLifeView(started.state,fallen).rows.find(r=>r.id==='parcel').disabled,false);
    assert.equal(localLifeAction(started.state,fallen,'parcel').ok,true);
});

test('parcel relays remain repeatable with explicit restart and three handoffs per pay',()=>{
    let s={...normalizeLocalLife(),pamphletRead:true};
    for(let run=0;run<2;run++) {
        s=localLifeAction(s,c(),'parcel').state;
        s=localLifeAction(s,c({location:'Eastern mill'}),'parcel').state;
        const finish=localLifeAction(s,c(),'parcel');assert.equal(finish.native.money,8);s=finish.state;
        assert.equal(s.parcelRuns,run+1);assert.equal(localLifeAction(s,c(),'parcel').ok,false);
        const again=localLifeAction(s,c(),'parcel_again');assert.equal(again.ok,true);assert.equal(again.native.money,0);s=again.state;
    }
});

}


test('the agreed craftsman handoff and Tessa’s patrol have two non-overlapping terms',()=>{
    const at=minute=>({worldId:'base.frontier',location:'Village',alive:true,idle:true,clock:minute,calendarMinute:minute});
    const carried=normalizeLocalLife({parcelStep:2,parcelStarted:true});
    assert.equal(carried.parcelCommitment,undefined,'older carried receipts stay walk-in');
    assert.equal(localLifeAction(carried,at(615),'parcel').native.money,8);
    const agreed=localLifeAction(carried,at(615),'relay_appointment').state;
    assert.match(localLifeView(agreed,at(615)).commitments.join(' '),/11:00–13:00 patrol overlaps the handoff/);
    assert.equal(localLifeAction(agreed,at(615),'parcel').ok,false);
    assert.equal(localLifeAction(agreed,at(660),'patrol_start').ok,false);

    const kept=localLifeAction(agreed,at(615),'patrol_later').state;
    const keptReceipt=localLifeAction(kept,at(720),'parcel');
    assert.equal(keptReceipt.native.money,8);
    assert.equal(localLifeAction(keptReceipt.state,at(720),'parcel').ok,false);
    assert.equal(localLifeAction(keptReceipt.state,at(779),'patrol_start').ok,false);
    const later=localLifeAction(keptReceipt.state,at(780),'patrol_start');
    assert.equal(later.state.parcelCommitment.started,true);
    assert.equal(localLifeAction(later.state,at(781),'patrol_start').ok,false);

    const moved=localLifeAction(agreed,at(615),'patrol_move');
    assert.match(moved.messages.join(' '),/Wend.*13:30/);
    const early=localLifeAction(moved.state,at(660),'patrol_start').state;
    assert.equal(early.parcelCommitment.moved,true);
    assert.equal(localLifeAction(early,at(720),'parcel').ok,false);
    assert.equal(localLifeAction(early,at(809),'parcel').ok,false);
    assert.equal(localLifeAction(early,at(810),'parcel').native.money,8);
    assert.deepEqual(agreed.parcelCommitment,{day:0,patrol:null,moved:false,started:false});
    assert.throws(()=>normalizeLocalLife({...moved.state,parcelStep:1}),/Invalid saved Village commitment/);

    const missed=localLifeAction(kept,at(800),'patrol_start');
    assert.equal(missed.ok,false);
    const released=localLifeAction(kept,at(800),'patrol_release').state;
    const next=localLifeAction(released,at(800),'relay_appointment').state;
    assert.deepEqual(next.parcelCommitment,{day:1,patrol:null,moved:false,started:false});
});

const villager=(x={})=>({worldId:'base.frontier',alive:true,idle:true,location:'Village',clock:420,calendarMinute:420,money:20,perception:0,millUnlocked:true,...x});
test('the pamphlet and the elder promise only what is open', () => {
    const met = {...normalizeLocalLife(), visitorMet: true}, shut = villager({day: 2, millUnlocked: false, fought: false});
    const read = localLifeAction(met, shut, 'pamphlet');
    assert.match(read.messages.join(' '), /starts once the Eastern mill is open to you.*Cave room/); assert.doesNotMatch(read.messages.join(' '), /You can start/);
    assert.match(localLifeView(read.state, shut).rows.find(row => row.id === 'parcel').later, /once the Eastern mill is open/);
    assert.match(localLifeAction(met, villager({day: 2}), 'pamphlet').messages.join(' '), /You can start the parcel relay now/);

    const neighbors = {schema: 1, since: 1, told: 2, acts: [{d: 2, t: 'wend.roof', c: 'shingle'}], work: null, lessons: {}};
    const ask = more => localLifeAction({...met, neighbors}, {...shut, ...more}, 'mentor').messages.join(' ');
    assert.match(ask({}), /^Elder: Lend me a hand: .*The field and the cave can wait/);
    assert.match(ask({fought: true}), /Clear the Cave room/, 'a life that fights hears what it always did');
});
test('linen Corrie left is named where it can be picked up', () => {
    const view = runnerLinen => localLifeView({...normalizeLocalLife(), searches: {...normalizeLocalLife().searches, Village: {misses: 0, found: true}}}, villager({runnerLinen})).summary;
    assert.match(view(true), /Corrie left you some linen.*Herb bed and pastimes/); assert.match(view(false), /Nothing left to find here/);
});
