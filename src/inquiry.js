// inquiry@1 (cross-world foundations, slice 5, lane G G-S1): one shared record for "a character finds something out".
// A world or panel DEFINES an inquiry (question, method, sources, need, risk, output facts) in code; the save keeps only
// what play changed: who is asking, effort spent, when it opened and which output keys were written. It stores no
// truth (AD6/AD7): the answer text lives in the definition's output rows and is written, once, into the EXISTING
// knowledge store (state.simulation.knowledge[actor][key], AR3). No second knowledge store, clock or save writer.
//
// Compatibility (SAVES AR6): new optional top-level key `inquiry: {family:'inquiry@1', records:{<id>:{actor, effort:{minutes,
// evidence}, openedAt, wrote:[key]}}}. An untouched life writes no key. A save without it, with a foreign family or with an
// unreadable shape loads fresh; unknown ids and junk fields inside a readable slice are dropped, never thrown (an
// inquiry is play history, not a promise). An older build ignores the key and drops it on its next save (lossy
// downgrade, taken under the 2026-10-17 compatibility deferral). Not carried across resume/branch yet.
//
// Notes as objects (W11-C): once an inquiry is done its write-up can be held as a note item, key
// {"id":"study.note","inquiry":<id>,"by":<actor>}, in the actor's ordinary inventory (so existing item rules lose, gift or
// copy it). Reading a held note writes the inquiry's facts into the reader's knowledge at 'interpreted' (second hand), with
// cause `note:<id>`; the reader's own later work upgrades them. The note adds no save field of its own.
// Time spent (W11-C): a definition may carry `session` {minutes}, `gate(state, plan)` (a reason string when it cannot run) and
// `evidence(state, plan)` (a running total from the world's own facts). Hooks are code, never saved. `work` spends the session
// through the same plan(minutes) route as other timed domain acts, adds the minutes to the record and re-reads evidence.
import {registerDomain} from './domain_registry.js';
import {readItemKey} from './inventory_key.js';
import {stageAcquisition} from './acquisition.js';
import {inventory, writeInventory} from './simulation_effects.js';
import {NOTE_ITEM_ID} from './inquiry_note_item.js';
import {formatDuration} from './number_format.js';

export const INQUIRY_FAMILY = 'inquiry@1';
export const METHODS = Object.freeze(['read', 'observe', 'experiment', 'ask', 'derive', 'divine', 'translate', 'compare']);
export const STAGES = Object.freeze(['seen', 'interpreted', 'understood']);
// Plain certainty words (lane G G-S3, TK words): not a new ladder, a reading of effort against the definition's need.
export const CONFIDENCE = Object.freeze({none: 'nothing yet', hunch: 'a hunch', once: 'seen once', repeated: 'repeated', confirmed: 'confirmed'});

const bad = m => { throw Error(m); };
const check = (ok, m) => { if(!ok) bad(m); };
const idOk = x => typeof x === 'string' && /^[a-z][a-z0-9_.:-]*$/i.test(x) && !['__proto__', 'constructor', 'prototype'].includes(x);
const count = x => Number.isSafeInteger(x) && x >= 0;
const text = x => typeof x === 'string' && x.trim().length > 0;

/** Validate and freeze a definition. Definitions are code, never saved. */
export function defineInquiry(def) {
    check(def && idOk(def.id) && text(def.question) && METHODS.includes(def.method), 'Invalid inquiry.');
    check(Array.isArray(def.sources) && def.sources.every(s => s && idOk(s.kind) && idOk(s.id) && (s.coverage == null || text(s.coverage))), 'Invalid inquiry sources.');
    check(def.need && count(def.need.minutes) && count(def.need.evidence) && (def.need.minutes + def.need.evidence) > 0, 'Invalid inquiry need.');
    check(text(def.risk), 'An inquiry names what a wrong or early answer costs.');
    check(def.session == null || (def.session && count(def.session.minutes) && def.session.minutes > 0), 'Invalid inquiry session.');
    check((def.gate == null || typeof def.gate === 'function') && (def.evidence == null || typeof def.evidence === 'function'), 'Inquiry hooks are functions.');
    // PS150: optional leads, each shown once the work reaches its share of the need; they say the pursuit is going somewhere, never its answer.
    check(def.leads == null || Array.isArray(def.leads) && def.leads.every((l, i) => l && text(l.line) && typeof l.share === 'number' && l.share > 0 && l.share < 1
        && (i === 0 || l.share > def.leads[i - 1].share)), 'Inquiry leads need a line and a rising share between 0 and 1.');
    check(Array.isArray(def.outputs) && def.outputs.length > 0 && def.outputs.every(o => o && idOk(o.key) && STAGES.includes(o.stage) && text(o.value)), 'Invalid inquiry outputs.');
    return Object.freeze({...def, sources: Object.freeze(def.sources.map(s => Object.freeze({...s}))), need: Object.freeze({...def.need}),
        outputs: Object.freeze(def.outputs.map(o => Object.freeze({...o}))), actor: def.actor ?? 'player',
        ...(def.leads ? {leads: Object.freeze(def.leads.map(l => Object.freeze({...l})))} : {}),
        ...(def.session ? {session: Object.freeze({...def.session})} : {})});
}

