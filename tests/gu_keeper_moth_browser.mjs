// Play from the public keeper seat. All continuations use the same exported visit.
// Clock stepping advances the normal simulation. No inventory, knowledge or relationship is injected.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';
import {keeperCooperationView,mothClue} from '../src/gu_keeper_cooperation.js';

const build=resolve(process.argv[2]),out=resolve(process.argv[3]);
await mkdir(out,{recursive:true});
const browser=await launchChrome(),server=await serve(build),errors=[],runs=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
const bundleSha256=hash(await readFile(join(build,'dist/bundle.js')));
const key='book.ri.keeper.',play='#loading_screen_play_button',chooser='#launch_life_choice';
const note='[data-gu="visit-note"]';
const action=(p,op)=>p.locator('[data-structured-action="'+key+op+'"]');
const extension=(p,op)=>p.locator('[data-structured-extension="'+key+op+'"]');
const step=(p,n)=>p.evaluate(n=>advanceTicks(n,{render:true}),n);
const panel=async p=>p.getByRole('combobox',{name:'Other known panels'}).selectOption('beginning');
const pause=async p=>{
    await p.waitForFunction(()=>!!window.simulationTestHooks);
    await p.evaluate(()=>simulationTestHooks.pause());
};
async function open(width,file){
    const p=await browser.newPage({viewport:{width,height:width===1366?768:1080},acceptDownloads:true});
    p.setDefaultTimeout(25000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',d=>d.accept());
    const response=p.waitForResponse(r=>new URL(r.url()).pathname==='/dist/bundle.js');
    await p.goto(server.url+'?test_hooks=1');
    assert.equal(hash(await (await response).body()),bundleSha256);
    await pause(p);
    if(file){
        await Promise.all([p.waitForEvent('domcontentloaded'),p.locator('#saved_file_input').setInputFiles(file)]);
        await pause(p);
        assert.equal(await p.locator(chooser).count(),0);
    }else{
        await p.locator(chooser+' summary').click();
        await p.locator(chooser).getByRole('combobox',{name:'Starting life'}).selectOption('book.ri.keeper');
    }
    if(await p.locator(play).isVisible())await p.locator(play).click();
    await panel(p);
    return p;
}
async function state(p){
    const s=await p.evaluate(()=>simulationTestHooks.snapshot());
    assert.equal(s.content_packs.structured.startId,key+'start');
    const v=keeperCooperationView(s.expansion);
    const petals=s.inventories.person.main_character[JSON.stringify({id:key+'petals'})]?.count??0;
    const clue=s.expansion.simulation.knowledge.player[mothClue];
    return {minute:s.expansion.clock,petals,desk:v.withSteward?'steward':'keeper',fed:v.fed,
        response:v.response?.result,visitor:v.response?.actor==='player'?'keeper':'steward',
        lesson:v.future?.status||'none',borrowed:v.future?.remaining??0,glow:v.lightRemaining,
        readAt:clue?.at??null,gathered:v.gathered};
}
async function save(p,name){
    const before=await state(p);
    await p.locator('#save_button').click();await p.reload();await pause(p);
    if(await p.locator(play).isVisible())await p.locator(play).click();
    assert.deepEqual(await state(p),before);
    const file=join(out,name+'.txt');
    const download=p.waitForEvent('download');
    await p.locator('#save_to_file_button').click();await (await download).saveAs(file);
    return {file,sha:hash(await readFile(file)),before};
}
async function seen(p,name,pattern){
    const text=p.locator(note);
    await text.filter({hasText:pattern}).waitFor();
    await text.scrollIntoViewIfNeeded();
    const rect=await text.boundingBox();
    assert.ok(rect&&rect.width>120&&rect.x>=0&&rect.x+rect.width<=p.viewportSize().width);
    await p.screenshot({path:join(out,name+'.png')});
}
const now=(p,op)=>action(p,'insight_moth.'+op).click();
const later=(p,op)=>action(p,'future_moth.'+op).click();
try{
    const start=await open(1366);
    await extension(start,'insight_moth').click();
    for(const op of ['meet','leave','feed','steward_asks'])await now(start,op);
    await seen(start,'quiet',/stayed dark/);
    const base=await save(start,'quiet');
    assert.equal(base.before.petals,6);assert.equal(base.before.response,'quiet');
    assert.ok(base.before.fed&&base.before.readAt===null);
    await start.close();
    for(const [branch,width] of [['taught',1366],['interrupted',1920],['remembered',1366]]){
        console.log(branch);
        const p=await open(width,base.file);
        assert.deepEqual(await state(p),base.before);
        const points=[base.before];
        const capture=async()=>points.push(await state(p));
        await extension(p,'future_moth').click();await later(p,'pledge');await later(p,'reach');
        await seen(p,branch+'-borrow',/future moth/);await capture();
        if(branch==='remembered'){
            await step(p,9);await now(p,'study');
            await seen(p,'clue',/traced the path/);
        }
        if(branch!=='taught')await later(p,'cancel');
        await step(p,branch==='remembered'?11:20);
        if(branch==='taught'){
            await seen(p,'ready',/lesson now/);
            await later(p,'teach');
        }
        await now(p,'steward_asks');await capture();
        const last=points.at(-1);
        assert.equal(last.minute,20);assert.equal(last.petals,4);assert.equal(last.borrowed,0);
        assert.equal(last.response,branch==='taught'?'lit':'quiet');
        assert.equal(last.readAt,branch==='remembered'?9:null);
        if(branch==='interrupted'){
            assert.equal(await action(p,'insight_moth.study').isEnabled(),false);
            await seen(p,'interrupted',/stayed dark/);await now(p,'ask');
        }
        if(branch!=='remembered'){
            await seen(p,branch+'-light',branch==='taught'?/glows for the steward/:/glows for you/);
            await now(p,'study');
        }
        await capture();
        const known=await save(p,branch);await p.close();
        const resumed=await open(width,known.file);assert.deepEqual(await state(resumed),known.before);
        await step(resumed,30);
        await seen(resumed,branch+'-return',/traced the path/);
        await now(resumed,'gather');await step(resumed,20);
        const end=await state(resumed);
        assert.ok(end.gathered&&end.glow===0&&end.petals===8&&end.minute===70);
        points.push(end);
        runs.push({branch,width,points,exportSha256:known.sha,reload:true,fileImport:true});
        await resumed.close();
    }
    assert.deepEqual(errors,[]);
    const proof={schema:'gu-keeper-moth/1',bundleSha256,inputSha256:base.sha,runs,errors};
    await writeFile(join(out,'result.json'),JSON.stringify(proof,null,2)+'\n');
    console.log('PASS',bundleSha256);
}finally{
    await browser.close();await server.close();
}
