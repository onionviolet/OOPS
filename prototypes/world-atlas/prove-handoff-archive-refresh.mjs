// A normal server and browser over an isolated archive, with the real build held
// at its entry by a release file. The fixture supplies only collection receipts.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {launchChrome} from '../../scripts/perf/lib.mjs';
import {prepareHandoff,saveHandoff} from './reading-handoffs.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const scratchRoot=join(root,'.local');
mkdirSync(scratchRoot,{recursive:true});
const scratch=mkdtempSync(join(scratchRoot,'atlas-handoff-refresh-'));
const output=resolve(root,process.argv[2]||'docs/representations/evidence/atlas-handoff-refresh-2026-12-03');
const queue=join(scratch,'queue'),snapshot=join(scratch,'snapshot','snapshot.json');
const readerRoot=join(scratch,'readers'),collected=join(scratch,'collection.json'),started=join(scratch,'started');
const release=join(scratch,'release'),loader=join(scratch,'loader.mjs'),batch=join(scratch,'batch.mjs'),preload=join(scratch,'preload.mjs');
const label='Fixture delivery chart handoff';
const proposal=prepareHandoff({
    recordKey:'fixture',recordRoute:'#world/fixture/things/chart',fileLines:[[1,1]],contentHash:'isolated-chart',
    change:'Compare the grounded and unanswered chart.',check:'Use the ledger on one native route.'
},{key:'fixture',world:'fixture',prefix:'fixturec001',pass:'rules',kind:'rules',offset:0,inspected:true,contentHash:'isolated-chart',
    records:[{key:'fixture',label,type:'rule',href:'#world/fixture/things/chart',fileLines:[[1,1]],fileLocators:['Fixture line 1']}]});

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const calls=()=>existsSync(started)?readFileSync(started,'utf8').trim().split('\n').length:0;
async function waitForBuildCount(count) {
    const deadline=performance.now()+10000;
    while(calls()<count&&performance.now()<deadline)await delay(30);
    assert.equal(calls(),count,'Expected one archive build for this refresh.');
}

