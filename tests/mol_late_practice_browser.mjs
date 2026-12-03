import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {validateSaveEnvelope} from '../src/save_files.js';
import {MOL_KEYS} from '../src/book_world_mol_ids.js';
import {MOL_PRACTICE_COPIES as copies,MOL_PRACTICE_MANA as mana,MOL_ROOM_NOTE as notes,MOL_ROOM_JOB as room} from '../src/mol_late_practice.js';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.');
const output=resolve(process.argv[3]||'.local/mol-late-practice');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:null,wall:1760000000000,opTimeout:20000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const base='book.mol.',practice=base+'practice.';
const [library,workshop]=copies;
const s=snap=>snap.expansion.simulation;
const reserve=snap=>s(snap).energies?.player?.[mana]?.reserve;
const stock=(snap,key)=>snap.inventories.person.main_character[key]?.count??0;
const knowledge=snap=>s(snap).knowledge;
const snapshot=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const card=id=>session.page.locator(`[data-action-legibility-key="action:${id}"]`);
const action=id=>card(id).locator('button.action-legibility__button');
const screenshot=name=>session.page.screenshot({path:join(output,name+'.jpg')});
const play=()=>session.page.locator('#loading_screen_play_button');

async function boot() {
    await session.page.waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await session.page.evaluate(()=>simulationTestHooks.pause());
    if(await play().isVisible())await play().click();
}
async function panel() {
    const page=session.page;
    await page.locator('#workspace_navigation select').selectOption('notebook');
    await page.locator('[data-notebook-view="here"]').click();
    const host=page.locator('#feature_expansion_panel');
    if(!await host.evaluate(node=>node.open))await host.locator(':scope > summary').click();
    const section=host.locator(':scope > div > details').filter({has:page.locator('summary').filter({hasText:/Mother of Learning/})}).first();
    if(!await section.evaluate(node=>node.open))await section.locator(':scope > summary').click();
    return section;
}
async function act(id) {
    await action(id).waitFor();
    assert(await action(id).isEnabled(),await card(id).innerText());
    await action(id).click();
}
async function settle(id) {
    for(let i=0;i<50;i++){
        if(!s(await snapshot()).jobs.some(job=>job.commandId===id))return;
        await session.page.evaluate(()=>simulationTestHooks.workTicks(25));
    }
    assert.fail('Timed action did not settle: '+id);
}
async function roundTrip(name,relevant){
    await session.page.locator('#save_button').click();
    const state=relevant(await snapshot());
    await session.page.reload();
    await boot();
    assert.deepEqual(relevant(await snapshot()),state);
    const download=session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const file=join(scratch,name+'.txt');
    await (await download).saveAs(file);
    await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    await Promise.all([session.page.waitForEvent('load',{timeout:40000}),session.page.locator('#saved_file_input').setInputFiles(file)]);
    await boot();
    assert.deepEqual(relevant(await snapshot()),state);
    return {state,exportSha256:sha(await readFile(file))};
}
function moveClockToMonthEnd(snap) {
    const near=structuredClone(snap);
    const d=near.expansion.motherOfLearning;
    const target=(d.runStartedAt??d.initializedAt)+29*1440+17*60-1;
    const delta=target-near.expansion.clock;
    assert(delta>0&&s(near).jobs.length===0);
    for(const family of ['checks','controllers'])for(const row of Object.values(s(near)[family]))row.due+=delta;
    near.expansion.clock=target;
    const time=near['current time'],local=time.hour*60+time.minute+delta;
    let days=Math.floor(local/1440);
    time.day_count+=days;time.hour=Math.floor((local%1440)/60);time.minute=local%60;
    while(days-->0)if(++time.day>30){time.day=1;if(++time.month>12){time.month=1;time.year++;}}
    validateSaveEnvelope(near,near['game version']);
    return near;
}

