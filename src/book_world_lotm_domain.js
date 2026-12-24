import {itemSafetyFacts} from './book_world_lotm_item_safety.js';
import {amuletWorkshopRecords} from './lotm_amulet_crafting.js';
import {tingenMishapRecords} from './lotm_amulet_protection.js';
import {configureConstables} from './book_world_lotm_constables.js';
import {remotePresenceFacts} from './place_remote_presence.js';
import {tentIncidentFacts} from './lotm_tent_incident.js';
import {castObjectCommands,castTentData} from './book_world_lotm_cast_host.js';
import {normalizeKj3aaNotesEnvelope} from './lotm_kj3aa_notes.js';
import {getPrivateLotmCast} from './book_world_lotm_cast_days.js';
import {retainLenderStockJob} from './lotm_charm_lender_stock.js';
import {normalizeResponseLoanEnvelope,retainResponseChoiceJobs} from './lotm_charm_response.js';
// Tingen Seer slice native domain (LIP3/LIP4). Registers through the domain registry (AR2): the
// save envelope is validated by book_world_lotm_envelope.js, native sleep joins through wake/tick,
// and the panel mounts with the other domains. main.js makes one configureLotm call.
import {castNeedsFullContext,castCharmUpkeepFacts,CAST_EAGER_PEOPLE_LIMIT,castPlaces,installCast,restoreUnavailableCast,castAvailable,lotmCastLife,dormantCastPlace,castLocalClock,lotmBe} from './book_world_lotm_cast_host.js';
import {registerDomain,domainRegistry} from './domain_registry.js';
import {registerDutySet} from './duties_domain.js';
import {LOTM_DUTIES,LOTM_RENT,lotmRentDefs,LOTM_CIVIL_DUTIES,LOTM_CIVIL_DUTY_ID,LOTM_GUARD_DUTIES,LOTM_GUARD_DUTY_ID} from './book_world_lotm_duties.js';
import {lotmDutyHeld} from './book_world_lotm_positions.js';
import {registerUpcomingSource} from './upcoming_strip_ui.js';
import {registerReady} from './ready_rows.js';
import {registerOpeningSteps} from './opening_steps.js';
import {lotmNextStep,lotmFirstRows} from './lotm_first_steps.js';
import {readPort} from './ui_ports.js';
import {registerWorkAttention} from './work_attention.js';
import {registerWorkTarget} from './ui/status_line.js';
import {copyFileAttention} from './lotm_copy_routine.js';
import {expandWorkspaceModule} from './workspace_layout.js';
import {lotmWorkRows,mountPayLedgerTab,mountLotmBio} from './lotm_work_day.js';
import {registerLineOwner} from './ui/next_steps.js';
import {wageView,wageWords} from './book_world_lotm_wage.js';
import {registerBoxTab} from './ui/box_tabs.js';
import {lotmFacts} from './book_world_lotm_actions.js';
import {lotmDivinationFacts} from './book_world_lotm_div_supply.js';
import {lotmActFacts} from './book_world_lotm_acts_host.js';
import {createLotmHost,lotmSimulationContexts} from './book_world_lotm_host.js';
import {createLotmPanel} from './book_world_lotm_ui.js';
import {lotmPeople} from './book_world_lotm_content.js';
import {LOTM_IDS as I,LOTM_LOCATIONS as L} from './book_world_lotm_ids.js';
import {registerLocalClockSource} from './today_strip.js';
import {registerOwnedWorkPanel} from './adventure_notebook.js';
import {createCastLocationRestore,createAfterPlaces} from './cast_location_restore.js';
import {placeDescriber,registerPlaceDescription,setPlaceRedraw} from './place_descriptions.js';
import {lotmStreetLine} from './book_world_lotm_events.js';
import {LOTM_STREET_PLACES} from './lotm_street_events.js';
import {configureHeatPurse} from './heat.js';
let host=null,panel=null,ports=null,castLocationRestore=null;
registerWorkTarget(()=>panel?.runningWorkTarget());
registerWorkAttention({worldId:I.world,read:()=>copyFileAttention(ports?.state()),open:()=>{
 if(!copyFileAttention(ports?.state()))return false;
 return expandWorkspaceModule('lotm')?panel?.openCopyQuestion()===true:false;
}});
registerLocalClockSource(()=>{const state=ports?.state(),place=ports?.location();
 return place&&place===state?.simulation?.people?.player?.location?castLocalClock(state):null;});
