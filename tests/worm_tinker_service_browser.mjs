import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';
import {openPanel} from '../scripts/fixture_browser.cjs';

const build = resolve(process.argv[2] ?? '.local/worm-tinker-service/game');
const out = resolve(process.argv[3] ?? '.local/worm-tinker-service/proof');
await mkdir(out,{recursive:true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(build,'dist/bundle.js')));
const origins = await Promise.all([serve(build),serve(build)]);
const browser = await launchChrome();
const contexts = [], served = [], pageErrors = [], transfers = [];
const prefix = 'book.worm.tinker_service';
const id = name => `${prefix}.${name}`;
const key = name => JSON.stringify({id:id(name)});
const panel = page => page.locator('#structured_pack_panel');
const action = (page,name) => page.locator(`[data-structured-action="${id(name)}"]`);
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());

async function observe(page) {
    const save = await snap(page), {simulation:s,worlds,actors,clock} = save.expansion;
    const inventory = save.inventories.person.main_character;
    const count = name => inventory[key(name)]?.count ?? 0;
    const stock = (person,name) => s.owners[id(person)]?.[key(name)] ?? 0;
    const note = name => s.knowledge.player?.[id(name)]?.value ?? null;
    return {clock, pack:save.content_packs.structured?.packId, cleared:worlds[id('world')]?.facts[id('cleared')],
        outage:worlds[id('world')]?.facts[id('outage')],housing:count('press_housing'),service:count('service_pack'),
        linen:count('linen'),press:count('harbor_press'),caseInez:stock('inez','inez_case'),caseNoor:stock('noor','inez_case'),
        ada:stock('ada','packed_linen'),noorAt:s.people[id('noor')]?.location,notes:['press','case','dispatch'].map(note),
        completed:Object.fromEntries(Object.entries(actors.player.completed).filter(([key]) => key.startsWith(prefix))),
        jobs:s.jobs.map(job => ({id:job.commandId,due:job.due})),events:Object.entries(s.events).filter(([key])=>key.includes(prefix))};
}
async function ready(page) {
    await page.waitForFunction(()=>!!window.simulationTestHooks&&
        (document.getElementById('loading_screen_play_button')?.checkVisibility()||
         document.getElementById('loading_screen')?.style.visibility==='hidden'),null,{timeout:60000});
    await page.evaluate(()=>simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click({force:true});
    const confirm = page.locator('#hero_creation_panel_confirmation');
    if(await confirm.isVisible()) await confirm.click();
    await page.evaluate(()=>simulationTestHooks.pause());
}
async function open(origin) {
    const context = await browser.newContext({viewport:{width:1920,height:1080},acceptDownloads:true});
    contexts.push(context);
    context.on('response',response=>{
        if(new URL(response.url()).pathname==='/dist/bundle.js') served.push(response.body().then(hash));
    });
    const page = await context.newPage();
    page.setDefaultTimeout(65000);
    page.on('pageerror',error=>pageErrors.push(error.message));
    page.on('dialog',dialog=>dialog.accept());
    await page.goto(origin.url+'?test_hooks=1');
    await ready(page);
    return page;
}
async function choose(page) {
    await openPanel(page,'beginning');
    await page.getByRole('combobox',{name:'Optional world and life'}).selectOption(prefix);
    await page.locator('[data-structured-begin="begin"]').click();
    await page.waitForFunction(prefix=>simulationTestHooks.snapshot().content_packs.structured?.packId===prefix,prefix);
    await openPanel(page,'beginning');
}
const ticks = (page,minutes) => page.evaluate(minutes=>simulationTestHooks.workTicks(minutes),minutes);
async function play(page,name,minutes=0) {
    await action(page,name).click();
    if(minutes)await ticks(page,minutes);
    await page.waitForFunction(command=>simulationTestHooks.snapshot().expansion.actors.player.completed[command]===1,id(name));
}
async function exportFile(page) {
    const pending = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    return readFile(await(await pending).path());
}
async function importFile(page,bytes) {
    const nav = page.waitForEvent('domcontentloaded');
    await page.locator('#saved_file_input').setInputFiles({name:'harbor.txt',mimeType:'text/plain',buffer:bytes});
    const rejection = page.getByText(/Import rejected|Import blocked/).first();
    await Promise.race([nav,rejection.waitFor({state:'attached'}).then(async()=>{throw Error(await rejection.textContent());})]);
    await ready(page);
    await openPanel(page,'beginning');
}
async function persist(page,name) {
    const before = await observe(page);
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    await openPanel(page,'beginning');
    assert.deepEqual(await observe(page),before,name+' same-origin reload');
    const bytes = await exportFile(page);
    const target = await open(origins.find(origin=>!page.url().startsWith(origin.url)));
    await importFile(target,bytes);
    assert.deepEqual(await observe(target),before,name+' fresh-origin import');
    transfers.push({name,clock:before.clock,fileSha256:hash(bytes),literalFreshOrigin:true});
    await page.context().close();
    console.log('Save, reload and fresh-origin import:',name);
    return target;
}
async function showRefusal(page,name,reason) {
    const notYet = panel(page).locator('.action-legibility__not-yet');
    const summary = notYet.locator(':scope > summary');
    if(!await notYet.evaluate(node=>node.open)) await summary.click();
    assert.ok(await action(page,name).isDisabled());
    assert.match(await action(page,name).locator('..').innerText(),reason);
}
async function details(page,pattern) {
    const group = panel(page).locator('.structured-status-details');
    if(!await group.evaluate(node=>node.open))await group.locator('summary').click();
    await group.getByText(pattern).scrollIntoViewIfNeeded();
}
async function layout(page,width,height,size,file) {
    await page.setViewportSize({width,height});
    await page.locator(`[data-text-size-preset="${size}"]`).evaluate(preset=>preset.click());
    const card = action(page,'dispatch');
    await card.scrollIntoViewIfNeeded();
    assert.equal(await card.evaluate(node=>node.scrollWidth>node.clientWidth+2),false);
    await page.screenshot({path:join(out,file)});
    return {width,height,size};
}

try {
    let page = await open(origins[0]);
    await choose(page);
    const beginning = await observe(page);
    assert.deepEqual([beginning.housing,beginning.service,beginning.linen,beginning.press,beginning.caseInez],[1,2,3,0,1]);

    await action(page,'commission').click();
    assert.equal((await observe(page)).housing,0);
    await panel(page).locator('[data-structured-cancel]').click();
    assert.equal((await observe(page)).housing,1);
    assert.equal((await observe(page)).press,0);
    await play(page,'commission',4);
    await play(page,'trial',2);
    assert.deepEqual([(await observe(page)).ada,(await observe(page)).cleared],[1,false]);
    await play(page,'routine',2);
    const readyStock = await observe(page);
    assert.deepEqual([readyStock.ada,readyStock.linen,readyStock.service,readyStock.caseInez,readyStock.press],[1,2,1,1,1]);

    const sameStart = await exportFile(page);
    const kept = await open(origins[1]);
    await importFile(kept,sameStart);
    assert.deepEqual(await observe(kept),readyStock);
    await play(kept,'dispatch',5);
    const uninterrupted = await observe(kept);
    assert.deepEqual([uninterrupted.ada,uninterrupted.linen,uninterrupted.service,uninterrupted.caseInez,uninterrupted.press],[2,1,1,1,1]);
    await kept.context().close();

    const sizes = [];
    for(const [width,height,size] of [[1920,1080,14],[1536,864,14],[1536,864,21]]) {
        sizes.push(await layout(page,width,height,size,`ready-${width}-${size}.jpg`));
    }
    await page.setViewportSize({width:1920,height:1080});
    await page.locator('[data-text-size-preset="14"]').evaluate(preset=>preset.click());

    await play(page,'lend_case');
    const lent = await observe(page);
    assert.deepEqual([lent.caseInez,lent.caseNoor,lent.noorAt,lent.cleared],[0,1,id('north_depot'),true]);
    await action(page,'dispatch').click();
    await ticks(page,3);
    const mid = await observe(page);
    assert.equal(mid.clock-lent.clock,3);
    assert.equal(mid.jobs[0].id,id('dispatch'));
    assert.deepEqual([mid.outage,mid.cleared,mid.ada,mid.linen,mid.press],[true,false,1,1,1]);
    page = await persist(page,'outage-with-dispatch-in-progress');
    await ticks(page,2);
    const interrupted = await observe(page);
    assert.deepEqual(interrupted.jobs,[]);
    assert.equal(interrupted.completed[id('dispatch')],undefined);
    assert.deepEqual([interrupted.ada,interrupted.linen,interrupted.caseNoor,interrupted.press],[1,2,1,1]);
    await showRefusal(page,'dispatch',/clearance has expired/);
    await showRefusal(page,'restore',/needs her own tool case/);
    await details(page,/Harbor press: The press’s temporary clearance has ended/);
    await page.screenshot({path:join(out,'interrupted-1920.jpg')});

    await play(page,'recall_case',3);
    const returned = await observe(page);
    assert.deepEqual([returned.caseInez,returned.caseNoor,returned.cleared,returned.press],[1,0,false,1]);
    await play(page,'restore',2);
    const serviced = await observe(page);
    assert.deepEqual([serviced.cleared,serviced.press,serviced.service,serviced.linen],[true,1,0,2]);
    await play(page,'dispatch',5);
    const recovered = await observe(page);
    assert.deepEqual([recovered.ada,recovered.linen,recovered.service,recovered.caseInez,recovered.press],[2,1,0,1,1]);
    page = await persist(page,'recovered-dispatch-paid-once');
    assert.equal((await observe(page)).completed[id('dispatch')],1);
    await details(page,/Linen dispatch: Ada checks in the finished dispatch carrier/);
    await page.screenshot({path:join(out,'recovered-1920.jpg')});

    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    assert.deepEqual(pageErrors,[]);
    const proof = {bundleSha256,route:'Fresh Village → Beginning → Worm · Harbor linen press',
        source:'Held Worm W229 p391–392 and W190 p43–51, both character statements; depot case authored.',
        device:id('harbor_press'),toolCase:id('inez_case'),sizes,transfers,pageErrors,
        beginning,readyStock,uninterrupted,lent,mid,interrupted,returned,serviced,recovered};
    await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log('Build, upkeep, elapsed interruption with refund, and recovered delivery passed.');
} finally {
    await Promise.allSettled(contexts.map(context=>context.close()));
    await browser.close();
    await Promise.allSettled(origins.map(origin=>origin.close()));
}
