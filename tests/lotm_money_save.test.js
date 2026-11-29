import {linkFixtureInput,copyFixtureTree} from './helpers/fixture_fs.mjs';
import test from 'node:test';
// Live tests use wall-clock limits; YAIRPG_TIMEOUT_SCALE (default 1) stretches them on a loaded machine.
const TS=Number(process.env.YAIRPG_TIMEOUT_SCALE)||1;
import assert from 'node:assert/strict';

const key=id=>JSON.stringify(id==='fixture.cloth'?{id,quality:100}:{id});
const FIXTURE_ROWS = () => {
const data={schema:1,rows:[
 {id:'fixture.buy',revision:1,kind:'purchase',sellerId:'fixture.vendor',place:'fixture.room',minutes:2,
 label:'Buy the bundle',description:'Exchange money for the held bundle and receive change.',report:'You bought the bundle.',
 items:[{key:key('fixture.cloth'),count:1,label:'cloth'},{key:key('fixture.food'),count:2,label:'food'}],
 price:{total:7,unit:'small coins',moneyPerUnit:1,tender:10,change:3}},
 {id:'fixture.wear',revision:1,kind:'wear',place:'fixture.room',minutes:1,label:'Put on the cloth',description:'Put the carried cloth in the clothing slot.',report:'You put on the cloth.',key:key('fixture.cloth'),slot:'torso'}]};
return data;};
// C1/G3/G4: facts written as the effects would leave them pass the live save validators and survive Save, reload, Export and Import (the effects themselves are exercised in lotm_be_clients.test.js and lotm_pay.test.js).
// The fixture builds the live source with the same disposable cast pack as tests/cast_exchange_adapter.test.js.
test('C1/G3/G4 client, pay-line and commission facts round-trip native Save, reload, Export and Import in the Tingen seat', {timeout:300000*TS}, async t=>{
 const {mkdtemp,cp,readdir,mkdir,writeFile,readFile,rm}=await import('node:fs/promises');
 const {join,resolve}=await import('node:path');const {tmpdir}=await import('node:os');
 const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');
 const exec=promisify(execFile),root=process.cwd(),dir=await mkdtemp(join(tmpdir(),'yairpg-c1-save-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const name of ['src','scripts'])await copyFixtureTree(join(root,name),join(dir,name));
 for(const entry of await readdir(root,{withFileTypes:true})){
  if(['.git','src','scripts','tests','private_packs'].includes(entry.name))continue;
  await linkFixtureInput(join(root,entry.name),join(dir,entry.name),entry.isDirectory()?'dir':'file');
 }

 await mkdir(join(dir,'tests'));await cp(join(root,'tests/perspective_controls.test.js'),join(dir,'tests/perspective_controls.test.js'));
 t.diagnostic('CU1 fixture tests the live integrated source.');
 await exec(process.execPath,['--test','tests/perspective_controls.test.js'],{cwd:dir,timeout:30000*TS});
 const arch=await exec(process.execPath,['scripts/check_architecture.mjs'],{cwd:dir,timeout:30000*TS});t.diagnostic(arch.stdout.trim());
 const mainFile=join(dir,'src/main.js');
 await writeFile(mainFile,(await readFile(mainFile,'utf8'))+`
export {whenCastLoaded as cuReady} from './book_world_lotm_cast_days.js';
export const cuEnroll=()=>domainRegistry.command('lotm','enrollBeFresh')();
export const cuValidate=save=>validateSaveEnvelope(save,game_version);
export const cuAct=id=>{domainRegistry.refresh();document.querySelector('[data-lotm="'+id+'"]').onclick();};
`);
 const items=join(dir,'src/items.js');
 await writeFile(items,(await readFile(items,'utf8'))+`\nitem_templates['fixture.food']=new Material({id:'fixture.food',name:'fixture.food',description:'Synthetic food.',value:1});item_templates['fixture.cloth']=new Armor({id:'fixture.cloth',name:'fixture.cloth',description:'Synthetic clothing.',value:1,component_type:'chestplate interior',base_defense:1,component_tier:1,component_stats:{}});\n`);
 const data=FIXTURE_ROWS();
 const evidence={label:'I',locator:'fixture p1'},people=[{id:'fixture.person.lead',indexId:'fixture.person.lead',name:'Lead',tier:'principal',relations:[],knows:[],wants:[],...evidence}];
 people.push({id:'fixture.vendor',indexId:'fixture.vendor',name:'Vendor',tier:'principal',relations:[],knows:[],wants:[],...evidence});
 const schedule=[{id:'fixture.slot',actor:'fixture.vendor',place:'fixture.room',day:1,until:1,from:0,to:100,recurrence:'once',...evidence}];
 const beat={id:'fixture.beat',scene:'fixture.scene',actor:people[0].id,place:'fixture.room',dayIndex:1,until:1,needs:{fact:'fixture.unmet',value:true},effects:[{fact:'fixture.canon',value:true}],...evidence};
 const pack={schema:'lotm-cast/1',people,references:[],remoteWhereabouts:[],placeAliases:[],clockClaims:[],beats:[beat],anchors:[],schedule,
 places:[{id:'fixture.room',indexId:'fixture.room',name:'Room',openingHours:[],travel:{district:'evernight',basis:'fixture'},...evidence}],
 host:{profile:{id:'lotm.early_tingen.canon_beside@1',key:'beside',blurb:'Fixture'},situation:{label:'Fixture'}},
 bindings:{days:[{scene:'fixture.scene',day:1,from:0,to:100}],schedule,beats:[beat]},
 leadLife:{actorId:people[0].id,profile:{id:'book.lead.be@1',key:'be',label:'Be a person',beyonderTrack:false,cash:20,home:null,start:'fixture.room',blurb:'Begin at home.'},knownPlaces:['fixture.room'],history:[],relations:[],intentions:[],untakenChoices:[]},exchanges:data};
 await mkdir(join(dir,'private_packs/lotm-cast'),{recursive:true});
 await writeFile(join(dir,'private_packs/manifest.json'),JSON.stringify({schema:1,supplements:['lotm-cast/cast.json']}));
 await writeFile(join(dir,'private_packs/lotm-cast/cast.json'),JSON.stringify(pack));
 const buildOut=join(dir,'c1-build');
 await exec(process.execPath,['build.js'],{cwd:dir,env:{...process.env,BUILD_OUT:buildOut},timeout:60000*TS,maxBuffer:1024*1024});
 const {createHash}=await import('node:crypto');
 t.diagnostic('Live-source disposable build SHA-256: '+createHash('sha256').update(await readFile(join(buildOut,'dist/bundle.js'))).digest('hex'));
 const worker=join(dir,'c1-save-worker.mjs');
 await writeFile(worker,`
import assert from 'node:assert/strict';
import {boot} from './scripts/headless/runner.mjs';
const g=await boot(null,{seed:37,heroName:null});
const F='book.lotm.be.client.',CM='book.lotm.commission.',PL='book.lotm.pay.';
try {
 await g.module.cuReady();g.module.cuEnroll();
 let initial=JSON.parse(g.internals.create_save());
 const pf=initial.expansion.actors.player.facts;
 // state after Anna's paid session and its once-only settle (12 pence in, 2 out), Glacis paid and still owing the club, a started pay line and a commission with its deposit paid
 Object.assign(pf,{[F+'anna']:'paid',[F+'anna.fee']:10,[F+'anna.favor']:1,[F+'anna.owed']:0,[F+'glacis']:'paid',[F+'glacis.fee']:8,[F+'glacis.favor']:1,[F+'glacis.owed']:1,
  [PL+'consult.status']:'started',[PL+'consult.paid']:2,[CM+'tool.status']:'open',[CM+'tool.stage.deposit']:'paid'});
 initial.character.money=1000.5;
 await g.load(initial);await g.settle();
 const check=async saved=>{const f=saved.expansion.actors.player.facts;g.module.cuValidate(saved);
  assert.equal(saved.character.money,1000.5);assert.equal(f[F+'anna.fee'],10);assert.equal(f[F+'glacis.owed'],1);assert.equal(f[PL+'consult.paid'],2);assert.equal(f[CM+'tool.stage.deposit'],'paid');};
 let saved=await g.save();await check(saved);
 let encoded=await g.exportFile();await g.importFile(encoded);await g.reload();
 saved=await g.save();await check(saved);
 await g.step(2);saved=await g.save();await check(saved);
 assert.deepEqual(g.errors,[]);assert.equal(g.internals.foundationSaveBlocked,false);
 console.log('c1/g3/g4 facts survive save, export, import, reload and 2 steps; money '+saved.character.money);
} finally {g.close();}
`);
 try{const r=await exec(process.execPath,[worker],{cwd:dir,timeout:270000*TS,maxBuffer:1024*1024});t.diagnostic(r.stdout.trim());}
 catch(error){assert.fail(`C1 save fixture failed: ${error.message}\n${error.stdout||''}\n${error.stderr||''}`);}
});
