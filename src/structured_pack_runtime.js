import {structuredQueueRepeatable} from './structured_queue_repeat.js';
import {outcomeNoteKeys} from './job_records.js';
import {riStoneStatus,riStoneChoices,riStoneLegacyHidden} from './ri_stone_pieces.js';
import {structuredPeoplePresentation,admittedExtensionCommands,previewStructuredExtension,planStructuredExtension,structuredAdmittedLocations,structuredAdmittedContainers} from './structured_pack_extensions.js';
import {energyCharge} from './energy_resources.js';
import {hashStreamSeed} from './hash_rng.js';
import {guCareStatus} from './book_world_gu_domain.js';
import {guTributaryStatus} from './world_packs/book_gu_tributary.js';
import {guAnnexationStatus} from './world_packs/book_gu_annexation.js';
import {keeperHouseView} from './book_world_gu_keeper_domain.js';
import {shadowCompanyStatus} from './book_world_shadow_company_domain.js';
import {shadowRiverStatus} from './world_packs/book_shadow_slave_river.js';
import {hpSchoolCalendar,hpLifeStatus,hpPupilView} from './book_world_hp_facts.js';
import {paradiseLeadTrialStatus,paradiseLeadOpeningStatus} from './world_packs/book_paradise_lead_life.js';
import {paradiseIntruderStatus} from './paradise_intruder.js';
import {structuredLadderViews} from './structured_ladder_view.js';
import {previewStructuredExpeditions} from './structured_expedition_runtime.js';
import {createSimulationState,validateSimulationState,validateSimulationEffect,jsonData,stableId} from './simulation_contracts.js';
import {applySimulationEffects} from './simulation_effects.js';
import {structuredReachabilityHints} from './structured_reachability.js';
import {structuredDescription,structuredActionReasons} from './structured_action_reasons.js';
import {simulationFacts} from './simulation_effects.js';
import {previewSimulationCommand} from './simulation.js';
import {compileClaims,claimStale} from './claim_runtime.js';
import {evaluateRule} from './rules.js';
import {jobTakes,standingTakes,resourceRole,resourceLabel} from './job_takes.js';
import {withDisplayFactsFrame} from './facts_frame.js';
import {requireStructuredContent,validateStructuredRecord,requireStructuredSelection,validateStructuredSelection} from './structured_pack_state.js';

// An act whose outcome is drawn leaves its own words as a note, even when the same thing happens twice running. The row carries the last one.
const actionNote=(action,known,status)=>{
    // Repeating a repair can write exactly the note already on screen.
    if(!action.outcomes?.length&&!action.once&&action.duration>0){
        const notes=action.effects?.filter(e=>e.type==='knowledge'&&typeof e.value==='string'&&known[e.key]?.value===e.value
            &&status.some(row=>row.note&&row.value===e.value));
        return notes?.length===1?{last:notes[0].value}:null;
    }
    if(!(action.outcomes?.length>1))return null;
    // Only a line that differs between the outcomes says how it went; a lesson every outcome teaches does not.
    const key=action.outcomes.flatMap(o=>outcomeNoteKeys(action.outcomes,o)).find(k=>typeof known[k]?.value==='string'&&action.outcomes.some(o=>o.effects?.some(x=>x.key===k&&x.value===known[k].value)));
    return key?{last:known[key].value}:null;};
export function validateStructuredBootstrap(d, startId) {
    const starts=d.starts || [d.bootstrap];
    if(!Array.isArray(starts)||!starts.length||new Set(starts.map(b=>b?.id)).size!==starts.length)throw Error('Unsupported structured beginnings.');
    for(const b of starts) {
        jsonData(b);
        if(!b||!stableId(b.id)||!b.id.startsWith(d.id+'.')||!d.locations.some(l=>l.id===b.locationId)||typeof b.description!=='string'||!Array.isArray(b.effects))throw Error('Unsupported structured beginning.');
        b.effects.forEach(validateSimulationEffect);
        if(d.starts) {
            if(Object.keys(b).some(key=>!['id','locationId','description','body','effects','snapshotHash'].includes(key)))throw Error('Unsupported structured beginning field.');
            if(b.effects.some(e=>e.type==='relocate'&&(e.actor==null||['player','$actor'].includes(e.actor))&&e.location!==b.locationId))throw Error('Beginning relocation must match its selected location.');
            if(b.snapshotHash!=null&&(typeof b.snapshotHash!=='string'||!/^sha256:[a-f0-9]{64}$/.test(b.snapshotHash)))throw Error('Invalid beginning snapshot hash.');
            const body=b.body;
            if(!body||Array.isArray(body)||!stableId(body.id)||body.ownerId!=='player'||body.controllerId!=='player'||typeof body.form!=='string'||Object.entries(body).some(([k,v])=>!stableId(k)||!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v)))throw Error('Unsupported structured native body.');
            if(b.effects.some(e=>e.type==='body'&&['id','ownerId','controllerId'].includes(e.key)))throw Error('Beginning effects cannot replace native body identity.');
        }
    }
    if((d.simulation.people||[]).some(p=>p.provision!==false||p.inventory!=='simulation'))throw Error('Structured initialization requires explicitly provisioned simulation people.');
    const selected=startId==null?starts[0]:starts.find(b=>b.id===startId);
    if(!selected)throw Error('Unsupported structured beginning.');
    return selected;
}

