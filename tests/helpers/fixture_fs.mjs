// Disposable fixture dependencies: keep directory links cheap without requiring Windows symlink privileges.
// File dependencies are immutable inputs to these tests, so Windows copies them; mutable source is copied by each caller.
import {copyFile, symlink} from 'node:fs/promises';
import {copyFileSync, cpSync, symlinkSync} from 'node:fs';
import {resolve} from 'node:path';
export const linkFixtureInput = (source, target, type = 'file') => process.platform === 'win32'
    ? type === 'dir' ? symlink(resolve(source), target, 'junction') : copyFile(source, target)
    : symlink(source, target, type);
// Synchronous staging callers retain the same input identity and link policy.
export const linkFixtureInputSync = (source, target, type = 'file') => process.platform === 'win32'
    ? type === 'dir' ? symlinkSync(resolve(source), target, 'junction') : copyFileSync(source, target)
    : symlinkSync(source, target, type);
// Recursive copy of a source tree into a disposable fixture. Measured on Windows (Node 22, 2026-11-29): the async
// fs.promises.cp copies src/ (2,064 files) in 39-54 s while the machine is busy; the same copy with cpSync takes 3 s.
// Each native fixture test copies src and scripts, so the async copy alone ran past the per-test timeout under the full run.
export const copyFixtureTree = async (source, target) => cpSync(source, target, {recursive: true});
