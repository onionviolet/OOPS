import {createChainInspector} from './chain_inspector_ui.js';
import {HARVEST_SPECIES,HARVEST_CAP,HARVEST_PARTS,partNames,planHarvest,lastPeltCause,harvestProgress,harvestWorkStages} from './harvest.js';
import {createWorkStatusView} from './work_status_view.js';
import {createMeterBar} from './meter_bar.js';
import {definePanel} from './panel_kit.js';
import {decorateActionComponents} from './ui_components.js';
import {formatDuration} from './number_format.js';
import {kitElement,kitVerb} from './ui/kit.js';
export function createHarvestPanel({container,read,act,developer=false,readInspector}){
    const panel=document.createElement('details');panel.id='harvest_panel';
    panel.dataset.surfaceType='place-service';const title=document.createElement('summary');title.textContent='Carcass processing';panel.append(title);
    const body=document.createElement('div'),work=createWorkStatusView(),routineMeter=createMeterBar();let signature='';decorateActionComponents(panel);
    // DRC12: name the first cause a disabled harvest control is waiting on.
    const why=(b,reason)=>{if(b.disabled&&reason){b.dataset.disabledReason=reason;b.title||=reason;}return b;};
    const UNWRITABLE='Finish current work in the writable game tab.',BUSY='Finish or cancel the current carcass first.',OCCUPIED='Finish your current activity, conversation, fight, sleep, reading, trade or other occupation first.';
    const inspector=createChainInspector({container,developer,read:readInspector});
    const run=command=>{try{act(command);notice='';}catch(e){notice=e.message;}render(true);};let notice='';const selectedBySpecies=new Map();
    // Updating the age and yield of each carcass must not interrupt a
    // checkbox press or replace an unfinished routine target with the default.
    const controls=kitElement('div'),text=kitElement('p');
    // UIC194: a hint, not a manual (PRS9). The rules live beside each button.
    text.style.margin='6px 0';
    const auto=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.dataset.harvest='auto';
    check.onchange=()=>run({type:'auto',value:check.checked});
    auto.append(check,' Butcher whole carcasses as they come in while you fight');
    const cycles=document.createElement('p');cycles.dataset.harvestCycles='';
    const routine=document.createElement('section'),progress=document.createElement('div');
    routine.dataset.harvestRoutine='';routine.append(progress);
    const label=document.createElement('label'),target=document.createElement('input');
    target.type='number';target.min='1';target.max='10000';target.value='5';target.dataset.harvestTarget='';
    const goal=document.createElement('select');
    goal.dataset.harvestGoal='';
    goal.setAttribute('aria-label','What to count');
    for(const [value,name] of [['carcasses','carcasses'],['whole','whole pelts'],['any','pelts in any condition']]){
        const option=document.createElement('option');
        option.value=value;option.textContent=name;goal.append(option);
    }
    goal.value='carcasses';
    label.append('Stop after ',target);
    const order=document.createElement('span');
    order.append(label,' ',goal,' ');
    const start=document.createElement('button');
    start.textContent='Butcher whole carcasses';start.dataset.harvest='routine';
    start.onclick=()=>run({type:'routine',target:Number(target.value),...(goal.value==='carcasses'?{}:{peltGoal:goal.value})});
    controls.append(text,auto,cycles,routine,body);
    panel.append(controls);
    function render(force=false){inspector.render();const frame=read(),s=frame.state;panel.hidden=!s; if(!panel.isConnected)container.append(panel);if(!s)return;
        const next=JSON.stringify([s,frame.context,frame.ready,frame.writable,frame.automaticReady,frame.traderCanSeePelt]);if(next===signature&&!force)return;signature=next;const active=panel.contains(document.activeElement)?document.activeElement:null;const focus=active?{specimen:active.dataset.harvestSpecimen,choice:active.dataset.harvestChoice,action:active.dataset.harvest}:null;body.replaceChildren();
        text.textContent=`Butcher a carcass whole for every part, or take one part faster and lose the rest. Fresh carcasses give better parts; they spoil over about four hours.${s.left?` ${s.left} were left where they fell: you can keep ${HARVEST_CAP} of a kind.`:''}`;
        check.checked=s.auto;
        check.disabled=!frame.writable;
        cycles.textContent=`Butchered so far: ${s.processed}.${s.auto?' Unticking it stops after the carcass in hand.':''}`;
        const r=s.routine, cause=lastPeltCause(s);
        progress.replaceChildren();
        if(r){
            const {value,damaged,scraps}=harvestProgress(r);
            const missing=r.target-value;
            const unit=r.peltGoal==='whole'?'whole pelt':'pelt';
            const waiting=r.peltGoal?`Out of carcasses. Still need ${missing} ${unit}${missing===1?'':'s'}.`:'waiting for another supported carcass';
            const status=r.status==='active'?!frame.writable?'paused: player unavailable':!frame.automaticReady?'paused: finish the current activity':!s.job&&!Object.values(s.lots).some(l=>l.length)?waiting:'active':r.status;
            const heading=r.peltGoal?(r.peltGoal==='any'?'Pelts in any condition':'Whole pelts'):'Finite routine';
            if(r.peltGoal&&value===0&&r.completed){
                // A zero track says "not started" even after real work. Show the actual work instead.
                progress.append(kitElement('p','',`${heading} · ${status} · Butchered ${r.completed}`));
            }else{
                routineMeter.update({id:'harvest-routine',label:`${heading} · ${status}`,kind:'track',value,max:r.target,
                    discrete:r.target<=24,note:r.peltGoal?'Only pelts from this order count. You keep every part.':'One step is one actual completed carcass. Every output goes to carried inventory. The stop target survives saves.'});
                progress.append(routineMeter.node);
            }
            const tally=document.createElement('p');tally.textContent=r.peltGoal?`${value} of ${r.target} ${unit}${r.target===1?'':'s'} · ${damaged} damaged${scraps?` · ${scraps} in scraps`:''}`:'Routine output to carried inventory: '+(Object.entries(r.outputs).map(([key,count])=>{const item=JSON.parse(key);return `${count} ${item.id} (${item.completeness}, ${item.quality}%)`;}).join('; ')||'none yet');progress.append(tally);
            if(r.peltGoal==='whole'&&missing&&r.completed&&r.status!=='cancelled'&&cause)
                tally.append(` · Last hide: ${cause}`);
            for(const [type,label]of r.status==='active'?[['pause-routine','Pause after current carcass'],['cancel-routine','Cancel routine and return current carcass']]:r.status==='paused'?[['resume-routine','Recheck and resume routine'],['cancel-routine','Cancel routine and return current carcass']]:[]){const b=document.createElement('button');b.dataset.harvest=type;b.textContent=label;b.disabled=!frame.writable;why(b,UNWRITABLE);b.onclick=()=>run({type});progress.append(b);}
        }
        if(!s.job&&(!r||['complete','cancelled'].includes(r.status))){
            if(!start.parentNode)routine.append(order,start);
            start.disabled=!frame.writable;
            if(start.disabled)why(start,UNWRITABLE);
            else {delete start.dataset.disabledReason;start.removeAttribute('title');}
        } else {
            order.remove();start.remove();
        }
        if(s.job){const job=document.createElement('p');job.id='harvest_job';job.textContent=`${s.job.specimen.species}: ${s.job.choice}, ${formatDuration(Math.ceil(s.job.remaining))} to go${s.job.automatic?' (automatic)':''}.`;const stop=document.createElement('button');stop.dataset.harvest='cancel';stop.textContent='Cancel and return carcass';stop.disabled=!frame.writable;stop.title='Returns this carcass to its lot. Its age keeps following played time.';why(stop,UNWRITABLE);stop.onclick=()=>run({type:'cancel'});job.append(stop);body.append(job);
            if(s.job.total!=null){work.update({subject:s.job.specimen.key,label:`${s.job.specimen.species}: ${s.job.choice}`,total:s.job.total,remaining:s.job.remaining,unit:'min',pausedReason:!frame.writable?'processing unavailable':s.job.automatic&&!frame.automaticReady?'finish the current activity or return to idle fighting':'',cycle:{completed:s.processed,label:'carcasses'},stages:harvestWorkStages(s.job),stage:{index:1,count:1,label:'Processing selected carcass'}});body.append(work.node);}
        }
        for(const species of HARVEST_SPECIES){const lot=s.lots[species];if(!lot?.length)continue;const row=document.createElement('div');row.style.cssText='border-top:1px solid #888;padding:6px 0;';row.dataset.harvestSpecies=species;
            const label=document.createElement('strong');label.textContent=`${species} · ${lot.length} ${lot.length===1?'carcass':'carcasses'}`;label.style.display='block';row.append(label);
            const selected=lot.find(item=>item.key===selectedBySpecies.get(species))??lot[0];selectedBySpecies.set(species,selected.key);
            const pickerLabel=document.createElement('label');pickerLabel.textContent='Selected carcass: ';const picker=document.createElement('select');picker.dataset.harvestSpecimen=species;picker.setAttribute('aria-label',`Select ${species} carcass`);
            for(const [i,specimen] of lot.entries()){const observation=specimen.observations?.at(-1);const option=document.createElement('option');option.value=specimen.key;option.textContent=`Carcass ${i+1} · ${observation?`about ${observation.ageEstimate.min}–${observation.ageEstimate.max} min old when looked at · ${observation.freshness}, ${observation.integrity}`:'not looked at yet'}`;option.selected=specimen.key===selected.key;picker.append(option);}
            picker.disabled=!!s.job;picker.onchange=()=>{selectedBySpecies.set(species,picker.value);render(true);};pickerLabel.append(picker);row.append(pickerLabel);
            const detail=document.createElement('p');detail.textContent='An estimate is what you saw then; the carcass keeps ageing.';row.append(detail);
            const observe=document.createElement('button');observe.dataset.harvest='observe';observe.dataset.harvestSpecimen=species;observe.textContent=selected.observations?.length?'Look again':'Look it over';observe.disabled=!frame.writable||!!s.job;why(observe,!frame.writable?UNWRITABLE:BUSY);observe.onclick=()=>run({type:'observe',species,specimenKey:selected.key});row.append(observe);
            if(selected.observations?.length){const history=document.createElement('ol');history.dataset.harvestObservations=selected.key;for(const [index,observation] of selected.observations.entries()){const entry=document.createElement('li');entry.textContent=`${index===selected.observations.length-1?'Latest estimate':'Earlier look'}${Number.isFinite(frame.context?.clock)?`, ${formatDuration(Math.max(0,frame.context.clock-observation.at))} ago`:''} (Butchering ${observation.skill}): about ${observation.ageEstimate.min} to ${observation.ageEstimate.max} min old; ${observation.freshness}, ${observation.integrity}.`;history.append(entry);}row.append(history);}
            const blockedWhy=s.job?BUSY:!frame.writable?UNWRITABLE:!frame.ready?OCCUPIED:'',shared=document.createElement('p');shared.id=`harvest_why_${species.replace(/\W+/g,'_')}`;shared.textContent=blockedWhy;shared.hidden=!blockedWhy;row.append(shared);
            // UIC195: the reason the choices wait is said once, above them; each button points at it so no copy repeats under every button.
            for(const choice of ['whole',...partNames(species)]){const plan=planHarvest(selected,choice,frame.context);const line=document.createElement('div');const button=document.createElement('button');button.dataset.harvestChoice=choice;button.textContent=choice==='whole'?'Process whole':`Take only ${choice}`;button.disabled=!frame.ready||!!s.job;why(button,blockedWhy);if(button.disabled&&blockedWhy)button.setAttribute('aria-describedby',shared.id);button.onclick=()=>run({type:'begin',species,choice,specimenKey:selected.key});const forecast=document.createElement('span');forecast.textContent=`${plan.minutes} min, ${plan.xp} Butchering XP; `+plan.outputs.map(o=>`${o.count} ${HARVEST_PARTS[o.part].id}: ${o.completeness}, quality ${o.quality}%`).join('; ');line.append(button,forecast);row.append(line);}
            body.append(row);}
        if(s.last){const receipt=document.createElement('p');receipt.id='harvest_receipt';receipt.textContent=`Butchered ${s.last.species} (${s.last.choice}), ${formatDuration(Math.max(0,s.last.clock-s.last.specimen.born))} old: `+s.last.outputs.map(o=>`${o.count} ${HARVEST_PARTS[o.part].id}, ${o.completeness}, quality ${o.quality}%`).join('; ');
            if(cause)receipt.append('. ',cause);
            body.append(receipt);
        }
        if (s.last?.appraisal) {
            const {quality, completeness} = s.last.appraisal;
            const appraisal = kitElement('p', '', `Dunstan: “Quality ${quality}%, ${completeness}. You may have got lucky with the animal. The hide is all I saw.”`);
            appraisal.dataset.harvestAppraisal = '';
            body.append(appraisal);
        } else if (frame.traderCanSeePelt) {
            const show = kitVerb({label: 'Ask Dunstan to appraise the last pelt', run: () => run({type: 'appraise-pelt'})});
            show.dataset.harvest = 'appraise-pelt';
            body.append(show);
        }
        if(notice){const status=document.createElement('p');status.setAttribute('role','status');status.textContent=notice;body.append(status);}
        if(focus&&!active.isConnected){const target=(items,key,value)=>Array.from(controls.querySelectorAll(items)).find(el=>el.dataset[key]===value);const restored=(focus.specimen&&target('select[data-harvest-specimen]','harvestSpecimen',focus.specimen))||(focus.choice&&target('button[data-harvest-choice]','harvestChoice',focus.choice))||(focus.action&&target('[data-harvest]','harvest',focus.action));(restored||panel.querySelector('summary'))?.focus();}
    }
    container.append(panel);definePanel({id:'carcass-processing',title:'Carcass processing',role:'actions',node:panel,home:document.getElementById('main_content'),discovered:()=>!!read().state,eligible:()=>!!read().state,unavailableReason:()=> 'Find a supported carcass to process.'});setInterval(()=>render(),500);render();return {render};
}