// A fresh typed body is a new report subject. Reservation, restoration,
// extension adoption and travel within the same life are not that boundary.
export function replacesStructuredReportLife(previous,plan){
    const record=plan?.nativePatch?.content_packs?.structured;
    const nextLife=plan?.state?.simulation?.people?.player?.lifeId;
    return record?.schema===2&&typeof nextLife==='string'&&nextLife===record.lifeId&&nextLife!==previous?.simulation?.people?.player?.lifeId;
}

function requireUnpublishedTypedOrigin(state,d,context) {
    if(context.nativeReady===false||context.nativeAlive!==true||(context.vitals?.player&&!(context.vitals.player.health>0)))throw Error('Begin with a living native body.');
    if(!context.nativeBody||d.starts.some(b=>b.body.form!==context.nativeBody.form)||context.nativeBody.ownerId!=='player'||context.nativeBody.controllerId!=='player'||d.admission&&(!d.admission.forms.includes(context.nativeBody.form)||!d.admission.lifeStages.includes(context.nativeBody.lifeStage)))throw Error('This beginning requires a compatible native body and life stage. Your saved character has been preserved.');
    const owned=id=>id.startsWith(d.id+'.');
    if(Object.keys(state.actors).some(owned)||Object.keys(state.simulation?.claims||{}).some(owned)||Object.keys(state.actors.player.sources||{}).some(owned)||state.worlds[d.world.id]?.facts?.[`${d.id}.instance`]!=null)throw Error('This beginning has already been initialized.');
}

// Commit this receipt durably before publishing any selected origin content.
export function planStructuredSelection(state,d,context) {
    if(!d.starts)throw Error('Typed starts required for selection.');
    validateStructuredBootstrap(d);
    requireUnpublishedTypedOrigin(state,d,context);
    if(state.pending.length||state.simulation?.jobs.length||context.busy||state.actors.player.worldId!=='base.frontier'||state.worlds[d.world.id]?.facts?.[`${d.id}.instance`])throw Error('Begin from an unoccupied native opening.');
    const next=structuredClone(state),choice=Math.floor(state.rng/0x100000000*d.starts.length),b=d.starts[choice];
    const sequence=++next.sequence;
    const selection={schema:2,packId:d.id,revision:d.revision,contentHash:d.contentHash,startId:b.id,snapshotHash:b.snapshotHash,seed:state.rng,choice,startCount:d.starts.length,originSequence:sequence,instanceId:`${d.id}.run.${state.rng}.${sequence}`,worldId:d.world.id,locationId:b.locationId,bodyId:b.body.id,controllerId:'player',playerActorId:'player',life:'alive'};
    selection.lifeId=selection.instanceId+'.life';selection.bodyInstanceId=selection.instanceId+'.body';
    validateStructuredSelection(selection);requireStructuredSelection(selection,new Map([[d.id,d]]));
    const plan={state:next,external:structuredClone(context.external),gameplay:structuredClone(context.gameplay),vitals:structuredClone(context.vitals||{}),acquisitions:[],unlocks:[]};
    return {plan,selection};
}

