// A margin lesson on an older save says nothing about how to handle doubt.
// Only a new, explicit demonstration followed by Bredt's own paid work counts.
import {WATCH} from './lotm_bram_watch.js';
import {LOTM_LOCATIONS as L} from './book_world_lotm_ids.js';
import {af,know} from './book_world_lotm_kit.js';
import {meritRes} from './book_world_lotm_merit.js';
import {COPY_FILE} from './lotm_copy_routine.js';

const P='book.lotm.bredt.';
const watches=s=>s.actors.player.completed[WATCH]||0;
export function validateBredt(s,assert){
 const {facts:f,completed}=s.actors.player;
 const when=f[P+'watch'],share=f[P+'share'],answer=f[P+'answer'],back=f[P+'return'];
 if([when,share,answer,back].every(v=>v===undefined))return;
 const learned=f['book.lotm.copy_file.resolution']==='flagged'&&completed[COPY_FILE.submit]>0;
 assert(learned&&Number.isSafeInteger(when)&&when>0&&when<=watches(s)+1&&share===1,'Check Bredt’s lesson and his share.');
 const told=s.simulation.knowledge.player?.[P+'file'];
 assert(answer===undefined?back===undefined&&!told:
  ['hale','bredt'].includes(answer)&&told&&Number.isSafeInteger(back)&&back>when&&back<=watches(s)+1,
  'Check your answer to Bredt.');
}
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
  const text=answer==='hale'?'Bredt stops by the watch book. “Hale held it up to the lamp. It was a six. I’ve put it in the margin.”':
   'Bredt stops by the watch book. “I didn’t guess. I left the number blank and put my name beside it, and they sent the original up.”';
  return {text,choices:[]};
 }
 const minutes=commands.get(COPY_FILE.ask).duration,share=f[P+'share'];
 return {text:'Bredt has a file he copied for you, with a blot on one number. “I marked it, like you showed me. Is that a six?”',
  choices:[{id:'bredt.hale',label:'Take it to Hale · '+minutes+' min',minutes,cost:'You keep the merit from his file.'},
   {id:'bredt.bredt',label:'Let Bredt decide · '+share+' merit',share,cost:'He signs the file, and the merit you had from it goes to him.'}]};
}
export function bredtAnswer(s,id,commands,balance){
 const pick=bredtVisit(s,commands)?.choices.find(a=>a.id===id);
 if(!pick)throw Error('Bredt isn’t waiting with a file.');
 if(pick.share>balance)throw Error('You’ve already spent that merit.');
 const key=id.slice(6);
 return {minutes:pick.minutes||0,effects:[af('bredt.answer',key),af('bredt.return',watches(s)+1),
  ...(pick.share?[{type:'resource',actor:'player',key:meritRes.spent,amount:pick.share}]:[]),
  know('bredt.file',pick.share?'Bredt signed the file himself. The merit from it is his.':'You took Bredt’s file to Hale.')]};
}