export const freshInquiries = () => ({family: INQUIRY_FAMILY, records: {}});
const isEmpty = s => !Object.keys(s.records).length;

function cleanRecord(r) {
    if(!r || typeof r !== 'object' || !idOk(r.actor) || !r.effort || !count(r.effort.minutes) || !count(r.effort.evidence) || !count(r.openedAt)) return null;
    return {actor: r.actor, effort: {minutes: r.effort.minutes, evidence: r.effort.evidence}, openedAt: r.openedAt,
        wrote: Array.isArray(r.wrote) ? [...new Set(r.wrote.filter(idOk))] : []};
}
/** Total, never throws: absent, foreign or unreadable becomes fresh; junk inside a readable slice is dropped. */
export function migrateInquiries(s) {
    if(!s || typeof s !== 'object' || s.family !== INQUIRY_FAMILY || !s.records || typeof s.records !== 'object' || Array.isArray(s.records)) return freshInquiries();
    const records = {};
    for(const [id, r] of Object.entries(s.records)) { const c = idOk(id) && cleanRecord(r); if(c) records[id] = c; }
    return {family: INQUIRY_FAMILY, records};
}
// Never refuses a save: an unreadable slice is dropped by migrateInquiries (play history, not a promise).
export const validateInquiries = () => {};

/** Effort against need as one plain word. Done (all output keys written) is 'confirmed'. */
export function confidenceWord(def, rec, done = false) {
    if(done) return CONFIDENCE.confirmed;
    const e = rec?.effort ?? {minutes: 0, evidence: 0};
    if(!e.minutes && !e.evidence) return CONFIDENCE.none;
    if(e.evidence <= 0) return CONFIDENCE.hunch;
    return e.evidence === 1 || def.need.evidence <= 1 ? CONFIDENCE.once : CONFIDENCE.repeated;
}
/** How far the effort is toward the need, 0 to 1: the mean of the two budgets' shares, each capped at 1 (a budget of 0 counts as met). */
export function inquiryShare(def, rec) {
    const e = rec?.effort ?? {minutes: 0, evidence: 0}, part = (n, need) => need > 0 ? Math.min(1, n / need) : 1;
    return (part(e.minutes, def.need.minutes) + part(e.evidence, def.need.evidence)) / 2;
}
/** PS150: the furthest lead the work has reached, or null (none authored, none reached yet, or already worked out). */
export function inquiryLead(def, rec, done = false) {
    if(done || !def.leads?.length) return null;
    const share = inquiryShare(def, rec);
    return def.leads.filter(l => share >= l.share).at(-1)?.line ?? null;
}
/** Effort is complete when both budgets are met. */
export const effortMet = (def, rec) => !!rec && rec.effort.minutes >= def.need.minutes && rec.effort.evidence >= def.need.evidence;

/**
 * Pure step: raise recorded effort to at least `effort` (monotone, so a projection can pass its running totals again
 * without double counting), open the record if needed, and when the need is met write each unwritten output fact into
 * `knowledge` ({[key]: entry}) exactly once. Returns {slice, effects}; `knowledge` is mutated only for newly written keys
 * (a key already present counts as written, so a dropped slice cannot rewrite it).
 */
