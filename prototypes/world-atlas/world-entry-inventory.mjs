// Public entry directions, independent of reader output or inferred place access.
// Typed entries are registered by src/book_world_beginning_registration.js;
// Ryan is registered by src/capability_runs/index.js, not the Beginning picker.
import {playStatus,routeEvidence} from './play-status.mjs';
const evidenceHref=id=>'#workbench/play-evidence/'+id;
const entry=(id,label,kind,identity,choice,card,route,scope)=>Object.freeze({
 id,label,kind,...identity,choice,evidenceHref:evidenceHref(card),route,scope,availability:'distributable',
});
const beginning=(id,label,packId,choice,card,scope)=>entry(id,label,'typed-beginning',{packId},choice,card,
 'From a fresh Village life, open Beginning, choose '+choice+', then Confirm arrival.',scope);
const capability=(id,label,runId,choice,card,scope)=>entry(id,label,'capability-run',{runId},choice,card,
 'From a fresh Village life, open Capability runs, choose '+choice+', then Begin this run.',scope);

export const NATIVE_WORLD_ENTRIES=Object.freeze([
 {id:'ri',label:'Reverend Insanity',evidenceHref:'#workbench/play-evidence/fang-academy-opening',evidenceLabel:'Fang Yuan’s playable choices and evidence',availability:'distributable',kind:'typed-beginning',packId:'book.ri.lead',choice:'Reverend Insanity · the returned clan youth',route:'From a fresh Village life, open Beginning, choose Reverend Insanity · the returned clan youth, then Confirm arrival. Play through the academy and first infusion, then choose how to recover.',scope:'The native replay continues through the academy prize, first Moonblade and preparation for dormitory feeding.'},
 {id:'worm',label:'Worm',evidenceHref:'#workbench/play-evidence/taylor-backpack-bus',evidenceLabel:'Taylor’s playable choices and evidence',availability:'distributable',kind:'typed-beginning',packId:'book.worm.lead',choice:'Worm · Taylor Hebert',route:'From a fresh Village life, open Beginning, choose Worm · Taylor Hebert, then Confirm arrival.',scope:'Taylor’s washroom opening and its native actions. Reader places are not all travel destinations.'},
 {id:'sup',label:'Super Supportive',evidenceHref:'#workbench/play-evidence/alden-bedside-choice',evidenceLabel:'Alden’s playable choices and evidence',availability:'distributable',kind:'typed-beginning',packId:'book.sup.lead',choice:'Super Supportive · Alden Thorn',route:'From a fresh Village life, open Beginning, choose Super Supportive · Alden Thorn, then Confirm arrival.',scope:'Alden’s hospital visitor opening, not a full world itinerary. Reader places are not all travel destinations.'},
 {id:'pr',label:'The Perfect Run',evidenceHref:'#workbench/play-evidence/ryan-wyvern-visit',evidenceLabel:'Ryan’s playable choices and evidence',availability:'distributable',kind:'capability-run',runId:'ryan',choice:'Ryan Romano · New Rome',route:'From a fresh Village life, open Capability runs, choose Ryan Romano · New Rome, then Begin this run.',scope:'An independent saved capability run. This does not move the Village character into a typed Beginning or expose all reader places.'},
 entry('village','The Village','native-start',{},'PLAY','village-watch-relay',
  'From the title screen, keep the ordinary opening and press PLAY.',
  'The default Village life. Meet the elder, train for the watch and take a relay shift.'),
 entry('lotm','Lord of the Mysteries','fresh-launch',{},'Lord of the Mysteries · inherit a Tingen clerk’s life','tingen-clerk-launch',
  'On the title screen, open Choose a different life, select Lord of the Mysteries · inherit a Tingen clerk’s life, then press PLAY.',
  'Report to Warden Hale and copy a case file for merit. The separate a borrowed moment Beginning is a later Klein exercise. Klein’s developer campaign and canon cast beginning require local private assets.'),
 entry('mol','Mother of Learning','world-doorway',{},'Begin Cyoria’s later practice as Zorian','cyoria-later-practice',
  'From a fresh Village life, meet the elder. Open Notebook → Here → Mother of Learning and read the Cyoria chart. Choose Begin Cyoria’s later practice as Zorian.',
  'A separate later-practice branch with shared-mana copies, face-to-face reports and a stocked Black Room. Early Zorian and a retained-body visitor are separate starts. The source cast archive uses local private assets.'),
 beginning('hp','Harry Potter','book.hp.lead','Harry Potter · the boy in the cupboard','harry-cupboard-entry',
  'Play Harry’s first cupboard actions. The train uses the term calendar. The full household and summer bridge in earlier replays used a local private cast supplement.'),
 beginning('ss','Shadow Slave','book.ss.river','Shadow Slave · Great River passage as Sunny','shadow-river-passage',
  'Take the boat, wait or return, and check what Sunny and Nephis each remember after the crossing. The later Estuary and original apprentice and company lives have separate openings.'),
 beginning('paradise','Reincarnation Paradise','book.su.lead','Reincarnation Paradise · Su Xiao','su-xiao-recruitment',
  'A bounded lead opening with the recruitment choice, treatment and the first trial panel.'),
 capability('rezero','Re:Zero','rezero_stall','Subaru · Capital market','rezero-capital-market',
  'Ask the fruit seller for the date, cross into the side street, then use the return to compare Subaru’s memory with the seller’s recognition. First morning and Tower visit are separate runs.'),
 beginning('rtoc','A Regressor’s Tale of Cultivation','book.rt.regression','A Regressor’s Tale of Cultivation · Seo’s second return','regressor-second-return',
  'Earn a form in the earlier life, return to the forest, and find out which steps the returned body must learn again. Two standalone practice seats are also listed in Beginning.'),
 capability('orv','Omniscient Reader','orv_story_cost','Omniscient Reader · The weight of a Story','orv-paid-story',
  'Observe a sponsor pay to show a memory. Earn a Story and use it later under different bodily limits. Familiar tracks is an independent Chungmuro run.'),
 beginning('twi','The Wandering Inn','book.twi.door','The Wandering Inn · Erin Solstice','wandering-inn-door',
  'Cross between the inn and Stitchworks in Celum. Recover after the door runs out of mana and deliver a sample to Lyonette.'),
 beginning('sss','SSS-Class Revival Hunter','book.sss.revival','SSS-Class Revival Hunter · Kim Gong-Ja','revival-hunter-return',
  'Make two named returns. See which skills carry over and how the higher-class penalty delays the trip back.'),
 beginning('wus','Wish Upon the Stars','book.wus.steak','Wish Upon the Stars · Shane Wyndham','wish-steak-dinner',
  'Trade one Minor Wish for Benny’s experience. The first request fails without payment, and the later meal belongs to Benny.'),
 beginning('riverward','Riverward Hall','original.riverward_hall','Riverward Hall · ward, vessel and lamp','riverward-hall-entry',
  'An original hall. Gain passage at the side stair, handle the same vessel through a change of shape, or fund a lamp with the seated witnesses.'),
 capability('canal','Canal station','canal_continuity','Canal station · Borrowed hands','canal-borrowed-hands',
  'Borrow a worker’s hands. Deliver the medicine through the dry chute or take the wet route and settle the witnessed debt afterward.'),
]);
export function withNativeWorldEntries(worlds){
 const result=worlds.map(w=>({...w,views:[...w.views]}));
 for(const entry of NATIVE_WORLD_ENTRIES){let world=result.find(w=>w.id===entry.id);if(!world){world={id:entry.id,label:entry.label,views:['entry','things','making','reading']};result.push(world)}
  if(!world.views.includes('entry'))world.views.push('entry');
  Object.assign(world,{nativeEntry:entry,readOnly:false});
 }
 return result;
}
const entryRoles={
 'typed-beginning':'Native Beginning · bounded opening','capability-run':'Independent capability run',
 'native-start':'Ordinary opening','fresh-launch':'Title-screen life','world-doorway':'Notebook entry from Village',
};

