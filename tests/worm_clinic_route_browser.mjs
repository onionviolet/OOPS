import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';

const candidate=resolve(process.argv[2]||'.local/worm-forecast/candidate');
const output=resolve(process.argv[3]||'.local/worm-forecast/proof');
await mkdir(output,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(candidate,'dist/bundle.js')));
const hosts=await Promise.all([serve(candidate),serve(candidate)]);
const browser=await launchChrome();
const errors=[];
const prefix='book.worm.clinic_route';
const id=name=>prefix+'.'+name;
const action=(page,name)=>page.locator(`[data-structured-action="${id(name)}"]`);
const beginning=page=>page.getByRole('combobox',{name:'Other known panels'});
const panel=page=>page.locator('#structured_pack_panel');
const snapshot=page=>page.evaluate(()=>simulationTestHooks.snapshot());
const domain=save=>{
    const {actors,simulation,worlds}=save.expansion;
    const pouch=JSON.stringify({id:id('pouch')});
    const desk=simulation.owners[id('desk_keeper')]??{};
    const clinic=simulation.owners[id('clinic_clerk')]??{};
    const player=save.inventories.person.main_character;
    const record=name=>simulation.knowledge.player?.[id(name)]?.value??null;
    return {location:simulation.people.player.location,
        closure:worlds[id('world')].facts[id('crossing_closed')],
        observed:actors.player.facts[id('closure_observed')]??null,desk:desk[pouch]??0,
        carrying:player[pouch]?.count??0,clinic:clinic[pouch]??0,
        forecast:record('forecast'),path:record('path'),detour:record('detour'),walked:record('walked'),receipt:record('receipt'),
        crossed:actors.player.completed[id('footbridge')]??0,delivered:actors.player.completed[id('deliver')]??0,
        jobs:simulation.jobs.map(job=>job.commandId)};
};
const stock=state=>[state.desk,state.carrying,state.clinic];
async function ready(page) {
    await page.waitForFunction(()=>!!window.simulationTestHooks&&
        (document.querySelector('#loading_screen_play_button')?.checkVisibility()||
         document.querySelector('#loading_screen')?.style.visibility==='hidden'),null,{timeout:60000});
    await page.evaluate(()=>simulationTestHooks.pause());
    const play=page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click();
    const confirm=page.locator('#hero_creation_panel_confirmation');
    if (await confirm.isVisible()) await confirm.click();
}
async function open(host,viewport={width:1920,height:1080}) {
    const context=await browser.newContext({viewport,acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',dialog=>dialog.accept());
    await page.goto(host.url+'?test_hooks=1');
    await ready(page);
    return page;
}
async function choose(page) {
    await beginning(page).selectOption('beginning');
    await page.getByRole('combobox',{name:'Optional world and life'}).selectOption(prefix);
    await page.locator('[data-structured-begin="begin"]').click();
    await page.waitForFunction(prefix=>simulationTestHooks.snapshot().content_packs.structured?.packId===prefix,prefix);
    await beginning(page).selectOption('beginning');
    await action(page,'read_forecast').waitFor();
}
async function step(page,minutes) {
    await page.evaluate(minutes=>simulationTestHooks.workTicks(minutes),minutes);
}
async function play(page,name,minutes=0) {
    await action(page,name).click();
    if(minutes)await step(page,minutes);
    await page.waitForFunction(id=>simulationTestHooks.snapshot().expansion.actors.player.completed[id]===1,id(name));
}
async function refusal(page,text) {
    const notYet=panel(page).locator('.action-legibility__not-yet');
    const summary=notYet.locator(':scope > summary');
    await summary.waitFor();
    if ((await notYet.getAttribute('open'))===null) await summary.click();
    const bridge=action(page,'footbridge');
    assert(await bridge.isDisabled());
    await bridge.locator('..').filter({hasText:text}).waitFor();
}
async function exportFile(page) {
    const event=page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const chunks=[];
    for await (const bytes of await (await event).createReadStream()) chunks.push(bytes);
    return Buffer.concat(chunks);
}
async function importFile(page,bytes) {
    const loaded=page.waitForEvent('domcontentloaded');
    await page.locator('#saved_file_input').setInputFiles({name:'clinic-route.txt',mimeType:'text/plain',buffer:bytes});
    await loaded;
    await ready(page);
    await beginning(page).selectOption('beginning');
}
async function showDetails(page,result) {
    const details=panel(page).locator('.structured-status-details > summary');
    await details.waitFor();
    if (!await details.locator('..').evaluate(node=>node.open)) await details.click();
    await panel(page).getByText(result).waitFor();
}
let timely,late,imported;
try {
    timely=await open(hosts[0]);
    await choose(timely);
    await play(timely,'read_forecast');
    const forecast=domain(await snapshot(timely));
    assert.match(forecast.forecast,/2 minutes/);
    assert.equal(forecast.path,null);
    assert.deepEqual(stock(forecast),[1,0,0]);
    await play(timely,'ask_path');
    const directions=domain(await snapshot(timely));
    assert.match(directions.path,/cross the footbridge if it is open/);
    assert.equal(directions.location,forecast.location);
    assert.deepEqual(stock(directions),stock(forecast));
    await play(timely,'collect',1);
    await play(timely,'footbridge',2);
    const timelyArrival=domain(await snapshot(timely));
    assert.equal(timelyArrival.location,id('clinic'));
    assert.deepEqual(stock(timelyArrival),[0,1,0]);
    await play(timely,'deliver',1);
    const timelyDone=domain(await snapshot(timely));
    assert.equal(timelyDone.delivered,1);
    assert.equal(timelyDone.closure,false);
    assert.deepEqual(stock(timelyDone),[0,0,1]);

    late=await open(hosts[0]);
    await choose(late);
    await play(late,'read_forecast');
    await play(late,'ask_path');
    await play(late,'collect',1);
    await play(late,'sort_forms',18);
    await action(late,'footbridge').click();
    await step(late,1);
    const crossing=domain(await snapshot(late));
    assert.equal(crossing.closure,true);
    assert.deepEqual(crossing.jobs,[id('footbridge')]);
    assert.deepEqual(stock(crossing),[0,1,0]);
    const crossingFile=await exportFile(late);

    imported=await open(hosts[1],{width:1536,height:864});
    await importFile(imported,crossingFile);
    assert.deepEqual(domain(await snapshot(imported)),crossing);
    await step(imported,1);
    const refused=domain(await snapshot(imported));
    assert.equal(refused.location,id('aid_desk'));
    assert.equal(refused.crossed,0);
    assert.equal(refused.observed,null);
    assert.deepEqual(refused.jobs,[]);
    assert.deepEqual(stock(refused),[0,1,0]);
    await refusal(imported,/The footbridge has closed/);
    await showDetails(imported,/First path: .*cross the footbridge if it is open/);
    await imported.screenshot({path:join(output,'stale-lower-path.png')});
    await imported.locator('#save_button').click();
    await imported.reload();
    await ready(imported);
    await beginning(imported).selectOption('beginning');
    assert.deepEqual(domain(await snapshot(imported)),refused);
    await play(imported,'inspect',1);
    await play(imported,'ask_detour');
    const revised=domain(await snapshot(imported));
    assert.equal(revised.observed,true);
    assert.equal(revised.path,directions.path);
    assert.match(revised.detour,/covered walkway/);
    assert.deepEqual(stock(revised),[0,1,0]);
    await play(imported,'walkway',5);
    assert.deepEqual(stock(domain(await snapshot(imported))),[0,1,0]);
    await play(imported,'deliver',1);
    const finished=domain(await snapshot(imported));
    assert.equal(finished.delivered,1);
    assert.deepEqual(stock(finished),[0,0,1]);
    assert.equal(await action(imported,'deliver').isDisabled(),true);
    const finishedFile=await exportFile(imported);
    const fresh=await open(hosts[0],{width:1536,height:864});
    await importFile(fresh,finishedFile);
    assert.deepEqual(domain(await snapshot(fresh)),finished);
    await fresh.locator('#save_button').click();
    await fresh.reload();
    await ready(fresh);
    await beginning(fresh).selectOption('beginning');
    assert.deepEqual(domain(await snapshot(fresh)),finished);
    await showDetails(fresh,/The clinic clerk signed and took the one sealed pouch/);
    await fresh.screenshot({path:join(output,'delivered-and-imported.png')});
    await beginning(fresh).selectOption('customization');
    await fresh.locator('[data-text-size-preset="21"]').evaluate(button=>button.click());
    await beginning(fresh).selectOption('beginning');
    await fresh.waitForFunction(()=>{
        const presentation=simulationTestHooks.snapshot().customization;
        return presentation.profiles[presentation.active].settings.typography.size===21;
    });
    await showDetails(fresh,/The clinic clerk signed and took the one sealed pouch/);
    assert(await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await fresh.screenshot({path:join(output,'delivered-21px.png')});
    assert.deepEqual(errors,[]);
    const result={bundleSha256,browser:await browser.version(),viewports:['1920×1080','1536×864 at default and 21 px profile'],
        setup:'Two fresh native Beginning selections. Normal actions; a scoped test hook parks and advances the clock and reads state.',
        forecast,directions,timelyArrival,timelyDone,crossing,refused,revised,finished,
        persistence:['in-flight crossing Export and literal Import on sibling origin','refused Save/reload','settled Export and literal Import on fresh origin','settled Save/reload'],
        files:{crossingSha256:hash(crossingFile),settledSha256:hash(finishedFile)},errors};
    await writeFile(join(output,'proof.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
} catch(error) {
    const current=imported??late??timely;
    if(current) {
        await current.screenshot({path:join(output,'failure.png')}).catch(()=>{});
        console.error((await current.locator('body').innerText()).slice(-4000));
    }
    throw error;
} finally {
    await browser.close();
    for (const host of hosts) await host.close();
}
