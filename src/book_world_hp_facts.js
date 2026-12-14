import {towerFacts} from './hp_tower.js';
import {rackDrill,RACK_DRILL} from './hp_rack_drill.js';
import {hpSchoolLife,hpTradeLife,hpSpellRows} from './world_packs/book_hp_life_data.js';
import {hpLeadLife} from './world_packs/book_hp_lead_life_data.js';
import {getHpLeadCast} from './book_world_hp_lead_pack.js';
import {hpLeadFlightFacts} from './book_world_hp_lead_flight.js';
import {hpLeadDuelFacts} from './book_world_hp_lead_duel.js';
import {hpLeadHalloweenFacts} from './book_world_hp_lead_halloween.js';
import {hpLeadQuidditchFacts} from './book_world_hp_lead_quidditch.js';
import {hpLeadMirrorFacts} from './book_world_hp_lead_mirror.js';
import {hpLeadFlamelFacts} from './book_world_hp_lead_flamel.js';
import {hpLeadNorbertFacts} from './book_world_hp_lead_norbert.js';
import {hpLeadFinaleFacts} from './book_world_hp_lead_finale.js';
// HP-local clock projection. Shared simulation owns all elapsed time, jobs and skill settlement.
import {recurringWindow} from './world_rhythm.js';
import {hpLessonFacts} from './book_world_hp_lessons.js';
import {hpDayFacts} from './book_world_hp_day.js';
import {hpExamFacts} from './book_world_hp_exams.js';
import {hpLeadSpellFacts} from './hp_lead_spells.js';
import {hpCharmRows} from './read_models/hp_charm_bridge.js';
const morning={period:1440,opens:540,closes:660},afternoon={period:1440,opens:780,closes:900};
const teachingDay=day=>day<70&&day%7<5;
// Settlement checks the open window too. Finishing at closing time is late.
const lastStart=(slot,duration)=>slot.closes-duration-1;
const startBy={charms:lastStart(morning,30),plants:lastStart(afternoon,30),assessment:lastStart(morning,10)};
export function hpSchoolCalendar(state){
 const P='book.hp.school',opening=state.simulation?.knowledge?.player?.[P+'.opening'];
 if(state.actors?.player?.worldId!==P+'.world'||!opening)return null;
 const elapsed=Math.max(0,state.clock-opening.at),day=Math.floor((elapsed+540)/1440),minute=(elapsed+540)%1440;
 const teaching=teachingDay(day);
 const charms=teaching&&recurringWindow(morning,elapsed+540).open;
 const plants=teaching&&recurringWindow(afternoon,elapsed+540).open;
 return {day:day+1,minute,hour:Math.floor(minute/60),teaching,
  label:`Term day ${day+1} · ${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')} · ${day>=70?'term break':day%7>=5?'weekend':'teaching day'}`,
  charms,plants,charmsStart:charms&&minute<=startBy.charms,plantsStart:plants&&minute<=startBy.plants,
  assessmentStart:charms&&minute<=startBy.assessment};
}

