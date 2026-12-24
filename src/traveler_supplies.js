// The traveling mender's existing one-pelt request has no quality minimum.
// Keep the exact harvest with its recipient, including after it becomes a
// patch. Earlier fulfilled requests have no lot evidence and stay untouched.
import {readItemKey} from './inventory_key.js';
import {readMaterialLineage} from './material_lineage.js';
import {MINUTES_PER_DAY} from './npc_schedule.js';
import {partHash} from './save_parts.js';

const visitDays=3,cycleDays=5;
export const patchRequest=goal=>goal?.askId==='mender.patch'&&goal.item==='Rat pelt'&&goal.quantity===1&&goal.grade===null;
export const onRoad=(p,at)=>!p.resident&&Math.floor((at-p.arrivedAt)/MINUTES_PER_DAY)%cycleDays>=visitDays;
export function nextDeparture(p,at){
    const cycle=Math.floor((at-p.arrivedAt)/(cycleDays*MINUTES_PER_DAY));
    return p.arrivedAt+(cycle*cycleDays+visitDays)*MINUTES_PER_DAY;
}
export function nextVisit(p,at){
    return nextDeparture(p,at)+(cycleDays-visitDays)*MINUTES_PER_DAY;
}

export function supplyMatches(goal,key,at=Number.MAX_SAFE_INTEGER){
    if(key===JSON.stringify({id:goal.item}))return true;
    if(!patchRequest(goal))return false;
    const item=readItemKey(key);
    if(item?.id!==goal.item||Object.keys(item).some(k=>!['id','quality','completeness','lineage'].includes(k)))return false;
    if(!('lineage' in item))return true; // a raw pelt from before harvests were recorded
    try{
        const line=readMaterialLineage(key),last=line?.history.at(-1);
        return line?.family==='animal-hide'&&!line.deeds?.length&&!line.facts.treatment&&
            last?.process_id==='harvest.pelt'&&last.world_id==='base.frontier'&&last.at<=at;
    }catch{return false;}
}

// The history ledger limits the length of references. Its short reference
// points to this request's one immutable lot on the person. It never chooses
// a stack, which requires exact inventory-key equality.
export const patchRef=(id,key)=>'patch:'+id+':'+partHash(key);
export function receiveSupply(p,at,key,requestId=null){
    const g=p.goal,quantity=g.quantity??1;
    if(patchRequest(g)){
        if(!supplyMatches(g,key,at))throw Error('Choose one available rat pelt for the tool roll.');
        p.possessions.toolRoll={key,receivedAt:at,patchedAt:null,requestId};
    }
    p.possessions.supplies[g.item]=quantity;
    g.fulfilled=true;
    p.relationship='helped with supplies';
}
export function packToolRoll(p,at){
    const roll=p.possessions.toolRoll;
    if(!roll||roll.patchedAt!==null)return;
    const departure=nextDeparture(p,roll.receivedAt);
    if(!p.resident&&at<departure)return;
    // A new resident unpacks here instead of leaving. A jump over one or
    // several journeys still uses the one hide on the first departure.
    roll.patchedAt=Math.min(at,departure);
    delete p.possessions.supplies[p.goal.item];
}
export function supplied(p){
    return p.possessions.supplies[p.goal.item]===(p.goal.quantity??1)||
        (patchRequest(p.goal)&&Number.isSafeInteger(p.possessions.toolRoll?.patchedAt));
}
export function validToolRoll(p,at){
    const roll=p.possessions.toolRoll;
    if(roll===undefined)return true;
    if(!roll||!patchRequest(p.goal)||!p.goal.fulfilled)return false;
    const {receivedAt,patchedAt,requestId}=roll;
    if(!Number.isSafeInteger(receivedAt)||receivedAt<p.arrivedAt||receivedAt>at||onRoad({...p,resident:false},receivedAt))return false;
    if(!supplyMatches(p.goal,roll.key,receivedAt))return false;
    const departure=nextDeparture(p,receivedAt);
    if(requestId!==null&&!(typeof requestId==='string'&&/^request:[1-9]\d*$/.test(requestId)))return false;
    if(patchedAt===null)return !p.resident&&at<departure&&p.possessions.supplies[p.goal.item]===1;
    return Number.isSafeInteger(patchedAt)&&patchedAt>=receivedAt&&patchedAt<=at&&
        (p.resident?patchedAt<=departure:patchedAt===departure)&&!(p.goal.item in p.possessions.supplies);
}
