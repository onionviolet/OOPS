import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.');
const output=resolve(process.argv[3]||'.local/regressor-return');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:null,wall:1760000000000,opTimeout:25000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pack='book.rt.regression',id=name=>`${pack}.${name}`;
const page=()=>session.page;
const panel=()=>page().locator('#structured_pack_panel');
const details=()=>panel().locator('.structured-status-details');
const button=name=>panel().locator(`[data-structured-action="${id(name)}"]`);
const snapshot=()=>page().evaluate(()=>simulationTestHooks.snapshot());
const open=()=>page().locator('#workspace_navigation select').selectOption('beginning');
const screenshot=name=>page().screenshot({path:join(output,name+'.jpg')});
const sim=save=>save.expansion.simulation;
const body=save=>sim(save).people.player.body;
const known=(save,name)=>sim(save).knowledge.player[id(name)];
const scene=save=>sim(save).situations[id('second_return')];
const localFact=(save,name)=>save.expansion.worlds[id('world')].facts[id(name)];
const loc=save=>save['current location'];
const count=(save,name)=>save.inventories.person.main_character[JSON.stringify({id:id(name)})]?.count??0;
const qi=save=>sim(save).energies.player[id('dragon_vein')].reserve;
const pin=save=>save.content_packs.structured;
const active=save=>save.continuation.lives[save.continuation.active];

async function readDetails(){
    if(!await details().evaluate(node=>node.open))await details().locator('summary').click();
    return details().innerText();
}
async function click(name){
    await button(name).waitFor();
    assert.equal(await button(name).isEnabled(),true,await button(name).locator('..').innerText());
    await button(name).click();
}
async function starts(name){
    await click(name);
    await page().waitForFunction(commandId=>simulationTestHooks.snapshot().expansion.simulation.jobs.some(job=>job.commandId===commandId),id(name));
}
async function finish(name,minutes){
    await starts(name);await session.step(minutes);
    assert.equal((await snapshot()).expansion.actors.player.completed[id(name)],1);
}
async function instant(name){
    await click(name);
    await page().waitForFunction(commandId=>simulationTestHooks.snapshot().expansion.actors.player.completed[commandId]===1,id(name));
}
async function boot(){
    await page().waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await page().evaluate(()=>simulationTestHooks.pause());
    const play=page().locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await open();
}
async function transfer(name){
    const inspect=save=>({clock:save.expansion.clock,place:loc(save),scene:scene(save),record:pin(save),body:body(save),
        method:known(save,'method'),form:known(save,'returned_form'),deaths:save.continuation.deaths,attempt:active(save).attempt,
        root:count(save,'root'),branch:count(save,'branch'),staff:count(save,'court_staff'),qi:qi(save),marked:localFact(save,'marked'),
        initial:pin(active(save).initial),jobs:sim(save).jobs.map(job=>({id:job.id,due:job.due,command:job.commandId}))});
    await page().locator('#save_button').click();
    const before=inspect(await snapshot());
    await page().reload();await boot();
    assert.deepEqual(inspect(await snapshot()),before,`${name} reload`);
    const download=page().waitForEvent('download');
    await page().locator('#save_to_file_button').click();
    const file=join(scratch,name+'.txt');
    await (await download).saveAs(file);
    await session.open();page().on('dialog',dialog=>dialog.accept());
    await Promise.all([page().waitForEvent('load',{timeout:40000}),page().locator('#saved_file_input').setInputFiles(file)]);
    await boot();
    assert.deepEqual(inspect(await snapshot()),before,`${name} literal packet into a fresh profile`);
    return sha(await readFile(file));
}
async function refusal(text){
    const shut=panel().locator('.action-legibility__not-yet');
    if(!await shut.evaluate(node=>node.open))await shut.locator(':scope > summary').click();
    assert.equal(await button('returned_form').isDisabled(),true);
    assert.match(await button('returned_form').locator('..').innerText(),text);
}

