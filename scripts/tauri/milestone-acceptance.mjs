#!/usr/bin/env node
// Replay milestone routes against a frozen candidate using the installed macOS host.
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {encodeSaveFile} from '../../src/save_files.js';
import {readStored} from '../../src/save_storage_codec.js';
import snapshots from './snapshot.cjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const {positionals: [candidateArg, destinationArg], values: options} = parseArgs({allowPositionals: true, options: {
    app: {type: 'string'}, route: {type: 'string', default: 'fang-return'}, fixture: {type: 'string'},
}});
assert(candidateArg && destinationArg, 'Usage: node scripts/tauri/milestone-acceptance.mjs <built candidate> <new proof.json> [--app path] [--route fang-return|klein-return|harry-return|gu-wall|fang-kitchen|klein-office|harry-school|tingen-clerk|gu-keeper] [--fixture path]');
assert(['fang-return', 'klein-return', 'harry-return', 'gu-wall', 'fang-kitchen', 'klein-office', 'harry-school', 'tingen-clerk', 'gu-keeper'].includes(options.route));
const fresh = ['tingen-clerk', 'gu-keeper'].includes(options.route);
const startsEmpty = fresh || (options.route === 'harry-return' && !options.fixture);
const candidate = resolve(candidateArg);
const destination = resolve(destinationArg);
const app = resolve(options.app || join(homedir(), 'Applications/Yet Another Idle RPG.app'));
const plist = name => execFileSync('plutil', ['-extract', name, 'raw', '-o', '-', join(app, 'Contents/Info.plist')], {encoding: 'utf8'}).trim();
const identifier = plist('CFBundleIdentifier');
const executable = plist('CFBundleExecutable');
assert.equal(identifier, 'local.yairpg.tauri');
assert.equal(executable, 'yairpg-tauri');
const binary = join(app, 'Contents', 'MacOS', executable);
execFileSync('codesign', ['--verify', '--strict', app]);
const fileHash = filename => createHash('sha256').update(readFileSync(filename)).digest('hex');
const bundleSha256 = fileHash(join(candidate, 'dist/bundle.js'));
assert(startsEmpty || options.route === 'fang-return' || options.fixture, 'The selected route needs a save fixture');
assert(!startsEmpty || !options.fixture, 'The selected route starts in an empty profile');
const input = startsEmpty ? null : options.fixture || join(root, 'scripts/save_gate_fixtures/fang-first-night.save.json');
const fixtureSha256 = input ? fileHash(input) : null;
if (options.route === 'fang-return') assert.equal(fixtureSha256, 'ea22d85a40cec94cb79b88b66e7fe0752a99608676aef845a13d87d5952d5db5');
const page = readFileSync(new URL('./milestone-acceptance-page.js', import.meta.url), 'utf8');
const output = {
    schema: 'oops-m4-installed/1',
    host: {app, identifier, executable, version: plist('CFBundleShortVersionString'), binarySha256: fileHash(binary)},
    os: execFileSync('sw_vers', ['-productVersion'], {encoding: 'utf8'}).trim(),
    bundleSha256, route: options.route, fixtureSha256, launches: [],
};
const scratch = mkdtempSync(join(root, '.local/m4-installed-'));
const profile = join(scratch, 'profile');
const transferProfile = join(scratch, 'transfer');
const storeRoot = join(homedir(), 'Library/WebKit', executable, 'WebsiteDataStore');
const wall = options.route === 'harry-return' ? Date.UTC(2026, 11, 3, 14) : new Date(2026, 10, 26, 9).getTime();
const away = wall + 8 * 3600 * 1000;
const hostEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('YAIRPG_')));

function readEvents(report) {
    try {
        return readFileSync(report, 'utf8').split('\n').filter(Boolean).flatMap(line => {
            try { return [JSON.parse(line)]; } catch {
                // The host can append two asset reports before either writer appends a newline.
                return line.split(/(?<=\})(?=\{)/).map(value => {
                    try { return JSON.parse(value); } catch { return {type: 'invalid-report'}; }
                });
            }
        });
    } catch (err) {
        if (err.code !== 'ENOENT') throw err;
        return [];
    }
}