// Initialize only this revision's declared ordinary snapshot. Existing scalar
// visits are not converted into invented unit objects or past deeds.
export function beginStructuredCampaign(state,d,context,receipt,selection=null) {
    if(d.starts) {
        if(!selection)throw Error('A durable beginning selection is required.');
        requireUnpublishedTypedOrigin(state,d,context);
        requireStructuredSelection(selection,new Map([[d.id,d]]));
        if(selection.seed!==state.rng||selection.originSequence>state.sequence)throw Error('Beginning selection and durable state disagree.');
    } else if(selection)throw Error('Typed selection cannot initialize a legacy beginning.');
    const b=validateStructuredBootstrap(d,selection?.startId);
    if(receipt||state.pending.length||state.simulation?.jobs.length||context.busy||state.actors.player.worldId!=='base.frontier')throw Error('Begin from an unoccupied native opening.');
    const out={state:structuredClone(state),external:structuredClone(context.external),gameplay:structuredClone(context.gameplay),vitals:structuredClone(context.vitals||{}),acquisitions:[],unlocks:[]};
    const next=out.state,s=next.simulation??=createSimulationState(next.rng||1);s.enrolledAt??=next.clock;
    next.worlds[d.world.id]??={facts:{},resources:{},completed:{}};
    next.actors.player.worldId=d.world.id;
    s.people.player??={life:'alive',inventory:'native',location:b.locationId,bornAt:next.clock};
    s.people.player.location=b.locationId;s.people.player.body=structuredClone(d.starts?b.body:context.nativeBody);
    if(d.starts){s.people.player.life='alive';if(selection.lifeId)s.people.player.lifeId=selection.lifeId;if(selection.bodyInstanceId)s.people.player.body.instanceId=selection.bodyInstanceId;}
    for(const p of d.simulation.people||[]) {
        if(s.people[p.id]||next.actors[p.id])throw Error('This beginning has already been initialized.');
        next.actors[p.id]={worldId:d.world.id,facts:{},resources:structuredClone(p.resources||{}),completed:{},sources:{},techniques:{}};
        s.people[p.id]={life:'alive',inventory:'simulation',location:p.location,bornAt:next.clock,definitionId:p.id,definitionRevision:p.revision,body:structuredClone(p.body||{}),vitals:structuredClone(p.vitals||{})};
        s.owners[p.id]={};
    }
    const cause=`structured:${d.starts?selection.originSequence:++next.sequence}`;
    applySimulationEffects(out,b.effects,{...context,...(d.starts?{nativeBody:s.people.player.body}:{}),worldId:d.world.id,facts:{...context.facts,location:b.locationId}},context.registry,cause);
    // Enroll this selected beginning's actual actors once. Shared checks own
    // biology even while a job reserves its actor; rendering/load never reseed.
    for(const event of d.simulation.events || []) if(event.automatic && s.people[event.actorId || 'player']) {
        if(s.checks[event.id])throw Error('This beginning’s event clock is already initialized.');
        s.checks[event.id] = {due:next.clock+event.interval,interval:event.interval,rng:hashStreamSeed(s.seed,event.id),count:0};
    }
    // A selected companion can carry out commissioned work independently;
    // use the same controller shape as ordinary service enrollment, once.
    for(const controller of d.simulation.controllers || []) if(s.people[controller.actorId]) {
        if(s.controllers[controller.id])throw Error('This beginning’s controller is already initialized.');
        s.controllers[controller.id]={actorId:controller.actorId,due:next.clock+controller.interval,interval:controller.interval};
    }
    if(d.starts&&(s.people.player.life!=='alive'||s.people.player.body.id!==selection.bodyId||s.people.player.body.ownerId!=='player'||s.people.player.body.controllerId!=='player'||out.vitals?.player&&!(out.vitals.player.health>0)))throw Error('Beginning effects violate the selected living body.');
    const record={schema:1,packId:d.id,revision:d.revision,contentHash:d.contentHash,startId:b.id,seed:state.rng,originSequence:next.sequence,instanceId:`${d.id}.run.${state.rng}.${next.sequence}`,worldId:d.world.id,locationId:b.locationId,locationIds:d.locations.map(l=>l.id),containerBindings:(d.simulation.containers||[]).map(c=>({id:c.id,category:c.category,holder:c.holder,revision:c.revision})),peopleIds:(d.simulation.people||[]).map(p=>p.id),units:structuredClone(d.units||[]),initializedAt:next.clock};
    if(d.starts)Object.assign(record,selection,{initializedAt:next.clock});
    s.claims[`${d.id}.origin`]={owner:'player',status:'settled',cause:record.instanceId};
    next.worlds[d.world.id].facts[`${d.id}.instance`]=record.instanceId;
    validateStructuredRecord(record);validateSimulationState(s,next,context.registry.simulation);
    out.nativeLocation=b.locationId;out.nativePatch={'current location':b.locationId};
    out.skillCrossing={worldId:record.worldId,instanceId:record.instanceId};
    return {plan:out,record};
}

