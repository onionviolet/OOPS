import {setStructuredCenterPlace} from './center_modes.js';
import {getDisplaySetting,subscribeDisplaySettings} from './display_settings.js';
import {registerWorkspaceModule, workspaceOwns, unregisterWorkspaceModule, expandWorkspaceModule} from './workspace_layout.js';
import {setText} from './dom_sync.js';
import {registerOwnedWorkPanel} from './adventure_notebook.js';
import {registerWorkTarget} from './ui/status_line.js';
import {registerReady} from './ready_rows.js';
import {nextLinks} from './ui/next_steps.js';
import {verbOf} from './ui/action_verbs.js';
import {registerBoxTab} from './ui/box_tabs.js';
import {readPort} from './ui_ports.js';
import {riGuTabModel,renderRiGuTab} from './ri_gu_tab.js';
import {formatDuration} from './number_format.js';
import {renderFigure} from './ui/figure.js';
import {mothPrompt,renderGuHouse} from './ui/gu_house_view.js';
import {assessmentId,drillMove,pupilResult} from './read_models/hp_pupil.js';
import {createPupilStudy,registerPupilClock} from './ui/hp_pupil.js';
import {createBookCraftControls} from './ui/book_craft_controls.js';
import {kitElement} from './ui/kit.js';
import {RACK_DRILL} from './hp_rack_drill.js';
import {jobRecord,recordMark,recordsSince,plainLabel,doneLabel,stoppedWords} from './job_records.js';
import {shortNames,costChips,alsoTakes,lateWords} from './ui/cost_chips.js';
import {tellStory,tellDeed,tellLine,storyOf} from './ui/stage/happenings.js';
const NO_REASON='The required knowledge, means or circumstances are missing.';
// What finished work came to, once or as a batch. `done` holds the finished jobs' own records (job_records.js); every number here is
// read from them, so pay that lands in the same hour from somewhere else, or a job that never finished, cannot slip in.
const resultOf=(work,view,done,note,last,total='')=>pupilResult(view,work.id,done.length)||(done.length>1?batchResult(work,view,done,note,last):`Done: ${doneLabel(done[0],work.label)}.${lateWords(done[0]?.late||[],view.itemNames,work.label,note)}${total}${note?' '+note:''}`);
const goods=r=>r.kind==='item'||r.kind==='coins';
const change=(names,rows)=>{
    const net=new Map();for(const {id,amount} of rows)if(names[id])net.set(id,(net.get(id)||0)+amount);
    return Object.keys(names).filter(id=>net.get(id)).map(id=>`${names[id]} ${net.get(id)>0?'+':'−'}${Math.abs(net.get(id))}`).join(', ');
};
function batchResult(batch,view,done,note,last){
    const lines=[`Done: ${batch.label}. Completed ${done.length} times in ${formatDuration(done.reduce((n,r)=>n+r.minutes,0))}.`];
    const spent=new Map();
    for(const r of done)for(const {kind,label,amount} of r.spent)if(kind==='vital'||kind==='energy')spent.set(label,(spent.get(label)||0)+amount);
    if(spent.size)lines.push('You spent '+[...spent].map(([label,n])=>`${n} ${label}`).join(', ')+'.');
    const changes=change(view.itemNames,done.flatMap(r=>[...r.spent.filter(goods).map(x=>({id:x.id,amount:-x.amount})),...r.gained.filter(goods)]));
    if(changes)lines.push(changes+'.');
    if(note)lines.push(last?'Last result: '+note:note);
    return lines.join(' ');
}
// What reached the player on its own clock while the work ran, each on a line of its own.
const besides=(view,mark)=>recordsSince(mark).filter(r=>r.kind==='event').map(r=>{const text=change(view.itemNames,r.gained);return text?`\n${r.label}: ${text}.`:'';}).join('');

