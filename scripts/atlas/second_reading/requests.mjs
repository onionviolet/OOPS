// Requests for the second reading, in the shape scripts/lead_run/openai_batch.mjs already sends. Pure: the same input gives the same bytes.
import {promptFor, PROMPT_VERSION} from './prompts.mjs';
import {renderText, windows, sha} from './packs.mjs';
import {compareAt, parseAt} from './view.mjs';
import {HINT_KINDS, STRENGTHS, STEP_KINDS, ROLES, VERDICTS} from './check.mjs';
import {estimateTokens} from '../../lead_run/batch_lib.mjs';
import {toBatchLine} from '../../lead_run/openai_batch.mjs';

const S = {type: 'string'}, A = items => ({type: 'array', items}), E = v => ({type: 'string', enum: v});
const O = p => ({type: 'object', properties: p, required: Object.keys(p), additionalProperties: false});
export const SCHEMAS = {
    lines: O({lines: A(O({at: S, text: S})), people: A(O({name: S, at: S}))}),
    turns: O({events: A(O({at: S, title: S, what: S, changed: S, teaser: S, askedFrom: S, actors: A(S)})),
        people: A(O({id: S, name: S, first: S, line: S, after: S, lineAfter: S})), neverHappened: A(O({at: S, title: S, what: S, changed: S}))}),
    ordinary: O({moments: A(O({at: S, line: S}))}),
    back: O({hints: A(O({event: S, at: S, kind: E(HINT_KINDS), firstRead: S, secondRead: S, strength: E(STRENGTHS), why: S}))}),
    chain: O({found: {type: 'boolean'}, chain: A(O({at: S, kind: E(STEP_KINDS), what: S, who: A(S), because: S})),
        roles: A(O({who: S, role: E(ROLES), did: S, knew: S, knewAt: S, gap: S, gapAt: A(S), gains: S, pays: S, at: A(S)})), otherReading: S, open: S}),
    match: O({answers: A(O({id: S, pick: E(['A', 'B', 'C', 'D', 'none']), sure: E(['high', 'medium', 'low'])}))}),
    skeptic: O({verdicts: A(O({id: S, verdict: E(VERDICTS), reason: S}))}),
};
/** Model, effort and room per pass. `out` is the usual reply size used for an estimate, reasoning included; `max` is what a reply may cost at worst. */
export const PASSES = Object.freeze({
    lines: {model: 'gpt-6-luna', effort: 'low', out: 4000, max: 16000, tokens: 20000},
    turns: {model: 'gpt-6.1-terra', effort: 'medium', out: 9000, max: 32000, budget: 120000},
    back: {model: 'gpt-6-luna', effort: 'medium', out: 4500, max: 16000, tokens: 10000},
    ordinary: {model: 'gpt-6-luna', effort: 'low', out: 1800, max: 8000, tokens: 15000},
    chain: {model: 'gpt-6.1-terra', effort: 'medium', out: 3900, max: 16000, budget: 12000},
    skeptic: {model: 'gpt-6.1-terra', effort: 'medium', out: 3000, max: 16000, items: 15},
    match: {model: 'gpt-6.1-terra', effort: 'medium', out: 2500, max: 16000, items: 15, options: 4},
});
/**
 * Paragraphs each side of the cited one that the skeptic sees. HP1 was measured with 2 for every kind; behaviour and misdirection looked
 * worse than they were because so little was shown. Five each side (ten in all) is the coordinator's change of 2026-12-26: measure it again.
 */
export const CONTEXT = Object.freeze({default: 2, behaviour: 5, misdirection: 5});

/** One request. `meta` stays here and is never sent. */
export function request({book, world, pass, user, meta = {}, model = PASSES[pass].model, effort = PASSES[pass].effort, max = PASSES[pass].max}) {
    const r = {params: {model, max_tokens: max, system: [{type: 'text', text: promptFor(pass, world)}], messages: [{role: 'user', content: [{type: 'text', text: user}]}],
        output_config: {effort, format: {type: 'json_schema', schema: SCHEMAS[pass]}}}};
    const hash = sha(JSON.stringify(toBatchLine({custom_id: '', ...r}).body));
    return {custom_id: `sr-${book}-${pass}-${hash.slice(0, 20)}`, ...r, hash, meta: {book, pass, model, version: PROMPT_VERSION, ...meta}};
}

const line = r => `${r.at} | ${r.text}`, cost = r => estimateTokens(r.text) + 6;
/** A timeline that fits: big scenes first, then an even spread. Reading order is kept. */
export function thin(lines, budget) {
    let total = lines.reduce((s, r) => s + cost(r), 0);
    if (total <= budget) return lines;
    const keep = new Set(), great = lines.filter(r => r.great); let used = 0;
    const take = (from, room) => { const all = from.reduce((s, r) => s + cost(r), 0), step = Math.max(1, all / room); let mark = 0, seen = 0;
        for (const r of from) { seen += cost(r); if (seen >= mark && used + cost(r) <= budget) { keep.add(r); used += cost(r); mark += cost(r) * step; } } };
    take(great, budget / 2); take(lines.filter(r => !keep.has(r)), budget - used);
    return lines.filter(r => keep.has(r));
}

