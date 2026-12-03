import test from 'node:test';
import assert from 'node:assert/strict';
import {definePlaceActs} from '../src/place_acts.js';
import {bindKj3aaNotesCommands,kj3aaNotesData,normalizeKj3aaNotesEnvelope,KJ3AA_WRITE,KJ3AA_BURN,KJ3AA_NOTES_KEY} from '../src/lotm_kj3aa_notes.js';

const original={acts:[KJ3AA_WRITE,KJ3AA_BURN,'book.lotm.kj3aa.letter'].map((id,index)=>({
 id,minutes:[20,10,10][index],place:'lotm.place.moretti',operation:'use',label:id,description:'Description',report:'Report',knowledgeKey:id+'.seen',
}))};
const profile={worldId:'book.lotm.tingen',group:'book_lotm',situationId:'book.lotm.tingen.canon_beside'};
const old=definePlaceActs(original,profile);
const commands=bindKj3aaNotesCommands(definePlaceActs(kj3aaNotesData(original),profile));
function save({written=false,burned=false,pending=null}={}){
 const owners={};
 const player={facts:{},completed:{}};
 const sim={jobs:[],knowledge:{player:{}}};
 if(written){
  player.completed[KJ3AA_WRITE]=1;
  for(const k of ['seen','questions'])sim.knowledge.player[KJ3AA_WRITE+'.'+k]={at:34};
 }
 if(burned)sim.knowledge.player[KJ3AA_BURN+'.seen']={at:44};
 if(pending){
  const d=old.find(d=>d.id===pending);
  sim.jobs.push({commandId:pending,actorId:'player',due:44,costs:[],effects:structuredClone(d.effects),
   completionSupport:{schema:1,requires:structuredClone(d.completionRequires),coLocated:true,location:d.location,failure:'refund'}});
 }
 return {inventories:{person:{main_character:owners}},expansion:{actors:{player},simulation:sim}};
}
const item=s=>s.inventories.person.main_character[KJ3AA_NOTES_KEY];
const job=s=>s.expansion.simulation.jobs[0];

test('exact write and burn gain physical settlement and keep their old time, atomic cost and observations',()=>{
 for(const [index,amount] of [[0,1],[1,-1]]){
  const [previous,next]=[old[index],commands[index]];
  assert.equal(next.duration,previous.duration);
  assert.deepEqual(next.costs,previous.costs);
  assert.deepEqual(next.effects.slice(0,previous.effects.length),previous.effects);
  assert.deepEqual(next.effects.find(e=>e.type==='item'),{type:'item',actor:'player',key:KJ3AA_NOTES_KEY,amount});
 }
 assert.match(JSON.stringify(commands[1].requires),/four private pages need/);
 assert.deepEqual(commands[1].completionRequires,commands[1].requires);
 assert.deepEqual(commands[2],old[2]);
});

test('legacy carrier is backfilled exactly once after earned writing and before earned burning',()=>{
 const fresh=save(),written=save({written:true}),burned=save({written:true,burned:true});
 for(const other of [fresh,burned]){
  const unchanged=structuredClone(other);
  assert.equal(normalizeKj3aaNotesEnvelope(other,commands),false);
  assert.deepEqual(other,unchanged);
 }
 assert.equal(normalizeKj3aaNotesEnvelope(written,commands),true);
 assert.equal(item(written).count,1);
 assert.equal(normalizeKj3aaNotesEnvelope(written,commands),false);
 delete written.inventories.person.main_character[KJ3AA_NOTES_KEY];
 assert.equal(normalizeKj3aaNotesEnvelope(written,commands),false);
 assert.equal(item(written),undefined);
});

test('legacy in-flight writing and burning retain their quotes and upgrade only the exact job once',()=>{
 const writing=save({pending:KJ3AA_WRITE});
 assert.equal(normalizeKj3aaNotesEnvelope(writing,commands),true);
 assert.deepEqual(job(writing).effects,commands[0].effects);
 assert.equal(job(writing).due,44);
 assert.equal(item(writing),undefined);
 assert.equal(normalizeKj3aaNotesEnvelope(writing,commands),false);
 const burning=save({written:true,pending:KJ3AA_BURN});
 assert.equal(normalizeKj3aaNotesEnvelope(burning,commands),true);
 assert.equal(item(burning).count,1);
 assert.deepEqual(job(burning).effects,commands[1].effects);
 assert.deepEqual(job(burning).costs,old[1].costs);
 assert.equal(job(burning).due,44);
 assert.deepEqual(job(burning).completionSupport.requires.all[0],old[1].completionRequires);
 assert.match(JSON.stringify(job(burning).completionSupport.requires),/four private pages need/);
 assert.equal(normalizeKj3aaNotesEnvelope(burning,commands),false);
 const invalid=save({written:true,pending:KJ3AA_BURN});
 job(invalid).effects[0].value='An altered effect';
 const unchanged=structuredClone(invalid);
 assert.equal(normalizeKj3aaNotesEnvelope(invalid,commands),false);
 assert.deepEqual(invalid,unchanged);
});
