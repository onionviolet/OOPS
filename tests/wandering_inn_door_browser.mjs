import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.local/inn-door/game');
const out=resolve(process.argv[3]||'.local/inn-door/proof');
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
const [main,clean]=await Promise.all([serve(build),serve(build)]);
const sessions=[],served=[],pageErrors=[];
const wall=new Date(2026,11,3,9).getTime();
const pack='book.twi.door',id=n=>`${pack}.${n}`;
const key=JSON.stringify({id:id('potion_sample')});
const panel=page=>page.locator('#structured_pack_panel');
const action=(page,n)=>page.locator(`[data-structured-action="${id(n)}"]`);
const snapshot=page=>page.evaluate(()=>window.simulationTestHooks.snapshot());

function inspect(save){
    const {expansion:s}=save;
    const {simulation,actors}=s;
    const {people,owners,knowledge}=simulation;
    const state=s.worlds[id('world')].facts;
    return {position:save['current location'],observedPosition:people.player.location,charge:state[id('door_charge')],
        reopened:state[id('reopened')],link:actors[id('moore')].resources[id('pooled_link')],
        sample:{shop:owners[id('octavia')][key]||0,carried:save.inventories.person.main_character[key]?.count||0,
            supper:owners[id('lyonette')][key]||0},actions:actors.player.completed,known:knowledge.player,
        pending:simulation.jobs.map(({id,commandId,due})=>({id,commandId,due})),pin:save.content_packs.structured,clock:s.clock};
}

async function start(server){
    const session=new Session({url:server.url+'?test_hooks=1',wall,seed:17,opTimeout:30000,
        hooks:{beforeOpen:context=>context.on('response',response=>{
            if(new URL(response.url()).pathname==='/dist/bundle.js')served.push(response.body().then(hash));
        })}});
    sessions.push(session);
    await session.start();
    await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    session.page.on('pageerror',error=>pageErrors.push(error.message));
    return session.page;
}
async function ready(page){
    await page.waitForFunction(()=>!!window.simulationTestHooks);
    await page.evaluate(()=>window.simulationTestHooks.pause());
    const play=page.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await page.waitForFunction(()=>document.documentElement.dataset.startScreen==='closed');
}
async function choose(page,n){
    await openPanel(page,'beginning');
    const button=action(page,n);
    await button.waitFor({state:'attached'});
    assert.equal(await button.isEnabled(),true,await button.evaluate(node=>node.parentElement.textContent));
    await button.evaluate(node=>node.click());
}
const settle=page=>page.evaluate(()=>window.advanceTicks(20,{untilIdle:true}));
async function saveReload(page,expected){
    await page.locator('#save_button').click();
    await page.reload({waitUntil:'domcontentloaded'});
    await ready(page);
    assert.deepEqual(inspect(await snapshot(page)),expected);
}
async function exportImport(source,target,name,expected){
    const event=source.waitForEvent('download');
    await source.locator('#save_to_file_button').click();
    const bytes=await readFile(await (await event).path());
    assert.match(bytes.toString(),/^YAIR-UTF8-1:/);
    const loaded=target.waitForEvent('domcontentloaded',{timeout:50000});
    await target.locator('#saved_file_input').setInputFiles({name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from(bytes)});
    await loaded;
    await ready(target);
    assert.deepEqual(inspect(await snapshot(target)),expected);
}
async function capture(page,matches,name,width,height,px){
    await page.setViewportSize({width,height});
    await page.locator(`[data-text-size-preset="${px}"]`).evaluate(preset=>preset.click());
    await openPanel(page,'beginning');
    await panel(page).locator('.structured-status-details').evaluate(node=>{node.open=true;});
    const row=panel(page).getByText(matches).first();
    await row.scrollIntoViewIfNeeded();
    const style=await row.evaluate(node=>{
        const bounds=node.getBoundingClientRect();
        return {font:getComputedStyle(node).fontSize,left:bounds.left,right:bounds.right,width:innerWidth};
    });
    assert.equal(style.font,px+'px');
    assert.ok(style.left>=0&&style.right<=style.width+1);
    await page.screenshot({path:join(out,name)});
}

