// Re:Zero English light novel vol. 2, chapters 3 and 5. This seat opens
// during the return to the manor. Its capture belongs to the fixed scene.
import {applyEngineOps,createEngineWorld,restoreEngineWorld} from '../engine_world.js';
import {applyPlan,capture,freshStore,planRewind,validateStore} from '../rewind_kit.js';
import {KNOWLEDGE_KINDS,recordsOf} from '../knowledge_record.js';

const hero='subaru', listener='emilia', bed='manor.guestroom', hall='manor.hall', woods='manor.woods';
const visit='manor.confidence', truth='manor.return', privacy='manor.privacy';
const config={packs:['n.knowledge'],shared:{properties:[{id:'has_returned',type:'flag'},{id:'wishes_privacy',type:'flag'}]}};
const spec={id:'manor.morning',kind:'personal',label:'First morning at the manor',holder:hero,track:['place']};
const state=e=>e.world.holders[hero].state[visit];
const note=(to,record,property,source)=>({op:'publish',kind:KNOWLEDGE_KINDS.learn,by:source.by,place:bed,detail:{knowledge:{to,
    record:{id:record,subject:{kind:'fact',id:record},true:{holder:hero,property},believed:{value:true},source}}}});
const write=value=>({op:'state',holder:hero,pack:visit,value});
function create(){
    let e=createEngineWorld({...config,holders:[
        ...[bed,hall,woods].map(id=>({id,kind:'place'})),
        {id:hero,kind:'body',place:bed,properties:{has_returned:true,wishes_privacy:false}},
        {id:listener,kind:'body',place:bed},
    ]});
    const {store}=capture(freshStore(),{clock:0,slices:{place:bed}},{id:'manor_arrival',label:spec.label,patterns:spec.track});
    return applyEngineOps(e,[{op:'move',holder:hero,to:woods},write({store,attempted:false})],'manor:outgoing-life');
}
function actions(e){
    if(e.world.holders[hero].place===woods)return [{id:'wake',label:'Open your eyes',detail:'Listen for the first voice after the forest goes quiet.'}];
    if(e.world.holders[listener].place!==bed)return [];
    return [...(!state(e).attempted?[{id:'disclose',label:'Tell Emilia about the return',detail:'Try to explain why you remember the days ahead.'}]:[]),
        {id:'privacy',label:'Ask for time alone',detail:'Tell Emilia what you need from her right now.'}];
}
function act(e,id){
    if(!actions(e).some(row=>row.id===id))return e;
    const s={...state(e)};
    const ops=[];
    if(id==='wake'){
        const slices={place:e.world.holders[hero].place};
        const plan=planRewind({clock:1,slices},s.store,spec,{capture:s.store.captures[0]});
        ops.push({op:'move',holder:hero,to:applyPlan(slices,plan).place},note(hero,truth,'has_returned',{kind:'recollection',by:hero}));
        s.result='The forest is gone. You wake in the guest room on your first morning here. The days that followed it are still clear to you.';
    }else if(id==='disclose'){
        s.attempted=true;
        s.result='You start to tell Emilia how the days repeat. Pain cuts your words short. She can see you are distressed, but she has heard no explanation.';
    }else{
        ops.push({op:'property',holder:hero,property:'wishes_privacy',value:true},
            note(listener,privacy,'wishes_privacy',{kind:'instruction',by:hero}),{op:'move',holder:listener,to:hall});
        s.result='Emilia hears your request and gives you the room. You have told her what you need.';
    }
    return applyEngineOps(e,[...ops,write(s)],'manor:'+id);
}
function view(e){
    const s=state(e);
    validateStore(s.store);
    const awake=e.world.holders[hero].place===bed;
    return {facts:[['Where you are',awake?'Manor guest room':'Forest'],
        ...(awake?[['What you remember',recordsOf(e.world,hero)[truth]?'Your previous days at the manor':'This morning'],
        ['Emilia',e.world.holders[listener].place===bed?'Beside you':'Outside the room']]:[])],
    result:s.result??'The forest is the last place you remember. You can hear someone calling.',
    actions:actions(e)};
}
export const manorConfidenceRun={title:'Subaru · First morning',introduction:'A later return, during Subaru’s stay at the manor. Wake and decide what to say.',
    create,act,view,restore:saved=>restoreEngineWorld(saved,config)};
