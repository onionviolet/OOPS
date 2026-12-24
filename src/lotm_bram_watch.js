// The meeting at the cold room is ours, not from a book reading.
// Same opt-in as setSeq7Loaded. No save switch or changes to the command catalogue.
import {af,know,money} from './book_world_lotm_kit.js';
import {branchDay,LOTM_CLIENTS} from './lotm_client_visits.js';

let loaded=false;
export const setBramWatchLoaded=value=>{loaded=value===true;};
export const WATCH='book.lotm.merit_cold_room_watch';
const EARNED='book.lotm.merit.nighthawks.earned';
const CLIENT='book.lotm.client.bram.', PREFIX=CLIENT+'watch.';
const visits=LOTM_CLIENTS.find(c=>c.id==='bram').visits;
const get=(s,key)=>s.actors.player.facts?.[PREFIX+key];
const write=(key,value)=>af('client.bram.watch.'+key,value);
const completed=s=>s.actors.player.completed[WATCH]||0;
const openings={
 say:'Someone coughs under the lamp. Bram rubs his hands. "I kept off the ladder. Now I’ve got nothing to do but be cold. Shall I sit your last half hour?"',
 soft:'Someone coughs under the lamp. It’s out. Bram has one foot on the bottom rung. "I did rest," he says. "Between streets." He takes his foot down.',
 none:'Someone coughs under the lamp. Bram sits on the step. "About that fifth street. Could you tell me now? Only I haven’t brought anything."'
};
const choices=[
 ['stove','Let him in by the stove · 1 merit today','Write both names in the watch book. Every second watch after this, Bram takes a turn and you lose half as much Rest.'],
 ['lamp','Go out and light his lamp · 20 min more, 2 merit','He keeps the street and pays 60 pence next reading, even if you can’t tell him anything.'],
 ['keep','Keep the watch · 2 merit, no extra time']
].map(([key,label,detail])=>({id:PREFIX+key,key,label,detail}));
export const isBramChoice=id=>loaded&&id.startsWith(PREFIX);
const watchJob=s=>s.simulation.jobs.find(j=>j.commandId===WATCH&&j.actorId==='player');

// The timed job itself survives a save or a jump over minute 30. After it pays,
// the same unanswered meeting lives on Bram's record until the day turns.
function meeting(s,job){
 if(!loaded)return null;
 const choice=get(s,'choice');
 if(choice)return choice==='waiting'?{answer:get(s,'answer'),day:get(s,'day')}:null;
 const f=s.actors.player.facts,answer=f[CLIENT+'told.b1'];
 if(!job||!Object.hasOwn(openings,answer)||s.clock<job.due-30)return null;
 // Release 2 kept the last reply. If he has asked a later question, at least
 // one day has already passed since b1, even when that reply was today.
 const said=s.simulation.knowledge.player?.[CLIENT+'said'];
 const first=get(s,'firstDay')??(said&&String(f[CLIENT+'did']||'b1.').startsWith('b1.')?branchDay(said.at):-1);
 return branchDay(job.due-60)>first?{answer,day:branchDay(job.due-30)}:null;
}
const record=(m,key)=>[write('answer',m.answer),write('day',m.day),write('choice',key)];
export function bramScene(s){
 if(!loaded)return;
 const job=watchJob(s),m=meeting(s,job);
 if(m&&m.day===branchDay(s.clock))return {text:openings[m.answer],choices};
}
export function expiredBram(s){
 if(!loaded)return;
 const m=meeting(s,watchJob(s));
 if(m&&m.day<branchDay(s.clock))return [...record(m,'gone'),know('client.bram.left','Bram went home.')];
}
export function bramStopped(s,job){
 if(!loaded||job.commandId!==WATCH)return;
 const m=meeting(s,job);
 if(m)return record(m,'stopped');
 if(get(s,'job')===job.id)return [write('choice','stopped')];
}
const reward=(key,count)=>key==='stove'?[write('since',count)]:[write('next',key)];
export const sharedWatch=s=>loaded&&get(s,'choice')==='stove'&&(completed(s)-get(s,'since'))%2===1;
export function sharedWatchAt(s){
 const end=loaded&&get(s,'sharedAt');
 if(Number.isSafeInteger(end)&&end<=s.clock&&get(s,'choice')==='stove')return end;
}
const docked='Hale counted two names in the watch book. He paid you 1 merit.';
export function bramResponse(s,id,balance){
 const job=watchJob(s),m=meeting(s,job),choice=choices.find(c=>c.id===id);
 if(!m||m.day!==branchDay(s.clock)||!choice)throw new Error('Bram isn’t at the door.');
 const {key}=choice,effects=record(m,key);
 if(job){
  effects.push(write('job',job.id));
  return {effects,extend:key==='lamp'?20:0};
 }
 // Idle return after settlement. Correct the one paid hour, never issue another.
 if(key==='stove'){
  if(balance<1)throw new Error('You need 1 merit to give back to Hale.');
  effects.push({type:'resource',actor:'player',key:EARNED,amount:-1},know('merit.cold_room_watch',docked,'player','player','observation','understood'));
 }
 return {effects:[...effects,...reward(key,completed(s))],minutes:key==='lamp'?20:0};
}
export function watchLabel(s,job,label){
 if(!loaded||job.commandId!==WATCH)return label;
 if(job.id&&get(s,'job')===job.id){
  if(get(s,'choice')==='stove')return label.replace('2 merit','1 merit');
  if(get(s,'choice')==='lamp')return label.replace('60 min','80 min');
 }
 return sharedWatch(s)?label+' · Bram takes a turn, half Rest':label;
}

export function bramVisit(s,id){
 if(!loaded)return;
 const visit=visits[id],next=get(s,'next');
 if(!visit||visit.name||id==='r1')return;
 if(next==='keep')return {line:'"You kept the door shut," says Bram. "I’d have done the same. Mind you, I was outside."'};
 if(next==='lamp'&&!visit.reckoning)return {fee:60,line:'"They’ve left me the street," says Bram. "There’s your sixty, either way."'};
}
// Settle with the existing command so the fee, answer and receipt commit together.
// Leave the frozen job definition intact, including the exact saved-effects check.
export function bramSettlement(s,job,effects){
 if(!loaded||job.actorId!=='player')return effects;
 if(job.commandId===WATCH){
  const m=meeting(s,job);
  if(m)return [...effects,...record(m,'waiting')];
  if(sharedWatch(s))return [...effects,write('sharedAt',s.clock)];
  if(get(s,'job')!==job.id)return effects;
  const key=get(s,'choice');
  const pay=key==='stove'?effects.map(e=>e.key===EARNED?{...e,amount:1}:
   e.key==='book.lotm.merit.cold_room_watch'?{...e,value:docked}:e):effects;
  return [...pay,...reward(key,completed(s)+1)];
 }
 if(!job.commandId.startsWith(CLIENT))return effects;
 const [id,reply]=job.commandId.slice(CLIENT.length).split('.');
 if(reply==='read')return effects;
 if(id==='b1')return [...effects,write('firstDay',branchDay(s.clock))];
 const extra=bramVisit(s,id);
 if(!extra)return effects;
 const out=[...effects,write('next','')];
 const topUp=extra.fee?extra.fee-visits[id].choices[reply].pence:0;
 if(topUp>0)out.push(money(topUp));
 return out;
}
