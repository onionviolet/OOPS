// How a life gets into early Tingen (WER2-WER9, WER12): era, crossing method, host and the
// nine answers shown before confirming. Pure data; the host records the chosen entry and the UI
// reads the answers. Written options are what this build runs; the rest are listed with the reason
// they cannot be chosen yet (UIV1), never hidden. Amounts and hosts are authored proposals (WPR5).
import {LOTM_PENCE as P} from './book_world_lotm_ids.js';
import {LOTM_PROFILES} from './book_world_lotm_lives.js';
import {districtById} from './book_world_lotm_districts.js';

export const LOTM_ENTRY_ERA=1349;
export const LOTM_FRESH_CLERK_NAME='Alfred Miller';
// One line per axis: the written default first, then what is listed but not written.
export const LOTM_ENTRY_AXES=Object.freeze([
 {id:'era',label:'Year',options:[
  {id:'1349',label:'1349, early Tingen',available:true},
  {id:'1352',label:'1352 and later',available:false,reason:'The city has changed by then, and that Tingen is not in the game yet.'}]},
 {id:'method',label:'How you arrive',options:[
  {id:'crossing',label:'You wake in a local who has just died',available:true},
  {id:'design',label:'Brought over by someone\'s design, as in the books',available:false,reason:'Whoever brought you would have a pull and a claim on you, and rules for that are not in the game yet.'}]},
 {id:'host',label:'Host',options:[
  {id:'adult',label:'An adult clerk',available:true},
  {id:'young',label:'A child or teenager',available:false,reason:'The church teams hire only adults, and a young person’s life in Tingen is not in the game yet.'}]}]);

// What each life's crossing is (XM1 into a local clerk; the civil life arrives in person, XM3).
export const entryMethodOf=key=>key==='civil'?'in_person':'crossing';

const officerOf=key=>{const p=LOTM_PROFILES[key];return p.home==='evernight'?'Warden Hale':districtById(p.home).officerLabel;};
const pounds=pence=>`${pence/P.pound} pound${pence===P.pound?'':'s'}`;

// The nine questions every crossing answers (WER3), in plain words, matching what enroll does.
export function entryAnswers(key,{returnable=false,fresh=false}={}){
 const p=LOTM_PROFILES[key];if(!p)throw Error('Choose one of the Tingen starts.');
 if(fresh)return [
  ['Arrival','Tingen, 1349. You wake in the body of a clerk who died during the night.'],
  ['Body','An adult human, healthy enough to work.'],
  ['Memories','Your own memories stay with you. The clerk’s come in fragments: faces, the office routine and the way home.'],
  ['Name and papers',`The post is in ${LOTM_FRESH_CLERK_NAME}’s name. You report as him, with no papers in your bag.`],
  ['Language','The clerk’s Loenese is familiar.'],
  ['Money and belongings',`You have the clerk’s purse of ${pounds(p.cash)}.`],
  ['System','You begin without one.'],
  ['Who notices','Colleagues see a clerk who seems a little changed.'],
  ['Former life','There is no return to a former life from this start.'],
  ['First duty',`Report to ${officerOf(key)} for your supervised probation. You can copy case files or take a watch.`]
 ];
 // With a continuing connection the Village life pauses as a whole and can be resumed (RET3); without one, nothing of it is kept.
 const paused=returnable?(entryMethodOf(key)==='in_person'?'Your Village life pauses where you left it. Resume it from Continuing connection; you travel back in person.':'Your Village life pauses where you left it, money and all. Resume it from Continuing connection; this Tingen life then pauses in turn.')
  :'Your Village life stops where you left it. This character has no way back yet, so Export first if you want to keep playing it.';
 if(key==='beside')return [
  ['Body','An ordinary adult Tingen resident who died in the night. You wake in their body, healthy enough to walk.'],
  ['Memories','Yours carry whole. Local memories come in fragments: neighbours, familiar streets and the way home.'],
  ['Base cheat','Comes with you, unchanged.'],
  ['Money and items',`Nothing physical crosses. The money you held stays behind${returnable?' with your Village life':''}; the resident's own purse, ${pounds(p.cash)}, is yours.`],
  ['Name and papers','The resident’s local name and papers are yours. You have lodging near the household.'],
  ['Language','The resident’s Loenese comes with the body.'],
  ['Who notices','Neighbours see a familiar resident who seems a little changed.'],
  ['Your old life',paused],
  ['What you owe','No church probation or reporting duty. You meet your ordinary living costs from your local purse.']];
 if(entryMethodOf(key)==='in_person')return [
  ['Body','Your own adult body. You arrive in person.'],
  ['Memories','Yours, whole. You carry no one else\'s.'],
  ['Base cheat','Comes with you, unchanged.'],
  ['Money and items',`Of the 29 pounds put up for you beforehand, papers, clothes and one passage took 24. You hold ${pounds(p.cash)}. The money you held before crossing stays behind${returnable?' with your Village life':''}.`],
  ['Name and papers','A bought name on 8-pound papers. The church teams know your old ties.'],
  ['Language','You speak Loenese well enough to pass as a clerk.'],
  ['Who notices','The Nighthawk office knows you are new and keeps a close eye on a new clerk.'],
  ['Your old life',paused],
  ['What you owe',`No money debt. The Nighthawk office offers a civil post: ${pounds(p.contract.weeklyPence)} a week, ${p.contract.termYears} years, secrecy ${p.contract.secrecy}. Later ocean passage needs an official certificate.`]];
 return [
  ['Body','An adult Tingen clerk who died in the night. You wake in their body, healthy enough to work.'],
  ['Memories','Yours carry whole. The clerk\'s come in fragments: faces, the office routine, the way home.'],
  ['Base cheat','Comes with you, unchanged.'],
  ['Money and items',`Nothing physical crosses. The money you held stays behind${returnable?' with your Village life':''}; the clerk\'s own purse, ${pounds(p.cash)}, is yours.`],
  ['Name and papers','The clerk\'s name, papers and post are yours, and their colleagues expect them at work.'],
  ['Language','The clerk\'s Loenese comes with the body.'],
  ['Who notices','No one, at first. Colleagues see a clerk who seems a little changed.'],
  ['Your old life',paused],
  ['What you owe',`The clerk\'s post: report to ${officerOf(key)} and serve a probation under church supervision.`]];
}

// The saved record of how this life got in. Optional on state.lotm: saves enrolled before it hold none.
export function entryRecord(key,leftBehindMoney){
 return {era:LOTM_ENTRY_ERA,method:entryMethodOf(key),host:'adult',leftBehind:{money:leftBehindMoney}};
}
export function validEntryRecord(e){
 return e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).length===4&&e.era===LOTM_ENTRY_ERA&&['crossing','in_person'].includes(e.method)&&e.host==='adult'
  &&e.leftBehind&&typeof e.leftBehind==='object'&&Object.keys(e.leftBehind).length===1&&Number.isSafeInteger(e.leftBehind.money)&&e.leftBehind.money>=0;
}
