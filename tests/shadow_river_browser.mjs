import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.');
const output=resolve(process.argv[3]||'.local/shadow-river');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:null,wall:1760000000000,opTimeout:20000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pack='book.ss.river',id=name=>`${pack}.${name}`,key=name=>JSON.stringify({id:id(name)});
const page=()=>session.page;
const sim=save=>save.expansion.simulation;
const ledgers=save=>sim(save).knowledge;
const notes=save=>ledgers(save).player;
const npc=(save,name)=>ledgers(save)[id(name)];
const bell=save=>save.inventories.person.main_character[key('silver_bell')]?.count??0;
const loc=save=>save['current location'];
const snapshot=()=>page().evaluate(()=>simulationTestHooks.snapshot());
const panel=()=>page().locator('#structured_pack_panel');
const action=name=>panel().locator(`[data-structured-action="${id(name)}"]`);
const screenshot=name=>page().screenshot({path:join(output,name+'.jpg')});
const open=()=>page().locator('#workspace_navigation select').selectOption('beginning');
const details=()=>panel().locator('.structured-status-details');
const record=save=>save.content_packs.structured;

async function boot() {
    await page().waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await page().evaluate(()=>simulationTestHooks.pause());
    const play=page().locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await open();
}
async function readDetails(){
    if(!await details().evaluate(node=>node.open))await details().locator('summary').click();
    return details().innerText();
}
async function click(name){
    const button=action(name);
    await button.waitFor();
    assert.equal(await button.isEnabled(),true,await button.locator('..').innerText());
    await button.click();
}
async function start(name){
    await click(name);
    await page().waitForFunction(commandId=>simulationTestHooks.snapshot().expansion.simulation.jobs.some(j=>j.commandId===commandId),id(name));
}
async function finish(name,duration,place){
    await start(name);
    await session.step(duration);
    assert.equal(loc(await snapshot()),id(place));
}
async function instant(name){
    const before=(await snapshot()).expansion.actors.player.completed[id(name)]||0;
    await click(name);
    await page().waitForFunction(({commandId,before})=>simulationTestHooks.snapshot().expansion.actors.player.completed[commandId]>before,{commandId:id(name),before});
}
async function roundTrip(name,inspect){
    await page().locator('#save_button').click();
    const before=inspect(await snapshot());
    await page().reload();await boot();
    assert.deepEqual(inspect(await snapshot()),before,`${name} reload`);
    const download=page().waitForEvent('download');
    await page().locator('#save_to_file_button').click();
    const file=join(scratch,name+'.txt');
    await (await download).saveAs(file);
    await session.open();
    page().on('dialog',dialog=>dialog.accept());
    await Promise.all([page().waitForEvent('load',{timeout:40000}),page().locator('#saved_file_input').setInputFiles(file)]);
    await boot();
    assert.deepEqual(inspect(await snapshot()),before,`${name} literal file import`);
    return sha(await readFile(file));
}