try{
    await session.start();await session.open();
    const page=session.page,local=page.locator('#location_actions_div');
    await page.locator('[data-nearby-verb="talk:villageElder"]').click();
    for(const key of ['hello','what happened','ask to leave 1','need to'])await local.locator(`.talk-view [data-topic-id="${key}"]`).click();
    await page.locator('#center_mode_back').click();
    await session.step(3);
    await panel();await act(base+'chart');await settle(base+'chart');
    const village=await session.save();
    const entry=base+'begin_late_practice';
    assert.equal(await action(base+'begin_zorian').isEnabled(),true);
    await action(entry).scrollIntoViewIfNeeded();await screenshot('offer-1920');
    for(const font of [14,21]){
       await page.setViewportSize({width:1536,height:864});
       await page.evaluate(size=>{document.documentElement.style.fontSize=size+'px';},font);
       await action(entry).scrollIntoViewIfNeeded();
       assert.equal(await action(entry).isVisible(),true);
       await screenshot('offer-1536-'+font);
    }
    await page.setViewportSize(VIEWPORT);await page.evaluate(()=>{document.documentElement.style.fontSize='';});
    await act(entry);
    assert.equal(reserve(await snapshot()),5);
    await act(practice+'make_copies');
    assert.equal(reserve(await snapshot()),4);
    await act(library.dispatch);await act(workshop.dispatch);
    let save=await snapshot();
    assert.equal(reserve(save),0);
    assert.equal(s(save).energies.player['book.mol.zorian.reserve'].reserve,8);
    assert.deepEqual(s(save).jobs.map(job=>job.actorId).sort(),copies.map(copy=>copy.actor).sort());
    assert.equal(s(save).people[library.actor].location,library.place);
    assert.equal(s(save).people[workshop.actor].location,workshop.place);
    assert.equal(await action(workshop.report).isDisabled(),true,'a remote working copy cannot report face to face');
    assert.equal(await action(practice+'check_own_mana').isDisabled(),true,'the original’s reserve paid for both');
    await session.step(workshop.duration);
    save=await snapshot();
    assert.equal(knowledge(save)[library.actor][library.findingId].value,library.finding);
    assert.equal(knowledge(save)[workshop.actor][workshop.findingId].value,workshop.finding);
    assert(!knowledge(save)[library.actor][workshop.findingId]);
    assert(!knowledge(save)[workshop.actor][library.findingId]);
    assert(!knowledge(save).player[library.report]&&!knowledge(save).player[workshop.report]);
    await act(library.report);await act(workshop.dismiss);
    assert.equal(await action(workshop.report).isDisabled(),true);
    save=await snapshot();
    assert.equal(knowledge(save).player[library.report].basis.attributedTo,library.actor);
    assert.equal(knowledge(save).player[workshop.report],undefined);
    assert.equal(s(save).people[workshop.actor].life,'departed');
    assert.equal(reserve(save),0);
    await action(workshop.report).scrollIntoViewIfNeeded();await screenshot('copy-report-1920');
    console.log('Copies, shared costs and withheld report verified');

    await act(base+'move.workshop');
    assert.equal(await action(room).isDisabled(),true,'unsupplied chamber remains unavailable');
    await act(practice+'pack_room_kit');
    save=await snapshot();
    const start=save.expansion.clock;
    assert.equal(save.expansion.actors.player.resources[practice+'prepaid_booking'],1);
    const roomTerms=await card(room).innerText();
    assert.match(roomTerms,/1 prepaid room booking.*1 packed mana crystal/);
    assert.doesNotMatch(roomTerms,/book\.mol\.practice\./);
    const provisions=stock(save,MOL_KEYS.meal),paper=stock(save,MOL_KEYS.paper);
    await act(room);
    save=await snapshot();
    assert.equal(stock(save,MOL_KEYS.meal),provisions-1);
    assert.equal(stock(save,MOL_KEYS.paper),paper-1);
    assert.equal(save.expansion.actors.player.resources[practice+'prepaid_booking'],0);
    assert.equal(save.expansion.actors.player.resources[practice+'mana_crystal'],0);
    assert.equal(s(save).jobs.find(job=>job.commandId===room).due,start+60);
    assert.equal(await action(base+'move.house').isDisabled(),true,'outside travel is unavailable during the seal');
    assert.equal(await action(practice+'pack_room_kit').count(),0,'the allotted stock is already packed');
    await session.step(15);
    const sealed=await roundTrip('sealed',snap=>({clock:snap.expansion.clock,reserve:reserve(snap),job:s(snap).jobs.find(job=>job.commandId===room),
        food:stock(snap,MOL_KEYS.meal),notes:stock(snap,MOL_KEYS.paper),
        booking:snap.expansion.actors.player.resources[practice+'prepaid_booking']}));
    let section=await panel();
    assert.match(await section.innerText(),/Outside elapsed 15 min of 1 h[\s\S]{0,10}Inside elapsed 7 h 30 min/);
    await section.locator(':scope > summary').scrollIntoViewIfNeeded();
    await screenshot('sealed-room-1920');
    await session.step(45);
    save=await snapshot();
    assert.equal(save.expansion.clock-start,60);
    assert.equal(reserve(save),2);
    assert.equal(stock(save,MOL_KEYS.meal),provisions-1);
    assert.equal(s(save).jobs.some(job=>job.commandId===room),false);
    assert.match(knowledge(save).player[notes].value,/thirty hours/);
    const settled=await roundTrip('complete',snap=>({reserve:reserve(snap),notes:knowledge(snap).player[notes],
        knownCopy:knowledge(snap).player[library.report],withheld:knowledge(snap).player[workshop.report]??null,
        departed:s(snap).people[workshop.actor].life,roomCount:snap.expansion.actors.player.completed[room]}));
    await session.open(moveClockToMonthEnd(await snapshot()));
    await Promise.all([session.page.waitForEvent('load',{timeout:40000}),session.page.evaluate(()=>advanceTicks(2))]);
    await boot();
    save=await snapshot();
    assert.equal(save.expansion.motherOfLearning.runs,2);
    assert.equal(save.expansion.actors.player.completed[room],undefined);
    assert.equal(save.expansion.actors.player.resources[practice+'supply_allotment'],1);
    assert.equal(save.expansion.actors.player.resources[practice+'prepaid_booking'],1);
    assert.equal(knowledge(save).player[notes].value,settled.state.notes.value);
    assert.equal(s(save).people[library.actor],undefined);
    assert.equal(knowledge(save)[workshop.actor],undefined);
    assert.equal(knowledge(save).player[workshop.report],undefined);
    const rememberedReport=knowledge(save).player[library.report];
    assert.equal(rememberedReport.basis.kind,'recollection');
    assert.equal(rememberedReport.basis.attributedTo,'player');
    assert.match(rememberedReport.value,/remember the library copy/);
    console.log('Sealed costs, both clocks and month refresh verified');

    await session.open(village);await panel();await act(base+'begin_zorian');
    assert.equal(reserve(await snapshot()),undefined);
    assert.equal(await action(practice+'make_copies').count(),0);
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    const proof={bundleSha256:sha(await readFile(join(build,'dist/bundle.js'))),viewport:VIEWPORT,
        routes:{NC11:'Two actual simultaneous bodies charge the original 4 units, then his own action refuses at zero.',
            NC22:'Different private observations, remote refusal, one report attributed to the returned copy, one dismissal leaves its finding private.',
            NC12:'Unpacked refusal, 15 outside minutes equal 450 inside, 60 outside minutes equal 30 hours inside, one prepaid booking and one upfront kit, no ambient refill, two units from crystal, and kit allotment refreshes next month.'},
        checks:{sealed,settled,ordinarySeatExcluded:true,closureAndRefresh:'Clock-only month-end fixture on ordinary native restart route',pageErrors:0}};
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
} catch(error){
    await screenshot('failure').catch(()=>{});
    await snapshot().then(state=>writeFile(join(output,'failure-state.json'),JSON.stringify(state))).catch(()=>{});
    throw error;
} finally {
    await session.close();await server.close();await rm(scratch,{recursive:true,force:true});
}
