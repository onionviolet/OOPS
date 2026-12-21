// Native desktop proof: ordinary Tingen crossing and six continuations from one earned save.
// No incident state, relationship, pay or completed action is injected.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {TENT,TENT_COMMANDS,tentIncidentData} from '../src/lotm_tent_incident.js';

import {BAKERY_CUSTOMER as C,bakeryCustomerPack} from '../src/lotm_bakery_customer.js';
import {CIRCUS_NOTICE as N} from '../src/lotm_circus_notice.js';

const build=resolve(process.argv[2]||'.local/edwin-2026-12-02/game2');
const out=resolve(process.argv[3]||'.local/edwin-replay');
const checkpointDir=join(out,'saves');
const pack=JSON.parse(await readFile('private_packs/lotm-cast/cast.json','utf8'));
const data=tentIncidentData(bakeryCustomerPack(pack));assert.ok(data?.customer?.square);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const originalBundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
await mkdir(out,{recursive:true});await mkdir(checkpointDir,{recursive:true});
const served=new Set(),responses=[],captureErrors=[],checkpoints=[];
const server=await serve(build),session=new Session({url:server.url+'?test_hooks=1',seed:87,wall:Date.UTC(2026,10,25,15),opTimeout:90000,
 hooks:{beforeOpen:async context=>context.on('response',r=>{if(new URL(r.url()).pathname==='/dist/bundle.js')responses.push(r.body().then(bytes=>served.add(hash(bytes))).catch(error=>captureErrors.push(String(error))));})}});
async function drainResponses(){await Promise.all(responses);assert.deepEqual(captureErrors,[],'all served gameplay bundle bodies captured before navigation');}
const snap=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const expansion=s=>s.expansion,elapsed=s=>expansion(s).clock-expansion(s).lotm.initializedAt;
const facts=s=>expansion(s).actors.player.facts;
const knowledge=s=>expansion(s).simulation.knowledge.player||{};
const panel=()=>session.page.locator('#lotm_panel');
const button=id=>panel().locator(`[data-lotm="${id}"]`).first();
async function show(){if(!await panel().isVisible())await session.page.getByRole('combobox',{name:'Other known panels'}).selectOption('lotm');const here=panel().getByRole('tab',{name:'Here',exact:true});if(await here.getAttribute('aria-selected')!=='true')await here.click();}
async function reveal(id){
 const b=button(id);assert.equal(await b.count(),1,`native control exists: ${id}`);
 const ancestors=await b.evaluate(n=>{const a=[];for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open)a.push([...p.parentElement.children].indexOf(p));return a.length;});
 for(let i=0;i<ancestors;i++){
  const closed=b.locator('xpath=ancestor::details[not(@open)][last()]');await closed.locator(':scope > summary').click();
 }
 await b.scrollIntoViewIfNeeded();return b;
}
async function start(id){const b=await reveal(id);assert.ok(await b.isEnabled(),`${id}: ${await b.getAttribute('title')}`);await b.click();}
async function finish(id,expected){
 const quoted=await reveal(id);assert.match((await quoted.innerText())+' '+(await quoted.getAttribute('title')||''),new RegExp(`\\b${expected} min\\b`),'duration is visible before choosing '+id);
 const before=await snap();await start(id);const s=await snap();
 const job=expansion(s).simulation.jobs.find(j=>j.commandId===id);
 assert.ok(job,`native job started: ${id}`);assert.equal(job.due-expansion(before).clock,expected);
 await session.step(expected);assert.equal(expansion(await snap()).actors.player.completed[id],(expansion(before).actors.player.completed[id]||0)+1);
}
async function ready(){await session.page.waitForFunction(()=>!!window.simulationTestHooks);await session.page.evaluate(()=>simulationTestHooks.pause());const play=session.page.locator('#loading_screen_play_button');if(await play.isVisible())await play.click({force:true});await drainResponses();await show();}
async function retain(name,s=undefined){
 const state=s||await session.save(),bytes=Buffer.from(JSON.stringify(state)),sha256=hash(bytes);
 await writeFile(join(checkpointDir,name+'.json'),bytes);await writeFile(join(checkpointDir,name+'.meta.json'),JSON.stringify({sha256,bundleSha256:originalBundleSha256,route:'Native UI-earned test checkpoint; no outcome edits'}));
 checkpoints.push({name,sha256,mode:'earned in this run'});return state;
}
async function screenshot(name){await panel().locator('[data-lotm-tent-incident]').scrollIntoViewIfNeeded();await session.page.screenshot({path:join(out,name+'.png')});assert.equal((await session.uiCheck()).pageOverflow,0);}
async function walkTo(place){
 if(expansion(await snap()).simulation.people.player.location===place)return;
 const walk=await reveal('lotm.move.'+place);assert.ok(await walk.isEnabled());await walk.click();
 const s=await snap(),job=expansion(s).simulation.jobs[0];assert.ok(job,'native walk starts a job');await session.step(job.due-expansion(s).clock);
 assert.equal(expansion(await snap()).simulation.people.player.location,place);
}



