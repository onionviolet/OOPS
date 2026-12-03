import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';

const candidate=resolve(process.argv[2]||'.local/regressor-method/candidate');
const output=resolve(process.argv[3]||'.local/regressor-method/proof');
await mkdir(output,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(candidate,'dist/bundle.js')));
const hosts=await Promise.all([serve(candidate),serve(candidate)]);
const browser=await launchChrome();
const errors=[];
const action=(page,era,name)=>page.locator(`[data-structured-action="book.rt.${era}.${name}"]`);
const beginning=page=>page.getByRole('combobox',{name:'Other known panels'});
const snapshot=page=>page.evaluate(()=>simulationTestHooks.snapshot());
const panel=page=>page.locator('#structured_pack_panel');
const domain=(save,era)=>{
    const {simulation,actors}=save.expansion;
    const prefix='book.rt.'+era;
    const own=simulation.knowledge.player;
    const item=name=>save.inventories.person.main_character[JSON.stringify({id:prefix+'.'+name})]?.count??0;
    return {body:simulation.people.player.body.id,life:simulation.people.player.lifeId,
        control:simulation.people.player.body.breathControl,qi:simulation.energies.player[prefix+'.dragon_vein'].reserve,
        method:own[prefix+'.method'].value,basis:own[prefix+'.method'].basis.kind,branch:item('branch'),root:item('root'),
        result:own[prefix+'.completed']?.value??null,executions:actors.player.completed[prefix+'.full_form']??0,
        jobs:simulation.jobs.map(job=>job.commandId)};
};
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
async function choose(page,era) {
    await beginning(page).selectOption('beginning');
    await page.getByRole('combobox',{name:'Optional world and life'}).selectOption('book.rt.'+era);
    await page.locator('[data-structured-begin="begin"]').click();
    await page.waitForFunction(era=>simulationTestHooks.snapshot().content_packs.structured?.packId==='book.rt.'+era,era);
    await beginning(page).selectOption('beginning');
    await action(page,era,era==='prior'?'full_form':'gather_branch').waitFor();
}
async function step(page,minutes) {
    await page.evaluate(minutes=>simulationTestHooks.workTicks(minutes),minutes);
}
async function play(page,era,name,minutes) {
    await action(page,era,name).click();
    await step(page,minutes);
    await page.waitForFunction(id=>simulationTestHooks.snapshot().expansion.actors.player.completed[id]===1,'book.rt.'+era+'.'+name);
}
async function refusal(page,text) {
    const notYet=panel(page).locator('.action-legibility__not-yet');
    const summary=notYet.locator(':scope > summary');
    await summary.waitFor();
    if (!await notYet.getAttribute('open').then(value=>value!==null)) await summary.click();
    const form=action(page,'returned','full_form');
    assert(await form.isDisabled());
    await form.locator('..').filter({hasText:text}).waitFor();
}
async function literalExport(page) {
    const event=page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const chunks=[];
    for await (const bytes of await (await event).createReadStream()) chunks.push(bytes);
    return Buffer.concat(chunks);
}
async function literalImport(page,bytes) {
    const loaded=page.waitForEvent('domcontentloaded');
    await page.locator('#saved_file_input').setInputFiles({name:'regressor.txt',mimeType:'text/plain',buffer:bytes});
    await loaded;
    await ready(page);
    await beginning(page).selectOption('beginning');
}
let prior,returned,imported;
try {
    prior=await open(hosts[0]);
    await choose(prior,'prior');
    const earlier=domain(await snapshot(prior),'prior');
    assert.equal(earlier.control,true);
    assert.equal(earlier.qi,2);
    assert.equal(earlier.branch,1);
    await play(prior,'prior','full_form',2);
    const earlierDone=domain(await snapshot(prior),'prior');
    assert.equal(earlierDone.executions,1);
    assert.equal(earlierDone.qi,0);
    assert.equal(earlierDone.branch,1);

    returned=await open(hosts[0]);
    await choose(returned,'returned');
    const fresh=domain(await snapshot(returned),'returned');
    assert.notEqual(fresh.body,earlier.body);
    assert.notEqual(fresh.life,earlier.life);
    assert.equal(fresh.basis,'recollection');
    assert.equal(fresh.method,earlier.method);
    assert.equal(fresh.branch+fresh.root+fresh.qi,0);
    await refusal(returned,/You need a branch/);
    await play(returned,'returned','gather_branch',1);
    await refusal(returned,/Your breath falters in this body/);
    await play(returned,'returned','warm_up',2);
    await refusal(returned,/You need 2 internal Qi/);
    await returned.screenshot({path:join(output,'refused-at-zero-qi.png')});
    await returned.locator('#save_button').click();
    await returned.reload();
    await ready(returned);
    await beginning(returned).selectOption('beginning');
    await refusal(returned,/You need 2 internal Qi/);
    await play(returned,'returned','gather_root',2);
    assert.equal(domain(await snapshot(returned),'returned').root,1);
    await action(returned,'returned','circulate_root').click();
    await step(returned,1);
    const pending=domain(await snapshot(returned),'returned');
    assert.equal(pending.qi,0);
    assert.deepEqual(pending.jobs,['book.rt.returned.circulate_root']);
    const pendingFile=await literalExport(returned);

    imported=await open(hosts[1],{width:1536,height:864});
    await literalImport(imported,pendingFile);
    assert.deepEqual(domain(await snapshot(imported),'returned'),pending);
    await step(imported,2);
    const fed=domain(await snapshot(imported),'returned');
    assert.equal(fed.qi,2);
    assert.equal(fed.root,0);
    assert.deepEqual(fed.jobs,[]);
    await play(imported,'returned','full_form',2);
    const finished=domain(await snapshot(imported),'returned');
    assert.equal(finished.result,earlierDone.result);
    assert.equal(finished.qi,0);
    assert.equal(finished.executions,1);
    assert.equal(finished.branch,1);
    assert.equal(finished.root,0);
    assert.equal(await action(imported,'returned','full_form').isDisabled(),true);
    await imported.locator('#save_button').click();
    await imported.reload();
    await ready(imported);
    await beginning(imported).selectOption('beginning');
    assert.deepEqual(domain(await snapshot(imported),'returned'),finished);
    const settledFile=await literalExport(imported);
    const freshImport=await open(hosts[0],{width:1536,height:864});
    await literalImport(freshImport,settledFile);
    assert.deepEqual(domain(await snapshot(freshImport),'returned'),finished);
    const details=panel(freshImport).locator('.structured-status-details > summary');
    await details.click();
    await panel(freshImport).getByText(/The full form landed cleanly/).waitFor();
    await freshImport.screenshot({path:join(output,'returned-form-settled.png')});
    await beginning(freshImport).selectOption('customization');
    await freshImport.locator('[data-text-size-preset="21"]').evaluate(button=>button.click());
    await beginning(freshImport).selectOption('beginning');
    await freshImport.waitForFunction(()=> {
        const appearance=simulationTestHooks.snapshot().customization;
        return appearance.profiles[appearance.active].settings.typography.size===21;
    });
    await details.waitFor();
    if (!await details.locator('..').evaluate(node=>node.open)) await details.click();
    await panel(freshImport).getByText(/The full form landed cleanly/).waitFor();
    assert(await freshImport.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await freshImport.screenshot({path:join(output,'returned-form-settled-21px.png')});
    assert.deepEqual(errors,[]);
    const result={bundleSha256,browser:await browser.version(),surface:'Two public Beginning routes on a freshly rebuilt browser bundle. Normal commands and saves; the scoped test hook pauses and advances time and observes outcomes.',
        viewports:['1920×1080','1536×864 at default and 21 px profile'],earlier,earlierDone,fresh,pending,fed,finished,
        refusalReasons:['missing practice branch','present body lacks stable breathing','no current internal Qi'],literalImportFreshOrigins:true,
        persistence:['refusal Save/reload','pending root circulation export/import','settled Save/reload','settled export/import'],
        files:{pendingSha256:hash(pendingFile),settledSha256:hash(settledFile)},errors};
    await writeFile(join(output,'proof.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
} catch(error) {
    const current=imported??returned??prior;
    if (current) {
        await current.screenshot({path:join(output,'failure.png')}).catch(()=>{});
        console.error((await current.locator('body').innerText()).slice(-4500));
    }
    throw error;
} finally {
    await browser.close();
    for (const host of hosts) await host.close();
}