// A life's view quotes every command it offers (two hundred on Fang Yuan's day), and each quote reads the simulation facts. One facts
// frame for the whole view lets those reads share one build per actor and target instead of building them again per command,
// which on a long Gu life kept the page from ever going idle (the G18 shape, in the life panel's per-tick read).
export function structuredCampaignView(state,d,record,context) {return withDisplayFactsFrame(state,()=>structuredCampaignViewIn(state,d,record,context));}
// Most people here state no body, and one actor without a body is a swarm. A picture draws a person only for a person.
const SWARMS=new Set(['book.worm.lead.insects']);
export const drawnAsPerson=person=>(person.body?.form||'human')==='human'&&!SWARMS.has(person.id);
function structuredCampaignViewIn(state,d,record,context) {
    if(!record)return {available:!!d,active:false,title:d?.title||'A new beginning',description:d?.description||'Begin a separate life here. What you have done so far stays in this save.',people:[],status:[],actions:[],jobs:[]};
    requireStructuredContent(record,new Map([[d.id,d]]),state);
    // Restore can publish the validated life pin before its native simulation.
    // Keep the saved life, but expose no observations or actions in that window.
    if(!state.simulation)return {available:false,active:true,loading:true,title:d.title||'Local life',description:'Restoring this life.',people:[],status:[],actions:[],jobs:[],extensions:[]};
    const known=state.simulation.knowledge.player||{},people=[],present=[];
    const peoplePresentation=structuredPeoplePresentation(d,record);
    const admitted=(d.extensions||[]).filter(e=>record.extensions?.some(pin=>pin.id===e.id));
    const admittedPeople=admitted.flatMap(e=>e.roles||[]);
    for(const p of [...(d.simulation.people||[]),...admittedPeople]) {
        const key=peoplePresentation[p.id].introductionKnowledgeKey;
        // LT8: what the player saw of this person (observations attributed to them, such as person_ties notes), after the introduction.
        // Someone the player has met and who is in the same place now: the only people a picture may show.
        if(known[key]&&drawnAsPerson(p)&&state.simulation.people[p.id]?.life==='alive'&&state.simulation.people[p.id].location===state.simulation.people.player.location)present.push({id:p.id,name:p.label});
        if(known[key])people.push({name:p.label,details:[known[key].value,...Object.entries(known).filter(([k,r])=>k!==key&&r.basis?.attributedTo===p.id).map(([,r])=>r.value)]});
    }
    const location=state.simulation.people.player.location;
    const extensionStatus=admitted.flatMap(e=>e.status||[]);
    const status=paradiseLeadOpeningStatus(state,[...d.presentation.status,...extensionStatus].filter(row=>known[row.knowledgeKey]&&
        (row.knowledgeKey!=='book.worm.lead.corridor_visit'||location==='book.worm.lead.corridor')).map(row=>({label:row.label,value:known[row.knowledgeKey].value,note:true})));
    status.push(...hpLifeStatus(state,context));
    status.push(...paradiseLeadTrialStatus(state));
    status.push(...paradiseIntruderStatus(state));
    status.push(...guCareStatus(state,d,record,context));
    status.push(...guTributaryStatus(state));
    status.push(...guAnnexationStatus(state));
    status.push(...riStoneStatus(state,context));
    status.push(...shadowCompanyStatus(state,d,record,context));
    status.unshift(...shadowRiverStatus(state,record));
    const hpCalendar=hpSchoolCalendar(state);
    if(hpCalendar)status.push({label:'School calendar',value:hpCalendar.label});
    for(const compartment of structuredAdmittedContainers(d,record))if(compartment.stack&&known[compartment.knowledgeKey]&&state.simulation.containers?.[compartment.id]) {
        const stored=context.inventoryOwners?.[compartment.id]?.[compartment.stack.key]||0;
        const carried=context.gameplay?.player?.inventory?.[compartment.stack.key]||0;
        const amount=stored.toLocaleString('en-US');
        const storageText=compartment.cargoUnits?`${compartment.cargoUnits} · ${amount} stored`:`${amount} stones stored`;
        status.push({label:compartment.label,value:`${storageText} · ${carried.toLocaleString('en-US')} carried`});
    }
    // Held claims (A2): the observer sees the belief and whether a test or a changed
    // precondition has revised it, never the hidden truth a test reads.
    if(d.claims?.length) {
        const compiled=compileClaims(d),facts=simulationFacts(state,{...context,targetId:null},context.registry);
        for(const id of compiled.claims.keys()) {
            const belief=known[`belief.${id}`];
            if(!belief)continue;
            const rule=claimStale(compiled,id),verdict=facts[`actor.belief.${id}.status`],stale=!verdict&&rule&&evaluateRule(rule,facts).met;
            status.push({label:verdict==='refuted'?'A belief you corrected':stale?'A belief that may be out of date':'What you believe',value:stale?`${belief.value} (something it depended on has changed)`:belief.value});
        }
    }
    const itemNames={coins:'Coins'},events=[...d.simulation.events||[],...admitted.flatMap(e=>e.events||[])];
    for(const item of [...d.items||[],...admitted.flatMap(e=>e.items||[])])itemNames[item.id]=item.label;
    const actions=[],completions={},reachFacts=new Map(),house=keeperHouseView(state,d,record,context);
    const hints=a=>{const target=a.targetId||null;if(!reachFacts.has(target))reachFacts.set(target,simulationFacts(state,{...context,targetId:target},context.registry));return structuredReachabilityHints(d,a,reachFacts.get(target));};
    for(const a of [...(d.simulation.commands||[]),...admittedExtensionCommands(d,record)]) {
        if(riStoneLegacyHidden(state,a.id,context))continue;
        if(a.actorId && a.actorId!=='player' || a.actorDefinitionId && a.actorDefinitionId!==state.simulation.people.player?.definitionId)continue;
        // A move can finish after its button has gone out of reach.
        if(state.actors.player.completed[a.id])completions[a.id]=state.actors.player.completed[a.id];
        if(a.location!=null&&a.location!==(context.facts?.location||state.simulation.people.player.location))continue;
        const quote=previewSimulationCommand(state,context.registry,a.id,{...context,targetId:a.targetId},{takes:true});
        if(!quote.visible)continue;
        const reasons=quote.eligible?[...hints(a),...quote.reasons]:structuredActionReasons(a,[...hints(a),...quote.reasons],reachFacts.get(a.targetId||null)),costList=quote.costs?.length?quote.costs:a.costs;
        actions.push({id:a.id,label:a.label,description:structuredDescription(a,known,house),eligible:quote.eligible,reasons,duration:quote.duration,completed:state.actors.player.completed[a.id]||0,repeatable:!a.once&&quote.duration>0,queueRepeatable:structuredQueueRepeatable(a,quote.duration),once:!!a.once,...actionNote(a,known,status),costs:structuredActionCosts({...quote,costs:costList},d,state),measured:!!quote.takes,takes:[...jobTakes(quote,a,state,itemNames),...standingTakes(a,events,state,itemNames)],itemInputs:structuredItemInputs(costList,reachFacts.get(a.targetId||null)),runs:structuredActionRuns(costList,reachFacts.get(a.targetId||null))});
    }
    // Compare only the player's named stock. A repeat can draw different outcomes each time.
    const stock={coins:{label:'Coins',count:context.external?.money||0}};
    for(const item of [...d.items||[],...admitted.flatMap(e=>e.items||[])]){
        const count=context.gameplay?.player?.inventory?.[JSON.stringify({id:item.id})];
        if(count>0)stock[item.id]={label:item.label,count};
    }
    const jobs=state.simulation.jobs.filter(j=>j.actorId==='player'&&j.commandId.startsWith(d.id+'.')).map(j=>({id:j.id,commandId:j.commandId,label:j.label,effort:(j.costs||[]).map(e=>effortCost(e,state)).filter(Boolean),remaining:Math.max(0,j.due-state.clock),duration:j.duration??context.registry.simulation.commands.get(j.commandId)?.duration??0,cancellable:j.cancellation!=='none'}));
    const extensions=(d.extensions||[]).filter(e=>!(e.id==='book.ri.lead.half_stone_use'&&d.extensions.some(x=>x.id==='book.ri.lead.half_stone_piece'))).filter(e=>!record.extensions?.some(pin=>pin.id===e.id)).map(e=>previewStructuredExtension(state,d,record,e,context,simulationFacts(state,context,context.registry)));
    const description=structuredDescription(validateStructuredBootstrap(d,record.startId),known,house,location);
    return {available:true,active:true,extensions,expeditions:previewStructuredExpeditions(state,d,context),ladders:structuredLadderViews(d,state.actors.player?.facts),title:d.title||'Local life',place:context.locationLabel||structuredAdmittedLocations(d,record).find(l=>l.id===state.simulation.people.player.location)?.label,description,people,present,status,actions,jobs,completions,stock,itemNames,...(hpCalendar?{pupil:hpPupilView(state,context,hpCalendar)}:{}),stonePieces:riStoneChoices(state,context),house};
}

