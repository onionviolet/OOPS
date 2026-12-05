#!/usr/bin/env node
// Installs .git/hooks/pre-commit so every commit runs scripts/precommit_scan.mjs on the staged diff.
// The hook lives in git's common dir, so the main checkout and all worktrees share it. It skips quietly on a
// branch that lacks the scan script. Usage: node scripts/install_precommit_hook.mjs [--force] [--remove]
// Refuses to overwrite a different existing pre-commit hook unless --force is given.
import {execFileSync} from 'node:child_process';
import {chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const HOOK = `#!/bin/sh
# yairpg precommit scan (installed by scripts/install_precommit_hook.mjs)
scan="$(git rev-parse --show-toplevel)/scripts/precommit_scan.mjs"
[ -f "$scan" ] || exit 0
exec node "$scan" --quiet
`;

export function installHook({cwd = process.cwd(), force = false, remove = false} = {}) {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {cwd, encoding: 'utf8'}).trim();
    const file = path.join(common, 'hooks', 'pre-commit');
    const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (remove) {
        if (current === HOOK || (current !== null && force)) { rmSync(file); return {code: 0, msg: `removed ${file}`}; }
        return {code: current === null ? 0 : 1, msg: current === null ? 'no pre-commit hook installed' : `${file} is not this hook; use --force to remove it`};
    }
    if (current === HOOK) return {code: 0, msg: `already installed at ${file}`};
    if (current !== null && !force) return {code: 1, msg: `${file} exists and differs; not overwriting (use --force)`};
    mkdirSync(path.dirname(file), {recursive: true});
    writeFileSync(file, HOOK);
    chmodSync(file, 0o755);
    return {code: 0, msg: `installed ${file}`};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    const r = installHook({cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), force: argv.includes('--force'), remove: argv.includes('--remove')});
    (r.code ? console.error : console.log)(`install_precommit_hook: ${r.msg}`);
    process.exitCode = r.code;
}
