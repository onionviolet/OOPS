import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';

const candidate=resolve(process.argv[2]||'.local/hard-laws/candidate');
const out=resolve(process.argv[3]||'.local/hard-laws/proof');
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(candidate,'dist/bundle.js')));
const hosts=await Promise.all([serve(candidate),serve(candidate)]);
const browser=await launchChrome();
const errors=[];
const prefix='original.riverward_hall';
const id=name=>prefix+'.'+name;
const key=name=>JSON.stringify({id:id(name)});
const action=(page,name)=>page.locator(`[data-structured-action="${id(name)}"]`);
const beginning=page=>page.getByRole('combobox',{name:'Other known panels'});
const panel=page=>page.locator('#structured_pack_panel');
const snapshot=page=>page.evaluate(()=>simulationTestHooks.snapshot());
function domains(save) {
    const {actors,simulation,worlds}=save.expansion;
    const stock=save.inventories;
    const facts=worlds[id('world')].facts;
    const qty=name=>stock.person.main_character[key(name)]?.count??0;
    const marks=name=>simulation.owners[id(name)]?.[key('mark')]??0;
    const known=name=>simulation.knowledge.player[id(name)]?.value??null;
    const participant=name=>simulation.people[id(name)].location;
    const jobs=simulation.jobs.map(job=>({id:job.commandId,participants:job.participants}));
    const world={
        door:{place:simulation.people.player.location,ward:facts[id('ward_active')],open:facts[id('door_open')],
            pass:qty('pass'),openCount:actors.player.completed[id('open_front')]??0,receipt:known('door_report')},
        vessel:{shape:facts[id('vessel_shape')],units:qty('cup'),title:simulation.claims[id('vessel_title')],
            storage:stock.storage?.[id('vessel')]?.[key('water')]?.count??0,carried:qty('water'),wax:qty('wax'),
            capacity:simulation.containers[id('vessel')].definition.capacity,receipt:known('vessel_report')},
        lamp:{lit:facts[id('lamp_lit')],seat:simulation.claims[id('witness_seat')].owner,seal:simulation.claims[id('lighting_seal')].status,
            treasury:marks('treasury'),payer:marks('treasurer'),senna:marks('senna'),elio:marks('elio'),
            sennaPlace:participant('senna'),elioPlace:participant('elio'),receipt:known('quorum_report'),ledger:known('ledger_report')},
        jobs
    };
    return world;
}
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
    await action(page,'issue_pass').waitFor();
}
async function step(page,minutes) {
    await page.evaluate(minutes=>simulationTestHooks.workTicks(minutes),minutes);
}
async function play(page,name,minutes=0) {
    await action(page,name).click();
    if(minutes)await step(page,minutes);
    await page.waitForFunction(id=>simulationTestHooks.snapshot().expansion.actors.player.completed[id]===1,id(name));
}
async function blocked(page,name,reason,{visible=true}={}) {
    const notYet=panel(page).locator('.action-legibility__not-yet');
    const summary=notYet.locator(':scope > summary');
    await summary.waitFor();
    if ((await notYet.getAttribute('open'))===null) await summary.click();
    const control=action(page,name);
    assert(await control.isDisabled());
    if (reason) await control.locator('..').filter({hasText:reason}).waitFor({state:visible?'visible':'attached'});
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
    await page.locator('#saved_file_input').setInputFiles({name:'riverward.txt',mimeType:'text/plain',buffer:bytes});
    await loaded;
    await ready(page);
    await beginning(page).selectOption('beginning');
}
async function reload(page) {
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    await beginning(page).selectOption('beginning');
}
async function showDetails(page,result) {
    const details=panel(page).locator('.structured-status-details > summary');
    await details.waitFor();
    if (!await details.locator('..').evaluate(node=>node.open)) await details.click();
    const line=panel(page).getByText(result).first();
    await line.waitFor();
    await line.scrollIntoViewIfNeeded();
}