// Only project the pupil's posted timetable, own stock and learned methods.
// Command previews still decide whether a button can run.
export function hpPupilView(state,context,calendar){
 if(!calendar)return null;
 const P='book.hp.school.',known=state.simulation.knowledge.player;
 if(!known?.[P+'timetable']||!known[P+'tutor_known'])return null;
 const inv=context.gameplay?.player?.inventory||{},count=n=>inv[JSON.stringify({id:P+n})]||0;
 const clock=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
 const {day,minute}=calendar;
 const window=(name,slot)=>{
  const last=startBy[name];
  // The visible term day is one based. Don't promise another class after term.
  let offset=minute<=last?0:1;
  while(offset<7&&!teachingDay(day-1+offset))offset++;
  const next=offset===7?null:(offset===0?'Today':offset===1?'Tomorrow':'Day '+(day+offset))+' at '+clock(slot.opens);
  return {open:calendar[name+'Start'],until:clock(last),next,later:offset===0&&minute<slot.opens?clock(slot.opens):null};
 };
 const powers=state.simulation.powers?.player,resources=state.actors.player.resources||{};
 const method=name=>({learned:!!powers?.[P+name]?.owned,practice:powers?.[P+name]?.mastery||0});
 const drill=context.structuredNative?.extensions?.some(e=>e.id===RACK_DRILL)?rackDrill(state):null;
 if(drill){
  if(drill.inTime)drill.until=clock((minute+drill.startWithin)%1440);
  // The offer can disappear on completion. A second identical result
  // still counts, even though neither the offer nor the note changed.
  drill.completed=Object.fromEntries(Object.entries(state.actors.player.completed||{})
   .filter(([id])=>id.startsWith(RACK_DRILL+'.')));
 }
 return {charms:window('charms',morning),plants:window('plants',afternoon),assessment:window('assessment',morning),
  drill,
  timeForBoth:calendar.charmsStart && minute+30<=startBy.charms,
  allowance:resources[P+'allowance']||0,debt:resources[P+'debt']||0,
  paper:count('paper'),feathers:count('feather'),rack:count('raised_feather'),sets:count('glass_shards'),panes:count('glass_pane'),
  levitation:method('levitation'),repair:method('repair_glass'),passed:!!known[P+'assessed_repair.passed'],given:!!known[P+'assessed_repair.contributed']};
}
export function hpFacts(state,context={}){
 const world=state.actors?.player?.worldId,trade=world==='book.hp.trade.world',c=hpSchoolCalendar(state);
 // The lead life's day index (anchor 08:00 on day 0), for gates such as the 1 September arrival; the profile's own arithmetic.
 if(world==='book.hp.lead.world'){const opening=state.simulation?.knowledge?.player?.['book.hp.lead.opening'];
  return opening?{'hp.lead.day':Math.floor((Math.max(0,state.clock-opening.at)+480)/1440),...hpLessonFacts(state,context),...hpDayFacts(state,context),...towerFacts(state,context),...hpExamFacts(state,context),...hpLeadSpellFacts(state),...hpLeadFlightFacts(context),...hpLeadDuelFacts(context),...hpLeadHalloweenFacts(context),...hpLeadQuidditchFacts(context),...hpLeadMirrorFacts(context),...hpLeadFlamelFacts(context),...hpLeadNorbertFacts(context),...hpLeadFinaleFacts(context)}:{};}
 if(trade)return {'hp.trade.wandReady':(context.gameplay?.player?.inventory?.[JSON.stringify({id:'book.hp.trade.wand'})]||0)>0};
 if(!c)return {};
 const inv=context.gameplay?.player?.inventory||{},P='book.hp.school',held=n=>(inv[JSON.stringify({id:P+'.'+n})]||0)>0;
 const drill=rackDrill(state);
 return {'structured.extension.book.hp.school.assessed_repair.admitted':!!context.structuredNative?.extensions?.some(e=>e.id==='book.hp.school.assessed_repair'&&e.revision===1),
  'hp.rack.inTime':drill.inTime,'hp.rack.open':drill.open,'hp.rack.collect':drill.basket>0,
  'hp.rack.classPane':drill.classPane,'hp.rack.personalPane':held('glass_pane'),
  'hp.school.assessmentStart':c.assessmentStart,
  'hp.school.wandReady':held('wand')||held('practice_wand'),'hp.school.charmsOpen':c.charms,'hp.school.plantsOpen':c.plants,
  'hp.school.charmsStart':c.charmsStart,'hp.school.plantsStart':c.plantsStart};
}

export function hpLifeStatus(state,context={}){
 const P=state.actors?.player?.worldId?.replace(/\.world$/,''),a=state.actors?.player;
 if(!['book.hp.school','book.hp.trade'].includes(P))return [];
 const r=a.resources,unit=P.endsWith('school')?'allowance':'coins';
 const rows=[{label:'Current local means',value:`${r[P+'.'+unit]||0} local units · ${r[P+'.debt']||0} debt units`}];
 if(P.endsWith('trade'))rows.push({label:'Counter till',value:`${state.actors[P+'.merchant']?.resources[P+'.coins']||0} trade units`});
 const assessment=state.simulation.knowledge.player?.['book.hp.school.assessed_repair.passed'],contribution=state.simulation.knowledge.player?.['book.hp.school.assessed_repair.contributed'];
 if(assessment&&P.endsWith('school'))rows.push({label:'Assessed repair',value:assessment.value});
 if(contribution&&P.endsWith('school'))rows.push({label:'Classroom contribution',value:contribution.value});
 const inv=context.gameplay?.player?.inventory||{},count=n=>inv[JSON.stringify({id:P+'.'+n})]||0;
 if(P.endsWith('trade'))rows.push({label:'Owned stock',value:`${count('glass_shards')} complete fragment sets · ${count('glass_pane')} repaired panes`});
 if(P.endsWith('school'))rows.push(...hpCharmRows(state,hpSchoolCalendar(state),hpSpellRows,count,rackDrill(state).basket));
 else for(const [id,p]of Object.entries(state.simulation.powers.player||{}))if(id.startsWith(P+'.'))rows.push({label:'Glass repair',value:`${p.owned?'learned':'not learned'} · ${p.mastery} practice steps · ${p.executions} executions`});
 return rows;
}

export function hpCalendarBinding(state){
 const life=[hpSchoolLife,hpTradeLife,hpLeadLife].find(l=>state?.actors?.player?.worldId===l.world.id);
 const opening=life&&state.simulation?.knowledge?.player?.[life.id+'.opening'];
 const instance=life&&state.worlds?.[life.world.id]?.facts?.[life.id+'.instance'];
 // The opening has a stated Saturday. In the source school route, the
 // weekday from the household clock would conflict with the stated scenes.
 if(!opening||!instance)return null;
 const school=life===hpLeadLife&&getHpLeadCast()?.schoolWeek&&state.actors.player.facts['hp.lead.atSchool'];
 const profile=life===hpLeadLife?{...life.calendarProfile,showWeekday:!school,...(school?{label:'School days'}:{})}:life.calendarProfile;
 return {profile,instanceId:instance,elapsed:Math.max(0,state.clock-opening.at)};
}
