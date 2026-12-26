import {registerDomain, domainRegistry} from './domain_registry.js';
import {computeAway} from './away_ledger.js';
import {formatDuration} from './number_format.js';
import {describeSpend, spendSnapshot} from './away_tally.js';
import {recordMark, recordsSince} from './job_records.js';
// OD4/TBANK/AD18 time bank. Real time between the last save and this load is banked as game
// minutes at the native awake cadence (one per tick, like the Patient Furnace). Nothing is applied
// on return: the player spends the bank through the native clock, so every cost, body need and
// choice stop applies and no time-free reward is granted (AD16, AD38).
// Spending counts minutes on the root clock (a sleeping tick covers several), so a spend of n moves the clock n minutes,
// plus at most one tick's span when a tick straddles the end; the debit is what the clock consumed (TMR5, TMR11).
// Dials (proposals, not accepted numbers): capacity 7 days, drop beyond it, 60 minutes per spend.
// Capacity is the AD18 improvement hook: ports.capacity() may return a larger value.
// Compatibility: a save without the slice starts at an empty bank with lastSeen = now, so old
// saves never receive a retroactive bank. The last-seen time is the save's own `saved_at` stamp (local
// time, second precision, with its UTC offset since S5), so the slice holds no wall time and the durable writer's unchanged-bytes
// dedupe (D3) and byte-equal save tests keep working. Every save restamps it, so played time never banks.
// Patient Furnace rule: while its routine is assigned it accrues the same wall time itself, so
// this ledger only rebases and does not also credit it.
export const AWAY_BANK_DEFAULTS=Object.freeze({capacity:7*24*60,spendMinutes:60,minReport:1});
// TMR6 (RCL6): the one bank's cap starts at 7 days and grows through registered sources (play, cheats, research,
// items: BT6). Each source returns extra minutes and states its reason; the projection lists them. The first source is
// play itself. Proposal dial: one more day of capacity per 30 played days. Uncapped stays a dial (a source may return
// Infinity). Other banks draw from this one at their own efficiency (the Mistglass practice) or rebase on it (the Furnace).
const capacitySources=new Map();
export function registerAwayCapacity(id,source){
    if(typeof id!=='string'||!id||typeof source?.minutes!=='function'||typeof source.reason!=='string')throw new Error('Invalid away capacity source.');
    if(capacitySources.has(id))throw new Error(`Away capacity source ${id} is already registered.`);
    capacitySources.set(id,source);
}
export const AWAY_GROWTH_PLAY=Object.freeze({playedMinutesPerDay:30*24*60,
    reason:'Every 30 days you have played, the bank keeps one more day of unused time.'}); // proposal dial (TMR6)