const proof={viewport:VIEWPORT};
try{
    await session.start();await session.open();await open();
    const choice=panel().locator('[data-structured-choice="life"]');
    const choices=await choice.locator('option').evaluateAll(rows=>rows.map(row=>row.value));
    assert(choices.includes('book.rt.prior')&&choices.includes('book.rt.returned'));
    await choice.selectOption(pack);
    await screenshot('offer-1920');
    await panel().locator('[data-structured-begin]').click();
    await page().waitForFunction(pack=>simulationTestHooks.snapshot().content_packs?.structured?.packId===pack,pack);
    const start=await snapshot(),anchor=active(start).initial;
    assert.equal(loc(start),id('forest'));
    assert.equal(loc(anchor),loc(start));
    assert.equal(pin(anchor).instanceId,pin(start).instanceId);
    assert.equal(scene(anchor).phase,'opening');
    assert.equal(localFact(anchor,'marked'),false);
    assert.equal(known(anchor,'method'),undefined);
    assert.equal(qi(anchor),0);assert.equal(body(anchor).breathControl,false);
    assert.equal(await button('close_eyes').count(),0);
    await instant('mark_tree');assert.equal(localFact(await snapshot(),'marked'),true);
    await finish('later_years',3);
    assert.equal(loc(await snapshot()),id('court'));
    await instant('learn');
    const lesson=known(await snapshot(),'method');
    assert.equal(lesson.basis.kind,'instruction');
    assert.equal(lesson.basis.attributedTo,id('young_hoon'));
    await finish('prior_practice',3);
    assert.equal(qi(await snapshot()),4);
    await finish('prior_form',2);
    const trained=await snapshot();
    assert.equal(body(trained).ageBand,'older');assert.equal(body(trained).breathControl,true);
    assert.equal(count(trained,'court_staff'),1);assert.equal(qi(trained),2);
    await readDetails();await screenshot('older-form-1920');
    await finish('last_winter',2);
    const old=await snapshot();
    assert.equal(loc(old),id('sickroom'));assert.equal(scene(old).phase,'illness');
    proof.lastWinterExportSha256=await transfer('last-winter-before-regression');
    await Promise.all([page().waitForEvent('load',{timeout:60000}),click('close_eyes')]);
    await boot();
    const returned=await snapshot();
    assert.equal(loc(returned),loc(anchor));assert.equal(scene(returned).phase,'returned');
    assert.equal(returned.expansion.clock,old.expansion.clock);
    assert.equal(body(returned).ageBand,body(anchor).ageBand);
    assert.equal(body(returned).breathControl,body(anchor).breathControl);
    assert.notEqual(pin(returned).lifeId,pin(old).lifeId);
    assert.notEqual(body(returned).instanceId,body(old).instanceId);
    assert.equal(localFact(returned,'marked'),false);
    assert.equal(known(returned,'trail_mark'),undefined);
    assert.equal(known(returned,'prior_form'),undefined);
    assert.deepEqual(known(returned,'method'),{...lesson,basis:{...lesson.basis,kind:'recollection'}});
    assert.equal(count(returned,'court_staff')+count(returned,'root')+count(returned,'branch')+qi(returned),0);
    assert.equal(active(returned).attempt.count,1);
    assert.equal(returned.total_deaths,old.total_deaths+1);
    assert.equal(returned.continuation.deaths.at(-2).cause,'illness');
    assert.equal(returned.continuation.deaths.at(-1).anchor,'initial');
    assert.deepEqual(pin(active(returned).initial),pin(anchor));
    assert.equal(await button('later_years').count(),0);
    await refusal(/need the practice tool/);
    await readDetails();await screenshot('returned-without-means-1920');
    console.log('Saved forest checkpoint restored and the actually learned lesson carried');

    await finish('gather_branch',1);
    await refusal(/unpowered movement/);
    await finish('warm_up',2);
    await refusal(/costs this body 2 internal Qi/);
    await finish('gather_root',2);
    await starts('circulate_root');await session.step(1);
    assert.equal(count(await snapshot(),'root'),0);
    proof.currentRootExportSha256=await transfer('returned-root-in-flight');
    await session.step(2);
    assert.equal(qi(await snapshot()),2);
    await finish('returned_form',2);
    const settled=await snapshot();
    assert.equal(qi(settled),0);assert.equal(count(settled,'branch'),1);
    assert.match(known(settled,'returned_form').value,/same form/);
    proof.settledExportSha256=await transfer('settled-return');
    await readDetails();
    const completed=details().getByText(/Returned form:/);
    await completed.scrollIntoViewIfNeeded();await screenshot('settled-1920');
    for(const size of [14,21]){
        await page().setViewportSize({width:1536,height:864});
        await page().locator('#workspace_navigation select').selectOption('customization');
        const font=page().locator('[aria-label="Font size"]');
        await font.fill(String(size));await font.dispatchEvent('change');
        await page().getByRole('button',{name:'Apply and save',exact:true}).first().click();
        await open();await readDetails();await completed.scrollIntoViewIfNeeded();
        const actual=await panel().evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),overflow:document.documentElement.scrollWidth>innerWidth+1}));
        assert.equal(actual.font,size);assert.equal(actual.overflow,false);
        await screenshot(`settled-1536-${size}`);
    }
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    proof.checkpoint={entered:loc(anchor),returned:loc(returned),bodyRestoredToOpening:true,newLifetimePin:true,
        treeRestored:true,deathAndReturnRecorded:true,oldReserve:qi(old),returnedReserve:qi(returned)};
    proof.observation={lessonCause:lesson.cause,earlierBasis:lesson.basis.kind,returnedBasis:known(returned,'method').basis.kind,
        teacherRetained:true,reconditionsBody:true,completedEarlier:true,completedAfterReturn:true,returnCount:1};
    proof.pageErrors=0;proof.bundleSha256=sha(await readFile(join(build,'dist/bundle.js')));
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
}catch(error){
    await screenshot('failure').catch(()=>{});
    await snapshot().then(save=>writeFile(join(output,'failure.json'),JSON.stringify(save))).catch(()=>{});
    throw error;
}finally{
    await session.close();await server.close();await rm(scratch,{recursive:true,force:true});
}
