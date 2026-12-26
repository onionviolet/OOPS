// OB7/OB12, delegation ladder rung L1: a hired hand runs one standing job for a weekly wage. World-neutral (AR3/AR4):
// a world registers a job (registerHandJob) that knows its own plot, tool and stock; this file owns the hire record, the wage and the report.
// Slice `hired_hands@1` (SAVES note in the lane return): {hires: {jobId: record}, reports: [{at, text}], back?, wall?}. An untouched life writes no key.
//   record  {hand, name, wage, crop, pace, since, workedTo, paidThrough, cycleAt, status: active|ended, endedAt, endReason, cycles, yielded,
//            sellAbove?, paidInCrop?, at?, toWork?, held?}
//   sellAbove (additive, absent until a sell order is given): sell the job's stock above this many to the market; see hired_hands_plot.js.
// Work time (AWAY_FARM): a job keeps its own elapsed minutes, so closed time can move it without moving the calendar, neighbours or market.
//   since/workedTo/paidThrough/cycleAt/endedAt are work minutes; `at` is the game clock at the last settle (absent = workedTo, so older records load as they are).
//   toWork  closed minutes counted but not yet worked.   held  banked minutes already worked, so playing them does not work them again.
//   back  the unread passage for the return page.      wall  only after the device clock was set back: the latest time already counted.
// Time rules (OB4, ACR6/7):
//  - the wage is paid a week ahead, at hire and at each week boundary; work runs between boundaries, never per minute of play;
//  - a short purse is made up from the hand's own crop where the job allows it; if neither covers the week the arrangement ends AT that boundary:
//    nothing is owed, no debt row, no work after it;
//  - the hand reports through a Reports line (one per settle pass), not as instant knowledge.
import {registerDomain, domainRegistry} from './domain_registry.js';
import {savedAtMs, awayBankGain, awayBankBalance, awayBankSpending} from './away_bank_domain.js';
export const HIRED_HANDS_FAMILY = 'hired_hands@1';
export const WEEK = 7 * 1440; // minutes. Dial: weekly wage; a week is the trade's natural pay period in a village.
const REPORT_CAP = 8, PASS_CAP = 600;
// The setting for closed time. pace = work minutes per closed real second; 1 is what an open tab does. pace 0 is the old behaviour: a closed game stops the work.
// Not an accepted number: Weibao has not chosen between this and the whole village moving while away. maxDays is per absence.
export const AWAY_FARM = {pace: 1, maxDays: 28};
const nat = n => Number.isInteger(n) && n >= 0;
const jobs = new Map();
let slice = fresh();
let ports = null;
let wallMark = 0, unclaimed = false, flowListener = null;
const wallNow = () => ports?.now?.() ?? Date.now();
function fresh() { return {family: HIRED_HANDS_FAMILY, hires: {}, reports: []}; }
// job = {label, available(plan) -> '' | reason, candidates(plan) -> [{id, name, wage, pace, crops?, line}], contact(plan, hand) -> '' | reason,
//        busy(plan) -> '' | reason, hire(plan, rec), release(plan, rec), work(plan, rec, from, to, tally) -> void, report(rec, tally) -> text|null,
//        wageInKind?(plan, rec, coinsShort) -> units taken, homecoming?(plan, rec, tally) -> text|null, income(rec) -> {amount, unit, text}}
export function registerHandJob(id, job) {
    if (typeof id !== 'string' || !id || !job || ['available', 'candidates', 'work', 'hire', 'release'].some(k => typeof job[k] !== 'function')) throw Error('Invalid hand job.');
    jobs.set(id, Object.freeze({...job}));
}
// ports = {plan(0) -> {state, external, gameplay}, commit(plan), writable?(), blocked?(), logMessage?(text, kind), now?()}
export function configureHiredHands(p) { ports = p; }
// One place that says what the work moved: fn(plan, {job, crop, cameIn, sown, wagesCoins, wagesCrop, sold, soldCoins}), inside the same save as the work.
// A barn can listen here later. Today the crop still goes to the player's own store.
export function onFarmFlow(fn) { flowListener = fn; }
export function migrateHiredHands(s) {
    if (!s || s.family !== HIRED_HANDS_FAMILY) return fresh();
    const hires = {};
    for (const [id, r] of Object.entries(s.hires && typeof s.hires === 'object' ? s.hires : {})) {
        if (!id || !r || typeof r.hand !== 'string' || !nat(r.wage) || !nat(r.since) || !nat(r.workedTo) || !nat(r.paidThrough)) continue; // unreadable record: dropped
        hires[id] = {hand: r.hand, name: String(r.name || r.hand), wage: r.wage, crop: String(r.crop || ''), pace: Number.isFinite(r.pace) && r.pace > 0 ? r.pace : 1,
            since: r.since, workedTo: r.workedTo, paidThrough: r.paidThrough, cycleAt: nat(r.cycleAt) ? r.cycleAt : null,
            status: r.status === 'ended' ? 'ended' : 'active', endedAt: nat(r.endedAt) ? r.endedAt : null, endReason: typeof r.endReason === 'string' ? r.endReason : null,
            earned: nat(r.earned) ? r.earned : 0, cycles: nat(r.cycles) ? r.cycles : 0, yielded: nat(r.yielded) ? r.yielded : 0,
            ...Object.fromEntries(['paidInCrop', 'toWork', 'held'].filter(k => nat(r[k]) && r[k] > 0).map(k => [k, r[k]])),
            ...(nat(r.at) ? {at: r.at} : {}),
            ...(nat(r.sellAbove) ? {sellAbove: r.sellAbove} : {})}; // standing sell order (W11-E): written only when one is set
    }
    const reports = (Array.isArray(s.reports) ? s.reports : []).filter(x => x && nat(x.at) && typeof x.text === 'string' && x.text).slice(-REPORT_CAP).map(x => ({at: x.at, text: x.text}));
    const b = s.back, back = b && nat(b.at) && typeof b.job === 'string' && typeof b.text === 'string' && b.tally && typeof b.tally === 'object' ? structuredClone(b) : null;
    return {family: HIRED_HANDS_FAMILY, hires, reports, ...(back ? {back} : {}), ...(nat(s.wall) ? {wall: s.wall} : {})};
}
const isEmpty = s => !Object.keys(s.hires).length && !s.reports.length;
const say = (at, text) => { slice = {...slice, reports: [...slice.reports, {at, text}].slice(-REPORT_CAP)}; };
const coinWord = n => `${n} coin${n === 1 ? '' : 's'}`;
const SUMS = ['cycles', 'yielded', 'cameIn', 'sown', 'paid', 'inKind', 'sold', 'coins'];

