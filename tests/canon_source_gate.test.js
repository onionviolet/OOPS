// A pack thought, encounter or making waits until the life has read to its passage in the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {LOTM_IDS as I} from '../src/book_world_lotm_ids.js';
import {lifeReach,rowPassage,sourceGate,sourceOpen,unreadableSourceRows} from '../src/canon_source_reach.js';
const evidence={label:'I',locator:'fixture p1'},home='fixture.place.home';
const person=id=>({id:`fixture.person.${id}`,indexId:`fixture.person.${id}`,name:id,tier:'principal',relations:[],knows:[],wants:[],...evidence});
const thought=(id,locator)=>({id:`fixture.thought.${id}`,label:id,description:'Consider it.',...(locator?{locator}:{}),steps:[{id:'think',kind:'infer',label:'Think',description:'Think it over.',minutes:1,
 report:`I thought about ${id}.`,uncertainty:'It is only a guess.',observation:{basis:'recalled',actor:'player',value:'I recall it.'}}]});
const encounter=(id,locator)=>({id:`fixture.encounter.${id}`,label:id,description:'Look.',place:home,targetId:null,requires:null,locator,moves:[{id:'look',label:'Look',description:'Look closely.',minutes:1,report:`You looked at ${id}.`}]});
const making=(id,locator)=>({id:`fixture.making.${id}`,revision:1,kind:'document',operation:'destroy',place:home,minutes:1,label:id,description:'Burn it.',report:'You burned it.',object:{key:`fixture.${id}.gone`,value:true},locator});
const act=(id,place)=>({id:`fixture.act.${id}`,place:home,operation:'inspect',label:'Inspect',description:'Look carefully.',minutes:1,knowledgeKey:`fixture.seen.${id}`,report:'You looked.',...place});
const schedule=[{id:'fixture.slot',actor:'fixture.person.relative',place:home,day:1,until:1,from:0,to:100,recurrence:'once',...evidence}];
const fixture={schema:'lotm-cast/1',people:[person('lead'),person('relative')],references:[],remoteWhereabouts:[],placeAliases:[],clockClaims:[],beats:[],anchors:[],schedule,
 places:[{id:home,indexId:home,name:'Willow flat',openingHours:[],travel:{district:'evernight',basis:'fixture'},...evidence}],
 host:{profile:{id:'lotm.early_tingen.canon_beside@1',key:'beside',blurb:'Fixture'},situation:{label:'Fixture'}},
 bindings:{days:[{scene:'fixture.scene',day:1,from:0,to:100}],schedule,beats:[]},
 leadLife:{actorId:'fixture.person.lead',profile:{id:'book.lead.be@1',key:'be',label:'Be a person',beyonderTrack:false,cash:1,home:null,start:home,blurb:'Begin at home.'},knownPlaces:[home],history:[],relations:[],intentions:[],untakenChoices:[]},
 // The later acts keep their locator under `source`, as the played arcs do.
 householdActs:{objects:[],acts:[act('early',{locator:'en v1 ch4 P001-P009'}),act('middle',{source:{locator:'v1 ch125 P067–P076; v1 ch126 P001–P002'}}),act('unread',{source:{locator:'v1 ch130 P001–P004'}}),act('book2',{source:{locator:'v2 ch3 P001–P020'}})]},
 inferences:{chains:[thought('past','zh 第125章 p47; zh 第125章 p58'),thought('split','zh 第125章 p2; zh 第127章 p1'),thought('ahead','zh 第141章 p48'),
  thought('book_two','zh b2 第1章 p28'),thought('book_four','zh b4 第65章 p58'),thought('garbled','chapter one'),thought('nowhere')]},
 abilityConflicts:{encounters:[encounter('past','zh 第100章 p1'),encounter('ahead','zh b3 第62章 p32')]},
 making:{schema:1,rows:[making('past','0:57:62'),making('ahead','2:89:9')]}};
const actualFetch=globalThis.fetch;
globalThis.fetch=async path=>({ok:true,json:async()=>path.endsWith('manifest.json')?{schema:1,supplements:['lotm-cast/cast.json']}:structuredClone(fixture)});
const {whenCastLoaded}=await import('../src/book_world_lotm_cast_days.js');
await whenCastLoaded();globalThis.fetch=actualFetch;
const host=await import('../src/book_world_lotm_cast_host.js');
const {bare,hostOver}=await import('./lotm_helpers.js');
const life=(done=[],jobs=[])=>({clock:1,lotm:{entryProfile:'book.lead.be@1',runMode:'canon',initializedAt:0},worlds:{[I.world]:{facts:{}}},actors:{player:{facts:{},completed:Object.fromEntries(done.map(id=>[id,1]))}},
 simulation:{people:{player:{location:home}},knowledge:{player:{}},jobs}});
const preview=()=>({visible:true,eligible:true,reasons:[],costs:[]});
const names=offers=>offers.map(o=>o.id.replace(/^fixture\.\w+\./,'').replace(/\.(think|look)$/,''));
const thoughts=state=>names(host.castInferenceOffers(state,preview));
const early='fixture.act.early',middle='fixture.act.middle';

