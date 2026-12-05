// Klein's weekly wage after the story window (lead core-flow audit, ordinary-day round 2026-11-14, loop K1). The canon terms are on his save:
// the contract note `book.lotm.kj3f.contract.terms` (two pounds ten soli a week plus ten soli for risk, ch ~9) and the advance slip
// `book.lotm.kj3h.advance.slip` (twelve pounds, four weeks' pay, repaid at half the weekly pay). The story replay pays the canon weeks it shows as
// scenes and never takes the advance back, so the ordinary weeks start from his own "Draw the weekly pay" and the whole advance is still owed then.
// Same shape as book_world_lotm_pay.js (the money seam's copy target): pure, one native purse effect per collection, progress as a SET fact
// (`book.lotm.wage.paid`, whole weeks), elapsed weeks derived from the `.at` of the start note. No slice, no second money counter (ECX6).
// Defaults are dials with reasons (AD56); changing one changes only the next collection.
// W-Rate (AD48 proposal, AD32): a content place-act can raise the weekly rate with wageRateEffects(pence, {note}), which SETs the actor fact
// `book.lotm.wage.rate` (the one authority for the figure) and writes the note `book.lotm.wage.rate.at` whose `.at` stamps when the act completed.
// Both wageView and collection read that pair, so the "Collect your pay" amount, the office budget and the ledger agree. Rules:
//  - Compatibility: no rate fact (or a malformed pair) means the WAGE_DIALS.weeklyPence constant, so every old save loads and pays as before; no migration.
//  - A week keeps the rate it closed at: week w closes at start + w weeks; it pays the new rate only if that moment is at or after the stamp. Weeks
//    closed before the change but not yet collected keep the old rate, and one collection pays each week its own rate.
//  - Kept share follows the rate of the week it closes at (half of that week's pay, the advance terms are "half the weekly pay"). Each week keeps
//    min(half, advance still owed), so the total kept never exceeds the advance and always reaches it.
//  - One step only: a later change overwrites the pair, so a second change belongs after the weeks before the first are collected. Rank stays
//    knowledge; the Church-and-police split is wording in the note, not two purses.
import {purseEffect} from './own_holdings.js';
import {coinWords} from './return_digest.js';
import {formatDuration} from './number_format.js';
import {LOTM_IDS as I, LOTM_PENCE as P} from './book_world_lotm_ids.js';

export const WAGE_WEEK = 7 * 24 * 60;
export const WAGE_CONTRACT_NOTE = 'book.lotm.kj3f.contract.terms';
export const WAGE_ADVANCE_NOTE = 'book.lotm.kj3h.advance.slip';
export const WAGE_START_NOTE = 'book.lotm.wage.start';
export const WAGE_PAID_FACT = 'book.lotm.wage.paid';
export const WAGE_RATE_FACT = 'book.lotm.wage.rate';
export const WAGE_RATE_NOTE = 'book.lotm.wage.rate.at';
export const WAGE_DIALS = Object.freeze({
    weeklyPence: {value: 3 * P.pound, why: 'Stated: two pounds ten soli a week plus ten soli for risk and confidentiality (the contract note).'},
    advancePence: {value: 12 * P.pound, why: 'Stated: twelve pounds drawn from Mrs. Orianna, four weeks of pay (the advance slip).'},
    keptShare: {value: 0.5, why: 'Stated: the advance is repaid at half the weekly pay, so eight weeks at one pound ten soli kept.'},
    start: {value: 'his own first draw', why: 'The replay never takes the advance back, so the ordinary weeks count from the day he starts drawing pay and the whole advance is owed then.'}
});
export const wageWords = coinWords();
const SITUATION = 'book.lotm.tingen.canon_beside'; // LOTM_CAST_SITUATION (book_world_lotm_cast_host.js), as book_world_lotm_pay.js names it
const known = state => state?.simulation?.knowledge?.player || {};
const paidOf = state => {const n = state?.actors?.player?.facts?.[WAGE_PAID_FACT]; return Number.isSafeInteger(n) && n >= 0 ? n : 0;};
const rateOf = state => {const pence = state?.actors?.player?.facts?.[WAGE_RATE_FACT], at = known(state)[WAGE_RATE_NOTE]?.at;
    return Number.isSafeInteger(pence) && pence > 0 && Number.isFinite(at) ? {pence, at} : null;};
