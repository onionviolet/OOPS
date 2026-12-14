// Each day is a view of this person's own meetings and current walking offers.
// It never adds an address, starts a job or promises anyone will be there.
import {LOTM_IDS} from './book_world_lotm_ids.js';
import {TENT,TENT_COMMANDS,tentIncidentFacts} from './lotm_tent_incident.js';
import {DIRECT_GROCERIES,TENT_DECLINE,tentReadingObserved,tentReadingRefused} from './lotm_tent_refusal.js';
import {BE_PROFILE_ID} from './seat_profiles.js';
import {CIRCUS_NOTICE,circusNoticeFacts} from './lotm_circus_notice.js';
import {castCalendar} from './lotm_cast_calendar.js';
import {MINUTES_PER_DAY} from './npc_schedule.js';

const groceries='book.lotm.excursion.market';

function tentDay(state,data,at){
    const f=tentIncidentFacts(state,data);
    const walking=state.simulation.jobs?.some(j=>j.actorId==='player'&&j.due>state.clock&&j.commandId?.startsWith('book.lotm.cast_walk_'))||false;
    return {
        at,elapsed:f['tent.elapsed'],tent:data.place,walking,
        workKnown:(!walking&&at===data.place)||f['tent.witness']||f['tent.hired']||f['tent.paid'],
        introduced:f['tent.trusted'],hired:f['tent.hired'],paid:f['tent.paid'],
    };
}

export function localDay(state,data) {
    const actor=state.actors?.player, at=state.simulation?.people?.player?.location;
    if(!at || !data?.localProfile || state.lotm?.entryProfile!==data.localProfile || actor?.worldId!==LOTM_IDS.world)return null;
    const done=actor.completed||{}, bakery=data.notice?.bakery;
    const visited=!!(done[CIRCUS_NOTICE.visit]||done[CIRCUS_NOTICE.post]);
    return {
        ...tentDay(state,data,at),bakery,
        visited,carried:(actor.resources?.[CIRCUS_NOTICE.stock]||0)>0,
        posted:!!done[CIRCUS_NOTICE.post],
    };
}

// In the lead life the current errand stays first until the work window
// opens. An address alone doesn't mean the player has seen the tent offer.
export function leadDay(state,data,{returnWalk,visited=false}={}){
    const actor=state.actors?.player, at=state.simulation?.people?.player?.location;
    if(!at||!data?.place||state.lotm?.entryProfile!==BE_PROFILE_ID||actor?.worldId!==LOTM_IDS.world)return null;
    const away=at!==data.place;
    if(away&&returnWalk?.to!==data.place)return null;
    const day=tentDay(state,data,at);
    const done=actor.completed||{},refused=tentReadingRefused(state);
    const workKnown=day.workKnown||visited||refused;
    if(away&&(!workKnown||day.paid||day.elapsed>=TENT.workClose))return null;
    return {...day,workKnown,lead:true,refused,shopped:!!done[groceries],
        readingObserved:tentReadingObserved(state,data.readingKnowledgeKey),
        workAt:away?null:state.lotm.initializedAt+TENT.nextDay,
        errandFirst:day.elapsed<TENT.nextDay||day.paid||day.elapsed>=TENT.workClose};
}

// The market has two routes to the same purchase. A second, disabled copy
// can say the shopping is settled while the real sale is ready. Keep all
// actionable offers and preserve the reasons if neither route is available.
export function leadSceneOffers(day,offers){
    if(!day?.lead)return offers;
    const sale=a=>a.id===groceries||a.id===DIRECT_GROCERIES;
    const available=offers.some(a=>sale(a)&&a.eligible);
    return offers.filter(a=>{
        if(a.eligible)return true;
        if(a.id===TENT_DECLINE&&!day.readingObserved)return false;
        return !available||!sale(a);
    });
}