export const worldEntryAvailability=entry=>entry.availability==='local-private'?'Local private assets required':'Distributable game entry';

export function worldEntryRole(w){
 if(w.source)return 'Source game · reference';
 if(w.nativeEntry)return entryRoles[w.nativeEntry.kind];
 if(w.registeredOnly)return 'Registered content · entry not listed';
 if(w.readOnly)return 'Reader findings · no native entry listed';
 return 'Registered world';
}
export function worldEntryStatus(w, report){
 if(w.source||w.readOnly)return playStatus();
 const receipt=routeEvidence(report,w.nativeEntry?.evidenceHref);
 return playStatus({receipt,gap:w.nativeEntry?'The entry is registered. Its named replay receipt is unavailable.':w.registeredOnly?'An exercised entry into this registered group has not been cited.':
  'A matching life, entry action and build receipt is needed for '+w.label+'.'});
}
export const hasNativeEntry=w=>Boolean(w.nativeEntry);
const countLabel=(count,singular,plural=singular+'s')=>count+' '+(count===1?singular:plural);
export const overviewSummary=(worlds,readingOnly)=>countLabel(worlds.filter(hasNativeEntry).length,'world')+' with native routes listed in this Atlas · '+countLabel(worlds.filter(w=>w.source).length,'source-game reference')+' · '+countLabel(readingOnly.length,'reading world')+' without a listed native entry';
export const overviewRows=[['village','lotm','mol'],['hp','ri','ss','paradise'],['worm','sup','pr','riverward'],['rezero','rtoc','orv'],['twi','sss','wus','canal'],['proto23','testpacks','frontier','library'],['yair','proto23-src','arkivia']];

