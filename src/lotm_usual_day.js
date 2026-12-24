// The player chooses the order. Before their first edit, use the order of the last
// finished assignments. A receipt at home alone does not unlock work at Hale's desk.
import {LOTM_LOCATIONS as L,LOTM_SLEEP_MINUTES} from './book_world_lotm_ids.js';
import {WATCH,bramScene} from './lotm_bram_watch.js';
import {bredtVisit} from './lotm_bredt_watch.js';
import {AT_DESK,deskStop} from './lotm_clients.js';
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
const learned=(s,key)=>Object.hasOwn(jobs,key)&&s.actors.player.completed[jobs[key][0]]>0;
const routeFor=({order,sleeps})=>[...order.map(k=>jobs[k][0]),home,...Array(sleeps).fill(sleep),back];
// Leave room for both walks and every job under the repeat limit.
const validCount=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000-2-Object.keys(jobs).length;
const label=id=>names.get(id);
// Watches and files count once a day, whoever pressed the button.
const doneToday=(facts,id)=>{const key=Object.keys(jobs).find(k=>jobs[k][0]===id);return !!key&&key!=='errand'&&!!facts['lotm.merit.done.'+jobs[key][2].slice(6)];};
const list=s=>s.simulation.programs.player;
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
 const p=s.simulation?.programs?.player,f=s.actors.player.facts;
 if(p?.route===undefined&&f[ORDER]===undefined&&f[SLEEPS]===undefined)return;
 assert(typeof f[ORDER]==='string'&&validCount(f[SLEEPS]),'Check the jobs in your usual day.');
 const {order,sleeps}=settings(s);
 assert(validCount(sleeps)&&new Set(order).size===order.length&&order.every(k=>learned(s,k)),'Check the jobs in your usual day.');
 if(p?.route===undefined)return;
 const full=routeFor({order,sleeps}),i=full.length-p.remaining;
 // After leaving bed for a visitor, repeat only the walk to the remaining sleep.
 if(p.commandId===home&&i>full.indexOf(home)&&full[i+1]===sleep)full[i]=home;
 assert(Array.isArray(p.route)&&p.route.length===p.remaining&&i>=0&&p.remaining>0&&p.commandId===full[i]&&
  p.route.every((id,n)=>id===full[i+n])&&(!p.jobId||s.simulation.jobs.some(j=>j.id===p.jobId&&j.actorId==='player'&&j.commandId===p.commandId)),
  'Check the unfinished part of your usual day.');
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

export function usualDayView(s,commands,facts){
 const p=list(s),running=!!p?.route;
 if(!running&&location(s)!==L.workroom)return;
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
 const stopped=paused?p.reason||'Work stopped.':'';
 return {order,sleeps,summary,active:running,paused,
  // Whoever stopped the day may have been seen to since.
  reason:stopped===AT_DESK&&!deskStop(s,0)?'Your desk is clear.':
   stopped===BREDT&&!bredtVisit(s,commands)?.choices.length?'Bredt has his answer.':stopped,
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

function stop(s,id,q,c,ops){
 const v=c.vitals?.player,minutes=q.duration;
 if(c.nativeAlive===false||v?.health<=0||c.safe===false||ops.danger(s)||s.simulation.sessions.player?.nativeBattle)return 'Danger. Get somewhere safe.';
 if(ops.choice(s)||s.simulation.sessions.player||s.chronicle?.session||c.facts['lotm.copy.question']||bramScene(s))return 'Someone needs your answer.';
 if(ops.bredt(s))return BREDT;
 const visitor=deskStop(s,minutes);
 if(visitor)return visitor;
 const office=ops.office(minutes);
 if(office?.pending)return 'Someone needs your answer.';
 const due=(ops.duties()?.items||[]).filter(d=>d.shutsIn<=minutes);
 if(office?.promise||due.some(d=>d.open))return 'You would miss a promise.';
 const bill=due.filter(d=>d.status==='due'&&d.policy==='pay_on_time').reduce((n,d)=>n+d.amount,0);
 const cost=-(q.costs||[]).filter(e=>e.native&&e.key==='money'&&e.amount<0).reduce((n,e)=>n+e.amount,0);
 if(c.external.money<bill+cost)return 'Not enough money.';
 if(id!==sleep&&v?.stamina<=0)return 'Not enough strength.';
 if(!q.eligible||walks[id]&&s.simulation.jobs.length){
  return label(id)+' can’t start right now.';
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
 if(action==='drop'&&active)return save(t=>{delete t.simulation.programs.player;});
 if(active&&p.jobId){
  if(action!=='tick'&&action!=='resume')throw Error('Finish or drop your usual day first.');
  // A decision can open within a timed job. The job keeps its own clock.
  const reason=ops.danger(s)||s.simulation.sessions.player?.nativeBattle?'Danger. Get somewhere safe.':
   ops.choice(s)||s.simulation.sessions.player||s.chronicle?.session||bramScene(s)?'Someone needs your answer.':'';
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
 let route=active?p.route:routeFor(prefs);
 // A visitor may have brought the player back to the desk between sleeps.
 if(active&&route[0]===sleep&&location(s)===L.workroom)route=[home,...route];
 let id=route[0],{q,c}=ops.quote(id);
 // A file or watch already done today by hand is passed over.
 while(doneToday(c.facts,id)){
  route=route.slice(1);id=route[0];({q,c}=ops.quote(id));
 }
 const reason=stop(s,id,q,c,ops);
 const attach=(t,jobId)=>{
  remember(t,prefs);
  t.simulation.programs.player={commandId:id,route:[...route],remaining:route.length,
   status:reason?'paused':'running',...(reason?{reason}:{}),...(jobId?{jobId}:{})};
 };
 if(reason)return save(t=>attach(t));
 const stage=plan=>attach(plan.state,plan.commitment.id);
 return walks[id]?ops.move(walks[id],stage):ops.act(id,stage);
}
