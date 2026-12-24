// A margin lesson on an older save says nothing about how to handle doubt.
// Only a new, explicit demonstration followed by Bredt's own paid work counts.
import {WATCH} from './lotm_bram_watch.js';
import {LOTM_LOCATIONS as L} from './book_world_lotm_ids.js';
import {af,know} from './book_world_lotm_kit.js';
import {meritRes} from './book_world_lotm_merit.js';
import {COPY_FILE} from './lotm_copy_routine.js';

const P='book.lotm.bredt.';
const watches=s=>s.actors.player.completed[WATCH]||0;
export function recordBredtShift(s,entry,share){
 const f=s.actors.player.facts;
 if(!entry?.flagLesson||!entry.turns||f[P+'watch']!=null)return;
 f[P+'watch']=watches(s)+1;
 f[P+'share']=share;
}
export function bredtVisit(s,commands){
 const f=s.actors.player.facts,when=f[P+'watch'],answer=f[P+'answer'];
 if(!when||watches(s)<when||s.simulation.people.player.location!==L.workroom)return;
 if(answer){
  if(watches(s)!==f[P+'return'])return;
  const text=answer==='hale'?'Bredt comes back. “Hale found a six under the blot. I put it in the margin.”':
   'Bredt comes back. “I left the number blank and put my name beside it. They sent the original up.”';
  return {text,choices:[]};
 }
 const minutes=commands.get(COPY_FILE.ask).duration,share=f[P+'share'];
 return {text:'Bredt waits by the watch book. “I marked this one like you showed me. Is that a six?”',
  choices:[{id:'bredt.hale',label:'Ask Hale · '+minutes+' min',minutes},
   {id:'bredt.bredt',label:'Let Bredt handle it · give him your '+share+' merit',share}]};
}
export function bredtAnswer(s,id,commands,balance){
 const pick=bredtVisit(s,commands)?.choices.find(a=>a.id===id);
 if(!pick)throw Error('Bredt has no file for you.');
 if(pick.share>balance)throw Error('You need your share of the merit.');
 const key=id.slice(6);
 return {minutes:pick.minutes||0,effects:[af('bredt.answer',key),af('bredt.return',watches(s)+1),
  ...(pick.share?[{type:'resource',actor:'player',key:meritRes.spent,amount:pick.share}]:[]),
  know('bredt.file',pick.share?'You signed your share over to Bredt.':'You took the file to Hale.')]};
}
