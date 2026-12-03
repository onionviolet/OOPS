import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] ?? '.local/canal-continuity/game');
const out = resolve(process.argv[3] ?? '.local/canal-continuity/proof');
await mkdir(out,{recursive:true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(build,'dist/bundle.js')));
const origins = await Promise.all([serve(build),serve(build)]);
const sessions = [], served = [], transfers = [];
const snap = session => session.page.evaluate(() => simulationTestHooks.snapshot());
const record = async session => (await snap(session)).capabilityRuns?.runs.canal_continuity;
const panel = session => session.page.locator('#capability_runs_view');
const button = (s,id) => panel(s).locator(`[data-capability-action="${id}"]`);
const text = s => panel(s).locator('.action-legibility').innerText();
const press = (s,id) => button(s,id).click();
const body = (record,id) => record.world.holders[id];
const holder = (record,id) => body(record,id).properties.canal_holder;
const coin = (record,id) => body(record,id).quantities['stock:canal_coin'];
const flame = (record,id) => body(record,id).state['canal.powers']?.['canal.signal_flame'];
const controller = record => body(record,'mina').properties.mind_controller;
const read = (record,id,key) => body(record,id).state['n.knowledge']?.records?.[key];

async function start(origin) {
    const s = await new Session({url:origin.url+'?test_hooks=1',seed:47,wall:Date.UTC(2026,11,3,17),
        opTimeout:60000,hooks:{beforeOpen: context => context.on('response', response => {
            if(new URL(response.url()).pathname === '/dist/bundle.js') served.push(response.body().then(hash));
        })}}).start();
    sessions.push(s);
    await s.open();
    s.page.on('dialog',dialog => dialog.accept());
    return s;
}
async function enter(s) {
    await s.page.waitForFunction(() => !!window.simulationTestHooks && (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility === 'hidden'));
    await s.page.evaluate(() => simulationTestHooks.pause());
    const play = s.page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click({force:true});
    if(!await panel(s).isVisible()) {
        await openPanel(s.page,'capability-runs');
        if(!await panel(s).isVisible()) await s.page.locator('#capability_runs_open').click();
    }
    await panel(s).locator('[data-capability-run=canal_continuity]').click();
}
async function importFile(s,bytes) {
    const nav = s.page.waitForEvent('domcontentloaded');
    await s.page.locator('#saved_file_input').setInputFiles({name:'canal.txt',mimeType:'text/plain',buffer:bytes});
    await nav;
    await enter(s);
}
async function persist(s,name) {
    const expected = await record(s);
    await s.page.locator('#save_button').click();
    await s.page.reload();
    await enter(s);
    assert.deepEqual(await record(s),expected);
    const downloading = s.page.waitForEvent('download');
    await s.page.locator('#save_to_file_button').click();
    const bytes = await readFile(await (await downloading).path());
    const next = await start(origins.find(origin => !s.url.startsWith(origin.url)));
    assert.equal(await record(next),undefined);
    await importFile(next,bytes);
    assert.deepEqual(await record(next),expected);
    transfers.push({name,clock:expected.world.clock,fileSha256:hash(bytes),reloaded:true,freshOrigin:true});
    await s.close();
    console.log('Save, reload and literal fresh-origin import:',name);
    return {next,bytes};
}
async function layout(s,width,height,size,file,anchor = '.action-legibility__notice') {
    await s.page.setViewportSize({width,height});
    await s.page.locator(`[data-text-size-preset="${size}"]`).evaluate(preset => preset.click());
    await panel(s).locator(anchor).scrollIntoViewIfNeeded();
    const metrics = await panel(s).locator('.action-legibility').evaluate(node => ({
        font:parseFloat(getComputedStyle(node).fontSize),overflow:node.scrollWidth > node.clientWidth+1,
    }));
    assert.deepEqual(metrics,{font:size,overflow:false});
    await s.page.screenshot({path:join(out,file)});
    return {width,height,size};
}

