import {formatDuration} from '../number_format.js';
import {moneyText} from '../reveal_chain.js';
import {natural} from '../basics.js';
import {recurringWindow} from '../world_rhythm.js';
import {rankOf,rankAllows} from '../faction_rank.js';
import {PATROL_BASE_PAY,PATROL_MINUTES} from '../village_career.js';
import {NEIGHBORS,CHAPTERS} from '../neighbors_content.js';
import {RUNNER,normalizeRunner,rememberRunner,roadNews,runnerMemory,runnerOpening} from './road_runner.js';
import {startNeighbors,normalizeNeighbors,neighborAdvance,neighborAction,neighborFlags,neighborWorld,recordRunner,villageStep,villageWords} from '../neighbors.js';

// Original, bounded Village/household texture. All rewards are plans; the host
// persists native diffs and this state together before publishing either.
export const LOCAL_LIFE_BALANCE = Object.freeze({searchMinutes:5,baseChance:.1,missStep:.05,chanceCap:.4,
    perceptionStep:.002,perceptionCap:.1,poisonXpPerMinute:.25,hubMinutes:15,hubBase:.2,hubStep:.1,hubCap:.5,
    helpCost:5,helpXp:2});
export const RUNNER_MEAL_COST = 1;
export const LAID_UP_BONUS = 6;
// Neighbours notice steady service: native Village reputation per completed
// watch shift or relay receipt. A local default; another village sets its own.
export const VILLAGE_STANDING = Object.freeze({watch:2,relay:3});
// Village prices read the way the purse does.
const coin=amount=>moneyText(amount,'base.frontier');
const watchForfeit=()=>`${coin(12)}, 3 Perception XP and +${VILLAGE_STANDING.watch} Village reputation`;
export const WATCH_SCHEDULE = Object.freeze({period:1440,opens:420,closes:600});
export const MARKET_SCHEDULE = Object.freeze({period:10080,opens:540,closes:1020});
export const PARCEL_STOPS = Object.freeze([
    {location:'Village',npc:'village elder',text:'Collect the elder’s parcel in Village.'},
    {location:'Eastern mill',npc:'millers',text:'Take the parcel to the millers at Eastern mill.'},
    {location:'Village',npc:'old craftsman',text:'Return the millers’ receipt to the old craftsman in Village.'},
]);
// The mill bakes with well water, so no bread while the lane leaves the well alone (neighbors_content.js, hesk.well).
const WELL_SHUT = 'No midday bread. The Pennicks are waiting for the well to run clean.';
// The table's loaves come off the Pennicks' own shelf and a meal ticket's off Dunstan's (living_village/host.js counts them).
const TABLE_BARE = 'No midday bread. The Pennicks have none to spare.', SHELF_BARE = 'Dunstan has no bread left today. The ticket keeps.';
const spare = (c,who) => c.larders?.[who] ?? Infinity;
// A supper's leavings are already on the table; any other day it takes a loaf from the mill.
const tableBare = (s,c) => !neighborFlags(s.neighbors,c.day).feast && spare(c,'pennicks')<1;
export const MEAL_SCHEDULE = Object.freeze({period:1440,opens:720,closes:840});
const places = Object.freeze({Village:{item:'Linen cloth',label:'a dropped scrap of linen'},Shack:{item:'Stale bread',label:'a forgotten heel of bread'}});
const finite = n => Number.isFinite(n) && n>=0;
const count = n => natural(n)?n:0;
const stamp = n => natural(n)?n:null;
export function normalizeLocalLife(raw={}) {
    if(!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('Invalid saved local life container.');
    if(raw.schema!=null && raw.schema!==1 && raw.schema!==2 && raw.schema!==3) throw new Error('Unsupported saved local life schema.');
    const searches={};
    for(const id of Object.keys(places)) {
        const old=raw.searches?.[id];
        searches[id]={misses:Math.min(count(old?.misses),100),found:old?.found===true};
    }
    if(raw.schema>=2 && (!natural(raw.runnerMealsIssued)||!natural(raw.runnerMealsUsed)))throw new Error('Invalid saved runner meal accounts.');
    const issued=raw.schema>=2?count(raw.runnerMealsIssued):0;
    const used=raw.schema>=2?count(raw.runnerMealsUsed):0;
    if(used>issued || issued>count(raw.helped))throw new Error('Invalid saved runner meal accounts.');
    if(raw.schema===3) {
        for(const key of ['homeMinutes','itemsBought','watchMinutes','watchShifts','parcelStep'])
            if(!natural(raw[key]))throw new Error('Invalid saved village life account.');
        if(raw.parcelStep>3)throw new Error('Invalid saved parcel step.');
        if(raw.watchDay!=null && !natural(raw.watchDay))throw new Error('Invalid saved watch day.');
    }
    const commitment=raw.parcelCommitment;
    if(commitment!=null && (typeof commitment!=='object' || ![2,3].includes(raw.parcelStep) ||
        !natural(commitment.day) || commitment.day>Math.floor(Number.MAX_SAFE_INTEGER/1440)-1 ||
        ![null,'early','later'].includes(commitment.patrol) || typeof commitment.moved!=='boolean' ||
        typeof commitment.started!=='boolean' || commitment.started && !commitment.patrol ||
        commitment.patrol==='early' && !commitment.moved || commitment.patrol==='later' && commitment.moved))
        throw new Error('Invalid saved Village commitment.');
    const runner=normalizeRunner(raw.runner);
    return {schema:3,...(runner?{runner}:{}),...(raw.neighbors?{neighbors:normalizeNeighbors(raw.neighbors)}:{}),...(commitment?{parcelCommitment:{day:commitment.day,patrol:commitment.patrol,moved:commitment.moved,started:commitment.started}}:{}),homeMinutes:count(raw.homeMinutes),itemsBought:count(raw.itemsBought),
        watchDay:stamp(raw.watchDay),watchMinutes:count(raw.watchMinutes),watchShifts:count(raw.watchShifts),
        watching:raw.watching===true,marketClaim:stamp(raw.marketClaim),
        visitorPending:raw.visitorPending===true,visitorMet:raw.visitorMet===true,pamphletRead:raw.pamphletRead===true,parcelStep:Math.min(3,count(raw.parcelStep)),parcelStarted:raw.parcelStarted===true,parcelRuns:count(raw.parcelRuns),
        runnerMealsIssued:issued,runnerMealsUsed:used,searches,looking:raw.looking===true,lookPlace:places[raw.lookPlace]?raw.lookPlace:null,
        searchProgress:Math.min(finite(raw.searchProgress)?raw.searchProgress:0,4.999),lastClock:stamp(raw.lastClock),
        lastLocation:typeof raw.lastLocation==='string'?raw.lastLocation:null,poisonMinutes:finite(raw.poisonMinutes)?raw.poisonMinutes:0,
        lastHubAttempt:stamp(raw.lastHubAttempt),hubMisses:Math.min(count(raw.hubMisses),100),
        hubDay:stamp(raw.hubDay),encounter:raw.encounter==='runner'?'runner':null,
        helped:count(raw.helped),declined:count(raw.declined),mealClaim:stamp(raw.mealClaim),meals:count(raw.meals)};
}
const ready = c => c.worldId==='base.frontier' && c.alive===true && c.idle===true && natural(c.clock) && natural(c.calendarMinute);
// Native loose-find search: a reversible local default, not a universal sensing law.
// Existing saved searchProgress is retained work; current means decide its rate.
export function localSearchMethod(c) {
    const visual=!finite(c.illumination) || c.illumination>=60 || c.nightVisionRatio>=.5;
    return visual ? {id:'visual',rate:1,text:'Each look takes five minutes.'} :
        {id:'touch',rate:.5,text:'Too dark to see: each try means feeling about for ten minutes. A light or night vision helps.'};
}
const knowsWellLinen = c => c.worldId === 'base.frontier' && c.location === 'Village' && c.knowsWellLinen === true;
const chance = (s,c) => Math.min(LOCAL_LIFE_BALANCE.chanceCap,LOCAL_LIFE_BALANCE.baseChance+
    LOCAL_LIFE_BALANCE.missStep*(s.searches[c.location]?.misses||0)+Math.min(LOCAL_LIFE_BALANCE.perceptionCap,
        LOCAL_LIFE_BALANCE.perceptionStep*(finite(c.perception)?c.perception:0)));
// The herb bed is searched elsewhere, so a player who went out for it hears when it opens (`c.herbBed`, once Hesk has told them).
const herbBedLine = c => c.location === 'Village' && c.herbBed ? ` ${c.herbBed.words} It’s under Herb bed and pastimes, here in the Village.` : '';
const result = s => ({state:s,native:{money:0,items:[],skillXp:{},reputation:{}},messages:[]});
const addXp = (p,id,n) => {p.native.skillXp[id]=(p.native.skillXp[id]||0)+n;};
// The neighbors module plans its own native changes; fold them into this one transaction.
function mergeNeighbors(p,plan) {
    p.state.neighbors=plan.state;p.native.money+=plan.native.money;p.native.items.push(...plan.native.items);p.messages.push(...plan.messages);
    for(const [skill,n] of Object.entries(plan.native.skillXp))addXp(p,skill,n);
    for(const [region,n] of Object.entries(plan.native.reputation))p.native.reputation[region]=(p.native.reputation[region]||0)+n;
}
const roll = rng => {const n=rng();if(!Number.isFinite(n)||n<0||n>=1)throw new Error('Chance input must be in [0, 1).');return n;};

export function advanceLocalLife(raw,c,rng=()=>{throw new Error("Local life needs a saved random stream.");}) {
    const s=normalizeLocalLife(raw),p=result(s);
    if(!natural(c.clock)) return p;
    const delta=s.lastClock==null?0:Math.max(0,c.clock-s.lastClock);
    s.lastClock=c.clock;
    // Bind the duration at the START of this common-clock step. Loading and
    // rendering never supply exposure, nor does a repeated clock value.
    if(c.worldId==='base.frontier' && c.alive===true && delta>0 && finite(c.foodPoisonRemaining)) {
        const exposed=Math.min(delta,c.foodPoisonRemaining);
        s.poisonMinutes+=exposed;
        if(exposed) addXp(p,'Poison resistance',exposed*LOCAL_LIFE_BALANCE.poisonXpPerMinute);
    }
    if(delta>0 && c.worldId==='base.frontier' && c.alive===true && c.location==='Shack' && s.lastLocation==='Shack')
        s.homeMinutes=Math.min(Number.MAX_SAFE_INTEGER,s.homeMinutes+delta);
    if(c.worldId==='base.frontier' && c.alive===true && delta>0 && finite(c.bleedingRemaining))
        addXp(p,'Iron skin',Math.min(delta,c.bleedingRemaining)*.25);
    const moved=s.lastLocation!==null && s.lastLocation!==c.location;
    const firstVisit=s.lastLocation===null;
    if(moved && delta>0 && c.location==='Village' && c.worldId==='base.frontier' && c.alive===true) {
        const note=villageWaiting(s,c);if(note)p.messages.push(`Back in Village: ${note}`);
    }
    s.lastLocation=c.location;
    // One roll on an observed arrival, never on a view or restore. Once met,
    // the visitor remains reachable rather than making the player reroll.
    if((moved||firstVisit)&&c.location==='Village')s.visitorPending=true;
    if(delta>0 && s.visitorPending && ready(c) && c.location==='Village' && !s.visitorMet) {
        s.visitorPending=false;
        if(roll(rng)<.4) {
        s.visitorMet=true;p.messages.push('Pask, a courier passing through, has a route pamphlet for you. Read it under Local life in the Village.');
        }
    }
    if(s.watching) {
        const day=Math.floor(c.calendarMinute/1440);
        if(!ready(c)||c.location!=='Village'||day!==s.watchDay) {
            p.messages.push(`Village watch interrupted after ${formatDuration(s.watchMinutes)}: ${watchForfeit()} forfeited. Persistence XP already earned stays; accept another morning shift.`);s.watching=false;s.watchMinutes=0;
        } else if(delta>0) {
            s.watchMinutes=Math.min(1440,s.watchMinutes+delta);
            addXp(p,'Persistence',Math.min(delta,60)*.1);
            if(c.calendarMinute%1440>=1200) {
                s.watching=false;s.watchShifts++;
                const cover=neighborFlags(s.neighbors,c.day).harlHurt?LAID_UP_BONUS:0;p.native.money+=12+cover;
                if(cover)p.messages.push(`Harl is still limping, so the elder adds ${coin(cover)} for covering her rounds.`);
                addXp(p,'Perception',3);p.native.reputation.Village=(p.native.reputation.Village||0)+VILLAGE_STANDING.watch;
                p.messages.push(`Village watch complete: ${coin(12)}, 3 Perception XP and +${VILLAGE_STANDING.watch} Village reputation. Another shift opens next morning.`);
            }
        }
    }
    if(moved || !ready(c) || s.lookPlace!==c.location) {s.looking=false;s.searchProgress=0;}
    if(s.looking && delta>0 && places[c.location] && !s.searches[c.location].found) {
        s.searchProgress+=delta*localSearchMethod(c).rate;
        if(s.searchProgress>=LOCAL_LIFE_BALANCE.searchMinutes) {
            // One attempt per observed played-clock step: never replay a batch
            // of historical rolls after a load, clock jump or sleeping tick.
            s.searchProgress=0;
            addXp(p,'Perception',.5);
            const lead=knowsWellLinen(c);
            if(lead || roll(rng)<chance(s,c)) {
                s.searches[c.location].found=true;s.looking=false;
                p.native.items.push({item_id:places[c.location].item,count:1});
                p.messages.push(lead
                    ? 'You pull a scrap of linen free by the well. Nothing else catches your eye here.'
                    : `You find ${places[c.location].label}. Nothing else catches your eye here.`);
            } else {s.searches[c.location].misses++;p.messages.push('Nothing useful this time. Your next search chance has improved, up to 40%.');}
        }
    }
    // Contact attempts use the same played clock, one per fifteen quiet
    // Village minutes, with a persisted daily cap after an actual contact.
    const day=natural(c.calendarMinute)?Math.floor(c.calendarMinute/1440):null;
    if(ready(c) && c.location==='Village' && !s.encounter && s.hubDay!==day) {
        if(s.lastHubAttempt==null || moved) s.lastHubAttempt=c.clock;
        else if(delta>0 && c.clock-s.lastHubAttempt>=LOCAL_LIFE_BALANCE.hubMinutes) {
            s.lastHubAttempt=c.clock;
            // The neighbors module has her up the road for two days after the first answer.
            const away=!!roadWorld(s,c)?.open.runner;
            const odds=Math.min(LOCAL_LIFE_BALANCE.hubCap,LOCAL_LIFE_BALANCE.hubBase+s.hubMisses*LOCAL_LIFE_BALANCE.hubStep);
            if(!away && roll(rng)<odds) {s.encounter='runner';s.hubDay=day;s.hubMisses=0;
                p.messages.push(`${RUNNER.name}, a ${RUNNER.role}, stops by the Village well and asks if you can stand her a meal.`);}
            else if(!away)s.hubMisses=Math.min(100,s.hubMisses+1);
        }
    } else s.lastHubAttempt=c.clock;
    // The neighbors live on the calendar day; a frame without one (older callers) leaves them alone.
    if(c.worldId==='base.frontier' && natural(c.day) && c.day>0)
        mergeNeighbors(p,neighborAdvance(s.neighbors||startNeighbors(c.day),{...c,idle:ready(c)},delta));
    return p;
}

// What a returning player can act on now. It reads current windows, so it
// never claims a change it cannot see.
function villageWaiting(s,c) {
    if(!natural(c.calendarMinute))return '';
    const shut=neighborFlags(s.neighbors,c.day).wellShut;
    const open=(rule,claim)=>recurringWindow(rule,c.calendarMinute,claim).open;
    const notes=[...(open(MARKET_SCHEDULE,s.marketClaim)?['the weekly market is open']:[]),
        ...(open(MEAL_SCHEDULE,s.mealClaim)&&!shut&&!tableBare(s,c)?['midday bread is on the table']:[]),
        ...(!s.watching&&open(WATCH_SCHEDULE,s.watchDay)?['the watch is taking volunteers until 10:00']:[]),
        ...(s.visitorMet&&!s.pamphletRead?['Pask’s pamphlet is still unread']:[]),
        ...(s.encounter?[`${RUNNER.name} the ${RUNNER.role} is waiting by the well`]:[]),
        ...(s.parcelStep===2?['the old craftsman expects your receipt']:[])];
    return notes.length?`${notes.join('; ')}.`.replace(/^./,m=>m.toUpperCase()):'';
}

// One sentence for the Village description once neighbours know you. Below
// Known Face the place says nothing new; the words follow the region ladder.
export function villageStandingSentence(raw,reputation) {
    const s=normalizeLocalLife(raw),rank=rankOf('Village',reputation);
    if(rank.id==='stranger')return '';
    const done=rank.id==='distrusted'?[]:[...(s.watchShifts?[`${s.watchShifts} watch shift${s.watchShifts===1?'':'s'}`]:[]),...(s.parcelRuns?[`${s.parcelRuns} parcel relay${s.parcelRuns===1?'':'s'}`]:[])];
    return `${rank.feeling}${done.length?` They remember your ${done.join(' and ')}.`:''}`;
}

// The relay opens through the courier's pamphlet or through Village standing;
// once begun it stays open even if standing later falls.
const elderTrust = c => rankAllows('Village',c.villageReputation,'known_face');
const relayOpen = (s,c) => s.pamphletRead||s.parcelStarted||s.parcelRuns>0||elderTrust(c).ok;

// The craftsman has two receipt windows. Tessa's start windows leave room
// for her full native round even if the player begins just before closing.
const EARLY_PATROL=660, LATER_PATROL=780, HANDOFF=720, MOVED_HANDOFF=810;
const PATROL_WINDOW=15, HANDOFF_WINDOW=30;
const dayAt=minute=>Math.floor(minute/1440);
const opensAt=(terms,offset)=>terms.day*1440+offset;
const timeLabel=minute=>`${String(Math.floor(minute/60)%24).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
const dayLabel=(day,now)=>day===dayAt(now)?'today':day===dayAt(now)+1?'tomorrow':day<dayAt(now)?'on an earlier day':`in ${day-dayAt(now)} days`;
const quote=(start,end)=>`${timeLabel(start)}–${timeLabel(end)}`;
const handoffStart=terms=>opensAt(terms,terms.moved?MOVED_HANDOFF:HANDOFF);
const patrolStart=terms=>opensAt(terms,terms.patrol==='early'?EARLY_PATROL:LATER_PATROL);
function handoffReason(s,now) {
    const terms=s.parcelCommitment;
    if(!terms || s.parcelStep!==2)return '';
    const start=handoffStart(terms);
    if(now<start)return `Wend expects your receipt ${dayLabel(terms.day,now)} at ${quote(start,start+HANDOFF_WINDOW)}.`;
    return now>=start+HANDOFF_WINDOW?'You missed the agreed handoff. Ask Wend for a new time.':'';
}
export function villagePatrolCommitmentReason(s,now) {
    const terms=s.parcelCommitment;
    if(!terms || s.parcelStep===3 && (!terms.patrol || terms.started))return '';
    if(!terms.patrol)return 'Check Tessa’s patrol times against the craftsman’s appointment in Local life.';
    if(terms.started)return 'This patrol has already started. Finish the agreed handoff before taking another round.';
    const start=patrolStart(terms);
    if(now<start)return `Tessa expects you ${dayLabel(terms.day,now)} at ${quote(start,start+PATROL_WINDOW)}.`;
    return now>=start+PATROL_WINDOW?'You missed Tessa’s patrol. Release the booking in Local life.':'';
}
function commitmentRows(s,c,available) {
    if(c.location!=='Village' || s.parcelStep<2)return {lines:[],rows:[]};
    const now=c.calendarMinute,terms=s.parcelCommitment,rows=[],lines=[];
    const offer=(id,label,detail='')=>rows.push({id,label,disabled:!available||!!detail,detail});
    if(!terms){
        if(s.parcelStep===2)offer('relay_appointment',`Agree to hand the receipt to Wend at 12:00 ${now%1440<EARLY_PATROL?'today':'tomorrow'}`);
        return {lines,rows};
    }
    const start=handoffStart(terms),day=dayLabel(terms.day,now);
    if(s.parcelStep===2)lines.push(now>=start+HANDOFF_WINDOW
        ? `You missed Wend’s ${quote(start,start+HANDOFF_WINDOW)} handoff.`
        : `Wend, the old craftsman, expects your receipt ${day} at ${quote(start,start+HANDOFF_WINDOW)}.`);
    if(terms.patrol){
        const patrol=patrolStart(terms);
        const window = quote(patrol, patrol + PATROL_WINDOW);
        const missed = !terms.started && now >= patrol + PATROL_WINDOW;
        if (terms.started) lines.push('You already took up this round with Tessa.');
        else if (missed) lines.push(`You missed Tessa’s ${window} patrol start. You earned no patrol wage.`);
        else lines.push(`Tessa expects you ${day} at ${window} for her two-hour patrol.`);
        if(!terms.started){
            offer('patrol_release', missed ? 'Clear the missed booking with Tessa' : 'Tell Tessa you can’t take the booked patrol');
            if(!villagePatrolCommitmentReason(s,now))offer('patrol_start','Take the loaned lantern and baton and start Tessa’s booked patrol',
                c.patrolKitDue?'Resolve your previous patrol kit with Tessa first.':s.watching?'Leave the Village watch first. Its unpaid reward will be forfeited.':'');
        }
    }else if(s.parcelStep===2 && !terms.moved && now<start+HANDOFF_WINDOW){
        offer('patrol_later','Keep Wend’s handoff and book Tessa’s 13:00 patrol');
        if(now<opensAt(terms,EARLY_PATROL+PATROL_WINDOW)){
            lines.push(`Tessa’s ${quote(EARLY_PATROL,EARLY_PATROL+PATROL_MINUTES)} patrol overlaps the handoff. A full round pays ${coin(PATROL_BASE_PAY)} and uses her loaned lantern and baton.`);
            offer('patrol_move','Ask Wend for 13:30, then book Tessa’s 11:00 patrol');
        }
    }
    if(s.parcelStep===2 && now>=start+HANDOFF_WINDOW && (!terms.patrol || terms.started))
        offer('relay_appointment','Ask Wend for a new 12:00 handoff');
    return {lines,rows};
}

export function localLifeAction(raw,c,id) {
    const s=normalizeLocalLife(raw),p=result(s);
    const fail=message=>({...p,ok:false,messages:[message]});
    if(!ready(c)) return fail('Finish your current action in the home world first.');
    if(id.startsWith('neighbor:')) {
        if(!natural(c.day)||c.day<1) return fail('The neighbors cannot be reached just now.');
        const plan=neighborAction(s.neighbors||startNeighbors(c.day),c,id.slice('neighbor:'.length));
        if(!plan.ok) return fail(plan.messages.join(' '));
        mergeNeighbors(p,plan);return {...p,ok:true};
    }
    if(id==='relay_appointment' || id==='patrol_later' || id==='patrol_move' || id==='patrol_release' || id==='patrol_start') {
        const action=commitmentRows(s,c,true).rows.find(row=>row.id===id);
        if(!action||action.disabled)return fail(action?.detail||'Those Village terms are no longer available.');
        if(id==='relay_appointment'){
            const day=dayAt(c.calendarMinute)+(c.calendarMinute%1440<EARLY_PATROL?0:1);
            s.parcelCommitment={day,patrol:null,moved:false,started:false};
            p.messages.push(`Wend: “Bring me the millers’ receipt at 12:00 ${dayLabel(day,c.calendarMinute)}.”`);
        } else if(id==='patrol_later'){
            s.parcelCommitment.patrol='later';
            p.messages.push('Tessa books you for 13:00. Wend still expects your receipt at 12:00.');
        } else if(id==='patrol_move'){
            s.parcelCommitment.moved=true;
            s.parcelCommitment.patrol='early';
            p.messages.push('Wend: “I’ll be back at 13:30. Bring the receipt then.” Tessa books you for 11:00.');
        } else if(id==='patrol_release'){
            s.parcelCommitment.patrol=null;
            p.messages.push(s.parcelStep === 2 ? 'Tessa releases your patrol booking. Your agreement with the craftsman still stands.' : 'Tessa releases your patrol booking.');
        } else {
            s.parcelCommitment.started=true;
        }
    } else if(id==='look') {
        if(!places[c.location]) return fail('There is no local search here.');
        if(s.searches[c.location].found) return fail('You have already found the useful loose item here.');
        s.looking=!s.looking;s.lookPlace=c.location;s.searchProgress=0;
        s.lastClock=c.clock;s.lastLocation=c.location;
        p.messages.push(s.looking?`Looking around. ${localSearchMethod(c).text} Stop or leave at any time.${herbBedLine(c)}`:'You stop looking around.');
    } else if(id==='watch') {
        if(c.location!=='Village')return fail('Watch shifts start in Village.');
        const window=recurringWindow(WATCH_SCHEDULE,c.calendarMinute,s.watchDay);
        if(s.watching||!window.open)return fail(s.watching?'You are already on watch.':`Watch accepts 07:00–10:00; next opening in ${window.nextIn} minutes.`);
        s.watching=true;s.watchDay=window.cycle;s.watchMinutes=0;s.lastClock=c.clock;s.lastLocation=c.location;
        s.looking=false;p.messages.push(`Watch accepted. Stay idle in Village until 20:00 for ${coin(12)}, 3 Perception XP and +${VILLAGE_STANDING.watch} Village reputation. Played watch minutes train Persistence and keep. Leaving Village or other work before 20:00 forfeits the rest.`);
    } else if(id==='stop_watch') {
        if(!s.watching)return fail('No active watch shift.');
        p.messages.push(`You leave the watch after ${formatDuration(s.watchMinutes)}: ${watchForfeit()} forfeited. Persistence XP already earned stays; try another morning.`);s.watching=false;s.watchMinutes=0;
    } else if(id==='market') {
        if(c.location!=='Village')return fail('Market day is in Village.');
        const window=recurringWindow(MARKET_SCHEDULE,c.calendarMinute,s.marketClaim);
        if(!window.open)return fail(`Weekly market: next opening in ${window.nextIn} minutes.`);
        s.marketClaim=window.cycle;p.native.items.push({item_id:'Stale bread',count:1});
        p.messages.push('The market carter from Town hands you one free Stale bread off the back. Missed weeks do not accumulate.');
    } else if(id==='pamphlet') {
        if(c.location!=='Village'||!s.visitorMet||s.pamphletRead)return fail('No unread courier pamphlet here.');
        s.pamphletRead=true;p.messages.push('You read the courier’s route pamphlet: elder → Eastern mill → old craftsman. '+(c.millUnlocked?'You can start the parcel relay now. Ask the elder for the first parcel.':'The relay starts once the Eastern mill is open to you. For that, clear the Cave room and tell the elder.'));
    } else if(id==='parcel_again') {
        if(c.location!=='Village'||s.parcelStep!==3)return fail('Finish the current relay before taking another in Village.');
        if(s.parcelCommitment?.patrol && !s.parcelCommitment.started)
            return fail('Keep or release Tessa’s booked patrol before taking another parcel.');
        delete s.parcelCommitment;
        s.parcelStep=0;s.parcelStarted=false;p.messages.push('Another parcel relay is available. Collect it from the elder, visit the millers and return the receipt.');
    } else if(id==='parcel') {
        if(!relayOpen(s,c)||s.parcelStep>=3)return fail(`Read the courier pamphlet or earn the elder's trust first. ${elderTrust(c).reason}`);
        const stop=PARCEL_STOPS[s.parcelStep];
        if(c.location!==stop.location)return fail(stop.text);
        const appointment=handoffReason(s,c.calendarMinute);
        if(appointment)return fail(appointment);
        if(s.parcelStep===0 && c.millUnlocked!==true)return fail('Clear the Cave room and report to the village elder to open the Eastern mill route first.');
        s.parcelStarted=true;s.parcelStep++;
        if(s.parcelStep===3){s.parcelRuns++;p.native.money=8;addXp(p,'Perception',2);p.native.reputation.Village=VILLAGE_STANDING.relay;
            p.messages.push(`Parcel relay complete: the old craftsman accepts the receipt. ${coin(8)}, 2 Perception XP and +${VILLAGE_STANDING.relay} Village reputation.`);}
        else p.messages.push(`Parcel handoff complete. Next: ${PARCEL_STOPS[s.parcelStep].text}`);
    } else if(id==='mentor') {
        if(c.location!=='Village')return fail('The elder gives route advice in Village.');
        // A life that works for its neighbours and has never fought gets the Village's own next job, not the field again.
        const lead=c.fought===false&&!c.millUnlocked&&!s.parcelStarted?villageStep(s.neighbors,c):null;
        if(lead){p.messages.push(`Elder: ${villageWords(lead,c,'hesk')}${lead.job?' Look under Village folk.':''} The field and the cave can wait.${s.visitorMet&&!s.pamphletRead?' Pask left a pamphlet about parcel work, too.':''}`);return p;}
        p.messages.push(!s.pamphletRead&&!s.parcelStarted&&elderTrust(c).ok&&s.parcelStep===0?`Elder: You have kept our watch; I can trust you with a parcel. ${PARCEL_STOPS[0].text}${!c.millUnlocked?' Clear the Cave room, then report back to me to open the Eastern mill route.':''}`:!relayOpen(s,c)?'Elder: Look for the visiting courier’s pamphlet in Village. Meet me through Talk to someone for the field and cave tasks. Clear the Cave room, then report back to open the Eastern mill route.':s.parcelStep<3?`Elder: ${PARCEL_STOPS[s.parcelStep].text}${!c.millUnlocked?' Clear the Cave room, then report back to me to open the Eastern mill route.':''}`:'Elder: Your relay is finished. Morning watch, midday bread and weekly market are repeatable local routines.');
    } else if(id==='help' || id==='decline') {
        if(c.location!=='Village' || !s.encounter) return fail(`${RUNNER.name} is not waiting here.`);
        if(id==='help') {
            if(s.helped===Number.MAX_SAFE_INTEGER)return fail(`${RUNNER.name} has all the meals she can carry.`);
            if(!canFeed(c)) return fail(`Offering a meal costs ${coin(LOCAL_LIFE_BALANCE.helpCost)}.`);
            p.native.money=-LOCAL_LIFE_BALANCE.helpCost;addXp(p,'Perception',LOCAL_LIFE_BALANCE.helpXp);s.helped++;s.runnerMealsIssued++;
            const news=roadNews(s,roadWorld(s,c),!s.neighbors?.acts.some(a=>a.t==='runner'));
            s.runner=rememberRunner(s,'fed',news.key);
            p.messages.push(`${RUNNER.name} eats standing up. ${news.text} You pay ${coin(LOCAL_LIFE_BALANCE.helpCost)} and gain ${LOCAL_LIFE_BALANCE.helpXp} Perception XP. She leaves you a meal ticket, worth one Stale bread here for ${coin(RUNNER_MEAL_COST)}.`);
        } else {
            const short=!canFeed(c);
            s.declined++;s.runner=rememberRunner(s,short?'short':'sent');
            p.messages.push(short?`“No matter. I’ve had weeks like that.” ${RUNNER.name} picks up her pack.`:`“Right you are. I’ll see what the Pennicks have.” ${RUNNER.name} picks up her pack.`);
        }
        s.encounter=null;
        if(natural(c.day)&&c.day>0) s.neighbors=recordRunner(s.neighbors||startNeighbors(c.day),c.day,id==='help');
    } else if(id==='runner_meal') {
        if(c.location!=='Village')return fail('Use the meal ticket in Village.');
        if(s.runnerMealsUsed>=s.runnerMealsIssued)return fail('No unused meal ticket.');
        if(!finite(c.money)||c.money<RUNNER_MEAL_COST)return fail(`Using the meal ticket costs ${coin(RUNNER_MEAL_COST)}.`);
        if(spare(c,'dunstan')<1)return fail(SHELF_BARE);
        s.runnerMealsUsed++;p.native.money=-RUNNER_MEAL_COST;
        p.native.items.push({item_id:'Stale bread',count:1});p.native.larder={from:'dunstan',good:'bread',count:1,coin:RUNNER_MEAL_COST};
        p.messages.push(`One meal ticket and ${coin(RUNNER_MEAL_COST)} exchanged for one Stale bread. Use it from inventory for its ordinary meal effect.`);
    } else if(id==='meal') {
        if(c.location!=='Village') return fail('The midday bread table is in Village.');
        const window=recurringWindow(MEAL_SCHEDULE,c.calendarMinute,s.mealClaim),flags=neighborFlags(s.neighbors,c.day);
        if(flags.wellShut) return fail(WELL_SHUT);
        if(!window.open) return fail(window.claimed?'You already took bread today.':`The bread table opens in ${window.nextIn} game minutes.`);
        if(tableBare(s,c)) return fail(TABLE_BARE);
        const loaves=flags.feast?2:Math.min(flags.freshFlour?2:1,spare(c,'pennicks'));
        s.mealClaim=window.cycle;s.meals++;p.native.items.push({item_id:'Stale bread',count:loaves});
        if(!flags.feast)p.native.larder={from:'pennicks',good:'bread',count:loaves};
        p.messages.push(flags.feast?'The table is still heaped from the supper. You take two Stale bread.':loaves===2?'The Pennicks set an extra loaf by for you since you got their wheel going. You take two Stale bread.':'The midday table gives you one Stale bread. It returns next game day; missed meals do not accumulate.');
    } else return fail('Unknown local action.');
    return {...p,ok:true};
}

