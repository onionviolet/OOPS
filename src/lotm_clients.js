// Paid readings for the three people in lotm_client_visits.js, once a Seer has had the second potion. A reading takes ten minutes and
// one spirituality; what you do with it is a separate, free choice, so the sign is on the page before you decide.
// The desk keeps the next question, what you told them and any careless answer still to come back as facts on the player, and
// every wait is counted from the note the last answer left (as the brew does).
import {LOTM_LOCATIONS as L,LOTM_IDS as I,LOTM_READING_MINUTES} from './book_world_lotm_ids.js';
import {eq,all,has,af,money,use,know,cmd,freeze} from './book_world_lotm_kit.js';
import {bramVisit} from './lotm_bram_watch.js';
import {LOTM_CLIENTS,DAY,branchDay} from './lotm_client_visits.js';
import {formatDuration} from './number_format.js';
export const CLIENT_PREFIX='book.lotm.client.';
export const CLIENT_CAP=2;
const P='client.',U='understood';
export {branchDay};
export const toNextDay=clock=>DAY-clock%DAY;
// In whole hours, so a wait on the page doesn't redraw it every minute.
export const waitWords=minutes=>formatDuration(Math.ceil(minutes/60)*60);
// The date a careless answer was given. The answer itself is already in its own note, so nothing reads this one out.
export const isClientSlip=key=>key.startsWith(`book.lotm.${P}`)&&key.includes('.slip.');
// The fee stands first, in the same words whatever the answer.
const fee=o=>o.pence>0?`${o.pence} pence. ${o.cost}`:o.cost;
const step=(c,v,what)=>`${P}${c.id}.${v}.${what}`,atDesk=(c,v,read)=>all(eq(`lotm.client.${c.id}.now`,v),eq(`lotm.client.${c.id}.read`,read));
const open=all(eq('lotm.enrolled'),has('reportedIn'),has('promoted'),eq('lotm.home.evernight'));
function visitCommands(c,id,v){
 const read=v.reckoning?[]:[cmd(step(c,id,'read'),`Read for ${v.name||c.name} · 1 spirituality, ${LOTM_READING_MINUTES} min`,L.workroom,{alone:true,once:false,
  visibleWhen:all(open,atDesk(c,id,false)),requires:all(open,atDesk(c,id,false),eq('lotm.methodSupported')),duration:LOTM_READING_MINUTES,cancellation:'forfeit',powerId:I.method,
  costs:[use()],effects:[af(`${P}${c.id}.read`,id),know(`${P}${c.id}.saw`,v.saw,'player','player','observation',U)]})];
 const answers=Object.entries(v.choices).map(([key,o])=>{
  const when=all(open,atDesk(c,id,!v.reckoning));
  return cmd(step(c,id,key),o.label,L.workroom,{alone:true,once:false,visibleWhen:when,requires:when,costs:o.pence<0?[money(o.pence)]:[],
   effects:[...(o.pence>0?[money(o.pence)]:[]),know(`${P}${c.id}.said`,o.said,'player','player','observation',U),
    ...(v.reckoning?[af(`${P}${c.id}.back.${id}`,false)]:[af(`${P}${c.id}.read`,''),...(v.resume?[]:[af(`${P}${c.id}.next`,v.next)]),af(`${P}${c.id}.did`,`${id}.${key}`),...(v.kind&&v.kind!=='again'?[]:[af(`${P}${c.id}.told.${id}`,key)])]),
    ...(o.back?[af(`${P}${c.id}.back.${o.back.id}`),know(`${P}${c.id}.slip.${o.back.id}`,o.said,'player','player','observation',U)]:[]),
    ...(o.leaves?[af(`${P}${c.id}.gone`)]:[])]});});
 return [...read,...answers];
}
export const clientCommands=freeze(LOTM_CLIENTS.flatMap(c=>Object.entries(c.visits).flatMap(([id,v])=>visitCommands(c,id,v))));

// What you told this person, newest first: [visit, answer]. Only the written visits are kept.
const told=(c,facts)=>Object.keys(c.visits).filter(id=>!c.visits[id].reckoning&&!c.visits[id].kind).reverse()
 .map(id=>[id,facts[`book.lotm.${P}${c.id}.told.${id}`]]).filter(([,key])=>key);