// A refusal remains part of the history after the shopping errand ends.
// Never repeat yesterday's directions in place of today's work or payment.
export function tentReport(day,incident,jobs=[]){
    if(!day?.refused||day.at!==day.tent)return incident.status;
    if(day.paid)return 'You were paid two pence for the flyer round.';
    if(day.elapsed>=TENT.workClose)return 'Flyer work has ended. No pay is due for an unfinished round.';
    if(jobs.some(j=>j.commandId===TENT_COMMANDS.flyers))return 'You are distributing flyers.';
    if(jobs.some(j=>j.commandId===TENT_COMMANDS.inquire))return 'You are asking about the ordinary round.';
    if(day.hired)return 'The ordinary flyer round is arranged.';
    if(day.elapsed>=TENT.nextDay)return incident.readerPresent?'You can ask about work without a reading.':'The reader is away from the tent.';
    return day.shopped?'You skipped the reading and bought the groceries.':'You declined the reading. The groceries are still on your list.';
}

// Recall the time of a real encounter. Wendy's next shift isn't public
// knowledge. At the end of the wait the normal visit and post guards decide.
export function bakeryReturn(state,data){
    const bakery=data?.notice?.bakery;
    if(!bakery||state.simulation?.people?.player?.location!==bakery)return null;
    const day=localDay(state,data);
    if(!day?.carried||day.walking||!day.visited||day.posted)return null;
    const seen=state.simulation.knowledge?.player?.[CIRCUS_NOTICE.visit+'.seen']?.at;
    if(!Number.isSafeInteger(seen)||seen<state.lotm.initializedAt||seen>state.clock)return null;
    const facts=circusNoticeFacts(state,data.notice);
    if(!facts['notice.visible.post']||facts['notice.bakerHere']&&facts['notice.time.post'])return null;
    const at=seen+(Math.floor((state.clock-seen)/MINUTES_PER_DAY)+1)*MINUTES_PER_DAY;
    return {at,known:true,label:dayTime(seen-state.lotm.initializedAt)+' · last visit with Wendy'};
}

// Use the cast's clock, including its midnight, independently of the first life.
export function dayTime(elapsed){
    const {hour,minute}=castCalendar({clock:elapsed,lotm:{initializedAt:0}}).calendar;
    return String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
}

const workStart=dayTime(TENT.nextDay), workEnd=dayTime(TENT.workClose);

// A job can be legal in its own right but leave no time for the paid round.
// At the tent, check the offers actually presented. On the road, show only
// the estimate earned by this person's earlier visit.
export function workPlan(day,walkMinutes=0,offers=null){
    if(!day?.workKnown || day.paid || day.walking || !Number.isFinite(walkMinutes)||walkMinutes<0)return null;
    const arrival=day.elapsed+walkMinutes;
    if(arrival>=TENT.workClose)return {closed:true,title:day.elapsed>=TENT.workClose?'Flyer work has closed':'Closed by arrival · '+dayTime(arrival),options:[]};
    const opening=arrival<TENT.nextDay;
    const title=opening?'Day 2 · '+workStart+' to '+workEnd:'Finish before '+workEnd;
    const start=Math.max(arrival,TENT.nextDay), options=[];
    function add(id,label,minutes) {
        const action=offers?.find(a=>a.id===id);
        if(offers && !opening && !action?.eligible)return;
        const booked=id===TENT_COMMANDS.flyers;
        const setup=booked?0:action?.duration??minutes;
        const round=booked?action?.duration??minutes:TENT.workMinutes;
        const finish=start+setup+round;
        options.push({id,label,setup,round,finish,fits:finish<TENT.workClose});
    }
    if(day.hired)add(TENT_COMMANDS.flyers,'Round',TENT.workMinutes);
    else {
        if(day.introduced)add(TENT_COMMANDS.referral,'Introduction',TENT.referralMinutes);
        add(TENT_COMMANDS.inquire,'Inquiry',TENT.inquiryMinutes);
    }
    return {title,arrival,opening,options,closed:false,pence:TENT.pence};
}

// A remembered shop is not a promise or a live report from another street.
export function bakeryLine(day){
    if(!day.visited)return '';
    if(day.posted)return 'Wendy accepted your notice.';
    if(day.carried)return 'One notice in your bag. Ask Wendy in the morning.';
    return 'Wendy serves in the morning.';
}