const canFeed = c => finite(c.money) && c.money>=LOCAL_LIFE_BALANCE.helpCost;
const roadWorld = (s,c) => natural(c.day)&&c.day>0 ? neighborWorld(s.neighbors||startNeighbors(c.day),c.day) : null;
function runnerOptions(s,c) {
    const {helpCost,helpXp}=LOCAL_LIFE_BALANCE;
    const available=ready(c)&&c.location==='Village';
    return [
        {id:'help',label:`Buy her a meal (${coin(helpCost)}, +${helpXp} Perception XP and a meal ticket)`,
            disabled:!available||!canFeed(c)||s.helped===Number.MAX_SAFE_INTEGER},
        {id:'decline',label:canFeed(c)?'Say no and wish her a safe road':'Tell her you can’t spare it',disabled:!available}
    ];
}

// What could want an answer now. Banked time stops when a key appears that was not
// there when the spend began, so 'free' (nothing under way) marks the end of any work.
export function localLifeNews(s,c) {
    if(c.worldId!=='base.frontier'||!c.alive)return [];
    const news=ready(c)&&!s.neighbors?.work?[{key:'free',why:'Your work has ended.'}]:[];
    if(c.location!=='Village')return news;
    if(s.encounter)news.push({key:`runner:${s.hubDay}`,why:`${RUNNER.name} is waiting at the well.`});
    if(!(c.day>0))return news;
    const world=neighborWorld(s.neighbors||startNeighbors(c.day),c.day);
    if(world.parcel)news.push({key:'parcel',why:`${RUNNER.name} left a parcel for you with Hesk.`});
    for(const {id,name} of NEIGHBORS){
        const open=world.open[id];
        // Trouble turns up with the date. Nobody comes calling about it before six.
        if(open)news.push({key:`trouble:${open.id}`,asleep:c.calendarMinute%1440<360,
            why:`${name[0].toUpperCase()}${name.slice(1)} could use a hand: ${CHAPTERS[open.id].title}.`});
    }
    return news;
}