export function linesRequests(pack, gaps, opts = {}) {
    if (!gaps.length) return [];
    const want = new Set(gaps), paras = pack.paras.filter(q => want.has(q.n));
    if (!paras.length) return [];
    const part = {...pack, paras, index: new Map(paras.map((q, i) => [q.at, i]))};
    return windows(part, {tokens: PASSES.lines.tokens, overlap: 0}).map(w => request({book: pack.key, world: pack.world, pass: 'lines', user: renderText(part, w.a, w.b), meta: {from: w.fresh, to: w.to, chapters: [...new Set(paras.slice(w.a, w.b + 1).map(q => q.n))]}, ...opts}));
}
export function turnsRequest(pack, lines, people = [], opts = {}) {
    const names = people.length ? `\n\nPEOPLE SEEN\n${people.map(p => `${p.name}, first at ${p.at}`).join('\n')}` : '';
    return request({book: pack.key, world: pack.world, pass: 'turns', user: `BOOK: ${pack.title}\nCHAPTERS: ${pack.chapters.length}${names}\n\nTIMELINE\n${thin(lines, PASSES.turns.budget).map(line).join('\n')}`, meta: {lines: lines.length}, ...opts});
}
/** One cheap request per stretch, over the whole book, so that having an ordinary moment says nothing about a chapter. It is told nothing about signs or events. */
export function ordinaryRequests(pack, opts = {}) {
    return windows(pack, {tokens: PASSES.ordinary.tokens, overlap: 0}).map(w => request({book: pack.key, world: pack.world, pass: 'ordinary', user: renderText(pack, w.a, w.b), meta: {from: w.fresh, to: w.to}, ...opts}));
}
const eventLine = e => `${e.n} | ${e.at} | ${e.title} | ${e.what}`;
/** `events` are blind ({n, at, title, what}). `variant` marks a run that is only for measuring. */
export function backRequests(pack, events, {variant = '', ...opts} = {}) {
    return windows(pack, {tokens: PASSES.back.tokens, cuts: events.map(e => e.at)}).flatMap(w => {
        const later = events.filter(e => compareAt(e.at, w.to) > 0);
        return later.length ? [request({book: pack.key, world: pack.world, pass: 'back', user: `LATER EVENTS\n${later.map(eventLine).join('\n')}\n\nTHE STRETCH\n${renderText(pack, w.a, w.b)}`,
            meta: {variant, from: w.fresh, to: w.to, read: w.from, events: later.map(e => e.n), words: w.words}, ...opts})] : [];
    });
}
const stop = new Set('the a an and or of to in on at for with from by is was were be has had his her their its it he she they that this who what when not no as into out up but'.split(' '));
const terms = t => new Set((String(t).toLowerCase().match(/[\p{L}]{3,}|[㐀-鿿]{2}/gu) || []).filter(w => !stop.has(w)));
export function chainRequest(pack, event, {lines, hints, people}, opts = {}) {
    // Nothing the event's own moment had not reached: a line that draws on a later place would tell the reader how it all ends.
    const before = lines.filter(r => compareAt(r.upto, event.at) <= 0), want = terms(`${event.title} ${event.what} ${hints.map(h => h.secondRead).join(' ')}`), near = new Set(hints.map(h => parseAt(h.at)?.chapter));
    const scored = before.map((r, i) => { let s = before.length - i <= 40 ? 6 : 0; for (const w of terms(r.text)) if (want.has(w)) s++; if (near.has(parseAt(r.at).chapter)) s += 2; if (r.great) s++; return {r, s, i}; }).sort((a, b) => b.s - a.s || b.i - a.i);
    const keep = new Set(); let used = 0; for (const x of scored) if (used + cost(x.r) <= PASSES.chain.budget) { keep.add(x.r); used += cost(x.r); }
    const met = people.filter(p => compareAt(p.first, event.at) <= 0);
    return request({book: pack.key, world: pack.world, pass: 'chain', user: `EVENT\n${eventLine(event)}\nAfterwards: ${event.changed || ''}\n\nPEOPLE\n${met.map(p => `${p.id} | ${p.name} | first at ${p.first}`).join('\n')}\n\nPASSAGES READERS MARKED\n${hints.map(h => `${h.at} | ${h.kind} | ${h.secondRead}`).join('\n') || 'none'}\n\nTHE LANDING PASSAGE\n${around(pack, event.at, 4)}\n\nTIMELINE UP TO THE EVENT\n${before.filter(r => keep.has(r)).map(line).join('\n')}`,
        meta: {event: event.n}, ...opts});
}
const around = (pack, at, side) => { const c = pack.index.get(at); return pack.paras.slice(Math.max(0, c - side), c + side + 1).filter(q => !pack.notes?.has(q.at)).map(q => `${q.at === at ? '>> ' : '   '}${q.at}: ${q.text}`).join('\n'); };
const passageOf = (pack, h) => around(pack, h.at, CONTEXT[h.kind] ?? CONTEXT.default);
/**
 * The passage and up to four later events, one of them the event the hint was written for. The hint itself is not shown, so a story that
 * only sounds right has nothing to lean on. `rivals(h)` lists the other later events it may be set against.
 */