// An item no longer held has no fact, so a missing fact reads as none in hand.
// How many times the held items cover this act's item inputs (null when it spends no item), so a repeat offer never promises more runs
// than the hand holds. Items only: other inputs refill while the work runs, and the command's own check still stops a run that falls short.
export function structuredActionRuns(costs,facts) {
    let runs=null;
    for(const input of structuredItemInputs(costs,facts)){const n=Math.floor(input.held/input.amount);runs=runs==null?n:Math.min(runs,n);}
    return runs;
}
export function structuredItemInputs(costs,facts){
    if(!facts)return [];
    return (costs||[]).flatMap(e=>{
        if(e.type!=='item'||!(e.amount<0)||e.actor!=null&&!['player','$actor'].includes(e.actor))return [];
        const held=Number(facts[`item.${e.key}`]??0);
        return Number.isFinite(held)?[{key:e.key,amount:-e.amount,held}]:[];
    });
}

// Use the charge at dispatch. Regeneration during the job can hide the spend.
function effortCost(e,state){
    if(e.actor!=null&&!['player','$actor'].includes(e.actor))return;
    if(e.type==='vital'&&e.amount<0)return {amount:-e.amount,label:e.key};
    if(e.type==='energy'&&e.operation==='use'){
        const policy=state?.simulation?.energies?.player?.[e.energyId]?.policy;
        if(policy)return {amount:energyCharge(policy,e),label:policy.label};
    }
}