const softened=(c,facts)=>told(c,facts).find(([id,key])=>key==='soft'&&c.heard[id])?.[0];
const hasCause=(c,v,facts)=>v.kind==='sent'?!!softened(c,facts):v.kind==='further'?facts[`book.lotm.${P}${c.id}.told.${v.from}`]==='say':true;
// Keep the old place while asking extra questions. A sign already read there
// (including a reading begun before the update) still belongs to that visit.
const later=new Set(['f1','t1','u1','u2','w1','w2']);
function nextVisit(c,facts,jobs=[]){
 const get=k=>facts[CLIENT_PREFIX+c.id+'.'+k],place=get('next')||c.first;
 let id=place;
 while(c.visits[id]&&!hasCause(c,c.visits[id],facts))id=c.visits[id].next;
 if(!later.has(place))return id;
 const started=key=>get('read')===key||jobs.some(j=>j.commandId==='book.lotm.'+step(c,key,'read'));
 if(started(id))return id;
 const unasked=Object.keys(c.visits).filter(key=>{
  const v=c.visits[key];
  return v.resume&&!get('told.'+key)&&(!v.when||v.when(get));
 });
 return unasked.find(started)||unasked[0]||id;
}
// The others mention somebody who has stopped coming, from the second day to the fourth.
function gapLine(state){
 const facts=state.actors?.player?.facts||{},notes=state.simulation?.knowledge?.player||{},today=branchDay(state.clock);
 const c=LOTM_CLIENTS.filter(c=>facts[`book.lotm.${P}${c.id}.gone`]===true).find(c=>{const d=today-branchDay(notes[`book.lotm.${P}${c.id}.said`]?.at??-9*DAY);return d>=2&&d<=4;}),left=c?.left;
 return typeof left==='function'?left(k=>facts[CLIENT_PREFIX+c.id+'.'+k]):left||'';
}
// Where each person stands: {c, visit, due (branch day they can next come), read, seen today}.
function standing(state){
 const facts=state.actors?.player?.facts||{},notes=state.simulation?.knowledge?.player||{},today=branchDay(state.clock);
 return LOTM_CLIENTS.filter(c=>facts[`book.lotm.${P}${c.id}.gone`]!==true).map(c=>{
  const get=k=>facts[`book.lotm.${P}${c.id}.${k}`],note=k=>notes[`book.lotm.${P}${c.id}.${k}`],said=note('said');
  const backs=Object.keys(c.visits).filter(id=>get(`back.${id}`)===true).map(id=>{
   const from=Object.values(c.visits).flatMap(v=>Object.values(v.choices)).find(o=>o.back?.id===id);
   return {id,due:branchDay(note(`slip.${id}`)?.at??state.clock)+from.back.after};}).sort((a,b)=>a.due-b.due),back=backs.find(b=>b.due<=today);
  const next=nextVisit(c,facts,state.simulation?.jobs),saidDay=said?branchDay(said.at):null,read=get('read')===next;
  // A sign already read is settled first; then an answer that has come back; then the next question.
  // After he puts off the doctor, Bram calls up from the street before
  // asking about fog. Honour a reading already underway in an older save.
  const fog=c.id==='bram'&&(next==='u1'||next==='w1');
  const waiting=fog&&get('back.r6')===true;
  const started=waiting&&state.simulation?.jobs?.some(j=>j.commandId==='book.lotm.'+step(c,next,'read'));
  const id=read||started?next:back?.id||next,visit=c.visits[id];
  const earliest=saidDay==null?today:saidDay+1;
  const ordinary=saidDay==null?today:Math.max(earliest,saidDay+visit.after);
  const due=read||started?today:back?Math.max(earliest,back.due):waiting?Infinity:ordinary;
  return {c,id,visit,due,read,did:String(get('did')||''),said:said?.value||null,seenToday:saidDay===today,
   // When they next climb your stairs, with a question or about an answer.
   soonest:Math.min(due,backs.length?Math.max(backs[0].due,earliest):Infinity)};
 });
}
function desk(state){
 const today=branchDay(state.clock),all=standing(state),seen=clientsSeen(state);
 // Three people share two places by turns, so somebody you leave waiting never keeps the third away.
 const n=LOTM_CLIENTS.length,turn=x=>(LOTM_CLIENTS.indexOf(x.c)+(n-1)*(today+n-1))%n;
 const waiting=all.filter(x=>x.due<=today&&!x.seenToday).sort((a,b)=>b.read-a.read||turn(a)-turn(b));
 return {all,seen,here:waiting.slice(0,Math.max(0,CLIENT_CAP-seen))};
}
// Counted from the notes, so a person who walked out for good still used up their place today.
const clientsSeen=state=>LOTM_CLIENTS.filter(c=>{const n=state.simulation?.knowledge?.player?.[`book.lotm.${P}${c.id}.said`];return n&&branchDay(n.at)===branchDay(state.clock);}).length;
// Use the actual desk at both ends. The two places turn over at branch midnight.
export const AT_DESK='Someone is at your desk.';
export function deskStop(state,minutes){
 if(!state.actors.player.facts['book.lotm.promoted'])return;
 if(desk(state).here.length)return AT_DESK;
 if(minutes>=toNextDay(state.clock)&&desk({...state,clock:state.clock+minutes}).here.length)return 'Someone is due at your desk before this would be done.';
}
export function clientFacts(state,f){
 const here=f['lotm.flag.promoted']?desk(state).here:[];
 for(const c of LOTM_CLIENTS){const x=here.find(x=>x.c===c);f[`lotm.client.${c.id}.now`]=x?.id||'';f[`lotm.client.${c.id}.read`]=!!x?.read;}
}
// They came back about that answer before asking this, so they don't tell you again how well it's going.
const settled=(c,was,how,facts)=>{const id=c.visits[was]?.choices[how]?.back?.id;return id&&facts[`book.lotm.${P}${c.id}.back.${id}`]===false?c.visits[id].since:'';};
const ordinal=n=>['','','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'][n]
 ||n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th'));
