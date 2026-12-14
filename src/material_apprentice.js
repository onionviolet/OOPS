// W1: original local repair work. Facts, sources and stock use their existing
// owners; this planner has no save slice or inventory of its own.
import {quoteBinding,testedKey} from './hide_binding.js';
import {registerMemoryTopic} from './person_memory_effects.js';
import {gradeLot,fitLine} from './lot_material.js';
import {nativeMaterialFor} from './native_material_catalogue.js';
import {check} from './basics.js';
import {planProcessedMaterial} from './material_lineage.js';
import {treatmentOf} from './material_treatment.js';
export const MENDER_SOURCE='frontier.mender.fitted';
export const menderCapabilities=[{id:'frontier.fitted_repair',label:'Fitted repair',stacking:'max',providers:[]}];
export const menderSources=[{id:MENDER_SOURCE,revision:1,label:'Practiced fitting',kind:'technique',origin:'trained',grants:[{capability:'frontier.fitted_repair',amount:1}]}];
const LOG='{"id":"Rough wood log"}',KIT='Portable leatherworking kit';
export const MENDER_ACTIONS=Object.freeze({lesson:'Study hide preparation with the craftsman · 5 min',shift:'Help with local repairs · 5 min'});
const parsed=k=>{try{return JSON.parse(k);}catch{return {};}};
const fittingCost = route => route === 'oiled' ? 1 : 2;
// A3 proposal (2026-12-13): the taught kit fits the prepared hide on a wooden frame,
// which carries part of the load. Quality comes from the lot's own properties
// (lot_material.js), not from a constant per treatment. The lining reads the hide
// and the kit that cuts it.
export const FRAME={name:'fit on a wooden frame',fiber:50,hardness:5};
const kitGrade = lot => gradeLot(lot,'kit',FRAME);
const liningGrade = (lot,kitQ) => {const g=gradeLot(lot,'lining');return g&&g.quality!=null?{...g,quality:Math.round((0.75*g.quality+0.25*(kitQ??60))/5)*5}:g;};
const isPelt = id => !!nativeMaterialFor(id)?.tags.includes('pelt');

// A3 relationship proposal (2026-12-14, provisional): the craftsman notices the first
// sound kit you make from each kind of hide at his bench while he is there. Once per
// kind, so it cannot be farmed; his manner (reactionLine) carries it for weeks.
export const WITNESS_TEXT='Watched you make a sound kit from a hide he had not seen you work.';
registerMemoryTopic({causePrefix:'mender:',topic:'bench_kit',phrase:'he watched you make a sound kit at his bench'});
function witnessed(q,key,facts,here) {
 const kind=testedKey(key)?.replace('mender.tested.','mender.shown.');
 if(!q?.eligible || q.outcome!=='full' || !here || !kind || facts[kind]) return q;
 return {...q,effects:[...q.effects,{type:'fact',actor:'player',scope:'actor',key:kind,value:true},
  {type:'relationship',actor:'oldCraftsman',target:'player',axis:'respect',amount:1,text:WITNESS_TEXT}],
  summary:q.summary+' The old craftsman looks the kit over and nods.'};
}
export function repairerLots(inventory) {
 return Object.entries(inventory).flatMap(([key, row]) => {
  const item=parsed(key);
  if(row.count<1 || !isPelt(item.id)) return [];
  const route=treatmentOf(key);
  if(!['smoked','oiled'].includes(route)) return [];
  const at=item.lineage.history.at(-1).at;
  const quality=item.lineage.facts?.quality ?? item.quality;
  const completeness=item.lineage.facts?.completeness;
  const detail=[item.id!=='Rat pelt'&&item.id,completeness,quality!=null&&`pelt quality ${quality}`].filter(Boolean).join(' · ');
  return [{key,route,count:row.count,label:`${route==='smoked'?'Smoked':'Oiled'}${detail?' · '+detail:''} · ${row.count} left · batch ${at}`}];
 });
}

export function repairerLabel(action,route,lot,kitQuality) {
 const cost=fittingCost(route);
 if(action==='advance') return `Demonstrate fitting · ${cost} ${route} pelt${cost===1?'':'s'}`;
 const g=action==='tool'?kitGrade(lot):kitQuality!=null?liningGrade(lot,kitQuality):null;
 const grade=!g?'':g.quality==null?' · will not hold':` · quality ${g.quality}${g.outcome==='partial'?' (weak)':''}`;
 if(action==='tool') return `Make portable kit${grade} · 1 ${route} pelt + 1 log`;
 return `Cut lining${grade} · 1 ${route} pelt · keep kit`;
}

