import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {openPanel} from '../scripts/fixture_browser.cjs';

const root = resolve(process.argv[2] || '.local/nc25/game');
const out = resolve(process.argv[3] || '.local/nc25/proof');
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
    await openPanel(p,'dnd-phandalin');
    await p.locator('#dnd_phandalin_panel').waitFor({state:'visible'});
}
const button = (s,id) => s.page.locator('[data-dnd-action="'+id+'"]');
const press = (s,id) => button(s,id).click();
const panel = s => s.page.locator('#dnd_phandalin_panel');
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
    const s=await open(host.url);
    await enter(s);
    for (const id of ['startField','prepareLevitate','screenedPosition','beginLevitate','resolveLevitate','nextSpellTurn','lowerCrate','coverCrate']) await press(s,id);
    await s.step(3);
    assert.match(await panel(s).innerText(),/Levitate suppressed · 7 min/);
    assert.ok(await button(s,'dispelCrate').isDisabled());
    await s.page.locator('#save_button').click();
    await s.page.reload(); await enter(s);
    assert.match(await panel(s).innerText(),/Levitate suppressed · 7 min/);
    const saved=await exportFile(s);
    const b=await open(sibling.url); await importFile(b,saved);
    assert.match(await panel(b).innerText(),/Levitate suppressed · 7 min/);
    await panel(b).scrollIntoViewIfNeeded();
    await b.page.screenshot({path:join(out,'suppressed.png')});
    await press(s,'clearCrate'); await press(s,'nextSpellTurn'); await press(s,'raiseCrate');
    assert.match(await panel(s).innerText(),/Crate: 10 feet/);
    await press(s,'dispelCrate');
    assert.match(await panel(s).innerText(),/No Levitate on the crate/);
    assert.ok(await button(s,'dispelCrate').isDisabled());
    await s.page.locator('#save_button').click();
    await s.page.reload(); await enter(s);
    assert.ok(await button(s,'dispelCrate').isDisabled());
    await b.step(7); await press(b,'clearCrate');
    assert.match(await panel(b).innerText(),/No Levitate on the crate/);
    assert.match(await panel(b).innerText(),/No lifting spell remains/);
    await importFile(b,saved);
    await press(b,'endLevitate');
    await press(b,'clearCrate');
    assert.match(await panel(b).innerText(),/No lifting spell remains/);
    assert.ok(await button(b,'raiseCrate').isDisabled());
    const errors=sessions.flatMap(s=>s.errors.filter(e=>e.kind==='pageerror'));
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'proof.json'),JSON.stringify({route:'Village → Phandalin work yard → field lesson → suppressed grounded crate → clear and dispel or let Levitate expire',bundleSha256,viewport:{width:1920,height:1080},savedSpellMinutes:7,restoredOnReload:true,importedOnSiblingOrigin:true,raisedAfterClearingFeet:10,thirdLevelDispelSpentOnce:true,expiredWhileSuppressed:true,concentrationEndedWhileSuppressed:true,errors},null,2)+'\n');
} finally {
    for (const s of sessions) await s.close();
    await host.close(); await sibling.close();
}