try {
    let s = await start(origins[0]);
    const original = await snap(s);
    assert.equal(original.expansion.actors.player.worldId,'base.frontier');
    await enter(s);
    await press(s,'begin');
    await press(s,'sign');
    await press(s,'relay');
    const relayed = await record(s);
    assert.equal(controller(relayed),'rell');
    assert.equal(body(relayed,'mina').properties.canal_owner,'mina');
    assert.equal(holder(relayed,'rell_copper_lantern'),'rell');
    assert.equal(holder(relayed,'blue_ferry_seal'),'rell');
    assert.equal(coin(relayed,'dry_seal_pledge'),4);
    assert.ok(read(relayed,'mina','canal.handwheel'));
    assert.equal(read(relayed,'rell','canal.handwheel'),undefined);
    assert.equal(read(relayed,'mina','canal.destination'),undefined);
    assert.equal(await button(s,'crank').count(),0);
    await press(s,'copy');
    const copied = await persist(s,'relay-and-copy');
    s = copied.next;
    assert.equal(flame(await record(s),'mina').taken.from,'neri');
    assert.equal(flame(await record(s),'neri').owned,true);

    await press(s,'ground');
    assert.ok(await button(s,'signal').isDisabled());
    const blocked = await record(s);
    assert.equal(controller(blocked),'rell');
    assert.equal(flame(blocked,'neri').suppressed,undefined);
    assert.match(await text(s),/holding this power shut/);
    await press(s,'ask');
    await press(s,'wait');
    const expired = await record(s);
    assert.equal(flame(expired,'mina'),undefined);
    assert.equal(flame(expired,'neri').owned,true);
    assert.equal(controller(expired),'rell');
    assert.equal(read(expired,'rell','canal.handwheel').source.by,'mina');
    assert.match(await text(s),/copied signal flame has expired/);
    const viewports = [];
    for(const [width,height,size] of [[1920,1080,14],[1536,864,14],[1536,864,21]]) {
        viewports.push(await layout(s,width,height,size,`expired-${width}-${size}.jpg`));
    }
    await press(s,'crank');
    await press(s,'close');
    const clean = (await persist(s,'dry-delivery')).next;
    const cleanSave = await record(clean);
    assert.equal(coin(cleanSave,'rell'),6);
    assert.equal(coin(cleanSave,'etta'),0);
    assert.equal(coin(cleanSave,'dry_seal_pledge'),0);
    assert.equal(holder(cleanSave,'blue_ferry_seal'),'etta');
    assert.equal(holder(cleanSave,'etta_medicine'),'etta');
    assert.equal(read(cleanSave,'neri','canal.seal_crossing'),undefined);
    assert.equal(read(cleanSave,'rell','canal.handwheel').source.by,'mina');

    const signal = await start(origins[0]);
    await importFile(signal,copied.bytes);
    await press(signal,'signal');
    assert.equal(holder(await record(signal),'etta_medicine'),'etta');
    assert.match(await text(signal),/copied flame opens the chute/);
    await signal.close();

    let breach = await start(origins[1]);
    await importFile(breach,copied.bytes);
    await press(breach,'handover');
    await press(breach,'wet');
    await press(breach,'return');
    const owing = await record(breach);
    assert.equal(controller(owing),undefined);
    assert.equal(flame(owing,'mina').owned,true);
    assert.equal(holder(owing,'blue_ferry_seal'),'mina');
    assert.equal(holder(owing,'rell_copper_lantern'),'rell');
    assert.equal(body(owing,'ivo').place,'canal.upstream');
    assert.equal(read(owing,'neri','canal.seal_crossing').source.by,'neri');
    assert.match(await text(breach),/Rell owes Etta 2 coins/);
    breach = (await persist(breach,'witnessed-claim')).next;
    await layout(breach,1920,1080,14,'witnessed-1920.jpg');

    await press(breach,'settle');
    breach = (await persist(breach,'settled-claim')).next;
    const settled = await record(breach);
    assert.equal(coin(settled,'rell'),4);
    assert.equal(coin(settled,'etta'),2);
    assert.equal(coin(settled,'dry_seal_pledge'),0);
    assert.equal(holder(settled,'blue_ferry_seal'),'etta');
    assert.equal(holder(settled,'rell_copper_lantern'),'rell');
    assert.equal(holder(settled,'etta_medicine'),'etta');
    assert.equal(body(settled,'ivo').place,'canal.upstream');
    assert.equal(await button(breach,'settle').count(),0);
    assert.equal(body(settled,'dry_seal_pledge').state['canal.pledge'].debts.rows.length,0);
    assert.match(await text(breach),/Neri takes the exact blue seal back/);
    await layout(breach,1920,1080,14,'settled-1920.jpg');
    const final = await snap(breach);
    assert.equal(final.expansion.actors.player.worldId,original.expansion.actors.player.worldId);
    assert.deepEqual(final.inventories.person.main_character,original.inventories.person.main_character);
    assert.deepEqual([...new Set(await Promise.all(served))],[bundleSha256]);
    const errors = sessions.flatMap(s => s.errors.filter(row => row.kind === 'pageerror'));
    assert.deepEqual(errors,[]);
    const proof = {bundleSha256, route:'Fresh Village → Capability runs → Canal station · Borrowed hands',
        authored:true, viewports, transfers, errors,
        control:{borrower:'rell',body:'mina',bodyOwner:'mina',copperLanternHolder:'rell',knowledgeTaughtBy:'mina'},
        power:{original:'neri',copy:'mina',suppressedAt:blocked.world.clock,expiredAt:expired.world.clock,controllerStillRell:true,liveCopyDelivered:true},
        dry:{parcel:'etta_medicine',seal:'blue_ferry_seal',recipient:'etta',settledWithoutDebt:true,coinsRell:6,coinsEtta:0},
        breach:{seal:'blue_ferry_seal',debtor:'rell',beneficiary:'etta',witness:'neri',deputy:'neri',ordinaryKeeper:'ivo',
            ordinaryKeeperPlace:'canal.upstream',storedClaim:2,finalSealHolder:'etta',coinsRell:4,coinsEtta:2,escrow:0}};
    await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');
    console.log('Copied and grounded the flame, played both dry routes and settled the witnessed breach.');
} finally {
    await Promise.allSettled(sessions.map(s => s.close()));
    await Promise.allSettled(origins.map(origin => origin.close()));
}