let page;
try {
    page=await open(hosts[0]);
    await choose(page);
    const denied=domains(await snapshot(page)).door;
    await blocked(page,'open_front',/The ward forbids opening this door/);
    await blocked(page,'walk_front',/The front door must actually open/);
    await blocked(page,'walk_stair',/Accept the keeper’s pass first/);
    await page.screenshot({path:join(out,'hc7-opening-denied.png')});
    await play(page,'issue_pass');
    const permitted=domains(await snapshot(page)).door;
    assert.equal(permitted.pass,1);
    assert.equal(permitted.open,false);
    await play(page,'walk_stair',2);
    const arrived=domains(await snapshot(page)).door;
    assert.equal(arrived.place,id('hall'));
    assert.equal(arrived.ward,true);
    assert.equal(arrived.open,false);
    assert.equal(arrived.openCount,0);
    assert.match(arrived.receipt,/front door stayed closed/);
    const bypassFile=await exportFile(page);
    page=await open(hosts[1],{width:1536,height:864});
    await importFile(page,bypassFile);
    assert.deepEqual(domains(await snapshot(page)).door,arrived);
    await reload(page);
    assert.deepEqual(domains(await snapshot(page)).door,arrived);
    await showDetails(page,/front door stayed closed/);
    await page.screenshot({path:join(out,'hc7-authorized-stair.png')});

    const empty=domains(await snapshot(page)).vessel;
    assert.equal(empty.units,1);
    assert.equal(empty.carried,2);
    await blocked(page,'pour_measure',/Only the pitcher form/, {visible:false});
    await play(page,'fill_vessel');
    const filled=domains(await snapshot(page)).vessel;
    assert.equal(filled.storage,2);
    assert.equal(filled.carried,0);
    await play(page,'shape_pitcher',2);
    const shaped=domains(await snapshot(page)).vessel;
    assert.equal(shaped.shape,'pitcher');
    assert.equal(shaped.storage,2);
    assert.equal(shaped.wax,0);
    assert.deepEqual(shaped.title,empty.title);
    const shapedFile=await exportFile(page);
    page=await open(hosts[0],{width:1536,height:864});
    await importFile(page,shapedFile);
    assert.deepEqual(domains(await snapshot(page)).vessel,shaped);
    await play(page,'pour_measure');
    const poured=domains(await snapshot(page)).vessel;
    assert.equal(poured.storage,1);
    assert.equal(poured.carried,1);
    await play(page,'reverse_shape');
    const reversed=domains(await snapshot(page)).vessel;
    assert.equal(reversed.shape,'cup');
    assert.equal(reversed.units,1);
    assert.equal(reversed.storage,1);
    assert.equal(reversed.carried,1);
    assert.equal(reversed.wax,0);
    assert.deepEqual(reversed.title,empty.title);
    await reload(page);
    assert.deepEqual(domains(await snapshot(page)).vessel,reversed);
    await showDetails(page,/same vessel is a cup again/);
    await panel(page).getByText(/Water measures · 1 stored · 1 carried/).waitFor();
    await page.screenshot({path:join(out,'hc8-reversed-with-contents.png')});
    await play(page,'empty_cup');
    const recovered=domains(await snapshot(page)).vessel;
    assert.equal(recovered.storage,0);
    assert.equal(recovered.carried,2);
    assert.equal(recovered.wax,0);

    await action(page,'light_senna').waitFor();
    assert.equal(await action(page,'light_senna').isDisabled(),false);
    const first=domains(await snapshot(page)).lamp;
    assert.equal(first.treasury,4);
    await play(page,'withdraw_witness');
    const vacancy=domains(await snapshot(page)).lamp;
    assert.equal(vacancy.sennaPlace,id('landing'));
    assert.equal(vacancy.seat,id('treasurer'));
    assert.equal(vacancy.treasury,first.treasury);
    assert.equal(vacancy.lit,false);
    await blocked(page,'light_senna',/Senna is no longer your witness/,{visible:false});
    await blocked(page,'light_elio',/Seat Elio as witness/,{visible:false});
    await showDetails(page,/The treasurer holds the vacant seat/);
    await page.screenshot({path:join(out,'hc10-withdrawn-role.png')});
    await reload(page);
    assert.deepEqual(domains(await snapshot(page)).lamp,vacancy);
    await play(page,'seat_replacement',1);
    await action(page,'light_elio').click();
    await step(page,1);
    const pending=domains(await snapshot(page));
    assert.equal(pending.lamp.treasury,4);
    assert.equal(pending.lamp.seal,'held');
    assert.equal(pending.lamp.lit,false);
    assert.deepEqual(pending.jobs,[{id:id('light_elio'),participants:['player',id('treasurer'),id('elio')]}]);
    const quorumFile=await exportFile(page);
    page=await open(hosts[1],{width:1536,height:864});
    await importFile(page,quorumFile);
    assert.deepEqual(domains(await snapshot(page)),pending);
    await step(page,2);
    const paid=domains(await snapshot(page)).lamp;
    assert.equal(paid.seal,'settled');
    assert.equal(paid.lit,true);
    assert.equal(paid.treasury,2);
    assert.equal(paid.payer,1);
    assert.equal(paid.senna,0);
    assert.equal(paid.elio,1);
    await play(page,'read_lit_ledger');
    const read=domains(await snapshot(page)).lamp;
    assert.match(read.ledger,/read the service ledger/);
    assert.equal(read.receipt,paid.receipt);
    const proofFile=await exportFile(page);
    page=await open(hosts[0],{width:1536,height:864});
    await importFile(page,proofFile);
    await reload(page);
    assert.deepEqual(domains(await snapshot(page)).lamp,read);
    assert.equal(await action(page,'light_elio').isDisabled(),true);
    await beginning(page).selectOption('customization');
    await page.locator('[data-text-size-preset="21"]').evaluate(button=>button.click());
    await beginning(page).selectOption('beginning');
    await page.waitForFunction(()=>{
        const appearance=simulationTestHooks.snapshot().customization;
        return appearance.profiles[appearance.active].settings.typography.size===21;
    });
    await showDetails(page,/read the service ledger/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(out,'hc10-settled-21px.png')});
    assert.deepEqual(errors,[]);

    const common={bundleSha256,browser:await browser.version(),errors,
        setup:'Fresh Beginning selection; public controls, with a scoped browser test hook to observe and advance played minutes.'};
    for (const [file,value] of Object.entries({
        'hc7.json':{denied,permitted,arrived,importedAndReloaded:true,exportSha256:hash(bypassFile)},
        'hc8.json':{empty,filled,shaped,poured,reversed,recovered,shapedFileImported:true,reversedSaveReload:true,exportSha256:hash(shapedFile)},
        'hc10.json':{first,vacancy,pending:{lamp:pending.lamp,jobs:pending.jobs},paid,read,importedPendingAndSettled:true,settledSaveReload:true,
            pendingExportSha256:hash(quorumFile),settledExportSha256:hash(proofFile),fontProfile:'1536×864 at 21 px'}
    })) await writeFile(join(out,file),JSON.stringify({...common,...value},null,2)+'\n');
    console.log(JSON.stringify({bundleSha256,door:arrived,vessel:reversed,quorum:paid,errors}));
} catch(error) {
    await page?.screenshot({path:join(out,'failure.png')}).catch(()=>{});
    if(page)console.error((await page.locator('body').innerText()).slice(-4500));
    throw error;
} finally {
    await browser.close();
    for (const host of hosts) await host.close();
}
