import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.'),output=resolve(process.argv[3]||'.local/glasshouse-closure');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:78430,wall:1760000000000,opTimeout:17000});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const page=()=>session.page,snapshot=()=>page().evaluate(()=>simulationTestHooks.snapshot());
const loc=save=>save['current location'];
const realm=save=>save.expansion.realmPrototype;
const pocket=()=>page().locator('#pocket_realm_panel');
const exchange=()=>page().locator('#exchange_panel');
const prefix='glasshouse.main.glasshouse.',joss='glasshouse.main.caretaker',iona='exchangeClerk';
const key=id=>JSON.stringify({id}),wood=key('Rough wood log'),kit=key('Prepared survey kit'),template=key('Sealing template');
const native=(save,key)=>save.inventories.person.main_character[key]?.count??0;
const held=(save,actor,key)=>save.expansion.simulation.owners[actor]?.[key]??0;
const job=save=>save.expansion.simulation.jobs.find(j=>j.commandId===prefix+'commission_kits');
const local=save=>realm(save).instances['glasshouse.main'];
const action=name=>pocket().locator(`[data-pocket-realm="${name.startsWith('pocket.')?name:prefix+name}"]`);
const screenshot=name=>page().screenshot({path:join(output,name+'.jpg')});
async function notebook(panel,view='here'){
    await page().locator('#workspace_navigation select').selectOption('notebook');
    await page().locator(`[data-notebook-view="${view}"]`).click();
    const heading=panel.locator(':scope > summary');
    await heading.waitFor();
    if(!await panel.evaluate(el=>el.open))await heading.click();
}
async function use(name){
    const button=action(name);
    await button.waitFor();
    await button.click();
}
async function boot(){
    await page().waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await page().evaluate(()=>simulationTestHooks.pause());
    const play=page().locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await page().waitForFunction(()=>{const status=simulationTestHooks.saveStatus();return status.ownsSave&&!status.restoring&&(!status.writeBlocked||status.writeBlocked==='Return to the frontier world first.');});
}
const stateReceipt=save=>({clock:save.expansion.clock,location:loc(save),money:save.character.money,bag:save.inventories.person.main_character,
    equipment:save.character.equipment,connection:realm(save).connection,visit:realm(save).activeVisitId,
    site:local(save),job:job(save),outside:held(save,iona,wood),inside:held(save,joss,wood),template:held(save,joss,template)});
