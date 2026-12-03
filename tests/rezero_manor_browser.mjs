import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {enterCapability, exportGameFile as exportFile, importCapabilityFile} from '../scripts/playtest/capability_files.mjs';

const root = resolve(process.argv[2] || '.local/nc19-manor/game');
const out = resolve(process.argv[3] || '.local/nc19-manor/proof');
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
const seat = 'rezero_manor';
const enter = session => enterCapability(session,seat);
const importFile = (session,file) => importCapabilityFile(session,file,seat);
const button = (s,id) => s.page.locator('[data-capability-action="'+id+'"]');
const press = (s,id) => button(s,id).click();
const panel = s => s.page.locator('#capability_runs_view');
try {
    const first=await open(host.url);
    await enter(first);
    await press(first,'begin');
    await press(first,'wake');
    assert.match(await panel(first).innerText(),/Manor guest room/);
    assert.match(await panel(first).innerText(),/Your previous days at the manor/);
    const returned=await exportFile(first);
    await press(first,'disclose');
    assert.match(await panel(first).innerText(),/heard no explanation/);
    await first.page.locator('#save_button').click();
    await first.page.reload(); await enter(first);
    assert.equal(await button(first,'disclose').count(),0);
    assert.equal(await button(first,'privacy').count(),1);
    const other=await open(sibling.url);
    await importFile(other,await exportFile(first));
    await other.page.screenshot({path:join(out,'interrupted.png')});
    await press(other,'privacy');
    assert.match(await panel(other).innerText(),/Outside the room/);
    await importFile(first,await exportFile(other));
    assert.match(await panel(first).innerText(),/Outside the room/);
    await importFile(other,returned);
    await press(other,'privacy');
    assert.match(await panel(other).innerText(),/Emilia hears your request/);
    const errors=sessions.flatMap(s=>s.errors.filter(e=>e.kind==='pageerror'));
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'proof.json'),JSON.stringify({bundleSha256,entry:'Fresh Village → Capability runs → First morning',arrival:'Manor guest room',retainedPreviousDays:true,confessionInterrupted:true,privacyStillPossible:true,independentPrivacyBranch:true,interruptedAndSettledTransfer:true,errors},null,2)+'\n');
} finally {
    for(const session of sessions) await session.close();
    await host.close();await sibling.close();
}
