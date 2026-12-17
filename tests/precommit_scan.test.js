import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {scanDiff, scanLines, parseAdded, formatReport} from '../scripts/precommit_scan.mjs';
import {HOOK, installHook} from '../scripts/install_precommit_hook.mjs';

const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/precommit_scan.mjs');
// Key shapes are built by concatenation so this file holds no key-shaped literal.
const FAKE_AWS = 'AK' + 'IA' + 'Q7ZK3M9XW2PLR4TN';
const FAKE_GH = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const FAKE_ANT = 'sk' + '-ant-' + 'api03-Zq8Wm4Xc7Vb2Nk9Lp3Rt6Yh1';
const FAKE_SLACK = 'xo' + 'xb-' + '1234567890-abcdefGHIJ';
const FAKE_PEM = '-----' + 'BEGIN RSA PRIVATE KEY' + '-----';

function repo() {
    const dir = mkdtempSync(path.join(tmpdir(), 'precommit-scan-'));
    const git = (...a) => execFileSync('git', a, {cwd: dir, encoding: 'utf8'});
    git('init', '-q');
    git('config', 'user.email', 't@example.test'); git('config', 'user.name', 't');
    writeFileSync(path.join(dir, 'seed.txt'), 'seed\n');
    git('add', '.'); git('commit', '-qm', 'seed');
    const put = (rel, body) => {
        mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
        writeFileSync(path.join(dir, rel), body);
        git('add', '-f', rel);
    };
    return {dir, git, put, done: () => rmSync(dir, {recursive: true, force: true})};
}
const cli = dir => spawnSync(process.execPath, [script], {cwd: dir, encoding: 'utf8'});

test('normal slice passes with exit 0 and finishes under 2 s', () => {
    const r = repo();
    try {
        r.put('src/a.js', 'export const a = 1;\n');
        r.put('docs/n.md', '# Notes\nplain prose\n');
        const t0 = Date.now();
        const out = cli(r.dir);
        const ms = Date.now() - t0;
        assert.equal(out.status, 0, out.stdout + out.stderr);
        assert.match(out.stdout, /0 block\(s\), 0 warning\(s\)/);
        assert.ok(ms < 2000, `scan took ${ms} ms`);
    } finally { r.done(); }
});

test('secrets block with file:line', () => {
    const r = repo();
    try {
        r.put('src/k.js', `const a = 1;\nconst k = '${FAKE_AWS}';\n`);
        r.put('docs/t.md', `token ${FAKE_GH}\n${FAKE_ANT}\n${FAKE_SLACK}\n${FAKE_PEM}\n`);
        const out = cli(r.dir);
        assert.equal(out.status, 1);
        assert.match(out.stdout, /BLOCK src\/k\.js:2: AWS access key id/);
        assert.match(out.stdout, /BLOCK docs\/t\.md:1: GitHub token/);
        assert.match(out.stdout, /BLOCK docs\/t\.md:2: Anthropic key/);
        assert.match(out.stdout, /BLOCK docs\/t\.md:3: Slack token/);
        assert.match(out.stdout, /BLOCK docs\/t\.md:4: private key header/);
    } finally { r.done(); }
});

test('obviously fake and short test strings do not block', () => {
    const r = repo();
    try {
        r.put('tests/x.js', "env({ANTHROPIC_API_KEY: 'sk-ant-test'});\nconst aws = 'AKIAIOSFODNN7EXAMPLE';\nconst tk = 'task-force-alpha-bravo-charlie-delta-echo';\n");
        const out = cli(r.dir);
        assert.equal(out.status, 0, out.stdout);
    } finally { r.done(); }
});

test('env file blocks; env template blocks only real values', () => {
    const r = repo();
    try {
        r.put('.env', 'PORT=3000\n');
        r.put('cfg/.env.example', 'API_KEY=your_key_here\nDB_PASSWORD=\nAUTH_TOKEN=hunter2hunter2hunter2\n');
        const res = scanDiff({cwd: r.dir});
        const msgs = res.blocks.map(b => `${b.file}:${b.line} ${b.msg}`);
        assert.ok(msgs.some(m => /^\.env:0 env file staged/.test(m)), msgs.join('\n'));
        assert.ok(msgs.some(m => /^cfg\/\.env\.example:3 AUTH_TOKEN/.test(m)), msgs.join('\n'));
        assert.equal(msgs.filter(m => m.startsWith('cfg/.env.example')).length, 1, msgs.join('\n'));
    } finally { r.done(); }
});

test('conflict markers block; a lone separator in prose does not', () => {
    const r = repo();
    try {
        r.put('src/c.js', ['a', '<'.repeat(7) + ' HEAD', 'b', '='.repeat(7), 'c', '>'.repeat(7) + ' branch', ''].join('\n'));
        r.put('docs/h.md', 'Title\n' + '='.repeat(7) + '\n');
        const res = scanDiff({cwd: r.dir});
        const files = res.blocks.map(b => `${b.file}:${b.line}`).sort();
        assert.deepEqual(files, ['src/c.js:2', 'src/c.js:4', 'src/c.js:6']);
    } finally { r.done(); }
});

test('file over 5 MB blocks, dist/ is exempt from the size limit', () => {
    const r = repo();
    try {
        r.put('data/big.bin', Buffer.alloc(5 * 1024 * 1024 + 1, 1));
        r.put('dist/bundle.js', Buffer.alloc(5 * 1024 * 1024 + 1, 97));
        const res = scanDiff({cwd: r.dir});
        assert.deepEqual(res.blocks.map(b => b.file), ['data/big.bin']);
        assert.match(res.blocks[0].msg, /MB/);
    } finally { r.done(); }
});