function repeatQuestion(player,c,id,visit,get){
 const words=visit.repeat;
 if(!words)return visit.ask;
 const done=key=>player.completed?.[CLIENT_PREFIX+c.id+'.'+id+'.'+key]||0;
 if(visit.reckoning){
  const paid=done('pay');
  return paid?words(paid===1?'twice':(paid+1)+' times'):visit.ask;
 }
 // Older saves counted replies but kept only the first round's words.
 // Mixed totals cannot tell us which reply came last.
 const keys=Object.keys(visit.choices).filter(done);
 const count=keys.reduce((sum,k)=>sum+done(k),0);
 const last=get('told.'+id)??(count?(keys.length===1?keys[0]:null):get('told.u'+id[1]));
 const line=last==='say'&&words.settled&&get('back.ru')===false?words.settled:words[last];
 if(!count)return line?`"${line} ${visit.ask}"`:`"${visit.ask}"`;
 const ask=`${c.name} asks for the ${ordinal(count+2)} time ${words.later}.`;
 return line?`${ask} "${line}"`:ask;
}
/** What the desk shows: who is here, what they ask or came back about, the sign once read, and the choices with their costs. */
export function clientsView(state,f,preview){
 if(!f['lotm.flag.promoted']||!f['lotm.home.evernight'])return null;
 const {all:people,seen,here}=desk(state),today=branchDay(state.clock);
 const facts=state.actors.player.facts,gap=gapLine(state);
 const rows=here.map(({c,id,visit,read,did},i)=>{
  const [was,how]=did.split('.'),opens=visit.kind==='sent'?c.heard[softened(c,facts)]:visit.opens&&was?settled(c,was,how,facts)||visit.opens[how]:'';
  const get=key=>facts[CLIENT_PREFIX+c.id+'.'+key],opening=visit.opening?.(get);
  const extra=c.id==='bram'&&bramVisit(state,id);
  const ask=repeatQuestion(state.actors.player,c,id,visit,get);
  const quote=o=>extra?.fee&&o.pence<extra.fee?{cost:extra.fee+' pence. '+o.cost.replace(/^No fee\. /,''),pence:extra.fee}:{cost:fee(o),pence:o.pence};
  const actions=visit.reckoning||read?Object.entries(visit.choices).map(([key,o])=>({...preview('book.lotm.'+step(c,id,key)),...quote(o)})):[{...preview('book.lotm.'+step(c,id,'read')),pence:null}];
  return {id:c.id,name:visit.name||c.name,who:visit.name?visit.who:c.role?.(get)||c.who,visit:id,kind:visit.kind||'written',ask:[i===0&&!visit.reckoning?gap:'',extra?.line,opening||opens,ask].filter(Boolean).join(' '),back:!!visit.reckoning,saw:read?visit.saw:null,clear:read?visit.clear:null,actions,...(visit.idea?{idea:visit.idea}:{})};
 });
 const next=people.map(x=>x.seenToday||!here.includes(x)?Math.max(x.soonest,today+1):null).filter(n=>n!=null).sort((a,b)=>a-b)[0];
 const wait=next==null?'':waitWords(toNextDay(state.clock)+(next-today-1)*DAY);
 return {rows,seen,cap:CLIENT_CAP,none:rows.length?'':people.length?`Nobody is at your desk. Someone will come in ${wait}.`:'Nobody comes to your desk now. Word got round.'};
}
export function clientAssertions({a,assert}){
 const facts=a.player.facts||{};
 for(const c of LOTM_CLIENTS){
  const at=k=>facts[`book.lotm.${P}${c.id}.${k}`],next=at('next'),read=at('read'),now=c.visits[next]||next===undefined?nextVisit(c,facts):null;
  assert(next===undefined||!!c.visits[next]&&!c.visits[next].reckoning,`${c.name} has no such next visit.`);
  assert(read===undefined||read===''||read===now,`${c.name} has a reading for another visit.`);
 }
}