// One live invitation. The parcel's card tells the runner's news itself (awayNews leaves it out of the list).
export function localLifeWaiting(s,c,act) {
    if(c.worldId!=='base.frontier'||!c.alive) return null;
    const away=c.location!=='Village';
    const reason=away?'Return to the Village first.':!ready(c)?'Finish your current action first.':'';
    const world=s.neighbors&&c.day>0&&neighborWorld(s.neighbors,c.day);
    // She speaks for herself while she is at the well; what she left with Hesk comes after.
    if(world?.parcel&&!s.encounter) {
        return {key:'runner-parcel',here:!away,who:'Hesk',where:'Village',reason:world.news.find(n=>n.who==='runner').text,
            hint:reason,actions:[{id:'neighbor:claim:parcel',label:'Collect the parcel (free)',disabled:!!reason}],act};
    }
    if(!s.encounter) return null;
    const actions=runnerOptions(s,c);
    return {key:`runner-${s.hubDay}`,here:!away,person:RUNNER.id,name:RUNNER.name,blocked:!!reason,who:`${RUNNER.name}, ${RUNNER.role}`,where:'Village well',reason:runnerOpening(s,world||roadWorld(s,c)),
        hint:reason||(actions[0].disabled?`A meal costs ${coin(LOCAL_LIFE_BALANCE.helpCost)}.`:''),actions,act};
}

