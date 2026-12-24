import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {encodeSaveFile} from '../src/save_files.js';

const tradeoff = process.env.FANG_TRADEOFF === '1';
const build = resolve(process.argv[2] || '.local/fang-away-2026-12-02/game');
const output = resolve(process.argv[3] || '.local/fang-away-2026-12-02/replay');
await mkdir(output, {recursive:true});
const input = await readFile('scripts/save_gate_fixtures/fang-first-night.save.json');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const inputSaveSha256 = hash(input);
assert.equal(inputSaveSha256, 'ea22d85a40cec94cb79b88b66e7fe0752a99608676aef845a13d87d5952d5db5');
const bundleSha256 = hash(await readFile(join(build, 'dist/bundle.js')));
const server = await serve(build);
const nativeServer = await serve(build);
const wall = new Date(2026, 10, 26, 9).getTime();
const hour = 3600000;
const sessions = [];
const seenBundles = [];
async function start(clock, origin = server.url) {
    const session = new Session({url:origin+'?test_hooks=1',seed:31,wall:clock,opTimeout:30000,hooks:{
        beforeOpen: context => context.on('response', response=>{
            if(new URL(response.url()).pathname==='/dist/bundle.js')seenBundles.push(response.body().then(hash));
        }),
    }});
    sessions.push(session);
    await session.start();
    return session;
}
const snapshot = session => session.page.evaluate(()=>window.simulationTestHooks.snapshot());
const clock = session => session.page.evaluate(()=>window.simulationTestHooks.clock());
const bank = session => session.page.evaluate(()=>window.simulationTestHooks.project('awayBank'));
const key = name => JSON.stringify({id:'book.ri.lead.refinement.'+name});
const stones = state => state.inventories.person.main_character[key('primeval_stone')]?.count??0;
const essence = state => state.expansion.simulation.energies.player['book.ri.lead.primeval'].reserve;
const sleeps = state => state.is_sleeping===true;
const paid = state => state.expansion.actors.player.completed['book.ri.lead.vital.leave']||0;
const facts = state => ({reserve:essence(state),stones:stones(state),paid:paid(state),banked:state.awayBank?.bankedMinutes??0,sleeping:sleeps(state),scene:state.expansion.actors.player.facts['book.ri.lead.vital.scene']??'home'});
function tradeoffFacts(state) {
    const {reserve,stones,banked,paid,scene} = facts(state);
    const carried = state.inventories.person.main_character;
    const drawnStones = carried[key('drawn_stone')]?.count ?? 0;
    const wine = carried[JSON.stringify({id:'book.ri.lead.vital.bamboo_wine'})]?.count ?? 0;
    const winePurchased = state.expansion.actors.player.completed['book.ri.lead.vital.buy_wine'] || 0;
    return {minute:state.expansion.clock,reserve,stones,drawnStones,banked,paid,winePurchased,wine,scene};
}
async function ready(session) {
    await session.page.waitForFunction(()=>!!window.simulationTestHooks);
    await session.page.evaluate(()=>window.simulationTestHooks.pause());
    const play=session.page.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
}
async function importText(session, buffer) {
    if (!session.page) await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    const navigation=session.page.waitForEvent('domcontentloaded',{timeout:30000});
    await session.page.locator('#saved_file_input').setInputFiles({name:'fang.txt',mimeType:'text/plain',buffer:Buffer.from(buffer)});
    await navigation;
    await ready(session);
}
async function shot(session, name){await session.page.screenshot({path:join(output,name+'.png')});}
async function spend(session, repeats) {
    const button=session.page.locator('#away_bank_spend');
    for(let i=0;i<repeats;i++){
        const before=await bank(session);
        await session.page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
        await button.click();
        await session.page.waitForFunction(n=>{
            const state=window.simulationTestHooks.project('awayBank');
            return !state.busy && (state.bankedMinutes<n || state.lastSpend.startsWith('Stopped'));
        },before.bankedMinutes,{timeout:120000});
        const after=await bank(session);
        assert.equal(before.bankedMinutes-after.bankedMinutes,60);
        console.log('Spend', i+1, await clock(session), essence(await snapshot(session)),after.bankedMinutes);
    }
}
const readyList = session => session.page.locator('#pinned_band_ready_list');
const readyAction = (session, label) => readyList(session).getByRole('button', {name:label});
async function showReady(session) {
    const list = readyList(session);
    if (!await list.isVisible()) await session.page.getByRole('button',{name:/^Ready now/}).first().click();
    await list.waitFor({state:'visible'});
}
async function roundTrip(session, expected, observe = facts) {
    await session.page.locator('#save_button').click();
    await session.page.reload();
    await ready(session);
    assert.deepEqual(observe(await snapshot(session)),expected);
    const event=session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const parts=[];
    for await(const part of await(await event).createReadStream())parts.push(part);
    await importText(session, Buffer.concat(parts));
    assert.deepEqual(observe(await snapshot(session)),expected);
}
try {
    const home=await start(wall);
    await importText(home,encodeSaveFile(input.toString()));
    assert.equal(essence(await snapshot(home)),14);
    assert.equal(stones(await snapshot(home)),6);
    assert.equal((await bank(home)).bankedMinutes,0);
    console.log('Earned save imported normally');
    await home.page.getByText(/Sleep in your bed/).first().click();
    await home.page.getByText('Save',{exact:true}).filter({visible:true}).first().click();
    assert.ok(sleeps(await snapshot(home)));
    const storageState=await home.context.storageState();
    const localSave=storageState.origins.flatMap(o=>o.localStorage).find(row=>row.name==='save data');
    assert.ok(localSave);
    const asleepSaveSha256=hash(localSave.value);
    await home.close();
    const outcomes=[];
    const branches = tradeoff ? [['stone',2],['full',8]] : [['early',2],['full',8],['native',0]];
    for(const [name,count] of branches){
        const partial = count === 2;
        const origin = count ? server.url : nativeServer.url;
        const profile = count ? storageState : {
            ...storageState,
            origins: storageState.origins.map(saved=>({...saved,origin:new URL(origin).origin}))
        };
        const session=await start(wall+(count?8*hour:0),origin);
        await session.open(null,{storageState:profile});
        const before=await clock(session);
        assert.equal((await bank(session)).bankedMinutes,count?480:0);
        const sleepingInput=await snapshot(session);
        assert.ok(sleeps(sleepingInput));
        if(name==='full')await shot(session,'banked-return');
        if(count)await spend(session,count);
        else await session.page.evaluate(() => window.advanceTicks(80));
        const after=await clock(session);
        const slept=await snapshot(session);
        assert.equal(after-before,count?count*60:480);
        assert.equal(stones(slept),6);
        assert.deepEqual(slept.inventories.person.main_character,sleepingInput.inventories.person.main_character);
        console.log(name, facts(slept));
        if(!count){outcomes.push({name,gained:after-before,before,after,siblingOrigin:true,...facts(slept)});await session.close();continue;}
        const digest=await session.page.locator('#return_digest').innerText();
        assert.match(digest,partial?/22\/44.*Sleep another 5 h 30 m/:/44\/44.*Your sea is full/);
        await shot(session,name+'-return');
        const wake=session.page.locator('#action_end_div');
        await wake.click();
        assert.equal(sleeps(await snapshot(session)),false);
        await session.page.locator('.pinned-band__ready-head').filter({hasText:/\d+ ready/}).waitFor();
        await showReady(session);
        const topUp = readyAction(session, /^Fill the remaining sea from a stone/);
        assert.equal(await topUp.isVisible(),partial);
        const choices = await readyList(session).innerText();
        if (partial) assert.match(choices,/Fill the remaining sea from a stone\s+22 min · needs 1 × Primeval stone/);
        console.log(name+' choices',choices);
        await shot(session,name+'-wake-choices');
        if (name === 'stone') {
            await topUp.click();
            await session.page.evaluate(() => window.simulationTestHooks.workTicks(22));
            const filled = tradeoffFacts(await snapshot(session));
            assert.equal(filled.minute - after, 22);
            assert.equal(filled.reserve,44);
            assert.equal(filled.stones,5);
            assert.equal(filled.drawnStones,1);
            await session.page.getByText('Primeval stone · partly drawn',{exact:true}).filter({visible:true}).first().waitFor();
        } else {
            await readyAction(session,/^Go on with your current reserve/).click();
        }
        const candidate=await snapshot(session);
        await openPanel(session.page,'beginning');
        await session.page.getByRole('button',{name:/Choose Fang Yuan’s search after the rain/}).click();
        await session.page.locator('.pinned-band__ready-first').filter({hasText:'Take a room at the inn'}).waitFor();
        await showReady(session);
        const pay = readyAction(session,/^Take a room at the inn/);
        const innQuote = await pay.innerText();
        assert.match(innQuote,/20 min.*needs 2.*primeval stone/i);
        await shot(session,name+'-inn-quote');
        await pay.click();
        console.log(name+' started inn');
        if (tradeoff) await session.page.evaluate(() => window.simulationTestHooks.workTicks(20));
        else await session.step(20);
        const inn=await snapshot(session);
        assert.equal(stones(inn),name==='stone'?3:4);assert.equal(paid(inn),1);assert.equal(facts(inn).scene,'inn');
        if (tradeoff) {
            const atInn=tradeoffFacts(inn);
            await session.page.locator('.pinned-band__ready-first').filter({hasText:'Buy green bamboo wine'}).waitFor();
            await showReady(session);
            const buy=readyAction(session,/^Buy green bamboo wine/);
            const wineQuote=await buy.innerText();
            assert.match(wineQuote,/5 min.*needs 2.*primeval stone/i);
            await shot(session,name+'-wine-quote');
            await buy.click();
            await session.page.evaluate(() => window.simulationTestHooks.workTicks(5));
            const atGrove=tradeoffFacts(await snapshot(session));
            const prepared=tradeoffFacts(candidate);
            assert.equal(atInn.minute-prepared.minute,20);
            assert.equal(atGrove.minute-atInn.minute,5);
            assert.deepEqual(atGrove,{
                minute:atGrove.minute,reserve:44,stones:name==='stone'?1:2,drawnStones:name==='stone'?1:0,
                banked:name==='stone'?360:0,paid:1,winePurchased:1,wine:1,scene:'grove'
            });
            await roundTrip(session,atGrove,tradeoffFacts);
            await showReady(session);
            assert.equal(await buy.count(),0);
            assert.equal(await pay.count(),0);
            assert.equal(await readyAction(session,/^Set the wine out in the bamboo grove/).isVisible(),true);
            await session.page.keyboard.press('Escape');
            const reportsClock = session.page.locator('#reports_dock [data-dock-row="clock"]');
            if (!await reportsClock.isVisible()) {
                await session.page.getByRole('button', {name: 'Reports', exact: true}).click();
            }
            await reportsClock.waitFor({state: 'visible'});
            const reportsTime = await reportsClock.innerText();
            assert.match(reportsTime, new RegExp(name === 'stone' ? '\\b17:26\\b' : '\\b23:04\\b'));
            await shot(session,name+'-grove-after-import');
            outcomes.push({name,digest,choices,ready:prepared,atInn,atGrove,innQuote,wineQuote,reportsTime,reloaded:true,exportedAndImported:true});
            console.log(name+' settled and restored',atGrove);
            await session.close();
            continue;
        }
        console.log(name+' paid inn',facts(inn));
        await roundTrip(session,facts(inn));
        console.log(name+' restored',facts(await snapshot(session)));
        await showReady(session);
        assert.equal(await pay.count(),0);
        await session.page.keyboard.press('Escape');
        outcomes.push({
            name, gained: after-before, before, after, digest, choices, innQuote,
            atWake: facts(candidate), atInn: facts(inn), topUpOffered: name==='early',
            reloaded: true, exportedAndImported: true, repeatInnOffer: false
        });

        await shot(session,name+'-after-import');
        await session.close();
    }
    if (tradeoff) {
        const [stone, full]=outcomes;
        assert.equal(full.atGrove.minute-stone.atGrove.minute,338);
        const hashes=await Promise.all(seenBundles);
        assert.ok(hashes.length>0 && hashes.every(id=>id===bundleSha256));
        const errors=sessions.flatMap(s=>s.errors.filter(e=>e.kind==='pageerror'));
        assert.deepEqual(errors,[]);
        await writeFile(join(output,'tradeoff.json'),JSON.stringify({
            schema:'fang-away-tradeoff/1',bundleSha256,inputSaveSha256,asleepSaveSha256,outcomes,errors
        },null,2)+'\n');
    } else {
        assert.equal(outcomes[1].atWake.reserve,44);
        assert.equal(outcomes[2].reserve,44);
        assert.ok(outcomes[0].atWake.reserve<30);
        const legacy = await start(wall+12*hour);
        const legacyInput = JSON.parse(input);
        assert.equal(legacyInput.ri_lead_sea,undefined);
        delete legacyInput.awayBank;
        await importText(legacy, encodeSaveFile(JSON.stringify(legacyInput)));
        assert.equal((await bank(legacy)).bankedMinutes,0);
        assert.equal(essence(await snapshot(legacy)),14);
        await legacy.page.getByText(/Sleep in your bed/).first().click();
        await legacy.page.evaluate(() => window.advanceTicks(10));
        assert.equal(essence(await snapshot(legacy)),18);
        assert.equal(stones(await snapshot(legacy)),6);
        const legacyResult={banked:0,reserveOnOpen:14,reserveAfterOneHour:18,stones:6};
        await legacy.close();
        const longer=await start(wall+10*hour);
        await longer.open(null,{storageState});
        assert.equal((await bank(longer)).bankedMinutes,600);
        await spend(longer,8);
        const longerRecap=await longer.page.locator('#return_digest').innerText();
        assert.match(longerRecap,/Banked (time: )?2 h/);
        assert.match(longerRecap,/44\/44.*Your sea is full.*wake up/i);
        const longerResult=facts(await snapshot(longer));
        assert.equal(longerResult.stones,6);
        assert.equal(longerResult.reserve,44);
        assert.equal(longerResult.banked,120);
        await shot(longer,'longer-return');
        await longer.close();
        assert.ok((await Promise.all(seenBundles)).every(id=>id===bundleSha256) && seenBundles.length>0);
        const errors=sessions.flatMap(s=>s.errors.filter(e=>e.kind==='pageerror'));
        assert.deepEqual(errors,[]);
        await writeFile(join(output,'proof.json'),JSON.stringify({schema:'fang-away-return/1',bundleSha256,inputSaveSha256,asleepSaveSha256,outcomes,legacyResult,longerResult,longerRecap,errors},null,2)+'\n');
    }
} catch(error) {
    const current=sessions.at(-1);
    if(current?.page){
        await shot(current,'failure').catch(()=>{});
        console.error(current.errors, await current.page.locator('body').innerText().catch(()=>null));
    }
    throw error;
} finally {
    for(const session of sessions)await session.close();
    await server.close();
    await nativeServer.close();
}