export function stepInquiry(slice, def, {effort = {}, at, knowledge}) {
    check(count(at), 'An inquiry needs the clock minute.');
    const prev = slice.records[def.id] ?? {actor: def.actor, effort: {minutes: 0, evidence: 0}, openedAt: at, wrote: []};
    const rec = {...prev, effort: {minutes: Math.max(prev.effort.minutes, count(effort.minutes) ? effort.minutes : 0), evidence: Math.max(prev.effort.evidence, count(effort.evidence) ? effort.evidence : 0)}, wrote: [...prev.wrote]};
    const effects = [];
    if(effortMet(def, rec)) for(const o of def.outputs) {
        if(rec.wrote.includes(o.key)) continue;
        // A fact that arrived second hand from a note (cause `note:`) is upgraded by the actor's own finished work.
        if(!knowledge[o.key] || String(knowledge[o.key].cause).startsWith('note:')) { knowledge[o.key] = {stage: o.stage, value: o.value, at, cause: `inquiry:${def.id}`}; effects.push(o.key); }
        rec.wrote.push(o.key);
    }
    return {slice: {...slice, records: {...slice.records, [def.id]: rec}}, effects};
}

/** Observer-safe read of one inquiry: the question, the partial result with its confidence word and what a wrong answer costs. */
export function inquiryView(slice, def) {
    const rec = slice.records[def.id] ?? null, done = !!rec && def.outputs.every(o => rec.wrote.includes(o.key));
    const word = confidenceWord(def, rec, done), e = rec?.effort ?? {minutes: 0, evidence: 0};
    return {id: def.id, question: def.question, method: def.method, sources: def.sources.map(s => ({...s})), risk: def.risk, opened: !!rec, done, confidence: word,
        effort: {...e, needMinutes: def.need.minutes, needEvidence: def.need.evidence},
        lead: inquiryLead(def, rec, done),
        partial: done ? def.outputs.map(o => o.value).join(' ') : `${word[0].toUpperCase()+word.slice(1)}. ${formatDuration(e.minutes)} of ${formatDuration(def.need.minutes)} spent, ${e.evidence} of ${def.need.evidence} clues found.`,
        outputs: def.outputs.map(o => ({key: o.key, stage: o.stage, written: !!rec?.wrote.includes(o.key)}))};
}

// ---- the registered domain ----------------------------------------------------------------------------------------
const defs = new Map();
let slice = freshInquiries(), ports = null;
/** A consumer registers its definition; the same id again replaces it (definitions are code). */
export function registerInquiry(def) { const d = defineInquiry(def); defs.set(d.id, d); return d; }
export const configureInquiry = operations => { ports = operations; };
const known = id => defs.get(id) ?? bad('That is not something you are looking into.');

/** Command: record observed effort (running totals from the consumer's own projection). Quote, then revalidate (AR7). */
function record({id, effort} = {}) {
    const def = known(id);
    check(ports?.plan && ports.commit, 'The game is not ready to record that yet.');
    check(!ports.writable || ports.writable(), 'Use the writable game tab to write this up.');
    const plan = ports.plan(0), knowledge = ((plan.state.simulation.knowledge[def.actor] ||= {}));
    const before = slice, {slice: next, effects} = stepInquiry(slice, def, {effort, at: plan.state.clock, knowledge});
    slice = next;
    try { ports.commit(plan); } catch(e) { slice = before; throw e; }
    return {...inquiryView(slice, def), wroteNow: effects};
}
const view = ({id} = {}) => inquiryView(slice, known(id));
const isDone = (def, rec) => !!rec && def.outputs.every(o => rec.wrote.includes(o.key));

/** The inventory key of a note for an inquiry, and the inquiry id a held key names (null for any other key). */
export const noteKey = (inquiryId, by = 'player') => JSON.stringify({id: NOTE_ITEM_ID, inquiry: inquiryId, by});
export const noteInquiryId = key => { const k = readItemKey(key); return k && k.id === NOTE_ITEM_ID && idOk(k.inquiry) ? k.inquiry : null; };

