import {check,natural,object} from './basics.js';
import {newHomeCondition} from './home_building_model.js';
import {HOME_PLACES as P,HOME_WORLD,homeKey as k} from './home_content.js';
import {SUPPLIER,WASHHOUSE as W} from './home_household_content.js';
import {staffReadiness} from './home_household.js';
import {KEEPER,STEWARD} from './home_work_content.js';

const period = W.day * W.days;
const modes = ['keep','deliver'];
const demand = (ok,message) => check(ok,'Home: '+message);
const crewJob = (c,id) => c.jobs?.find(job => job.commandId===id);
const completion = (c,mode) => c.washhouseCompleted?.[W[mode]] || 0;
const estateFunds = c => c.staffResources?.[STEWARD]?.['home.estateFunds'] || 0;

export function validateWashhouse(home,clock) {
    const w=home.washhouse;
    if(w===undefined)return;
    const t=w?.term,q=w?.condition;
    demand(home.id==='manor'&&object(w)&&object(t)&&object(q)&&modes.includes(t.mode)
        &&natural(t.at)&&t.at>=home.acquiredAt&&t.at<=clock&&natural(t.prior)
        &&natural(q.integrity)&&q.integrity<=100&&q.wetness===0&&q.rainMinutes===0
        &&natural(q.lastClock)&&q.lastClock>=t.at&&q.lastClock<=Math.min(clock,t.at+period)
        &&(q.lastClock-t.at)%W.day===0,'invalid washhouse path or staffing term');
    demand(t.result===null||(['done','ended'].includes(t.result)&&natural(t.resolvedAt)
        &&t.resolvedAt>=q.lastClock&&t.resolvedAt<=clock&&t.resolvedAt<=t.at+period
        &&(t.result!=='done'||t.resolvedAt===t.at+period)), 'invalid washhouse settlement');
}

export function validateWashhouseJob(home,sim) {
    const term=home?.washhouse?.term;
    const jobs=(sim?.jobs||[]).filter(j=>modes.some(mode=>j.commandId===W[mode]));
    if(term?.result!==null) {
        demand(jobs.length===0,'unexpected washhouse assignment');
        return;
    }
    const [job]=jobs;
    demand(jobs.length===1&&job.commandId===W[term.mode]&&job.actorId===SUPPLIER
        &&job.due===term.at+period,'missing or changed washhouse assignment');
}

function pathWear(integrity,days,change=-W.dailyChange) {
    return Math.max(0,Math.min(100,integrity+Math.max(0,days)*change));
}

function daysSince(clock,start) {
    return Math.floor((clock-start)/W.day);
}

function workingDays(w,clock) {
    return Math.max(0,daysSince(Math.min(clock,w.term.at+period),w.condition.lastClock));
}

function integrityAt(home,clock) {
    const w=home.washhouse;
    if(!w)return pathWear(W.startingIntegrity,daysSince(clock,home.acquiredAt));
    const {condition:q,term:t}=w;
    if(t.result!==null)return pathWear(q.integrity,daysSince(clock,t.resolvedAt));
    const change=t.mode==='keep'?W.dailyChange:-W.dailyChange;
    return pathWear(q.integrity,workingDays(w,clock),change);
}

export function settleWashhouse(s,c) {
    const w=s.properties.manor?.washhouse;
    if(!w||w.term.result!==null)return;
    const {condition:q,term:t}=w;
    q.integrity=integrityAt(s.properties.manor,c.clock);
    q.lastClock+=W.day*workingDays(w,c.clock);
    if(crewJob(c,W[t.mode]))return;
    const done=completion(c,t.mode)>t.prior;
    t.result=done?'done':'ended';
    t.resolvedAt=Math.min(c.clock,t.at+period);
    s.revision++;
    s.ledger.push({at:t.resolvedAt,text:done
        ?t.mode==='keep'?'Mara finished tending the washhouse path and received her pay.':'Mara delivered the provisions to Iven and received her pay.'
        :'Mara’s washhouse agreement ended. The path keeps its current condition.'});
    s.ledger=s.ledger.slice(-40);
}

