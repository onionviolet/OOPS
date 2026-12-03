import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../perf/lib.mjs';
import {Session,VIEWPORT} from './lib.mjs';
import {WASHHOUSE as W} from '../../src/home_household_content.js';

const root=resolve(process.argv[2]),out=resolve(process.argv[3]);
const modes=process.argv[4]?[process.argv[4]]:['keep','deliver'];
assert.ok(modes.every(mode=>['keep','deliver'].includes(mode)));
await mkdir(out,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const bundle=sha(await readFile(join(root,'dist/bundle.js')));
const server=await serve(root),served=[];
const session=new Session({url:server.url+'?test_hooks=1',seed:19,wall:Date.UTC(2026,11,3),opTimeout:15000,
    hooks:{beforeOpen:context=>context.on('response',response=>{
        if(new URL(response.url()).pathname==='/dist/bundle.js')served.push(response.body().then(sha));
    })}});
const report={status:'running',bundleSha256:bundle,origin:server.url,viewports:[VIEWPORT,{width:1536,height:864}],textSizes:[14,21],paths:{}};
const [rowan,toma,iven,mara]=['steward','keeper','cook','supplier'].map(id=>'home.manor.'+id);
const k=id=>JSON.stringify({id});
const snapshot=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const buttons=id=>session.page.locator(`[data-home-action="${id}"]`);
const section=id=>session.page.locator(`[data-home-section="${id}"]`);
const pathPanel=()=>session.page.locator('#home_panel details').filter({has:session.page.locator('summary:text-is("Shared washhouse")')});
const record=save=>{
    const a=save.expansion.actors,sim=save.expansion.simulation,h=save.homes.properties.manor;
    const balance=(id,key)=>a[id].resources[key]||0;
    const count=(id,item)=>sim.owners[id]?.[k(item)]||0;
    return {
        clock:save.expansion.clock,owner:h.owner,access:h.access,manorIntegrity:h.condition.integrity,washhouse:h.washhouse||null,
        treasury:balance(rowan,'home.estateFunds'),maraLocation:sim.people[mara].location,maraWages:balance(mara,'home.wages'),
        maraStock:[count(mara,'Rat meat chunks'),count(mara,'Rough wood log')],
        kitchenStock:[count(iven,'Rat meat chunks'),count(iven,'Rough wood log')],
        tomaStock:[count(toma,'Rough wood log'),count(toma,'Home dry grass')],
        tomaEffort:balance(toma,'home.energy'),tomaWages:balance(toma,'home.wages'),
        jobs:sim.jobs.filter(j=>j.commandId.startsWith('home.washhouse.')||j.commandId==='home.staff.gather').map(j=>[j.id,j.commandId,j.actorId,j.due]),
        completed:Object.fromEntries([mara,toma,'player'].map(id=>[id,Object.fromEntries(Object.entries(a[id].completed).filter(([key])=>key.startsWith('home.washhouse.')||key==='home.staff.gather'))])),
    };
};
async function home() {
    if(await session.page.locator('#home_panel').isVisible())return;
    await session.page.getByRole('combobox',{name:'Other known panels',exact:true}).selectOption('homes');
}
async function useSection(name) {
    await home();
    if(name==='Washhouse'&&await buttons('washhouse:wash').isVisible())return;
    await section(name).click();
}
async function act(id,group='Washhouse') {
    if(group)await useSection(group);
    const b=buttons(id);
    assert.equal(await b.isEnabled(),true,`${id}: ${await b.locator('..').innerText()}`);
    await b.click();
    assert.doesNotMatch(await session.page.locator('#home_panel > p[role=status]').innerText(),/Home:|invalid|current activity|changed|unknown/i);
}
async function stepTo(at) {
    const delta=at-(await snapshot()).expansion.clock;
    assert.ok(delta>=0);
    if(delta)await session.step(delta);
    assert.equal((await snapshot()).expansion.clock,at);
}
async function ready() {
    await session.page.waitForFunction(()=>!!window.simulationTestHooks);
    await session.page.evaluate(()=>simulationTestHooks.pause());
    const play=session.page.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
}
async function importFile(bytes) {
    const navigation=session.page.waitForEvent('domcontentloaded');
    await session.page.locator('#saved_file_input').setInputFiles({name:'Arlmere.txt',mimeType:'text/plain',buffer:Buffer.from(bytes)});
    await navigation;
    await ready();
}
async function exportFile() {
    const downloading=session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const parts=[];
    for await(const part of await(await downloading).createReadStream())parts.push(part);
    return Buffer.concat(parts);
}
async function roundTrip() {
    await session.page.locator('#save_button').click();
    const before=record(await snapshot());
    await session.page.reload();
    await ready();
    assert.deepEqual(record(await snapshot()),before);
    await importFile(await exportFile());
    assert.deepEqual(record(await snapshot()),before);
    return before;
}
async function textSize(size) {
    const page=session.page;
    const setting=save=>save.customization.profiles[save.customization.active].settings.typography.size;
    if(setting(await snapshot())===size)return;
    await page.getByRole('combobox',{name:'Other known panels',exact:true}).selectOption('customization');
    await page.locator(`[data-text-size-preset="${size}"]`).click();
    await page.waitForFunction(value=>{
        const c=simulationTestHooks.snapshot().customization;
        return c.profiles[c.active].settings.typography.size===value;
    },size);
}
async function capture(label) {
    await useSection('Washhouse');
    await buttons('washhouse:wash').scrollIntoViewIfNeeded();
    assert.equal((await session.uiCheck()).pageOverflow,0);
    await session.page.screenshot({path:join(out,label+'.png')});
}
try {
    await session.start();
    await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    await home();
    await session.page.locator('[data-home-beginnings] summary').click();
    await act('start:ducal',null);
    const starting=await roundTrip();
    const baseline=await exportFile();
    report.start=starting;
    report.startingExportSha256=sha(baseline);
    assert.equal(starting.owner,'arlmere.household');
    assert.equal(starting.treasury,60);
    assert.equal(starting.washhouse,null);
    await capture('available-1920');

    for(const mode of modes) {
        await session.open();
        session.page.on('dialog',dialog=>dialog.accept());
        await importFile(baseline);
        assert.deepEqual(record(await snapshot()),starting);
        await act('washhouse:'+mode);
        const booked=record(await snapshot()),start=booked.clock;
        console.log(mode+' booked at '+start);
        assert.equal(booked.treasury,starting.treasury-W.fee);
        assert.equal(booked.maraWages,starting.maraWages);
        assert.equal(booked.jobs[0][1],W[mode]);
        assert.equal(booked.jobs[0][2],mara);
        assert.equal(booked.jobs[0][3],start+W.day*W.days);
        assert.deepEqual(booked.kitchenStock,starting.kitchenStock);
        assert.equal(booked.maraLocation,mode==='keep'?'Arlmere family manor':'Village');
        await useSection('Household');
        const gather=buttons('staff:gather');
        if(mode==='keep') {
            await act('staff:gather','Household');
            await stepTo(start+W.coverMinutes);
            const gathered=record(await snapshot());
            assert.equal(gathered.completed[toma]['home.staff.gather'],1);
            assert.deepEqual(gathered.tomaStock,starting.tomaStock.map((n,i)=>n+[2,3][i]));
        } else {
            assert.equal(await gather.isEnabled(),false);
            assert.match(await gather.locator('..').innerText(),/Toma is clearing the washhouse path/i);
            assert.ok(booked.jobs.some(j=>j[1]===W.cover&&j[2]===toma&&j[3]===start+W.coverMinutes));
            assert.deepEqual(booked.maraStock,starting.maraStock.map((n,i)=>n-[W.meat,W.logs][i]));
            await stepTo(start+W.coverMinutes);
            assert.equal((record(await snapshot())).completed[toma][W.cover],1);
        }
        await stepTo(start+W.day+60);
        const mid=await roundTrip();
        console.log(mode+' reloaded and imported on day two');
        assert.equal(mid.washhouse.term.mode,mode);
        assert.equal(mid.washhouse.term.result,null);
        assert.equal(mid.washhouse.condition.integrity,mode==='keep'?72:48);
        assert.equal(mid.owner,starting.owner);
        assert.deepEqual(mid.kitchenStock,starting.kitchenStock);
        await useSection('Washhouse');
        assert.match(await pathPanel().innerText(),/day 2 of 3/);
        assert.equal(await buttons('washhouse:wash').isEnabled(),true,await buttons('washhouse:wash').locator('..').innerText());
        await stepTo(start+2*W.day+1);
        await useSection('Washhouse');
        if(mode==='keep') {
            const before=record(await snapshot());
            await act('washhouse:wash');
            assert.ok((record(await snapshot())).jobs.some(j=>j[1]===W.wash&&j[2]==='player'));
            await stepTo(before.clock+W.washMinutes);
            assert.equal((record(await snapshot())).completed.player[W.wash],1);
        } else {
            assert.match(await pathPanel().innerText(),/Washhouse: closed/);
            assert.equal(await buttons('washhouse:wash').isEnabled(),false);
            assert.match(await buttons('washhouse:wash').locator('..').innerText(),/path has washed out/);
        }
        await stepTo(start+W.day*W.days);
        const end=await roundTrip();
        console.log(mode+' settled and transferred');
        assert.equal(end.washhouse.term.result,'done');
        assert.equal(end.maraWages,starting.maraWages+W.fee);
        assert.equal(end.completed[mara][W[mode]],1);
        assert.equal(end.owner,starting.owner);
        assert.equal(end.access,true);
        assert.equal(end.manorIntegrity,starting.manorIntegrity);
        assert.equal(end.jobs.length,0);
        assert.equal(end.maraLocation,'Village');
        assert.equal(end.washhouse.condition.integrity,mode==='keep'?96:24);
        assert.deepEqual(end.kitchenStock,starting.kitchenStock.map((n,i)=>n+(mode==='deliver'?[W.meat,W.logs][i]:0)));
        assert.deepEqual(end.maraStock,booked.maraStock);
        for(const size of [14,21]) {
            await textSize(size);
            for(const viewport of report.viewports) {
                await session.page.setViewportSize(viewport);
                await capture(`${mode}-${viewport.width}-${size}px`);
            }
        }
        await stepTo(end.clock+20);
        const repeat=record(await snapshot());
        assert.deepEqual(repeat.completed,end.completed);
        assert.deepEqual(repeat.kitchenStock,end.kitchenStock);
        assert.equal(repeat.maraWages,end.maraWages);
        report.paths[mode]={booked,mid,end};
    }
    assert.ok((await Promise.all(served)).every(hash=>hash===bundle));
    assert.equal(session.errors.filter(e=>e.kind==='pageerror').length,0,JSON.stringify(session.errors));
    report.status='passed';
} catch(error) {
    report.status='failed';report.failure=error.stack;report.errors=session.errors;
    if(session.page) {
        report.screen=(await session.page.locator('body').innerText().catch(()=>'' )).slice(-11000);
        await session.page.screenshot({path:join(out,'failure.png')}).catch(()=>{});
    }
    throw error;
} finally {
    await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');
    await session.close();
    await server.close();
}