// Whoever is at the well stands in the People list too, and leads to the same card.
export const localLifePeople = (s,c) => s.encounter&&c.worldId==='base.frontier'&&c.location==='Village'
    ? [{id:RUNNER.id,name:RUNNER.name,role:RUNNER.role,met:true,traits:[],relationship:null}] : [];

// One look takes minutes and ends in a find or a miss, then the next one starts. The count says how many looks are done,
// so a row of misses never reads as no progress.
function lookingLabel(s,c,method) {
    const done=s.searches[c.location]?.misses||0,left=Math.max(1,Math.ceil((LOCAL_LIFE_BALANCE.searchMinutes-s.searchProgress)/method.rate));
    return `Stop looking (${done?`${done} look${done===1?'':'s'} so far, nothing yet; `:''}this one ends in ${formatDuration(left)})`;
}

export function localLifeView(raw,c) {
    const s=normalizeLocalLife(raw),visible=c.worldId==='base.frontier' && (!!places[c.location]||c.location==='Eastern mill');
    const available=ready(c),found=!!s.searches[c.location]?.found;
    const watch=natural(c.calendarMinute)?recurringWindow(WATCH_SCHEDULE,c.calendarMinute,s.watchDay):{open:false,nextIn:0};
    const market=natural(c.calendarMinute)?recurringWindow(MARKET_SCHEDULE,c.calendarMinute,s.marketClaim):{open:false,nextIn:0};
    const shut=!!neighborFlags(s.neighbors,c.day).wellShut;
    const window=natural(c.calendarMinute)?recurringWindow(MEAL_SCHEDULE,c.calendarMinute,s.mealClaim):{open:false,nextIn:0};
    // Round 5 (PRS9, UR151): the panel speaks as the narrator; exact odds and timings sit in `detail` (shown on hover)
    // until a feat or skill earns them a place on screen.
    const method=localSearchMethod(c),dark=method.id==='touch',lead=!found && knowsWellLinen(c);
    const commitment=commitmentRows(s,c,available);
    const handoff=handoffReason(s,c.calendarMinute);
    const view={visible,commitments:[...(shut&&c.location==='Village'?[WELL_SHUT]:[]),...commitment.lines],title:'Local life',summary:!places[c.location]?'Nothing loose to find at this stop.':found&&c.runnerLinen&&c.location==='Village'?'Corrie left you some linen by the well. Look for it under Herb bed and pastimes.':found?`Nothing left to find here.${herbBedLine(c)}`:
        lead?'Tessa’s report marks a scrap of linen by the well.':
        dark?'Something might be tucked away around here, but it is too dark to look. I would have to feel for it.':'Something might be tucked away around here.',
        summaryDetail:places[c.location]&&!found&&!lead?`${Math.round(chance(s,c)*100)}% chance per look, rising 5 points with each miss up to 40%; Perception adds up to 10. ${method.text} Search work already done is kept.`:'',
        exposure:'Raw potatoes and roasted rat meat can turn your stomach. Cooked or safe food will not.',
        exposureDetail:`Raw Potato: 20 minutes of food poisoning; Roasted rat meat: 45. Each poisoned minute trains Poison resistance (0.25 XP; ${s.poisonMinutes} minutes so far).`,
        readiness:available?'':'Finish what you are doing first.',
        rows:[{id:'look',label:found?'Nothing left to find':s.looking?lookingLabel(s,c,method):lead?`Look around the well (${formatDuration(LOCAL_LIFE_BALANCE.searchMinutes/method.rate)})`:'Look around',disabled:!available||found||!places[c.location]},
            ...commitment.rows,
            ...(s.parcelStep===3 && c.location==='Village'?[{id:'parcel_again',label:'Start another Village parcel relay',
                disabled:!available||!!(s.parcelCommitment?.patrol&&!s.parcelCommitment.started)}]:[]),
            ...(relayOpen(s,c) && s.parcelStep<3?[{id:'parcel',label:`Parcel relay ${s.parcelStep+1}/3${s.parcelStep===2?` (receipt pays ${coin(8)}, +${VILLAGE_STANDING.relay} Village reputation)`:''}: ${PARCEL_STOPS[s.parcelStep].text}${s.parcelStep===0&&!c.millUnlocked?' Clear the Cave room and report to the village elder to open Eastern mill first.':''}${s.parcelStarted&&!s.parcelCommitment?' The parcel waits while you travel or rest; nothing is lost.':''}`,detail:handoff,disabled:!available||!!handoff||c.location!==PARCEL_STOPS[s.parcelStep].location||(s.parcelStep===0&&!c.millUnlocked)}]:[]),
            ...(c.location==='Village'?[
                {id:'mentor',label:'Ask the village elder what to do next',disabled:!available},
                ...(!relayOpen(s,c)?[{id:'parcel',label:"Elder's parcel work: once the village knows your face, or with the courier's pamphlet",detail:`${elderTrust(c).reason} The visiting courier's pamphlet also opens it.`,disabled:true}]:[]),
                ...(s.visitorMet?[{id:'pamphlet',label:s.pamphletRead?'Pask’s route pamphlet: read':`Read the route pamphlet Pask left (${c.millUnlocked?'opens the parcel relay':'about parcel work'})`,disabled:!available||s.pamphletRead}]:[]),
                {id:s.watching?'stop_watch':'watch',label:s.watching?`Leave watch (${s.watchMinutes} minutes served; forfeits ${watchForfeit()})` : watch.open?`Accept Village watch (until 20:00; ${coin(12)}, +${VILLAGE_STANDING.watch} Village reputation; leaving early forfeits them)`:`Village watch: opens in ${formatDuration(watch.nextIn)} (07:00–10:00)`,disabled:!available||(!s.watching&&!watch.open)},
                {id:'market',label:market.open?'Weekly market: take restocked bread':`Weekly market: back in ${formatDuration(market.nextIn)} (day 1, 09:00–17:00)`,disabled:!available||!market.open},
                {id:'meal',label:shut?WELL_SHUT:window.open&&tableBare(s,c)?TABLE_BARE:window.open?'Take midday bread (free, one per game day)':window.claimed?'Midday bread already claimed today':`Midday bread: in ${formatDuration(window.nextIn)} (12:00–14:00)`,disabled:!available||!window.open||shut||tableBare(s,c)},
                ...(s.runnerMealsIssued>s.runnerMealsUsed?[{id:'runner_meal',label:`Use a meal ticket (${s.runnerMealsIssued-s.runnerMealsUsed} left; ${coin(RUNNER_MEAL_COST)} → 1 Stale bread)`,disabled:!available||!(c.money>=RUNNER_MEAL_COST)||spare(c,'dunstan')<1,...(spare(c,'dunstan')<1?{detail:SHELF_BARE}:{})}]:[]),
]:[])],
        visitor:c.location==='Village'&&s.encounter?{id:RUNNER.id,name:RUNNER.name,answers:runnerOptions(s,c)}:null,
        encounter:c.location==='Village'?s.encounter?`${RUNNER.name}, the ${RUNNER.role}, is waiting by the well. ${runnerOpening(s,roadWorld(s,c))}`:runnerMemory(s)?`${RUNNER.name} stops by the well when things are quiet.`:'Now and then a supply runner stops by the well when things are quiet.':'',
        encounterDetail:c.location==='Village'&&!s.encounter?'After fifteen quiet minutes: 20% chance, rising with each miss up to 50%; at most one a day.':''};
    const left=1440-(c.calendarMinute%1440), soon=window=>window.nextIn>0&&window.nextIn<left;
    const names={look:!found&&'looking around',stop_watch:'leaving the watch',parcel:relayOpen(s,c)&&!c.millUnlocked?'parcel work (once the Eastern mill is open)':'parcel work',parcel_again:'another relay',mentor:'the elder’s advice',
        pamphlet:!s.pamphletRead&&'the pamphlet',watch:'watch',market:'market',meal:!window.claimed&&!shut&&'bread',runner_meal:'meal ticket'};
    const today={watch:soon(watch),market:soon(market),meal:soon(window)};
    view.rows=view.rows.map(row=>row.disabled?{...row,later:names[row.id]||'',today:!!today[row.id]}:row);
    return view;
}

