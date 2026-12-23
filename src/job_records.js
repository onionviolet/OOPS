// What each of the player's jobs really did, written once, by the job itself, at the moment it settles. The result line, the bank's
// report and the repeat count read these records and nothing else: not the label's promise, not a purse counted before and after
// (a stipend can land in the same hour), and not how many times the work was started.
// Records travel on a plan (`plan.settled`) and are published only when that plan is committed, so a look-ahead or a refused plan
// reports nothing. They last for the sitting and are never saved.
import {playerHoldings, changesFrom, chargedAtStart, mine, thing, partingWord, resourceRole} from './job_takes.js';

const row = (key, amount, plan) => thing(key, amount, plan.state);
const changes = (before, plan) => changesFrom(before, playerHoldings(plan));

const spoken = e => e.type === 'knowledge' && mine(e.actor) && typeof e.value === 'string';
/** The knowledge keys a drawn outcome uses to say how it went. A line every outcome writes says nothing about this one. */
export function outcomeNoteKeys(outcomes, chosen) {
    const all = outcomes || [];
    return (chosen?.effects || []).filter(spoken).filter(e => all.some(o => o !== chosen && !(o.effects || []).some(x => spoken(x) && x.key === e.key && x.value === e.value))).map(e => e.key);
}
// Whether a drawn job came off, from what its outcomes give the player: true when no other outcome gives more, false when one does,
// null when they give the same and only the words can say.
function cameOff(outcomes, chosen) {
    if (!chosen || !(outcomes?.length > 1)) return null;
    const gives = o => { const sum = {}; for (const e of o.effects || []) if (['item', 'resource', 'xp'].includes(e.type) && mine(e.actor) && e.amount > 0) { const k = `${e.type}:${e.key || e.skill}`; sum[k] = (sum[k] || 0) + e.amount; } return sum; };
    const got = gives(chosen), less = outcomes.some(o => o !== chosen && Object.entries(gives(o)).some(([k, n]) => n > (got[k] || 0)));
    if (less) return false;
    return outcomes.some(o => o !== chosen && Object.entries(got).some(([k, n]) => n > (gives(o)[k] || 0))) ? true : null;
}

/** Stand at a job's settlement: call before it, then call the returned function once it is over. Only the player's own jobs report. */
export function watchJob(plan, job, definition, status = null) {
    if (job.actorId !== 'player') return () => {};
    const s = plan.state.simulation, before = playerHoldings(plan), known = {...s.knowledge?.player}, count = () => plan.state.actors.player.completed[job.commandId] || 0, times = count();
    return () => {
        const {took: spent, gave} = chargedAtStart(job.costs, plan.state), gained = changes(before, plan), ended = status || (count() > times ? 'completed' : 'stopped');
        for (const [key, n] of gave) gained.set(key, (gained.get(key) || 0) + n);
        // Work that never finished hands back what it held. Only what stayed gone was spent.
        if (ended !== 'completed') for (const [key, n] of [...spent]) {
            const back = Math.min(n, Math.max(0, gained.get(key) || 0));
            if (n === back) spent.delete(key); else spent.set(key, n - back);
            if (gained.get(key) === back) gained.delete(key); else if (back) gained.set(key, gained.get(key) - back);
        }
        // Some work takes more as it ends, over what it asked for at the start. The line says so, because nothing else on it does.
        const parting = partingWord(definition), late = ended === 'completed' ? [...gained].filter(([key, n]) => n < 0 && parting(key) === 'uses' && !(key.startsWith('resource:') && resourceRole(key.slice(9)) !== 'ours')).map(([key, n]) => row(key, -n, plan)) : [];
        for (const [key, n] of [...gained]) if (n < 0) { spent.set(key, (spent.get(key) || 0) - n); gained.delete(key); } else if (!n) gained.delete(key);
        const now = plan.state.simulation.knowledge?.player || {}, chosen = ended === 'completed' && job.outcomeId ? definition?.outcomes?.find(o => o.id === job.outcomeId) : null;
        const note = outcomeNoteKeys(definition?.outcomes, chosen).map(key => now[key]).find(r => typeof r?.value === 'string')?.value || '';
        (plan.settled ||= []).push({kind: 'job', jobId: job.id, commandId: job.commandId, label: job.label, status: ended, at: plan.state.clock, completed: count(),
            worked: ended === 'completed' ? cameOff(definition?.outcomes, chosen) : false, note, held: (job.costs || []).length > 0,
            said: Object.keys(now).filter(key => now[key] !== known[key] && typeof now[key]?.value === 'string').map(key => now[key].value),
            late, spent: [...spent].map(([key, n]) => row(key, n, plan)), gained: [...gained].map(([key, n]) => row(key, n, plan))});
    };
}
/** The same for something that happens to the player on its own clock, such as a stipend. It reports only a gain they are told of. */
export function watchEvent(plan, definition) {
    if (!definition.public) return () => {};
    const before = playerHoldings(plan);
    return () => {
        const gained = [...changes(before, plan)].filter(([key, n]) => n > 0 && /^(coins|item):/.test(key)).map(([key, n]) => row(key, n, plan));
        if (gained.length) (plan.settled ||= []).push({kind: 'event', label: definition.label, at: plan.state.clock, gained});
    };
}

// The sitting's committed records, oldest first.
const KEEP = 4000;
let records = [], seq = 0;
export function publishJobRecords(plan) { for (const r of plan.settled || []) records.push({...r, seq: ++seq}); if (records.length > KEEP) records = records.slice(-KEEP); plan.settled = []; }
export function clearJobRecords() { records = []; }
/** A place in time: recordsSince(mark) returns what was published after it. */
export const recordMark = () => seq;
export const recordsSince = mark => { let i = records.length; while (i > 0 && records[i - 1].seq > mark) i--; return records.slice(i); };
export const jobRecord = id => id == null ? null : records.findLast(r => r.kind === 'job' && r.jobId === id) || null;

/** A label promises pay and time after its first dot. Once the work fell through, only the name is still true. */
export const plainLabel = label => String(label || '').split(' · ')[0];
/** Finished work keeps its own label, except a count of what was there before it ("· 14 left"), which the work itself has just changed. */
export const doneLabel = (record, label) => record.worked === false ? plainLabel(label) : String(label || '').replace(/ · \d+ (?:left|drawn)$/, '');
export const stoppedWords = r => !r?.held ? '' : r.spent.length ? 'What you put in is gone.' : 'What you put in came back.';
