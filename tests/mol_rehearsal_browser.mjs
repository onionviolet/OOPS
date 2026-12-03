import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {validateSaveEnvelope} from '../src/save_files.js';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.');
const output=resolve(process.argv[3]||'.local/cyoria-rehearsal');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:null,wall:1760000000000,opTimeout:20000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const base='book.mol.';
const lecture=base+'zorian.s0.invocations_class';
const drill=base+'zorian.s1.skip_class_drill';
const entry=base+'begin_zorian_rehearsal';
const d=s=>s.expansion.motherOfLearning;
const facts=s=>s.expansion.actors.player.facts;
const snapshot=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const card=id=>session.page.locator(`[data-action-legibility-key="action:${id}"]`);
const action=id=>card(id).locator('button.action-legibility__button');
const shot=name=>session.page.screenshot({path:join(output,name+'.jpg')});

async function boot() {
    const page=session.page;
    await page.waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await page.evaluate(()=>simulationTestHooks.pause());
    if(await page.locator('#loading_screen_play_button').isVisible())await page.locator('#loading_screen_play_button').click();
}
async function panel() {
    const page=session.page;
    await page.locator('#workspace_navigation select').selectOption('notebook');
    await page.locator('[data-notebook-view="here"]').click();
    const host=page.locator('#feature_expansion_panel');
    if(!await host.evaluate(node=>node.open))await host.locator(':scope > summary').click();
    const section=host.locator(':scope > div > details').filter({has:page.locator('summary').filter({hasText:/Mother of Learning/})}).first();
    if(!await section.evaluate(node=>node.open))await section.locator(':scope > summary').click();
    return section;
}
async function act(id) {
    const button=action(id);
    await button.waitFor();
    assert(await button.isEnabled(),await card(id).innerText());
    await button.click();
}
async function settle(id) {
    await act(id);
    for(let i=0;i<250;i++){
        if(!(await snapshot()).expansion.simulation.jobs.some(job=>job.commandId===id))return;
        await session.page.evaluate(()=>simulationTestHooks.workTicks(100));
    }
    assert.fail('Timed action did not settle: '+id);
}
function nearBoundary(earned) {
    const near=structuredClone(earned);
    const target=(d(near).runStartedAt??d(near).initializedAt)+29*1440+17*60-1;
    const delta=target-near.expansion.clock;
    assert(delta>0);
    assert.equal(near.expansion.simulation.jobs.length,0);
    for(const family of ['checks','controllers']){
        for(const scheduled of Object.values(near.expansion.simulation[family]))scheduled.due+=delta;
    }
    near.expansion.clock=target;
    const time=near['current time'];
    const local=time.hour*60+time.minute+delta;
    let days=Math.floor(local/1440);
    time.day_count+=days;
    time.hour=Math.floor((local%1440)/60);
    time.minute=local%60;
    while(days-->0)if(++time.day>30){time.day=1;if(++time.month>12){time.month=1;time.year++;}}
    validateSaveEnvelope(near,near['game version']);
    return near;
}
async function crossBoundary(earned) {
    const near=nearBoundary(earned);
    await session.open(near);
    assert.equal((await snapshot()).expansion.clock,near.expansion.clock);
    assert.deepEqual(d(await snapshot()).restartBudget,d(earned).restartBudget,'skipping idle minutes spends no restart');
    await Promise.all([session.page.waitForEvent('load',{timeout:40000}),session.page.evaluate(()=>advanceTicks(2))]);
    await boot();
    return snapshot();
}
async function persistence(name, state) {
    await session.page.locator('#save_button').click();
    const before=state(await snapshot());
    await session.page.reload();
    await boot();
    assert.deepEqual(state(await snapshot()),before);
    const download=session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const file=join(scratch,name+'.txt');
    await (await download).saveAs(file);
    await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    await Promise.all([session.page.waitForEvent('load',{timeout:40000}),session.page.locator('#saved_file_input').setInputFiles(file)]);
    await boot();
    assert.deepEqual(state(await snapshot()),before);
    return {state:before,exportSha256:sha(await readFile(file)),reload:true,literalImport:true};
}
const relevant=s=>({
    budget:d(s).restartBudget,runs:d(s).runs,clock:s.expansion.clock,
    at:s['current location'],lecture:facts(s)[base+'invocationStudied'],
    drill:s.expansion.actors.player.completed[drill]??0,
    settledRestarts:(s.continuation.deaths??[]).filter(row=>row.kind==='restart').length,
});
try{
    await session.start();await session.open();
    const page=session.page,local=page.locator('#location_actions_div');
    await page.locator('[data-nearby-verb="talk:villageElder"]').click();
    for(const key of ['hello','what happened','ask to leave 1','need to'])await local.locator(`.talk-view [data-topic-id="${key}"]`).click();
    await page.locator('#center_mode_back').click();
    await session.step(3);
    await panel();await settle(base+'chart');
    assert.equal(await action(base+'begin_zorian').isEnabled(),true);
    assert.match(await card(entry).innerText(),/one.restart rehearsal/i);
    await shot('offer-1920');
    for(const scale of [14,21]){
        await page.setViewportSize({width:1536,height:864});
        await page.evaluate(size=>{document.documentElement.style.fontSize=size+'px';},scale);
        await action(entry).scrollIntoViewIfNeeded();
        assert.equal(await action(entry).isVisible(),true);
        await shot('offer-1536-'+scale);
    }
    await page.setViewportSize(VIEWPORT);
    await page.evaluate(()=>{document.documentElement.style.fontSize='';});
    const village=await snapshot();
    await act(entry);
    await page.waitForFunction(()=>{const c=simulationTestHooks.snapshot().continuation;
        return c?.lives[c.active]?.initial.expansion.motherOfLearning?.restartBudget?.remaining===1;},null,{timeout:15000});
    assert.equal((await snapshot()).continuation.lives['life-1'].paused['current location'],'Village');
    await act(base+'move.court');
    assert(await action(drill).isDisabled(),'fresh Zorian cannot spend practice time exploiting unlearned material');
    await act(base+'move.academy');await settle(lecture);
    const earned=await session.save();
    assert.equal(facts(earned)[base+'invocationStudied'],true);
    assert.equal(d(earned).restartBudget.remaining,1);

    const restarted=await crossBoundary(earned);
    assert.deepEqual(d(restarted).restartBudget,{remaining:0});
    assert.equal(d(restarted).runs,2);
    assert.equal(restarted.expansion.actors.player.completed[lecture],undefined);
    assert.equal(facts(restarted)[base+'invocationStudied'],true);
    const restartedReceipt=await persistence('last-run-opening',relevant);
    await panel();
    await act(base+'move.court');
    assert(await action(drill).isEnabled());
    await settle(drill);
    const finalEarned=await session.save();
    assert.equal(finalEarned.expansion.actors.player.completed[drill],1);
    const closed=await crossBoundary(finalEarned);
    assert.equal(d(closed).runs,2,'the spent rehearsal never opens a third run');
    assert.equal(d(closed).restartBudget.remaining,0);
    assert.equal(closed.expansion.actors.player.completed[drill],1,'final work remains in the terminal save');
    assert.equal(relevant(closed).settledRestarts,1);
    assert(Number.isSafeInteger(d(closed).restartBudget.closedAt));
    const closedReceipt=await persistence('closed',relevant);

    const connection=session.page.locator('#continuation_open');
    const view=session.page.locator('#continuation_view');
    if(!await view.isVisible()){
        if(!await connection.isVisible())await session.page.getByRole('combobox',{name:'Other known panels'}).selectOption('continuation');
        if(!await view.isVisible())await connection.click();
    }
    assert.match(await view.innerText(),/rehearsal ended/);
    assert.equal(await session.page.locator('[data-continuation-action^="restart"]').count(),0);
    await shot('closed-1920');
    const resume=session.page.locator('[data-continuation-action="resume:life-1"]');
    await resume.click();
    await Promise.all([session.page.waitForEvent('load',{timeout:40000}),resume.click()]);
    await boot();
    const resumed=await snapshot();
    assert.equal(resumed['current location'],'Village');
    assert.deepEqual(resumed['current time'],village['current time']);
    assert.deepEqual(resumed.inventories.person.main_character,village.inventories.person.main_character);
    assert.equal(resumed.character.money,village.character.money);
    const finalCopy=resumed.continuation.lives[closed.continuation.active].paused;
    assert.deepEqual(d(finalCopy).restartBudget,d(closed).restartBudget);
    assert.equal(finalCopy.expansion.actors.player.completed[drill],1);
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    const proof={bundleSha256:sha(await readFile(join(build,'dist/bundle.js'))),release:'agent-verified',viewport:VIEWPORT,
        via:'Fresh Village, open Cyoria chart, choose one-restart rehearsal, earn lecture, let the month end, use remembered drill, let final month end, resume Village.',
        setup:'Both clock-only fixtures skip uneventful time and shift scheduled checks by the same delta. The native calendar resolves the two boundaries.',
        checks:{ordinaryStartOffered:true,freshDrillRefused:true,restarted:restartedReceipt,closed:closedReceipt,villageResumed:true,pageErrors:0}};
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
} catch(error){
    await shot('failure').catch(()=>{});
    throw error;
} finally {
    await session.close();
    await server.close();
    await rm(scratch,{recursive:true,force:true});
}
