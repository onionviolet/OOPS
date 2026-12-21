// Authored ordinary local, not a canon person or encounter. The bakery setting
// is grounded in English v1 ch4 P060–076; the visit and its times are fill.
import {formatDuration} from './number_format.js';
import {castCalendar} from './lotm_cast_calendar.js';
import {CIRCUS_NOTICE} from './lotm_circus_notice.js';
const P='book.lotm.bakery_customer.';
export const BAKERY_CUSTOMER=Object.freeze({id:'lotm.person.edwin-cole',visit:P+'bread',read:P+'notice',directions:P+'directions',answer:P+'answer',answerSquare:P+'answer_square',fullAnswer:P+'full_answer',caution:P+'caution',concern:P+'concern',warn:P+'warn',warning:P+'warning',from:555,to:565,squareUntil:600,detour:590,walk:2,returnAt:610,returnUntil:625,intention:P+'intention',arrival:P+'arrival',observed:P+'observed'});
const C=BAKERY_CUSTOMER;
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const note=(actor,key,value)=>({type:'knowledge',actor,key,stage:'seen',value,basis:{kind:'observation',attributedTo:actor,situationId:'book.lotm.tingen.canon_beside',provenance:'emergent'}});
export function bakeryCustomerPack(pack){
 if(!pack.places?.some(p=>p.indexId==='lotm.place.sline-bakery')||pack.people.some(p=>p.id===C.id))return pack;
 return {...pack,people:[...pack.people,{id:C.id,indexId:C.id,name:'Edwin Cole',tier:'role',source:'fill'}]};
}
export function bakeryCustomerData(pack,notice,tent,inquiry){
 if(!notice||!pack.people.some(p=>p.id===C.id))return null;
 // Use the existing walkable square, rather than the duplicate source-only
 // "City Square" record that has no native travel route.
 const square=pack.places.find(p=>p.indexId==='lotm.place.civic-square')?.id;
 const schedule=[{id:P+'stop',actor:C.id,place:notice.bakery,day:2,until:2,from:C.from,to:C.to,recurrence:'once',source:'fill',label:'I',locator:'Authored bread errand independent of the circus notice.'},
  ...(square?[{id:P+'departure',actor:C.id,place:square,day:2,until:2,from:C.to,to:C.squareUntil,recurrence:'once',source:'fill',label:'I',locator:'Authored walk through Municipal Square after the bread errand.'}]:[])];
 if(square&&tent)schedule.push({id:P+'delivery',actor:C.id,place:notice.bakery,day:2,until:2,from:C.returnAt,to:C.returnUntil,recurrence:'once',source:'fill',label:'I',locator:'Authored return to help Wendy with deliveries.'});
 const answer=(id,place,until)=>({id,operation:'use',place,targetId:C.id,minutes:1,label:'Tell Edwin where to enquire about the circus',
  description:`If you asked the reader about work, tell Edwin where you made your enquiry. He can decide whether to go. This takes one minute and costs nothing. Edwin leaves here at ${until}.`,
  report:'“I asked the reader at the tent,” you tell Edwin. “That is where I would enquire.” He thanks you and keeps hold of his bread. Whether he visits is his own decision.',
  knowledgeKey:id+'.seen',costLabel:'no fee',publicReasons:true,cancellation:'refund',
  source:{locator:'Authored local conversation at the sourced bakery',timing:'fill'},
  visibleWhen:eq('bakery.customer.interested',true),requires:{all:[eq('notice.local',true),eq('bakery.customer.here',true,'Edwin is no longer here.'),eq('bakery.customer.time',true,'Edwin is about to leave with his bread.'),eq('bakery.customer.canAnswer',true,'Ask the circus reader about work before offering directions.'),eq('bakery.customer.answered',false,'You already told Edwin where you enquired.')]},
  effects:[note(C.id,C.directions,'The flyer worker says they asked the reader at the circus tent about work.')]});
 const acts=[answer(C.answer,notice.bakery,'09:25')];
 if(square)acts.push(answer(C.answerSquare,square,'10:00'));
 if(square&&tent&&inquiry){
  const directions=acts.find(a=>a.id===C.answerSquare);
  const timing=note(C.id,C.warning,`The worker waited ${formatDuration(inquiry.minutes)} to ask about work. Wendy expects me by 10:10.`);
  acts.push({...directions,id:C.fullAnswer,knowledgeKey:C.fullAnswer+'.seen',
   label:`Give Edwin directions and mention the ${formatDuration(inquiry.minutes)} wait`,
   description:'Tell him where you asked and how long it took in one minute. He decides at 09:50 whether he can fit the trip in.',
   report:`“Ask the reader at the tent. I waited ${formatDuration(inquiry.minutes)}.” Edwin glances at the clock. “Wendy needs me back by ten past.”`,
   visibleWhen:eq('bakery.customer.canExplain',true),
   requires:{all:[...directions.requires.all,eq('bakery.customer.canExplain',true,'You need your own experience of the queue and a chance to speak.'),
    eq('bakery.customer.undecided',true,'Edwin decides at 09:50.')]},
   effects:[...directions.effects,timing]});
  acts.push({
  id:C.warn,operation:'use',place:square,targetId:C.id,minutes:1,
  label:`Tell Edwin about your ${formatDuration(inquiry.minutes)} wait`,
  description:'He has directions. Share how long you waited before he sets off at 09:50. Wendy is counting on him at 10:10.',
  report:`You tell Edwin how long the enquiry took you (${formatDuration(inquiry.minutes)}). He looks up at the clock. “I promised Wendy I’d be back by ten past.”`,
  knowledgeKey:C.warn+'.seen',costLabel:'no fee',publicReasons:true,cancellation:'refund',
  source:{locator:'Authored advice about the local flyer round',timing:'fill'},
  visibleWhen:eq('bakery.customer.canWarn',true),
  requires:{all:[eq('bakery.customer.canWarn',true,'Give Edwin directions and draw on your own ordinary enquiry.'),
   eq('bakery.customer.undecided',true,'Edwin decides at 09:50.')]},
  effects:[timing]
  });
 }
 if(square&&tent)acts.push({
  id:C.caution,operation:'use',place:square,targetId:C.id,minutes:1,
  label:'Urge Edwin to go straight back',
  description:'Remind him about Wendy without saying how long an enquiry takes. He decides at 09:50.',
  report:'“You’d best get that bread home.” Edwin tucks it under his arm. “I can spare a few minutes. How long did you have to wait?”',
  knowledgeKey:C.caution+'.seen',costLabel:'no fee',publicReasons:true,cancellation:'refund',
  source:{locator:'Authored advice on the bread errand',timing:'fill'},
  visibleWhen:eq('bakery.customer.canCaution',true),
  requires:{all:[eq('bakery.customer.canCaution',true,'Give Edwin directions first.'),
   eq('bakery.customer.undecided',true,'Edwin decides at 09:50.')]},
  effects:[note(C.id,C.concern,'The worker thinks I should go straight back. I asked how long the enquiry takes.')]
 });
 return {notice,square,tent,schedule,acts,inquiry};
}
const known=(state,id,key)=>state.simulation?.knowledge?.[id]?.[key];
function conversationPlace(state,data){
 if(!data||state.lotm?.entryProfile!==data.notice.localProfile)return null;
 const c=castCalendar(state).calendar,minute=c.hour*60+c.minute;
 if(c.day_count!==2)return null;
 return minute>=C.from&&minute<C.to?data.notice.bakery:minute>=C.to&&minute<C.squareUntil&&!bakeryCustomerLeftSquare(state)?data.square:null;
}
export function bakeryCustomerHere(state,data){
 if(!data||state.lotm?.entryProfile!==data.notice.localProfile)return false;
 const c=castCalendar(state).calendar,minute=c.hour*60+c.minute;
 return c.day_count===2&&minute>=C.from&&minute<C.to&&state.simulation?.people?.[C.id]?.location===data.notice.bakery;
}
// Cast walks reserve their destination when they start. Local observations and
// conversations begin when the walking time has actually elapsed.
function playerHasArrived(state,place){
 const sim=state.simulation;
 return !!place&&sim?.people?.player?.location===place&&!sim.jobs?.some(job=>
  job.actorId==='player'&&job.due>state.clock&&job.commandId?.startsWith('book.lotm.cast_walk_'));
}
export function bakeryCustomerFacts(state,data){
 const place=conversationPlace(state,data),here=!!place&&state.simulation?.people?.[C.id]?.location===place;
 const at=playerHasArrived(state,place);
 const canFinish=here&&conversationPlace({...state,clock:state.clock+1},data)===place;
 const facts=state.actors?.player?.facts||{};
 const informed=!!data?.inquiry&&state.actors?.player?.completed?.[data.inquiry.command]>0;
 const minute=dayTwoMinute(state,data);
 const beforeDetour=minute>=0&&minute+1<C.detour;
 const talking=here&&at&&place===data?.square&&minute<C.detour&&!!known(state,C.id,C.directions)&&!known(state,C.id,C.warning);
 return {'bakery.customer.here':here,'bakery.customer.time':canFinish,
  'bakery.customer.interested':at&&here&&!!known(state,C.id,C.read)&&!known(state,C.id,C.directions),
  'bakery.customer.beforeDetour':beforeDetour,
  'bakery.customer.undecided':minute>=0&&minute<C.detour,
  'bakery.customer.canExplain':at&&here&&place===data?.square&&informed&&minute<C.detour&&!!known(state,C.id,C.read)&&!known(state,C.id,C.directions),
  'bakery.customer.canWarn':talking&&informed,
  'bakery.customer.canCaution':talking&&!known(state,C.id,C.concern),
  'bakery.customer.canAnswer':facts['book.lotm.tent.hired']===true,
  'bakery.customer.answered':!!known(state,C.id,C.directions)};
}
function breadDue(state,data){
 return bakeryCustomerHere(state,data)&&(!known(state,C.id,C.visit)||
  !known(state,C.id,C.read)&&(state.actors?.[data.notice.baker]?.resources?.[CIRCUS_NOTICE.posted]||0)>0);
}
// Called at a real schedule arrival or posted-paper completion, not from a view.
// The existing knowledge writer owns persistence; old saves receive no backlog.
export function settleBakeryCustomer(state,data,write){
 if(!breadDue(state,data))return settleItinerary(state,data,write);
 const effects=[];
 if(!known(state,C.id,C.visit))effects.push(note(C.id,C.visit,'I stopped at Sline Bakery for bread.'));
 if(!known(state,C.id,C.read)&&(state.actors?.[data.notice.baker]?.resources?.[CIRCUS_NOTICE.posted]||0)>0){
  effects.push(note(C.id,C.read,'The notice at Sline Bakery advertises a circus. I might enquire at the tent.'));
  if(playerHasArrived(state,data.notice.bakery))effects.push(note('player',C.read+'.witness','Edwin pauses over the circus notice while Wendy wraps his bread. “Perhaps I should ask at the tent.”'));
 }
 write(effects,P+'stop');return true;
}
export function bakeryCustomerStatus(state,data){
 if(!playerHasArrived(state,data?.notice.bakery))return '';
 const followUp=bakeryCustomerFollowUp(state,data);
 if(followUp)return followUp;
 if(!bakeryCustomerHere(state,data))return '';
 if(known(state,C.id,C.directions))return 'Edwin Cole folds his bread wrapper. You have already told him where you enquired. He leaves the bakery at 09:25.';
 return known(state,C.id,C.read)?'Edwin Cole waits for his bread beside the circus notice. “Perhaps I should ask at the tent.” He leaves the bakery at 09:25.':
  'Edwin Cole waits while Wendy wraps his bread. He keeps clear of the doorway and leaves at 09:25.';
}
export function bakeryCustomerSquareView(state,data){
 if(!data?.square||conversationPlace(state,data)!==data.square||!playerHasArrived(state,data.square)||state.simulation?.people?.[C.id]?.location!==data.square)return null;
 const interest=known(state,C.id,C.warning)?' “I had no idea the enquiry took that long,” he says, checking the time.':
  known(state,C.id,C.concern)?' “I can spare a few minutes. How long did you have to wait?”':known(state,C.id,C.directions)?' You have already told him where you enquired.':known(state,C.id,C.read)?' “There was a circus notice at the bakery,” he says. “Perhaps I should ask at the tent.”':'';
 const window=known(state,C.id,C.read)&&dayTwoMinute(state,data)<C.detour?'He’ll decide at 09:50 whether to stop at the tent. Otherwise he plans to leave the square at 10:00.':'He plans to leave the square at 10:00.';
 return {title:'At Municipal Square',status:'Edwin Cole is passing through with his bread. He promised to help Wendy with deliveries by 10:10. '+window+interest,
  source:'Edwin’s bread errand and conversation are authored local continuations.',appointments:[]};
}