// The host supplies an observer-safe projection. This panel never reads pack
// definitions. Explicit session repeats dispatch through normal host commands.
// Optional `changed()` returns the host's cheap change token (an array compared
// element by element); the 250 ms poll then reads only after it moves. Without
// it the poll reads every time, as before.
export function createStructuredPackPanel({read,command,changed,localActions=null}) {
    const NOT_YET_SHOWN=3,NEXT_SHUT=1;
    // G16: when the life's own text says nothing about an act, the panel still names what just happened.
    // G16: an instant act whose outcome the life writes as a note (a status row read from knowledge) shows that note, so a drawn outcome is read
    // where it happened rather than folded under Details. Only note rows count; a changed count or meter is not an outcome.
    // `said` is what the job itself wrote: a note that something else left in the meantime is not this act's outcome.
    const changedNote=(beforeStatus,after,said=null)=>after.status.filter(r=>r.note&&r.value&&(!said||said.includes(r.value))&&!beforeStatus.some(b=>b.note&&b.label===r.label&&b.value===r.value)).map(r=>r.value).join(' ');
    const resultLine=(actual,before,after,beforeStatus=[],mark=recordMark())=>{const label=before?.label||'';
        if(after.pupil&&actual.type==='adopt-extension'&&actual.id===assessmentId&&
            after.actions.some(a=>a.id===assessmentId+'.assessment'))return 'Mara can now assess your work. Signing up used no supplies.';
        if(after.pupil?.drill&&actual.type==='adopt-extension'&&actual.id===RACK_DRILL)
            return 'The drill is ready. You can withdraw during a move to get your items back.';
        if(actual.type==='cancel'){
            const move=drillMove(before?.commandId);
            return move?'Withdrew. '+move.returned:'Stopped. '+(stoppedWords(jobRecord(actual.jobId))||'The work is set down where it was.');
        }
        const job=after.jobs.find(j=>j.commandId===actual.id);
        if(job)return `Started: ${label||job.label}. ${formatDuration(job.remaining)} to go.`;
        if(actual.type==='action'&&before){
            const done=recordsSince(mark).findLast(r=>r.commandId===actual.id&&r.status==='completed');
            if(done)return resultOf({id:actual.id,label},after,[done],done.note||after.actions.find(a=>a.id===actual.id)?.last||changedNote(beforeStatus,after,done.said));
            const note=changedNote(beforeStatus,after);
            if(note)return `Done: ${label}. ${note}`;
        }
        return label?`Chosen: ${label}.`:'Done.';};
    const panel=document.createElement('details');panel.id='structured_pack_panel';panel.open=true;
    const summary=document.createElement('summary');summary.textContent='Your beginning';panel.append(summary);
    // AR17: a shared fight panel (tempo openers) renders in the encounter slot; the body re-renders, the slot does not.
    const body=document.createElement('div'),encounterSlot=document.createElement('div');encounterSlot.dataset.sharedSlot='encounter';panel.append(body);body.append(encounterSlot);let signature,notice='',repetition=null,noticeError=false,timed=null;
    const node=(tag,parent)=>{const n=kitElement(tag);parent.append(n);return n;};
    // UIC278: the story block (the next steps and the shut ones after them) is one node another owner may place elsewhere on Here;
    // the panel keeps rendering into it and reorders it only while it is still in the panel body.
    const story=document.createElement('section');story.dataset.hereStory='';story.className='life-story';
    const live={info:node('section',body),steps:node('section',story)},work=node('section',body);body.append(story);live.plans=node('section',body);live.renewal=node('section',body);const actions=node('section',body),message=node('p',body);
    let study;
    const craft=createBookCraftControls(request=>{
        if(lastView?.pupil){notice='';noticeError=false;}
        return command(request);
    });
    body.insertBefore(craft.element,message);
    // OPN2/OPN4: actions that cannot run yet wait in one closed list, each with its reason, so the opening lists what you can do now.
    const notYet=document.createElement('details'),notYetSummary=node('summary',notYet),notYetList=node('div',notYet);notYet.className='action-legibility__not-yet';notYet.hidden=true;
    const shop=kitElement('details'),shopSummary=node('summary',shop),shopList=node('div',shop);shop.className='action-legibility__not-yet story-shopping';
    const actionRows=new Map(),jobRows=new Map(),sectionRows={};let statusOpen=false;
    const visitNote=document.createElement('p');visitNote.dataset.gu='visit-note';visitNote.setAttribute('role','status');
    const trim=(cache,ids)=>{
        for(const [id,row]of cache)if(!ids.has(id)){
            if(row.card.contains(document.activeElement)){
                // A timed choice can disappear while being read. Return to
                // its enclosing disclosure without activating a replacement.
                const here=row.card.closest?.('details')?.querySelector?.(':scope > summary');
                (here||summary).focus?.();
            }
            row.card.remove();
            cache.delete(id);
        }
    };
    // A charge made by a special rule shows only in a rehearsal, and an act out of reach (another job is running) has none. Keep what the last one found.
    const priceSeen=new Map(),priced=a=>{const takes=a.takes||[],had=priceSeen.get(a.id);if(a.measured){priceSeen.set(a.id,takes);return takes;}return had?[...takes.filter(t=>t.use!=='some'||!had.some(h=>h.kind===t.kind&&h.id===t.id)),...had.filter(h=>!takes.some(t=>t.kind===h.kind&&t.id===h.id&&t.use!=='some'))]:takes;};
    const projected=()=>{const v=read();return {
        expeditions:(v.expeditions||[]).map(s=>({id:s.id,label:s.label,phase:s.phase,injury:s.injury})),available:!!v.available,active:!!v.active,title:v.title,place:v.place,description:v.description,
        people:(v.people||[]).map(p=>({name:p.name,details:p.details||[]})),present:v.present||[],
        status:(v.status||[]).map(s=>({label:s.label,value:s.value,note:!!s.note})),ladders:v.ladders||[],house:v.house||null,craft:v.craft??null,pupil:v.pupil??null,
        actions:(v.actions||[]).map(a=>({id:a.id,label:a.label,description:a.description,eligible:!!a.eligible,reasons:a.reasons||[],duration:a.duration||0,costs:a.costs||[],takes:priced(a),itemInputs:a.itemInputs||[],completed:a.completed||0,repeatable:!!a.repeatable,queueRepeatable:a.queueRepeatable==null?!!a.repeatable:!!a.queueRepeatable,once:!!a.once,runs:Number.isFinite(a.runs)?a.runs:null,verb:a.verb||null,last:a.last||''})),
        stonePieces:v.stonePieces||[],completions:v.completions,stock:v.stock||{},itemNames:v.itemNames||{},loading:v.loading,
        jobs:(v.jobs||[]).map(j=>({id:j.id,commandId:j.commandId,label:j.label,effort:j.effort||[],remaining:j.remaining,duration:j.duration||0,cancellable:!!j.cancellable})),
        extensions:v.extensions||[],choices:v.choices||[],defaultTitle:v.defaultTitle||v.title,selectedBeginning:v.selectedBeginning||'',beginningHash:v.beginningHash||'',arrival:v.arrival||null,pauseReason:v.pauseReason||'',beginLabel:v.beginLabel,renewal:v.renewal?{visible:!!v.renewal.visible,eligible:!!v.renewal.eligible,label:v.renewal.label,description:v.renewal.description,lost:v.renewal.lost,retain:v.renewal.retain,reward:v.renewal.reward,reasons:v.renewal.reasons,mastery:v.renewal.mastery,reserve:v.renewal.reserve,masteryThreshold:v.renewal.masteryThreshold,next:v.renewal.next}:null,canWrite:!!v.canWrite,error:v.error};};
    const button=(label,data,request,disabled)=>{
        const b=document.createElement('button');b.type='button';b.textContent=label;Object.assign(b.dataset,data);b.disabled=disabled;
        b.onclick=()=>run(request);return b;
    };
    // One way an act runs, from its button or from the hub on Here (PS57): the command, the result line, the repeat plan.
    const run=request=>{
            const inStudy=lastView?.pupil&&body.contains(document.activeElement);
            // The job under way outlives the plan to repeat it, so it is still watched until it settles.
            timed=repetition||timed;repetition=null;
            if(request.type==='stop-repeat'){notice='Further repetitions stopped. Current work is unchanged.';render(true);return;}
            const actual={...request};delete actual.times;
            const prior=projected(),before=actual.type==='cancel'?prior.jobs.find(j=>j.id===actual.jobId):prior.actions.find(a=>a.id===actual.id);
            // Row, Here and stale repeat requests share this dispatch boundary.
            // Redoing the ordinary action later remains available.
            const times=before?.queueRepeatable?(request.times||1):1;
            const mark=recordMark();
            try{command(actual);noticeError=false;const after=projected();notice=resultLine(actual,before,after,prior.status,mark);
                const job=actual.type==='action'&&after.jobs.find(j=>j.commandId===actual.id);
                if(actual.type==='cancel'&&timed?.jobs.at(-1).id===actual.jobId){const done=settledLine(timed,after);if(done)notice=done;timed=null;}
                const settled=recordsSince(mark).findLast(r=>r.commandId===actual.id);tellDeed({label:settled?doneLabel(settled,before?.label):before?.label||'',text:notice});
                if(job){const plan={id:actual.id,label:before?.label||job.label,jobs:[{id:job.id,minutes:job.remaining}],planned:times,remaining:times-1,status:prior.status,mark};
                    if(times>1){repetition={...plan,label:plainLabel(plan.label)};timed=null;}else timed=plan;}
            }catch{noticeError=true;notice=projected().error||'The action could not be saved.';}render(true);
            if(inStudy && lastView?.pupil){
                const job=lastView.jobs.find(j=>j.commandId===request.id);
                if(job)jobRows.get(job.id)?.text.focus();
                else if(!message.hidden && (!body.contains(document.activeElement) || document.activeElement?.disabled))message.focus();
            }
    };
    let token=null;
    const moved=()=>{if(!changed)return true;const next=changed();const same=token&&next.length===token.length&&next.every((v,i)=>Object.is(v,token[i]));token=next;return !same;};
    // What the plan's finished jobs came to, from their own records, or '' when none finished. A repeat cut short says how far it got.
    function settledLine(plan,view,why=''){
        const done=plan.jobs.map(j=>({...jobRecord(j.id),minutes:j.minutes})).filter(r=>r.status==='completed'),end=done.at(-1);if(!end)return '';
        const drawn=end.note||view.actions.find(a=>a.id===plan.id)?.last,last=jobRecord(plan.jobs.at(-1).id);
        // The save has a lifetime counter but no session repeat plan.
        const total=plan.restored&&end.completed>1?` Completed ${end.completed} times in total.`:'';
        const short=plan.planned>1&&(why||last&&last.status!=='completed');
        return resultOf(plan,view,done,drawn||changedNote(plan.status,view,end.said),drawn,total)
            +(short?` Stopped after ${done.length} of ${plan.planned}.${why&&why!==NO_REASON?' '+why:''}`:'')+besides(view,plan.mark);
    }
    function render(force=false) {
        if(changed)token=changed();
        const host=document.getElementById('location_actions_div');if(host&&!workspaceOwns(panel)&&panel.parentElement!==host)host.append(panel);
        const restoring=!lastView?.active||lastView.loading;
        const view=projected();setStructuredCenterPlace(view.active?view.place:null);lastView=view;tellStory(storyOf(view));
        craft.render(view.craft,view.canWrite);
        // A saved job survives reload. Only the current session can schedule more repeats.
        if(!timed&&!repetition){
            const job=view.jobs.find(j=>restoring || (view.pupil?.drill&&drillMove(j.commandId)));
            if(job?.commandId)timed={id:job.commandId,label:job.label,jobs:[{id:job.id,minutes:job.remaining}],planned:1,remaining:0,restored:restoring,status:view.status,mark:recordMark()};
        }
        if(repetition&&(!view.canWrite||view.error)){notice='Repeated work stopped. '+(view.error||'Restore saving before continuing.');repetition=null;}
        if(repetition&&!view.jobs.some(j=>j.id===repetition.jobs.at(-1).id)){
            const a=view.actions.find(a=>a.id===repetition.id),ended=jobRecord(repetition.jobs.at(-1).id);
            if(!view.canWrite||view.error||!a?.eligible||!a.queueRepeatable||ended?.status!=='completed'){
                const plan=repetition;repetition=null;
                const why=view.error||a?.reasons?.join(' ')||'The work is no longer available.';
                // Say what did get done before saying why the rest will not run: which one it stopped at, and the reason only when it says something.
                const done=view.error?'':settledLine(plan,view,why);
                notice=done||'Repeated work stopped. '+why;
                if(done)tellDeed({label:plan.label,text:notice});
            }else{
                const pending=repetition;repetition=null;
                try{command({type:'action',id:pending.id});const fresh=projected(),job=fresh.jobs.find(j=>j.commandId===pending.id);
                    pending.remaining--;if(job)pending.jobs.push({id:job.id,minutes:job.remaining});
                    if(job&&pending.remaining>0)repetition=pending;
                    else if(job)timed=pending;
                    notice=resultLine({type:'action',id:pending.id},a,fresh,view.status);
                }catch{noticeError=true;notice=projected().error||'Repeated work could not be saved.';repetition=null;}
                return render(true);
            }
        }
        // G16 for timed acts: when the work the player started settles, its notice turns from "to go" to what came of it (the life's note).
        if(timed&&!repetition&&!view.jobs.some(j=>j.id===timed.jobs.at(-1).id)){
            const move=view.pupil?.drill && drillMove(timed.id),ended=jobRecord(timed.jobs.at(-1).id);
            const line=settledLine(timed,view) || (move?'Move stopped. '+move.returned
                :ended?.status==='stopped'?`Stopped before it finished: ${plainLabel(timed.label)}. ${stoppedWords(ended)}`.trim():'');
            if(line){notice=line;tellDeed({label:ended?doneLabel(ended,timed.label):timed.label,text:notice});}
            timed=null;
        }
        const next=JSON.stringify({view,repetition,notice});if(!force&&signature===next)return;signature=next;
        const focused=document.activeElement,focusKey=focused&&body.contains(focused)?Object.entries(focused.dataset||{}).find(([key])=>key.startsWith('structured')):null;
        const leavingJob=view.pupil && [...jobRows.values()].some(row=>row.card.contains(focused));
        panel.hidden=!view.available&&!view.active;
        if(view.active && view.pupil && !study)study=createPupilStudy(run);
        const pupil=view.active && view.pupil ? study.update(view) : null;
        // Use the one working editor at the object it changes. Other lives
        // still host it in the Beginning workspace, outside the school desk.
        const bench=pupil?.repairBench || body;
        if(craft.element.parentElement!==bench)bench.append(craft.element);
        if(!pupil && study?.element.parentElement){
            study.element.remove();
            body.append(message);
            delete body.dataset.pupil;
        }
        // Prose, plans and renewal build detached; a live section is replaced only
        // when its own rows (text, controls, disabled state) differ from last time.
        const info=document.createElement('section'),steps=document.createElement('section'),plans=document.createElement('section'),renewal=document.createElement('section');
        const rows=new Map([[info,[]],[steps,[]],[plans,[]],[renewal,[]]]);
        const p=(text,parent=info)=>{if(text==null||text==='')return;const n=node('p',parent);n.textContent=String(text);rows.get(parent).push(['p',n.textContent]);return n;};
        const add=(parent,label,data,request,disabled)=>{parent.append(button(label,data,request,disabled));rows.get(parent).push(['b',label,data,request,disabled]);};
        const ladderBlock=(parent,ladder)=>{const fig=node('div',parent),words=node('details',parent);fig.dataset.structuredLadder='';words.dataset.structuredLadderText='';
            const {text}=renderFigure(fig,ladder.spec,{idPrefix:'structured-ladder-'+ladder.id});
            words.append(Object.assign(document.createElement('summary'),{textContent:'Read the ladder as text'}),Object.assign(document.createElement('pre'),{textContent:text,className:'fig-text'}));
            rows.get(parent).push(['ladder',text]);};
        live.info.hidden=live.steps.hidden=work.hidden=live.plans.hidden=live.renewal.hidden=actions.hidden=!(view.available||view.active);
        if(view.available||view.active){
            p(view.arrival?.label||view.title);if(!view.arrival)p(view.description);
            if(!view.active){
                if(view.choices.length){
                    p('Choose a life to preview it. Begin in Village when you are free.');
                    const label=node('label',info);label.textContent='Optional world and life ';
                    const select=node('select',label);select.dataset.structuredChoice='life';select.setAttribute('aria-label','Optional world and life');select.disabled=!view.canWrite;
                    for(const choice of [{packId:'',label:view.defaultTitle},...view.choices]){const option=node('option',select);option.value=choice.packId;option.textContent=choice.label;}
                    select.value=view.selectedBeginning;
                    select.onchange=()=>{try{command(select.value?{type:'select-beginning',packId:select.value}:{type:'cancel-beginning'});notice='';noticeError=false;}catch{noticeError=true;notice=projected().error||'This beginning is unavailable.';}render(true);};
                    rows.get(info).push(['choices',view.choices,view.selectedBeginning,view.canWrite]);
                }
                add(info,view.arrival?'Confirm arrival':view.beginLabel||(view.choices.length?'Begin '+view.defaultTitle:'Begin'),{structuredBegin:'begin'},{type:'begin',...(view.selectedBeginning?{packId:view.selectedBeginning,contentHash:view.beginningHash}:{})},!view.canWrite);
                if(view.arrival){
                    add(info,'Cancel life choice',{structuredChoiceCancel:'cancel'},{type:'cancel-beginning'},!view.canWrite);
                    p(view.arrival.arrival);p(view.arrival.means);
                    p('Carried cargo, equipment and Frontier coins stay yours, unchanged. Local supplies arrive once; local units do not convert Frontier coins.');
                }
            }
            else {
                p(view.place);
                for(const site of view.expeditions)p(`${site.label}: ${site.phase}${site.injury>0?' · treatment needed':''}`);
                // OPN2: one line says a thing once. A detail already shown as a status row, or by an earlier person, is not repeated.
                const said=new Set(view.status.map(r=>String(r.value)));
                for(const person of view.people){p(person.name);for(const detail of person.details){if(said.has(String(detail)))continue;said.add(String(detail));p(detail);}}
                // OPN2: status bookkeeping (means, access, timetable, food lots) folds behind "Details"; the choice survives re-renders.
                if(view.status.length){const more=node('details',info);more.className='structured-status-details';more.open=statusOpen;more.ontoggle=()=>{statusOpen=more.open;};
                    node('summary',more).textContent='Details';
                    for(const row of view.status){const n=node('p',more);n.textContent=`${row.label}: ${row.value}`;}
                    rows.get(info).push(['status',view.status.map(r=>[r.label,r.value])]);}
                // D4: with a Skills box on the page the Gu house (aperture and each Gu's meals) is the Skills box's Gu tab; without one it stays here.
                if(view.house){if(releaseGuTab){const k=JSON.stringify(view.house);if(k!==guKey){guKey=k;guTab.replaceChildren();renderGuHouse(guTab,view.house);}}else renderGuHouse(info,view.house);rows.get(info).push(['house',view.house]);}
                for(const l of view.ladders)ladderBlock(info,l);
                // G15: every continuation you can take now, then only the next one that is still shut.
                let shut=0;for(const e of view.extensions){
                    if(e===pupil?.offer || e===pupil?.drillOffer)continue;
                    if(!e.eligible&&shut++>=NEXT_SHUT)continue;
                    p(e.description,steps);for(const reason of e.reasons)p(reason,steps);
                    const label=/^choose\b/i.test(e.label)?e.label:'Choose '+e.label;
                    add(steps,label,{structuredExtension:e.id},{type:'adopt-extension',id:e.id,revision:e.revision,contentHash:e.contentHash},!view.canWrite||!e.eligible);
                }
                if(view.stonePieces?.length){
                    const label=node('label',steps);label.textContent='Stone to draw from';
                    const select=node('select',label);select.setAttribute('aria-label','Stone to draw from');select.dataset.structuredStoneSelect='';select.disabled=!view.canWrite||view.jobs.length>0;
                    for(const piece of view.stonePieces){const option=node('option',select);option.value=piece.key;option.textContent=piece.label;option.selected=piece.selected;}
                    select.onchange=()=>run({type:'ri-stone-select',key:select.value});
                    rows.get(steps).push(['stone-select',view.stonePieces,select.disabled]);
                }
                for(const job of view.jobs){
                    let row=jobRows.get(job.id);
                    if(!row){const card=node('section',work);card.className='action-legibility__card action-legibility__work';card.dataset.structuredJob=job.id;
                        const text=node('p',card),progress=node('progress',card),cancel=button('Cancel '+job.label,{structuredCancel:job.id},{type:'cancel',jobId:job.id},false);text.tabIndex=-1;card.append(cancel);row={card,text,progress,cancel};jobRows.set(job.id,row);}
                    const move=drillMove(job.commandId);
                    const pause=view.pauseReason?view.pauseReason+' ':!view.canWrite?'Paused until saving is restored. ':'';
                    setText(row.text,move?`${job.label} · ${pause}${formatDuration(job.remaining)} left. ${move.held}. If you withdraw · ${move.returned}`:
                        `${job.label} · ${pause||'Running. '}${job.remaining} played minutes remaining.`);
                    row.progress.hidden=!(job.duration>0);row.progress.max=job.duration;row.progress.value=Math.max(0,Math.min(job.duration,job.duration-job.remaining));row.progress.setAttribute?.('aria-label',job.label+' progress');
                    setText(row.cancel,move?'Withdraw':'Cancel '+job.label);row.cancel.hidden=!job.cancellable;row.cancel.disabled=!view.canWrite;
                }
                if(repetition){p(`${repetition.label}: ${repetition.remaining} further repetitions planned. Each rechecks inputs; closing this page stops the plan.`,plans);
                    add(plans,'Stop repeated work',{structuredRepeat:'stop'},{type:'stop-repeat'},false);}
                if(view.renewal?.visible){
                    p(view.renewal.label,renewal);p(view.renewal.description,renewal);
                    for(const text of view.renewal.lost||[])p(text,renewal);
                    for(const text of view.renewal.retain||[])p(text,renewal);p(view.renewal.reward,renewal);
                    if(Number.isFinite(view.renewal.mastery)&&view.renewal.next){p(`Method mastery: ${view.renewal.mastery} now (needs ${view.renewal.masteryThreshold}), ${view.renewal.next.mastery} after renewal`,renewal);p(`Training reserve: ${view.renewal.reserve} now, ${view.renewal.next.reserve} after renewal`,renewal);}
                    for(const reason of view.renewal.reasons||[])p(reason,renewal);
                    add(renewal,'Accept renewal',{structuredRenewal:'accept'},{type:'renewal'},!view.canWrite||!view.renewal.eligible);
                }
                // PS304: two acts that share a stored name (the two brewing methods; the name is in the content hash) are told apart on the row's quote line by what each does.
                const short=getDisplaySetting('panel.feel.story')==='short';if(body.dataset.storyRows!==(short?'short':'full')){body.dataset.storyRows=short?'short':'full';for(const row of actionRows.values()){row.chips='';row.quote.replaceChildren();}for(const a of view.actions){const card=actionRows.get(a.id)?.card;if(card&&[actions,shopList].includes(card.parentNode))actions.append(card);}}
                const seen=new Set(),same=new Set();for(const a of view.actions){if(seen.has(a.label))same.add(a.label);seen.add(a.label);}
                const names=shortNames(view.actions.flatMap(a=>a.takes.map(t=>t.label)));
                const visit=mothPrompt(view.house?.cooperation,view.actions);
                if(!visit)visitNote.remove();
                for(const action of view.actions){
                    let row=actionRows.get(action.id);
                    if(!row){const card=node('section',actions);card.className='action-legibility__card';card.dataset.structuredRow=action.id;
                        // OPN2: the quote (what it is, the clock, the inputs) folds behind "Details"; the locked reason stays in view (UIV1).
                        const heading=node('h4',card),more=node('details',card),summary=node('summary',more);summary.textContent='Details';more.className='action-legibility__details';
                        const description=node('p',more),state=node('p',more),duration=node('p',more),costs=node('p',more),blockers=node('p',card);
                        const act=button(action.label,{structuredAction:action.id},{type:'action',id:action.id},false),repeatRequest={type:'action',id:action.id,times:3},repeat=button('',{structuredRepeat:action.id},repeatRequest,false),quote=node('small',card);quote.className='action-legibility__quote';card.append(act,quote,repeat,blockers,more); // the button leads; the reason and the folded quote follow
                        row={card,heading,description,state,duration,costs,blockers,act,repeat,repeatRequest,quote,summary};actionRows.set(action.id,row);}
                    // UIC191: one row per thing (UR158). The heading only repeated the button's words, so the button is the row's name;
                    // the clock and the inputs sit beside the button, one step away, as upstream's plain rows do (UIC130 human time).
                    setText(row.heading,action.label);row.heading.hidden=true;setText(row.description,action.description||'');
                    const lesson=pupil?.row(action.id);
                    if(pupil){
                        setText(row.summary,lesson?'More':'Details');
                        row.summary.setAttribute('aria-label',(lesson?'More about ':'Details for ')+(lesson?.label||action.label));
                    }
                    const also=alsoTakes(action,names);
                    if(short&&!lesson)costChips(row,action,same.has(action.label),names);else setText(row.quote,lesson?.detail || `${same.has(action.label)&&action.description?action.description+' · ':''}${action.duration>0?formatDuration(action.duration):'At once'}${action.costs.length?' · needs '+action.costs.join(', '):''}${also?' · '+also:''}`);
                    const pending=view.jobs.find(j=>j.commandId===action.id);setText(row.state,pending?(view.pauseReason?view.pauseReason+' ':!view.canWrite?'Paused. ':'Running. ')+formatDuration(pending.remaining)+' to go.':action.completed>0?'Settled completions: '+action.completed+'.':action.eligible?'Available.':'Unavailable.');
                    setText(row.duration,'Takes '+(action.duration>0?`${formatDuration(action.duration)}.`:'no time.'));
                    const later=alsoTakes(action,names,true);setText(row.costs,[...(action.costs.length||!later?['Inputs: '+(action.costs.join(', ')||'None quoted')+'.']:[]),...(later?[later[0].toUpperCase()+later.slice(1)+'.']:[])].join(' '));
                    setText(row.blockers,lesson?.gap || action.reasons.join(' '));row.blockers.hidden=!action.reasons.length||!!lesson?.shared;row.blockers.dataset.themeState='warning';
                    // During one school job the active work row explains the
                    // wait. Keep individual reasons available through More.
                    const details=row.summary.parentElement;
                    if(lesson && view.jobs.length){
                        if(row.blockers.parentElement!==details)details.append(row.blockers);
                    }else if(row.blockers.parentElement===details)row.card.insertBefore(row.blockers,details);
                    // PS103: the shared status word on the row, as in Ready now and Crafting: ready, near (a reason to fetch), blocked.
                    row.card.dataset.uiState=action.eligible&&view.canWrite?'ready':action.reasons.length&&(action.repeatable||action.completed>0&&!action.once)?'near':'blocked';
                    for(const [key,n]of [['duration',row.duration],['costs',row.costs],['blockers',row.blockers]])n.id='structured-'+encodeURIComponent(action.id)+'-'+key;
                    row.act.setAttribute?.('aria-describedby',[row.duration.id,row.costs.id,...(action.reasons.length?[row.blockers.id]:[])].join(' '));
                    setText(row.act,lesson?.label || action.label);row.act.disabled=!view.canWrite||!action.eligible;
                    // A repeat offer never promises more runs than the inputs in hand cover; below two runs there is nothing to repeat.
                    const times=Math.min(3,action.runs??3);row.repeatRequest.times=times;setText(row.repeat,`Repeat ×${times}`);const repeatSays=`Repeat ${action.label} ${times} times`;if(row.repeat.title!==repeatSays){row.repeat.title=repeatSays;row.repeat.setAttribute?.('aria-label',repeatSays);} // PS11: the act's name is on its own button; the repeat says only how many
                    row.repeat.hidden=!action.queueRepeatable||times<2;row.repeat.disabled=row.act.disabled;
                    // A blocked repeat gives the act's own reason to the shared disabled-reason note, not its name (title), which it would print as a line.
                    const explained=lesson && row.repeat.disabled && !row.repeat.hidden && !row.blockers.hidden;
                    const repeatWhy=explained?row.blockers.textContent:row.repeat.disabled?(action.reasons[0]||'Not available now.'):'';
                    if(explained)row.repeat.setAttribute?.('aria-describedby',row.blockers.id);
                    else if(lesson && row.repeat.getAttribute?.('aria-describedby')===row.blockers.id)row.repeat.removeAttribute?.('aria-describedby');
                    if((row.repeat.dataset.disabledReason||'')!==repeatWhy){if(repeatWhy)row.repeat.dataset.disabledReason=repeatWhy;else delete row.repeat.dataset.disabledReason;}
                    // PS304: an act that cannot run yet, ordinary or story, folds into the one "Not yet" line with its reason; only story steps are capped (G15).
                    row.done=action.once&&action.completed>0&&!action.eligible&&!pending; // a finished one-off is history, not a thing not yet possible
                    const home=lesson?.home || (action.eligible||pending?short&&!pupil&&!pending&&/^(Buy|Sell)\b/.test(action.label)?shopList:actions:notYetList);
                    if(home!==notYetList)row.card.hidden=!!(pupil && pending);
                    if(home!==notYetList&&row.card.title)row.card.title='';
                    if(row.card.parentNode!==home){const had=row.card.contains(document.activeElement);home.append(row.card);if(had)row.act.focus?.();}
                    if(visit?.id===action.id){
                        if(visitNote.parentElement!==row.card)row.card.prepend(visitNote);
                        setText(visitNote,visit.text);
                    }
                }
            }
        }
        for(const [key,fresh] of [['info',info],['steps',steps],['plans',plans],['renewal',renewal]]){const sig=JSON.stringify(rows.get(fresh));if(sectionRows[key]!==sig){sectionRows[key]=sig;live[key].replaceChildren(...fresh.children);}}
        // G10: once a life is under way, what you can do now comes before the opening's account of how it began.
        // A life whose only move is the next story step has nothing else to lead with, so that step comes first.
        if(pupil){
            body.dataset.pupil='';
            message.tabIndex=-1;
            pupil.order(actionRows);
            const order=[work,live.plans,message,study.element,actions,story].filter(n=>n!==story||story.parentElement===body);
            if(order.some((n,i)=>body.children[i]!==n))for(const n of [...order].reverse())body.prepend(n);
        }else if(view.active&&(view.actions.some(a=>a.completed>0)||view.extensions.some(e=>e.eligible))){
            const doNow=view.actions.some(a=>a.eligible)||view.jobs.length>0,want=(doNow?[work,actions,story]:[story,work,actions]).filter(n=>n!==story||story.parentElement===body);
            if(want.some((n,k)=>body.children[k]!==n))for(const n of [...want].reverse())body.prepend(n);}
        trim(actionRows,new Set(view.active?view.actions.map(a=>a.id):[]));
        // One line each: what can be bought waits behind one row, after everything there is to do.
        {const n=shopList.children.length;if(!n)shop.remove();else{if(actions.lastChild!==shop)actions.append(shop);setText(shopSummary,`Shopping (${n})`);}}
        // G15: the closed list shows the next few steps, not the whole road ahead; later ones appear as these open.
        {const dial=getDisplaySetting('panel.look.notYet')??'folded',held=[...actionRows.values()].filter(r=>r.card.parentElement===notYetList);let shown=0;
            for(const r of held){const hide=r.done||r.card.dataset.uiState==='blocked'&&shown++>=NOT_YET_SHOWN;if(r.card.hidden!==hide)r.card.hidden=hide;r.card.title=r.blockers.textContent||'';}
            const open=held.filter(r=>!r.card.hidden),n=open.length;notYet.hidden=!n||dial==='hidden';if(notYet.dataset.dial!==dial){notYet.dataset.dial=dial;notYet.open=dial==='open';}
            setText(notYetSummary,`Not yet (${n})`);notYetSummary.title=open.map(r=>`${r.act.textContent}: ${r.blockers.textContent}`).join('\n');if(notYet.parentElement!==story||story.lastChild!==notYet)story.append(notYet);story.hidden=live.steps.hidden&&notYet.hidden||!live.steps.childElementCount&&notYet.hidden;}
trim(jobRows,new Set(view.active?view.jobs.map(j=>j.id):[]));
        // PS55: a result line ends with "Next:" links to the ready or near rows that use what it names (next_steps.js reads the same rows as the hub),
        // and only on a Done line, once the gain is in hand rather than while it runs.
        const said=view.error||notice;if(message.dataset.said!==said){message.dataset.said=said;message.textContent=said;tellLine(said,!!view.error||noticeError);const next=!view.error&&!noticeError&&/^Done: /.test(said||'')?nextLinks(said):null;if(next)message.append(next);}message.hidden=!said||!!(pupil&&view.jobs.length&&!view.error&&!noticeError);
        message.dataset.themeState=view.error||noticeError?'error':'status';message.setAttribute('role',view.error||noticeError?'alert':'status');
        if(focusKey){const find=node=>node.dataset?.[focusKey[0]]===focusKey[1]?node:[...node.children].map(find).find(Boolean);find(body)?.focus();}
        if(leavingJob && !view.jobs.length && !message.hidden)message.focus();
    }
    // PS57: a life's day actions are rows in the hub on Here ("Ready now"), from the panel's own last read: what can be done now
    // runs from there exactly as its button does, and an ordinary act that is blocked shows as near with its reason. This replaces
    // the "Your day" block that sat on Here while the panel was out of view (G10, UIC196). Shut story steps stay in the panel.
    let lastView=null;
    const releasePupilClock=registerPupilClock(()=>lastView);
    const uses=costs=>costs.map(c=>c.replace(/^Entrust /,'').replace(/ (for this work|to recipient)$/,'').replace(/^\d+(\.\d+)?\s*(× )?/,'').trim()).filter(Boolean);
    const guTab=document.createElement('section');guTab.className='gu-tab-page';let guKey='';
    const releaseGuTab=document.getElementById?.('skills_and_stances_content_div')?registerBoxTab({box:'skills',id:'gu',label:'Gu',node:guTab,when:()=>{
        // The Gu-keeper life draws its house here from render(); Fang Yuan's Gu come from his day facts (ri_gu_tab.js), redrawn on change.
        if(lastView?.active&&lastView?.house)return true;
        const m=riGuTabModel(readPort('expansion'),readPort('stock')?.carried);if(!m)return false;
        const k='ri'+JSON.stringify(m);if(k!==guKey){guKey=k;guTab.replaceChildren();renderRiGuTab(guTab,m);}return true;}}):null;
    const releaseReady=registerReady({id:'life-day',label:'Your day',rows:()=>{const v=lastView;if(!v?.active)return [];
        return v.actions.filter(a=>!a.once||a.eligible||a.completed===0).map(a=>{
            const detail=`${a.duration>0?formatDuration(a.duration):'At once'}${a.costs.length?' · needs '+a.costs.join(', '):''}`,open=()=>expandWorkspaceModule('beginning');
            // PS120: each row names its verb (the pack's own, else read from the act), and every row opens, rest included.
            const verb=verbOf(a);
            if(a.eligible&&v.canWrite)return {id:a.id,label:a.label,verb,state:'ready',detail,open,act:()=>run({type:'action',id:a.id}),uses:uses(a.costs)};
            const ordinary=a.repeatable||a.completed>0&&!a.once;
            return ordinary&&a.reasons.length?{id:a.id,label:a.label,verb,state:'near',gap:a.reasons[0],detail,open,uses:uses(a.costs)}:{id:a.id,label:a.label,verb,state:'rest',...(a.reasons.length?{gap:a.reasons[0]}:{}),detail,open};
        });}});
    // G10: a life's own timed work stays with the life. Without an owner the Notebook claimed it and took the centre on every press (as UIC182 for the courtyard).
    const releaseWork=registerOwnedWorkPanel(work=>lastView?.actions.some(a=>a.id===work.commandId)||lastView?.jobs.some(j=>j.id===work.id)?'structured_pack_panel':null);
    const releaseTarget=registerWorkTarget(()=>lastView?.jobs.length?()=>{
        expandWorkspaceModule('beginning');
        requestAnimationFrame(()=>{
            const status=jobRows.get(lastView?.jobs[0]?.id)?.text;
            status?.focus({preventScroll:true});status?.scrollIntoView({block:'nearest'});
        });
    }:null);
    render();registerWorkspaceModule({id:'beginning',title:'Your beginning',node:panel,home:'right',eligible:()=>!panel.hidden});const offDial=subscribeDisplaySettings(()=>render(true)),timer=setInterval(()=>{if(moved())render();},250);return {render,destroy(){setStructuredCenterPlace(null);tellStory(null);tellLine('');offDial();clearInterval(timer);releaseTarget();releaseWork();releaseReady();releasePupilClock();releaseGuTab?.();unregisterWorkspaceModule('beginning');panel.remove();story.remove();}};
}