const edwin=s=>expansion(s).simulation.knowledge[C.id]||{};
const observe=s=>knowledge(s)[C.observed];
const at=async minute=>{const offset=1440+minute-elapsed(await snap());assert.ok(offset>=0, 'negative wait '+offset);if(offset)await session.step(offset);};
try {
 await session.start();
 let before;
 if(process.argv[4]){
  const savedPath=resolve(process.argv[4]);const bytes=await readFile(savedPath);
  const metadata=JSON.parse(await readFile(savedPath.replace(/\.json$/,'.meta.json'),'utf8'));
  assert.equal(hash(bytes),metadata.sha256);assert.equal(metadata.bundleSha256,process.argv[5]||originalBundleSha256);
  before=JSON.parse(bytes);checkpoints.push({name:'edwin-square-ordinary',sha256:metadata.sha256,earnedOnBundleSha256:metadata.bundleSha256,mode:'restored unchanged ordinary UI-earned input'});
 }else{
 await session.open();
 await session.page.getByRole('button',{name:'Cross',exact:true}).click();
 await button('pick_beside').click();
 await session.page.getByRole('button',{name:'Confirm and cross to Tingen',exact:true}).click();
 await session.page.waitForFunction(id=>window.simulationTestHooks?.snapshot()?.expansion?.lotm?.entryProfile===id,pack.host.profile.id);
 await ready();
 await walkTo(data.place);
 console.log('Ordinary UI crossing and walk complete');
 await session.step(TENT.nextDay-elapsed(await snap()));
 console.log('Native clock reached day-two work hours');
 await finish(TENT_COMMANDS.inquire,20);
 await finish(TENT_COMMANDS.flyers,15);
 await finish(N.spare,2);
 await walkTo(data.notice.bakery);
 await start(N.post);
 await session.step(3);
 assert.ok(facts(await snap())[N.posted]);
 await walkTo(data.customer.square);
 await at(566);
 assert.match(await panel().locator('[data-lotm-tent-incident]').innerText(),/notice at the bakery/);
 before=await retain('edwin-square-ordinary');
 }
 const result=[];
 const lastMinute=process.argv.includes('--last-minute');
 for(const mode of lastMinute?['together','directions']:['brief','clarified','warned','early','late','control']){
  await session.open(before);await ready();
  if(mode==='late')await at(591);
  if(lastMinute)await at(588);
  if(mode!=='control'){await finish(mode==='together'?C.fullAnswer:C.answerSquare,1);assert.ok(edwin(await snap())[C.directions]);}
  const brief=mode==='brief'||mode==='clarified',warned=mode==='warned'||mode==='clarified';
  const tent=mode==='early'||mode==='brief'||mode==='directions',transfer=tent||warned||lastMinute;
  if(lastMinute){
   const now=await snap();
   assert.equal(elapsed(now),1440+589);
   assert.equal(!!edwin(now)[C.warning],mode==='together');
   assert.equal(observe(now),undefined);
  }
  if(brief){
   await finish(C.caution,1);
   assert.ok(edwin(await snap())[C.concern]);
   assert.equal(edwin(await snap())[C.warning],undefined);
   assert.match(await panel().locator('[data-lotm-tent-incident]').innerText(),/How long did you have to wait/);
   const mid=await session.save();await session.page.reload();await ready();
   assert.deepEqual(edwin(await snap()),edwin(mid));
   assert.equal(await button(C.caution).count(),0);
  }
  if(warned){
   const atlas=panel().locator('[data-player-atlas]');
   if(!await atlas.evaluate(e=>e.open))await atlas.locator('summary').first().click();
   const warn=atlas.getByRole('button',{name:/Tell Edwin about your 20 min wait.*1 min/});
   await warn.waitFor({timeout:5000});
   for(const [width,height] of [[1920,1080],[1366,768]]){
    await session.page.setViewportSize({width,height});await warn.scrollIntoViewIfNeeded();
    await session.page.screenshot({path:join(out,'warning-'+width+'.png')});
   }
   const clock=elapsed(await snap());
   await warn.click();await session.step(1);
   assert.equal(elapsed(await snap()),clock+1);
   assert.ok(edwin(await snap())[C.warning]);
   assert.equal(observe(await snap()),undefined);
   assert.equal(await warn.count(),0);
  }
  const pre=await session.save();await session.page.reload();await ready();
  assert.deepEqual(edwin(await snap()),edwin(pre),'pre-departure reload');
  if(tent){
   await walkTo(data.notice.bakery);
   await at(592);
   const boundary=await snap();
   console.log('Tent arrival boundary',elapsed(boundary),Object.fromEntries(Object.entries(edwin(boundary)).map(([k,v])=>[k,{at:v.at,value:[C.intention,C.arrival].includes(k)?v.value:undefined}])),expansion(boundary).simulation.people[C.id]?.location);
   if(!edwin(boundary)[C.arrival])await session.step(1);
   assert.equal(edwin(await snap())[C.arrival]?.value,'tent');assert.equal(observe(await snap()),undefined);
   await walkTo(data.place);
   assert.match(await panel().locator('[data-lotm-tent-incident]').innerText(),/Edwin Cole has stopped at the tent/);
  }else{
   await walkTo(data.place);
   await at(603);
   assert.equal(edwin(await snap())[C.arrival]?.value,'delivery');assert.equal(observe(await snap()),undefined);
   await walkTo(data.notice.bakery);
   assert.match(await panel().locator('[data-lotm-tent-incident]').innerText(),/came straight back/);
  }
  if(warned){
   await session.step(1);
   assert.match(observe(await snap())?.value||'',/took your word/);
   assert.match(await panel().locator('[data-player-atlas]').textContent(),/took your word/);
  }
  if(mode==='brief'){
   await session.step(1);
   assert.match(observe(await snap())?.value||'',/spare five minutes/);
   assert.match(await panel().locator('[data-player-atlas]').textContent(),/spare five minutes/);
  }
  const landed=await retain('edwin-'+mode);
  const arrival=edwin(landed)[C.arrival];assert.ok(arrival);
  const after=await session.save();await session.page.reload();await ready();
  assert.deepEqual(edwin(await snap()),edwin(after),'post-arrival reload');
  if(transfer){
   const download=session.page.waitForEvent('download');await session.page.locator('#save_to_file_button').click();
   const chunks=[];for await(const chunk of await(await download).createReadStream())chunks.push(chunk);
   await session.open(); session.page.on('dialog',d=>d.accept());const loaded=session.page.waitForEvent('domcontentloaded');
   await session.page.locator('#saved_file_input').setInputFiles({name:'tingen-edwin.txt',mimeType:'text/plain',buffer:Buffer.concat(chunks)});await loaded;await ready();
   assert.deepEqual(edwin(await snap()),edwin(after),'literal export/import');
   assert.deepEqual(observe(await snap()),observe(after),'observer survives file transfer');
  }
  await screenshot('edwin-'+mode);
  result.push({mode,warningCost:edwin(landed)[C.warning]?edwin(landed)[C.warning].at-edwin(landed)[C.directions].at:null,
   learnedAt:observe(landed)?.at-expansion(landed).lotm.initializedAt,arrivedAt:arrival.at-expansion(landed).lotm.initializedAt,
   reload:true,fileImport:transfer,brief:!!edwin(landed)[C.concern],warning:!!edwin(landed)[C.warning],directions:!!edwin(landed)[C.directions],arrival:arrival.value,observed:!!observe(landed),position:expansion(landed).simulation.people[C.id].location});
  console.log(mode,arrival.value);
 }
 await drainResponses();assert.ok(served.has(originalBundleSha256));
 assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
 await writeFile(join(out,'result.json'),JSON.stringify({schema:lastMinute?'lotm-edwin-last-minute/1':'lotm-edwin-errand-browser/2',bundleSha256:originalBundleSha256,result,checkpoints,errors:captureErrors},null,2));
}catch(error){
 if(session.page)await session.page.screenshot({path:join(out,'failed.png')}).catch(()=>{});
 throw error;
}finally{await session.close();await server.close();}