// Edwin can fit a short visit before returning to Wendy. A late answer can
// still inform him, but it comes after the detour window.
const dayTwoMinute=(state,data)=>{
 if(!data?.square||!data.tent||state.lotm?.entryProfile!==data.notice.localProfile)return -1;
 const {calendar:c}=castCalendar(state);
 return c.day_count===2?c.hour*60+c.minute:-1;
};
export function bakeryCustomerLeftSquare(state){
 return known(state,C.id,C.intention)?.value==='tent';
}
function missesDelivery(state,data){
 const warning=known(state,C.id,C.warning);
 return !!warning&&warning.at<state.lotm.initializedAt+1440+C.detour&&
  C.detour+C.walk+data.inquiry?.minutes+C.walk>C.returnAt;
}
function itineraryEffects(state,data){
 const minute=dayTwoMinute(state,data);
 if(minute<C.detour||minute>=C.returnUntil||!known(state,C.id,C.visit))return [];
 const intention=known(state,C.id,C.intention),arrival=known(state,C.id,C.arrival);
 const body=state.simulation.people?.[C.id];
 if(!body)return [];
 const directions=known(state,C.id,C.directions);
 const inTime=directions&&directions.at<=state.lotm.initializedAt+1440+C.detour;
 // A warning changes his estimate. The ordinary walk and the delivery deadline still decide whether it fits.
 const tooLong=missesDelivery(state,data);
 if(!intention&&body.location===data.square){
  if(minute===C.detour&&inTime&&!tooLong)return [note(C.id,C.intention,'tent')];
  if(minute===C.squareUntil)return [note(C.id,C.intention,'delivery')];
 }
 if(!intention)return [];
 const detour=intention.value==='tent',destination=detour?data.tent:data.notice.bakery;
 const due=(detour?C.detour:C.squareUntil)+C.walk;
 if(!arrival&&minute===due&&body.location===destination)
  return [note(C.id,C.arrival,intention.value),...(playerHasArrived(state,destination)?[observedEffect(state,detour,tooLong)]:[])];
 if(arrival&&!known(state,'player',C.observed)&&bakeryCustomerFollowUp(state,data))
  return [observedEffect(state,detour,tooLong)];
 return [];
}
const warningReply='Edwin Cole sets down the bread. “I took your word for it. The queue would have made me late, so I came straight back to help Wendy.”';
const briefReply='Edwin Cole has stopped at the tent. “I heard you. I thought I could spare five minutes. I’ll have to hurry back to Wendy.”';
const observedEffect=(state,detour,tooLong)=>note('player',C.observed,detour
 ?known(state,C.id,C.concern)?'Edwin heard your advice but thought he could spare five minutes. He stopped at the tent.':'Edwin says he stopped at the circus tent before returning to help Wendy.':tooLong?warningReply:'Edwin says he went back to help Wendy with deliveries.');
