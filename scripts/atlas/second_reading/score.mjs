// How easily does the reader invent a hint? Real, made-up and name-swapped events, counted on the same words.
import {eventIndex, matchIndex, judge} from './assemble.mjs';
import {compareAt} from './view.mjs';
import {countWords} from './packs.mjs';

const per = (n, words) => (words ? Number((n * 1e4 / words).toFixed(2)) : null);
/**
 * Rates are per 10,000 words and per event: a stretch counts once for every event it could have pointed to, so 14 real events and 3 made-up ones
 * can be compared. `shown` lists what each reader saw ({from, to, events?}); without `events`, every event after the stretch counts.
 */
export function score(input, pack, {shown = input.windows, swapped = []} = {}) {
    const {all, find} = eventIndex(input), fake = new Set(swapped.map(s => s.id));
    const groups = {real: all.filter(e => !e.decoy), decoy: all.filter(e => e.decoy), swapped};
    const verdict = new Map((input.verdicts || []).map(v => { const i = input.items?.[v.id]; return i ? [`${find(i.event)?.id ?? i.event}|${i.at}|${i.kind}`, v.verdict] : [v.id, v.verdict]; }));
    const matchOf = matchIndex(input, id => (fake.has(id) ? {id} : find(id)));
    const start = new Map();
    pack.paras.reduce((sum, q, i) => { start.set(i, sum); return sum + countWords(q.text, pack.lang); }, 0);
    start.set(pack.paras.length, pack.words);
    const spans = shown.map(w => ({...w, a: pack.index.get(w.from), b: pack.index.get(w.to)})).filter(w => w.a !== undefined && w.b !== undefined);
    const out = {book: pack.key, wordsRead: spans.reduce((s, w) => s + start.get(w.b + 1) - start.get(w.a), 0)};
    for (const [name, events] of Object.entries(groups)) {
        let words = 0;
        for (const e of events) for (const w of spans) {
            if (w.events ? !w.events.includes(e.id) : compareAt(w.from, e.at) >= 0) continue;
            const stop = Math.min(w.b + 1, pack.index.get(e.at) ?? w.b + 1);
            words += Math.max(0, start.get(stop) - start.get(w.a));
        }
        const ids = new Set(events.map(e => e.id));
        const hits = input.hints.map(h => ({...h, id: fake.has(h.event) ? h.event : find(h.event)?.id})).filter(h => ids.has(h.id));
        const v = h => verdict.get(`${h.id}|${h.at}|${h.kind}`) || verdict.get(`${h.id}@${h.at}`) || 'unchecked', m = h => matchOf({...h, eventId: h.id}), n = f => hits.filter(f).length;
        const table = {}; for (const h of hits) { const k = `${h.strength}, ${v(h)}`; table[k] = (table[k] || 0) + 1; }
        const survive = n(h => judge(h.strength, v(h), m(h))), asked = n(h => m(h));
        out[name] = {events: events.length, hints: hits.length, strong: n(h => h.strength === 'strong'), kept: survive, per10kWords: per(hits.length, words), strongPer10k: per(n(h => h.strength === 'strong'), words), keptPer10k: per(survive, words), matched: asked ? `${n(h => m(h) === 'hit')} of ${asked}` : 'not asked', table};
    }
    if (out.real.keptPer10k) out.inventedShare = {all: Number(((out.decoy.per10kWords || 0) / out.real.per10kWords).toFixed(3)), kept: Number(((out.decoy.keptPer10k || 0) / out.real.keptPer10k).toFixed(3))};
    return out;
}
