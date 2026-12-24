// The player chooses the order. Before their first edit, use the order of the last
// finished assignments. A receipt at home alone does not unlock work at Hale's desk.
import {LOTM_LOCATIONS as L,LOTM_SLEEP_MINUTES} from './book_world_lotm_ids.js';
import {WATCH,bramScene} from './lotm_bram_watch.js';
import {AT_DESK,deskStop} from './lotm_clients.js';
import {domainRegistry} from './domain_registry.js';
import {formatDuration} from './number_format.js';

const BREDT='Bredt has a file for you.';
const P='book.lotm.',ORDER=P+'usual.order',SLEEPS=P+'usual.sleeps';
const jobs={
 watch:[WATCH,'Watch','merit.cold_room_watch'],
 copy:[P+'merit_case_file_copy','Copy','merit.case_file_copy'],
 cited:[P+'merit_cited_file_copy','Cited file','merit.cited_file_copy'],
 errand:[P+'errand_evernight','Errand','errand.evernight']
};
const home=P+'walk_workroom_lodging',back=P+'walk_lodging_workroom',sleep=P+'sleep';
const walks={[home]:'lotm.move.lodging',[back]:'lotm.move.workroom'};
const names=new Map([[home,'Walk home'],[back,'Walk back'],[sleep,'Sleep'],...Object.values(jobs)]);
// Nobody works, walks or sleeps at home from a cell, by hand or by list.
export function cellHold(id){
 if(!names.has(id)&&!id.startsWith(P+'merit_')&&!id.startsWith(P+'copy_file.'))return;
 if(domainRegistry.project('constables')?.sentence)return 'You are serving your sentence in the cells.';
}
// Constables can wait for days after a fight or an escape. They stop the list,
// and the player decides by hand what to do meanwhile.
export function dayHold(id){
 return cellHold(id)||(names.has(id)&&domainRegistry.project('constables')?.atTheDoor?'The constables are at your door. Answer them in Notebook, under People.':undefined);
}
const learned=(s,key)=>Object.hasOwn(jobs,key)&&s.actors.player.completed[jobs[key][0]]>0;
const routeFor=({order,sleeps})=>[...order.map(k=>jobs[k][0]),home,...Array(sleeps).fill(sleep),back];
// Leave room for both walks and every job under the repeat limit.
const validCount=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000-2-Object.keys(jobs).length;
const label=id=>names.get(id);
const copies=[jobs.copy[0],jobs.cited[0]];
function earlier(route,id,i){
 const rest=route.filter(step=>step!==id);
 rest.splice(i,0,id);
 return rest;
}
// Watches and files count once a day, whoever pressed the button.
const doneToday=(facts,id)=>{const key=Object.keys(jobs).find(k=>jobs[k][0]===id);return !!key&&key!=='errand'&&!!facts['lotm.merit.done.'+jobs[key][2].slice(6)];};
const list=s=>s.simulation.usualDay||s.simulation.programs.player;
const STOPPED='Your usual day stopped. Check what’s left before starting again.';
// Older engines can finish or cancel the job, but cannot advance its list.
// Never run a second job to reconstruct a receipt that isn't there.
export function restoreUsualDay(s){
 const sim=s.simulation,old=sim?.programs?.player;
 if(!s.lotm||!sim)return;
 if(old?.route){
  sim.usualDay=old;
  delete sim.programs.player;
 }
 const p=sim.usualDay;
 if(!p)return;
 const missing=p.jobId&&!sim.jobs.some(j=>j.id===p.jobId);
 if(missing||sim.programs.player||(!p.jobId&&p.status==='running'&&p.at!==s.clock)){
  delete sim.usualDay;
  sim.usualStopped=true;
 }
}
const location=s=>s.simulation.people.player.location;