let server,browser,base;
const errors=[];
try {
    mkdirSync(readerRoot,{recursive:true});
    const id=await saveHandoff(queue,proposal),proposalPath=join(queue,id+'.json');
    const original=sha(readFileSync(proposalPath));
    writeFileSync(collected,'0');
    writeFileSync(batch,`
import {readFileSync} from 'node:fs';
export {batchCommands} from ${JSON.stringify(new URL('./batch-status.mjs',import.meta.url).href)};
export function readBatches(keys){
    const latest=Number(readFileSync(${JSON.stringify(collected)},'utf8'));
    return keys.map((key,i)=>({key,plans:0,estimated:0,submitted:0,collected:0,usdEstimate:0,passes:{},runs:[],
        latestCollectedAt:i===0?latest:0}));
}
`);
    writeFileSync(loader,`
import {pathToFileURL} from 'node:url';
export function resolve(specifier,context,nextResolve){
    if(specifier==='./batch-status.mjs'&&/\\/(serve|build)\\.mjs$/.test(context.parentURL))
        return {url:pathToFileURL(${JSON.stringify(batch)}).href,shortCircuit:true};
    return nextResolve(specifier,context);
}
`);
    writeFileSync(preload,`
import {appendFileSync,existsSync} from 'node:fs';
import {register} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {basename} from 'node:path';
import {pathToFileURL} from 'node:url';
register(pathToFileURL(${JSON.stringify(loader)}));
if(process.env.ATLAS_PROOF_HOLD==='1'&&basename(process.argv[1]??'')==='build.mjs'){
    appendFileSync(${JSON.stringify(started)},process.pid+'\\n');
    const deadline=performance.now()+30000;
    while(!existsSync(${JSON.stringify(release)})&&performance.now()<deadline)await delay(30);
    if(!existsSync(${JSON.stringify(release)}))throw Error('Proof did not release the archive build.');
}
`);
    const env={...process.env,ATLAS_PORT:'0',ATLAS_SNAPSHOT:snapshot,ATLAS_READER_ROOT:readerRoot,ATLAS_HANDOFFS:queue,
        ATLAS_REQUESTS:join(scratch,'requests.json'),ATLAS_PICKS:join(scratch,'picks.json'),
        NODE_OPTIONS:`--import=${pathToFileURL(preload).href}`};
    delete env.ATLAS_REBUILD;
    delete env.ATLAS_LOTM_CAST;
    delete env.ATLAS_PROOF_HOLD;
    execFileSync(process.execPath,['prototypes/world-atlas/build.mjs'],{cwd:root,env,stdio:'inherit',windowsHide:true});
    const older=JSON.parse(readFileSync(snapshot,'utf8'));
    assert.equal(older.latestCollectedAt,0);

    const collection=Date.now();
    writeFileSync(collected,String(collection));
    server=spawn(process.execPath,['prototypes/world-atlas/serve.mjs'],{
        cwd:root,env:{...env,ATLAS_PROOF_HOLD:'1'},stdio:['ignore','pipe','inherit'],windowsHide:true});
    base=await new Promise((resolve,reject)=>{
        server.once('error',reject);
        server.once('exit',code=>reject(Error('Atlas exited '+code)));
        server.stdout.setEncoding('utf8').on('data',value=>{
            const address=value.match(/http:\/\/127\.0\.0\.1:\d+/);
            if(address)resolve(address[0]);
        });
    });
    browser=await launchChrome();
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const archive=await browser.newPage({viewport:{width:1366,height:768}});
    for(const tab of [page,archive]){
        tab.setDefaultTimeout(12000);
        tab.on('pageerror',error=>errors.push(error.message));
    }
    const route='/#workbench/handoffs/'+id;
    const dataResponse=page.waitForResponse(response=>response.url()===base+'/data',{timeout:90000});
    let dataReady=false;
    const freshData=dataResponse.then(async response=>{dataReady=true;return response.json();});
    const began=performance.now();
    await page.goto(base+route,{waitUntil:'domcontentloaded'});
    await waitForBuildCount(1);
    const entry=page.locator('[data-handoff-id="'+id+'"]');
    await entry.getByRole('heading',{name:label,exact:true}).waitFor({timeout:5000});
    const handoffFromNavigationMs=Math.round(performance.now()-began);
    assert.equal(dataReady,false,'Archive data must still be blocked while the handoff renders.');
    assert.equal(await page.getByText('Loading world records…',{exact:true}).count(),0);
    await entry.getByText('Attach an implementation report',{exact:true}).click();
    const input=entry.getByLabel('Runtime consumer name',{exact:true});
    await input.fill('Keep my unsent handoff text');
    await input.focus();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    mkdirSync(output,{recursive:true});
    await page.screenshot({path:join(output,'handoff-during-refresh.png')});

    await archive.goto(base+'/#library/pipeline',{waitUntil:'domcontentloaded'});
    await archive.getByText('Loading world records…',{exact:true}).waitFor();
    let postFinished=false;
    const post=fetch(base+'/refresh',{method:'POST',headers:{'Content-Type':'application/json'}})
        .then(response=>{postFinished=true;return response;});
    // A second snapshot consumer and an explicit request have arrived by this
    // point. The child remains gated so both must join the in-flight build.
    await delay(150);
    assert.equal(calls(),1);
    assert.equal(postFinished,false);
    assert.equal(dataReady,false);
    writeFileSync(release,'');
    const fresh=await freshData;
    assert.equal((await post).status,204);
    assert.equal(fresh.latestCollectedAt,collection);
    assert.notEqual(fresh.snapshot.builtAt,older.builtAt);
    assert.equal(JSON.parse(readFileSync(snapshot,'utf8')).builtAt,fresh.snapshot.builtAt);
    await archive.getByText(/^World counts by stage/).waitFor();
    assert.equal(calls(),1);

    await page.locator('#atlas-snapshot summary').waitFor();
    assert.equal(await input.inputValue(),'Keep my unsent handoff text');
    assert.equal(await input.evaluate(node=>node===document.activeElement),true);
    assert.equal(page.url(),base+route);

    // The header control performs a deliberate refresh even with a fresh
    // snapshot. Reload uses that snapshot without spawning another build.
    rmSync(release);
    await page.locator('#atlas-snapshot summary').click();
    await page.getByRole('button',{name:'Refresh Atlas',exact:true}).click();
    await waitForBuildCount(2);
    assert.equal(await page.getByText('Refreshing…',{exact:true}).isVisible(),true);
    const reloaded=page.waitForEvent('domcontentloaded',{timeout:90000});
    writeFileSync(release,'');
    await reloaded;
    await entry.getByRole('heading',{name:label,exact:true}).waitFor();
    await page.locator('#atlas-snapshot summary').waitFor();
    const settled=await(await fetch(base+'/data')).json();
    assert.notEqual(settled.snapshot.builtAt,fresh.snapshot.builtAt);
    assert.equal(settled.latestCollectedAt,collection);
    assert.equal(calls(),2);
    assert.equal(sha(readFileSync(proposalPath)),original);
    assert.deepEqual(errors,[]);
    const result={scope:'Normal Atlas UI and HTTP server over an isolated handoff and archive. The fixture controls collection timestamps and gates the real build.',
        route,viewports:['1920x1080','1366x768'],handoffFromNavigationMs,builds:{automaticWithConcurrentRefresh:1,manual:1},
        archive:{before:older.builtAt,automatic:fresh.snapshot.builtAt,manual:settled.snapshot.builtAt},proposalUnchanged:true,
        keptTypedInputAndFocus:true,pageErrors:errors,indexSha256:sha(readFileSync(join(root,'prototypes/world-atlas/index.html')))};
    writeFileSync(join(output,'proof.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
}finally{
    await browser?.close();
    if(server?.exitCode===null&&server.signalCode===null){
        writeFileSync(release,'');
        const exited=once(server,'exit');server.kill();await exited;
    }
    rmSync(scratch,{recursive:true,force:true});
}
