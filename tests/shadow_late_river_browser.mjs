import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';

const build=resolve(process.argv[2]||'.');
const output=resolve(process.argv[3]||'.local/shadow-late-river');
await mkdir(output,{recursive:true});
const scratch=await mkdtemp(join(output,'export-'));
const server=await serve(build);
const session=new Session({url:server.url+'?test_hooks=1',seed:null,wall:1760000000000,opTimeout:20000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pack='book.ss.late_river',id=name=>`${pack}.${name}`;
const page=()=>session.page;
const panel=()=>page().locator('#structured_pack_panel');
const details=()=>panel().locator('.structured-status-details');
const button=name=>panel().locator(`[data-structured-action="${id(name)}"]`);
const snapshot=()=>page().evaluate(()=>simulationTestHooks.snapshot());
const open=()=>page().locator('#workspace_navigation select').selectOption('beginning');
const screenshot=name=>page().screenshot({path:join(output,name+'.jpg')});
const sim=save=>save.expansion.simulation;
const held=(save,actor,name)=>sim(save).knowledge[actor]?.[id(name)];
const situation=save=>sim(save).situations[id('return')];
const loc=save=>save['current location'];
const person=(save,actor)=>sim(save).people[actor];
const player='player',nephis=id('nephis'),vile=id('vile'),mordret=id('mordret');

async function readDetails(){
    if(!await details().evaluate(node=>node.open))await details().locator('summary').click();
    return details().innerText();
}
async function click(name){
    await button(name).waitFor();
    assert.equal(await button(name).isEnabled(),true,await button(name).locator('..').innerText());
    await button(name).click();
}
async function starts(name){
    await click(name);
    await page().waitForFunction(commandId=>simulationTestHooks.snapshot().expansion.simulation.jobs.some(j=>j.commandId===commandId),id(name));
}
async function move(name,minutes,to){
    await starts(name);await session.step(minutes);
    assert.equal(loc(await snapshot()),id(to));
}
async function instant(name){
    await click(name);
    await page().waitForFunction(commandId=>simulationTestHooks.snapshot().expansion.actors.player.completed[commandId]===1,id(name));
}
async function boot(){
    await page().waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:60000});
    await page().evaluate(()=>simulationTestHooks.pause());
    const play=page().locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await open();
}
async function transfer(name){
    const inspect=save=>({clock:save.expansion.clock,place:loc(save),situation:situation(save),record:save.content_packs.structured,
        participants:[player,nephis,vile,mordret].map(actor=>({body:person(save,actor),knowledge:sim(save).knowledge[actor]})),
        custody:sim(save).claims[id('vile_custody')],party:sim(save).party,jobs:sim(save).jobs});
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
    assert.deepEqual(inspect(await snapshot()),before,`${name} import on a fresh profile`);
    return sha(await readFile(file));
}

