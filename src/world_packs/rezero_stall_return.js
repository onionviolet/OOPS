// Arc 1, WCT chapters 13–14. The stall conversation before the alley is
// authored so the player can test the merchant's recognition on arrival.
import {createEngineWorld, restoreEngineWorld, applyEngineOps} from '../engine_world.js';
import {applyPlan, capture, freshStore, planRewind, validateStore} from '../rewind_kit.js';

import {KNOWLEDGE_KINDS, recordsOf} from '../knowledge_record.js';

const config = {packs:['n.knowledge'], shared:{quantities:[{id:'calendar_day',unit:'day'}]}};
const dateId = 'capital.market_date';
const hero = 'subaru', merchant = 'merchant', stall = 'capital.stall', alley = 'capital.alley';
const key = 'capital.visit';
const read = (engine, holder) => engine.world.holders[holder].state[key];
const write = (holder, value) => ({op:'state', holder, pack:key, value});
const spec = {id:'capital.return', label:'The fruit stall', kind:'personal', holder:hero,
    track:['place','merchant'], awareness:{[merchant]:'none'}};
function stage(engine) {
    return {clock:engine.world.clock, slices:{place:engine.world.holders[hero].place, merchant:read(engine,merchant)}};
}
function create() {
    let e = createEngineWorld({...config, holders:[
        {id:stall,kind:'place',quantities:{calendar_day:14}}, {id:alley,kind:'place'},
        {id:hero,kind:'body',place:stall}, {id:merchant,kind:'body',place:stall},
    ]});
    e = applyEngineOps(e,[write(merchant,{met:false})],'capital:market-opens');
    const pin = capture(freshStore(),stage(e),{label:'The fruit stall',patterns:spec.track,id:'fruit_stall'});
    return applyEngineOps(e,[write(hero,{store:pin.store,returned:false,checked:false})],'capital:arrival');
}
function actions(e) {
    const s = read(e,hero);
    if (e.world.holders[hero].place === alley) return [
        {id:'street',label:'Head for the main street',detail:'Leave the alley and look for help.'},
    ];
    if (s.returned) return s.checked ? [] : [
        {id:'verify',label:'Ask whether he remembers you',detail:'Compare what he remembers with your own visit.'},
    ];
    return [
        ...(!recordsOf(e.world,hero)[dateId] ? [{id:'date',label:'Ask the fruit seller the date',detail:'Stop for a word before crossing the market.'}] : []),
        {id:'alley',label:'Take the side street',detail:'Follow the lane out of the market.'},
    ];
}
function act(e,id) {
    if (!actions(e).some(a=>a.id===id)) return e;
    const s = {...read(e,hero)};
    const ops = [];
    if (id === 'date') {
        ops.push(write(merchant,{met:true}));
        ops.push({op:'publish',kind:KNOWLEDGE_KINDS.learn,place:stall,by:merchant,
            detail:{knowledge:{to:hero,record:{id:dateId,subject:{kind:'fact',id:dateId},true:{holder:stall,quantity:'calendar_day'},
                believed:{value:14},source:{kind:'instruction',by:merchant}}}}});
        s.result = 'The seller tells you it is the fourteenth of Tammuz.';
    } else if (id === 'alley') {
        ops.push({op:'move',holder:hero,to:alley});
        s.result = 'The stalls drop out of sight. You hear an argument in the lane.';
    } else if (id === 'street') {
        const live = stage(e);
        const planned = planRewind(live,s.store,spec,{capture:s.store.captures[0],actors:[merchant]});
        const restored = applyPlan(live.slices,planned);
        ops.push({op:'move',holder:hero,to:restored.place},write(merchant,restored.merchant));
        s.returned = true;
        s.result = 'You never reach the main street. Your life ends in the alley. When you open your eyes, the fruit seller is offering you an appa again.';
    } else {
        const recognized = read(e,merchant).met;
        s.result = recognized ? 'He recalls your earlier visit.' : 'The seller says this is the first time he has seen you.';
        if (recordsOf(e.world,hero)[dateId]) s.result += ' You remember asking the date before you went into the alley.';
        s.checked = true;
        ops.push(write(merchant,{met:true}));
    }
    return applyEngineOps(e,[...ops,write(hero,s)],'capital:'+id);
}
function view(e) {
    const s = read(e,hero);
    validateStore(s.store);
    return {facts:[['Where you are',e.world.holders[hero].place===alley?'Side street':'Fruit stall'],
        ['The date',recordsOf(e.world,hero)[dateId]?'Fourteenth of Tammuz':'You have yet to ask.']],
    actions:actions(e), result:s.result ?? 'A fruit seller holds up an appa. The side street is open.'};
}
export const stallReturnRun = {title:'Subaru · Capital market',
    introduction:'A morning at a fruit stall in the royal capital. You know another way through the market.',
    create,act,view,restore:saved=>restoreEngineWorld(saved,config)};
