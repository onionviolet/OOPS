import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {enterCapability, exportGameFile as exportFile, importCapabilityFile} from '../scripts/playtest/capability_files.mjs';

const root = resolve(process.argv[2] || '.local/nc24/game');
const out = resolve(process.argv[3] || '.local/nc24/proof');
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
const seat = 'rezero';
const enter = session => enterCapability(session,seat);
const importFile = (session,file) => importCapabilityFile(session,file,seat);
const button = (s,id) => s.page.locator('[data-capability-action="'+id+'"]');
const press = (s,id) => button(s,id).click();
const panel = s => s.page.locator('#capability_runs_view');
try {
    const first = await open(host.url);
    await enter(first);
    await press(first,'begin');
    assert.equal(await button(first,'follow').count(),0);
    await press(first,'recall');
    assert.match(await panel(first).innerText(), /cannot remember meeting/);
    await press(first,'ask');
    assert.equal(await button(first,'follow').count(),1);
    await first.page.locator('#save_button').click();
    await first.page.reload();
    await enter(first);
    assert.match(await panel(first).innerText(), /Meili’s account/);
    const other = await open(sibling.url);
    await importFile(other, await exportFile(first));
    await press(other,'follow');
    assert.match(await panel(other).innerText(), /cannot recall making those toys/);
    assert.equal(await button(other,'follow').count(),0);
    await other.page.screenshot({path:join(out,'conversation.png')});
    const errors = sessions.flatMap(s => s.errors.filter(e => e.kind === 'pageerror'));
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'proof.json'), JSON.stringify({bundleSha256, entry:'Fresh Village → Capability runs → Tower visit', soloRecall:false, witnessAccountRestored:true, importedFollowup:true, errors},null,2)+'\n');
} finally {
    for (const session of sessions) await session.close();
    await host.close();
    await sibling.close();
}