// Show only the acting character's executable input quote. NPC reserves and
// counterfactual outcomes never become part of the observer projection.
// A thing taken twice is one row with the sum. Whether it comes back is told by the act's takes (job_takes.js), not here.
export function structuredActionCosts(quote, definition, state) {
    const rows={push(amount,rest){this.seen.set(rest,(this.seen.get(rest)||0)+amount);},seen:new Map()};
    for(const e of quote.costs||[]) {
        if(e.amount != null && !Number.isFinite(e.amount))continue;
        if(e.actor!=null&&!['player','$actor'].includes(e.actor))continue;
        const effort=effortCost(e,state);
        if(effort)rows.push(effort.amount,effort.label);
        else if(e.type==='resource'&&e.amount<0&&e.key.endsWith('.charges'))rows.push(-e.amount,resourceLabel(e.key,-e.amount)||(e.amount===-1?'charge':'charges'));
        else if(e.type==='resource'&&e.amount<0){if(e.native&&e.key==='money')rows.push(-e.amount,'coins');else if(resourceRole(e.key)==='ours')rows.push(-e.amount,resourceLabel(e.key,-e.amount)||e.key.split('.').at(-1).replaceAll('_',' '));}
        else if(['custody','transfer'].includes(e.type)&&['player','$actor'].includes(e.from)) {
            const item=definition.items?.find(i=>i.id===JSON.parse(e.key).id);
            if(item)rows.push(e.count,`× ${item.label}`);
        }
        else if(e.type==='item'&&e.amount<0) {
            const id=JSON.parse(e.key).id;
            const item=definition.items?.find(i=>i.id===id) ??
                definition.extensions?.flatMap(extension=>extension.items||[]).find(i=>i.id===id);
            if(item)rows.push(-e.amount,`× ${item.label}`);
        }
    }
    return [...rows.seen].map(([rest,n])=>`${Math.round(n*1e6)/1e6} ${rest}`);
}

export function adoptStructuredExtension(state,d,record,request,context) {
    requireStructuredContent(record,new Map([[d.id,d]]),state);
    return planStructuredExtension(state,d,record,request,context,simulationFacts(state,context,context.registry));
}