// The rate a week pays: it keeps the base unless it closes at or after the rate stamp. Without a start (not drawing yet) every week is "after".
const grossOf = (week, base, rate, startAt) => !rate || (Number.isFinite(startAt) && startAt + week * WAGE_WEEK < rate.at) ? base : rate.pence;
// Weeks 1..upTo as {gross, kept, left}: each keeps half its own pay, capped by the advance still owed.
export function wageWeeks(upTo, {base, rate = null, startAt = null, advancePence = 0, keptShare = WAGE_DIALS.keptShare.value}) {
    const out = []; let left = advancePence;
    for(let w = 1; w <= upTo; w++) {
        const gross = grossOf(w, base, rate, startAt), k = Math.max(0, Math.min(gross * keptShare, left));
        left -= k; out.push({week: w, gross, kept: k, left});
    }
    return out;
}
const planOf = (v, upTo, advancePence, d = WAGE_DIALS) => wageWeeks(upTo, {base: d.weeklyPence.value, rate: v.rate ?? null, startAt: v.startAt, advancePence, keptShare: d.keptShare.value});

export function nextWageWeek(view) {
    const w = planOf(view, (view.closed ?? 0) + 1, view.advance ? WAGE_DIALS.advancePence.value : 0).at(-1);
    return {withheld: w.kept, takeHome: view.weeklyPence - w.kept};
}

// {eligible, started, closed, paid, owedWeeks, gross, kept, net, advanceLeft, nextAt} for the lead life; null elsewhere or before the contract.
export function wageView(state) {
    if(state?.actors?.player?.worldId !== I.world || !known(state)[WAGE_CONTRACT_NOTE]) return null;
    const advance = !!known(state)[WAGE_ADVANCE_NOTE], at = known(state)[WAGE_START_NOTE]?.at, rate = rateOf(state), weeklyPence = rate ? rate.pence : WAGE_DIALS.weeklyPence.value;
    const advancePence = advance ? WAGE_DIALS.advancePence.value : 0;
    if(!Number.isFinite(at)) return {started: false, advance, weeklyPence, rate, advanceLeft: advancePence};
    const closed = Math.max(0, Math.floor((state.clock - at) / WAGE_WEEK)), paid = Math.min(paidOf(state), closed);
    const plan = planOf({rate, startAt: at}, closed, advancePence), owed = plan.slice(paid);
    const gross = owed.reduce((n, w) => n + w.gross, 0), keptNow = owed.reduce((n, w) => n + w.kept, 0);
    return {started: true, advance, closed, paid, owedWeeks: closed - paid, gross, kept: keptNow, net: gross - keptNow,
        advanceLeft: paid ? plan[paid - 1].left : advancePence, nextAt: at + (closed + 1) * WAGE_WEEK, nextIn: at + (closed + 1) * WAGE_WEEK - state.clock, weeklyPence, rate, startAt: at};
}
const note = (key, value) => ({type: 'knowledge', actor: 'player', key, stage: 'seen', value, basis: {kind: 'observation', attributedTo: 'player', situationId: SITUATION}});
const fact = value => ({type: 'fact', scope: 'actor', actor: 'player', key: WAGE_PAID_FACT, value});
export function wageStartEffects(state) {
    const v = wageView(state);
    if(!v) throw Error('There is no Nighthawk contract to draw pay on.');
    if(v.started) throw Error('You already draw your weekly pay.');
    return [note(WAGE_START_NOTE, `You draw your pay weekly from Mrs. Orianna: ${wageWords(v.weeklyPence)} a week${v.advance ? `, half of it kept until the advance of ${wageWords(v.advanceLeft)} is repaid` : ''}.`), fact(0)];
}
// The closed weeks not yet collected: one purse effect for what is handed over, the paid count SET to the closed weeks, one line.
export function wageCollectEffects(state) {
    const v = wageView(state);
    if(!v?.started) throw Error('You do not draw a weekly pay yet.');
    if(!v.owedWeeks) throw Error(`Nothing to collect yet: Mrs. Orianna pays a week when it closes, in ${formatDuration(v.nextAt - state.clock)}.`);
    const left = v.advanceLeft - v.kept, weeks = v.owedWeeks === 1 ? `week ${v.closed}` : `weeks ${v.paid + 1} to ${v.closed}`;
    const line = `Mrs. Orianna paid you ${wageWords(v.net)} for ${weeks}${v.kept ? `; she kept ${wageWords(v.kept)} against the advance (${left ? `${wageWords(left)} still owed` : 'now repaid'})` : ''}.`;
    return {effects: [...(v.net ? [purseEffect(v.net)] : []), fact(v.closed), note(`book.lotm.wage.week${v.closed}`, line)], line, view: v};
}

// Content effects for a place-act that raises (or sets) the weekly rate from the moment the act completes. Pure; a content episode embeds the list.
// The note carries the story line (e.g. the Church and the police each paying half); it is knowledge, not a second purse.
export function wageRateEffects(pence, {note: line} = {}) {
    if(!Number.isSafeInteger(pence) || pence <= 0) throw Error('A weekly rate is a positive whole number of pence.');
    return [{type: 'fact', scope: 'actor', actor: 'player', key: WAGE_RATE_FACT, value: pence},
        note(WAGE_RATE_NOTE, line ?? `Your weekly pay is now ${wageWords(pence)}.`)];
}