async function launch({phase, clock, profile, file, expected}) {
    const report = join(scratch, `${phase}.jsonl`);
    const script = join(scratch, `${phase}.js`);
    const log = join(scratch, `${phase}.log`);
    const config = {phase, clock, file, expected, build: output.frozenBuild, bundleSha256};
    writeFileSync(script, `globalThis.milestoneAcceptance = ${JSON.stringify(config)};\n${page}`);
    const descriptor = openSync(log, 'wx');
    let child;
    try {
        child = spawn(binary, [], {stdio: ['ignore', descriptor, descriptor], env: {
            ...hostEnv, YAIRPG_HIDDEN: '1', YAIRPG_FROZEN: '1', YAIRPG_USER_DATA: profile,
            YAIRPG_URL: 'yairpg://localhost/index.html?test_hooks=1',
            YAIRPG_REPORT: report, YAIRPG_HARNESS_SCRIPT: script,
        }});
    } finally { closeSync(descriptor); }
    const exited = new Promise(resolve => {
        child.once('exit', (code, signal) => resolve({code, signal}));
        child.once('error', error => resolve({error: error.message}));
    });
    const playsLongRoute = phase === 'harry-household' || phase.endsWith('-return');
    const deadline = setTimeout(() => child.kill('SIGKILL'), playsLongRoute ? 180_000 : 90_000);
    const exit = await exited;
    clearTimeout(deadline);
    const events = readEvents(report);
    const result = events.find(row => row.type === 'check');
    const assetMisses = [...new Set(events.filter(event => event.type === 'miss').map(event => event.path))];
    const checks = events.filter(event => !['store', 'attention', 'miss'].includes(event.type)).map(({exportFile, ...event}) => event);
    output.launches.push({phase, exit, assetMisses, events: checks});
    assert.equal(exit.code, 0, `${phase}: ${JSON.stringify(exit)}`);
    const failure = events.find(row => row.type === 'failed' || row.type === 'invalid-report');
    assert(!failure, `${phase}: ${JSON.stringify(failure)}`);
    assert(result, `${phase} returned no result`);
    assert.deepEqual(result.errors, [], `${phase} page errors`);
    console.log(`${phase}: ${result.route}`);
    return result;
}

let keepScratch = true;
try {
    output.frozenBuild = snapshots.makeSnapshot(candidate, profile).id;
    const file = input ? encodeSaveFile(readStored(readFileSync(input, 'utf8'))) : null;
    output.setup = startsEmpty ? 'Empty installed WebView profile' : 'File Import through the installed WebView';
    if (options.route.endsWith('-return')) {
        const lead = options.route.split('-')[0];
        const setupPhase = {fang: 'fang-sleep', klein: 'klein-lesson', harry: 'harry-household'}[lead];
        assert.equal(snapshots.makeSnapshot(candidate, transferProfile).id, output.frozenBuild);
        await launch({phase: setupPhase, clock: wall, profile, file});
        const played = await launch({phase: options.route, clock: away, profile});
        await launch({phase: `${lead}-relaunch`, clock: away, profile, expected: played.facts});
        const transfer = await launch({phase: `${lead}-transfer`, clock: away, profile: transferProfile, file: played.exportFile, expected: played.facts});
        assert.equal(transfer.fileImported, true);
    } else if (fresh) {
        const played = await launch({phase: options.route, clock: wall, profile});
        await launch({phase: `${options.route}-relaunch`, clock: wall, profile, expected: played.facts});
    } else if (options.route === 'fang-kitchen') {
        await launch({phase: 'fang-kitchen-setup', clock: wall, profile, file});
        await launch({phase: 'fang-kitchen', clock: wall, profile});
    } else {
        const result = await launch({phase: options.route, clock: wall, profile, file});
        assert.equal(result.fileImported, true);
    }
    keepScratch = false;
} finally {
    writeFileSync(destination, JSON.stringify(output, null, 2) + '\n', {flag: 'wx'});
    for (const path of [profile, transferProfile]) {
        const id = createHash('sha256').update(path).digest('hex').slice(0, 32);
        const uuid = `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
        rmSync(join(storeRoot, uuid), {recursive: true, force: true});
    }
    if (keepScratch) console.error(`Launch logs: ${scratch}`);
    else rmSync(scratch, {recursive: true, force: true});
}
