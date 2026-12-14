import test from 'node:test';
import assert from 'node:assert/strict';
import {TIDEMARK_IDS as ids,TIDEMARK_KEYS as keys,TIDEMARK_LOCATIONS as places,tidemarkActions} from '../src/feature_expansion_destination.js';
import {harborStock,harborTrip,harborChoices} from '../src/read_models/tidemark.js';
import {harborWays} from '../src/ui/tidemark.js';

const hand={owned:0,leather:1,loan:false,logs:2},stock={shopKits:2,shopLogs:3,reservedKits:1,salvageLogs:2};
const landing={inside:true,chart:true,met:true,hand,stock,tide:'Low',turn:'9 min'};
const options=(d,blocked=[])=>harborChoices(d,tidemarkActions.map(a=>({...a,eligible:!blocked.includes(a.id.slice(9))})));
const row=(v,id)=>v.rows.find(r=>r.id===id);
const names=v=>v.rows.map(r=>r.id);
const learned={...landing,accepted:true,learned:true,inspected:true};

test('the harbor entry reviews a passage without crossing, paying or displacing Ways out',()=>{
    let uses=0;
    const open=()=>uses++;
    const village={inVillage:true,people:[{id:'villageElder',met:false}]};
    assert.deepEqual(harborWays(village,open),[]);
    village.people[0].met=true;
    const [chart]=harborWays(village,open);
    assert.equal(chart.name,'Harbor chart');
    assert.equal(chart.boardRole,'Same life');
    assert.equal(chart.role,'Visit · same life');
    assert.deepEqual(harborWays({...village,dialogue:true},open),[]);
    assert.equal(harborWays({...village,history:{simulation:{knowledge:{player:{'tidemark.chart':{}}}}}},open)[0].name,'Tidemark');
    assert.deepEqual(harborWays({worldId:'another.place'},open),[]);
    const [dock,terrace]=[places.dock,places.terrace].map(place=>harborWays({worldId:ids.world,place},open)[0]);
    assert.equal(dock.name,'Village');
    assert.equal(terrace.name,'Landing');
    assert.equal(uses,0);
    dock.run();
    assert.equal(uses,1);
});

test('reading, opening the paid passage, entering it and starting a new life stay distinct',()=>{
    const home={inside:false,hand};
    const first=options(home);
    assert.deepEqual(names(first),['chart']);
    assert.equal(first.cargo,'');
    assert.deepEqual(first.notes,[]);
    const seen=options({...home,chart:true});
    assert.deepEqual(names(seen),['open']);
    assert.match(row(seen,'open').terms,/1 wooden coin once/);
    assert.match(seen.notes.join(' '),/different body/);
    const back=options({...learned,inside:false,opened:true,paid:true});
    assert.deepEqual(names(back),['enter']);
    assert.match(back.result,/linked floats/);
    assert.match(back.notes.join(' '),/leatherworking kit/);
    assert.match(back.notes.join(' '),/paid/);
});

test('count the real exact item including a single borrowed unit, preserving all other lot keys',()=>{
    const tagged=JSON.stringify({id:'Portable leatherworking kit',quality:40,lineage:{components:['hide']}});
    const bag=Object.freeze({[tagged]:1,[keys.kit]:2,[keys.log]:2,'{"id":"Rough wood log","quality":10}':5});
    assert.deepEqual(harborStock(bag,true),{leather:1,owned:1,loan:true,logs:2});
    assert.equal(harborStock(bag,false).owned,2);
    assert.equal(harborStock({[keys.kit]:1},true).owned,0);
    assert.equal(harborStock({[tagged]:1},false).owned,0);
});

