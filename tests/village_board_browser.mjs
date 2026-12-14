// node tests/village_board_browser.mjs BUILD_DIRECTORY [DISPOSABLE_VILLAGE_SAVE]
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';

const [, , build, input]=process.argv;
assert.ok(build,'Pass the rebuilt game directory');
const host=await serve(build), browser=await launchChrome();
try {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(input) await page.addInitScript(save=>localStorage.setItem('save data',save),await readFile(input,'utf8'));
    await page.goto(host.url+'?test_hooks=1',{timeout:60000});
    await page.waitForFunction(()=>window.simulationTestHooks,null,{timeout:60000});
    const play=page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click();
    const confirm=page.locator('#hero_creation_panel_confirmation');
    if(await confirm.isVisible()) await confirm.click();
    const board=page.locator('[data-village-board=true]');
    await board.waitFor({state:'visible'});
    await page.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
    const group=async kind=>{
        const tab=board.locator('[data-board-group="'+kind+'"]');
        if(await tab.isVisible()) await tab.click();
        await board.locator('[data-nearby-group="'+kind+'"]').waitFor({state:'visible'});
    };
    const fit=async label=>{
        await page.waitForTimeout(250);
        const result=await board.evaluate(node=>{
            const shell=node.closest('.workspace-module-body'), box=shell.getBoundingClientRect();
            const buttons=[...node.querySelectorAll('button')].filter(b=>b.getClientRects().length);
            const clipped=buttons.filter(b=>{
                const r=b.getBoundingClientRect();
                return r.top<box.top-1||r.bottom>box.bottom+1||r.left<box.left-1||r.right>box.right+1;
            });
            const journal=document.querySelector('#journal_div')?.closest('.workspace-module');
            return {buttons:buttons.length,clipped:clipped.map(b=>b.innerText),
                scroll:[shell.scrollTop,shell.scrollHeight-shell.clientHeight,shell.scrollWidth-shell.clientWidth],
                journal:journal?.getBoundingClientRect().height||0};
        });
        console.log(label,result);
        assert.deepEqual(result.clipped,[]);
        assert.deepEqual(result.scroll,[0,0,0]);
        if(input) assert.ok(result.journal>70,'Keep the populated Journal visible');
    };
    for(const [width,height] of [[1920,1080],[1366,768]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(450);
        for(const kind of ['people','services','exits']) {
            await group(kind);
            await fit(width+' '+kind);
            if(kind==='services') {
                const workshop=board.locator('[data-nearby-verb="gear-workshop"]');
                const bounds=await board.boundingBox();
                if(width===1920) {
                    const wrapped=await board.locator('[data-nearby-kind=person] strong').evaluateAll(names=>
                        names.filter(n=>n.offsetHeight>1.5*parseFloat(getComputedStyle(n).lineHeight)).map(n=>n.textContent));
                    assert.deepEqual(wrapped,[],'Village names fit beside Talk at desktop width');
                }
                await workshop.press('Enter');
                await page.locator('#gear_workshop').waitFor({state:'visible'});
                await fit(width+' workshop');
                const busy=await board.boundingBox();
                assert.equal(busy.x,bounds.x,'Here stays in place during workshop use');
                assert.equal(busy.width,bounds.width);
                await page.locator('#center_mode_back').click();
                await page.waitForTimeout(300);
                assert.ok(await workshop.evaluate(b=>b===document.activeElement),'Workshop origin regains focus');
            }
        }
        const exit=board.locator('[data-nearby-kind=exit]').first();
        await exit.press('Enter');
        await board.locator('[data-nearby-back]').click();
        assert.ok(await exit.evaluate(b=>b===document.activeElement),'Exit regains focus');
        await group('people');
        const people=board.locator('[data-nearby-kind=person]');
        await people.first().press('ArrowDown');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        assert.ok(await people.nth(1).evaluate(b=>b===document.activeElement),'Return to the inspected person');
    }
    await page.evaluate(()=>document.documentElement.style.zoom='1.25');
    await page.waitForTimeout(500);
    await group('services');
    await fit('125%');
    await page.evaluate(()=>document.documentElement.style.zoom='');
    await group('people');
    const wend=board.locator('[data-nearby-verb="talk:oldCraftsman"]');
    await (await wend.isVisible()?wend:board.locator('[data-nearby-verb="talk:villageElder"]')).click();
    await page.locator('[data-textline]:visible').first().waitFor();
    assert.deepEqual(errors,[]);
} finally { await browser.close();await host.close(); }
