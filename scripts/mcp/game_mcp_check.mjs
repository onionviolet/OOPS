// Plays the elder greeting through the real stdio protocol: initialize, list,
// new, look, click by key and index, step, save, export, load. Checks that the
// same seed and actions give the same save hash twice, and that export then
// load returns to the exported game time with the same hero (byte-equal hashes
// are not expected: import and export touch bookkeeping fields). Usage: node scripts/mcp/game_mcp_check.mjs
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {createHash} from 'node:crypto';

const LEDGER = join(mkdtempSync(join(tmpdir(), 'yairpg-limits-')), 'limits.jsonl');   // never the repo ledger

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const SERVER = fileURLToPath(new URL('./game_mcp.mjs', import.meta.url));

function client(env = {}) {
    const child = spawn(process.execPath, [SERVER], {stdio: ['pipe', 'pipe', 'inherit'], env: {...process.env, YAIRPG_MCP_LIMITS: LEDGER, ...env}});
    let buffer = '', next = 1;
    const waiting = new Map();
    child.on('exit',(code,signal)=>{for(const pending of waiting.values()) pending({error:{message:`MCP server exited (${code ?? signal})`}});waiting.clear();});
    child.stdout.setEncoding('utf8').on('data', chunk => {
        buffer += chunk;
        let at;
        while((at = buffer.indexOf('\n')) >= 0) {
            const msg = JSON.parse(buffer.slice(0, at)); buffer = buffer.slice(at + 1);
            waiting.get(msg.id)?.(msg); waiting.delete(msg.id);
        }
    });
    const rpc = (method, params) => new Promise(resolve => {
        const id = next++; waiting.set(id, resolve);
        child.stdin.write(JSON.stringify({jsonrpc: '2.0', id, method, params}) + '\n');
    });
    const tool = async (name, args = {}) => {
        if(process.env.YAIRPG_MCP_CHECK_TRACE) process.stderr.write(`${name} ${args.sessionId ?? 'default'}\n`);
        const reply=await rpc('tools/call', {name, arguments: args});
        assert.ok(!reply.error,reply.error?.message);
        const r=reply.result;
        assert.equal(r.isError, false, `${name}: ${r.content[0].text}`);
        return r.structuredContent;
    };
    return {rpc, tool, notify: (method, params) => child.stdin.write(JSON.stringify({jsonrpc: '2.0', method, params}) + '\n'), close: () => {if(child.exitCode !== null || child.signalCode) return Promise.resolve();child.stdin.end(); return new Promise(r => child.on('exit', r));}};
}