test('borrow to inspect, learn to set the floats, return the loan before spending from the same stack',()=>{
    const early=options(landing,['inspect_floats']);
    assert.match(row(early,'inspect_floats').reason,/Borrow/);
    assert.ok(row(early,'borrow_kit'));
    assert.ok(!row(early,'balance'));
    const offer=options({...landing,accepted:true},['balance']);
    assert.match(row(offer,'balance').reason,/Learn/);
    assert.match(row(offer,'timber').terms,/6 min.*2 logs.*2 stamina/);
    for(const owned of [0,1]){
        const loan=options({...learned,hand:{...hand,loan:true,owned}},['balance','return']);
        assert.match(row(loan,'return').reason,/loan/i);
        assert.match(row(loan,'balance').reason,owned?/keep your own/:/only covers inspection/);
        assert.match(row(loan,'return_kit').terms,owned?/Leaves 1 survey kit/:/Nessa/);
        assert.equal(row(loan,'balance').eligible,false);
    }
    const ready=options({...learned,hand:{...hand,owned:1}});
    assert.match(row(ready,'balance').terms,/2 min.*1 owned kit.*2 stamina/);
    assert.equal(row(ready,'balance').reason,'');
    assert.equal(row(ready,'return_kit'),undefined);
});

test('flooding, stock, reserved wages, and the way out are read from the current visit',()=>{
    const d={...learned,tide:'High',hand:{...hand,logs:1},stock:{...stock,shopKits:1,salvageLogs:0}};
    const high=options(d,['terrace','buy_kit','timber']);
    assert.match(row(high,'terrace').reason,/Flooded/);
    assert.match(row(high,'buy_kit').reason,/No kits/);
    assert.match(row(high,'timber').reason,/Find 1 log/);
    const done=options({...d,repaired:true});
    assert.ok(row(done,'collect'));
    assert.match(done.lead,/stay open/);
    assert.ok(!row(done,'timber'));
    assert.ok(!row(options({...d,repaired:true,paid:true}),'collect'));
    const away=options({...d,terrace:true},['salvage']);
    assert.deepEqual(names(away),['landing','salvage']);
    assert.match(row(away,'salvage').reason,/left/);
});

test('a timed reservation exposes cancellation, keeping the authoritative clock and refund terms',()=>{
    const state={clock:25,simulation:{powers:{player:{[ids.power]:{owned:true}}},knowledge:{player:{'tidemark.chart':{}}},
        jobs:[{actorId:'player',commandId:'tidemark.balance',due:27}]},featureDestination:{instance:{clock:{elapsed:9}}}};
    const context={facts:{location:places.dock},gameplay:{player:{inventory:{[keys.log]:2}}}};
    const trip=harborTrip(state,context,{inside:true,stock});
    assert.equal(trip.tide,'High');
    assert.equal(trip.turn,'3 min');
    assert.equal(trip.learned,true);
    const v=options(trip);
    assert.deepEqual(names(v),['cancel']);
    assert.match(v.result,/Calibrate.*2 min/);
    assert.match(row(v,'cancel').terms,/Recover/);
    state.featureDestination.instance.clock.elapsed=12;
    assert.equal(harborTrip(state,context,{inside:true,stock}).tide,'Low');
});

test('the desk preserves author visibility and command eligibility, even with a partial set of actions',()=>{
    const v=harborChoices(learned,[{id:'tidemark.timber',eligible:false,legibility:{blockers:[{text:'Rest first.'}]}}]);
    assert.deepEqual(names(v),['timber']);
    assert.equal(v.rows[0].eligible,false);
    assert.equal(v.rows[0].reason,'Rest first.');
    const scenes=[{inside:false,hand},{inside:false,chart:true,hand},{inside:false,chart:true,opened:true,hand},
        {...landing,met:false},landing,{...landing,terrace:true},{...landing,hand:{...hand,loan:true}},
        {...landing,accepted:true},{...learned,repaired:true},{...landing,work:{id:'tidemark.timber',left:'4 min'}}];
    const idsShown=new Set(scenes.flatMap(d=>names(options(d))));
    assert.deepEqual(idsShown,new Set(tidemarkActions.map(a=>a.id.slice(9))));
});