export const worldNodeLabel=(world,count)=>world.label+' · '+(count||!world.nativeEntry?count:({'typed-beginning':'Beginning','capability-run':'Capability run','native-start':'Start','fresh-launch':'Title-screen life','world-doorway':'Notebook entry'})[world.nativeEntry.kind]);

export const SOURCE_GAMES = {
 yair:{label:'Yet Another Idle RPG (upstream)',note:'Upstream geography from git, compared with what OOPS registers today'},
 proto23:{label:'Proto23 (original)',note:'The original single-file game, read statically. OOPS keeps its own Proto23 reference places separately.'},
 arkivia:{label:'Arkivia',note:'Proto23-inspired browser RPG and a source of design ideas.'},
};

export function worldRoster(data, title=id=>id){
 const worlds=withNativeWorldEntries([
  {id:'village',label:'The Village',note:'Native region, where a fresh game starts',game:'oops',views:['places','making']},
  {id:'lotm',label:'Lord of the Mysteries',cast:'lotm',group:'Lord of the Mysteries',views:['places','scenes','things','making','locations','districts','reading']},
  {id:'mol',label:'Mother of Learning',cast:'mol',group:'Mother of Learning',views:['places','scenes','things','making','locations','encounter','reading']},
  {id:'hp',label:'Harry Potter',group:'Harry Potter',views:['locations','things','making','unlocks','reading']},
  {id:'ri',label:'Reverend Insanity',group:'Reverend Insanity',views:['locations','things','making','reading']},
  {id:'ss',label:'Shadow Slave',group:'Shadow Slave',views:['locations','things','making','reading']},
  {id:'paradise',label:'Reincarnation Paradise',group:'Reincarnation Paradise',views:['locations']},
  {id:'proto23',registeredOnly:true,label:'Proto23 reference',group:'Proto23 reference',views:['locations']},
  {id:'testpacks',registeredOnly:true,label:'Private test packs',note:'These test lives require local private assets.',group:'Private test packs',views:['locations']},
  {id:'yair',label:SOURCE_GAMES.yair.label,source:'yair',game:'yair',note:SOURCE_GAMES.yair.note,views:['source','making']},
  {id:'proto23-src',label:SOURCE_GAMES.proto23.label,source:'proto23',note:SOURCE_GAMES.proto23.note,views:['source']},
  {id:'arkivia',label:SOURCE_GAMES.arkivia.label,source:'arkivia',note:SOURCE_GAMES.arkivia.note,views:['source']},
  {id:'frontier',registeredOnly:true,label:'Frontier outposts',note:'Registered, but no route from the Village at a fresh start',group:'Frontier, not reached from the Village',views:['locations']},
 ]);
 for(const f of data.findings?.worlds||[]){
  if(!f.read)continue;
  let world=worlds.find(w=>w.id===f.world);
  if(!world){world={id:f.world,label:title(f.world),readOnly:true,note:'Read by the batch readers; no native entry listed',views:['things','making','reading']};worlds.push(world);}
  if(f.limited) for (const tab of ['people','places','reader-scenes']) if (!world.views.includes(tab)) world.views.push(tab);
  if(f.counts.places?.distinct&&!world.views.includes('places'))world.views.splice(world.views.indexOf('things')+1,0,'places');
  if(f.counts.people?.distinct&&!world.views.includes('people'))world.views.splice(world.views.indexOf('things')+1,0,'people');
  if(f.powers||f.counts.abilities?.distinct)world.views.splice(world.views.indexOf('making')+1,0,'powers');
  if(f.groups||f.counts.groups?.distinct)world.views.splice(world.views.indexOf('people')>=0?world.views.indexOf('people')+1:world.views.indexOf('things')+1,0,'groups');
  const reading=world.views.indexOf('reading');
  if(f.sceneIndex)world.views.splice(reading<0?world.views.length:reading,0,'reader-scenes');
 }
 for(const world of worlds){
  if(data.books?.[world.cast]?.people?.length&&!world.views.includes('people'))world.views.splice(world.views.indexOf('things')+1,0,'people');
  if(data.placeActivities?.[world.id]?.length&&!world.views.includes('places'))world.views.unshift('places');
  if(!world.source&&!world.views.includes('rules'))world.views.push('rules');
 }
 return worlds;
}