// Pay one week ahead: coins first, then the job's own crop for what is short. Throws when neither covers it.
function payWeek(plan, rec, job) {
    const money = plan.external?.money;
    if (!Number.isFinite(money) || money < 0) throw Error('The purse cannot cover the wage.');
    const coins = Math.min(Math.floor(money), rec.wage);
    const inKind = coins < rec.wage ? job?.wageInKind?.(plan, rec, rec.wage - coins) || 0 : 0;
    if (coins < rec.wage && !inKind) throw Error('The purse and store cannot cover the wage.');
    // The coins leave the purse and are recorded as earned by the hand in the hire record. The villager's resident cash stays on its authored
    // transactions (management/validation.js checks it exactly), so a hand's wages are not added to it.
    plan.external.money = money - coins;
    rec.earned = (rec.earned || 0) + coins;
    if (inKind) rec.paidInCrop = (rec.paidInCrop || 0) + inKind;
    return {coins, inKind};
}
function endHire(plan, job, rec, at, reason) {
    rec.status = 'ended'; rec.endedAt = at; rec.endReason = reason;
    job.release?.(plan, rec);
}
// How far the work may now run, in work minutes. Game minutes since the last settle count, except banked ones already worked; closed minutes are added.
function workTime(rec, now) {
    let passed = Math.max(0, now - (rec.at ?? rec.workedTo));
    if (rec.held) {
        if (awayBankSpending()) { const skip = Math.min(rec.held, passed); rec.held -= skip; passed -= skip; }
        else rec.held = Math.min(rec.held, awayBankBalance()); // banked time used elsewhere never comes back through the clock
        if (!rec.held) delete rec.held;
    }
    const away = rec.toWork || 0;
    delete rec.toWork;
    return {target: rec.workedTo + passed + away, away};
}
function markClock(rec, now) { if (rec.workedTo === now) delete rec.at; else rec.at = now; }
// Settle one active record up to work minute `to`: work to each week boundary, then pay the next week or end there. Mutates the plan and the record.
function settleRec(plan, job, id, rec, to) {
    const tally = {noSeed: false, ended: null, first: rec.workedTo === rec.since, ...Object.fromEntries(SUMS.map(k => [k, 0]))};
    let guard = 0;
    while (rec.status === 'active' && rec.paidThrough <= to && guard++ < PASS_CAP) {
        const b = rec.paidThrough;
        job.work(plan, rec, rec.workedTo, b, tally); rec.workedTo = b;
        try { const wage = payWeek(plan, rec, job); rec.paidThrough = b + WEEK; tally.paid += wage.coins; tally.inKind += wage.inKind; }
        catch { endHire(plan, job, rec, b, 'unpaid'); tally.ended = 'unpaid'; }
    }
    if (rec.status === 'active' && rec.workedTo < to) { job.work(plan, rec, rec.workedTo, to, tally); rec.workedTo = to; }
    rec.cycles += tally.cycles; rec.yielded += tally.yielded;
    if (tally.cameIn || tally.sown || tally.paid || tally.inKind || tally.sold)
        flowListener?.(plan, {job: id, crop: rec.crop, cameIn: tally.cameIn, sown: tally.sown, wagesCoins: tally.paid, wagesCrop: tally.inKind, sold: tally.sold, soldCoins: tally.coins});
    return tally;
}
function reportLines(job, rec, tally, at) {
    const lines = [], text = job.report?.(rec, tally);
    if (text) lines.push({at, text});
    if (tally.ended) lines.push({at, text: `${rec.name} stopped coming: there was nothing to pay the wage with, so the arrangement is over. Nothing is owed.`});
    return lines;
}
// What the work did while the game was closed, kept for the return page. Homecomings not yet marked read add up.
function homecoming(plan, job, id, rec, tally, at) {
    const prior = slice.back, seen = domainRegistry.project('returnDigest')?.seenAt;
    const sum = {...tally};
    if (prior?.job === id && !(seen >= prior.at)) for (const k of SUMS) sum[k] += prior.tally[k] || 0;
    const text = job.homecoming?.(plan, rec, sum);
    return text ? {at, job: id, text, tally: Object.fromEntries(SUMS.map(k => [k, sum[k]]))} : null;
}
// Ties the banked minutes of this return to the work already counted for it. Runs once, before the first save, tick or spend can see them.
function claim() {
    if (!unclaimed) return;
    unclaimed = false;
    const gain = awayBankGain();
    for (const rec of Object.values(slice.hires)) {
        const held = Math.min(gain, rec.toWork || 0);
        if (rec.status === 'active' && held) rec.held = (rec.held || 0) + held;
    }
}
function tick() {
    if (!ports || ports.writable?.() === false) return;
    claim();
    const live = Object.entries(slice.hires).filter(([id, r]) => r.status === 'active' && jobs.has(id));
    if (!live.length) return;
    const plan = ports.plan(0), now = plan.state.clock, prior = slice;
    const next = structuredClone(slice.hires);
    let changed = false, back = null;
    const lines = [];
    for (const [id] of live) {
        const rec = next[id], job = jobs.get(id), {target, away} = workTime(rec, now);
        if (target <= rec.workedTo) { markClock(rec, now); continue; }
        const tally = settleRec(plan, job, id, rec, target);
        markClock(rec, now);
        changed = true;
        const home = away && (tally.ended || SUMS.some(k => tally[k])) ? homecoming(plan, job, id, rec, tally, now) : null;
        if (home) { back = home; lines.push({at: now, text: home.text}); }
        else lines.push(...reportLines(job, rec, tally, now));
    }
    slice = {...slice, hires: next, reports: [...slice.reports, ...lines].slice(-REPORT_CAP), ...(back ? {back} : {})};
    if (!changed) return; // only the bookkeeping moved; the next save carries it
    try { ports.commit(plan); } catch { slice = prior; return; } // read-only or failed save: roll back, settle on a later tick (nothing lost, OB4)
    for (const l of lines) ports.logMessage?.(l.text, 'notification');
}
// Closed real time becomes work to do. Counted once: the save that records it carries the new stamp, and a clock set back counts nothing.
function arrive(savedAt) {
    wallMark = 0; unclaimed = false;
    const stamp = savedAtMs(savedAt);
    if (!Number.isFinite(stamp)) return;
    const seen = Math.max(stamp, slice.wall ?? 0), now = wallNow();
    wallMark = Math.max(seen, now);
    const minutes = Math.floor(Math.min(Math.max(0, Math.floor(now / 1000) - Math.floor(seen / 1000)) * AWAY_FARM.pace, AWAY_FARM.maxDays * 1440));
    if (!(minutes >= 1)) return;
    for (const rec of Object.values(slice.hires)) if (rec.status === 'active') { rec.toWork = (rec.toWork || 0) + minutes; unclaimed = true; }
}
function save() {
    claim();
    if (isEmpty(slice)) return undefined; // an untouched life writes no key: older saves stay byte-identical
    const out = structuredClone(slice), now = wallNow();
    delete out.wall;
    wallMark = Math.max(wallMark, now);
    if (now < wallMark - 1000) out.wall = wallMark; // the device clock went back: remember the latest time already counted
    return out;
}