// Facts other systems may read (storylet salience): what the player is doing here now.
export function localLifeFacts(raw) {
    const s=normalizeLocalLife(raw);
    return {'village.watching':s.watching,'village.watchShifts':s.watchShifts,'village.relays':s.parcelRuns};
}

// Trade host supplies settled purchased quantities; failed quotes never call this.
export function recordLocalPurchases(raw,quantity) {
    if(!natural(quantity))throw new Error('Invalid purchased item count.');
    const s=normalizeLocalLife(raw);s.itemsBought=Math.min(Number.MAX_SAFE_INTEGER,s.itemsBought+quantity);return s;
}
export function localLifeQuestView(raw,c={}) {
    const s=normalizeLocalLife(raw);
    return [
        ...(s.watchDay!=null?[{id:'village.watch',name:'Village watch',completed:!s.watching,
            description:`Repeatable morning watch. Stay idle in Village until 20:00. Leaving or other work first forfeits ${watchForfeit()}; Persistence XP already earned stays.`,
            objective:s.watching?`On watch: ${s.watchMinutes} played minutes. Stay until 20:00; ${coin(12)} and +${VILLAGE_STANDING.watch} Village reputation on completion.`:`${s.watchShifts} shifts completed. Accept another at 07:00–10:00.`}]:[]),
        ...(relayOpen(s,c)?[{id:'village.parcel',name:'Village parcel relay',completed:s.parcelStep===3,
            description:`${s.pamphletRead?'The courier pamphlet':'The elder'} connects the elder, millers and old craftsman. Use ordinary travel between handoffs.`,
            objective:s.parcelStep===3?`${s.parcelRuns} relays delivered. ${coin(8)}, 2 Perception XP and +${VILLAGE_STANDING.relay} Village reputation paid for the last receipt. Start another in Village.`:`Next stop ${s.parcelStep+1}/3: ${PARCEL_STOPS[s.parcelStep].text}${s.parcelStep===0&&c.millUnlocked!==true?' Before collecting: clear the Cave room and report to the village elder to open Eastern mill.':''}`}]:[])
    ];
}
