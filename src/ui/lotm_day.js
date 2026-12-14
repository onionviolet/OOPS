// A resident uses the same controls as the full place service.
// The only local state is the walk being reviewed, never a ticket or a job.
import {dayTime,workPlan,bakeryLine} from '../lotm_day.js';
import {LOTM_IDS} from '../book_world_lotm_ids.js';
import {CIRCUS_NOTICE} from '../lotm_circus_notice.js';
import {TENT_COMMANDS} from '../lotm_tent_incident.js';
import {TENT_READING,TENT_REFUSAL,TENT_DECLINE} from '../lotm_tent_refusal.js';
import {tidyReasons} from '../player_reasons.js';

const el=(tag,text)=>{
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
};
const put=(n,s)=>{if(n.textContent!==s)n.textContent=s;};

// Some native descriptions double as completion reports. This applies to
// both the current task and an optional visit after shopping first.
export function actionPreview(a){
    if(a.id===TENT_READING)return 'The woman at the tent offers to read your cards for free.';
    if(a.id===TENT_COMMANDS.watch)return 'Stay by the entrance and listen.';
    if(a.id===TENT_COMMANDS.clarify)return 'Point out that the cards were free and the interpretation was a separate offer.';
    return a.description||'';
}

// One conversation has two immediate answers. Keep the existing commands
// together, ahead of tomorrow's time estimate, with their own quoted costs.
export function tentReply(view){
    if(!view.day?.lead||view.day.at!==view.day.tent||view.jobs.length)return null;
    const next=view.arc?.next?.id;
    const id=next===TENT_READING?TENT_REFUSAL:next===TENT_DECLINE?TENT_COMMANDS.clarify:null;
    if(!id||!view.objectActs.some(a=>a.id===next))return null;
    return view.objectActs.find(a=>a.id===id&&a.eligible)||null;
}
export function dayEntry(frame,day,open){
    if(!day||frame.worldId!==LOTM_IDS.world||frame.history?.simulation?.people?.player?.location!==day.at)return [];
    return [{id:'tingen-day',name:'Today in Tingen',role:dayTime(day.elapsed)+' · Work and walks',
        verbs:[{id:'open',label:'Open Today in Tingen',short:'Open',run:open}]}];
}

// Use the appointment supplied by the host. A long wait should say how long
// it takes without asking the player to turn four digits into hours.
export function dayWait(a){
    const label=a.label.replace('Wait until Ask the circus about tomorrow’s work','Wait for circus work')
        .replace('Wait until The circus tent opens','Wait for the tent to open');
    if(!(a.duration>=60))return label;
    const rest=a.duration%60;
    return label.replace(/\d+ min$/,Math.floor(a.duration/60)+' h'+(rest?' '+rest+' min':''));
}

