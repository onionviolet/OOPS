import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {enterCapability, exportGameFile, importCapabilityFile} from '../scripts/playtest/capability_files.mjs';

const build = resolve(process.argv[2] || '.local/hc1-proof/game');
const output = resolve(process.argv[3] || '.local/hc1-proof/receipt');
await mkdir(output,{recursive:true});
const hash = value => createHash('sha256').update(value).digest('hex');
const bundleSha256 = hash(await readFile(join(build,'dist/bundle.js')));
const hosts = await Promise.all([serve(build),serve(build),serve(build)]);
const sessions = [];
const seat = 'room_support';
const key = 'stock:bench_coin';
const fact = 'gaugerun.overrun';
const entry = session => enterCapability(session, seat);
const button = (session,id) => session.page.locator(`[data-capability-action="${id}"]`);
const press = (session,id) => button(session,id).click();
const panel = session => session.page.locator('#capability_runs_view');
const run = session => session.page.evaluate(id => simulationTestHooks.snapshot().capabilityRuns?.runs[id],seat);
const clock = snapshot => snapshot.world.clock;
const holder = (snapshot,id) => snapshot.world.holders[id];
const memory = (snapshot,id) => holder(snapshot,id).state['n.knowledge']?.records[fact];
const progress = snapshot => holder(snapshot,'gauge_box').state['gaugerun.progress'];
const gauge = snapshot => holder(snapshot,'gauge').properties.gauge_setting;
const latch = snapshot => holder(snapshot,'service_latch').properties.service_latch_position;
const balances = snapshot => [holder(snapshot,'tess').quantities[key],holder(snapshot,'gauge_box').quantities[key]];
async function open(host) {
    const session = new Session({url:host.url+'?test_hooks=1',wall:Date.UTC(2026,11,3,14),seed:25,opTimeout:15000});
    sessions.push(session);
    await session.start();
    await session.open();
    session.page.on('dialog',dialog=>dialog.accept());
    return session;
}
async function saveAndReload(session, expected) {
    await session.page.locator('#save_button').click();
    await session.page.reload({waitUntil:'domcontentloaded'});
    await entry(session);
    assert.deepEqual(await run(session),expected);
}
async function transfer(from, to, expected) {
    const file = await exportGameFile(from);
    assert.match(file.toString(),/^YAIR-UTF8-1:/);
    await importCapabilityFile(to,file,seat);
    assert.deepEqual(await run(to),expected);
    return {bytes:file.length, sha256:hash(file)};
}
async function capture(session, name, scope=panel(session)) {
    await scope.scrollIntoViewIfNeeded();
    await session.page.screenshot({path:join(output,name+'.jpg'),quality:86});
}
try {
    const first = await open(hosts[0]);
    await entry(first);
    assert.equal(await run(first),undefined);
    await press(first,'begin');
    const fresh = await run(first);
    assert.deepEqual(balances(fresh),[4,0]);
    assert.equal(memory(fresh,'tess'),undefined);
    await press(first,'mark');
    await press(first,'turn');
    const jammed = await run(first);
    assert.equal(gauge(jammed),'Jammed');
    assert.equal(latch(jammed),'Caught partway');
    assert.equal(await button(first,'reset').isDisabled(),true);
    assert.match(await panel(first).innerText(),/The landing box needs one bench coin/);
    assert.equal(await button(first,'fit').count(),0);
    await capture(first,'refused-unpaid');
    await press(first,'pay');
    assert.equal(await button(first,'pay').count(),0);
    const paid = await run(first);
    assert.deepEqual(balances(paid),[3,1]);
    assert.equal(holder(paid,'tess').place,'gauge_landing');
    assert.equal(holder(paid,'gauge').place,'gauge_room');
    assert.deepEqual(memory(paid,'tess').source,{kind:'observation',by:'tess',at:3});
    assert.deepEqual(memory(paid,'tess'),memory(jammed,'tess'));
    assert.equal(memory(paid,'gauge_worker'),undefined);
    await saveAndReload(first,paid);

    const second = await open(hosts[1]);
    const paidFile = await transfer(first,second,paid);
    await press(second,'reset');
    assert.match(await panel(second).innerText(),/Her coin is still in the box/);
    const returned = await run(second);
    assert.deepEqual([gauge(returned),latch(returned)],['Ready','Closed']);
    assert.deepEqual(holder(returned,'tess'),holder(paid,'tess'));
    assert.deepEqual(balances(returned),[3,1]);
    assert.equal(clock(returned),clock(paid)+1);
    assert.deepEqual(progress(returned).report,{at:4,from:0,
        paths:['holders/gauge/properties/gauge_setting','holders/service_latch/properties/service_latch_position'],outside:'outside'});
    assert.equal(await button(second,'pay').count(),0);
    assert.equal(await button(second,'reset').count(),0);
    assert.equal(await button(second,'fit').count(),0);
    await capture(second,'room-returned');
    await saveAndReload(second,returned);
    await press(second,'ask');
    const advised = await run(second);
    assert.equal(memory(advised,'gauge_worker').believed.value,'chalk line');
    assert.equal(memory(advised,'gauge_worker').source.by,'tess');
    assert.equal(memory(advised,'gauge_worker').source.kind,'instruction');
    assert.match(await panel(second).innerText(),/Clamp the brass stop there/);
    await press(second,'fit');
    await press(second,'turn');
    const finished = await run(second);
    assert.deepEqual([gauge(finished),latch(finished)],['Reading taken','Open']);
    assert.equal(holder(finished,'brass_stop').properties.brass_stop_fixed,true);
    assert.deepEqual(holder(finished,'tess').ledger[key],{'gaugerun.pay':-1});
    assert.deepEqual(holder(finished,'gauge_box').ledger[key],{'gaugerun.pay':1});
    assert.deepEqual(balances(finished),[3,1]);
    await saveAndReload(second,finished);

    const third = await open(hosts[2]);
    const completedFile = await transfer(second,third,finished);
    await third.page.setViewportSize({width:1536,height:864});
    await third.page.locator('[data-text-size-preset="21"]').evaluate(control => control.click());
    await third.page.waitForFunction(() => getComputedStyle(document.querySelector('#capability_runs_view')).fontSize === '21px');
    assert.match(await panel(third).innerText(),/the service latch lifts/);
    assert.equal(await button(third,'turn').count(),0);
    await capture(third,'reading-taken-1536-21px',panel(third).locator('.action-legibility__notice'));
    const pageErrors = sessions.flatMap(session=>session.errors.filter(e=>e.kind==='pageerror'));
    assert.deepEqual(pageErrors,[]);
    const proof = {status:'Played',bundleSha256, entry:'Fresh Village → Capability runs → Gauge room · Tess on the landing',
        host:'Native game bundle in headless desktop Chrome', clocks:{jammed:clock(jammed),paid:clock(paid),
            returned:clock(returned),finished:clock(finished)}, unpaidRefused:true,
        coinBalances:{before:balances(fresh),paid:balances(paid),returned:balances(returned),finished:balances(finished)},
        paymentLedger:{tess:holder(finished,'tess').ledger[key],box:holder(finished,'gauge_box').ledger[key]},
        retainedObservation:memory(returned,'tess'), scope:progress(returned).report,
        finalInstruction:memory(finished,'gauge_worker'), finalResult:{gauge:gauge(finished),latch:latch(finished)},
        saveReload:['paid','returned','finished'],nativeDownloadsAndImports:{paid:paidFile,completed:completedFile},pageErrors};
    await writeFile(join(output,'proof.json'), JSON.stringify(proof,null,2)+'\n');
    console.log(JSON.stringify(proof));
} finally {
    for (const session of sessions) await session.close();
    for (const host of hosts) await host.close();
}