test('.local/ paths block', () => {
    const r = repo();
    try {
        r.put('.local/scratch/run.json', '{}\n');
        r.put('pkg/.local/x.txt', 'x\n');
        const res = scanDiff({cwd: r.dir});
        assert.deepEqual(res.blocks.map(b => b.file).sort(), ['.local/scratch/run.json', 'pkg/.local/x.txt']);
    } finally { r.done(); }
});

test('opt-out marker skips content checks on that line only', () => {
    const r = repo();
    try {
        r.put('src/o.js', `const ok = '${FAKE_AWS}'; // precommit-scan: allow\nconst bad = '${FAKE_AWS}';\n`);
        const res = scanDiff({cwd: r.dir});
        assert.deepEqual(res.blocks.map(b => b.line), [2]);
    } finally { r.done(); }
});

test('warnings print without blocking', () => {
    const r = repo();
    try {
        r.put('src/w.js', "console.log('x');\ndebugger;\n// TODO: later\nconst h = '/Users/someone/code';\n");
        r.put('tests/w.test.js', "console.log('ignored outside src and scripts');\n");
        const out = cli(r.dir);
        assert.equal(out.status, 0, out.stdout);
        assert.match(out.stdout, /warn src\/w\.js:1: new console\.log or debugger/);
        assert.match(out.stdout, /warn src\/w\.js:2: new console\.log or debugger/);
        assert.match(out.stdout, /warn src\/w\.js:3: new TODO or FIXME/);
        assert.match(out.stdout, /warn src\/w\.js:4: absolute \/Users\/ home path/);
        assert.doesNotMatch(out.stdout, /tests\/w\.test\.js/);
    } finally { r.done(); }
});

test('dist bundle and source maps skip content checks; deleted lines and unstaged files are ignored', () => {
    const r = repo();
    try {
        r.put('dist/bundle.js', `var k='${FAKE_AWS}';console.log(1);\n`);
        r.put('dist/bundle.js.map', `{"x":"${FAKE_GH}"}\n`);
        writeFileSync(path.join(r.dir, 'unstaged.js'), `const k='${FAKE_AWS}';\n`);
        assert.equal(scanDiff({cwd: r.dir}).blocks.length, 0);
        // A removed secret line is not an addition.
        r.put('src/d.js', `const k = '${FAKE_AWS}'; // precommit-scan: allow\n`);
        r.git('commit', '-qm', 'add allowed');
        r.put('src/d.js', 'const k = 1;\n');
        assert.equal(scanDiff({cwd: r.dir}).blocks.length, 0);
    } finally { r.done(); }
});

test('base mode scans the push range', () => {
    const r = repo();
    try {
        r.put('src/p.js', `const k = '${FAKE_AWS}';\n`);
        r.git('commit', '-qm', 'leak');
        assert.equal(scanDiff({cwd: r.dir}).blocks.length, 0, 'index is empty after commit');
        const res = scanDiff({cwd: r.dir, base: 'HEAD~1'});
        assert.equal(res.blocks.length, 1);
        assert.match(formatReport(res), /BLOCK src\/p\.js:1: AWS access key id/);
    } finally { r.done(); }
});

test('parseAdded keeps line numbers and treats a "++" content line as content', () => {
    const diff = ['diff --git a/f b/f', '--- a/f', '+++ b/f', '@@ -1,0 +5,2 @@', '+one', '+++two', ''].join('\n');
    assert.deepEqual(parseAdded(diff), [{file: 'f', line: 5, text: 'one'}, {file: 'f', line: 6, text: '++two'}]);
    assert.equal(scanLines([]).blocks.length, 0);
});

test('hook installer: installs, refuses a different hook without --force, removes', () => {
    const r = repo();
    try {
        const hook = path.join(r.dir, '.git/hooks/pre-commit');
        assert.equal(installHook({cwd: r.dir}).code, 0);
        assert.equal(readFileSync(hook, 'utf8'), HOOK);
        assert.equal(installHook({cwd: r.dir}).code, 0, 'idempotent');
        writeFileSync(hook, '#!/bin/sh\necho custom\n');
        const refused = installHook({cwd: r.dir});
        assert.equal(refused.code, 1);
        assert.equal(readFileSync(hook, 'utf8'), '#!/bin/sh\necho custom\n');
        assert.equal(installHook({cwd: r.dir, force: true}).code, 0);
        assert.equal(installHook({cwd: r.dir, remove: true}).code, 0);
        assert.equal(existsSync(hook), false);
    } finally { r.done(); }
});

test('Discord message links and Discord-named notes block; invites and ordinary notes pass', () => {
    const r = repo();
    const link = 'https://discord' + '.com/channels/123456789012345678/223456789012345678/323456789012345678';
    try {
        r.put('docs/research/ideas.md', 'An idea, paraphrased.\nhttps://discord.gg/example\n');
        assert.equal(cli(r.dir).status, 0);
        r.put('docs/research/ideas.md', `See [message](${link}).\n`);
        assert.match(cli(r.dir).stdout, /BLOCK docs\/research\/ideas\.md:1: link to a Discord message/);
        r.put('docs/research/ideas.md', 'clean\n');
        r.put('docs/research/x/DISCORD_IDEAS_2026-01-01.md', 'paraphrased\n');
        const out = cli(r.dir);
        assert.equal(out.status, 1);
        assert.match(out.stdout, /Discord research note/);
    } finally { r.done(); }
});
