import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {runBrowser} from '../scripts/ui_helpers.cjs';
import {serve} from '../scripts/perf/lib.mjs';

const [buildArg,inputArg,legacyArg,outArg='.local/tusita/proof']=process.argv.slice(2);
assert.ok(buildArg&&inputArg&&legacyArg,'Usage: test BUILD EARNED_TUSITA PENDING_LEGACY [OUT]');
const build=resolve(buildArg),out=resolve(outArg);
const [input,legacy]=[inputArg,legacyArg].map(p=>resolve(p));
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const ids=Object.fromEntries(['tusita_stock','tusita_flower','thunder_crown','lightning_lycan'].map(n=>[n,`book.ri.lead.${n}`]));
const addon=ids.tusita_stock, lycan=ids.lightning_lycan, thunder=ids.thunder_crown, container=addon+'.flower';
const stone=JSON.stringify({id:'book.ri.lead.refinement.primeval_stone'});
const oldRefill=lycan+'.hide_and_refill_from_the_tusita_flower', newRefill=addon+'.refill_from_storage';
const servers=await Promise.all([serve(build),serve(build),serve(build)]);
const report={bundleSha256:hash(await readFile(join(build,'dist/bundle.js'))),inputSha256:hash(await readFile(input)),
    legacySha256:hash(await readFile(legacy)),checks:[],pageErrors:[],requestErrors:[]};