function settings(s){
 const f=s.actors.player.facts,notes=s.simulation.knowledge.player||{};
 const date=k=>notes[P+jobs[k][2]]?.at??0;
 const known=Object.keys(jobs).filter(k=>learned(s,k)).sort((a,b)=>date(a)-date(b));
 const order=f[ORDER]?.split(',')??known;
 return {known,order,sleeps:f[SLEEPS]??4};
}
// No settings or program on an older save. Only the suffix of a learned day
// can be loaded, never an arbitrary command supplied by an import.
export function validateUsualDay(s,assert){
 const p=list(s),f=s.actors.player.facts;
 assert(!s.simulation.usualDay||Array.isArray(p.route)&&['paused','running'].includes(p.status),'Check the unfinished part of your usual day.');
 if(p?.route===undefined&&f[ORDER]===undefined&&f[SLEEPS]===undefined)return;
 assert(typeof f[ORDER]==='string'&&validCount(f[SLEEPS]),'Check the jobs in your usual day.');
 const {order,sleeps}=settings(s);
 assert(validCount(sleeps)&&new Set(order).size===order.length&&order.every(k=>learned(s,k)),'Check the jobs in your usual day.');
 if(p?.route===undefined)return;
 const r=p.receipts;
 if(r!==undefined)assert(r&&Array.isArray(r.jobs)&&r.jobs.length<=order.length&&
  r.jobs.every(id=>order.some(key=>jobs[key][0]===id))&&
  new Set(r.jobs).size===r.jobs.length&&[r.sleeps,r.merit,r.pence].every(n=>Number.isSafeInteger(n)&&n>=0)&&r.sleeps<=sleeps,
  'Check the record of your usual day.');
 const full=routeFor({order,sleeps}),i=full.length-p.remaining;
 // After leaving bed for a visitor, repeat only the walk to the remaining sleep.
 if(p.commandId===home&&i>full.indexOf(home)&&full[i+1]===sleep)full[i]=home;
 // A promised copy can move earlier without changing tomorrow's order.
 const matches=path=>p.route.every((id,n)=>id===path[i+n]);
 const promoted=()=>copies.some(id=>order.some((_,n)=>n<full.indexOf(id)&&matches(earlier(full,id,n))));
 assert(Array.isArray(p.route)&&p.route.length===p.remaining&&i>=0&&p.remaining>0&&p.commandId===p.route[0]&&
  (matches(full)||promoted())&&(!p.jobId||s.simulation.jobs.some(j=>j.id===p.jobId&&j.actorId==='player'&&j.commandId===p.commandId)),
  'Check the unfinished part of your usual day.');
}

// Keep just the completed chores and paid amounts across a reload. Only a
// published last job carries a line for Reports. No receipt grants a reward.
export function recordDayStep(day,record){
 if(record?.status!=='completed'||record.jobId!==day.jobId)return;
 const r=day.receipts??={jobs:[],sleeps:0,merit:0,pence:0};
 const id=record.commandId;
 if(id===sleep)r.sleeps++;
 else if(!walks[id])r.jobs.push(id);
 for(const gain of record.gained){
  if(gain.kind==='coins')r.pence+=gain.amount;
  if(gain.id==='book.lotm.merit.nighthawks.earned')r.merit+=gain.amount;
 }
 record.usual=true;
 day.route.shift();delete day.jobId;day.at=record.at;
 if(--day.remaining){day.commandId=day.route[0];return;}
 const tasks=r.jobs.map(step=>label(step).toLowerCase());
 const rest=r.sleeps?formatDuration(r.sleeps*LOTM_SLEEP_MINUTES)+' of sleep':'the walk back';
 const work=(tasks.length?tasks.join(', ')+' and ':'')+rest;
 const earned=[r.merit&&r.merit+' merit',r.pence&&r.pence+' pence'].filter(Boolean).join(' and ');
 record.usualLine='My usual day is done. '+work[0].toUpperCase()+work.slice(1)+'. '+(earned?'Earned '+earned+'.':'No pay.');
}

// The walks go without saying unless one is all that is left.
function inWords(route){
 const parts=route.filter(id=>!walks[id]&&id!==sleep).map(id=>label(id).toLowerCase()),sleeps=route.filter(id=>id===sleep).length;
 const last=sleeps?formatDuration(sleeps*LOTM_SLEEP_MINUTES)+' of sleep at home':route.at(-1)===back?'the walk back':'';
 return parts.join(', ')+(parts.length&&last?', then ':'')+last;
}

// One list of work at a time. A file left half copied can hold the place for days.
function otherWork(p){
 if(!p||p.route||!(p.status==='running'||(p.status==='paused'&&p.remaining>0)))return '';
 return p.commandId===P+'copy_file.sheet'?'You have a half-copied file for Hale open, under Work & merit.':'Finish your current work first.';
}

