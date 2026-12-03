import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {enterCapability,exportGameFile,importCapabilityFile} from '../scripts/playtest/capability_files.mjs';

const build = resolve(process.argv[2] ?? '.local/canal-handover/game');
const out = resolve(process.argv[3] ?? '.local/canal-handover/proof');
await mkdir(out,{recursive:true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(build,'dist/bundle.js')));
const origins = await Promise.all([serve(build),serve(build)]);
const sessions = [], served = [], transfers = [];
const run = 'canal_continuity';
const snapshot = s => s.page.evaluate(() => simulationTestHooks.snapshot());
const world = async s => (await snapshot(s)).capabilityRuns?.runs[run]?.world;
const panel = s => s.page.locator('#capability_runs_view');
const control = (s,id) => panel(s).locator(`[data-capability-action="${id}"]`);
const click = (s,id) => control(s,id).click();
const text = s => panel(s).locator('.action-legibility').innerText();
const promises = w => w.holders.dry_seal_pledge.state['canal.pledge'].debts.rows;
const party = (w,id) => w.holders[id].properties.canal_holder;
const notes = w => w.holders.neri.state['n.knowledge']?.records;
const count = (w,who,stock) => w.holders[who].quantities['stock:canal_'+stock] ?? 0;
const controller = w => w.holders.mina.properties.mind_controller;

async function start(origin) {
    const s = await new Session({url:origin.url+'?test_hooks=1',seed:31,wall:Date.UTC(2026,11,3,18),
        opTimeout:65000, hooks:{beforeOpen:context=>context.on('response',response=>{
            if(new URL(response.url()).pathname==='/dist/bundle.js') served.push(response.body().then(hash));
        })}}).start();
    sessions.push(s);
    await s.open();
    s.page.on('dialog', dialog=>dialog.accept());
    return s;
}
async function persist(s,name) {
    const expected = await world(s);
    await s.page.locator('#save_button').click();
    await s.page.reload();
    await enterCapability(s,run);
    assert.deepEqual(await world(s),expected,name+' same-origin reload');
    const bytes = await exportGameFile(s);
    const next = await start(origins.find(origin=>!s.url.startsWith(origin.url)));
    assert.equal(await world(next),undefined);
    await importCapabilityFile(next,bytes,run);
    assert.deepEqual(await world(next),expected,name+' literal fresh-origin import');
    transfers.push({name,clock:expected.clock,fileSha256:hash(bytes),freshOrigin:true});
    await s.close();
    console.log('Save, reload and literal fresh-origin import:',name);
    return next;
}
async function capture(s,width,height,size,name) {
    await s.page.setViewportSize({width,height});
    await s.page.locator(`[data-text-size-preset="${size}"]`).evaluate(preset=>preset.click());
    await panel(s).getByText(/Mina holds 0 · Neri has redeemed 1/).scrollIntoViewIfNeeded();
    const metrics = await panel(s).locator('.action-legibility').evaluate(node=>({
        font:parseFloat(getComputedStyle(node).fontSize),overflow:node.scrollWidth>node.clientWidth+2,
    }));
    assert.deepEqual(metrics,{font:size,overflow:false});
    await s.page.screenshot({path:join(out,name)});
    return {width,height,size};
}

