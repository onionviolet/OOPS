import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {openPanel} from '../scripts/fixture_browser.cjs';

const root = resolve(process.argv[2] || '.local/nc19/game');
const out = resolve(process.argv[3] || '.local/nc19/proof');
await mkdir(out,{recursive:true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(root,'dist/bundle.js')));
const host = await serve(root);
const sibling = await serve(root);
const sessions = [];
async function open(url) {
    const session = new Session({url:url+'?test_hooks=1',wall:Date.UTC(2026,11,3,14),seed:25,opTimeout:15000});
    sessions.push(session);
    await session.start();
    await session.open();
    session.page.on('dialog',d=>d.accept());
    return session;
}
async function enter(session) {
    const p = session.page;
    await p.waitForFunction(()=>!!window.simulationTestHooks);
    await p.evaluate(()=>simulationTestHooks.pause());
    const play = p.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force:true});
    await openPanel(p,'capability-runs');
    await p.locator('[data-capability-run=rezero_stall]').click();
    await p.locator('#capability_runs_view').waitFor({state:'visible'});
}
const button = (s,id) => s.page.locator('[data-capability-action="'+id+'"]');
const press = (s,id) => button(s,id).click();
const panel = s => s.page.locator('#capability_runs_view');
async function exportFile(s) {
    const download=s.page.waitForEvent('download');
    await s.page.locator('#save_to_file_button').click();
    const chunks=[];
    for await (const chunk of await (await download).createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks);
}
async function importFile(s,buffer) {
    const loaded=s.page.waitForEvent('domcontentloaded');
    await s.page.locator('#saved_file_input').setInputFiles({name:'yard.txt',mimeType:'text/plain',buffer});
    await loaded;
    await enter(s);
}
try {
    const first = await open(host.url);
    await enter(first);
    await press(first,'begin');
    await press(first,'date');
    await press(first,'alley');
    await first.page.locator('#save_button').click();
    await first.page.reload();
    await enter(first);
    assert.match(await panel(first).innerText(), /Side street/);
    const other = await open(sibling.url);
    await importFile(other, await exportFile(first));
    await press(other,'street');
    assert.match(await panel(other).innerText(), /Fruit stall/);
    assert.match(await panel(other).innerText(), /Fourteenth of Tammuz/);
    await press(other,'verify');
    assert.match(await panel(other).innerText(), /first time he has seen you/);
    assert.match(await panel(other).innerText(), /remember asking the date/);
    await other.page.screenshot({path:join(out,'stall.png')});
    await importFile(first,await exportFile(other));
    assert.equal(await button(first,'verify').count(),0);
    assert.match(await panel(first).innerText(), /first time he has seen you/);
    const errors = sessions.flatMap(s=>s.errors.filter(e=>e.kind==='pageerror'));
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'proof.json'), JSON.stringify({bundleSha256,entry:'Fresh Village → Capability runs → Capital market',checkpoint:'Fruit stall',actualDeparture:'Side street',heroRetainedDate:true,merchantRecognizedPreviousVisit:false,pendingAndSettledTransfer:true,errors},null,2)+'\n');
} finally {
    for (const session of sessions) await session.close();
    await host.close();
    await sibling.close();
}