export function matchRequests(pack, hints, eventOf, rivals, opts = {}) {
    const order = hints.map(h => ({h, k: sha(`match|${pack.edition}|${h.event}|${h.at}|${h.kind}|${h.variant || ''}`)})).sort((a, b) => (a.k < b.k ? -1 : 1)), out = [], n = PASSES.match.items;
    for (let i = 0; i < order.length; i += n) {
        const items = {}, text = order.slice(i, i + n).map(({h, k: seed}, j) => {
            const id = `m${i + j + 1}`, mix = ids => ids.map(x => [sha(`${seed}|${x}`), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]);
            const others = mix(rivals(h).filter(e => e !== h.event && compareAt(eventOf(e).at, h.at) > 0)).slice(0, PASSES.match.options - 1), options = mix([h.event, ...others].map(x => `${x}`));
            items[id] = {event: h.event, at: h.at, kind: h.kind, variant: h.variant || '', options};
            return `ITEM ${id}\n${passageOf(pack, h)}\n${options.map((e, q) => `${'ABCD'[q]}. ${eventOf(e).title}. ${eventOf(e).what}`).join('\n')}`;
        }).join('\n\n');
        out.push(request({book: pack.key, world: pack.world, pass: 'match', user: text, meta: {items}, ...opts}));
    }
    return out;
}
/** Items are shuffled by hash and carry a plain number, so neither order nor id says which event or run they came from. */
export function skepticRequests(pack, hints, eventOf, opts = {}) {
    const order = hints.map(h => ({h, k: sha(`${pack.edition}|${h.event}|${h.at}|${h.kind}|${h.secondRead}`)})).sort((a, b) => (a.k < b.k ? -1 : 1)), out = [];
    for (let i = 0; i < order.length; i += PASSES.skeptic.items) {
        const group = order.slice(i, i + PASSES.skeptic.items), items = {};
        const text = group.map(({h}, k) => {
            const id = `i${i + k + 1}`, e = eventOf(h.event);
            items[id] = {event: h.event, at: h.at, kind: h.kind, strength: h.strength, variant: h.variant || ''};
            return `ITEM ${id}\n${passageOf(pack, h)}\nCLAIM: The marked paragraph points to this later event: ${e.title}. ${e.what} What it is said to show: ${h.secondRead} Why: ${h.why}`;
        }).join('\n\n');
        out.push(request({book: pack.key, world: pack.world, pass: 'skeptic', user: text, meta: {items}, ...opts}));
    }
    return out;
}

// ---- name swap ------------------------------------------------------------------------------------------------------
const TITLED = /^(mr|mrs|ms|miss|sir|lord|lady|the|professor|madam|captain|uncle|aunt)$/i;
const forms = (p, others) => { const parts = p.name.split(/[\s·.]+/).filter(w => w.length > 2 && !TITLED.test(w) && !others.some(o => o.id !== p.id && o.name.split(/[\s·.]+/).includes(w))); return [p.name, ...parts]; };
/**
 * The same event with the person who did it exchanged for a bystander. A reader who goes by the text should find much less for it;
 * one who fills in a story will find about as much. null when the event names nobody who can be swapped. Pronouns are left alone.
 */
export function swapEvent(event, people) {
    const text = `${event.title} ${event.what} ${event.changed || ''}`, byId = new Map(people.map(p => [p.id, p]));
    const find = p => forms(p, people).filter(f => new RegExp(`(?<![\\p{L}])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(text));
    const actor = [...(event.actors || []).map(id => byId.get(id)).filter(Boolean), ...people.filter(p => !(event.actors || []).includes(p.id))].find(p => find(p).length);
    if (!actor) return null;
    const met = people.filter(p => p.id !== actor.id && parseAt(p.first) && compareAt(p.first, event.at) < 0);
    const other = met.filter(p => !(event.actors || []).includes(p.id) && !find(p).length).sort((a, b) => (sha(event.id + a.id) < sha(event.id + b.id) ? -1 : 1))[0] || met.find(p => find(p).length);
    if (!other) return null;
    const names = new Map(), short = p => forms(p, people)[1] || p.name;
    for (const f of forms(actor, people)) names.set(f, f === actor.name ? other.name : short(other));
    for (const f of forms(other, people)) if (!names.has(f)) names.set(f, f === other.name ? actor.name : short(actor));
    const re = new RegExp(`(?<![\\p{L}])(${[...names.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`, 'gu');
    const turn = t => String(t || '').replace(re, m => names.get(m));
    return {...event, id: `${event.id}~swap`, title: turn(event.title), what: turn(event.what), changed: turn(event.changed), swapped: [actor.id, other.id]};
}