registerOwnedWorkPanel((_work,definition)=>definition?.group==='book_lotm'?'lotm_panel':null);
// Klein's streets (PS143): what the Tingen event book has going on at a place shows in its description.
const describeTingen=(id,base)=>placeDescriber(id,base,()=>ports?.state());
for(const place of LOTM_STREET_PLACES)registerPlaceDescription(place,s=>lotmStreetLine(s,place,{days:getPrivateLotmCast()?.bindings?.days||[]}));
// Definitions create locked placeholders only. The supervisor's stock is seeded once by enrollment (AR3).
function register({NPC,NPCRegistry,SafeLocation,locations}){
 for(const p of lotmPeople){const npc=new NPC({id:p.id,name:p.label,levelable:structuredClone(p.vitals),is_unlocked:false,description:p.description});npc.reputation={};NPCRegistry.add(p.id,npc);}
 for(const {id,name} of [...Object.values(L).map(id=>({id,name:id})),...castPlaces])locations[id]=new SafeLocation({id,name,is_unlocked:true,npcs:[],connected_locations:[],is_under_roof:true,is_temperature_static:true,static_temperature:20,light_level:'normal',
  tags:{book_world_lotm:true},entrance_rewards:{},description:'Gas lamps, fog and the smell of coal. The probationer branch keeps its own hours.',getDescription:describeTingen(id,'Gas lamps, fog and the smell of coal. The probationer branch keeps its own hours.'),stations:[{id:'lotm-workroom',name:'Tingen workroom',description:'Your supervisor, the bench and your lodging.',module:'lotm'}]});
}
const afterPlaces=createAfterPlaces();
// main.js calls this once every place of its own is registered, before it reads a save.
export const lotmPlacesRegistered=()=>afterPlaces.open();
function ensureCastLocation(id){
 const row=castPlaces.find(p=>p.id===id);if(!row||!ports)return;
 castLocationRestore.ensure(row);
}
export function configureLotm(p){
 ports=p;register(p);
 // The shell's place redraw (any world's place box, PS143): this configure call is where the composition root hands over the location port.
 setPlaceRedraw(()=>{const place=p.locations?.[p.location?.()];if(place)p.refreshLocationIdentity?.(place);});
 // FD8: Klein's weekly expense claim is kept on the BE life's own clock; the shared duties domain imports no world.
 registerDutySet('lotm',{defs:LOTM_DUTIES,state:()=>p.state(),active:st=>lotmBe(st),minute:st=>st.clock});
 // The civil clerk's weekly office report is held by the civil post (FD15): resigning the post makes this set inactive, which closes its weeks unaccounted.
 registerDutySet('lotm_civil',{defs:LOTM_CIVIL_DUTIES,state:()=>p.state(),active:st=>lotmDutyHeld(st,LOTM_CIVIL_DUTY_ID),minute:st=>st.clock});
 // The hired guard's weekly night shift is held by the guard row (W9-A): resigning or the term running out makes this set inactive.
 registerDutySet('lotm_guard',{defs:LOTM_GUARD_DUTIES,state:()=>p.state(),active:st=>lotmDutyHeld(st,LOTM_GUARD_DUTY_ID),minute:st=>st.clock});
 // Rent is a standing order on the same clock: settles through the host's purse seam, never a click.
 configureHeatPurse({balance:()=>host.purseBalance(),pay:amount=>host.payFine(amount)});
 registerDutySet('lotm_rent',{defs:LOTM_RENT,resolve:lotmRentDefs,state:()=>p.state(),active:st=>lotmBe(st),minute:st=>st.clock,purse:{balance:()=>host.purseBalance(),pay:(amount,paid)=>host.payDues(amount,paid)},money:{world:'Tingen'},
  // OB2: actual carried goods, published together with the settled arrears.
  seize:{present:()=>p.state().actors.player.worldId===I.world&&p.writable?.()!==false&&!p.restoring?.(),goods:()=>host.heldGoods(),take:(picks,plan)=>host.seizeGoods(picks,plan)}});
 castLocationRestore=createCastLocationRestore({locations:p.locations,
  createLocation:definition=>new p.SafeLocation({...definition,is_unlocked:true,npcs:[],connected_locations:[],is_under_roof:true,tags:{book_world_lotm:true},entrance_rewards:{}}),
  onResolved:place=>{if(p.location()===place.id)p.refreshLocationIdentity?.(place);},describe:describeTingen});
 import('./book_world_lotm_cast_days.js').then(({whenCastLoaded})=>whenCastLoaded()).then(pack=>{if(!pack)return;installCast(p.registry);afterPlaces.run(()=>{if(pack.people.length<=CAST_EAGER_PEOPLE_LIMIT)for(const {id} of castPlaces)ensureCastLocation(id);else ensureCastLocation(pack.host.profile.start);for(const id of Object.keys(p.locations))ensureCastLocation(id);panel?.render();});});
 host=createLotmHost({...p,ensureCastLocation});
 configureConstables({plan:minutes=>host.sentencePlan(minutes)});
}
function restoreMissingCast(envelope){
 if(!ports||!lotmCastLife(envelope.expansion))return;
 const place=id=>castLocationRestore.retain(id);
 restoreUnavailableCast(envelope.expansion,ports.registry,place);
 retainLenderStockJob(envelope.expansion,ports.registry);
 retainResponseChoiceJobs(envelope.expansion,ports.registry);
 normalizeResponseLoanEnvelope(envelope);
 if(castAvailable){
  normalizeKj3aaNotesEnvelope(envelope,castObjectCommands);
  ensureCastLocation(envelope.expansion.simulation?.people?.player?.location);
  for(const id of Object.keys(envelope.locations||{}))ensureCastLocation(id);
  return;
 }
 for(const id of Object.keys(envelope.locations||{}))if(dormantCastPlace(id))place(id);
}
function workshopPanelView(selection,options) {
 const state=ports.state(),view=host.view(selection,options),records=[...amuletWorkshopRecords(state),...tingenMishapRecords(state)];
 if(!records.length||!Array.isArray(view.records))return view;
 return {...view,records:[...view.records,...records].sort((a,b)=>(a.at??0)-(b.at??0))};
}
registerUpcomingSource(()=>host?.upcoming()||[]);
// D1: Klein's pay under the Find work verb in Ready now; the row draws the pay as the panel's own button does (book_world_lotm_wage.js owns the facts).
mountPayLedgerTab({registerBoxTab,read:()=>readPort('expansion')});
mountLotmBio({registerBoxTab,read:()=>readPort('expansion'),duties:()=>domainRegistry.project('duties')});
// Option 2 of the density audit (built on the recommended default): a debt line (rent missed, an advance owed) offers Pay, but only while
// the Pay page shows and the same numbers it reads still say something is owed; the link asks again when pressed.
registerLineOwner({id:'lotm-pay',matches:t=>/\b(unpaid|missed|owed|owe|behind|fined|advance)\b/i.test(t),acts:()=>{
 const v=wageView(readPort('expansion')),rent=(domainRegistry.project('duties')?.items||[]).find(d=>d.id==='lotm.rent');
 const tab=typeof document==='undefined'?null:document.querySelector('#journal_control_div [data-box-tab="pay"]');
 if(!v||!tab||tab.hidden)return [];
 const why=rent?.missed?`${rent.missed} ${rent.missed===1?'week':'weeks'} of rent behind`:v.advanceLeft?`advance ${wageWords(v.advanceLeft)} left`:'';
 if(!why)return [];
 return [{id:'open-pay',label:`Open Pay (${why})`,title:'Opens the Pay page in the Journal, where the weeks and what is owed show.',run:()=>tab.click()}];
}});
// A new clerk's first page. The workroom's view is read once a game minute at most, and only in a life these steps are for.
let clerkView=null;
const readClerk=()=>{const s=ports?.state();if(!host||!s?.lotm||s.actors?.player?.worldId!=='book.lotm.tingen'||lotmCastLife(s))return clerkView=null;
 const key=host.pulse()+s.clock;if(clerkView?.key!==key)clerkView={key,view:host.view()};return clerkView.view;};
