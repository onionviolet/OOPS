// One-minute load average, with a Windows stand-in.
// os.loadavg() is always [0, 0, 0] on Windows, so the slot gate (--max-load), concurrencyFor and the merge queue's
// timeout scale never saw a busy machine there: a full suite started 28 files at once beside other lanes' suites, and the
// native fixture tests ran past their deadlines (measured 2026-11-29, risk R1). On Windows with an all-zero loadavg this
// samples CPU time over a short window and returns busy cores, the same unit a Unix load average counts.
// YAIRPG_HOST_LOAD_SAMPLE=off skips the sample (the slot_run tests mock loadavg and need it left alone).
import {cpus, loadavg} from 'node:os';

const SAMPLE_MS = 400;
const totals = () => cpus().reduce((a, {times: t}) => ({idle: a.idle + t.idle, all: a.all + t.user + t.nice + t.sys + t.idle + t.irq}), {idle: 0, all: 0});

/** Pure: busy cores between two totals() snapshots. */
export function busyCores(before, after, cores) {
    const all = after.all - before.all;
    return all > 0 ? Math.max(0, (1 - (after.idle - before.idle) / all) * cores) : 0;
}

export function hostLoad({platform = process.platform, load = loadavg(), env = process.env} = {}) {
    if (platform !== 'win32' || load.some(n => n > 0) || env.YAIRPG_HOST_LOAD_SAMPLE === 'off') return load[0];
    const before = totals();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, SAMPLE_MS);
    return busyCores(before, totals(), cpus().length);
}