const droppable=p=>p?.status==='paused'&&!p.route&&p.remaining>0&&p.commandId.startsWith(P)&&p.commandId!==P+'copy_file.sheet';
export function usualDayView(s,commands,facts,ops){
 const p=list(s),running=!!p?.route;
 if(droppable(p)){
  const left=names.has(p.commandId)?label(p.commandId).toLowerCase():commands.get(p.commandId)?.label||'other work';
  return {canDrop:true,blocked:`My usual day has to wait. You stopped partway through a repeat: ${left}.`};
 }
 if(!running&&location(s)!==L.workroom)return s.simulation.usualStopped?{blocked:STOPPED}:undefined;
 const prefs=settings(s),{known,order,sleeps}=prefs;
 if(!known.length)return;
 const paused=running&&p.status==='paused';
 if(!running&&s.simulation.jobs.some(j=>j.actorId==='player'))return;
 // People first. A day that would stop at once is not offered.
 if(!running&&deskStop(s,0))return;
 if(!running&&otherWork(p))return {blocked:'My usual day has to wait. '+otherWork(p)};
 const day=running?p.route:routeFor(prefs),done=running&&!paused?[]:day.filter(id=>doneToday(facts,id));
 const lines=day.filter(id=>!done.includes(id));
 const now=running&&!paused?lines[0]:null,rest=now?lines.slice(1):lines;
 const total=lines.reduce((n,id)=>n+(id===sleep?LOTM_SLEEP_MINUTES:commands.get(id).duration),0);
 const ahead=inWords(rest);
 const summary=now?`Now: ${label(now).toLowerCase()}.${ahead?` Next: ${ahead}.`:''}`:
  paused?`Still to do: ${ahead}.`:`${ahead[0].toUpperCase()+ahead.slice(1)}. About ${formatDuration(total)}.${done.length?` Already done today: ${done.map(id=>label(id).toLowerCase()).join(', ')}.`:''}`;
 let reason='';
 if(paused){
  const live=p.jobId?interruption(s,ops):nextStep(s,p.route,ops).reason;
  if(live)reason=live;
  else if(p.reason===BREDT)reason=s.actors.player.facts[P+'bredt.answer']?'Bredt has his answer.':BREDT;
  else reason=p.reason===AT_DESK?'Your desk is clear.':'Work stopped.';
 }
 return {order,sleeps,summary:s.simulation.usualStopped?STOPPED+' '+summary:summary,active:running,paused,
  reason,
  choices:[...order,...known.filter(k=>!order.includes(k))].map(k=>({key:k,name:jobs[k][1]}))};
}

function edit(prefs,action){
 const {known,order}=prefs,[verb,key]=action.split('.'),i=order.indexOf(key);
 if(action==='more'||action==='less')prefs.sleeps+=action==='more'?1:-1;
 else if(verb==='toggle'&&known.includes(key)){
  if(i<0)order.push(key);else if(order.length>1)order.splice(i,1);
 }else if(verb==='up'&&i>0)[order[i-1],order[i]]=[key,order[i-1]];
 else throw Error('Choose a job you have finished.');
 if(!validCount(prefs.sleeps))throw Error('Check the sleep time.');
}
function remember(s,{order,sleeps}){
 s.actors.player.facts[ORDER]=order.join(',');
 s.actors.player.facts[SLEEPS]=sleeps;
}

function stop(s,id,q,c,ops,promise,office){
 const v=c.vitals?.player,minutes=q.duration;
 const hold=dayHold(id);
 if(hold)return hold;
 if(s.actors.player.facts['original_frontier.travel.remaining']>0)return 'Finish or cancel your journey first.';
 if(c.nativeAlive===false||v?.health<=0||c.safe===false||ops.danger(s)||s.simulation.sessions.player?.nativeBattle)return 'Danger. Get somewhere safe.';
 if(ops.choice(s)||s.simulation.sessions.player||s.chronicle?.session||c.facts['lotm.copy.question']||bramScene(s))return 'Someone needs your answer.';
 if(ops.bredt(s))return BREDT;
 const visitor=deskStop(s,minutes);
 if(visitor)return visitor;
 if(office?.pending)return 'Someone needs your answer.';
 const due=(ops.duties()?.items||[]).filter(d=>d.shutsIn<=minutes);
 if(promise)return promise;
 if(office?.promise||due.some(d=>d.open))return 'You would miss a promise.';
 const bill=due.filter(d=>d.status==='due'&&d.policy==='pay_on_time').reduce((n,d)=>n+d.amount,0);
 const cost=-(q.costs||[]).filter(e=>e.native&&e.key==='money'&&e.amount<0).reduce((n,e)=>n+e.amount,0);
 if(c.external.money<bill+cost)return 'Not enough money.';
 if(id!==sleep&&v?.stamina<=0)return 'Not enough strength.';
 if(!q.eligible||walks[id]&&s.simulation.jobs.length){
  const here=q.reasons.some(r=>r.startsWith('Return to '))?id===sleep||id===back?'Go home first.':'Go back to the workroom first.':'';
  const away=q.reasons.includes('Meet the participant at their location.')?'Hale is away.':'';
  return here||away||label(id)+' can’t start. '+(q.reasons[0]||'Finish your current work first.');
 }
}