/** Can a session of this inquiry run now, and why not. Total: a missing port or a throwing gate becomes a reason. */
function quote({id} = {}) {
    const def = known(id);
    let reason = '', plan = null;
    if(!ports?.plan) reason = 'The game is not ready to study yet.';
    else try { plan = ports.plan(0); } catch(e) { reason = e.message; }
    if(!reason && !def.session) reason = 'This is not something you sit down and study.';
    if(!reason && ports.writable && !ports.writable()) reason = 'Use the writable game tab to study.';
    if(!reason && isDone(def, slice.records[def.id])) reason = 'You have already worked this out.';
    if(!reason && plan.state.simulation?.jobs?.length) reason = 'Finish what you are doing first.';
    if(!reason && def.gate) try { reason = def.gate(plan.state, plan) || ''; } catch(e) { reason = e.message; }
    return {...inquiryView(slice, def), eligible: !reason, reason, minutes: def.session?.minutes ?? 0};
}
/** Command: spend one session on the inquiry. Quote, then revalidate on the advanced plan (AR7); rolls the slice back on a failed commit. */
function work({id} = {}) {
    const def = known(id), q = quote({id});
    check(q.eligible, q.reason);
    const base = ports.plan(0).state.clock, plan = ports.plan(def.session.minutes);
    check(plan.state.clock - base === def.session.minutes, 'The time could not pass just now.');
    const prev = slice.records[def.id]?.effort ?? {minutes: 0, evidence: 0}, knowledge = ((plan.state.simulation.knowledge[def.actor] ||= {}));
    const effort = {minutes: prev.minutes + def.session.minutes, evidence: def.evidence ? def.evidence(plan.state, plan) : prev.evidence + 1};
    const before = slice, {slice: next, effects} = stepInquiry(slice, def, {effort, at: plan.state.clock, knowledge});
    slice = next;
    try { ports.commit(plan); } catch(e) { slice = before; throw e; }
    return {...inquiryView(slice, def), wroteNow: effects, spent: def.session.minutes};
}
/** Command: write a finished inquiry up as a held note. One call, one copy (copying a note is writing it again). */
function writeNote({id} = {}) {
    const def = known(id);
    check(ports?.plan && ports.commit, 'The game is not ready to record that yet.');
    check(!ports.writable || ports.writable(), 'Use the writable game tab to write this up.');
    check(isDone(def, slice.records[def.id]), 'Work it out before you write it up.');
    const plan = ports.plan(0), key = noteKey(def.id, def.actor);
    writeInventory(plan, def.actor, stageAcquisition({owner: inventory(plan, def.actor)}, {grants: [{owner: 'owner', key, count: 1}]}).owner);
    (plan.acquisitions ||= []).push({owner: def.actor, key, count: 1});
    ports.commit(plan);
    return {key, inquiry: def.id};
}
/** Command: read a note you hold. Writes the inquiry's facts into the reader's knowledge (second hand) and changes no record. */
function readNote({key, actor = 'player'} = {}) {
    const id = noteInquiryId(key), def = id && defs.get(id);
    check(def, 'You cannot make anything of that note.');
    check(ports?.plan && ports.commit, 'The game is not ready to record that yet.');
    check(!ports.writable || ports.writable(), 'Use the writable game tab to read it.');
    const plan = ports.plan(0);
    check((inventory(plan, actor)[key] ?? 0) > 0, 'You do not hold that note.');
    const knowledge = ((plan.state.simulation.knowledge[actor] ||= {})), wroteNow = [];
    for(const o of def.outputs) if(!knowledge[o.key]) { knowledge[o.key] = {stage: 'interpreted', value: o.value, at: plan.state.clock, cause: `note:${def.id}`}; wroteNow.push(o.key); }
    if(wroteNow.length) ports.commit(plan);
    return {inquiry: def.id, wroteNow};
}

/** F3 move list: a study session where the player could sit now, or one already opened. Unopened elsewhere stays unlisted. */
function moves() {
    if(!ports?.plan) return [];
    return [...defs.values()].filter(d => d.session).flatMap(d => {
        const q = quote({id: d.id});
        return q.eligible || slice.records[d.id] ? [{name: `work:${d.id}`, label: `Study ${q.minutes} min: ${d.question}`, eligible: q.eligible, reason: q.reason}] : [];
    });
}

registerDomain({id: 'inquiry', deps: [], initialState: freshInquiries, moves,
    save: () => isEmpty(slice) ? undefined : structuredClone(slice), // an untouched life writes no key
    validate: validateInquiries, migrate: migrateInquiries, load: s => { slice = migrateInquiries(s); },
    projection: () => ({inquiries: [...defs.values()].map(d => inquiryView(slice, d))}),
    commands: {record, view, quote, work, writeNote, readNote}});
