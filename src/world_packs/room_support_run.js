// Original workshop visit. The threshold separates the room mark from the
// watcher who saw the failed test and funded the return.
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';
import {applyPlan, capture, freshStore, pathOf, planRewind, validateStore} from '../rewind_kit.js';
import {WORLD_QUANTITIES} from '../world_quantities.js';

const ROOM = 'gauge_room', LANDING = 'gauge_landing';
const PLAYER = 'gauge_worker', PAYER = 'tess', BOX = 'gauge_box', WINDOW = 'gauge_window';
const GAUGE = 'gauge', LATCH = 'service_latch', STOP = 'brass_stop';
const RUN = 'gaugerun.progress', FAILURE = 'gaugerun.overrun';
const POSITION = 'gauge_setting', LATCH_STATE = 'service_latch_position', CLAMPED = 'brass_stop_fixed', LIMIT = 'safe_travel_mark';
const COIN = 'stock:bench_coin', FEE = 1;
const config = {packs:[KNOWLEDGE_PACK], shared:{
    quantities:[WORLD_QUANTITIES.stock],
    properties:[{id:POSITION,type:'label'}, {id:LATCH_STATE,type:'label'}, {id:CLAMPED,type:'flag'}, {id:LIMIT,type:'label'}],
}};
const cells = [[GAUGE, POSITION], [LATCH, LATCH_STATE], [STOP, CLAMPED]];
const roomPaths = cells.map(([holder, property]) => pathOf('holders', holder, 'properties', property));
const rewindSpec = {
    id:'gaugerun.room', kind:'area', label:'Return the gauge room to the mark',
    select:{area:ROOM}, track:roomPaths, horizons:{[PAYER]:'outside'},
    cost:{bench_coin:FEE}, terms:{limit:'One coin lodged for the room’s single marked return.'},
};
const held = (e,id) => e.world.holders[id];
const progress = e => held(e,BOX).state[RUN] ?? {};
const setting = e => held(e,GAUGE).properties[POSITION];
const clamped = e => held(e,STOP).properties[CLAMPED];
const coins = (e,id) => held(e,id).quantities[COIN];
const witnessed = e => recordsOf(e.world,PAYER)[FAILURE];
const heard = e => recordsOf(e.world,PLAYER)[FAILURE];
const stage = e => ({clock:e.world.clock, slices:{holders:e.world.holders}});
const set = (holder,property,value) => ({op:'property',holder,property,value});
const coinDelta = (holder, amount) => ({op:'add', holder, quantity:COIN, amount});

