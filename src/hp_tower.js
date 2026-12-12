// Optional physical route for the existing Wednesday lesson. The stairs and
// teacher's response are authored play. The timetable owns admission and work.
import {extensionFact} from './structured_pack_extensions.js';
import {HP_LEAD_DAY, HP_TIMETABLE, HP_DAY_DIALS, hpDayFact} from './book_world_hp_day.js';
import {hpInTerm, hpLeadMinute} from './book_world_hp_lessons.js';
import {HP_LEAD_DAY_COMMANDS} from './world_packs/book_hp_lead_day.js';

export const TOWER = 'book.hp.lead.tower';
const hall = 'book.hp.lead.school_hall', top = TOWER + '.landing', receipt = TOWER + '.arrival';
const slot = HP_TIMETABLE.find(row=>row.id==='astronomy').slots[0];
// A long staircase takes a sixth of the class period. No duration is stated.
const walk = 10, cutoff = slot.opens + HP_DAY_DIALS.lateMinutes.value;
const time = minute => [Math.floor(minute/60)%24,minute%60].map(n=>String(n).padStart(2,'0')).join(':');
const facts = {climb:TOWER+'.can_climb', enter:hpDayFact('astronomy','startable')};
const at = state=>state.simulation?.people?.player?.location;
export function towerFacts(state, context = {}) {
    const arrival = ((hpLeadMinute(state) ?? 0)+walk)%slot.period;
    const walking = context.structuredNative?.extensions?.some(pin=>pin.id===TOWER);
    // The old timetable stays intact on lives without the route. Once adopted,
    // its attendance rule must not also let you enter instantly from the hall.
    return {[facts.climb]:hpInTerm(state) && arrival>=slot.opens && arrival<slot.closes,
        ...(walking && at(state)!==top ? {[facts.enter]:false} : {})};
}

export function towerView(state) {
    const here = at(state), upstairs = here===top;
    const stamp = state.simulation?.knowledge?.player?.[receipt]?.at;
    const minute = hpLeadMinute(state);
    if (minute==null || (!upstairs && here!==hall)) return null;
    const ready = towerFacts(state)[facts.climb];
    const current = minute%slot.period;
    const closed = current>cutoff && current<slot.closes;
    let response, today;
    if (Number.isFinite(stamp)) {
        const reached = hpLeadMinute({...state,clock:stamp});
        const arrival = reached%slot.period;
        if (Math.floor(reached/1440)===Math.floor(minute/1440) && arrival>cutoff)
            today = 'Astronomy missed · arrived at '+time(arrival);
        const result = arrival>cutoff ? 'The teacher closed the door. You missed the lesson.' :
            arrival===slot.opens ? 'The teacher waved you in as the lesson began.' :
            'The teacher let you in after the start.';
        response = 'Last climb · '+time(arrival)+' · '+result;
    }
    if (!ready && !upstairs && !response) return null;
    const last = state.simulation.knowledge.player[HP_LEAD_DAY+'.last_lesson'];
    const lesson = last?.at > stamp && last.value?.startsWith('Astronomy:') ? last.value : null;
    return {upstairs, ready, closed, response, today, lesson,
        forecast:ready ? 'Leave now and arrive at '+time(minute+walk)+'. '+(current+walk>cutoff ?
            'The door will be closed.' : 'You can still enter.') : '',
        deadline:'Astronomy · '+time(slot.opens)+' · Enter by '+time(cutoff)};
}

export function towerExtension(base) {
    const eq = (fact,reason) => ({fact,op:'eq',value:true,...(reason && {reason})});
    const school = eq('actor.hp.lead.atSchool','Return to school first.');
    const admitted = eq(extensionFact(TOWER));
    const support = {all:[{fact:'actor.life',op:'eq',value:'alive'},admitted,school]};
    const travel = (up) => ({
        id:TOWER+(up?'.climb':'.descend'),revision:1,group:'structured_local',actorId:'player',
        label:(up?'Climb to Astronomy':'Return to the Great Hall')+' · '+walk+' min',
        description:up?'Walk to the tower. The teacher checks the time when you arrive.':'Walk down to the hall to see your schoolwork.',
        location:up?hall:top, worldId:'book.hp.lead.world', audience:['$actor'], costs:[], duration:walk,
        visibleWhen:admitted, requires:up?{all:[support,eq(facts.climb,'Time your climb to arrive during Wednesday Astronomy.')]}:support,
        completionRequires:support,completionCoLocated:true,completionFailure:'refund',cancellation:'refund',reservationReturns:1,
        effects:[{type:'relocate',actor:'player',location:up?top:hall},...(up?[{type:'knowledge',actor:'player',key:receipt,
            stage:'understood',value:'You reached the Astronomy tower.'}]:[])]
    });
    const lesson=HP_LEAD_DAY_COMMANDS.find(row=>row.id===HP_LEAD_DAY+'.attend_astronomy');
    const attend={...lesson,id:TOWER+'.attend',location:top,label:'Join Astronomy · 1 h',visibleWhen:admitted,
        requires:{all:[support,eq(facts.enter,'The teacher admits pupils from '+time(slot.opens)+' through '+time(cutoff)+'.')]},
        completionRequires:support};
    return {schema:1,id:TOWER,revision:1,base:{id:base.id,revision:base.revision,contentHash:base.contentHash},
        label:'Take the tower stairs',description:'Walk to Astronomy and meet the teacher at the door.',
        dependsOn:[HP_LEAD_DAY],requires:school,reason:'Open your school timetable first.',
        locations:[{id:top,label:'Astronomy tower',description:'The Astronomy classroom is at the top of the stairs.',underRoof:false}],
        commands:[travel(true),attend,travel(false)]};
}
