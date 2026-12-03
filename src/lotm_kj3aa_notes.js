// Ch57. The native inventory holds one group of four pages. The existing
// actions still own timing, observations, and the next chapter admission.
export const KJ3AA_WRITE='book.lotm.kj3aa.loose';
export const KJ3AA_BURN='book.lotm.kj3aa.burn';
export const KJ3AA_LEGACY_BURN='lotm.making.main.2007.2';
export const KJ3AA_NOTES_ID='book.lotm.kj3aa_private_notes';
export const KJ3AA_NOTES_KEY=JSON.stringify({id:KJ3AA_NOTES_ID});
const BOUND='book.lotm.kj3aa.notes.physical';
const PAGES={
 fact:'item.'+KJ3AA_NOTES_KEY,op:'gte',value:1,
 reason:'The four private pages need to be in your inventory.'
};
const BURN_SUPPORT={all:[PAGES]};
const physicalEffects={
 [KJ3AA_WRITE]:[
  {type:'item',actor:'player',key:KJ3AA_NOTES_KEY,amount:1},
  {type:'fact',scope:'actor',actor:'player',key:BOUND,value:true}
 ],
 [KJ3AA_BURN]:[{type:'item',actor:'player',key:KJ3AA_NOTES_KEY,amount:-1}]
};

export function kj3aaNotesData(data){
 if(!data)return data;
 const acts=(data.acts||[]).map(row=>{
  if(row.id===KJ3AA_WRITE)return {...row,description:`${row.description} You set down four private pages.`};
  if(row.id===KJ3AA_BURN)return {...row,requires:{all:[...(row.requires?[row.requires]:[]),BURN_SUPPORT]},
   description:'Read and mark the four pages, then burn them over the dustbin.',
   costLabel:'four private pages at completion'};
  return row;
 });
 return {...data,acts};
}

export function bindKj3aaNotesCommands(commands){
 return commands.map(command=>{
  const effects=physicalEffects[command.id];
  return effects?{...command,effects:[...command.effects,...effects]}:command;
 });
}

// A pre-binding save between the two actions already earned the writing.
// Backfill its carrier once. Upgrade an exact legacy in-flight action in
// place while preserving its admitted time, costs, and original effects.
export function normalizeKj3aaNotesEnvelope(save,commands){
 const state=save.expansion;
 const player=state?.actors?.player;
 const sim=state?.simulation;
 const stock=save.inventories?.person?.main_character;
 const notes=sim?.knowledge?.player;
 if(!stock||!sim||!player?.facts||player.facts[BOUND]||player.completed?.[KJ3AA_BURN]||
    notes?.[KJ3AA_BURN+'.seen']||player.facts['book.lotm.kj3aa.notes.burned.ten.seconds'])return false;
 const write=commands.find(command=>command.id===KJ3AA_WRITE);
 const burn=commands.find(command=>command.id===KJ3AA_BURN);
 if(!write||!burn)return false;

 const pending=(sim.jobs||[]).find(job=>job.actorId==='player'&&physicalEffects[job.commandId]);
 if(pending){
  const command=pending.commandId===KJ3AA_WRITE?write:burn;
  const extra=physicalEffects[command.id];
  const oldEffects=command.effects.slice(0,-extra.length);
  const modern=JSON.stringify(pending.effects)===JSON.stringify(command.effects);
  if(!modern&&JSON.stringify(pending.effects)!==JSON.stringify(oldEffects))return false;
  if(modern)return false;
  if(command===write){
   pending.effects.push(...structuredClone(extra));
   return true;
  }
  if(!pending.completionSupport?.requires)return false;
 }
 if(!player.completed?.[KJ3AA_WRITE]||!notes?.[KJ3AA_WRITE+'.seen']||!notes?.[KJ3AA_WRITE+'.questions'])return false;
 if(!stock[KJ3AA_NOTES_KEY])stock[KJ3AA_NOTES_KEY]={count:1};
 player.facts[BOUND]=true;
 if(pending){
  pending.effects.push(...structuredClone(physicalEffects[KJ3AA_BURN]));
  pending.completionSupport.requires={all:[pending.completionSupport.requires,structuredClone(PAGES)]};
 }
 return true;
}