test('the lead is offered only thoughts whose passage the finished acts have read past',()=>{
 assert.equal(host.castAvailable,true);
 assert.deepEqual(thoughts(life()),[],'a life that has finished nothing has no book thought yet');
 assert.deepEqual(thoughts(life([early])),[]);
 assert.deepEqual(thoughts(life([early,middle])),['past'],'a row waits for its latest citation; later chapters and books stay hidden');
 assert.deepEqual(thoughts(life([middle,'fixture.act.book2'])),['past','split','ahead','book_two'],'book two is past all of book one and short of book four');
});
test('a row whose locator cannot be read stays hidden and the pack check names it',()=>{
 for(const state of [life(),life([early,middle,'fixture.act.unread','fixture.act.book2'])])for(const id of ['garbled','nowhere'])assert.ok(!thoughts(state).includes(id));
 assert.deepEqual(unreadableSourceRows(fixture),[{family:'thoughts',id:'fixture.thought.garbled',locator:'chapter one'},{family:'thoughts',id:'fixture.thought.nowhere',locator:null}]);
});
test('a thought already had, or under way, keeps its place when the life has not reached it',()=>{
 const had='fixture.thought.book_four.think',state=life([middle,had]);
 state.simulation.knowledge.player[`inference.${had}`]={stage:'interpreted',value:'I thought about book_four.',at:0,cause:'fixture'};
 const row=host.castInferenceOffers(state,preview).find(o=>o.id===had);assert.equal(row.record,'I thought about book_four.');
 assert.ok(thoughts(life([middle],[{commandId:'fixture.thought.ahead.think'}])).includes('ahead'));
 assert.deepEqual(thoughts(life([middle])),['past']);
});
test('the start path refuses a thought the life has not reached, and starts one it has',()=>{
 const o=hostOver(bare());o.host.enroll('be',{independent:true});
 const jobs=()=>o.box.p.state.simulation.jobs.map(j=>j.commandId),past='fixture.thought.past.think';
 assert.throws(()=>o.host.act(past),/has not come to this yet/);assert.deepEqual(jobs(),[]);
 (o.box.p.state.actors.player.completed||={})[middle]=1;
 assert.throws(()=>o.host.act('fixture.thought.ahead.think'),/has not come to this yet/);assert.deepEqual(jobs(),[]);
 o.host.act(past);assert.deepEqual(jobs(),[past]);
});
test('encounters and makings from the pack wait behind the same gate; the host keeps its own',()=>{
 const state=life([middle]);
 assert.deepEqual(names(host.castAbilityOffers(state,preview)),['past']);assert.deepEqual(names(host.castAbilityOffers(life(),preview)),[]);
 const made=host.castMakingOffers(state,preview).map(o=>o.id);assert.ok(made.includes('fixture.making.past'));assert.ok(!made.includes('fixture.making.ahead'));
 const own=host.castMakingCommands.filter(d=>!d.id.startsWith('fixture.'));assert.ok(own.length>0);
 const open=host.castSourceReader(life());assert.ok(own.every(open),'commands the host adds itself name no pack row');
});
test('the gate leaves the admitted terms of a saved thought alone',()=>{
 for(const d of host.castInferenceCommands)assert.ok(!/source|reach|passage/i.test(JSON.stringify([d.requires,d.completionRequires,d.visibleWhen,d.effects.filter(e=>e.type==='fact')])));
});
test('row and act locators read as book, chapter and paragraph',()=>{
 assert.deepEqual(rowPassage('zh 第142章 p55; zh 第143章 p11'),[1,143,11]);
 assert.deepEqual(rowPassage('zh b3 第232章 p2; zh b3 第232章 p54; zh b3 第232章 p47'),[3,232,54]);
 assert.deepEqual(rowPassage('0:57:62'),[1,57,62]);assert.deepEqual(rowPassage('2:168:44; 2:168:59'),[2,168,59]);
 for(const bad of [undefined,null,'','fixture p1','zh 第125章 p47; see notes','zh 第125章 p47 later'])assert.equal(rowPassage(bad),null);
 const acts=fixture.householdActs.acts;
 assert.deepEqual(lifeReach(acts,{[early]:1,[middle]:1}),[1,126,2]);assert.deepEqual(lifeReach(acts,{'fixture.act.book2':1,[middle]:1}),[2,3,20]);
 assert.equal(lifeReach(acts,{}),null);assert.equal(lifeReach(acts,undefined),null);assert.equal(lifeReach(undefined,{[early]:1}),null);
});
// Private-data regression (skips on a clean clone): the lead's day 56 checkpoint against the live pack.
const packFile=new URL('../private_packs/lotm-cast/cast.json',import.meta.url);
const privateRoot=process.env.YAIRPG_PRIVATE_ROOT||new URL('../docs/research/novels/lord-of-mysteries/private/',import.meta.url).pathname;
const dayFile=`${privateRoot}kj3ba-harbor-emergency-2026-11-09/completed-checkpoint.json`;
test('live pack: every gated row can be read',{skip:!existsSync(packFile)&&'private pack absent'},()=>{
 assert.deepEqual(unreadableSourceRows(JSON.parse(readFileSync(packFile,'utf8'))),[]);
});
test('live pack: on day 56 no thought from a later chapter is open and the reached ones are',{skip:(!existsSync(packFile)||!existsSync(dayFile))&&'private pack or checkpoint absent'},async()=>{
 const {defineInferences}=await import('../src/cast_inference_adapter.js');
 const pack=JSON.parse(readFileSync(packFile,'utf8')),completed=JSON.parse(readFileSync(dayFile,'utf8')).expansion.actors.player.completed;
 const commands=defineInferences(pack.inferences,{worldId:I.world,group:'book_lotm',situationId:I.situation}),gate=sourceGate(pack,commands),reach=lifeReach(pack.householdActs.acts,completed);
 assert.deepEqual(reach.slice(0,2),[1,129]);
 const open=commands.filter(d=>sourceOpen(gate,d.id,{reach,completed})).map(d=>rowPassage(pack.inferences.chains.find(r=>r.id===d.inference.chainId).locator));
 assert.ok(open.length>0);assert.ok(open.every(([book,chapter])=>book===1&&chapter<=129));
 const due=pack.inferences.chains.filter(r=>{const at=rowPassage(r.locator);return at[0]===1&&at[1]<129;});assert.equal(open.length,due.length);
});
