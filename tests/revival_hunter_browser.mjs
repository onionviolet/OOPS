import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.local/revival-seats/revival-game');
const out=resolve(process.argv[3]||'.local/revival-seats/revival-proof');
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
const [main,clean]=await Promise.all([serve(build),serve(build)]);
const sessions=[],served=[],pageErrors=[];
const wall=new Date(2026,11,3,9).getTime();
const pack='book.sss.revival',id=n=>`${pack}.${n}`;
const panel=page=>page.locator('#structured_pack_panel');
const action=(page,n)=>page.locator(`[data-structured-action="${id(n)}"]`);
const snapshot=page=>page.evaluate(()=>window.simulationTestHooks.snapshot());

function inspect(save){
    const {actors,simulation,worlds}=save.expansion;
    const facts=worlds[id('world')].facts;
    return {place:save['current location'],observedPlace:simulation.people.player.location,
        life:simulation.people.player.life,scene:facts[id('scene')],dateOffset:facts[id('minutes_before_death')],
        comment:facts[id('comment_posted')],known:simulation.knowledge.player,
        clockSkill:simulation.powers.player[id('returners_clockwork')]||null,
        fireSkill:simulation.powers.player[id('careful_of_fire')]||null,
        pending:Object.values(simulation.checks).filter(e=>e.definitionId===id('penalty_ends')),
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
    assert.equal(startState.place,id('studio'));
    assert.equal(startState.clockSkill,null);
    await choose(page,'post_comment');
    await choose(page,'go_out');
    const alley=inspect(await snapshot(page));
    assert.equal(alley.place,id('alley'));
    assert.equal(alley.comment,true);
    assert.equal(alley.dateOffset,0);
    await choose(page,'witness');
    const priorDay=inspect(await snapshot(page));
    assert.equal(priorDay.place,id('studio'));
    assert.equal(priorDay.observedPlace,priorDay.place);
    assert.equal(priorDay.life,'alive');
    assert.equal(priorDay.dateOffset,1440);
    assert.equal(priorDay.comment,false);
    assert.equal(priorDay.clockSkill.donor,id('yoo_soo_ha'));
    assert.equal(priorDay.clockSkill.owned,true);
    assert.equal(priorDay.pending.length,0);
    assert.match(priorDay.known[id('penalty')].value,/no penalty/);
    await saveReload(page,priorDay);
    await capture(page,/His Returner’s Clockwork brought you back/,'studio-1920.png',1920,1080,14);

    await choose(page,'next_trial');
    await choose(page,'enter_trial');
    await choose(page,'approach_doll');
    const pending=inspect(await snapshot(page));
    assert.equal(pending.place,id('mansion'));
    assert.equal(pending.life,'incapacitated');
    assert.equal(pending.pending.length,1);
    assert.equal(pending.fireSkill.owned,true);
    assert.equal(pending.fireSkill.donor,id('hellfire_maiden'));
    assert.equal(pending.dateOffset,0);
    await openPanel(page,'beginning');
    assert.equal(await action(page,'return_trial').count(),0);
    await saveReload(page,pending);
    const restored=await start(clean);
    await exportImport(page,restored,'revival-penalty',pending);

    await restored.evaluate(()=>window.advanceTicks(2,{render:true}));
    const returned=inspect(await snapshot(restored));
    assert.equal(returned.life,'alive');
    assert.equal(returned.place,id('hotel'));
    assert.equal(returned.observedPlace,returned.place);
    assert.equal(returned.dateOffset,1440);
    assert.equal(returned.pending.length,0);
    assert.deepEqual(returned.fireSkill,pending.fireSkill);
    assert.deepEqual(returned.clockSkill,priorDay.clockSkill);
    assert.deepEqual(returned.pin,startState.pin);
    await saveReload(restored,returned);
    await exportImport(restored,page,'revival-arrival',returned);
    await capture(page,/You wake in the hotel/,'hotel-1536.png',1536,864,21);
    await choose(page,'return_trial');
    const protectedTrial=inspect(await snapshot(page));
    assert.equal(protectedTrial.place,id('mansion'));
    assert.equal(protectedTrial.fireSkill.executions,1);
    assert.equal(protectedTrial.scene,'protected_trial');
    await openPanel(page,'beginning');
    assert.equal(await action(page,'approach_doll').count(),0);
    assert.deepEqual(pageErrors,[]);
    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    await writeFile(join(out,'proof.json'),JSON.stringify({bundleSha256,pack,
        source:['3','4','16','17'].map(ch=>'https://lite.wuxiaworld.com/novel/sss-class-revival-hunter/sss-chapter-'+ch),
        locations:[alley.place,priorDay.place,pending.place,returned.place,protectedTrial.place],
        life:[alley.life,priorDay.life,pending.life,returned.life,protectedTrial.life],
        localMinuteBeforeDeath:[alley.dateOffset,priorDay.dateOffset,pending.dateOffset,returned.dateOffset],
        comment:[alley.comment,priorDay.comment],copiedFrom:[priorDay.clockSkill.donor,pending.fireSkill.donor],
        penaltyPending:[priorDay.pending.length,pending.pending.length,returned.pending.length],
        protectedReturns:protectedTrial.fireSkill.executions,roundtrips:['Class F studio','Class E penalty before arrival','Class E hotel'],
        viewports:[{width:1920,height:1080,px:14},{width:1536,height:864,px:21}],pageErrors},null,2)+'\n');
} catch(error){
    console.error('Browser errors',pageErrors);
    throw error;
} finally{
    await Promise.all(sessions.map(s=>s.close()));
    await main.close();
    await clean.close();
}
