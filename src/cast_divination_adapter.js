// Pack-authored, source-pinned queries over native jobs. The simulation owns
// payment, attempt identity, support, time and knowledge. No accuracy RNG here.
import {validateSimulationEffect} from './simulation_contracts.js';
import {defineRitual,ritualDial,fitScore,gradeRitual} from './ritual_conditions.js';
import {energyCharge} from './energy_resources.js';
import {evaluateRule} from './rules.js';
import {DIVINATION_RELIABILITY} from './divination_law.js';
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9_.:-]*$/i.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
// An answer with no named support reads as unclear rather than inventing one (WA51).
const UNCLEAR_SIGNAL='The answer will not settle; nothing you know bears on this question yet.';
const unclearBelief=source=>`I cannot read an answer from this. Nothing I know grounds it (source scene: ${source}).`;
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const all=(...rules)=>({all:rules.filter(Boolean)});
const UNMET='The required knowledge, means or circumstances are missing.';
const unmetReasons=(rule,facts)=>!rule||!facts?[]:rule.all?rule.all.flatMap(r=>unmetReasons(r,facts)):rule.any||rule.not||!rule.reason?[]:
 (r=>r.known&&!r.met?[rule.reason]:[])(evaluateRule(rule,facts));
// interpretEffects(row,{grounded}) is a host hook: extra effects for a row's interpret step, per grounded/unclear variant
// (Klein's acting counter, lotm_be_acting.js). Absent, nothing changes.
export function defineDivinations(data,{worldId,actorId='player',group,situationId,requires,interpretEffects}={}){
 if(![worldId,actorId,group,situationId].every(id))throw Error('Invalid divination binding.');
 const commands=[],ids=new Set();
 const rowFields=new Set(['id','targetId','question','method','label','description','means','contact','requires','place','steps','ritual','dial','locator','sourceStepId','grounds','readingReliability']);
 const stepFields=new Set(['id','kind','label','description','minutes','report','costs','requires','status','signal','belief','effects']);
 for(const row of data?.queries||[]){
  if(Object.keys(row).some(k=>!rowFields.has(k)))throw Error('Unsupported query field needs its owning mechanism.');
  if(!id(row.id)||!id(row.targetId)||!text(row.question)||!text(row.method)||!text(row.label)||!text(row.description)||
   !row.means||!row.contact||row.place!=null&&!id(row.place)||!Array.isArray(row.steps)||!row.steps.length)throw Error('Invalid query: declare target, question, held means, contact and ordered steps.');
  if(row.readingReliability!=null&&(!DIVINATION_RELIABILITY.includes(row.readingReliability)||!row.place||!row.grounds))
   throw Error('A shared reading needs a place, a grounding rule and stated reliability.');
  const kinds=row.steps.map(s=>s.kind);
  // Known stages retain their order; an explicitly unknown stage carries no
  // signal, interpretation or invented work. Omitted stages stay silent.
  const rank={prepare:0,rite:1,attempt:2,interpret:3};
  const known=kinds.filter(k=>k!=='unknown');
  if(kinds.some(k=>k!=='unknown'&&!Object.hasOwn(rank,k))||known.some((k,i)=>i&&rank[k]<rank[known[i-1]])||
   ['prepare','attempt','interpret'].some(k=>known.filter(x=>x===k).length>1))throw Error('Query needs ordered known stages or explicit unknown stages.');
  const ritual=row.ritual?defineRitual(row.ritual):null,dial=ritual?ritualDial(worldId,row.dial):null;
  // Compile the existing grader's supported exact/substitute cases into native
  // predicates. World laws can replace this first-slice support policy later.
  const riteSupport=ritual&&{all:ritual.conditions.map(c=>({any:[c.exact.rule,...c.substitutes.filter(s=>fitScore(c.principle.wants,s.tags)>=dial.floor).map(s=>s.rule)]})),reason:'The prepared rite lacks its stated support.'};
  const phaseKey=`divination.${row.id}.phase`,support=all(requires,row.requires,row.means,row.contact,riteSupport);
  let previous;
  for(const step of row.steps){
   if(Object.keys(step).some(k=>!stepFields.has(k)))throw Error('Unsupported rite effect needs its body, place or ability owner.');
   const commandId=`${row.id}.${step.id}`;
   if(!id(step.id)||ids.has(commandId)||!text(step.label)||!text(step.description)||!Number.isSafeInteger(step.minutes)||step.minutes<1||!text(step.report))throw Error('Invalid ordered query step.');
   ids.add(commandId);
   const gated=row.grounds&&['attempt','interpret'].includes(step.kind);
   for(const v of gated?[{suffix:'',grounded:true},{suffix:'.unclear',grounded:false}]:[{suffix:'',grounded:null}]){
   const cid=commandId+v.suffix,groundedKey=`divination.${row.id}.grounded`;
   const readingReliability=step.kind==='attempt'&&row.readingReliability;
   const costs=structuredClone(step.costs||[]);
   // B4: an energy use is a legal spend (the engine refuses an empty pool or a strained method); stock costs keep their negative amount.
   if(!Array.isArray(costs)||costs.some(c=>c.type==='energy'?c.operation!=='use'||!c.energyId:!['resource','item','vital'].includes(c.type)||!Number.isFinite(c.amount)||c.amount>=0))throw Error('Declare explicit spent stock through a native cost.');
   const phase=previous&&eq(`actor.${phaseKey}`,previous,'Complete the preceding rite step first.');
   const effects=[{type:'fact',scope:'actor',actor:actorId,key:phaseKey,value:step.id}];
   const basis={kind:step.kind==='interpret'?'inference':'observation',attributedTo:actorId,situationId,
    queryId:row.id,targetId:row.targetId,method:row.method,...(row.locator?{at:row.locator}:{} )};
   const receiptKey=`divination.${cid}`;
   if(gated&&step.kind==='attempt')effects.push({type:'fact',scope:'actor',actor:actorId,key:groundedKey,value:v.grounded});
   effects.push({type:'knowledge',actor:actorId,key:receiptKey,stage:step.kind==='interpret'?'interpreted':'seen',value:step.report,basis});
   if(step.kind==='attempt'){
    if(!['signal','obscured','unanswered'].includes(step.status)||!text(step.signal))throw Error('Attempt needs a supported signal or explicit no-answer feedback.');
    effects.push({type:'knowledge',actor:actorId,key:`divination.${row.id}.signal`,stage:'seen',value:v.grounded===false?UNCLEAR_SIGNAL:step.signal,basis:{...basis,status:v.grounded===false?'unanswered':step.status,...(readingReliability?{readingReliability}:{}),...(row.grounds?{grounds:row.grounds.source,supported:v.grounded!==false}:{})}});
   }
   if(step.kind==='interpret'){
    if(!text(step.belief))throw Error('Interpretation needs a stated belief, not hidden truth.');
    effects.push({type:'knowledge',actor:actorId,key:`divination.${row.id}.interpretation`,stage:'interpreted',value:v.grounded===false?unclearBelief(row.grounds.source):step.belief,basis:{...basis,evidence:[`divination.${row.id}.signal`]}});
   }
   if(step.effects!=null&&!Array.isArray(step.effects))throw Error('Rite effects need a list.');
   if(step.kind==='interpret'&&interpretEffects)for(const e of interpretEffects(row,{grounded:v.grounded})){validateSimulationEffect(e);effects.push(structuredClone(e));}
   for(const [index,spec] of (step.effects||[]).entries()){
    let effect=structuredClone(spec);
    if(!['fact','knowledge','condition','relocate'].includes(effect.type)){
     if(effect.type!=='owner-needed')effect.owner??=effect.type;
     effect.key??=`divination.${row.id}.${step.id}.owner_needed.${index}`;
     if(!id(effect.key)||!id(effect.owner))throw Error('Name the missing rite effect owner and fact.');
     effect={type:'fact',scope:'actor',actor:actorId,key:effect.key,value:`owner needed: ${effect.owner}; ${text(effect.value)?effect.value:JSON.stringify(spec)}`};
    }else{
     effect.actor??=actorId;
     if(effect.type==='knowledge')effect.basis??=structuredClone(basis);
    }
    validateSimulationEffect(effect);effects.push(effect);
   }
   const groundsRule=gated&&step.kind==='attempt'?eq(row.grounds.fact,v.grounded,v.grounded?`Nothing you know bears on this question yet (${row.grounds.source}).`:undefined):null;
   const flagRule=gated&&step.kind==='interpret'?eq(`actor.${groundedKey}`,v.grounded):null;
   commands.push({id:cid,revision:readingReliability?2:1,label:step.label,description:step.description,worldId,actorId,group,
    ...(row.place?{location:row.place}:{}),once:false,duration:step.minutes,cancellation:'refund',
    visibleWhen:all(requires||eq('actor.life','alive'),groundsRule,flagRule),requires:all(support,phase,step.requires,groundsRule,flagRule),
    completionRequires:all(support,phase,step.requires,groundsRule,flagRule),completionCoLocated:!!row.place,completionFailure:'refund',costs,effects,
    divination:{queryId:row.id,question:row.question,targetId:row.targetId,method:row.method,label:row.label,
     kind:step.kind,receiptKey,phaseKey,ritual,dial,...(readingReliability?{sharedReading:true}:{}),...(step.kind==='attempt'&&!costs.length?{cost:null}:{})}});
   }
   previous=step.id;
  }
 }
 return commands;
}
// Read the original frozen terms of an already-admitted revision 1 attempt.
export function divinationDefinitionForJob(definition, revision) {
 if(!definition?.divination?.sharedReading||revision!==1)return definition;
 const key=`divination.${definition.divination.queryId}.signal`;
 const effects=definition.effects.map(effect=>{
  if(effect.type!=='knowledge'||effect.key!==key)return effect;
  const {readingReliability,...basis}=effect.basis;
  return {...effect,basis};
 });
 return {...definition,revision:1,effects};
}
// The held pool's own policy prices the use (never a registry default): "1 Spirituality; 1 strain (pool 3 of 3)".
function energyCostText(state,actorId,e){
 const o=state.simulation?.energies?.[actorId]?.[e.energyId];if(!o)return `${e.energyId}: not held`;
 return `${energyCharge(o.policy,e)} ${o.policy.label}; ${o.policy.strainPerUse} strain (pool ${o.reserve} of ${o.policy.capacity})`;
}
export function divinationCostText(state, command, costs) {
 if(text(command.divination?.costText))return command.divination.costText;
 return costs.map(e=>e.type==='energy'?energyCostText(state,command.actorId,e):`${e.key||e.type}: ${e.amount}`).join('; ')
  ||(command.divination.cost===null?'cost not recorded':'No stock spent.');
}
export function quoteDivinations(state,commands,preview,{blocked='',decide=()=>({allowed:true}),facts=()=>({})}={}){
 return commands.flatMap(d=>{
  const q=preview(d);if(!q.visible)return [];
  // The compiled guard has no reason of its own; name the authored conditions that are known and unmet instead (UR70).
  const named=q.eligible?[]:unmetReasons(d.requires,facts(d)),said=(q.reasons||[]).flatMap(r=>r===UNMET&&named.length?named:[r]);
  const decision=decide(d),reasons=[...new Set(said)],shown=[...reasons,...(blocked?[blocked]:[]),...(!decision.allowed?[decision.reason]:[])];
  const costs=q.eligible?q.costs:d.costs;
  const m=d.divination,k=state.simulation?.knowledge?.[d.actorId]?.[m.receiptKey];
  // Frozen job effects and pack results are internal data, not a preview answer.
  // Show a record after the owning observer has actually received it.
  const known=state.simulation?.knowledge?.[d.actorId]||{};
  return [{id:d.id,queryId:m.queryId,queryLabel:m.label,question:m.question,method:m.method,perspective:'Your rite',
   label:`${d.label} · ${q.duration??d.duration} min`,description:d.description,duration:q.duration??d.duration,
   costs:structuredClone(costs),...(m.cost===null?{cost:null}:{}),costText:divinationCostText(state,d,costs),
   effectText:d.description,...(k?{record:k.value}:{}),
   ...(m.kind==='attempt'&&known[`divination.${m.queryId}.signal`]?{signal:known[`divination.${m.queryId}.signal`].value}:{}),
   ...(m.kind==='interpret'&&known[`divination.${m.queryId}.interpretation`]?{belief:known[`divination.${m.queryId}.interpretation`].value}:{}),
   ...(m.ritual?{grade:gradeRitual(m.ritual,facts(d),m.dial).grade}:{}),eligible:q.eligible&&!blocked&&decision.allowed,reasons:shown}];
 });
}
export function pendingDivinationReports(state,commands,worldId){
 return commands.some(d=>{const k=state.simulation?.knowledge?.[d.actorId]?.[d.divination.receiptKey];
  return k&&state.worlds?.[worldId]?.facts?.[`divination.reported.${d.id}`]!==k.cause;});
}
export function settleDivinationReports(state,commands,worldId){
 const facts=state.worlds?.[worldId]?.facts;if(!facts)return [];
 return commands.flatMap(d=>{const k=state.simulation?.knowledge?.[d.actorId]?.[d.divination.receiptKey],marker=`divination.reported.${d.id}`;
  if(!k||facts[marker]===k.cause)return [];facts[marker]=k.cause;
  return [{text:k.value,at:k.at,kind:'events',actor:d.actorId,place:state.simulation.people[d.actorId]?.location}];
 });
}
