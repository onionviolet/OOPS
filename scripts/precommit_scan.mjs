#!/usr/bin/env node
// Fast diff scan before a commit or push: secrets, conflict markers, oversized files, .local/ paths (block);
// home paths, new console.log/debugger, new TODO/FIXME (warn). Reads added lines only, so it stays well under 2 s.
// Reason: no scan of this kind existed (searched scripts/ and .github/ for key shapes, none found), and a leaked
// key or conflict marker is cheap to stop at the commit and expensive after a push to the public fork.
// Usage: node scripts/precommit_scan.mjs [--base <rev>] [--cwd <dir>] [--quiet]
//   default: the staged index (git diff --cached). --base X scans X...HEAD (the push range, used by push_gate).
// Opt-out: a line containing "precommit-scan: allow" in any comment syntax is skipped for content checks.
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const MAX_BYTES = 5 * 1024 * 1024;
export const ALLOW = 'precommit-scan: allow';
// Paths whose content is generated or opaque. The .local/ and env-file rules still apply to them.
const CONTENT_SKIP = [/^dist\//, /\.map$/, /(^|\/)package-lock\.json$/];
// dist/ is checked in on purpose (bundle.js is 12 MB, its map 34 MB, and push_gate verifies the rebuild matches),
// so the size limit skips it. Without this exemption every commit that rebuilds the bundle would block.
const SIZE_EXEMPT = /^dist\//;
const SKIP_PATHSPEC = [':(exclude)dist', ':(exclude)*.map', ':(exclude)package-lock.json'];

const SECRET_SHAPES = [
    ['Anthropic key', /(?<![A-Za-z0-9_-])sk-ant-[A-Za-z0-9_-]{20,}/],
    ['OpenAI-style key', /(?<![A-Za-z0-9_-])sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/],
    ['AWS access key id', /(?<![A-Za-z0-9])(?:AKIA|ASIA)[0-9A-Z]{16}(?![A-Za-z0-9])/],
    ['GitHub token', /(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/],
    ['Slack token', /(?<![A-Za-z0-9])xox[abprs]-[A-Za-z0-9-]{10,}/],
    ['private key header', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/],
];
// A match that spells out it is a placeholder is not a leak (AWS docs use ...EXAMPLE).
const OBVIOUS_FAKE = /EXAMPLE|FAKE|DUMMY|PLACEHOLDER|XXXX|REDACTED|YOUR[_-]?KEY/i;
const ENV_FILE = /(^|\/)\.env(\.[^/]+)?$/;
const ENV_TEMPLATE = /\.(example|sample|template|dist|defaults?)$/i;
const ENV_SECRET_LINE = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*(?:SECRET|TOKEN|KEY|PASSWORD|PASSWD|PWD)[A-Z0-9_]*)\s*=\s*(['"]?)([^\s'"#]+)\2/;
const ENV_PLACEHOLDER = /^(?:changeme|change[-_]me|your[-_].*|xxx+|\*+|<.*>|\$\{.*\}|\$\(.*\)|todo|none|null|undefined|test|dummy|example.*)$/i;
const CONFLICT_OPEN = '<'.repeat(7) + ' ', CONFLICT_CLOSE = '>'.repeat(7) + ' ', CONFLICT_MID = '='.repeat(7);
const HOME_PATH = /\/Users\/[A-Za-z0-9._-]+\//; // precommit-scan: allow
// This repository is public. Links to other people's Discord messages, and notes drawn from them, stay local.
const DISCORD_MESSAGE = /discord(?:app)?\.com\/channels\/\d+\/\d+/; // precommit-scan: allow
const DISCORD_NOTE = /^docs\/(?:.*\/)?[^/]*discord[^/]*\.(?:md|html)$/i;
const JS_FILE = /\.(?:m?js|cjs)$/;
const DEBUG_CALL = /(?<![\w.$])console\.log\(|(?<![\w.$])debugger\b/; // precommit-scan: allow
const TODO_MARK = /\b(?:TODO|FIXME)\b/; // precommit-scan: allow

const git = (cwd, args, input) => execFileSync('git', args, {cwd, encoding: 'utf8', maxBuffer: 1 << 30, input, stdio: ['pipe', 'pipe', 'pipe']});

/** Pure: added lines per file from a unified=0 diff. Returns [{file, line, text}]. */
export function parseAdded(diff) {
    const out = [];
    let file = null, line = 0, inHunk = false;
    for (const raw of diff.split('\n')) {
        if (raw.startsWith('diff --git ')) { file = null; inHunk = false; continue; }
        if (!inHunk) {
            if (raw.startsWith('+++ ')) file = raw.startsWith('+++ b/') ? raw.slice(6) : null;
            else if (raw.startsWith('@@')) { inHunk = true; line = Number(/\+(\d+)/.exec(raw)?.[1] ?? 0); }
            continue;
        }
        if (raw.startsWith('@@')) { line = Number(/\+(\d+)/.exec(raw)?.[1] ?? 0); continue; }
        if (raw.startsWith('+')) { if (file) out.push({file, line, text: raw.slice(1)}); line++; }
    }
    return out;
}

/** Pure: findings for added lines. {blocks, warns}, each {file, line, msg}. */
export function scanLines(added) {
    const blocks = [], warns = [], conflictFiles = new Set(), mids = [];
    for (const {file, line, text} of added) {
        if (CONTENT_SKIP.some(re => re.test(file)) || text.includes(ALLOW)) continue;
        for (const [name, re] of SECRET_SHAPES) {
            const m = re.exec(text);
            if (m && !OBVIOUS_FAKE.test(m[0])) blocks.push({file, line, msg: `${name} in added line`});
        }
        if (ENV_FILE.test(file)) {
            const m = ENV_SECRET_LINE.exec(text);
            if (m && m[3].length >= 8 && !ENV_PLACEHOLDER.test(m[3]) && !OBVIOUS_FAKE.test(m[3])) blocks.push({file, line, msg: `${m[1]} has a value in an env file`});
        }
        if (text.startsWith(CONFLICT_OPEN) || text.startsWith(CONFLICT_CLOSE)) { blocks.push({file, line, msg: 'git conflict marker'}); conflictFiles.add(file); }
        else if (text === CONFLICT_MID) mids.push({file, line});
        if (DISCORD_MESSAGE.test(text)) blocks.push({file, line, msg: 'link to a Discord message (keep community research local)'});
        if (HOME_PATH.test(text)) warns.push({file, line, msg: 'absolute /Users/ home path'}); // precommit-scan: allow
        if (/^(?:src|scripts)\//.test(file) && JS_FILE.test(file) && !/^\s*(?:\/\/|\/?\*)/.test(text) && DEBUG_CALL.test(text)) warns.push({file, line, msg: 'new console.log or debugger'}); // precommit-scan: allow
        if (TODO_MARK.test(text)) warns.push({file, line, msg: 'new TODO or FIXME'}); // precommit-scan: allow
    }
    for (const m of mids) if (conflictFiles.has(m.file)) blocks.push({...m, msg: 'git conflict marker (separator)'});
    return {blocks, warns};
}

/** Pure: file-level findings from [{path, size}]. */
export function scanFiles(files) {
    const blocks = [];
    for (const {path: p, size} of files) {
        if (/(^|\/)\.local\//.test(p)) blocks.push({file: p, line: 0, msg: 'path under .local/ (scratch stays untracked)'});
        if (DISCORD_NOTE.test(p)) blocks.push({file: p, line: 0, msg: 'Discord research note (keep it local, this repository is public)'});
        if (size > MAX_BYTES && !SIZE_EXEMPT.test(p)) blocks.push({file: p, line: 0, msg: `${(size / 1048576).toFixed(1)} MB, over the ${MAX_BYTES / 1048576} MB limit`});
        if (ENV_FILE.test(p) && !ENV_TEMPLATE.test(p)) blocks.push({file: p, line: 0, msg: 'env file staged (only .env.example-style templates belong in git)'});
    }
    return blocks;
}

function changedFiles(cwd, range) {
    const raw = git(cwd, ['diff', ...range, '--raw', '-z', '--no-renames', '--no-ext-diff', '--diff-filter=ACMRT']).split('\0').filter(Boolean);
    const entries = [];
    for (let i = 0; i + 1 < raw.length; i += 2) entries.push({sha: raw[i].split(' ')[3], path: raw[i + 1]});
    if (!entries.length) return [];
    const sizes = git(cwd, ['cat-file', '--batch-check=%(objectsize)'], entries.map(e => e.sha).join('\n') + '\n').split('\n');
    return entries.map((e, i) => ({path: e.path, size: Number(sizes[i]) || 0}));
}

/** Scan the staged index (default) or the push range `${base}...HEAD`. */
export function scanDiff({cwd = process.cwd(), base = null} = {}) {
    const t0 = Date.now();
    const range = base ? [`${base}...HEAD`] : ['--cached'];
    const files = changedFiles(cwd, range);
    const diff = git(cwd, ['diff', ...range, '--unified=0', '--no-color', '--no-ext-diff', '--no-renames', '--diff-filter=ACMRT', '--', '.', ...SKIP_PATHSPEC]);
    const lines = scanLines(parseAdded(diff));
    return {files: files.length, blocks: [...scanFiles(files), ...lines.blocks], warns: lines.warns, ms: Date.now() - t0};
}

export function formatReport(result, {maxWarns = 15} = {}) {
    const at = f => `${f.file}${f.line ? `:${f.line}` : ''}`;
    const out = result.blocks.map(f => `precommit scan: BLOCK ${at(f)}: ${f.msg}`);
    result.warns.slice(0, maxWarns).forEach(f => out.push(`precommit scan: warn ${at(f)}: ${f.msg}`));
    if (result.warns.length > maxWarns) out.push(`precommit scan: warn ... ${result.warns.length - maxWarns} more`);
    out.push(`precommit scan: ${result.files} file(s), ${result.blocks.length} block(s), ${result.warns.length} warning(s), ${result.ms} ms${result.blocks.length ? `. Add "${ALLOW}" on a line to skip a false positive.` : ''}`);
    return out.join('\n');
}

function main(argv) {
    const opt = {cwd: process.cwd(), base: null, quiet: false};
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--base') opt.base = argv[++i];
        else if (argv[i] === '--cwd') opt.cwd = path.resolve(argv[++i]);
        else if (argv[i] === '--quiet') opt.quiet = true;
        else { console.error(`precommit_scan: unknown argument ${argv[i]}`); return 2; }
    }
    const result = scanDiff(opt);
    if (!opt.quiet || result.blocks.length || result.warns.length) console.log(formatReport(result));
    return result.blocks.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