export function planWashhouse(s,r,c,out) {
    if(!['washhouse_assign','washhouse_cancel','washhouse_wash'].includes(r.type))return false;
    const h=s.properties.manor,w=h?.washhouse;
    demand(h?.access&&c.world===HOME_WORLD&&c.location===P.manor.location&&c.body.form==='human',
        'Visit the washhouse at Arlmere manor.');
    if(r.type==='washhouse_wash') {
        demand(integrityAt(h,c.clock)>=W.safeIntegrity,'The washhouse is closed. The path has washed out.');
        demand(integrityAt(h,c.clock+W.washMinutes)>=W.safeIntegrity,'The path is about to wash out. Ask Mara to clear it.');
        out.job={id:W.wash,facts:{'home.washhouse.open':true},readPlayerVitals:true};
        out.message='You head to the washhouse for a warm rinse.';
        return true;
    }
    if(r.type==='washhouse_cancel') {
        const job=w&&crewJob(c,W[w.term.mode]);
        demand(job,'Mara has no current washhouse assignment.');
        out.job={cancel:job.id,actor:SUPPLIER};
        if(w.term.mode==='keep'&&c.people?.[SUPPLIER]?.life==='alive'&&c.people[SUPPLIER].location===P.manor.location) {
            out.afterJobEffects=[{type:'relocate',actor:SUPPLIER,location:'Village'}];
        }
        out.message=w.term.mode==='keep'
            ?'Mara’s unpaid fee returns to Rowan. The path keeps the work she put in.'
            :'Mara’s unpaid fee and undelivered bundles return. Toma still finishes his sweep.';
        return true;
    }
    const reason=c.paidHelpReason;
    demand(!reason,reason);
    demand(modes.includes(r.mode),'Choose what Mara will do.');
    demand(!w||w.term.result!==null,'Mara is already on the three-day assignment.');
    demand(c.people?.[STEWARD]?.life==='alive'&&c.people[STEWARD].location===P.manor.location,
        'Meet Rowan at the manor to spend from the household purse.');
    demand(c.people?.[SUPPLIER]?.life==='alive'&&c.people[SUPPLIER].location==='Village',
        'Mara needs to be free at the Village to take this assignment.');
    demand(!c.jobs?.some(job=>(job.participants||[job.actorId]).includes(SUPPLIER)), 'Mara is already on another job.');
    demand(estateFunds(c)>=W.fee,'The household purse needs '+W.fee+' coins.');
    const mode=r.mode;
    if(mode==='deliver') {
        const stock=c.staffStock?.[SUPPLIER]||{};
        demand((stock[k('Rat meat chunks')]||0)>=W.meat&&(stock[k('Rough wood log')]||0)>=W.logs, 'Mara is short of kitchen supplies.');
        const readiness=staffReadiness(c,KEEPER);
        demand(readiness==='willing to consider a funded request','Toma '+readiness+'.');
        demand(!c.jobs?.some(job=>(job.participants||[job.actorId]).includes(KEEPER)),
            'Toma needs his next half-hour free to clear the path before Mara leaves.');
        out.followupJob={id:W.cover,actor:KEEPER};
    } else {
        out.simEffects.push({type:'relocate',actor:SUPPLIER,location:P.manor.location});
    }
    const condition={...newHomeCondition(c.clock),integrity:integrityAt(h,c.clock)};
    h.washhouse={condition,term:{mode,at:c.clock,prior:completion(c,mode),result:null}};
    out.job={id:W[mode],actor:SUPPLIER};
    out.message=mode==='keep'
        ?crewJob(c,W.cover)?'Mara takes over for three days. Toma will finish the sweep he started.'
            :'Mara takes the washhouse path for three days. Toma can take other work.'
        :'Toma clears the path for the next half-hour. Mara brings the kitchen supplies at the end of the third day.';
    return true;
}

export function renderWashhouse({host,home,c,el,action}) {
    const w=home.washhouse,t=w?.term,integrity=integrityAt(home,c.clock);
    const open=integrity>=W.safeIntegrity;
    const path=open?(integrity>=W.startingIntegrity?'Firm':'Rutted'):'Washed-out';
    host.append(el('p',`${path} path. Washhouse: ${open?'open':'closed'}.`));
    host.append(el('p',`Household purse: ${estateFunds(c)} coins. Rowan can hire Mara for one of these three-day jobs.`));
    const active=t&&t.result===null,cover=crewJob(c,W.cover);
    if(cover)host.append(el('p',`Toma is clearing the path for ${cover.due-c.clock} more minutes. Ask him for other work afterward.`));
    if(active) {
        const job=crewJob(c,W[t.mode]);
        const elapsed=Math.min(W.days,Math.floor((c.clock-t.at)/W.day)+1);
        host.append(el('p',`Mara · ${t.mode==='keep'?'Tending the washhouse path':'Delivering kitchen supplies'} · day ${elapsed} of ${W.days}`));
        if(t.mode==='keep'&&!cover)host.append(el('p','Mara has Toma’s path work covered. Ask him to gather in Household.'));
        else if(t.mode==='deliver'&&!cover)host.append(el('p','Toma has finished his first sweep. Water is still sitting in the ruts.'));
        if(job)action(host,'washhouse:cancel',t.mode==='keep'
            ?'End Mara’s assignment and return the held payment'
            :'End Mara’s assignment and return the held payment and goods',{type:'washhouse_cancel'});
    } else if(t) {
        host.append(el('p',t.result==='ended'?'Mara’s previous assignment ended early.'
            :t.mode==='keep'?'Mara finished tending the path. Rowan paid her.'
            :`Mara finished the delivery. Iven received ${W.meat} meat chunks and ${W.logs} logs. Rowan paid her.`));
    }
    if(!active) {
        host.append(el('p','Mara can clear standing water and firm up the path, freeing Toma’s first half-hour. If she delivers supplies, Toma can sweep once and water will keep deepening the ruts.'));
        action(host,'washhouse:keep',`Hire Mara to tend the path · ${W.fee} household coins · ${W.days} days`,{type:'washhouse_assign',mode:'keep'});
        action(host,'washhouse:deliver',`Hire Mara to deliver ${W.meat} meat chunks and ${W.logs} logs · ${W.fee} household coins · ${W.days} days`,{type:'washhouse_assign',mode:'deliver'});
    }
    action(host,'washhouse:wash',`Use the washhouse · ${W.washMinutes} min · recover up to ${W.washStamina} stamina`,{type:'washhouse_wash'});
}
