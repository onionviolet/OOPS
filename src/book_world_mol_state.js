import {cyoriaCraftTerms} from './book_craft_workings.js';
import {validateMolLoreRecords} from './book_world_mol_lore.js';
import {MOL_IDS as I,MOL_LOCATIONS as L,MOL_FOOTPRINTS as footprints,MOL_FRONTIER,MOL_SOURCE_SNAPSHOT,MOL_SOURCE_HASH,MOL_INITIAL_FACTS,molDefinitions} from './book_world_mol_content.js';
import {createRealmConnection,realmConnectionBinding,validateRealmConnectionBinding} from './realm_connections.js';
import {validateWorldRecords,planWorldClock} from './world_instances.js';
import {MOL_PRACTICE_COPIES,MOL_PRACTICE_MANA} from './mol_late_practice.js';
import {molCommands} from './book_world_mol_actions.js';
import {jsonData} from './simulation_contracts.js';
import {MOL_START_VISITOR,MOL_START_ZORIAN,MOL_REHEARSAL_RESTARTS} from './book_world_mol_starts.js';
import {molSchoolWait} from './mol_zorian_sensing.js';
import {compactEndedWorldVisits,previewWorldVisitRoom} from './world_visit_history.js';
const assert=(ok,text)=>{if(!ok)throw Error(text);},natural=x=>Number.isSafeInteger(x)&&x>=0;
// `optional` keys (the Zorian run markers, AD45: absent in older saves) may be present or absent; anything else must match exactly.
const shape=(v,keys,text,optional=[])=>assert(v&&typeof v==='object'&&!Array.isArray(v)&&keys.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>keys.includes(k)||optional.includes(k)),`Unsupported ${text}.`);
export const MOL_VISIT_CAPACITY=128;
export const molLocationWorld=Object.fromEntries(Object.values(L).map(id=>[id,I.world]));
export function createMolConnections(){return [createRealmConnection({id:'book.mol.entry',revision:1,from:MOL_FRONTIER,to:footprints[0].endpoint,kind:'physical',controllerId:'player',bidirectional:true,duration:0,lifetime:null,requirements:{id:'book.mol.entry.approval',revision:1,operations:['passage'],bodyForms:['human'],costs:[]},layerPolicy:{passage:true,manifestation:false,contact:false},cargoPolicy:{allowed:true,maxUnits:Number.MAX_SAFE_INTEGER,allowEquipped:true,classes:['carried']},flows:['body','cargo']})];}
const binding=createMolConnections().map(realmConnectionBinding);
export function activeMolVisit(state){const d=state.motherOfLearning;return d?.visits.find(v=>v.id===d.activeVisitId&&v.status==='active')||null;}
const optionalPrefix=k=>k.startsWith('book.mol.');
export function validateMolCampaignState(state){
 validateMolLoreRecords(state);
 const d=state.motherOfLearning,s=state.simulation,ids=[...molDefinitions.people.map(p=>p.id),...MOL_PRACTICE_COPIES.map(copy=>copy.actor)];
 if(d==null){
  assert(!state.worlds?.[I.world]&&!ids.some(id=>state.actors?.[id]||s?.people?.[id])&&state.actors?.player?.worldId!==I.world,'Cyoria presence needs its explicit optional owner.');
  assert(!(s?.jobs||[]).some(j=>optionalPrefix(j.commandId||'')),'Cyoria work cannot outlive its owner.');
  for(const [id,a] of Object.entries(state.actors||{})){assert(!Object.keys(a.resources||{}).some(optionalPrefix)&&!Object.keys(a.sources||{}).some(optionalPrefix),'Cyoria means require the matching optional owner.');if(id==='player')assert(!Object.keys(a.completed||{}).some(k=>optionalPrefix(k)&&k!=='book.mol.chart')&&!Object.keys(a.facts||{}).some(k=>optionalPrefix(k)&&k!=='book.mol.chart'),'Absent Cyoria retains only deliberate entry reading.');}
  assert(!Object.keys(s?.knowledge?.player||{}).some(k=>optionalPrefix(k)&&k!=='book.mol.chart'),'Absent Cyoria retains only its explicit entry terms.');return true;
 }
 jsonData(d);shape(d,['schema','definitionRevision','sourceSnapshot','sourceHash','initializedAt','nativeRevision','bodyPolicy','absence','entryProfile','instances','visits','activeVisitId','connections','retrievalOpenedAt','receipts'],'Mother of Learning campaign fields',['runStartedAt','runs','divergence','restartBudget','latePractice']);
 assert(state.schema===11&&d.schema===1&&d.definitionRevision===1&&d.sourceSnapshot===MOL_SOURCE_SNAPSHOT&&d.sourceHash===MOL_SOURCE_HASH&&d.bodyPolicy==='same_native_body'&&d.absence==='freeze'&&[MOL_START_VISITOR,MOL_START_ZORIAN,MOL_REHEARSAL_RESTARTS].includes(d.entryProfile),'Unsupported exact Cyoria source/entry/body/clock semantics. Preserve this save for its matching reader.');
 assert(natural(d.initializedAt)&&d.initializedAt<=state.clock&&natural(d.nativeRevision)&&Array.isArray(d.instances)&&d.instances.length===1&&Array.isArray(d.visits)&&d.visits.length<=MOL_VISIT_CAPACITY,'Invalid retained Cyoria owners/history.');
 validateWorldRecords({definitions:footprints.map(f=>f.definition),instances:d.instances,visits:d.visits},{actorIds:Object.keys(state.actors),externalInstances:[{id:'frontier.main',worldId:'base.frontier',parentInstanceId:null}]});
 const f=footprints[0],instance=d.instances[0];assert(instance.id===f.instanceId&&instance.worldId===I.world&&instance.continuityId===f.continuityId&&instance.eraId===f.eraId&&instance.parentInstanceId===null&&instance.clock.observedAt<=state.clock,'Cyoria instance era/continuity changed.');
 assert(state.worlds[I.world]&&Object.entries(MOL_INITIAL_FACTS[I.world]).every(([key,value])=>typeof state.worlds[I.world].facts[key]===typeof value),'Missing retained Cyoria local facts.');
 const zorian=d.entryProfile===MOL_START_ZORIAN;
 const hasPracticeMana=!!s.energies?.player?.[MOL_PRACTICE_MANA];
 assert(Object.hasOwn(d,'latePractice')?zorian&&d.latePractice===true&&d.restartBudget===undefined&&hasPracticeMana:!hasPracticeMana,
    'Later Cyoria practice needs the declared seat and shared reserve.');
 for(const copy of MOL_PRACTICE_COPIES){
  const worker=s.people[copy.actor];
  assert(!worker||d.latePractice===true&&worker.inventory==='simulation'&&worker.createdBy==='player'
    &&worker.definitionId===copy.actor&&worker.body?.ownerId===copy.actor&&state.actors[copy.actor]?.worldId===I.world
    &&!s.energies?.[copy.actor],'A practice copy needs its own actor and the original’s reserve.');
 }
 if(Object.hasOwn(d,'restartBudget')){
  const budget=d.restartBudget;
  shape(budget,['remaining'],'Cyoria restart budget',['closedAt']);
  assert(zorian&&natural(budget.remaining)&&budget.remaining<=MOL_REHEARSAL_RESTARTS
    &&(d.runs??1)+budget.remaining===MOL_REHEARSAL_RESTARTS+1,'Invalid Cyoria restart reserve.');
  if(Object.hasOwn(budget,'closedAt'))assert(budget.remaining===0&&natural(budget.closedAt)
    &&budget.closedAt>=(d.runStartedAt??d.initializedAt)&&budget.closedAt<=state.clock,'Invalid Cyoria rehearsal closing time.');
 }
 assert(Array.isArray(d.connections)&&d.connections.length===(zorian?0:1),'Missing actual Cyoria entry passage owner.');d.connections.forEach((c,i)=>{validateRealmConnectionBinding(c,binding[i]);assert(c.open&&c.openedAt===d.initializedAt,'Cyoria entry approval changed.');});
 const visit=activeMolVisit(state),active=d.visits.filter(v=>v.status==='active');assert(d.activeVisitId===null?active.length===0:!!visit&&active.length===1&&visit.actorId==='player','One actual native body needs one Cyoria visit.');
 if(zorian)assert(!visit&&d.visits.length===0&&state.actors.player.worldId===I.world&&molLocationWorld[s?.people.player?.location]===I.world,'The Zorian start lives in Cyoria with no visitor passage.');
 else assert((state.actors.player.worldId===I.world)===!!visit&&(!visit||visit.endpoint.worldId===I.world&&molLocationWorld[s?.people.player?.location]===I.world),'Current Cyoria body and native location disagree.');
 assert(!visit||![state.bookWorldCampaign,state.nestedCampaign,state.featureDestination,state.realmPrototype].some(x=>x?.activeVisitId),'The actual body cannot occupy another retained instance at the same time.');
 for(const p of molDefinitions.people){const person=s?.people[p.id],body=person?.body;assert(state.actors[p.id]?.worldId===I.world&&person?.inventory==='native'&&person.definitionId===p.id&&person.definitionRevision===1&&molLocationWorld[person.location]===I.world,'Missing exact independently retained Cyorian resident owner/place.');assert(body?.id===`native.person.${p.id}.body`&&body.ownerId===p.id&&body.controllerId===p.id&&body.form==='human','Cyorian resident body/controller is not its own independent owner.');}
 const w=state.worlds[I.world].facts;
 assert(['unoffered','offered','reachable','recovered','paid','declined','withdrawn','failed','late'].includes(w['book.mol.retrieval'])&&['undisturbed','avoided','deterred','negotiated','alarmed'].includes(w['book.mol.hazard'])&&['unknown','residue_and_movement'].includes(w['book.mol.forecast'])&&['unresolved','ordinary_life_continues'].includes(w['book.mol.aftermath']),'Unknown retained local objective/hazard disposition.');
 assert(d.retrievalOpenedAt===null||natural(d.retrievalOpenedAt)&&d.retrievalOpenedAt<=instance.clock.elapsed,'Invalid current local offer clock.');
 assert(w['book.mol.retrieval']==='unoffered'?d.retrievalOpenedAt===null:d.retrievalOpenedAt!==null&&!!s.knowledge.player?.['book.mol.retrievalTerms'],'The actual offer requires its delivered terms and local timestamp.');
 for(const p of molDefinitions.people){const a=state.actors[p.id];assert(natural(a.resources['book.mol.crowns'])&&natural(a.resources['book.mol.attention']),'Resident purses/attention must be their own nonnegative finite means.');}
 assert(natural(state.actors[I.nora].resources['book.mol.personalMana'])&&state.actors[I.nora].resources['book.mol.personalMana']<=18&&natural(state.actors[I.taiven].resources['book.mol.personalMana'])&&state.actors[I.taiven].resources['book.mol.personalMana']<=12,'Named specialist attuned reserves exceed the authored capacity.');
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 // A command with outcomes (the class tests) freezes its own effects plus the drawn outcome's; any other outcome id is refused.
 for(const j of s.jobs.filter(j=>optionalPrefix(j.commandId))){
  const template=molCommands.find(c=>c.id===j.commandId);
  const def=j.bookCraft==null?template:cyoriaCraftTerms(template,j.bookCraft,s.claims).definition;
  const expectedSupport=def&&(def.completionRequires||def.completionCoLocated!=null)?{
   schema:1,failure:def.completionFailure||'refund',location:def.location,
   coLocated:!!def.completionCoLocated,requires:def.completionRequires||null,
  }:undefined;
  const support=j.completionSupport;
  const validSupport=expectedSupport?Object.entries(expectedSupport).every(([key,value])=>same(support?.[key],value)):support===undefined;
  assert(def&&def.duration>0&&j.actorId===def.actorId&&j.targetId===(def.targetId||null)
   &&j.context?.actorId===def.actorId&&j.context.targetId===j.targetId&&j.revision===def.revision
   &&j.reservationReturns===1&&j.cancellation===(def.cancellation||'none')&&j.siteId===(def.siteId||null)
   &&j.claim===(def.claim||null)&&same(j.costs,def.costs)
   &&same(j.effects,[...def.effects,...(def.outcomes?def.outcomes.find(o=>o.id===j.outcomeId)?.effects??[null]:[])])
   &&same(j.participants,[def.actorId,...(def.targetId?[def.targetId]:[])])&&validSupport,
   'Cyorian work differs from its exact admitted owner, physical reservations, support or frozen revision.');
 }
 for(const j of s.jobs){const wait=molSchoolWait(state,j.commandId);if(wait)assert(zorian&&j.due===wait.at&&j.due>state.clock,'Waiting must end at the booked Friday appointment, Monday lesson, Kael research time or another exact Cyoria boundary.');}
 for(const [actor,session]of Object.entries(s.sessions).filter(([,session])=>optionalPrefix(session.commandId||''))){const def=molCommands.find(c=>c.id===session.commandId),encounter=molDefinitions.encounters.find(e=>e.id===session.definitionId);assert(actor==='player'&&def?.encounterId===I.encounter&&encounter&&session.revision===1&&session.targetId===I.opponent&&session.lethal===false&&!session.nativeBattle&&same(session.turns,encounter.turns)&&same(session.settlement,encounter.settlement)&&session.claim==='book.mol.retrieval.resolution'&&visit,'Cyorian opposed encounter needs its exact frozen native participants and retained local visit.');}
 for(const [actor,program]of Object.entries(s.programs||{}))assert(!optionalPrefix(program.commandId||''),'Choose each Cyorian job deliberately; no automatic source campaign routine is admitted.');
 const a=state.actors.player,charge=a.resources['book.mol.deviceFuel'];assert(natural(charge)&&charge<=6,'Device charge exceeds its fixed equipment capacity.');
 assert(a.resources['book.mol.personalMana']==null,'Independent entry must not invent personal Cyorian casting fuel.');
 if(charge>0)assert(a.facts['book.mol.lampBuilt']===true&&a.facts['book.mol.deviceCapacity']===6&&a.sources[I.operator]&&s.powers.player?.[I.operator]?.owned,'Stored charge needs the actual built and learned device owner.');
 if(a.facts['book.mol.assessment']!=null)assert(a.facts['book.mol.assessment']==='no_demonstrated_source','Unselected casting talent cannot be imported as an assessment result.');
 const reportDone=a.completed['book.mol.report_to_taiven']===1,received=s.knowledge[I.taiven]?.['book.mol.receivedSurvey'];
 assert(reportDone?received?.basis?.attributedTo==='player'&&received.basis.kind==='instruction'&&received.basis.situationId==='book.mol.visitor_branch'&&received.stage==='understood'&&a.facts['book.mol.surveyDelivered']===true:received==null&&a.facts['book.mol.surveyDelivered']==null,'Taiven needs actual delivered observer-qualified information.');
 if(state.actors[I.taiven].facts['book.mol.coverWilling'])assert(reportDone&&state.actors[I.taiven].completed['book.mol.npc.taiven_review']===1&&!!s.knowledge[I.taiven]?.['book.mol.private.review'],'Taiven’s willingness requires her own later finite review.');
 if(a.facts['book.mol.researchStanding'])assert(a.completed['book.mol.deposit_research']===1&&!!s.knowledge[I.ibery]?.['book.mol.receivedResearch'],'Research permission requires actual received account.');
 assert(Array.isArray(d.receipts)&&d.receipts.length<=128,'Invalid bounded Cyoria passage receipts.');for(const r of d.receipts){shape(r,['id','at','sequence'],'Cyoria receipt');assert(typeof r.id==='string'&&natural(r.at)&&r.at<=state.clock&&natural(r.sequence)&&r.sequence<=state.sequence,'Invalid Cyoria receipt time.');}
 return true;
}
export function syncMolClock(state){const d=state.motherOfLearning;if(!d)return state;const f=footprints[0],instance=d.instances[0];if(instance.clock.observedAt!==state.clock){const q=planWorldClock(instance,{playedAt:state.clock,visits:d.visits,expectedRevision:instance.revision},f.definition);assert(q.allowed,q.reasons.join(' '));d.instances[0]=q.nextInstance;}
 const w=state.worlds[I.world].facts;if(['offered','reachable'].includes(w['book.mol.retrieval'])&&d.retrievalOpenedAt!==null&&d.instances[0].clock.elapsed>=d.retrievalOpenedAt+90)w['book.mol.retrieval']='late';return state;}
export function nextMolBoundary(state){const d=state.motherOfLearning;if(!d||!activeMolVisit(state)||d.retrievalOpenedAt===null||!['offered','reachable'].includes(state.worlds[I.world].facts['book.mol.retrieval']))return Infinity;return state.clock+Math.max(0,d.retrievalOpenedAt+90-d.instances[0].clock.elapsed);}
const visitRoomOptions=additional=>({capacity:MOL_VISIT_CAPACITY,additional,synchronize:syncMolClock,validate:validateMolCampaignState});
export const previewMolVisitRoom=(state,additional=1)=>previewWorldVisitRoom(state,'motherOfLearning',visitRoomOptions(additional));
export const stageMolVisitRoom=(state,additional=1)=>compactEndedWorldVisits(state,'motherOfLearning',visitRoomOptions(additional));