const proof={viewport:VIEWPORT};
try{
    await session.start();await session.open();await open();
    const ordinary=await snapshot();
    assert.equal(ordinary.content_packs?.structured,undefined);
    const choice=panel().locator('[data-structured-choice="life"]');
    await choice.selectOption(pack);
    const offer=await panel().innerText();
    assert.match(offer,/authored episode as Sunny/);
    assert.doesNotMatch(offer,/Fateless|forgot|Thieving Bird|Silver Bell/);
    await screenshot('offer-1920');
    await panel().locator('[data-structured-begin]').click();
    await page().waitForFunction(pack=>simulationTestHooks.snapshot().content_packs?.structured?.packId===pack,pack);
    const opening=await snapshot();
    const body=sim(opening).people.player.body.instanceId;
    assert.equal(loc(opening),id('seed'));
    assert.equal(npc(opening,'nephis')[id('shared_history')].value,'I know Sunny as the companion I entered with.');
    await finish('enter',3,'upper');
    const entry=await snapshot(),entered=notes(entry)[id('entered')].at;
    assert.match(await readDetails(),/Upper mooring · later River mark/);
    assert.match(await readDetails(),/Your elapsed time in the River: 0 min/);
    assert.equal(await action('check_recognition').isDisabled(),true);
    await start('downstream');await session.step(2);
    const pending=await snapshot();
    assert.equal(loc(pending),id('upper'));
    assert.equal(sim(pending).jobs.find(job=>job.commandId===id('downstream')).due-pending.expansion.clock,3);
    proof.midCrossingExportSha256=await roundTrip('crossing',save=>({place:loc(save),clock:save.expansion.clock,
        actor:sim(save).people.player,job:sim(save).jobs.find(job=>job.commandId===id('downstream')),entry:notes(save)[id('entered')],record:record(save)}));
    await session.step(3);
    const lower=await snapshot();
    assert.equal(loc(lower),id('lower'));assert.equal(sim(lower).people[id('nephis')].location,id('lower'));
    assert.match(await readDetails(),/Lower landing · earlier River mark/);
    assert.match(await readDetails(),/Your elapsed time in the River: 5 min/);
    await session.step(3);
    assert.equal(loc(await snapshot()),id('lower'));
    assert.match(await readDetails(),/Your elapsed time in the River: 8 min/);
    await finish('upstream',7,'upper');
    assert.match(await readDetails(),/Upper mooring · later River mark/);
    assert.match(await readDetails(),/Your elapsed time in the River: 15 min/);
    await instant('check_recognition');
    assert.match(npc(await snapshot(),'nephis')[id('shared_history')].value,/remember Sunny rowing back/);
    assert.match(await readDetails(),/remembers making the crossing with me/);
    await screenshot('upper-return-1920');
    proof.riverControl={entry:'Later mark',outbound:'Earlier mark after 5 minutes',wait:'Earlier mark after 8 minutes',boatReturn:'Same later mark after 15 minutes',oldRecognition:'Intact'};
    console.log('River position, elapsed time and the intact recognition control verified');

    await finish('estuary',4,'threshold');await instant('return');
    const returned=await snapshot();
    assert.equal(loc(returned),id('ruins'));
    assert.equal(sim(returned).people.player.body.instanceId,body);
    assert.equal(notes(returned)[id('returned')].at-entered,19);
    assert.equal(returned.expansion.actors[id('nephis')].facts[id('recognizes')],false);
    assert.match(await readDetails(),/Waking-world reference: Same as the departure reading/);
    assert.equal(await action('affiliation').isDisabled(),true);
    await instant('old_name');await instant('affiliation');
    const failed=await snapshot();
    assert.match(notes(failed)[id('shared_history')].value,/remember entering the trial/);
    assert.match(npc(failed,'nephis')[id('failed_recall')].value,/does not bring back a shared journey/);
    assert.match(npc(failed,'nephis')[id('current_contact')].value,/Evacuation Army/);
    assert.match(await readDetails(),/still treats me as someone she has just met/);
    await instant('check_bond');await instant('try_runes');await instant('call_crown');
    assert.equal((await snapshot()).expansion.actors.player.facts[id('true_name_present')],false);
    assert.equal(sim(await snapshot()).faculties.player[id('shadow_bond')].active,true);
    await instant('call_bell');
    const bellState=await snapshot();
    assert.equal(bell(bellState),1);
    assert.match(notes(bellState)[id('crown_failure')].value,/does not answer/);
    assert.match(notes(bellState)[id('bell_answer')].value,/held it in my own hand/);
    assert.equal(await action('call_bell').isDisabled(),true);
    assert.equal(await action('later_meeting').isEnabled(),true);
    proof.bellExportSha256=await roundTrip('manifested-bell',save=>({bell:bell(save),actor:save.expansion.actors.player,
        sight:notes(save)[id('crown_failure')],nephis:npc(save,'nephis'),body:sim(save).people.player.body,record:record(save)}));
    await readDetails();
    await details().getByText(/Recognition: Nephis hears my name/).scrollIntoViewIfNeeded();
    await screenshot('ruins-1920');
    await instant('dismiss_bell');assert.equal(bell(await snapshot()),0);
    await finish('later_meeting',2,'shop');await instant('read_note');
    const later=await snapshot();
    assert.equal(sim(later).owners[id('cassie')][key('cassie_note')],1);
    assert.match(npc(later,'cassie')[id('later_contact')].value,/cannot recall making the appointment/);
    assert.match(await readDetails(),/She knows who it names and cannot remember writing it/);
    assert.match(await readDetails(),/Your elapsed time in the River: 19 min/);
    proof.laterExportSha256=await roundTrip('later-receipt',save=>({clock:save.expansion.clock,loc:loc(save),record:record(save),
        knowledge:ledgers(save),cassieStock:sim(save).owners[id('cassie')],bell:bell(save),body:sim(save).people.player.body}));
    proof.recognition={sameBody:true,riverElapsed:19,wakingClock:'Same departure reading',
        rememberedBySunny:true,recognizedByNephis:false,presentAffiliationAccepted:true,cassieNoteRetained:true,cassieAuthorshipRecalled:false};
    proof.memory={shadowBondRetained:true,trueNameAvailable:false,runesResponded:false,crownResponded:false,
        manifestedBells:1,afterDismissal:0};
    await readDetails();
    await details().getByText(/Surviving note:/).scrollIntoViewIfNeeded();
    await screenshot('cassie-note-1920');
    proof.display=[];
    for(const size of [14,21]){
        await page().setViewportSize({width:1536,height:864});
        await page().locator('#workspace_navigation select').selectOption('customization');
        const font=page().locator('[aria-label="Font size"]');
        await font.fill(String(size));await font.dispatchEvent('change');
        await page().getByRole('button',{name:'Apply and save',exact:true}).first().click();
        await open();await readDetails();
        const actual=await panel().evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),
            overflow:document.documentElement.scrollWidth>innerWidth+1}));
        assert.equal(actual.font,size);assert.equal(actual.overflow,false);
        proof.display.push({width:1536,height:864,...actual});
        await details().getByText(/Surviving note:/).scrollIntoViewIfNeeded();
        await screenshot(`cassie-note-1536-${size}`);
    }
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    proof.pageErrors=0;
    proof.bundleSha256=sha(await readFile(join(build,'dist/bundle.js')));
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
}catch(error){
    await screenshot('failure').catch(()=>{});
    await snapshot().then(save=>writeFile(join(output,'failure.json'),JSON.stringify(save))).catch(()=>{});
    throw error;
}finally{
    await session.close();await server.close();await rm(scratch,{recursive:true,force:true});
}