export function bakeryCustomerTravelPlace(state,data){
 const minute=dayTwoMinute(state,data),intention=known(state,C.id,C.intention);
 if(!intention||known(state,C.id,C.arrival))return null;
 if(intention.value==='tent'&&minute===C.detour+C.walk)return data.tent;
 if(intention.value==='delivery'&&minute===C.squareUntil+C.walk)return data.notice.bakery;
 return null;
}
function settleItinerary(state,data,write){
 const effects=itineraryEffects(state,data);
 if(!effects.length)return false;
 write(effects,P+'errand');return true;
}
export function bakeryCustomerDue(state,data){
 return breadDue(state,data)||itineraryEffects(state,data).length>0;
}
export function bakeryCustomerFollowUp(state,data){
 const minute=dayTwoMinute(state,data),arrival=known(state,C.id,C.arrival);
 if(minute<0||!arrival)return '';
 const here=state.simulation.people?.[C.id]?.location;
 if(!playerHasArrived(state,here))return '';
 if(here===data.tent&&arrival.value==='tent'&&minute>=C.detour+C.walk&&minute<C.squareUntil)
  return known(state,C.id,C.concern)?briefReply:'Edwin Cole has stopped at the tent to ask about the circus. He says he still has to get back to Wendy.';
 if(here===data.notice.bakery&&minute>=C.squareUntil+C.walk&&minute<C.returnUntil)
  return arrival.value==='tent'?'Edwin Cole is back to help with deliveries. He says he stopped at the circus tent first.':
   missesDelivery(state,data)?warningReply:'Edwin Cole is helping Wendy with deliveries. He says he came straight back from the square.';
 return '';
}
