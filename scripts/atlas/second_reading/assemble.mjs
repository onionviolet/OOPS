// Turning points + hints + verdicts + chains -> lore/1. Takes hand-run files and paid-route files alike; made-up events never get through.
import {existsSync, readdirSync, writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compareAt, parseAt} from './view.mjs';
import {copied, hintProblems, laterNames, ordinaryProblem, STEP_KINDS, ROLES} from './check.mjs';
import {readJson, sha, workDir} from './packs.mjs';

/** How sure we are of a hint: what the reader said against what the skeptic said. A pair that is not listed is set aside. (Coordinator's rule, measured on HP1, 2026-12-26.) */
export const SURE_RULE = Object.freeze([
    {strength: 'strong', verdict: 'supported', sure: 'clear'},
    {strength: 'strong', verdict: 'stretched', sure: 'maybe'},
    {strength: 'fair', verdict: 'supported', sure: 'maybe'},
]);
/** Then the match test: shown the passage and four later events, did another reader pick this one? A miss costs a step. (RI1: the skeptic alone let two strong made-up hints through.) */
export const MATCH_RULE = Object.freeze({hit: {clear: 'clear', maybe: 'maybe'}, miss: {clear: 'maybe', maybe: null}});
export const sureOf = (strength, verdict, rule = SURE_RULE) => rule.find(r => r.strength === strength && r.verdict === verdict)?.sure || null;
/** 'clear', 'maybe' or null (set aside). `match` is 'hit', 'miss' or '' (not asked yet, counted as a miss). */
export const judge = (strength, verdict, match, rule = SURE_RULE) => { const s = sureOf(strength, verdict, rule); return s && MATCH_RULE[match === 'hit' ? 'hit' : 'miss'][s]; };
/** Two ordinary passages for every hint in a chapter, and at least this many in any chapter. */
export const FILLER = Object.freeze({perHint: 2, least: 2, minWords: 7, maxWords: 34});

