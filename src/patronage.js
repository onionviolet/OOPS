import {AID_KINDS, CHANNELS} from './data/patronage.js';
import {beginQuotedWorking, defineWorkingLaw, quoteWorking, settleWorking} from './kernel_working.js';

// SM7: an outside patron grants aid. One world-neutral law over data rows. It owns the standing, the quote
// and the receipt; the host owns the purse, the clock and the counters it reads, so no second reward or XP
// formula lives here. Aid is a described effect the host applies; the law mints no number of its own.
export const PATRONAGE_SCHEMA = 'patronage@1';
const STATES = ['bound', 'settled', 'soured', 'declined'];
const natural = n => Number.isInteger(n) && n >= 0;

export const createStanding = () => ({schema: PATRONAGE_SCHEMA, rows: {}});
export function validateRow(row) {
    const ok = row && typeof row.id === 'string' && row.patron?.name && CHANNELS.includes(row.channel) && Array.isArray(row.aid) &&
        row.aid.every(a => AID_KINDS.includes(a.kind) && ['accept', 'due'].includes(a.when)) &&
        (!row.obligation || (typeof row.obligation.counter === 'string' && natural(row.obligation.need))) &&
        row.aid.every(a => a.when !== 'due' || row.obligation);
    if (!ok) throw Error('Invalid patron row.');
    return row;
}
export function readStanding(rows, value) {
    if (value === undefined) return createStanding();
    if (value?.schema !== PATRONAGE_SCHEMA || typeof value.rows !== 'object' || !value.rows) throw Error('Invalid patron standing.');
    for (const [id, s] of Object.entries(value.rows)) {
        const row = rows.find(r => r.id === id);
        if (!row || !STATES.includes(s.state) || !natural(s.base) || !Array.isArray(s.granted)) throw Error('Invalid patron standing row.');
        if (s.state === 'settled' && !row.obligation) throw Error('Settled standing needs its obligation.');
    }
    return value;
}

// An offer is open while the holder is eligible and has not answered it.
export function patronOffer(row, standing, facts) {
    validateRow(row);
    return !standing.rows[row.id] && row.eligibility.every(f => facts[f]);
}
const cap = text => text[0].toUpperCase() + text.slice(1);
export function termsText(row) {
    const price = row.price.kind === 'coin' ? `${row.price.amount} coins now` : row.price.kind === 'none' ? 'none' : row.price.kind;
    const aid = row.aid.map(a => `${a.kind === 'resource' ? a.amount + ' ' + a.resource : a.ref ?? a.kind}${a.when === 'due' ? ' when your part is done' : ' at once'}`).join(', ');
    const task = row.obligation ? ` Your part: ${row.obligation.text}.` : '';
    const sour = row.sours ? ` If you ${row.sours.text}, ${row.patron.name} withdraws, the price is kept and the aid stops. Aid already given stays yours.` : '';
    return `${cap(row.patron.name)} offers ${aid}. Price: ${price}.${task}${sour}`;
}

const law = defineWorkingLaw({id: 'patronage.standing', revision: 1, operations: {
    decide: {roles: {}, minutes: 0, settle: ({options}) => ({ok: true, costs: options.costs, effects: options.effects})},
}});
// What a choice does, as plain effects. Pure: row, standing and facts in, effects out.
function decide(row, standing, facts, choice) {
    const s = standing.rows[row.id], effects = [], costs = [];
    if (choice === 'accept') {
        if (!patronOffer(row, standing, facts)) throw Error('This offer is not open.');
        if (row.price.kind === 'coin') costs.push({resource: 'coins', kind: 'price', amount: row.price.amount});
        effects.push({kind: 'patron.bound', row: row.id, base: facts[row.obligation?.counter] ?? 0});
        for (const a of row.aid) if (a.when === 'accept') effects.push({kind: 'patron.aid', row: row.id, aid: a});
    } else if (choice === 'decline') {
        if (!patronOffer(row, standing, facts)) throw Error('This offer is not open.');
        effects.push({kind: 'patron.declined', row: row.id});
    } else if (choice === 'review') {
        if (s?.state !== 'bound') return {effects, costs};
        if (row.sours && facts[row.sours.fact]) effects.push({kind: 'patron.soured', row: row.id});
        else if (row.obligation && (facts[row.obligation.counter] ?? 0) - s.base >= row.obligation.need) {
            effects.push({kind: 'patron.settled', row: row.id});
            for (const a of row.aid) if (a.when === 'due') effects.push({kind: 'patron.aid', row: row.id, aid: a});
        }
    } else throw Error('Unknown patron choice.');
    return {effects, costs};
}
function terms(row, standing, facts, choice) {
    const {effects, costs} = decide(row, standing, facts, choice);
    const id = row.id + ':' + choice;
    return {method: {id, revision: 1, law: law.ref, roles: {}, steps: [{op: 'decide', options: {effects, costs}}]}, args: {id, at: 0, bindings: {}}};
}
export function quotePatron(row, standing, facts, choice) {
    const {method, args} = terms(row, standing, facts, choice);
    return quoteWorking(law, method, args);
}
// Returns the next standing and the effects and costs the host must apply (aid, price).
export function settlePatron(row, standing, facts, choice, fingerprint) {
    const {method, args} = terms(row, standing, facts, choice);
    const start = beginQuotedWorking(law, method, {...args, fingerprint});
    if (!fingerprint || start.stale) throw Error('Review the current patron terms.');
    const truth = settleWorking(law, start.record, {now: 0}).record.receipts[0].truth;
    const next = structuredClone(standing);
    for (const e of truth.effects) {
        const now = next.rows[e.row];
        if (e.kind === 'patron.bound') next.rows[e.row] = {state: 'bound', base: e.base, granted: []};
        else if (e.kind === 'patron.declined') next.rows[e.row] = {state: 'declined', base: 0, granted: []};
        else if (e.kind === 'patron.settled') now.state = 'settled';
        else if (e.kind === 'patron.soured') now.state = 'soured';
        else if (e.kind === 'patron.aid') now.granted.push({kind: e.aid.kind, ref: e.aid.ref ?? e.aid.resource, amount: e.aid.amount ?? 1});
    }
    return {standing: next, effects: truth.effects, costs: truth.costs ?? []};
}
// Coins the host settles through its own purse.
export const coinAid = effects => effects.filter(e => e.kind === 'patron.aid' && e.aid.resource === 'coins').reduce((n, e) => n + e.aid.amount, 0);
export const coinPrice = costs => costs.filter(c => c.resource === 'coins').reduce((n, c) => n + c.amount, 0);