registerAwayCapacity('play',{minutes:root=>Math.floor((root?.clock??0)/AWAY_GROWTH_PLAY.playedMinutesPerDay)*24*60,reason:AWAY_GROWTH_PLAY.reason});
function capacityParts(){
    const root=ports?.root?.();
    return [...capacitySources].map(([id,s])=>{const n=s.minutes(root);return {id,minutes:Number.isFinite(n)||n===Infinity?Math.max(0,n):0,reason:s.reason};}).filter(p=>p.minutes>0);
}
const natural=n=>Number.isSafeInteger(n)&&n>=0;
let ports=null,state=null,pending=null,spendStart=null,busy=false,stopAsked=false,lastSpend='',lastSpendLines=[];
export function configureAwayBank(operations){ports=operations;}
const now=()=>ports?.now?.()??Date.now();
const capacity=()=>Math.max(AWAY_BANK_DEFAULTS.capacity+capacityParts().reduce((n,p)=>n+p.minutes,0),ports?.capacity?.()??0);
// S5: a stamp with its UTC offset (+HHMM) reads as the true instant. A stamp without one (saves before S5,
// test fixtures) keeps the old local-time reading, so it is its own fallback and needs no migration.
export function savedAtMs(stamp){
    const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2})_(\d{2})_(\d{2})(?:([+-])(\d{2})(\d{2}))?$/.exec(stamp??'');
    if(!m)return NaN;
    if(!m[7])return new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime();
    return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])-(m[7]==='-'?-1:1)*(+m[8]*60+ +m[9])*60000;
}
export function validateAwayBank(slice){
    if(slice==null)return slice;
    if(typeof slice!=='object'||Array.isArray(slice)||Object.keys(slice).sort().join(',')!=='bankedMinutes,remainderMs,schema'||slice.schema!==1||
        !natural(slice.bankedMinutes)||!natural(slice.remainderMs)||slice.remainderMs>=60000)throw new Error('Invalid away bank.');
    return slice;
}
// Credits the wall time since the load once the other domains (cheats) exist. Idempotent.
function settle(){
    if(!pending||!state)return;
    const {lastSeen,at}=pending;pending=null;
    if(ports?.furnaceAssigned?.()){state.lastSeen=at;state.remainderMs=0;return;}
    const r=computeAway({lastSeen,now:at,capMinutes:0,overflow:'bank',bankedMinutes:state.bankedMinutes,remainderMs:state.remainderMs});
    const banked=Math.min(capacity(),r.bankedMinutes),gained=Math.max(0,banked-state.bankedMinutes);
    state.bankedMinutes=banked;state.remainderMs=r.stoppedBy==='clock-back'?0:r.remainderMs;state.lastSeen=at;state.gained=gained;
    if(r.overflowMinutes>=AWAY_BANK_DEFAULTS.minReport)state.lastReturn={minutes:r.overflowMinutes,banked:gained,dropped:r.overflowMinutes-gained};
}
// For an owner that already worked some of this time itself (the hired hand): what this load added to the bank, and whether a spend is running.
export function awayBankGain(){settle();return state?.gained??0;}
export const awayBankSpending=()=>spendStart!==null;
// The balance another bank may draw from (TMR6), and the debit after its own plan saved.
export function awayBankBalance(){settle();return state?state.bankedMinutes:0;}
export function takeAwayBank(minutes){
    settle();
    if(!state)throw new Error('The game is still loading.');
    const n=Math.min(Math.max(0,Math.floor(minutes)),state.bankedMinutes);
    if(n>0){state.bankedMinutes-=n;ports?.persist?.(()=>{});}
    return n;
}
// The summary of a spend is extra: a snapshot that fails leaves no lines and the time is still played.
function snapshot(){
    try{return spendSnapshot(ports.tally?.(),ports.root());}
    catch(error){console.warn('Banked time summary unavailable:',error);return undefined;}
}
// Banked time is not applied in one jump: this replays it as ordinary ticks through fastForward in main.js, so costs and stops still apply.
// 'all' plays the whole bank in one press; it stops at the same choices a single hour would.
// A long spend reports how far it has got and can be stopped; whatever was not played stays banked.
export function stopAwayBankSpend(){if(busy)stopAsked=true;}
export async function spendAwayBank(minutes=AWAY_BANK_DEFAULTS.spendMinutes,{onProgress}={}){
    settle();
    if(!ports||!state)throw new Error('The game is still loading.');
    if(busy)throw new Error('Banked time is already being spent.');
    if(ports.writable?.()===false)throw new Error('Saving is unavailable, so banked time cannot be spent.');
    const n=minutes==='all'?state.bankedMinutes:Math.min(Math.floor(minutes),state.bankedMinutes);
    if(!(n>=1))throw new Error('No time is banked.');
    const root=ports.root(),before=root.clock,tally=snapshot(),mark=recordMark();
    spendStart=before;busy=true;stopAsked=false;
    // Debit as the minutes are played: a reload or closed window mid-spend saves the world as far as it got,
    // so the bank in that save has to be that much smaller.
    let paid=0;
    const debit=()=>{const played=Math.max(0,ports.root().clock-before);state.bankedMinutes=Math.max(0,state.bankedMinutes-(played-paid));paid=played;return played;};
    // Whatever already waited when you pressed Play was yours to leave. Only something new stops the clock.
    const known=new Set((ports.waiting?.()??[]).map(n=>n.key));let why='';
    const called=()=>{why=(ports.waiting?.()??[]).find(n=>!known.has(n.key)&&!n.asleep)?.why??'';return !!why;};
    const offered=()=>{const title=domainRegistry.project('awayOffers','stop',ports.root().clock-before);if(title&&title!==true)why=`Waiting for your answer: ${title}.`;return !!title;};
    // Spending a bank on a running list ends with the list, even on a quiet stop.
    const routine=root.simulation?.usualDay;
    const following=routine?.route && routine.status==='running';
    const continueWhile=()=>{
        const p=ports.root().simulation?.usualDay;
        if(following && (!p?.route || p.status!=='running')){why=p?.reason||'Your usual day ended.';return false;}
        return !stopAsked&&!called()&&!offered();
    };
    try{await ports.fastForward(n,{untilClock:before+n,continueWhile,onProgress:()=>onProgress?.(Math.min(n,debit()),n)});}finally{busy=false;spendStart=null;debit();}
    const consumed=paid;
    lastSpend=consumed<n&&stopAsked?`You stopped after ${formatDuration(consumed)} of ${formatDuration(n)}; the rest stays banked.`
        :consumed<n&&why?`Stopped after ${formatDuration(consumed)} of ${formatDuration(n)}. ${why} The rest stays banked.`
        :consumed<n?`Stopped after ${formatDuration(consumed)} of ${formatDuration(n)}, at a choice that waits for you; the rest stays banked.`
        :`Spent ${formatDuration(consumed)} of banked time. ${state.bankedMinutes?`${formatDuration(state.bankedMinutes)} is still banked.`:'The bank is now empty.'}`;
    lastSpendLines=describeSpend(tally,snapshot(),recordsSince(mark));
    ports.persist(()=>{});
    return {requested:n,consumed};
}
export const awayBankDomain=registerDomain({id:'awayBank',initialState:()=>null,
    save:()=>{if(!state)return undefined;settle();return {schema:1,bankedMinutes:state.bankedMinutes,remainderMs:state.remainderMs};},
    validate:slice=>{validateAwayBank(slice);},
    load:(slice,envelope)=>{
        validateAwayBank(slice);const at=now(),seen=savedAtMs(envelope?.saved_at);
        state={lastSeen:at,bankedMinutes:slice?.bankedMinutes??0,remainderMs:slice?.remainderMs??0,lastReturn:null};
        pending=slice&&Number.isFinite(seen)?{lastSeen:seen,at}:null;lastSpend='';lastSpendLines=[];
    },
    projection:mode=>{
        if(mode==='spendStart')return spendStart;
        if(!state)return null;settle();
        return {bankedMinutes:state.bankedMinutes,capacity:capacity(),capacitySources:capacityParts(),capacityGrowth:AWAY_GROWTH_PLAY.reason,lastReturn:state.lastReturn,lastSpend,lastSpendLines,spendMinutes:Math.min(AWAY_BANK_DEFAULTS.spendMinutes,state.bankedMinutes),
            nothingRunning:!!ports?.waiting?.()?.some(n=>n.key==='free'),
            busy,writable:ports?.writable?.()!==false};
    },
    commands:{spend:spendAwayBank,stop:stopAwayBankSpend}});