async function exportFile(name){
    await page().locator('#save_button').click();
    const pendingDownload=page().waitForEvent('download');
    await page().locator('#save_to_file_button').click();
    const file=join(scratch,name+'.txt');
    await (await pendingDownload).saveAs(file);return file;
}
async function freshImport(file){
    await session.open();page().on('dialog',dialog=>dialog.accept());
    await Promise.all([page().waitForEvent('load',{timeout:40000}),page().locator('#saved_file_input').setInputFiles(file)]);
    await boot();await notebook(pocket());
}
async function roundTrip(name){
    const before=stateReceipt(await snapshot()),file=await exportFile(name);
    await page().reload();await boot();await notebook(pocket());
    assert.deepEqual(stateReceipt(await snapshot()),before,`${name} reload`);
    await freshImport(file);
    assert.deepEqual(stateReceipt(await snapshot()),before,`${name} literal fresh-profile import`);
    return hash(await readFile(file));
}
const proof={viewport:VIEWPORT};
try{
    await session.start();await session.open();
    assert.equal(realm(await snapshot()),undefined);
    await page().locator('[data-nearby-verb="talk:villageElder"]').click();
    for(const key of ['hello','what happened','ask to leave 1','need to'])await page().locator(`.talk-view [data-topic-id="${key}"]`).click();
    await page().locator('#center_mode_back').click();
    await page().locator('#workspace_navigation select').selectOption('homes');
    await page().locator('#home_panel').getByText('Village home supplier and lodging',{exact:true}).click();
    await page().getByRole('combobox',{name:'Furnishing to buy',exact:true}).selectOption('Rough wood log');
    const shopBuy=page().locator('[data-home-action="buy"]');
    await shopBuy.click();await shopBuy.click();
    assert.equal(native(await snapshot(),wood),2,'bought two actual logs from the Village home supplier');
    await session.step(3);await notebook(exchange(),'people');
    const trade=name=>exchange().locator(`[data-exchange="exchange.${name}"]`).click();
    await trade('begin');await trade('decline');await session.step(12);
    await trade('hear_declined');await trade('buy_template');
    await notebook(pocket());await use('lead');
    const unstaged=await snapshot();
    await use('stage_outer_supply');
    const staged=await snapshot();
    assert.equal(native(staged,wood),native(unstaged,wood)-2);
    assert.equal(held(staged,iona,wood),2);
    await use('pocket.open');await use('pocket.enter');await notebook(pocket());
    assert.equal(loc(await snapshot()),'Folded Glasshouse');
    await use('meet');
    assert.equal(await action('pocket.seal_inside').isVisible(),false);
    await use('decline');await session.step(7);await use('hear_repair');
    const baseline=await snapshot();
    assert.equal(local(baseline).facts['repair.status'],'repaired');
    assert.equal(held(baseline,joss,wood),4);assert.equal(held(baseline,joss,template),1);
    await use('commission_kits');
    const pending=await snapshot(),deadline=job(pending).due;
    assert.equal(pending.character.money,baseline.character.money-2);
    assert.equal(held(pending,joss,wood),2);assert.equal(held(pending,iona,wood),2);
    const controlFile=await exportFile('open-paid-order');
    await use('pocket.seal_inside');
    const sealed=await snapshot();
    assert.equal(realm(sealed).connection.open,false);assert.equal(job(sealed).due,deadline);
    assert.deepEqual(job(sealed),job(pending));assert.equal(realm(sealed).activeVisitId,realm(pending).activeVisitId);
    assert.deepEqual(local(sealed),local(pending));assert.equal(held(sealed,joss,template),1);
    assert.deepEqual(sealed.inventories.person.main_character,pending.inventories.person.main_character);
    const supply=()=>action('pocket.accept_outer_supply');
    assert.equal(await supply().isDisabled(),true);assert.match(await supply().locator('..').innerText(),/Iona’s logs stay outside/);
    assert.equal(await action('pocket.lift_latch').isDisabled(),true);
    await session.step(1);
    const mid=await snapshot();
    assert.equal(local(mid).clock.elapsed,local(sealed).clock.elapsed+1);
    assert.equal(deadline-mid.expansion.clock,2);
    await supply().scrollIntoViewIfNeeded();await screenshot('sealed-1920');
    proof.sealedExportSha256=await roundTrip('paid-work-behind-closed-door');
    console.log('Sealed doorstep blocks the exterior logs while the in-flight job and clock survive file transfer');
    await session.step(2);
    const done=await snapshot();
    assert.equal(realm(done).connection.open,false);assert.equal(job(done),undefined);
    assert.equal(native(done,kit),native(baseline,kit)+2);
    assert.equal(done.expansion.actors[joss].resources.coins,baseline.expansion.actors[joss].resources.coins+2);
    assert.equal(held(done,iona,wood),2);assert.equal(held(done,joss,wood),2);
    assert.equal(await supply().isDisabled(),true);assert.equal(await action('pocket.exit').isDisabled(),true);
    proof.matrix=[];
    for(const size of [14,21]){
        await page().setViewportSize({width:1536,height:864});
        await page().locator('#workspace_navigation select').selectOption('customization');
        const font=page().locator('[aria-label="Font size"]');await font.fill(String(size));await font.dispatchEvent('change');
        await page().getByRole('button',{name:'Apply and save',exact:true}).first().click();
        await notebook(pocket());await supply().scrollIntoViewIfNeeded();
        const check=await supply().evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize),overflow:document.documentElement.scrollWidth>innerWidth+1}));
        assert.equal(check.size,size);assert.equal(check.overflow,false);proof.matrix.push(check);
        await screenshot(`sealed-settled-1536-${size}`);
    }
    await use('pocket.lift_latch');
    const reopened=await snapshot();assert.equal(realm(reopened).connection.open,true);assert.equal(reopened.character.money,done.character.money);
    await use('pocket.accept_outer_supply');
    const supplied=await snapshot();assert.equal(held(supplied,joss,wood),4);assert.equal(held(supplied,iona,wood),0);
    await use('pocket.exit');
    const returned=await snapshot();assert.equal(loc(returned),'Village');
    assert.equal(realm(returned).activeVisitId,null);assert.equal(local(returned).id,local(baseline).id);
    assert.deepEqual(returned.inventories.person.main_character,supplied.inventories.person.main_character);
    assert.deepEqual(returned.character.equipment,baseline.character.equipment);
    proof.villageExportSha256=await roundTrip('retained-stock-after-earned-exit');
    await freshImport(controlFile);
    assert.deepEqual(stateReceipt(await snapshot()),stateReceipt(pending));
    // The normal clock tick also refreshes the mounted panel after import.
    await session.step(1);
    await use('pocket.accept_outer_supply');
    const openDelivery=await snapshot();
    assert.equal(job(openDelivery).due,deadline);
    assert.equal(held(openDelivery,iona,wood),0);assert.equal(held(openDelivery,joss,wood),4);
    assert.deepEqual(openDelivery.inventories.person.main_character,pending.inventories.person.main_character);
    console.log('Same paid order accepts the exterior delivery on the open-door control');
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    proof.results={normalEntry:true,openWhilePendingMovedLogs:true,closedWhilePendingKeptLogsOutside:true,
        localElapsed:local(done).clock.elapsed-local(sealed).clock.elapsed,paidJobCompletedWhileSealed:true,
        kitOutput:2,logsDeliveredAfterReopening:2,sameInstanceAndTitle:true,nativeInventoryOnExitRetained:true};
    proof.pageErrors=0;proof.bundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
}catch(error){
    await screenshot('failure').catch(()=>{});
    await snapshot().then(save=>writeFile(join(output,'failure.json'),JSON.stringify(save))).catch(()=>{});
    console.error((await page().locator('body').innerText().catch(()=>'' )).slice(-3200));
    throw error;
}finally{
    await session.close();await server.close();await rm(scratch,{recursive:true,force:true});
}