const arr = v => (Array.isArray(v) ? v : []);
/** Everything on disk for one book. Missing pieces come back empty, so a book can be assembled before its chains land. */
export function gather(key, dir = workDir) {
    const at = (...p) => join(dir, ...p), maybe = f => (existsSync(f) ? readJson(f) : null);
    const names = d => (existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', {numeric: true})) : []);
    const turns = maybe(at('turns', `${key}.json`)), extra = maybe(at('turns', `${key}.decoys.json`)), keyFile = maybe(at('pipeline', 'keys', `${key}.decoys.json`));
    const hints = [], chains = [], windows = [], verdicts = [], answers = [], unread = [];
    for (const f of names(at('hints', key))) {
        const j = readJson(at('hints', key, f)), id = /^chain_(\w+)\.json$/.exec(f)?.[1];
        if (id) chains.push(...(Array.isArray(j) ? j : [j]).map(c => ({...c, event: c.event || id})));
        else if (/^skeptic_/.test(f)) verdicts.push(...arr(j.verdicts || j));
        else if (Array.isArray(j) || Array.isArray(j.hints)) { hints.push(...arr(j.hints || j).map(h => ({...h, file: f}))); windows.push({file: f, from: j.from || '', to: j.to || ''}); }
        else unread.push(f);
    }
    for (const f of names(at('skeptic', key)).filter(x => /^verdict_/.test(x))) verdicts.push(...arr(readJson(at('skeptic', key, f)).verdicts));
    for (const f of names(at('match', key)).filter(x => /^answer_/.test(x))) answers.push(...arr(readJson(at('match', key, f)).answers));
    const matchKey = maybe(at('sealed', `${key}.match.json`));
    return {key, answers, matchKey, ordinary: maybe(at('ordinary', `${key}.json`)), turns, decoyEvents: arr(extra?.events), decoyIds: arr(keyFile?.decoys), sealed: maybe(at('sealed', `${key}.json`)), items: maybe(at('sealed', `${key}.items.json`)), swaps: maybe(at('sealed', `${key}.swaps.json`)),
        hints, chains, windows, verdicts, unread};
}

/** Reader ids (T4) and file ids (e4) -> one record per event, with made-up ones marked. */
export function eventIndex({turns, decoyEvents = [], decoyIds = [], sealed}) {
    const made = new Set([...decoyIds, ...decoyEvents.map(e => e.id), ...Object.values(sealed || {}).filter(x => x.decoy).map(x => x.id)]);
    const byId = new Map([...arr(turns?.events), ...decoyEvents].map(e => [e.id, {...e, decoy: made.has(e.id)}]));
    const find = id => byId.get(sealed?.[id]?.id ?? id) || null;
    return {all: [...byId.values()], find};
}

/** Verdicts by hint. Ids are either sealed item ids (i7 -> event, place, kind) or `event@place`. */
function verdictIndex(verdicts, items, find) {
    const out = new Map(), key = (e, at, kind) => `${e}|${at}|${kind || ''}`;
    for (const v of verdicts) {
        const item = items?.[v.id], m = /^(\w+)@(c\d+p\d+)/.exec(v.id || '');
        const e = find(item?.event ?? m?.[1]), at = item?.at ?? m?.[2];
        if (!e || !at) continue;
        out.set(key(e.id, at, item?.kind), v);
        if (!out.has(key(e.id, at))) out.set(key(e.id, at), v);
    }
    return h => out.get(key(h.eventId, h.at, h.kind)) || out.get(key(h.eventId, h.at)) || null;
}

/** 'hit', 'miss' or '' for each hint. The key is sealed/<book>.match.json ({m1: {item, event, opts}}) or the paid route's {event, at, kind, options}. */
export function matchIndex({answers = [], matchKey, items}, find) {
    const out = new Map();
    for (const a of answers) {
        const q = matchKey?.[a.id]; if (!q) continue;
        const item = q.item ? items?.[q.item] : q, options = q.opts || q.options || [], picked = options['ABCD'.indexOf(a.pick)];
        const id = x => find(x)?.id ?? x;
        if (item) out.set(`${id(q.event)}|${item.at}|${item.kind || ''}`, a.pick !== 'none' && picked !== undefined && id(picked) === id(q.event) ? 'hit' : 'miss');
    }
    return h => out.get(`${h.eventId}|${h.at}|${h.kind}`) || out.get(`${h.eventId}|${h.at}|`) || '';
}

const COMMON = new Set('the a an and or of to in on at for with from by is was were be been has have had his her their its it he she they them him that this who what when not no as into out up but down off over after before all one two only own very so than then there here more most some any will would can could did does do gets got takes took'.split(' '));
const stems = t => new Set((String(t).toLowerCase().match(/[\p{L}]{4,}/gu) || []).filter(w => !COMMON.has(w)).map(w => w.replace(/(?:ing|ed|es|s|ly)$/, '').slice(0, 7)));
const usualCache = new WeakMap();
/** In how many paragraphs (or timeline lines, for a Chinese book) each word turns up. */
function usual(pack, lines) {
    if (!usualCache.has(pack)) { const words = new Map(), from = pack.lang === 'zh' ? lines : pack.paras; for (const q of from) for (const w of stems(q.text)) words.set(w, (words.get(w) || 0) + 1); usualCache.set(pack, {words, size: from.length}); }
    return usualCache.get(pack);
}
/**
 * Does the text where the event is said to happen speak of it? true, false, or null when it cannot be told here (a Chinese page, and
 * no English timeline line beside it that settles it). Needs two of the event's own words within three paragraphs or in a timeline line that covers the place, and one of
 * them has to be uncommon in the book, so the hero's name and the usual setting prove nothing. This only catches a wrong place: an event that was
 * merely likely there still passes, and the chain reader is what stops it.
 */
export function landing(event, pack, lines = [], {side = 3, need = 2} = {}) {
    const i = pack.index.get(event.at); if (i === undefined) return false;
    const want = stems(`${event.title} ${event.what} ${event.changed || ''}`), counts = usual(pack, lines), most = Math.max(2, counts.size * 0.02);
    const near = lines.filter(r => (compareAt(r.at, event.at) <= 0 && compareAt(r.upto, event.at) >= 0) || Math.abs((pack.index.get(r.at) ?? Infinity) - i) <= 12);
    const page = pack.lang === 'zh' ? '' : pack.paras.slice(Math.max(0, i - side), i + side + 1).map(q => q.text).join(' ');
    const hit = [...stems(`${page} ${near.map(r => r.text).join(' ')}`)].filter(w => want.has(w));
    if (hit.length >= need && hit.some(w => (counts.words.get(w) || 0) <= most)) return true;
    return pack.lang === 'zh' ? null : false;
}

/** Chapters whose every paragraph lies inside some stretch a reader reported on ({from, to} in its file). Notes by the author do not count. */
export function reread(windows, pack) {
    const read = new Uint8Array(pack.paras.length), noRange = [];
    for (const w of windows || []) { const a = pack.index.get(w.from), b = pack.index.get(w.to); if (a === undefined || b === undefined) noRange.push(w.file || w.from || '?'); else read.fill(1, a, b + 1); }
    const missed = new Set(); pack.paras.forEach((q, i) => { if (!read[i] && !pack.notes?.has(q.at)) missed.add(q.n); });
    return {chapters: pack.chapters.filter(c => c.words > 0 && !missed.has(c.n)).map(c => c.n), of: pack.chapters.length, noRange};
}

/** -> {lore, setAside, roads, counts}. Pure: same input, same output. */
export function assemble(input, pack, timeline = {lines: []}, {rule = SURE_RULE, facts = []} = {}) {
    const {turns, hints = [], chains = [], verdicts = [], items = null} = input;
    if (!turns) throw new Error(`${input.key}: no turning points yet`);
    const {all, find} = eventIndex(input), aside = [], put = (kind, why, data) => aside.push({kind, why, ...data});
    const people = arr(turns.people).map(p => ({id: p.id, name: p.name, first: p.first, line: p.line, after: p.after || '', lineAfter: p.lineAfter || '', ...(p.nameAfter ? {nameAfter: p.nameAfter} : {})}))
        .filter(p => pack.index.has(p.first) || (put('person', 'no such place', {person: p}), false));
    const known = new Set(people.map(p => p.id)), verdictFor = verdictIndex(verdicts, items, find), matchFor = matchIndex(input, find);
    const chainOf = new Map(); for (const c of chains) { const e = find(c.event); if (e) chainOf.set(e.id, c); }

    // One hint per event, place and kind. Overlapping stretches can find it twice; the stronger one stays.
    const rank = {strong: 0, fair: 1, weak: 2}, best = new Map();
    for (const raw of hints) {
        const e = find(raw.event), h = {eventId: e?.id, at: raw.at, kind: raw.kind, firstRead: raw.firstRead, secondRead: raw.secondRead, strength: raw.strength, why: raw.why};
        const wrong = hintProblems(h, e, pack, people);
        if (wrong.length) { put('hint', wrong.join('; '), {event: e?.id ?? raw.event, hint: h}); continue; }
        const k = `${e.id}|${h.at}|${h.kind}`, had = best.get(k);
        if (!had || rank[h.strength] < rank[had.strength]) best.set(k, h);
    }
    const checked = [...best.values()], same = copied(checked.map((h, i) => ({id: i, text: `${h.firstRead} . ${h.secondRead} . ${h.why}`})), pack, people.map(p => p.name));
    const kept = new Map(), untaken = new Map();
    checked.forEach((h, i) => {
        const e = find(h.eventId), v = verdictFor(h), {eventId, ...hint} = h, match = matchFor(h), note = {event: eventId, hint, verdict: v?.verdict || '', match, reason: v?.reason || ''};
        const sure = v && judge(h.strength, v.verdict, match, rule);
        if (same.has(i)) return put('hint', 'repeats the book’s wording', note);
        if (e.decoy) { if (sure && match === 'hit') untaken.set(eventId, [...(untaken.get(eventId) || []), {...hint, sure}]); return put('hint', 'points to a made-up event', note); }
        if (!v) return put('hint', 'not checked by a skeptic yet', note);
        if (!sure) return put('hint', sureOf(h.strength, v.verdict, rule) ? `${h.strength} and ${v.verdict}, but ${match ? 'the match test picked something else' : 'no match test yet'}` : `${h.strength} and ${v.verdict}`, note);
        if (!kept.has(eventId)) kept.set(eventId, []);
        kept.get(eventId).push({...hint, sure});
    });

    // An event has to be confirmed on its own: the chain reader found it, and the page it lands on speaks of it.
    const confirmed = e => {
        const c = chainOf.get(e.id), why = !pack.index.has(e.at) ? 'no such place' : !c ? 'not confirmed by a chain reader yet' : c.found !== true ? 'the chain reader did not find it in the book' : landing(e, pack, timeline.lines) === false ? 'the place it is said to happen does not speak of it' : '';
        if (!why && landing(e, pack, timeline.lines) === null) put('note', 'only the chain reader confirmed this event; its page could not be checked by words', {event: e.id});
        if (why) put('event', why, {event: e, hints: kept.get(e.id) || []});
        return !why;
    };
    const real = all.filter(e => !e.decoy && confirmed(e)).sort((a, b) => compareAt(a.at, b.at));
    for (const e of all.filter(x => x.decoy)) put('event', 'made up for the test', {event: e});
    const numbered = new Map(real.map((e, i) => [e.id, `e${i + 1}`]));
    const events = real.map(e => {
        const c = chainOf.get(e.id) || {}, id = numbered.get(e.id);
        const chain = arr(c.chain).filter(s => (STEP_KINDS.includes(s.kind) && pack.index.has(s.at) && compareAt(s.at, e.at) <= 0) || (put('step', 'no such place, or after its event', {event: e.id, step: s}), false))
            .map(s => ({at: s.at, kind: s.kind, what: s.what, who: arr(s.who).filter(w => known.has(w) || (put('step', 'person is not on the list', {event: e.id, person: w}), false)), because: s.because || ''})).sort((a, b) => compareAt(a.at, b.at));
        const roles = arr(c.roles).filter(r => (known.has(r.who) && ROLES.includes(r.role)) || (put('role', 'person is not on the list', {event: e.id, role: r}), false))
            .map(r => {
                const at = [r.gapAt ?? []].flat(), lost = at.filter(x => !pack.index.has(x));
                if (r.gap && lost.length) put('gap', `no such place: ${lost.join(', ')}`, {event: e.id, role: r});
                return {r, gap: r.gap && !lost.length ? {gap: r.gap, ...(at.length ? {gapAt: [...at].sort(compareAt)} : {})} : {}};
            }).map(({r, gap}) => ({who: r.who, role: r.role, did: r.did, knew: r.knew || '', knewAt: pack.index.has(r.knewAt) ? r.knewAt : '', gains: r.gains || '', pays: r.pays || '', at: arr(r.at).filter(at => pack.index.has(at)).sort(compareAt), ...gap}));
        return {id, at: e.at, title: e.title, what: e.what, changed: e.changed, teaser: e.askedFrom ? e.teaser || '' : '', askedFrom: e.teaser ? e.askedFrom || '' : '',
            chain, roles, hints: (kept.get(e.id) || []).sort((a, b) => compareAt(a.at, b.at)), otherReading: c.otherReading || '', open: c.open || ''};
    });

    // Ordinary moments written for reading come first. The raw scene notes only stand in while a book has none.
    const signs = new Set(events.flatMap(e => e.hints.map(h => h.at))), written = Array.isArray(input.ordinary) ? new Map() : null;
    if (written) {
        const good = input.ordinary.filter(o => { const why = ordinaryProblem(o, pack, people, signs); if (why) put('ordinary', why, {ordinary: o}); return !why; });
        const same = copied(good.map((o, i) => ({id: i, text: o.line})), pack, people.map(p => p.name));
        good.forEach((o, i) => { if (same.has(i)) put('ordinary', 'repeats the book’s wording', {ordinary: o}); else if (written.has(o.at)) put('ordinary', 'a second line for one paragraph', {ordinary: o}); else written.set(o.at, {at: o.at, firstRead: o.line.trim()}); });
    }
    // Ordinary passages, so that a first reading on its own never says "this one matters".
    const perChapter = new Map(); for (const e of events) for (const h of e.hints) { const n = parseAt(h.at).chapter; perChapter.set(n, (perChapter.get(n) || 0) + 1); }
    const sentence = t => String(t || '').split(/(?<=[.;])\s/)[0].replace(/;$/, '.').trim(), used = new Set(events.flatMap(e => e.hints.map(h => h.at)));
    const pool = [...facts, ...timeline.lines.filter(r => r.plain && parseAt(r.at).chapter === parseAt(r.upto).chapter).map(r => ({at: r.at, firstRead: sentence(r.plain)})), ...timeline.lines.filter(r => r.from === 'line').map(r => ({at: r.at, firstRead: sentence(r.text)}))]
        .filter(p => p.firstRead && p.firstRead.split(/\s+/).length <= FILLER.maxWords && p.firstRead.split(/\s+/).length >= FILLER.minWords && !/^[A-Z][\w ]{2,20}: |\blocator|\bchapter\b|currency|\bshard\b/i.test(p.firstRead) && !used.has(p.at) && !pack.notes?.has(p.at) && !laterNames(p.firstRead, parseAt(p.at).chapter, people).length);
    const copies = copied(pool.map((p, i) => ({id: i, text: p.firstRead})), pack), chosen = new Map(), count = new Map();
    pool.map((p, i) => ({...p, i, order: sha(`${p.at} ${p.firstRead}`)})).filter(p => !copies.has(p.i)).sort((a, b) => (a.order < b.order ? -1 : 1)).forEach(p => {
        const n = parseAt(p.at).chapter, most = Math.max(FILLER.least, FILLER.perHint * (perChapter.get(n) || 0));
        if (chosen.has(p.at) || (count.get(n) || 0) >= most) return;
        chosen.set(p.at, {at: p.at, firstRead: p.firstRead}); count.set(n, (count.get(n) || 0) + 1);
    });
    const plain = written?.size ? written : chosen;
    const again = reread(input.windows, pack);
    const lore = {schema: 'lore/1', book: input.key, world: pack.world, title: turns.title || pack.title, chapters: pack.chapters.length, edition: pack.edition,
        ...(pack.parts?.length ? {parts: pack.parts} : {}), reread: {chapters: again.chapters, of: again.of}, people, events, passages: [...plain.values()].sort((a, b) => compareAt(a.at, b.at))};
    // Roads the book opened and never took: made-up events whose passages still held up. Kept in a file of their own.
    const doubt = all.filter(e => e.decoy && chainOf.get(e.id)?.found === true).map(e => e.id);
    const roads = {schema: 'lore-roads/1', book: input.key, edition: pack.edition, invented: true, note: 'These events were invented for a test. None of them happens in the book. The passages are real and leave room for them.',
        roads: all.filter(e => e.decoy && untaken.has(e.id) && !doubt.includes(e.id)).sort((a, b) => compareAt(a.at, b.at)).map((e, i) => ({id: `road${i + 1}`, invented: true, wouldBeAt: e.at, title: e.title, what: e.what, changed: e.changed || '',
            passages: untaken.get(e.id).sort((a, b) => compareAt(a.at, b.at)).map(h => ({at: h.at, kind: h.kind, firstRead: h.firstRead, couldMean: h.secondRead, why: h.why, sure: h.sure}))}))};
    for (const id of doubt) put('event', 'made up for the test, but the chain reader says it happens: look at it by hand', {event: find(id)});
    const tally = {}; for (const e of events) for (const h of e.hints) tally[h.sure] = (tally[h.sure] || 0) + 1;
    return {lore, roads, setAside: {schema: 'lore-set-aside/1', book: input.key, edition: pack.edition, items: aside},
        counts: {events: events.length, people: people.length, withChain: events.filter(e => e.chain.length).length, hints: tally, roads: roads.roads.length, reread: `${again.chapters.length} of ${again.of} chapters`, ...(again.noRange.length ? {hintFilesWithoutRange: again.noRange} : {}), passages: lore.passages.length, passagesFrom: plain === written ? 'ordinary moments' : 'raw scene notes', setAside: aside.length}};
}

export function writeLore(result, dir = join(workDir, 'lore')) {
    mkdirSync(dir, {recursive: true});
    const {lore, setAside, roads} = result, f = join(dir, `${lore.book}.json`);
    writeFileSync(f, JSON.stringify(lore, null, 1) + '\n');
    writeFileSync(join(dir, `${lore.book}.set-aside.json`), JSON.stringify(setAside, null, 1) + '\n');
    writeFileSync(join(dir, `${lore.book}.roads.json`), JSON.stringify(roads, null, 1) + '\n');
    return f;
}