const openAct=id=>{if(expandWorkspaceModule('lotm'))panel?.openAct(id);};
registerOpeningSteps('lotm',()=>{const step=lotmNextStep(readClerk());return step&&{...step,place:'Tingen workroom',...(step.control?{go:()=>openAct(step.control)}:{})};});
registerReady({id:'lotm-first',label:'Your day',rows:()=>lotmFirstRows(readClerk(),{open:openAct})});
registerReady({id:'lotm-work',label:'Your work',verb:'work',rows:()=>lotmWorkRows(readPort('expansion'),{
 collect:()=>{host.collectWage();panel?.render();},open:()=>{if(expandWorkspaceModule('lotm'))panel?.openWage();},
 shift:host?.shiftRead(),openShift:id=>{if(expandWorkspaceModule('lotm'))panel?.openShift(id);}
})});
registerDomain({id:'lotm',deps:[],validate:(_slice,envelope)=>restoreMissingCast(envelope),tick:minutes=>host?.tick(minutes),refresh:()=>panel?.render(),
 commands:{continueDay:()=>host?.continueDay(),reviseCommissionEarmark:amount=>host.reviseCommissionEarmark(amount),restoreSleep:()=>host?.restoreSleep(),wake:()=>host?.wake(),enrollBeFresh:()=>host.enroll('be',{independent:true}),enrollProbationerFresh:()=>host.enroll('probationer',{independent:true,fresh:true})},
 projection:(kind,...args)=>kind==='castContext'?castNeedsFullContext(...args):kind==='contexts'?lotmSimulationContexts(...args):kind==='facts'?{...lotmFacts(...args),...lotmDivinationFacts(...args),...lotmActFacts(...args),...castCharmUpkeepFacts(...args),...itemSafetyFacts(args[0],getPrivateLotmCast()?.itemSafety),...remotePresenceFacts(args[0],getPrivateLotmCast()?.householdActs),...tentIncidentFacts(args[0],castTentData)}:host?.view(),
 panels:[()=>{panel=createLotmPanel({read:workshopPanelView,pulse:()=>host.pulse(),reviseCommissionEarmark:amount=>host.reviseCommissionEarmark(amount),discovered:()=>host.discovered(),observer:()=>host.observer(),beginWait:id=>host.beginWait(id),act:id=>host.act(id),cancel:id=>host.cancel(id),move:id=>host.move(id),enroll:profile=>host.cross(profile),home:ports.home(),duties:()=>domainRegistry.project('duties'),tieAsk:id=>host.tieAsk(id),homeAct:request=>domainRegistry.command('homes','execute')(domainRegistry.command('homes','quote')(request)),attend:dutyId=>dutyId===LOTM_GUARD_DUTY_ID?host.standWatch():dutyId==='lotm.expense_claim'?host.fileExpense():domainRegistry.command('duties','attend')({dutyId}),resign:id=>host.resign(id),signGuard:()=>host.signGuard(),lawRoute:(id,route)=>host.lawRoute(id,route),collectGuard:()=>host.collectGuardPay(),startWage:()=>host.startWage(),collectWage:()=>host.collectWage(),shiftRead:()=>host.shiftRead(),workShift:kind=>host.workShift(kind),setOrder:(dutyId,policy)=>domainRegistry.command('duties','setOrder')({dutyId,policy})});}]});