function conserved(snapshot){
    const {expansion:e,inventories:i,content_packs:c}=snapshot;
    return {carried:i.person.main_character[stone]?.count||0,stored:i.storage?.[container]?.[stone]?.count||0,
        reserve:e.simulation.energies.player['book.ri.lead.primeval'].reserve,
        completed:e.actors.player.completed,knowledge:e.simulation.knowledge.player,pins:c.structured.extensions,
        containerBindings:c.structured.containerBindings||[],jobs:e.simulation.jobs.map(j=>({id:j.id,commandId:j.commandId,due:j.due})),
        clock:e.clock};
}
try{
    await runBrowser(async browser=>{
        async function session(server,viewport,font){
            const context=await browser.newContext({viewport,acceptDownloads:true});
            const page=await context.newPage();
            page.setDefaultTimeout(22000);
            page.on('pageerror',e=>report.pageErrors.push(e.message));
            page.on('response',r=>{if(r.status()>=400)report.requestErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
            page.on('dialog',dialog=>dialog.accept());
            const panel=page.locator('#structured_pack_panel');
            const action=id=>page.locator(`[data-structured-action="${id}"]`);
            const boot=async()=>{
                await page.waitForFunction(()=>!!window.simulationTestHooks);
                await page.evaluate(()=>window.simulationTestHooks.pause());
                const play=page.locator('#loading_screen_play_button');
                if(await play.isVisible())await play.click({force:true});
                await page.waitForFunction(()=>document.documentElement.dataset.startScreen==='closed');
                await page.evaluate(px=>{
                    const style=document.documentElement.style;
                    style.fontSize=px+'px';
                    style.setProperty('--custom-size',px+'px');
                    style.setProperty('--ui-type-body',px+'px');
                    style.setProperty('--ui-type-small',Math.max(px-2,12)+'px');
                },font);
            };
            const open=async()=>{
                const direct=page.locator('#workspace_navigation button[data-panel-path="beginning"]:visible').first();
                if(await direct.count())await direct.evaluate(node=>node.click());
                else await page.locator('#workspace_navigation select').first().selectOption('beginning');
            };
            const importFile=async file=>{
                const loading=page.waitForEvent('load');
                await page.locator('#saved_file_input').setInputFiles(file);
                await loading.catch(async error=>{
                    const diagnosis=await page.evaluate(()=>document.body.innerText.slice(0,1000));
                    throw Error(`Native file import stayed on the current page: ${diagnosis}`,{cause:error});
                });
                await boot();
                await open();
                assert.equal(await page.evaluate(()=>window.simulationTestHooks.saveStatus().ownsSave),true);
            };
            const state=async()=>conserved(await page.evaluate(()=>window.simulationTestHooks.snapshot()));
            const start=async id=>{
                await open();
                const button=action(id);
                await button.waitFor({state:'attached'});
                if(!await button.isEnabled()){
                    const diagnostic=await button.evaluate(node=>({button:node.outerHTML,row:node.parentElement.textContent}));
                    throw Error(`${id} is unavailable: ${JSON.stringify(diagnostic)}`);
                }
                await button.evaluate(node=>node.click());
            };
            const settle=()=>page.evaluate(()=>window.advanceTicks(600,{untilIdle:true}));
            const play=async id=>{
                console.log('Play',id);
                const before=(await state()).completed[id]||0;
                await start(id);
                await settle();
                const after=await state();
                assert.equal(after.jobs.length,0,id);
                assert.equal(after.completed[id],before+1,id);
                return after;
            };
            const admit=async id=>{
                await open();
                const button=page.locator(`[data-structured-extension="${id}"]`);
                await button.waitFor({state:'attached'});
                assert.equal(await button.isEnabled(),true,await button.locator('..').innerText());
                await button.evaluate(node=>node.click());
                assert.equal((await state()).pins.at(-1).id,id);
            };
            const roundTrip=async name=>{
                const expected=await state();
                await page.locator('#save_button').click();
                await page.reload();
                await boot();
                await open();
                assert.deepEqual(await state(),expected,name+' local reload');
                const download=page.waitForEvent('download');
                await page.locator('#save_to_file_button').click();
                const file=join(out,name+'.txt');
                await (await download).saveAs(file);
                await importFile(file);
                assert.deepEqual(await state(),expected,name+' literal file import');
                report.checks.push(name+' passed Save, reload, Export and file Import.');
                return file;
            };
            await page.goto(server.url+'?test_hooks=1');
            await boot();
            return {page,panel,action,importFile,state,start,settle,play,admit,roundTrip,open};
        }

        const primary=await session(servers[0],{width:1920,height:1080},14);
        await primary.importFile(input);
        const baseline=await primary.state();
        assert.equal(baseline.carried,11354);
        assert.equal(baseline.stored,0);
        assert.equal(baseline.pins.some(p=>p.id===addon),false);
        await primary.admit(addon);
        const admitted=await primary.state();
        assert.deepEqual(admitted.pins.slice(0,-1),baseline.pins);
        assert.equal(admitted.stored,0);
        assert.equal(admitted.carried,baseline.carried);
        const stashed=await primary.play(addon+'.store_banquet_stones');
        assert.equal(stashed.stored,9800);
        assert.equal(stashed.carried,1554);
        assert.equal(stashed.reserve,baseline.reserve-1);
        const stashFile=await primary.roundTrip('stored');
        assert.equal(await primary.page.locator(`[data-structured-extension="${thunder}"]`).count(),0);
        const travel=await primary.play(addon+'.retrieve_travel_stones');
        assert.equal(travel.stored,9300);
        assert.equal(travel.carried,2054);
        await primary.admit(thunder);
        const staged=[
            'hold_the_western_line_for_ten_days','clear_the_rock_forest','take_the_chainsaw_golden_centipede',
            'follow_the_tunnel_to_the_spring','test_the_lotus_with_stones','climb_the_hill_and_see_the_wolf_king',
            'watch_the_elders_trap_the_wolf','watch_the_blood_guillotine','follow_the_clan_leader_in_stealth',
            'kill_the_bai_elder','beat_bai_ning_bing_back','send_the_centipede_underground'
        ];
        for(const step of staged)await primary.play(thunder+'.'+step);
        const beforeLycan=await primary.state();
        assert.equal(beforeLycan.stored,9300);
        assert.equal(beforeLycan.carried,1526);
        assert.equal(beforeLycan.reserve,2);
        await primary.admit('book.ri.lead.day');
        const toppedUp=await primary.play('book.ri.lead.day.draw_stone');
        assert.equal(toppedUp.carried,1525);
        assert.equal(toppedUp.stored,9300);
        assert.ok(toppedUp.reserve>=4);
        await primary.admit(lycan);
        await primary.play(lycan+'.outfly_the_ice_storm');
        await primary.play(lycan+'.take_the_thunder_shield_gu');
        const beforeRefill=await primary.state();
        assert.equal(beforeRefill.carried,1525);
        assert.equal(beforeRefill.stored,9300);
        assert.ok(beforeRefill.reserve<44);
        await primary.start(newRefill);
        const pending=await primary.state();
        assert.equal(pending.jobs[0].commandId,newRefill);
        assert.equal(pending.stored,9300);
        assert.equal(pending.carried,1525);
        await primary.roundTrip('pending-stored-refill');
        await primary.panel.locator('[data-structured-cancel]').click();
        assert.equal((await primary.state()).stored,9300);
        const refilled=await primary.play(newRefill);
        assert.equal(refilled.stored,9260);
        assert.equal(refilled.carried,1525);
        assert.equal(refilled.reserve,44);
        assert.equal(refilled.completed[oldRefill],undefined);
        report.refill={before:{stored:beforeRefill.stored,carried:beforeRefill.carried,essence:beforeRefill.reserve},
            after:{stored:refilled.stored,carried:refilled.carried,essence:refilled.reserve},minutes:refilled.clock-beforeRefill.clock};
        assert.equal(report.refill.minutes,9);
        assert.equal(await primary.action(oldRefill).isEnabled(),false);
        await primary.roundTrip('completed-stored-refill');
        assert.equal((await primary.state()).stored,9260);
        const countDead=lycan+'.count_the_dead_in_the_valley';
        await primary.start(countDead);
        await primary.roundTrip('pending-downstream-after-stored-refill');
        await primary.settle();
        assert.equal((await primary.state()).completed[countDead],1);
        await primary.play(lycan+'.flee_the_lightning_lycan');
        const continued=await primary.state();
        assert.equal(continued.stored,9260);
        assert.equal(continued.carried,1525);
        assert.equal(continued.reserve,18);
        assert.deepEqual(continued.pins.filter(p=>baseline.pins.some(old=>old.id===p.id)),baseline.pins);
        await primary.panel.locator('.structured-status-details').evaluate(node=>{node.open=true;});
        const patient=primary.panel.getByText(/9,260 stones stored · 1,525 carried/);
        await patient.scrollIntoViewIfNeeded();
        const desktopFont=await patient.evaluate(node=>getComputedStyle(node).fontSize);
        assert.equal(desktopFont,'14px');
        await primary.page.screenshot({path:join(out,'stored-refill-1920.png')});
        report.checks.push('Banquet deposit blocked carried-only admission until a partial draw. Carried route costs, one stored refill and two legacy downstream actions settled.');

        const small=await session(servers[1],{width:1536,height:864},21);
        await small.importFile(stashFile);
        const unstashed=await small.play(addon+'.retrieve_stones');
        assert.equal(unstashed.stored,0);
        assert.equal(unstashed.carried,11354);
        assert.equal(unstashed.reserve,baseline.reserve-2);
        await small.roundTrip('retrieved');
        await small.page.evaluate(()=>{
            const input=document.querySelector('input[aria-label="Font size"]');
            input.value='21';
            input.dispatchEvent(new Event('change',{bubbles:true}));
            [...document.querySelectorAll('button[data-write]')].find(button=>button.textContent==='Apply and save').click();
        });
        await small.page.waitForFunction(()=>[...document.querySelectorAll('#structured_pack_panel .structured-status-details p')]
            .some(row=>row.textContent.includes('stones stored')&&getComputedStyle(row).fontSize==='21px'));
        await small.panel.locator('.structured-status-details').evaluate(node=>{node.open=true;});
        const laptopStatus=small.panel.getByText(/0 stones stored · 11,354 carried/);
        await laptopStatus.scrollIntoViewIfNeeded();
        const laptopFont=await laptopStatus.evaluate(node=>getComputedStyle(node).fontSize);
        assert.equal(laptopFont,'21px');
        report.viewports=[{width:1920,height:1080,statusFont:desktopFont},{width:1536,height:864,statusFont:laptopFont}];
        await small.page.screenshot({path:join(out,'withdrawal-1536.png')});

        const compatibility=await session(servers[2],{width:1536,height:864},21);
        await compatibility.importFile(legacy);
        const legacyPending=await compatibility.state();
        assert.equal(legacyPending.stored,0);
        assert.equal(legacyPending.jobs[0].commandId,oldRefill);
        await compatibility.settle();
        const legacyDone=await compatibility.state();
        assert.equal(legacyDone.stored,0);
        assert.equal(legacyDone.carried,legacyPending.carried);
        assert.equal(legacyDone.reserve,44);
        assert.equal(legacyDone.completed[oldRefill],1);
        assert.equal(legacyDone.pins.some(p=>p.id===addon),false);
        assert.deepEqual(legacyDone.pins,legacyPending.pins);
        await compatibility.play(lycan+'.count_the_dead_in_the_valley');
        report.checks.push('An actual historical pending carried refill finished at its original pins without receiving any stored stones.');
        assert.deepEqual(report.pageErrors,[]);
    });
    await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');
} catch(error){
    console.error(error);
    console.error(JSON.stringify(report,null,2));
    throw error;
} finally {
    await Promise.all(servers.map(server=>server.close()));
}