// The repeat owns settlement and cancellation. The host starts one step after
// native location, sleep, Rest, reports and other clock work have caught up.
export function usualDay(s,action,ops){
 const p=list(s),active=!!p?.route;
 if(action==='tick'&&(!active||p.status!=='running'))return;
 const save=change=>{
  const plan=ops.plan();change(plan.state);plan.state.sequence++;ops.persist(plan);
 };
 if(action==='drop'&&droppable(p))return save(t=>{delete t.simulation.programs.player;});
 if(action==='drop'&&active)return save(t=>{delete t.simulation.usualDay;});
 if(active&&p.jobId){
  if(action!=='tick'&&action!=='resume')throw Error('Finish or drop your usual day first.');
  // A decision can open within a timed job. The job keeps its own clock.
  const reason=interruption(s,ops);
  if(reason||action==='resume')return save(t=>Object.assign(list(t),{status:reason?'paused':'running',reason}));
  return;
 }
 const prefs=settings(s);
 if(!prefs.known.length||!ops.clerk||(!active&&location(s)!==L.workroom))throw Error('Choose a job you have finished.');
 if(!active&&action!=='start'){
  edit(prefs,action);return save(t=>remember(t,prefs));
 }
 if(active&&action!=='tick'&&!(action==='resume'&&p.status==='paused'))throw Error('Finish or drop your usual day first.');
 if(!active&&otherWork(p))throw Error(otherWork(p));
 const {route,id,reason}=nextStep(s,active?p.route:routeFor(prefs),ops);
 const attach=(t,jobId)=>{
  remember(t,prefs);
  delete t.simulation.programs.player;
  delete t.simulation.usualStopped;
  t.simulation.usualDay={...(active&&p.receipts?{receipts:p.receipts}:{}),at:t.clock,commandId:id,route:[...route],remaining:route.length,
   status:reason?'paused':'running',...(reason?{reason}:{}),...(jobId?{jobId}:{})};
 };
 if(reason)return save(t=>attach(t));
 const stage=plan=>attach(plan.state,plan.commitment.id);
 return walks[id]?ops.move(walks[id],stage):ops.act(id,stage);
}
function interruption(s,ops){
 return dayHold(list(s).commandId)||(ops.danger(s)||s.simulation.sessions.player?.nativeBattle?'Danger. Get somewhere safe.':
  ops.choice(s)||s.simulation.sessions.player||s.chronicle?.session||bramScene(s)?'Someone needs your answer.':'');
}
function nextStep(s,route,ops){
 // A visitor may have brought the player back to the desk between sleeps.
 if(route[0]===sleep&&location(s)===L.workroom)route=[home,...route];
 let id=route[0],{q,c}=ops.quote(id);
 // A file or watch already done today by hand is passed over.
 while(doneToday(c.facts,id)){
  route=route.slice(1);id=route[0];({q,c}=ops.quote(id));
 }
 // The office credits the day on which a copy finishes. Midnight is too late.
 let office=ops.office(q.duration);
 const left=office?.copyDue;
 let promise;
 if(left!=null){
  const available=route.filter(step=>copies.includes(step)&&!doneToday(c.facts,step)&&ops.minutes(step)<left&&ops.quote(step).q.eligible);
  const walk=id===home||id===sleep?ops.minutes(back):0;
  const reserve=Math.min(...(available.length?available:copies).map(ops.minutes))+walk;
  if(!available.includes(id)&&q.duration+reserve>=left){
   if(available.length){
    id=available[0];route=earlier(route,id,0);({q,c}=ops.quote(id));office=ops.office(q.duration);
   }else promise='You promised Hale a copy today. There isn’t time for both.';
  }
 }
 return {route,id,reason:stop(s,id,q,c,ops,promise,office)};
}
