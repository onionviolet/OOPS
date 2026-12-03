// Usage: node tests/lotm_kj3aa_notes_browser.mjs <BUILD_OUT> <earned checkpoint directory> <output directory>
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {NativeContinuation} from '../scripts/playtest/native-continuation.mjs';
import {exportGameFile} from '../scripts/playtest/capability_files.mjs';
import {KJ3AA_WRITE,KJ3AA_BURN,KJ3AA_LEGACY_BURN,KJ3AA_NOTES_KEY} from '../src/lotm_kj3aa_notes.js';
import {ANNA_DETAILS_KEY} from '../src/lotm_anna_session_items.js';

const [build,seeds,output]=process.argv.slice(2).map(p=>resolve(p));
await mkdir(output,{recursive:true});
const [server,transfer]=await Promise.all([serve(build),serve(build)]);
const session=await new Session({url:server.url+'?test_hooks=1',seed:7,wall:Date.UTC(2026,10,2),opTimeout:20000}).start();
const route=new NativeContinuation(session);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const checkpoint=async name=>JSON.parse(await readFile(join(seeds,'earned-'+name+'.json')));
const stock=(s,key=KJ3AA_NOTES_KEY)=>s.inventories.person.main_character[key]?.count||0;
const person=(s)=>s.expansion.actors.player;
const known=(s,key)=>s.expansion.simulation.knowledge.player[key];
const questions=KJ3AA_WRITE+'.questions';
const letter='book.lotm.kj3aa.letter';
const melissa='book.lotm.kj3ab.letter';
const receipt={bundleSha256:sha(await readFile(join(build,'dist/bundle.js'))),castSha256:sha(await readFile(join(build,'private_packs/lotm-cast/cast.json'))),checks:[],steps:[],transfers:[]};
function check(name){
 receipt.checks.push(name);
 console.log('PASS '+name);
}
const facts=s=>person(s).facts;
const stateOf=s=>({
 clock:s.expansion.clock,place:s['current location'],money:s.character.money,notes:stock(s),anna:stock(s,ANNA_DETAILS_KEY),
 remembered:known(s,questions),burned:known(s,KJ3AA_BURN+'.seen'),letter:known(s,letter+'.seen'),
 jobs:s.expansion.simulation.jobs,completed:person(s).completed,
});
const jump=async (expected,{settle=true}={})=>{
 const before=await route.snapshot();
 assert.equal((await route.view()).arc.next.id,expected);
 assert.equal((await route.startCurrent({exact:true})).id,expected);
 if(settle)await route.settle();
 const after=await route.snapshot();
 receipt.steps.push({id:expected,settled:settle,before:before.expansion.clock,after:after.expansion.clock,pageGroups:stock(after)});
 return after;
};
const button=id=>route.page.locator('[data-lotm="'+id+'"]');
async function readyAfterNavigation() {
 const page=route.page;
 await page.waitForFunction(()=>window.simulationTestHooks&&
  (document.getElementById('loading_screen_play_button')?.checkVisibility()||
   document.getElementById('loading_screen')?.style.visibility==='hidden'));
 await page.evaluate(()=>window.simulationTestHooks.pause());
 const play=page.locator('#loading_screen_play_button');
 if(await play.isVisible())await play.click();
 await route.panel();
}
async function saveReload() {
 await route.page.locator('#save_button').click();
 await route.page.reload();
 await readyAfterNavigation();
 return route.snapshot();
}
async function transferFile(name) {
 const buffer=await exportGameFile(session);
 assert.ok(buffer.length>0);
 // Between stages, reopen the old origin to generate a fresh receiver profile.
 const destination=session.url===server.url+'?test_hooks=1'?transfer:server;
 session.url=destination.url+'?test_hooks=1';
 await session.open();
 const loaded=route.page.waitForEvent('domcontentloaded');
 await route.page.locator('#saved_file_input').setInputFiles({name,mimeType:'text/plain',buffer});
 await loaded;
 await readyAfterNavigation();
 receipt.transfers.push({name,sha256:sha(buffer),bytes:buffer.length,cleanOrigin:true});
 return route.snapshot();
}
try {
 const seed=await checkpoint('ritual');
 receipt.seed={name:'earned-ritual.json',sha256:sha(await readFile(join(seeds,'earned-ritual.json'))),clock:seed.expansion.clock};
 await route.load(seed);
 const initial=await route.snapshot();
 assert.equal(stock(initial),0);
 assert.equal(known(initial,questions),undefined);
 assert.equal((await route.view()).arc.next.id,KJ3AA_WRITE);
 check('Unmodified earned checkpoint admits the next KJ3AA writing action with no notes in stock.');
 let s=await jump(KJ3AA_WRITE);
 const recollection=structuredClone(known(s,questions));
 assert.ok(recollection);
 assert.equal(stock(s),1);
 assert.equal(stock(s,ANNA_DETAILS_KEY),stock(initial,ANNA_DETAILS_KEY));
 assert.match(await route.page.locator('#inventory_content_div').innerText(),/Private notes/);
 assert.equal(await button(KJ3AA_BURN).count(),1);
 assert.equal(await button(KJ3AA_LEGACY_BURN).count(),0);
 assert.match(await button(KJ3AA_BURN).innerText(),/four private pages at completion/i);
 check('Writing leaves one inventory group of four pages and the same current card offers one burn.');
 for(const [width,height] of [[1920,1080],[1536,864]]){
  await route.page.setViewportSize({width,height});
  await button(KJ3AA_BURN).scrollIntoViewIfNeeded();
  assert.equal((await session.uiCheck()).pageOverflow,0);
  await route.page.screenshot({path:join(output,'held-'+width+'.png')});
 }
 const held=await route.snapshot();
 receipt.held={clock:held.expansion.clock,place:held['current location'],money:held.character.money,pageGroups:stock(held),rememberedAt:known(held,questions)?.at};
 s=await jump(KJ3AA_BURN,{settle:false});
 assert.equal(stock(s),1);
 assert.equal(known(s,KJ3AA_BURN+'.seen'),undefined);
 const pending=stateOf(s);
 const burnJob=pending.jobs.find(job=>job.commandId===KJ3AA_BURN);
 assert.equal(burnJob.due-pending.clock,10);
 assert.deepEqual(stateOf(await saveReload()),pending);
 assert.deepEqual(stateOf(await transferFile('KJ3AA-pending.txt')),pending);
 check('Save, reload, and literal file import preserve the pending timer and all four carried pages.');

 const cancel=route.page.locator('[data-lotm="cancel"]').first();
 await cancel.click();
 s=await route.snapshot();
 assert.equal(stock(s),1);
 assert.equal(known(s,KJ3AA_BURN+'.seen'),undefined);
 assert.equal((await route.view()).arc.next.id,KJ3AA_BURN);
 check('Cancelling the imported burn keeps the pages and lets Klein try again.');
 s=await jump(KJ3AA_BURN);
 assert.equal(stock(s),0);
 assert.deepEqual(known(s,questions),recollection);
 assert.equal(stock(s,ANNA_DETAILS_KEY),stock(initial,ANNA_DETAILS_KEY));
 assert.equal(s.character.money,initial.character.money);
 assert.equal(facts(s)['book.lotm.kj3aa.notes.burned.ten.seconds'],true);
 assert.equal(facts(s)['book.lotm.kj3aa.weekly.summary.planned'],true);
 assert.equal(person(s).completed[KJ3AA_BURN],1);
 assert.doesNotMatch(await route.page.locator('#inventory_content_div').innerText(),/Private notes/);
 assert.equal((await route.view()).arc.next.id,letter);
 receipt.burned={clock:s.expansion.clock,pageGroups:stock(s),rememberedAt:known(s,questions)?.at,next:letter};
 check('Completing the original burn consumes only the exact pages once, retains remembered questions, and opens the separate letter.');
 await route.page.screenshot({path:join(output,'burned.png')});
 s=await jump(letter);
 assert.ok(known(s,letter+'.seen'));
 s=await jump(melissa);
 assert.equal(stock(s),0);
 assert.equal(person(s).completed[melissa],1);
 const settled=stateOf(s);
 assert.deepEqual(stateOf(await saveReload()),settled);
 assert.deepEqual(stateOf(await transferFile('KJ3AA-past-letter.txt')),settled);
 check('The native ch57 letter and ch58 Melissa handoff still run and survive reload and literal file transfer.');

 await route.load(await checkpoint('loose'));
 s=await route.snapshot();
 assert.equal(stock(s),1);
 assert.equal((await route.view()).arc.next.id,KJ3AA_BURN);
 assert.equal(stock(await saveReload()),1);
 await jump(KJ3AA_BURN);
 assert.equal(stock(await route.snapshot()),0);
 check('The old earned pre-burn checkpoint receives its exact carrier once and can finish the existing action.');
 await route.load(await checkpoint('burn'));
 s=await route.snapshot();
 assert.equal(stock(s),0);
 assert.equal((await route.view()).arc.next.id,letter);
 check('The old earned post-burn checkpoint stays empty and retains the letter admission.');
 delete held.inventories.person.main_character[KJ3AA_NOTES_KEY];
 await route.load(held);
 assert.equal(stock(await route.snapshot()),0);
 assert.equal(await button(KJ3AA_BURN).isDisabled(),true);
 assert.match(await button(KJ3AA_BURN).getAttribute('title'),/four private pages/);
 check('A counterfactual saved without the exact group keeps the burn blocked and explains why.');
 assert.deepEqual(session.errors,[]);
 check('No browser errors.');
} catch(error) {
 if(route.page){
  await route.page.screenshot({path:join(output,'failure.png')}).catch(()=>{});
  await writeFile(join(output,'failure.txt'),await route.page.locator('body').innerText()).catch(()=>{});
 }
 throw error;
} finally {
 receipt.errors=session.errors;
 await writeFile(join(output,'proof.json'),JSON.stringify(receipt,null,2)+'\n');
 await session.close();
 await Promise.all([server.close(),transfer.close()]);
}