try {
    let s = await start(origins[0]);
    const base = await snapshot(s);
    assert.equal(base.expansion.actors.player.worldId,'base.frontier');
    await enterCapability(s,run);
    await click(s,'begin');
    await click(s,'sign');
    await click(s,'relay');
    const before = await world(s);
    assert.equal(controller(before),'rell');
    assert.equal(count(before,'mina','dispatch_ticket'),1);
    assert.equal(count(before,'neri','dispatch_ticket'),0);
    assert.equal(count(before,'dry_seal_pledge','coin'),4);
    assert.equal(promises(before).length,0);
    const branch = await exportGameFile(s);

    await click(s,'use_mina_ticket');
    const used = await world(s);
    assert.equal(controller(used),'rell');
    assert.equal(count(used,'mina','dispatch_ticket'),0);
    assert.equal(count(used,'neri','dispatch_ticket'),1);
    assert.equal(party(used,'etta_medicine'),'etta');
    assert.equal(party(used,'rell_copper_lantern'),'rell');
    assert.deepEqual(promises(used).map(({id,debtor,creditor,source,amount})=>({id,debtor,creditor,source,amount})),
        [{id:'canal.dispatch_promise',debtor:'rell',creditor:'etta',source:'mina',amount:1}]);
    assert.equal(notes(used)['canal.dispatch_promise'].source.by,'neri');
    assert.equal(await control(s,'pay_promise').count(),0);
    assert.match(await text(s),/You sign in your own name/);
    s = await persist(s,'spent-and-signed-during-the-lease');

    await click(s,'return');
    const returned = await world(s);
    assert.equal(controller(returned),undefined);
    assert.equal(returned.holders.mina.properties.canal_owner,'mina');
    assert.equal(count(returned,'mina','dispatch_ticket'),0);
    assert.equal(count(returned,'neri','dispatch_ticket'),1);
    assert.deepEqual(promises(returned),promises(used));
    assert.equal(count(returned,'etta','coin'),0);
    assert.match(await text(s),/Mina has control again/);
    await click(s,'close');
    const closed = await world(s);
    assert.equal(count(closed,'rell','coin'),6);
    assert.equal(count(closed,'dry_seal_pledge','coin'),0);
    assert.equal(party(closed,'blue_ferry_seal'),'etta');
    assert.deepEqual(promises(closed),promises(used));
    s = await persist(s,'body-returned-pledge-closed-promise-open');
    const sizes = [];
    for(const [width,height,size] of [[1920,1080,14],[1536,864,14],[1536,864,21]]) {
        sizes.push(await capture(s,width,height,size,`returned-${width}-${size}.jpg`));
    }

    await click(s,'pay_promise');
    const paid = await world(s);
    assert.equal(count(paid,'rell','coin'),5);
    assert.equal(count(paid,'etta','coin'),1);
    assert.equal(count(paid,'mina','dispatch_ticket'),0);
    assert.equal(count(paid,'neri','dispatch_ticket'),1);
    assert.equal(promises(paid).length,0);
    assert.equal(await control(s,'pay_promise').count(),0);
    assert.match(await text(s),/Rell paid Etta one coin/);
    s = await persist(s,'paid-in-rells-own-body');
    await capture(s,1920,1080,14,'paid-1920.jpg');
    const finalSave = await snapshot(s);
    assert.equal(finalSave.expansion.actors.player.worldId,base.expansion.actors.player.worldId);
    assert.deepEqual(finalSave.inventories.person.main_character,base.inventories.person.main_character);

    const comparison = await start(origins[0]);
    await importCapabilityFile(comparison,branch,run);
    assert.deepEqual(await world(comparison),before);
    await click(comparison,'ask');
    await click(comparison,'crank');
    await click(comparison,'close');
    const oldRoute = await world(comparison);
    assert.equal(count(oldRoute,'mina','dispatch_ticket'),1);
    assert.equal(count(oldRoute,'etta','coin'),0);
    assert.equal(promises(oldRoute).length,0);
    assert.equal(party(oldRoute,'etta_medicine'),'etta');
    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    const errors = sessions.flatMap(session=>session.errors.filter(row=>row.kind==='pageerror'));
    assert.deepEqual(errors,[]);
    const proof = {bundleSha256,route:'Fresh Village → Capability runs → Canal station · Borrowed hands',
        authored:true,sizes,transfers,errors,supplier:'mina',controller:'rell',returnedBodyOwner:'mina',beneficiary:'etta',witness:'neri',
        ticket:{before:1,afterReturn:0,redeemedAtDesk:1,originalHandwheelRoute:1},
        promise:{signedAt:promises(used)[0].since,remainedAfterReturnAndPledgeClose:true,paymentFromRell:1,paymentToEtta:1,settledOnce:true}};
    await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log('Mina recovered her body with the stock spent. Rell’s separate promise settled once.');
} finally {
    await Promise.allSettled(sessions.map(s=>s.close()));
    await Promise.allSettled(origins.map(origin=>origin.close()));
}