const proof={viewport:VIEWPORT};
try{
    await session.start();await session.open();await open();
    const choice=panel().locator('[data-structured-choice="life"]');
    await choice.selectOption('book.ss.river');
    assert.match(await panel().innerText(),/Great River passage as Sunny/);
    await panel().getByRole('button',{name:'Cancel life choice'}).click();
    assert.equal((await snapshot()).content_packs?.structured,undefined);
    await choice.selectOption(pack);
    assert.match(await panel().innerText(),/separate late-volume episode/);
    assert.doesNotMatch(await panel().innerText(),/recollection|Mordret|Night Garden/);
    await screenshot('late-offer-1920');
    await panel().locator('[data-structured-begin]').click();
    await page().waitForFunction(pack=>simulationTestHooks.snapshot().content_packs?.structured?.packId===pack,pack);
    const start=await snapshot(), identity=person(start,player).body.instanceId, vileBody=person(start,vile).body.id;
    assert.equal(loc(start),id('maze'));
    assert.notEqual(person(start,nephis).location,loc(start));
    assert.equal(held(start,nephis,'remembered'),undefined);
    assert.equal(person(start,vile).body.stored,false);
    assert(sim(start).party.includes(vile));
    assert.equal(sim(start).claims[id('vile_custody')].owner,player);
    await instant('listen');
    const heard=await snapshot();
    assert.equal(held(heard,vile,'vile_words').basis.attributedTo,vile);
    assert.equal(held(heard,player,'vile_words'),undefined);
    assert.match(await readDetails(),/Vile keeps trying out the latest curse/);
    await starts('follow');await session.step(1);
    const separated=await snapshot();
    assert.equal(loc(separated),id('maze'));
    assert.equal(person(separated,nephis).location,id('verge'));
    const privateMemory=held(separated,nephis,'remembered');
    assert.equal(privateMemory.basis.kind,'recollection');
    assert.equal(privateMemory.basis.attributedTo,nephis);
    assert.equal(held(separated,player,'recognition'),undefined);
    assert.doesNotMatch(await readDetails(),/Dark City|Forgotten Shore|Nephis’s recollection/);
    proof.separatedExportSha256=await transfer('you-and-vile-crossing');
    await session.step(3);
    const verge=await snapshot();
    assert.equal(loc(verge),id('verge'));assert.equal(person(verge,vile).location,id('verge'));
    assert.equal(await button('reunion').isDisabled(),true);
    await instant('dismiss');
    const stored=await snapshot();
    assert.equal(person(stored,vile).body.stored,true);
    assert.equal(person(stored,vile).body.id,vileBody);
    assert.equal(person(stored,vile).life,'alive');
    assert.equal(sim(stored).party.includes(vile),false);
    assert.equal(sim(stored).claims[id('vile_custody')].owner,player);
    await instant('reunion');
    const reunited=await snapshot(),publicRecognition=held(reunited,player,'recognition');
    assert.equal(publicRecognition.basis.attributedTo,nephis);
    assert.equal(publicRecognition.basis.kind,'observation');
    assert.equal(publicRecognition.at>privateMemory.at,true);
    assert.equal(held(reunited,player,'remembered'),undefined);
    assert.deepEqual(held(reunited,nephis,'remembered'),privateMemory);
    assert.equal(held(reunited,player,'arrived'),undefined);
    assert.match(await readDetails(),/She knows me here, before either of us returns/);
    await screenshot('reunion-inside-1920');
    proof.reunitedExportSha256=await transfer('reunion-with-vile-stored');
    console.log('Separate recollection, witnessed reunion and distinct Vile dismissal verified');

    await move('estuary',5,'shore');
    assert.equal(await button('board').isDisabled(),true);
    await instant('invitation');
    assert.equal(held(await snapshot(),player,'invitation').basis.attributedTo,mordret);
    await move('board',2,'deck');
    const boarded=await snapshot();
    assert.equal(situation(boarded).phase,'aboard');
    assert.equal(held(boarded,player,'arrived'),undefined);
    assert.match(await readDetails(),/We have not crossed out of the Tomb yet/);
    await move('sail',4,'outside');
    const returned=await snapshot();
    assert.equal(person(returned,player).body.instanceId,identity);
    assert.equal(person(returned,nephis).location,id('outside'));
    assert.equal(person(returned,mordret).location,id('outside'));
    assert.deepEqual(held(returned,player,'recognition'),publicRecognition);
    const arrival=held(returned,player,'arrived');
    assert.equal(arrival.at>publicRecognition.at,true);
    assert.equal(held(returned,nephis,'arrival_witness').basis.attributedTo,nephis);
    assert.deepEqual(situation(returned).receipts.map(record=>record.to),['separated','verge','dismissed','reunited','shore','aboard','outside']);
    assert.equal(person(returned,vile).body.stored,true);
    assert.equal(person(returned,vile).location,id('outside'));
    assert.equal(person(returned,vile).body.id,vileBody);
    assert.equal(sim(returned).party.includes(vile),false);
    assert.equal(Object.keys(sim(returned).people).filter(name=>name===vile).length,1);
    proof.outsideExportSha256=await transfer('arrival-outside');
    await readDetails();
    const arrivalText=details().getByText(/Return to the present:/);
    await arrivalText.scrollIntoViewIfNeeded();await screenshot('return-outside-1920');
    proof.order={privateRecollection:privateMemory.at,sharedAtVerge:publicRecognition.at,boarded:held(boarded,player,'aboard').at,arrived:arrival.at};
    proof.vile={distinctSpeaker:true,activeAtVerge:true,aliveInStorage:true,partyRemoved:true,oneSavedIdentity:true};
    proof.display=[];
    for(const size of [14,21]){
        await page().setViewportSize({width:1536,height:864});
        await page().locator('#workspace_navigation select').selectOption('customization');
        const font=page().locator('[aria-label="Font size"]');
        await font.fill(String(size));await font.dispatchEvent('change');
        await page().getByRole('button',{name:'Apply and save',exact:true}).first().click();
        await open();await readDetails();await arrivalText.scrollIntoViewIfNeeded();
        const actual=await panel().evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),overflow:document.documentElement.scrollWidth>innerWidth+1}));
        assert.equal(actual.font,size);assert.equal(actual.overflow,false);proof.display.push(actual);
        await screenshot(`return-outside-1536-${size}`);
    }
    assert.deepEqual(session.errors.filter(error=>error.kind==='pageerror'),[]);
    proof.pageErrors=0;proof.bundleSha256=sha(await readFile(join(build,'dist/bundle.js')));
    await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof,null,2));
}catch(error){
    await screenshot('failure').catch(()=>{});
    await snapshot().then(save=>writeFile(join(output,'failure.json'),JSON.stringify(save))).catch(()=>{});
    throw error;
}finally{
    await session.close();await server.close();await rm(scratch,{recursive:true,force:true});
}
