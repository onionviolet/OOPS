// A scratch folder that goes when the test's process ends, passed or failed. Links inside go; what they point to stays.
// YAIRPG_KEEP_TEMP=1 keeps them, for looking at what a failing test wrote.
import {mkdtempSync, rmSync} from 'node:fs';

const made = [];
export function tempDir(prefix) {
    if (!made.length) process.on('exit', () => {
        if (process.env.YAIRPG_KEEP_TEMP) return;
        for (const dir of made) try {rmSync(dir, {recursive: true, force: true, maxRetries: 3});} catch {}
    });
    const dir = mkdtempSync(prefix);
    made.push(dir);
    return dir;
}