function problem(jobId, handId) {
    const job = jobs.get(jobId);
    if (!ports) return 'Hiring is not ready yet.';
    if (!job) return 'There is nothing here to hire help for.';
    if (ports.writable?.() === false) return 'Use the writable game tab.';
    const blocked = ports.blocked?.();
    if (blocked) return blocked;
    if (ports.idle?.() === false) return 'Finish what you are doing first.';
    const plan = ports.plan(0), why = job.available(plan);
    if (why) return why;
    if (slice.hires[jobId]?.status === 'active') return `${slice.hires[jobId].name} already tends this.`;
    const c = job.candidates(plan).find(x => x.id === handId);
    if (!c) return 'No one by that name can take this on.';
    const there = job.contact(plan, c) || job.busy?.(plan);
    if (there) return there;
    if ((plan.external?.money ?? 0) < c.wage) return `The first week costs ${coinWord(c.wage)}, paid ahead.`;
    return '';
}
function hire({jobId, hand, crop} = {}) {
    const reason = problem(jobId, hand);
    if (reason) throw Error(reason);
    const job = jobs.get(jobId), plan = ports.plan(0), c = job.candidates(plan).find(x => x.id === hand), now = plan.state.clock;
    const kind = crop ?? c.crops?.[0] ?? '';
    if (c.crops && !c.crops.includes(kind)) throw Error('That is not a crop this hand will grow.');
    const rec = {hand: c.id, name: c.name, wage: c.wage, crop: kind, pace: c.pace, since: now, workedTo: now, paidThrough: now + WEEK, cycleAt: null,
        status: 'active', endedAt: null, endReason: null, cycles: 0, yielded: 0};
    const prior = slice;
    payWeek(plan, rec); // the first week is coins only
    job.hire(plan, rec);
    slice = {...slice, hires: {...slice.hires, [jobId]: rec}};
    say(now, `${c.name} takes the plot on for ${coinWord(c.wage)} a week, paid ahead. ${c.line ?? ''}`.trim());
    try { ports.commit(plan); } catch (e) { slice = prior; throw e; }
    ports.logMessage?.(`You hire ${c.name} for ${coinWord(c.wage)} a week.`, 'notification');
    return project();
}
function fire({jobId} = {}) {
    if (!ports || slice.hires[jobId]?.status !== 'active') throw Error('No one is hired for that.');
    if (ports.writable?.() === false) throw Error('Use the writable game tab.');
    claim();
    const plan = ports.plan(0), job = jobs.get(jobId), prior = slice, now = plan.state.clock;
    const next = structuredClone(slice.hires[jobId]);
    // Settle the days worked first so a fire after a long gap still hands over what was grown; the prepaid week is not refunded (dial: wages are for time worked).
    const tally = settleRec(plan, job, jobId, next, workTime(next, now).target);
    markClock(next, now);
    const lines = reportLines(job, next, tally, now);
    if (next.status === 'active') endHire(plan, job, next, next.workedTo, 'fired');
    slice = {...slice, hires: {...slice.hires, [jobId]: next}, reports: [...slice.reports, ...lines, {at: now, text: `You let ${next.name} go. The bed stays as it is; the week already paid is not refunded.`}].slice(-REPORT_CAP)};
    try { ports.commit(plan); } catch (e) { slice = prior; throw e; }
    ports.logMessage?.(`You let ${next.name} go.`, 'notification');
    return project();
}
// A standing order: sell the job's stock above `sellAbove` to the market. null clears it (keep it all, the default). Changes only the record; nothing sells here.
export const SELL_ORDER_MAX = 999;
function order({jobId, sellAbove} = {}) {
    const rec = slice.hires[jobId], job = jobs.get(jobId);
    if(!ports || !rec || rec.status !== 'active') throw Error('No one is hired for that.');
    if(!job?.sells) throw Error('This work has nothing to sell.');
    if(ports.writable?.() === false) throw Error('Use the writable game tab.');
    if(sellAbove !== null && !(Number.isInteger(sellAbove) && sellAbove >= 0 && sellAbove <= SELL_ORDER_MAX)) throw Error(`Keep between 0 and ${SELL_ORDER_MAX}.`);
    const plan = ports.plan(0), prior = slice, now = plan.state.clock, next = structuredClone(rec);
    if(sellAbove === null) delete next.sellAbove; else next.sellAbove = sellAbove;
    const text = sellAbove === null ? `You tell ${next.name} to stop selling; the ${job.sells.word} stays in your store.`
        : `You tell ${next.name} to sell ${job.sells.word} above ${sellAbove} at the market, at whatever the market pays and only while it will buy.`;
    slice = {...slice, hires: {...slice.hires, [jobId]: next}, reports: [...slice.reports, {at: now, text}].slice(-REPORT_CAP)};
    try { ports.commit(plan); } catch (e) { slice = prior; throw e; }
    ports.logMessage?.(text, 'notification');
    return project();
}
function quote({jobId, hand} = {}) {
    const job = jobs.get(jobId);
    if (!job || !ports) return {eligible: false, reasons: ['Hiring is not ready yet.']};
    const reason = problem(jobId, hand);
    const c = (() => { try { return job.candidates(ports.plan(0)).find(x => x.id === hand); } catch { return null; } })();
    return {eligible: !reason, reasons: reason ? [reason] : [], wage: c?.wage ?? null};
}
// Everything a panel or a livelihood row needs, derived on read. Read-only.
function project(mode, seenAt) {
    // The return page asks for the unread homecoming passage alone.
    if (mode === 'return') return slice.back && slice.back.at > (seenAt ?? -1) ? {text: slice.back.text, at: slice.back.at} : null;
    const out = {jobs: [], hires: [], reports: slice.reports.map(r => ({...r}))};
    for (const [id, rec] of Object.entries(slice.hires)) out.hires.push({jobId: id, ...rec, income: rec.status === 'active' ? jobs.get(id)?.income?.(rec) ?? null : null});
    if (!ports) return out;
    let plan = null;
    try { plan = ports.plan(0); } catch { return out; }
    for (const [id, job] of jobs) {
        let why = '', candidates = [];
        try { why = job.available(plan); candidates = why ? [] : job.candidates(plan); } catch { why = 'Not available.'; }
        const active = slice.hires[id]?.status === 'active';
        out.jobs.push({id, label: job.label, available: !why, why, hired: active,
            candidates: active ? [] : candidates.map(c => { const q = quote({jobId: id, hand: c.id}); return {...c, eligible: q.eligible, reasons: q.reasons}; })});
    }
    return out;
}
// Digest rows for returnDigest({events: {around: ..., missed: []}}): the hand's own reports since the player last looked.
export const handDigestRows = (seenAt = 0) => slice.reports.filter(r => r.at > seenAt).map(r => ({text: r.text, at: r.at}));
export const hireOf = jobId => slice.hires[jobId] ? {...slice.hires[jobId]} : null;
export const handJobs = () => [...jobs.keys()];
registerDomain({id: 'hired_hands', deps: [], initialState: fresh,
    save,
    validate: s => { if (s != null && s.family !== HIRED_HANDS_FAMILY) throw Error('Hired hands: wrong family.'); },
    migrate: migrateHiredHands,
    load: (s, envelope) => { slice = migrateHiredHands(s); arrive(envelope?.saved_at); },
    tick, projection: project, commands: {hire, fire, quote, order}});