function record(e, id, minutes, result, patch = {}, ops = []) {
    const advanced = advanceEngineWorld(e, e.world.clock + minutes).engine;
    return applyEngineOps(advanced, [...ops, {op:'state', holder:BOX, pack:RUN,
        value:{...progress(e), ...patch, result}}], 'gaugerun.' + id);
}
function create() {
    return createEngineWorld({...config, holders:[
        {id:ROOM,kind:'place'}, {id:LANDING,kind:'place'},
        {id:PLAYER,kind:'body',place:ROOM},
        {id:PAYER,kind:'body',place:LANDING,quantities:{[COIN]:4}},
        {id:BOX,kind:'thing',place:LANDING,quantities:{[COIN]:0}},
        {id:WINDOW,kind:'thing',place:LANDING,properties:{[LIMIT]:'chalk line'}},
        {id:GAUGE,kind:'thing',place:ROOM,properties:{[POSITION]:'Ready'}},
        {id:LATCH,kind:'thing',place:ROOM,properties:{[LATCH_STATE]:'Closed'}},
        {id:STOP,kind:'thing',place:ROOM,properties:{[CLAMPED]:false}},
    ]});
}
function actions(e) {
    const {mark, report} = progress(e);
    if (!mark) return [{id:'mark', label:'Mark the gauge room', detail:'Save the room at the zero mark. Tess watches through the window on the landing.'}];
    if (!witnessed(e)) return [{id:'turn', label:'Turn the bare handwheel', detail:'Make an initial test with the wheel as you found it · 2 min.'}];
    if (!report) return [
        ...(!coins(e,BOX) ? [{id:'pay', label:'Ask Tess to fund the return', detail:'Tess can put one of her bench coins in the landing box.'}] : []),
        {id:'reset', label:'Return the room to the mark', detail:'The room and its fittings return. Tess and the box are on the other side of the window.',
            ...(coins(e,BOX) < FEE ? {reason:'The landing box needs one bench coin.'} : {})},
    ];
    if (heard(e)?.believed.value !== held(e,WINDOW).properties[LIMIT]) return [{id:'ask', label:'Ask Tess what she saw', detail:'The witness is still on the landing.'}];
    if (!clamped(e)) return [{id:'fit', label:'Clamp the brass stop at the chalk line', detail:'Follow Tess’s account of where the wheel overran.'}];
    if (setting(e) === 'Ready') return [{id:'turn', label:'Turn the stopped handwheel', detail:'The stop should limit travel and let the service latch lift.'}];
    return [];
}
function reset(e) {
    const current = stage(e), store = progress(e).mark;
    const area = roomPaths.filter((_,index) => held(e,cells[index][0]).place === ROOM);
    const plan = planRewind(current, store, rewindSpec, {
        capture:store.captures[0], areas:{[ROOM]:area}, actors:[PAYER],
    });
    const restored = applyPlan(current.slices, plan);
    const writes = new Set(plan.writes.map(write => write.path));
    const ops = cells.flatMap(([holder,property],index) =>
        writes.has(roomPaths[index]) ? [set(holder,property,restored.holders[holder].properties[property])] : []);
    return record(e,'reset',1,'The needle drops to zero and the latch settles closed. Tess is still at the window. Her coin is still in the box.',{
        report:{at:plan.clock, from:plan.pin.at, paths:[...writes], outside:plan.actors[0].outcome},
    }, ops);
}
function act(e, id) {
    const choice = actions(e).find(option => option.id === id);
    if (!choice || choice.reason) return e;
    switch (id) {
        case 'mark':
            return record(e,id,1,'The gauge room is marked at zero.',{
                mark:capture(freshStore(),stage(e),{label:'Gauge at zero',patterns:roomPaths}).store,
            });
        case 'pay':
            return record(e,id,1,'Tess drops one bench coin into the landing box.',
                {}, [coinDelta(PAYER,-FEE),coinDelta(BOX,FEE)]);
        case 'reset':
            return reset(e);
        case 'ask':
            return record(e,id,1,'Tess taps the chalk line on the glass. “The wheel ran past that mark. Clamp the brass stop there before you try again.”',{}, [{
                op:'publish', kind:KNOWLEDGE_KINDS.teach, place:ROOM, by:PAYER,
                detail:{knowledge:{from:PAYER,to:PLAYER,record:FAILURE,side:'believed',at:e.world.clock+1}},
            }]);
        case 'fit':
            return record(e,id,1,'The brass stop holds at the chalk line.',{}, [set(STOP,CLAMPED,true)]);
        case 'turn':
            if (clamped(e)) return record(e,id,2,'The wheel meets the stop at the chalk line. The needle settles on its first reading and the service latch lifts.',
                {}, [set(GAUGE,POSITION,'Reading taken'),set(LATCH,LATCH_STATE,'Open')]);
            return record(e,id,2,'The handwheel overruns, the needle jams, and the service latch sticks partway.',{}, [
                set(GAUGE,POSITION,'Jammed'), set(LATCH,LATCH_STATE,'Caught partway'),
                {op:'publish', kind:KNOWLEDGE_KINDS.learn, place:LANDING, by:PAYER, detail:{knowledge:{to:PAYER,record:{
                    id:FAILURE, subject:{kind:'fact',id:FAILURE}, true:{holder:WINDOW,property:LIMIT},
                    believed:{value:held(e,WINDOW).properties[LIMIT]}, source:{kind:'observation',by:PAYER,at:e.world.clock+2},
                }}}},
            ]);
        default:
            return e;
    }
}
function view(e) {
    const {result, report} = progress(e);
    return {facts:[
        ['Gauge', setting(e)], ['Service latch', held(e,LATCH).properties[LATCH_STATE]], ['Brass stop', clamped(e) ? 'Clamped at the chalk line' : 'Loose'],
        ['Landing', 'Tess is outside the marked room.'],
        ['Tess’s purse', coins(e,PAYER) + ' bench coins'], ['Landing box', coins(e,BOX) + (coins(e,BOX) === 1 ? ' bench coin' : ' bench coins')],
        ...(witnessed(e) ? [['Tess’s recollection', heard(e) ? 'The wheel overran the chalk line.' : 'She saw the handwheel overrun.']] : []),
        ...(report ? [['Room return', 'The room has returned to the mark.']] : []),
    ], actions:actions(e), result:result ?? 'Tess waits by the landing window while you look over the gauge room.'};
}
function restore(saved) {
    const e = restoreEngineWorld(saved, config);
    const {mark} = progress(e);
    if (mark) validateStore(mark);
    return e;
}
export const roomSupportRun = {
    title:'Gauge room · Tess on the landing',
    introduction:'Commission an old gauge. Its room can return to a mark for one bench coin. Tess keeps watch from the landing window.',
    create, act, view, restore,
};
