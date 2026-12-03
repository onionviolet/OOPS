import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.local/revival-seats/wish-game');
const out=resolve(process.argv[3]||'.local/revival-seats/wish-proof');
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
const [main,clean]=await Promise.all([serve(build),serve(build)]);
const sessions=[],served=[],pageErrors=[];
const wall=new Date(2026,11,3,9).getTime();
const pack='book.wus.steak',id=n=>`${pack}.${n}`;
const key=JSON.stringify({id:id('steak_dinner')});
const panel=page=>page.locator('#structured_pack_panel');
const action=(page,n)=>page.locator(`[data-structured-action="${id(n)}"]`);
const snapshot=page=>page.evaluate(()=>window.simulationTestHooks.snapshot());

function inspect(save){
    const {actors,simulation}=save.expansion;
    const {powers,owners,knowledge}=simulation;
    return {place:save['current location'],quota:actors.player.resources[id('remaining_wishes')],
        bennySkill:powers[id('benny')][id('benny_gamecraft')].owned,
        receivedSkill:powers.player[id('benny_gamecraft')]||null,
        bennyMeal:owners[id('benny')]?.[key]||0,
        playerMeal:save.inventories.person.main_character[key]?.count||0,
        bennyNote:knowledge[id('benny')]?.[id('dinner')]?.value||null,
        completed:actors.player.completed,pin:save.content_packs.structured};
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
    assert.equal(startState.place,id('park'));
    assert.equal(startState.quota,3);
    assert.equal(startState.bennySkill,true);
    assert.equal(startState.receivedSkill,null);
    await choose(page,'consider_ability');
    assert.equal(inspect(await snapshot(page)).quota,3);
    await choose(page,'discuss_dinner');
    const agreed=inspect(await snapshot(page));
    assert.equal(agreed.quota,3);
    assert.equal(agreed.bennySkill,true);
    assert.equal(agreed.receivedSkill,null);
    assert.equal(agreed.bennyMeal,0);
    await saveReload(page,agreed);
    await capture(page,/Neither has changed hands/,'agreed-1920.png',1920,1080,14);
    const restored=await start(clean);
    await exportImport(page,restored,'wish-agreed',agreed);

    await choose(restored,'grant_dinner');
    const paid=inspect(await snapshot(restored));
    assert.equal(paid.quota,2);
    assert.equal(paid.bennySkill,false);
    assert.equal(paid.receivedSkill.owned,true);
    assert.equal(paid.receivedSkill.donor,id('benny'));
    assert.equal(paid.bennyMeal,1);
    assert.equal(paid.playerMeal,0);
    assert.match(paid.bennyNote,/experience I traded/);
    assert.deepEqual(paid.pin,startState.pin);
    await saveReload(restored,paid);
    await exportImport(restored,page,'wish-paid',paid);
    await openPanel(page,'beginning');
    const replay=action(page,'grant_dinner');
    if(await replay.count()) assert.equal(await replay.isEnabled(),false);
    await choose(page,'taste_dinner');
    const eaten=inspect(await snapshot(page));
    assert.equal(eaten.bennyMeal,0);
    assert.equal(eaten.quota,2);
    assert.deepEqual(eaten.receivedSkill,paid.receivedSkill);
    assert.equal(eaten.bennySkill,false);
    await capture(page,/Benny ate the steak/,'dinner-1536.png',1536,864,21);
    assert.deepEqual(pageErrors,[]);
    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    await writeFile(join(out,'proof.json'),JSON.stringify({bundleSha256,pack,
        source:{editionSha256:'980d69073080060d283c6890071562630d4f8b41a7865545c0078dbd8deef25a',chapter:2,paragraphs:'9, 35–38, 43–79'},
        allowance:[startState.quota,agreed.quota,paid.quota,eaten.quota],
        bennyExperience:[startState.bennySkill,agreed.bennySkill,paid.bennySkill,eaten.bennySkill],
        shaneDonor:paid.receivedSkill.donor,bennyMeal:[agreed.bennyMeal,paid.bennyMeal,eaten.bennyMeal],
        playerMeal:paid.playerMeal,roundtrips:['agreed, before payment','paid, before Benny eats'],
        viewports:[{width:1920,height:1080,px:14},{width:1536,height:864,px:21}],pageErrors},null,2)+'\n');
} catch(error){
    console.error('Browser errors',pageErrors);
    throw error;
} finally{
    await Promise.all(sessions.map(s=>s.close()));
    await main.close();
    await clean.close();
}