export function quoteMender({action,lotKey,toolKey,state,inventory,world,location,craftsmanHere,craftsmanTaught,blocked,materialClock=state.clock,capability=0,toolCondition=()=>100}){
 try{
  check(!blocked,blocked);check(world==='base.frontier'&&location==='Village','Use this local repair bench in Village.');
  const requestAction=action,[operation,route]=action.split(':');action=operation;
  const a=state.actors.player,known=a.facts['mender.methodsKnown']===true,worked=a.facts['mender.repairShift']===true;
  const spend=[],receive=[],effects=[],fact=(key,value=true)=>effects.push({type:'fact',actor:'player',scope:'actor',key:'mender.'+key,value});
  const take=(key,n)=>{check((inventory[key]||0)>=n,'Keep enough of the exact owned lot for this work.');spend.push({key,count:n});};
  let minutes=0,summary='';
  if(action==='lesson'||action==='shift'){
   check(craftsmanHere,'Meet the living available old craftsman at his Village bench.');
   // W-OOPS3 (Dec 14): his bench lesson follows his first talk, where he hands over the old tools. Unknown (undefined) stays open for callers without the flag.
   check(action!=='lesson'||craftsmanTaught!==false,'Talk with the old craftsman first: he hands you the old tools before teaching at his bench.');
   check(action==='lesson'?!known:known&&!worked,action==='lesson'?'You already recorded this preparation lesson.':'Study the preparation lesson before this repair shift, or continue ordinary workshop work.');
   minutes=5;fact(action==='lesson'?'methodsKnown':'repairShift');summary=action==='lesson'?'You compare smoke-set fur with oil-softened hide. The recorded preparation methods explain their later uses.':'You help fit and inspect the craftsman’s repair pieces. This completed local shift prepares your own fitting demonstration.';
  }else{
   check(known,'Study the craftsman’s preparation lesson first.');
   if(action==='bind') return witnessed(quoteBinding({action:requestAction,key:lotKey,inventory,world,materialClock,facts:a.facts}),lotKey,a.facts,craftsmanHere);
   const lot=lotKey ?? Object.keys(inventory).find(k=>{
    if(!isPelt(parsed(k).id)) return false;
    const kind=treatmentOf(k);
    return kind && (!route||kind===route) && inventory[k]>=(action==='advance'?fittingCost(kind):1);
   });
   check(lot && inventory[lot]>0 && isPelt(parsed(lot).id) && treatmentOf(lot) &&
    (!route || treatmentOf(lot)===route),lotKey?'That lot is unavailable. Choose another treated lot.':'Use Prepare hides to smoke or oil three pelts.');
   const treatment=treatmentOf(lot),oiled=treatment==='oiled';
   if(action==='tool'){
    const g=kitGrade(lot);
    check(g.outcome!=='stiff',`${fitLine(g)}. Too stiff for the frame. Oil the hide or choose a suppler lot.`);
    check(g.outcome!=='fail',`${fitLine(g)}. Too little fiber even on a frame. ${g.steps.slice(1).join(' · ')}. Use whole or better-graded pelts.`);
    check(inventory[LOG]>=1,'Bring one rough wood log for the kit.');
    take(lot,1);take(LOG,1);
    const product=planProcessedMaterial({stock:inventory,inputs:spend.map(r=>({item_key:r.key,count:r.count})),output:{id:KIT,family:'workshop-tool',count:1,quality:g.quality},process:{id:'mender.fit_tool',revision:2,at:materialClock,world_id:world,parameters:{treatment,fiber:g.fiber,hardness:g.hardness,fit:g.permille,outcome:g.outcome,waste:'trimmed hide and wood'}}});
    receive.push({key:product.item_key,count:1});summary=`Quality ${g.quality} kit${g.outcome==='partial'?', loosely bound':''}. ${g.steps.join(' · ')} · ${fitLine(g)}. Open Use a kit at this bench. Below quality 60 the binding can tear a piece.`;
   }else if(action==='advance'){
    check(worked,'Complete a local repair shift before demonstrating your fitting.');check(!a.sources[MENDER_SOURCE],'You already retain this fitting capability.');
    check(inventory[lot]>=fittingCost(treatment),'Choose a lot with two smoked pelts or one oiled pelt.');
    take(lot,fittingCost(treatment));effects.push({type:'source',actor:'player',sourceId:MENDER_SOURCE,operation:'grant',origin:'trained',awakened:true,active:true});fact('advancementPreparation',treatment);
    summary=`You demonstrate fitting. ${oiled?'One flexible piece is':'Two smoke-set pieces are'} consumed. With a kit and an oiled rat pelt you can now cut a lining.`;
   }else if(action==='fine'){
    check(capability>=1,'Earn and activate practiced fitting before this precision operation.');
    const kits=Object.keys(inventory).filter(k=>inventory[k]>0&&parsed(k).id===KIT);
    check(kits.length,'Carry a portable leatherworking kit.');
    if(toolKey==null && kits.length===1)toolKey=kits[0];
    check(toolKey,'Choose a kit for the lining.');
    check(kits.includes(toolKey)&&toolCondition(toolKey)>0,'Choose a working kit you still carry.');
    const tool=toolKey;
    check(parsed(lot).id==='Rat pelt','This lining pattern is cut from rat pelt. Other hides go to kits or the binding trial.');
    const g=liningGrade(lot,parsed(tool).quality);
    check(g.outcome!=='stiff',`${fitLine(g)}. Too stiff for a lining. Oil the hide first.`);
    check(g.outcome!=='fail',`${fitLine(g)}. Too little fiber for a lining.`);
    take(lot,1);const quality=g.quality;
    const product=planProcessedMaterial({stock:inventory,inputs:[{item_key:lot,count:1}],output:{id:'Processed rat pelt',family:'animal-hide',count:1,quality},process:{id:'mender.fine_lining',revision:1,at:materialClock,world_id:world,parameters:{tool,treatment,capability:'frontier.fitted_repair',fiber:g.fiber,hardness:g.hardness,fit:g.permille}}});receive.push({key:product.item_key,count:1});
    summary=`You cut a lining from one ${treatment} pelt with a quality ${parsed(tool).quality} kit. Look for Processed rat pelt (${quality}% quality) in Inventory. You keep the kit.`;
   }else throw Error('Choose a known repairer operation.');
  }
  effects.push({type:'knowledge',actor:'player',key:'mender.'+action,stage:'understood',value:summary});
  const made={eligible:true,action:requestAction,spend,receive,effects,minutes,summary,sequence:state.sequence,...(action==='fine'?{toolKey}:{})};
  return action==='tool'?witnessed({...made,outcome:kitGrade(spend[0].key).outcome},spend[0].key,a.facts,craftsmanHere):made;
 }catch(e){return {eligible:false,action,reason:e.message};}
}