export function makeDayPanel({walk,walkButton}){
    const section=el('section'),here=el('div'),routes=el('div'),picker=el('select'),go=el('button'),reason=el('span');
    const round=el('details'),visit=el('details');
    section.dataset.lotmDay='';
    section.tabIndex=-1;
    section.setAttribute('aria-label','Today in Tingen');
    routes.className='lotm-day-route';
    picker.setAttribute('aria-label','Other walks in Tingen');
    go.type='button';go.dataset.dayGo='';
    reason.className='ui-action-reason';
    routes.append(picker,go,reason);
    let view=null,choices=new Map(),updates=[],where=null;
    const quoted=new Set();
    const pickerChoice=()=>{
        const m=choices.get(picker.value);
        go.hidden=!m;
        go.disabled=!m?.eligible;
        put(go,m?'Walk · '+m.minutes+' min':'Walk');
        put(reason,m&&!m.eligible?tidyReasons(m.reasons):'');
        reason.hidden=!reason.textContent;
        go.setAttribute('aria-label',m?'Walk to '+m.destination+' · '+m.minutes+' min':'Choose a walk first');
    };
    picker.onchange=pickerChoice;
    go.onclick=()=>{
        const offer=choices.get(picker.value);
        if(offer?.eligible)walk(offer.id);
    };
    function fillPicker(moves){
        const next=moves.filter(m=>m.destination&&Number.isFinite(m.minutes));
        const old=choices;
        choices=new Map(next.map(m=>[m.id,m]));
        if(old.size!==choices.size||next.some(m=>old.get(m.id)?.destination!==m.destination||old.get(m.id)?.minutes!==m.minutes||old.get(m.id)?.familiar!==m.familiar)){
            const selected=picker.value;
            const first=el('option','Other walks · '+next.length);first.value='';
            picker.replaceChildren(first);
            const familiar=el('optgroup'),other=el('optgroup');
            familiar.label='Familiar places';other.label='Other walks';
            const seen=new Map();
            for(const m of next.sort((a,b)=>a.destination.localeCompare(b.destination)||a.id.localeCompare(b.id))){
                const o=el('option',m.destination+' · '+m.minutes+' min');o.value=m.id;
                const same=seen.get(o.textContent)||[];
                seen.set(o.textContent,same);same.push(o);
                (m.familiar?familiar:other).append(o);
            }
            for(const group of seen.values())if(group.length>1)group.forEach((o,i)=>o.textContent+=' · '+(i+1)+' of '+group.length);
            if(familiar.childNodes.length)picker.append(familiar);
            if(other.childNodes.length)picker.append(other);
            if(choices.has(selected))picker.value=selected;
        }
        if(where!==view.day.at||!choices.has(picker.value))picker.value='';
        where=view.day.at;
        pickerChoice();
        if(next.length)section.append(routes);
    }
    function estimate(parent,minutes){
        const box=el('div');
        box.className='lotm-day-plan';
        parent.append(box);
        let previous='';
        updates.push(now=>{
            const plan=workPlan(now,minutes,minutes?null:view.objectActs);
            const key=JSON.stringify(plan);
            if(previous===key)return;
            previous=key;
            box.replaceChildren();
            box.hidden=!plan||(!plan.closed&&!plan.options.length);
            if(box.hidden)return;
            if(plan.closed){box.textContent=plan.title;return;}
            const arrival=minutes?'Arrive '+dayTime(plan.arrival)+' · ':'';
            const title=now.hired?'Agreed flyer round':'Flyer round';
            box.append(el('div',arrival+title+' · '+plan.pence+' pence'),el('div',plan.title));
            for(const o of plan.options){
                if(!minutes)quoted.add(o.id);
                const row=el('div');
                row.dataset.dayFinish=o.fits?'fits':'late';
                row.append(el('span',o.label),el('span',(o.setup?o.setup+' + ':'')+o.round+' min'),
                    el('span',dayTime(o.finish)),el('span',o.fits?'In time':'Too late'));
                box.append(row);
            }
        });
    }
    function render(v){
        view=v;
        const day=v.day,used=new Set();
        section.replaceChildren();here.replaceChildren();updates=[];quoted.clear();
        if(day.at===day.tent&&!day.paid&&!v.jobs.length)estimate(section,0);
        round.replaceChildren(el('summary','How the round works'));
        visit.replaceChildren(el('summary','About the bakery visit'));
        section.append(here);
        const line=(parent,format)=>{
            const n=el('div');n.className='lotm-day-note';
            parent.append(n);
            updates.push(now=>{const text=format(now);put(n,text);n.hidden=!text;});
        };
        // First-day leads are just public addresses until the player has
        // heard the offer or met Wendy. A completed job retires the estimate.
        const places=day.carried?[day.bakery,day.tent]:[day.tent,day.bakery];
        for(const place of places){
            if(!place||day.at===place)continue;
            const m=v.moves.find(m=>m.to===place&&Number.isFinite(m.minutes));
            if(!m)continue;
            const tent=place===day.tent;
            const box=el('div');box.className='lotm-day-stop';
            used.add(m.id);
            box.append(walkButton(m));
            if(!m.eligible)box.append(el('span',tidyReasons(m.reasons)));
            else if(tent&&day.workKnown&&!day.paid)estimate(box,m.minutes);
            else if(!tent)line(box,bakeryLine);
            section.append(box);
        }
        fillPicker(v.moves.filter(m=>!used.has(m.id)));
        update(v);
        return used;
    }
    function update(v){
        view=v;
        if(v.day)for(const write of updates)write(v.day);
    }
    const focus=()=>{
        section.focus({preventScroll:true});
        section.scrollIntoView({block:'start'});
    };
    function addAction(objects,a,act){
        const bakery=a.id===CIRCUS_NOTICE.visit||a.id===CIRCUS_NOTICE.post;
        const details=bakery?visit:quoted.has(a.id)?round:null;
        (details||objects).append(el('p',actionPreview(a)));
        if(a.id===CIRCUS_NOTICE.post&&view.day.carried)objects.append(el('p','One notice in your bag. No extra pay.'));
        // Keep the full visit and its exact reason available. When both
        // choices are blocked, the paper is the time-sensitive decision.
        const later=a.id===CIRCUS_NOTICE.visit&&!a.eligible&&view.day.carried&&view.objectActs.some(o=>o.id===CIRCUS_NOTICE.post&&!o.eligible);
        (later?visit:details===round&&!a.eligible?round:objects).append(act);
    }
    function finishActions(objects){
        for(const details of [round,visit])if(details.childNodes.length>1)objects.append(details);
    }
    return {section,here,render,update,focus,addAction,finishActions};
}