async function nativeOnly(c) {
    const frozen=await c.tool('game_freeze');
    await c.tool('game_new',{sessionId:'native',seed:11,...frozen});
    const before=(await c.tool('game_status',{sessionId:'native'})).stateHash;
    const result=await c.tool('game_screenshot',{sessionId:'native',backend:'chromium'});
    assert.equal(result.backend,'chromium');assert.equal(result.width,1920);assert.equal(result.height,1080);
    assert.equal(readFileSync(result.path).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.ok(result.bytes>10000);
    assert.equal((await c.tool('game_status',{sessionId:'native'})).stateHash,before,'native screenshot does not mutate source session');
    await c.tool('game_close',{sessionId:'native'});
    console.log(JSON.stringify({slice:'native-only',result:'PASS',frozen,screenshot:result}));
}

async function frozenAndNative(c) {
    const frozen=await c.tool('game_freeze');
    assert.match(frozen.bundleSha256,/^[a-f0-9]{64}$/);
    assert.match(frozen.manifestSha256,/^[a-f0-9]{64}$/);
    assert.ok(frozen.inputCount>10);
    await c.tool('game_new',{sessionId:'frozen',seed:11,...frozen});
    await c.tool('game_save',{sessionId:'frozen'});
    const first=await c.tool('game_look',{sessionId:'frozen'});
    const q=await c.tool('game_quote',{sessionId:'frozen',command:'lamp.toggle'});
    assert.equal(first.build.bundleSha256,frozen.bundleSha256);
    // Test actual working-tree drift. This lane is the sole writer here, and
    // every byte is restored even on failure. No primary checkout is touched.
    const paths=['src/main.js','scripts/headless/runner.mjs','index.html','style.css'];
    const originals=paths.map(p=>readFileSync(join(ROOT,p)));
    try {
        writeFileSync(join(ROOT,paths[0]),'throw new Error("E4 live source must not boot");');
        writeFileSync(join(ROOT,paths[1]),'throw new Error("E4 live runner must not load");');
        writeFileSync(join(ROOT,paths[2]),'<html><body>LIVE HTML DRIFT</body></html>');
        writeFileSync(join(ROOT,paths[3]),'* {display:none !important}');
        const reloaded=await c.tool('game_reload',{sessionId:'frozen'});
        assert.equal(reloaded.started,true);
        assert.equal(reloaded.location,first.location);
        assert.deepEqual(reloaded.time,first.time);
        assert.doesNotMatch(reloaded.screen,/LIVE HTML DRIFT/);
        assert.deepEqual((await c.tool('game_quote',{sessionId:'frozen',command:'lamp.toggle'})).quote,q.quote);
        assert.equal(reloaded.build.manifestSha256,frozen.manifestSha256);
    } finally {paths.forEach((p,i)=>writeFileSync(join(ROOT,p),originals[i]));}
    const exported=await c.tool('game_export',{sessionId:'frozen'});
    const atExport=(await c.tool('game_status',{sessionId:'frozen'})).time;
    await c.tool('game_step',{sessionId:'frozen',minutes:7});
    await c.tool('game_load',{sessionId:'frozen',path:exported.path});
    assert.deepEqual((await c.tool('game_status',{sessionId:'frozen'})).time,atExport,'frozen import reloads pinned inputs');
    const badPair=await c.rpc('tools/call',{name:'game_new',arguments:{sessionId:'frozen',bundlePath:frozen.bundlePath}});
    assert.equal(badPair.result.isError,true,'bundle alone cannot claim freeze');
    const mismatch=await c.rpc('tools/call',{name:'game_new',arguments:{sessionId:'frozen',...frozen,bundlePath:frozen.bundlePath+'.wrong'}});
    assert.equal(mismatch.result.isError,true,'manifest/bundle mismatch rejected');
    const manifest=JSON.parse(readFileSync(frozen.snapshotManifest,'utf8'));
    assert.ok(manifest.inputs.some(r=>r.path==='scripts/mcp/game_worker.mjs'));
    writeFileSync(frozen.bundlePath,'throw new Error("tampered external snapshot");');
    const tampered=await c.rpc('tools/call',{name:'game_new',arguments:{sessionId:'frozen',...frozen}});
    assert.equal(tampered.result.isError,true,'tampered input rejected before replacing existing session');
    assert.equal((await c.tool('game_reload',{sessionId:'frozen'})).started,true,'session owns frozen bytes even if supplied snapshot changes');
    const cap=await c.tool('game_capabilities');
    const badBackend=await c.rpc('tools/call',{name:'game_screenshot',arguments:{sessionId:'frozen',backend:'headless'}});
    assert.equal(badBackend.result.isError,true,'DOM cannot masquerade as screenshot');
    const before=(await c.tool('game_status',{sessionId:'frozen'})).stateHash;
    const image=await c.rpc('tools/call',{name:'game_screenshot',arguments:{sessionId:'frozen',backend:'chromium'}});
    let native;
    if(image.result.isError) {
        assert.match(image.result.content[0].text,/Screenshot unavailable/);
        native={status:'blocked',preflight:cap.screenshot,error:image.result.content[0].text};
        if(process.env.YAIRPG_MCP_REQUIRE_SCREENSHOT==='1') assert.fail(native.error);
    } else {
        native=image.result.structuredContent;
        assert.equal(native.backend,'chromium');
        assert.equal(native.width,1920);assert.equal(native.height,1080);
        const bytes=readFileSync(native.path);
        assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
        assert.ok(bytes.length>10000,'real rendered PNG');
        assert.equal(native.transientUiRestored,false);
    }
    assert.equal((await c.tool('game_status',{sessionId:'frozen'})).stateHash,before,'native mirror cannot mutate game session');
    await c.tool('game_close',{sessionId:'frozen'});
    console.log(JSON.stringify({slice:'frozen/native',frozen,native}));
}

// O5: game_new({checkout}) plays a git worktree and links the private inputs the worktree lacks.
// days and until:'event' use the same stepper as minutes (byte equality is tests/headless/advance_equivalence.test.js); scenarios boot copies.
async function fasterTime(c) {
    await c.tool('game_new', {scenario: 'perf-fresh', seed: 3, sessionId: 'days'});
    const a = await c.tool('game_step', {sessionId: 'days', days: 1});
    assert.ok(a.advance.advanced >= 1440, 'a day is at least 1440 minutes');
    assert.ok(a.advance.wallMs >= 0 && a.advance.startCalendar < a.advance.endCalendar);
    const ev = await c.tool('game_step', {sessionId: 'days', until: 'event'});
    assert.ok(ev.advance.reason === 'no scheduled event' || ev.advance.advanced >= 1, 'until event advances to a boundary or says none');
    assert.equal(a.advance.mode, 'exact', 'default steps are exact');
    const sp = await c.tool('game_step', {sessionId: 'days', days: 1, mode: 'span'});
    assert.equal(sp.advance.mode, 'span', 'span steps say so in the receipt');
    assert.ok(sp.advance.advanced >= 1440, 'a span day is at least 1440 minutes');
    for(const bad of [{days: 1, minutes: 5}, {days: 401}, {until: 'dawn'}, {}, {days: 1, mode: 'fast'}]) {
        const r = (await c.rpc('tools/call', {name: 'game_step', arguments: {sessionId: 'days', ...bad}})).result;
        assert.equal(r.isError, true, `rejects ${JSON.stringify(bad)}`);
    }
    const unknown = (await c.rpc('tools/call', {name: 'game_new', arguments: {scenario: 'nope', sessionId: 'days'}})).result;
    assert.equal(unknown.isError, true, 'unknown scenario names are refused');
    await c.tool('game_close', {sessionId: 'days'});
}

async function stepReceipt(c) {
    const sessionId = 'step-receipt';
    await c.tool('game_new', {sessionId, scenario: 'perf-fresh', seed: 5});
    const before = await c.tool('game_look', {sessionId, view: 'compact'});
    const receipt = await c.tool('game_step', {sessionId, minutes: 5, view: 'receipt'});
    assert.equal(receipt.view, 'receipt');
    assert.equal(receipt.stopReason, 'requested time reached');
    assert.equal(receipt.advance.advanced, 5);
    assert.notDeepEqual(receipt.time, before.time);
    assert.equal(receipt.pageErrors, 0);
    assert.equal(receipt.reports.scope, 'reports');
    assert.ok(receipt.reports.latest.length <= 3);
    assert.ok(!Object.hasOwn(receipt, 'screen') && !Object.hasOwn(receipt, 'actions'));
    const stale = await c.rpc('tools/call', {name: 'game_click', arguments: {sessionId, index: 0}});
    assert.equal(stale.result.isError, true, 'a receipt invalidates prior action indices');
    const delta = await c.tool('game_look', {sessionId, view: 'compact'});
    assert.equal(delta.baseline, false, 'a receipt preserves the caller’s compact baseline');
    assert.deepEqual(delta.time, receipt.time);
    const boundary = await c.tool('game_step', {sessionId, until: 'event', view: 'receipt'});
    assert.equal(boundary.stopReason, boundary.advance.reason ?? 'event boundary reached');
    await c.tool('game_close', {sessionId});
    console.log(JSON.stringify({slice: 'step-receipt', result: 'PASS', receiptBytes: JSON.stringify(receipt).length}));
}

// The timeout bounds one game day of stepping, not a whole call: with a timeout shorter than the step, a
// multi-day step still finishes because the worker reports each day (2026-11-19, PERF_AND_DEVTOOLS_REVIEW O26).
async function longStepHeartbeat() {
    const h = client({YAIRPG_MCP_TIMEOUT_MS: '20000'});
    try {
        await h.tool('game_new', {scenario: 'perf-fresh', seed: 3, sessionId: 'beat'});
        const r = await h.tool('game_step', {sessionId: 'beat', days: 4, view: 'compact'});
        assert.ok(r.advance.advanced >= 4 * 1440, `four days advanced (${r.advance.advanced})`);
        assert.ok(r.advance.wallMs > 20000, `the step outlasted one timeout (${r.advance.wallMs} ms), so only the per-day progress kept it alive`);
        console.log(JSON.stringify({slice: 'long-step-heartbeat', timeoutMs: 20000, wallMs: r.advance.wallMs}));
        await h.tool('game_close', {sessionId: 'beat'});
    } finally {await h.close();}
}

// DEV SEEDED scenarios (scripts/headless/scenarios.mjs): each boots straight to a feature that otherwise needs years or a wanted level.
async function seededScenarios(c) {
    await c.tool('game_new', {scenario: 'village-aged-chronic', seed: 5, sessionId: 'aged'});
    await c.tool('game_step', {minutes: 1, sessionId: 'aged'});
    await c.tool('game_click', {panel: 'notebook', sessionId: 'aged'});
    await c.tool('game_click', {key: '#notebook_tab_practice', sessionId: 'aged'});
    await c.tool('game_click', {key: '#aging_contact_panel > summary', sessionId: 'aged'});
    let v = await c.tool('game_look', {scope: '#aging_contact_panel', sessionId: 'aged'});
    assert.match(v.screen, /Stiff joints . stage 1\/3/, 'aged scenario shows a chronic condition card');
    assert.ok(v.actions.some(a => /^Treat on credit . \d+ coins$/.test(a.text)), 'short purse shows Treat on credit');
    await c.tool('game_close', {sessionId: 'aged'});
    if(!existsSync(join(ROOT, 'private_packs/lotm-cast/cast.json'))) return console.error('lotm-klein-wanted check skipped: private cast pack absent');
    await c.tool('game_new', {scenario: 'lotm-klein-wanted', seed: 5, sessionId: 'wanted'});
    await c.tool('game_step', {minutes: 5, sessionId: 'wanted'});
    await c.tool('game_click', {panel: 'lotm', sessionId: 'wanted'});
    v = await c.tool('game_look', {scope: '#lotm_panel', sessionId: 'wanted'});
    assert.match(v.screen, /Constables at the door/, 'wanted scenario opens the door fight');
    assert.match(v.screen, /sent two constables/, 'door fight quote reads the police decision');
    await c.tool('game_close', {sessionId: 'wanted'});
}
// DEV world fixtures (scripts/headless/world_fixtures.mjs): every one is named in game_new's scenario help, and one boots to its state.
async function worldFixtures(c) {
    const {WORLD_FIXTURES} = await import('../headless/world_fixtures.mjs');
    const help = (await c.rpc('tools/list')).result.tools.find(t => t.name === 'game_new').inputSchema.properties.scenario.description;
    for(const name of Object.keys(WORLD_FIXTURES)) assert.ok(help.includes(name), `game_new scenario help names ${name}`);
    await c.tool('game_new', {scenario: 'household-cat', seed: 1, sessionId: 'fixture'});
    await c.tool('game_click', {panel: 'homes', sessionId: 'fixture'});
    await c.tool('game_click', {text: 'Hearth and companion', sessionId: 'fixture'}); // Moss shows inside it, as a player opens it
    const v = await c.tool('game_look', {scope: '#home_panel', sessionId: 'fixture'});
    assert.match(v.screen, /Moss/, 'the household-cat fixture shows Moss in Homes');
    await c.tool('game_close', {sessionId: 'fixture'});
}
async function typing(c) {
    // game_click({index, value}) types into a listed text field: the inventory filter narrows the list to bread.
    const v = await c.tool('game_new', {seed: 4, sessionId: 'typing'});
    const field = v.actions.find(a => a.key === 'input');
    assert.ok(field, 'the inventory filter is listed');
    await c.tool('game_click', {sessionId: 'typing', index: field.index, value: 'bread'});
    const after = await c.tool('game_look', {sessionId: 'typing'});
    assert.match(after.screen, /Stale bread/); assert.doesNotMatch(after.screen, /Cheap leather pants/, 'typed text filters the list');
    // Named scopes: the Reports log and a panel by its listed title.
    const log = await c.tool('game_look', {sessionId: 'typing', scope: 'reports'});
    assert.match(log.screen, /Started a new quest/); assert.doesNotMatch(log.screen, /Stale bread/, 'reports scope is the log only');
    const shut = (await c.rpc('tools/call', {name: 'game_look', arguments: {sessionId: 'typing', scope: 'panel:Market courtyard'}})).result;
    assert.equal(shut.isError, true, 'a closed panel says so instead of returning nothing');
    await c.tool('game_click', {sessionId: 'typing', panel: 'management'});
    const court = await c.tool('game_look', {sessionId: 'typing', scope: 'panel:Market courtyard'});
    assert.match(court.screen, /Courtyard charter/); assert.doesNotMatch(court.screen, /Started a new quest/, 'panel scope is that panel only');
    const refused = (await c.rpc('tools/call', {name: 'game_click', arguments: {sessionId: 'typing', index: 0, value: 'x'}})).result;
    assert.equal(refused.isError, true, 'a button is not a text field');
    await c.tool('game_close', {sessionId: 'typing'});
}
async function worktreeCheckout(c) {
    const wt = join(mkdtempSync(join(tmpdir(), 'yairpg-wt-')), 'tree');
    execFileSync('git', ['worktree', 'add', '--detach', wt, 'HEAD'], {cwd: ROOT, stdio: 'ignore'});
    try {
        const first = await c.tool('game_new', {sessionId: 'wt', seed: 3, checkout: wt});
        assert.equal(first.build.kind, 'live');
        assert.match(first.build.checkout, /tree$/, 'reply names the played checkout');
        assert.equal(first.started, true);
        for(const rel of ['private_packs', 'node_modules']) if(existsSync(join(ROOT, rel))) assert.ok(existsSync(join(wt, rel)), `${rel} is linked into the worktree`);
        await c.tool('game_close', {sessionId: 'wt'});
        // game_freeze({checkout}) freezes that worktree's inputs, not the primary's: a marker file edit shows in the manifest hash.
        writeFileSync(join(wt, 'src/scenario_facade.js'), readFileSync(join(wt, 'src/scenario_facade.js'), 'utf8') + '\n// worktree freeze marker\n');
        const frozenWt = await c.tool('game_freeze', {checkout: wt});
        const row = JSON.parse(readFileSync(frozenWt.snapshotManifest, 'utf8')).inputs.find(r => r.path === 'src/scenario_facade.js');
        assert.equal(row.sha256, createHash('sha256').update(readFileSync(join(wt, 'src/scenario_facade.js'))).digest('hex'), 'frozen from the worktree');
        const booted = await c.tool('game_new', {sessionId: 'wtf', seed: 3, ...frozenWt});
        assert.equal(booted.build.kind, 'frozen'); assert.equal(booted.started, true);
        await c.tool('game_close', {sessionId: 'wtf'});
        const outside = (await c.rpc('tools/call', {name: 'game_new', arguments: {sessionId: 'wt', checkout: tmpdir()}})).result;
        assert.equal(outside.isError, true, 'a folder that is not a worktree of this repo is refused');
    } finally { execFileSync('git', ['worktree', 'remove', '--force', wt], {cwd: ROOT, stdio: 'ignore'}); }
}

async function greetElder(c, seed) {
    const fresh = await c.tool('game_new', {seed});
    assert.equal(fresh.started, true, 'game_new auto-starts PLAY');
    assert.doesNotMatch(fresh.screen, /Waiting for you to click|Inspired by/, 'hidden startup text is absent');
    let choices = fresh, work;
    for(let offset = 0; offset < fresh.actionCount; offset += 80) {
        choices = await c.tool('game_look', {offset});
        work = choices.actions.find(a => /Find work/.test(a.text));
        if(work) break;
    }
    assert.ok(work, 'interactive Village livelihood action is reachable');
    await c.tool('game_click', {text: work.text});
    const working = await c.tool('game_look', {scope: '#location_actions_div'});
    const patrol = working.actions.find(a => a.key === '[data-activity="patrolling"]');
    assert.ok(patrol, 'Find work reveals the interactive Village patrol action');
    await c.tool('game_click', {index: patrol.index});
    // Patrol ticking has a baseline game defect (B1 report), outside the MCP seam.
    // This regression proves the formerly hidden control is reachable and accepts a click.
    assert.equal((await c.tool('game_status')).errors.length, 0, 'Village action click raises no page error');
    await c.tool('game_new', {seed});
    await c.tool('game_click', {key: '[data-nearby-verb="talk:villageElder"]'});
    await c.tool('game_click', {key: '.talk-view [data-topic-id="hello"]'});
    await c.tool('game_step', {minutes: 15});
    return c.tool('game_save');
}

async function hereGoRoundtrip(c) {
    await c.tool('game_new', {seed: 251036});
    const here = () => c.tool('game_look', {scope: '.nearby-context-view'});
    let view = await here();
    const outward = view.actions.find(a => a.key === '[data-nearby-verb="go:Wild willow stand"]');
    assert.ok(outward, 'Here exposes Go in the MCP action list');
    const button = await c.tool('game_look', {scope: outward.key});
    assert.deepEqual(button.actions, [{...outward, index: 0}], 'an actionable scope root appears as the first action');
    assert.deepEqual(button.time, view.time, 'scope keeps the live clock');
    view = await c.tool('game_click', {index: 0});
    assert.equal(view.location, 'Wild willow stand');
    view = await here();
    const back = view.actions.find(a => a.key === '[data-nearby-verb="go:Village"]');
    assert.ok(back, 'Here exposes the return verb');
    const returned = await c.tool('game_click', {index: back.index});
    assert.equal(returned.location, 'Village');
    const before = returned.time;
    const stepped = await c.tool('game_step', {minutes: 2, view: 'compact'});
    const minute = t => t.day * 1440 + t.hour * 60 + t.minute;
    assert.equal(minute(stepped.time) - minute(before), 2);
    const saved = await c.tool('game_save');
    assert.deepEqual((await c.tool('game_look', {scope: 'reports'})).time, stepped.time);
    assert.ok(saved.heroCreated, 'clock check uses the normal save action');
}

async function blockedRoutes(c) {
    // Native startup must leave the launch-screen mode, not merely hide its text.
    // Opening the Connection panel presses its open button itself (layout_spec select: continuation_open), so the
    // view may already be open; otherwise the button is there to press. Either way the connection is reachable.
    const openConnection = async () => {
        const view = await c.tool('game_look', {scope: '#continuation_view'});
        if(view.actions.some(a => a.text === 'Return')) return true;
        const home = await c.tool('game_look', {scope: '#continuation_panel'});
        if(!home.actions.some(a => a.key === '#continuation_open')) return false;
        await c.tool('game_click', {key: '#continuation_open'});
        return true;
    };
    await c.tool('game_new', {seed: 251041, panel: 'continuation'});
    assert.ok(await openConnection(), 'BLD3 native continuing connection is reachable');
    let v;
    // The connection view opens on "Anchors & study" (2026-10-25); return routes live on the Return tab.
    await c.tool('game_click', {key: '[data-connection-tab="return"]'});
    v = await c.tool('game_look', {scope: '#continuation_view'});
    assert.ok(v.actions.some(a => a.text === 'Begin a fresh life'), 'native fresh-life confirmation route is offered');
    await c.tool('game_click', {key: '[data-continuation-action="fresh"]'});
    await c.tool('game_click', {key: '[data-continuation-action="fresh"]'});
    await c.tool('game_click', {panel: 'continuation'});
    assert.ok(await openConnection(), 'the connection reopens after the fresh-life reload');
    v = await c.tool('game_look', {scope: '#continuation_view'});
    assert.match(v.screen, /arrival paused/, 'fresh confirmation waits for native validation and reload into the new life');
    assert.ok(v.actions.some(a => /Continue this life/.test(a.text)), 'new-life arrival has its normal continuation control');
    assert.ok((await c.tool('game_save')).heroCreated, 'new-life runtime is writable after asynchronous validation');
    const unknown = (await c.rpc('tools/call', {name: 'game_click', arguments: {panel: 'nonexistent-c2-panel'}})).result;
    assert.equal(unknown.isError, true, 'panel helper cannot invent unknown panels');

    await c.tool('game_new', {seed: 251042, panel: 'lotm', url: 'http://localhost/?lotm_probe=1'});
    v = await c.tool('game_look', {scope: '#lotm_panel'});
    assert.ok(v.actions.some(a => /Begin as a Nighthawk/.test(a.text)), 'BLD2 localhost opt-in start exposed through native panel');
    await c.tool('game_click', {key: '[data-lotm="pick_probationer"]'});
    await c.tool('game_click', {key: '[data-lotm="enroll"]'});
    v = await c.tool('game_look', {scope: '#lotm_panel'});
    assert.match(v.screen, /Tingen/);
    assert.equal(v.location, 'Tingen supervised workroom', 'native enrollment moves to its own workroom');
    assert.doesNotMatch(v.screen, /A disposable test start/, 'enrollment retires the test-start choices');

    await c.tool('game_new', {seed: 251043});
    await c.tool('game_click', {key: '[data-nearby-verb="talk:villageElder"]'});
    await c.tool('game_click', {key: '.talk-view [data-topic-id="hello"]'});
    await c.tool('game_click', {key: '#center_mode_back'});
    await c.tool('game_step', {minutes: 1});
    await c.tool('game_click', {key: '[data-place-tab="options"]'});
    await c.tool('game_click', {key: '#systems_workshop_panel > summary'});
    await c.tool('game_click', {key: '[data-systems="enroll"]'});
    await c.tool('game_click', {panel: 'projects'});
    await c.tool('game_click', {key: '#projects_drawer > summary'});
    await c.tool('game_click', {key: '#p23_mistglass_panel > summary'});
    v = await c.tool('game_look', {scope: '#p23_mistglass_panel'});
    assert.ok(v.actions.some(a => /Enter Mistglass/.test(a.text)), 'BMC1 native conservatory entry is exposed after local enrollment');
    await c.tool('game_click', {key: '[data-mistglass-action="enter"]'});
    v = await c.tool('game_look', {scope: '#p23_mistglass_panel'});
    assert.ok(v.actions.some(a => /Learn the conservatory method/.test(a.text)), 'native Mistglass entry reached without debug state');
    assert.equal((await c.tool('game_status')).errors.length, 0);
}

async function loopReload(c) {
    const sessionId = 'loop-reload', args = {sessionId};
    await c.tool('game_new', {...args, seed: 11, panel: 'continuation'});
    await c.tool('game_click', {...args, key: '#continuation_open'});
    await c.tool('game_click', {...args, key: '[data-connection-tab="return"]'});
    await c.tool('game_click', {...args, key: '[data-connection-disclosure="loop"] > summary'});
    await c.tool('game_click', {...args, key: '[data-continuation-action="loop:initial"]'});
    await c.tool('game_step', {...args, minutes: 6});
    // The native repeat poll runs on a timer, so the next action may deliver it.
    await c.tool('game_step', {...args, minutes: 1});
    const status = await c.tool('game_status', args);
    assert.ok(status.boots > 1, 'a real cycle reloaded the same game session');
    assert.deepEqual(status.errors, []);
    assert.equal((await c.tool('game_look', args)).started, true);
    await c.tool('game_save', args);
    const exported = await c.tool('game_export', args);
    const text = readFileSync(exported.path, 'utf8').replace(/^YAIR-UTF8-1:/, '');
    const save = JSON.parse(Buffer.from(text, 'base64').toString('utf8'));
    assert.equal(save.continuation.loop.cycles, 1, 'one real cycle counted once');
    assert.equal((await c.tool('game_reload', args)).started, true, 'loop auto-PLAY survives explicit reload');
    await c.tool('game_step', {...args, minutes: 1});
    await c.tool('game_load', {...args, path: exported.path});
    assert.equal((await c.tool('game_look', args)).started, true);
    await c.tool('game_click', {...args, panel: 'continuation'});
    await c.tool('game_click', {...args, key: '#continuation_open'});
    await c.tool('game_click', {...args, key: '[data-connection-tab="return"]'});
    await c.tool('game_click', {...args, key: '[data-connection-disclosure="loop"] > summary'});
    const view = await c.tool('game_look', {...args, scope: '#continuation_view'});
    assert.match(view.screen, /Completed cycles: 1/);
    await c.tool('game_close', args);
    console.log(JSON.stringify({slice: 'loop-reload', result: 'PASS', cycles: 1}));
}

// F3 seam: game_moves lists registry quotes the player's view offers, reads nothing into
// the save, follows a move done through the player's own control, and survives reload and export.
async function movesJourney(c) {
    const t = (name, args = {}) => c.tool(name, {sessionId:'moves', ...args});
    await t('game_new', {seed:17});
    await t('game_save');
    const lampMoves = async () => (await t('game_moves')).moves.filter(m => m.id === 'lamplight.toggle');
    assert.deepEqual((await t('game_moves')).moves, [], 'a fresh Village game offers no listed move: no lamp, and no study place reached');
    const fixture = await t('game_export');
    const save = JSON.parse(Buffer.from(readFileSync(fixture.path,'utf8').replace(/^YAIR-UTF8-1:/,''),'base64').toString('utf8'));
    for(const id of ['Oil lamp','Lamp oil']) save.inventories.person.main_character[JSON.stringify({id})] = {count:1};
    save.lamplight = {schema:1,lit:false,oil:0,noticed:{}};
    writeFileSync(fixture.path, Buffer.from(JSON.stringify(save),'utf8').toString('base64'));
    await t('game_load', {path:fixture.path});
    const before = (await t('game_status')).stateHash;
    assert.deepEqual(await lampMoves(), [{id:'lamplight.toggle',label:'Fill and light your oil lamp',eligible:true,reason:''}]);
    await lampMoves();
    assert.equal((await t('game_status')).stateHash, before, 'listing moves spends no oil, time or items');
    const row = (await t('game_look', {view:'full'})).actions.find(a => a.key?.includes('{\"id\":\"Oil lamp\"}') || a.key?.includes('{"id":"Oil lamp"}'));
    assert.ok(row, 'the oil lamp row is in the pack');
    const opened = await t('game_click', {index:row.index});
    const use = (opened.actions ?? (await t('game_look', {view:'full'})).actions).find(a => /\blight\b|\buse\b/i.test(a.text ?? '') && !/Lamp oil/.test(a.text ?? ''));
    assert.ok(use, `a player control lights the lamp: ${JSON.stringify((opened.actions ?? []).slice(0,12).map(a => a.text))}`);
    await t('game_click', {index:use.index});
    assert.equal((await lampMoves())[0].label, 'Put out your oil lamp', 'the list follows the move done through the player control');
    await t('game_save');
    await t('game_reload');
    assert.equal((await lampMoves())[0].label, 'Put out your oil lamp', 'reload keeps the lit lamp and its move');
    const lit = await t('game_export');
    await t('game_new', {seed:17});
    await t('game_load', {path:lit.path});
    assert.equal((await lampMoves())[0].label, 'Put out your oil lamp', 'export and import keep it');
    await t('game_close');
    console.log(JSON.stringify({slice:'moves', result:'PASS'}));
}

const c = client();
try {
    const init = await c.rpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'check', version: '1'}});
    assert.equal(init.result.serverInfo.name, 'yairpg-game');
    c.notify('notifications/initialized');
    const list = (await c.rpc('tools/list')).result.tools.map(t => t.name);
    assert.deepEqual(list.sort(), ['game_capabilities', 'game_screenshot', 'game_close', 'game_freeze', 'game_moves', 'game_quote', 'game_reload', 'game_click', 'game_export', 'game_load', 'game_look', 'game_new', 'game_report_limit', 'game_save', 'game_status', 'game_step'].sort());
    assert.equal((await c.rpc('nope')).error.code, -32601);

    if(process.argv.includes('--moves-only')) {
        await movesJourney(c);
    } else if(process.argv.includes('--loop-only')) {
        await loopReload(c);
    } else if(process.argv.includes('--here-only')) {
        await hereGoRoundtrip(c);
        const visible = await c.tool('game_look', {scope: '.nearby-context-view'});
        const elder = visible.actions.find(a => a.key === '[data-nearby-verb="talk:villageElder"]');
        assert.ok(elder, 'Here exposes Talk in the MCP action list');
        await c.tool('game_click', {index: elder.index});
        const topics = await c.tool('game_look', {scope: '.talk-view'});
        const hello = topics.actions.find(a => a.key === '[data-topic-id="hello"]');
        assert.ok(hello, 'MCP exposes the visible topic');
        await c.tool('game_click', {key: hello.key});
        const talk = await c.tool('game_look', {scope: '.talk-view'});
        assert.match(talk.screen, /Already covered/i);
        await c.tool('game_click', {key: '#center_mode_back'});
        assert.equal((await c.tool('game_status')).errors.length, 0);
        console.log(JSON.stringify({slice: 'here-go-talk', result: 'PASS'}));
    } else if(process.argv.includes('--narrow-replies-only')) {
        const go = '[data-nearby-verb="go:Wild willow stand"]';
        await c.tool('game_new', {seed:251036});
        const here = await c.tool('game_look',{scope:go});
        assert.equal(here.actions.length,1);
        const gone = await c.tool('game_click',{index:here.actions[0].index,scope:go});
        assert.equal(gone.view,'receipt');
        assert.equal(gone.scopeUnavailable,go);
        assert.equal(gone.location,'Wild willow stand');
        const stale = await c.rpc('tools/call',{name:'game_click',arguments:{index:0}});
        assert.equal(stale.result.isError,true);
        const back = await c.tool('game_click',{key:'[data-nearby-verb="go:Village"]',scope:'.nearby-context-view'});
        assert.equal(back.location,'Village');
        assert.ok(back.actions.some(action=>action.key.includes('talk:villageElder')));
        const talk = await c.tool('game_click',{key:'[data-nearby-verb="talk:villageElder"]',view:'receipt'});
        assert.equal(talk.view,'receipt');
        assert.ok(!Object.hasOwn(talk,'actions'));
        assert.match((await c.tool('game_look',{scope:'.talk-view'})).screen,/Hello/i);

        // Use the public crowded save on both live and frozen workers.
        await c.tool('game_new',{scenario:'perf-crowded',seed:251036});
        const exported = await c.tool('game_export');
        const live = await c.tool('game_step',{until:'event'});
        assert.ok(live.advance.advanced > 0);
        const frozen = await c.tool('game_freeze');
        await c.tool('game_new',{path:exported.path,seed:251036,...frozen});
        const replay = await c.tool('game_step',{until:'event'});
        assert.equal(replay.advance.requested,live.advance.requested);
        assert.equal(replay.advance.advanced,live.advance.advanced);
        console.log(JSON.stringify({slice:'narrow-replies-and-frozen-boundary',result:'PASS',frozenAdvance:replay.advance.advanced}));
    } else if(process.argv.includes('--native-only')) {
        await nativeOnly(c);
    } else if(process.argv.includes('--faster-time-only')) {
        await fasterTime(c);
        await longStepHeartbeat();
        console.log(JSON.stringify({slice: 'faster-time', result: 'PASS'}));
    } else if(process.argv.includes('--step-receipt-only')) {
        await stepReceipt(c);
    } else if(process.argv.includes('--freeze-only')) {
        await frozenAndNative(c);
    } else if(process.argv.includes('--fixtures-only')) {
        await worldFixtures(c);
        console.log(JSON.stringify({slice: 'world-fixtures', result: 'PASS'}));
    } else if(process.argv.includes('--typing-only')) {
        await typing(c);
        console.log(JSON.stringify({slice: 'typing', result: 'PASS'}));
    } else if(process.argv.includes('--worktree-only')) {
        await worktreeCheckout(c);
    await typing(c);
        console.log(JSON.stringify({slice: 'worktree', result: 'PASS'}));
    } else {
    const remote = (await c.rpc('tools/call', {name: 'game_new', arguments: {url: 'https://example.com/'}})).result;
    assert.equal(remote.isError, true, 'remote entry origins are refused');
    await c.tool('game_new', {seed:17});
    await c.tool('game_save');
    const defaultSave=await c.tool('game_status');
    const q=await c.tool('game_quote',{command:'lamp.toggle'});
    assert.equal(q.quote.eligible,false,'native AR7 quote explains missing lamp');
    assert.match(q.quote.reason,/lamp/);
    const rejected=await c.rpc('tools/call',{name:'game_quote',arguments:{command:'debug.truth'}});
    assert.equal(rejected.result.isError,true,'unlisted quote commands fail closed');
    assert.equal((await c.tool('game_status')).stateHash,defaultSave.stateHash,'quotes consume no items, money, oil or time');
    const fixture=await c.tool('game_export');
    const encoded=readFileSync(fixture.path,'utf8');
    const fresh=JSON.parse(Buffer.from(encoded.replace(/^YAIR-UTF8-1:/,''),'base64').toString('utf8'));
    for(const id of ['Oil lamp','Lamp oil']) fresh.inventories.person.main_character[JSON.stringify({id})]={count:1};
    fresh.lamplight={schema:1,lit:false,oil:0,noticed:{}};
    writeFileSync(fixture.path,Buffer.from(JSON.stringify(fresh),'utf8').toString('base64'));
    await c.tool('game_load',{path:fixture.path});
    const fundedBefore=(await c.tool('game_status')).stateHash;
    const funded=await c.tool('game_quote',{command:'lamp.toggle'});
    assert.equal(funded.quote.eligible,true);assert.equal(funded.quote.spend,1);
    await c.tool('game_quote',{command:'lamp.toggle'});
    assert.equal((await c.tool('game_status')).stateHash,fundedBefore,'funded quotes do not spend oil or light lamp; old unmarked export imports');
    await c.tool('game_new',{sessionId:'other',seed:31});
    const otherTime=(await c.tool('game_status',{sessionId:'other'})).time;
    await c.tool('game_save',{sessionId:'other'});
    const otherSave=await c.tool('game_status',{sessionId:'other'});
    await c.tool('game_step',{minutes:8});
    assert.deepEqual((await c.tool('game_status',{sessionId:'other'})).time,otherTime,'clocks are isolated');
    assert.equal((await c.tool('game_status',{sessionId:'other'})).stateHash,otherSave.stateHash,'save storage is isolated');
    const ownExport=await c.tool('game_export');
    await c.tool('game_step',{sessionId:'other',minutes:12});
    await c.tool('game_load',{path:ownExport.path});
    await c.tool('game_save',{sessionId:'other'});
    const laterOther=(await c.tool('game_status',{sessionId:'other'})).time;
    await c.tool('game_reload',{sessionId:'other'});
    assert.deepEqual((await c.tool('game_status',{sessionId:'other'})).time,laterOther,'reload uses selected session storage');
    await c.tool('game_new',{seed:17});
    assert.deepEqual((await c.tool('game_status',{sessionId:'other'})).time,laterOther,'replacing default preserves other game');
    await c.tool('game_close',{sessionId:'other'});
    assert.equal((await c.rpc('tools/call',{name:'game_status',arguments:{sessionId:'other'}})).result.isError,true,'closed id cannot access default');
    assert.equal((await c.rpc('tools/call',{name:'game_new',arguments:{sessionId:''}})).result.isError,true,'invalid ids rejected');
    assert.equal((await c.tool('game_status')).sessionId,'default','omitted id preserves default session');
    console.log(JSON.stringify({slice:'quote/sessions',result:'PASS'}));
    await movesJourney(c);
    await frozenAndNative(c);
    await blockedRoutes(c);
    await hereGoRoundtrip(c);
    const a = await greetElder(c, 11);
    assert.ok(a.heroCreated);
    const looked = await c.tool('game_look');
    assert.ok(looked.actions.length > 0 && typeof looked.screen === 'string');
    const laterPage = await c.tool('game_look', {offset: 80});
    assert.ok(laterPage.actions.length > 0 && laterPage.actions[0].index === 80, 'later controls are exposed with stable absolute indices');
    await c.tool('game_click', {index: 0}).catch(() => {});   // index path must not crash the server
    // Compact view: baseline once, then deltas only, with indices valid against the full list.
    await c.tool('game_new', {seed: 11, sessionId: 'compact'});
    const base = await c.tool('game_look', {sessionId: 'compact', view: 'compact'});
    assert.equal(base.baseline, true);
    const again = await c.tool('game_look', {sessionId: 'compact', view: 'compact'});
    assert.equal(again.baseline, false);
    assert.equal(again.addedLineCount, 0);
    assert.equal(again.newActionCount, 0, 'unchanged screen reports no delta');
    const fullView = await c.tool('game_look', {sessionId: 'compact'});
    assert.ok(fullView.screen.length > 4 * JSON.stringify(again).length, 'compact reply is far smaller than the full one');
    const stepDelta = await c.tool('game_step', {sessionId: 'compact', minutes: 30, view: 'compact'});
    assert.ok(stepDelta.addedLineCount > 0 && stepDelta.addedLineCount < 40 && stepDelta.time.minute === 30, 'step delta carries the new clock line');
    const talk = (await c.tool('game_look', {sessionId: 'compact', view: 'compact'}));
    const fullNow = await c.tool('game_look', {sessionId: 'compact', offset: 0});
    const dlg = fullNow.actions.find(a => /^\[data-nearby-verb="talk:/.test(a.key));
    if(dlg) {
        const d = await c.tool('game_click', {sessionId: 'compact', index: dlg.index, view: 'compact'});
        for(const a of d.newActions) assert.equal((await c.tool('game_look', {sessionId: 'compact'})).actionCount > a.index, true, 'new action index is valid in the full list');
        assert.equal(d.baseline, false);
    }
    assert.equal(talk.baseline, false);
    await c.tool('game_close', {sessionId: 'compact'});
    const b = await greetElder(c, 11);
    assert.equal(b.hash, a.hash, 'same seed and actions, same save');
    // Export itself touches state (reward timers), so compare with a save taken just after it.
    const exported = await c.tool('game_export');
    const secondExport = await c.tool('game_export');
    assert.notEqual(secondExport.path, exported.path, 'exports cannot overwrite each other at the same virtual instant');
    const atExport = (await c.tool('game_status')).time;
    await c.tool('game_step', {minutes: 60});
    assert.notDeepEqual((await c.tool('game_status')).time, atExport, 'time passes');
    await c.tool('game_load', {path: exported.path});
    const after = await c.tool('game_status');
    assert.deepEqual(after.time, atExport, 'export then load returns to the exported moment');
    assert.ok((await c.tool('game_save')).heroCreated, 'same hero after load');
    const resumed = await c.tool('game_new', {path: exported.path, seed: 11});
    assert.deepEqual(resumed.time, atExport, 'game_new path decodes an MCP export through the native import route');
    assert.equal(resumed.started, true);
    assert.ok((await c.tool('game_save')).heroCreated, 'same hero after resume');
    const bad = (await c.rpc('tools/call', {name: 'game_load', arguments: {path: '/etc/passwd'}})).result;
    assert.equal(bad.isError, true, 'paths outside the export folder are refused');
    const noted = await c.tool('game_report_limit', {wanted: 'a screenshot of the village', blockedBy: 'no browser here', workaround: 'read game_look text'});
    assert.equal(noted.ledgerEntries, 1);
    assert.match(readFileSync(LEDGER, 'utf8'), /screenshot of the village/);
    await fasterTime(c);
    await stepReceipt(c);
    await longStepHeartbeat();
    await loopReload(c);
    await seededScenarios(c);
    await worldFixtures(c);
    await worktreeCheckout(c);
    console.log(JSON.stringify({result: 'PASS', hash: a.hash, tools: list.length}));
    }
} finally { await c.close(); }