try{
    const page=await start(main);
    await openPanel(page,'beginning');
    await page.getByRole('combobox',{name:'Optional world and life'}).selectOption(pack);
    await page.locator('[data-structured-begin="begin"]').click();
    await page.waitForFunction(world=>window.simulationTestHooks.snapshot().expansion.actors.player.worldId===world,id('world'));
    await ready(page);
    const startState=inspect(await snapshot(page));
    assert.equal(startState.position,id('inn'));
    assert.equal(startState.charge,3);
    assert.deepEqual(startState.sample,{shop:1,carried:0,supper:0});

    await choose(page,'out_first');
    assert.equal(inspect(await snapshot(page)).position,id('stitchworks'));
    await choose(page,'take_sample');
    const collected=inspect(await snapshot(page));
    assert.deepEqual(collected.sample,{shop:0,carried:1,supper:0});
    assert.equal(collected.charge,2);
    await choose(page,'return_early');
    assert.equal(inspect(await snapshot(page)).position,id('inn'));
    await choose(page,'out_last');
    const stranded=inspect(await snapshot(page));
    assert.equal(stranded.charge,0);
    assert.equal(stranded.position,id('stitchworks'));
    assert.equal(stranded.observedPosition,id('stitchworks'));
    assert.equal(stranded.known[id('blank_wall')],undefined);
    await openPanel(page,'beginning');
    assert.equal(await action(page,'return_early').count(),0);
    assert.equal(await action(page,'return_after_link').count(),0);
    await choose(page,'check_door');
    const checked=inspect(await snapshot(page));
    assert.equal(checked.position,stranded.position);
    assert.deepEqual(checked.sample,stranded.sample);
    assert.equal(checked.charge,0);
    await capture(page,/It opens onto bare wall/,'stranded-1920.png',1920,1080,14);

    await choose(page,'wait_for_link');
    const pending=inspect(await snapshot(page));
    assert.equal(pending.pending[0].commandId,id('wait_for_link'));
    assert.equal(pending.link,1);
    assert.equal(pending.charge,0);
    await saveReload(page,pending);
    const restored=await start(clean);
    await exportImport(page,restored,'inn-door-pending',pending);
    await openPanel(restored,'beginning');
    await panel(restored).locator('[data-structured-cancel]').click();
    const cancelled=inspect(await snapshot(restored));
    assert.equal(cancelled.pending.length,0);
    assert.equal(cancelled.link,1);
    assert.equal(cancelled.position,id('stitchworks'));
    assert.equal(cancelled.charge,0);
    await choose(restored,'wait_for_link');
    await settle(restored);
    const reopened=inspect(await snapshot(restored));
    assert.equal(reopened.position,id('stitchworks'));
    assert.equal(reopened.link,0);
    assert.equal(reopened.charge,2);
    assert.equal(reopened.actions[id('wait_for_link')],1);
    await choose(restored,'return_after_link');
    await choose(restored,'deliver_sample');
    await openPanel(restored,'beginning');
    const delivered=inspect(await snapshot(restored));
    assert.equal(delivered.position,id('inn'));
    assert.equal(delivered.observedPosition,id('inn'));
    assert.equal(delivered.charge,1);
    assert.deepEqual(delivered.sample,{shop:0,carried:0,supper:1});
    assert.deepEqual(delivered.pin,startState.pin);
    const repeat=action(restored,'deliver_sample');
    if(await repeat.count())assert.equal(await repeat.isEnabled(),false);
    await saveReload(restored,delivered);
    await exportImport(restored,page,'inn-door-finished',delivered);
    await capture(page,/Lyonette takes the sealed sample/,'delivered-1536.png',1536,864,21);
    assert.deepEqual(pageErrors,[]);
    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    await writeFile(join(out,'proof.json'),JSON.stringify({bundleSha256,
        source:'https://wanderinginn.com/2017/11/28/3-33/',sourcePhase:'Original web serial, volume 3',
        place:[id('inn'),id('stitchworks')],phaseCharges:[startState.charge,collected.charge,stranded.charge,reopened.charge,delivered.charge],
        stock:{start:startState.sample,stranded:stranded.sample,delivered:delivered.sample},linkSpend:[pending.link,cancelled.link,reopened.link],
        checks:['Native beginning, both actual destinations and the blocked return','Pending link saved, reloaded, exported and imported onto a clean origin','Cancellation retained the link. Successful completion spent it once.','The same sample arrived and stayed with Lyonette after literal file transfer.'],
        viewports:[{width:1920,height:1080,px:14},{width:1536,height:864,px:21}],pageErrors},null,2)+'\n');
} catch(error){
    console.error('Browser errors',pageErrors);
    throw error;
} finally{
    await Promise.all(sessions.map(s=>s.close()));
    await main.close();
    await clean.close();
}
