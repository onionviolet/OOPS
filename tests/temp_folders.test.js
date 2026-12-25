// Tests used to leave gigabytes of copied source and bundles in the Mac's temp folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tempDir} from './helpers/temp_dir.mjs';
import {runFolder} from '../scripts/test_suite.mjs';

const helper = new URL('./helpers/temp_dir.mjs', import.meta.url).href;
const child = (base, body, env = {}) => spawnSync(process.execPath, ['--input-type=module', '-e', `import {tempDir} from ${JSON.stringify(helper)};${body}`],
    {env: {...process.env, YAIRPG_KEEP_TEMP: '', ...env, BASE: base}, encoding: 'utf8'});

test('a scratch folder goes when its test ends, also when it fails, and what it links to stays', () => {
    const base = tempDir(join(tmpdir(), 'temp-folders-')), kept = join(base, 'kept'); mkdirSync(kept); writeFileSync(join(kept, 'a'), '1');
    const make = `const d = tempDir(process.env.BASE + '/one-');const fs = await import('node:fs');fs.writeFileSync(d + '/x', '1');fs.symlinkSync(process.env.BASE + '/kept', d + '/link');`;
    assert.equal(child(base, make).status, 0);
    assert.notEqual(child(base, make + `throw Error('a failing test');`).status, 0);
    assert.deepEqual(readdirSync(base), ['kept']);
    assert.ok(existsSync(join(kept, 'a')));
    child(base, make, {YAIRPG_KEEP_TEMP: '1'});
    assert.equal(readdirSync(base).length, 2, 'kept when asked');
});

test('a full run names what its tests left, removes its own folder, and clears one a killed run left', () => {
    const base = tempDir(join(tmpdir(), 'temp-folders-')), dead = spawnSync(process.execPath, ['-e', '']).pid;
    for (const name of [`yairpg-run-${dead}-AAAAAA`, `yairpg-run-${process.ppid}-BBBBBB`, 'yairpg-mirror-CCCCCC', 'yairpg-headless']) mkdirSync(join(base, name));
    const run = runFolder(base);
    assert.deepEqual(readdirSync(base).sort(), [`yairpg-run-${process.ppid}-BBBBBB`, 'yairpg-mirror-CCCCCC', 'yairpg-headless', run.dir.slice(base.length + 1)].sort(), 'only the dead run’s folder went');
    assert.equal(run.env.TMPDIR, run.dir);
    mkdirSync(join(run.dir, 'yairpg-snap-ud-DDDDDD')); mkdirSync(join(run.dir, 'node-compile-cache')); mkdirSync(join(run.dir, 'yairpg-headless'));
    assert.deepEqual(run.finish(), ['yairpg-snap-ud-DDDDDD']);
    assert.equal(existsSync(run.dir), false);
});
