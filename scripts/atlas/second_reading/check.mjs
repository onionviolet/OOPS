// Checks on second-reading data: shape, places, order, copied wording, and anything that gives a later event away.
import {createHash} from 'node:crypto';
import {parseAt, compareAt, latestChapter, view} from './view.mjs';

export const HINT_KINDS = ['planted', 'echo', 'absence', 'behaviour', 'object', 'misdirection'];
export const STRENGTHS = ['strong', 'fair', 'weak'];
export const STEP_KINDS = ['cause', 'condition', 'choice', 'chance', 'cover'];
export const ROLES = ['mover', 'helper', 'unwitting', 'blocker', 'target', 'bystander'];
export const VERDICTS = ['supported', 'stretched', 'wrong'];
const str = v => typeof v === 'string', full = v => str(v) && v.trim().length > 0;

// ---- copied wording -------------------------------------------------------------------------------------------
export const COPY_WORDS = 9, COPY_HAN = 8;
const wordsOf = t => String(t || '').replace(/’/g, "'").toLowerCase().match(/[\p{L}\p{N}]+(?:'[\p{L}]+)*/gu) || [];
const hanRuns = t => String(t || '').match(/[㐀-鿿]+/g) || [];
/**
 * Ids of entries that repeat the source: 9 whole words in a row, or 8 Chinese characters in a row (punctuation ends a run).
 * `names` are allowed to repeat. The entries are indexed and the source is walked once, so a 4-million-word book stays quick.
 */
export function copied(entries, pack, names = []) {
    const want = new Map(), add = (gram, id) => { const s = want.get(gram); if (s) s.add(id); else want.set(gram, new Set([id])); };
    const allowed = names.filter(n => /[㐀-鿿]/.test(n || ''));
    for (const {id, text} of entries) {
        const w = wordsOf(text);
        for (let i = 0; i + COPY_WORDS <= w.length; i++) add(w.slice(i, i + COPY_WORDS).join(' '), id);
        for (const run of hanRuns(text)) for (let i = 0; i + COPY_HAN <= run.length; i++) { const g = run.slice(i, i + COPY_HAN); if (!allowed.some(n => n.includes(g))) add(`h:${g}`, id); }
    }
    const hit = new Set();
    if (!want.size) return hit;
    const take = g => { const s = want.get(g); if (s) for (const id of s) hit.add(id); };
    let carry = [];
    for (const q of pack.paras) {
        if (pack.lang === 'zh') { for (const run of hanRuns(q.text)) for (let i = 0; i + COPY_HAN <= run.length; i++) take(`h:${run.slice(i, i + COPY_HAN)}`); }
        const w = [...carry, ...wordsOf(q.text)];
        for (let i = 0; i + COPY_WORDS <= w.length; i++) take(w.slice(i, i + COPY_WORDS).join(' '));
        carry = w.slice(-(COPY_WORDS - 1));
    }
    return hit;
}

// ---- names that have not come up yet ----------------------------------------------------------------------------
const PLAIN_WORDS = new Set(['the', 'lord', 'lady', 'miss', 'mister', 'madam', 'professor', 'captain', 'uncle', 'aunt', 'king', 'queen', 'prince', 'princess', 'saint', 'elder', 'doctor', 'father', 'mother', 'brother', 'sister', 'young', 'master']);
const nameParts = n => String(n || '').match(/[\p{Lu}][\p{L}]{3,}|[㐀-鿿]{2,}/gu)?.filter(w => !PLAIN_WORDS.has(w.toLowerCase())) || [];
/** Names in `text` of people first met after `chapter`. A surname shared with someone already met does not count. */
export function laterNames(text, chapter, people = []) {
    const met = new Set(), ahead = [];
    for (const p of people) { const a = parseAt(p.first); if (a && a.chapter <= chapter) nameParts(p.name).forEach(w => met.add(w)); else if (a) ahead.push(p); }
    const has = w => (/[㐀-鿿]/.test(w) ? String(text).includes(w) : new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'u').test(String(text)));
    return ahead.filter(p => nameParts(p.name).some(w => !met.has(w) && has(w))).map(p => p.id);
}
/** Words that judge a belief from outside. `knew` is the person's own view; what they missed belongs in `gap`. */
const FROM_OUTSIDE = /\b(?:(?:was|is|were|are) (?:wrong|mistaken)|wrongly|mistakenly|in (?:fact|truth|reality)|(?:did|does|do) not (?:know|realise|realize|see|notice|suspect)|(?:didn't|doesn't) (?:know|realise|realize|see|notice|suspect)|unaware|had no idea|nobody (?:points|tells|told|noticed)|little did|not yet)\b/i;
/** Why a line cannot stand as an ordinary moment, or ''. `signs` are the paragraphs of kept hints. */
export function ordinaryProblem(o, pack, people = [], signs = new Set()) {
    const line = typeof o?.line === 'string' ? o.line.trim() : '', at = parseAt(o?.at), words = line.split(/\s+/).length;
    if (!at || !pack.index.has(o.at)) return 'no such place';
    if (pack.notes?.has(o.at)) return 'an author’s note, not the story';
    if (signs.has(o.at)) return 'sits on the paragraph of a kept sign';
    if (!/^["“'‘]?[\p{Lu}\p{N}]/u.test(line) || !/[.!?…]["”'’]?$/.test(line) || words < 3 || words > 60 || /^[\p{L} ]{2,20}: |\bc\d+p\d+\b|[|{}<>]|\n/u.test(line)) return 'not a plain sentence';
    if (laterNames(line, at.chapter, people).length) return 'names someone not met yet';
    if (GIVES_AWAY.test(line)) return 'says it matters';
    return '';
}
const GIVES_AWAY = /\b(foreshadow\w*|hint(?:s|ed|ing)? (?:at|that)|turns out|will (?:later|prove|matter)|later (?:proves|shows|learns|we learn)|pay(?:s)? off|in hindsight|clue)\b/i;

// ---- one hint -----------------------------------------------------------------------------------------------------
/** Problems that keep one hint out. `event` is the event it points to. */
export function hintProblems(h, event, pack, people = []) {
    const out = [];
    if (!h || !['firstRead', 'secondRead', 'why'].every(k => full(h[k])) || !HINT_KINDS.includes(h.kind) || !STRENGTHS.includes(h.strength)) out.push('shape');
    const at = parseAt(h?.at);
    if (!at || !pack.index.has(h.at)) return [...out, 'no such place'];
    if (pack.notes?.has(h.at)) out.push('an author’s note, not the story');
    if (!event) return [...out, 'no such event'];
    if (compareAt(h.at, event.at) >= 0) out.push('not before its event');
    if (laterNames(h.firstRead, at.chapter, people).length) out.push('first reading names someone not met yet');
    if (GIVES_AWAY.test(h.firstRead || '')) out.push('first reading says it matters');
    return out;
}
export function verdictProblems(v, ids) {
    return [...(!v || !ids.has(v.id) ? ['no such item'] : []), ...(!VERDICTS.includes(v?.verdict) ? ['verdict'] : [])];
}

// ---- how the lines sound --------------------------------------------------------------------------------------------
const FOG = /\b(something|someone|somehow|a certain|a sense of|seems|matters|points to|reveals|underscores|serves to|sets up|foreshadow\w*)\b/i;
const TEMPLATE = /^(?:It|This|The passage|The paragraph)\b/;
/** The line editor's cheap checks, as warnings: a bad batch shows at once. [{where, what}] */
export function styleWarnings(lore, pack = null) {
    const out = [], say = (where, what) => out.push({where, what}), fog = (where, t) => { const m = FOG.exec(t || ''); if (m) say(where, `style, foggy word: ${m[1].toLowerCase()}`); };
    const names = [...new Set(lore.people.flatMap(p => nameParts(p.name)))], has = (t, n) => new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, 'u').test(t);
    for (const p of lore.people) for (const k of ['line', 'lineAfter']) fog(`person ${p.id} ${k}`, p[k]);
    for (const e of lore.events) {
        const w = `event ${e.id}`;
        for (const k of ['title', 'what', 'changed', 'teaser', 'otherReading', 'open']) fog(`${w} ${k}`, e[k]);
        (e.chain || []).forEach((s, i) => { for (const k of ['what', 'because']) fog(`${w} step ${i + 1} ${k}`, s[k]); });
        (e.roles || []).forEach((r, i) => { for (const k of ['did', 'knew', 'gap', 'gains', 'pays']) fog(`${w} role ${i + 1} ${k}`, r[k]); });
        (e.hints || []).forEach((h, i) => { const x = `${w} hint ${i + 1}`;
            for (const k of ['firstRead', 'secondRead', 'why']) fog(`${x} ${k}`, h[k]);
            if (TEMPLATE.test(h.why || '')) say(x, 'style, why opens with a template');
            const page = pack?.lang === 'en' ? pack.paras[pack.index.get(h.at)]?.text || '' : '';
            if (page && !names.some(n => has(h.firstRead || '', n)) && names.some(n => has(page, n))) say(x, 'style, first reading names nobody although the paragraph does'); });
    }
    (lore.passages || []).forEach((p, i) => fog(`passage ${i + 1}`, p.firstRead));
    const the = lore.events.filter(e => /^The\b/.test(e.title || '')).length;
    if (lore.events.length > 2 && the * 3 > lore.events.length) say('titles', `style, too many start with The: ${the}`);
    return out;
}

// ---- a whole lore/1 file --------------------------------------------------------------------------------------------
/** [{level: 'error'|'warning', where, what}]. Pass the pack to check places, edition and wording; without it only shape and leaks are checked. */
export function checkLore(lore, pack = null, {decoys = []} = {}) {
    const out = [], bad = (where, what) => out.push({level: 'error', where, what}), warn = (where, what) => out.push({level: 'warning', where, what});
    if (lore?.schema !== 'lore/1' || !full(lore.book) || !Array.isArray(lore.people) || !Array.isArray(lore.events)) { bad('file', 'not a lore/1 file'); return out; }
    const place = (at, where, blank = false) => { if (blank && !at) return true; const ok = parseAt(at) && (!pack || pack.index.has(at)); if (!ok) bad(where, `no such place: ${at}`); return ok; };
    if (pack && lore.edition !== pack.edition) bad('file', `made from another edition of the text (${lore.edition}, now ${pack.edition})`);
    if (pack && lore.chapters !== pack.chapters.length) bad('file', `chapter count is ${lore.chapters}, the text has ${pack.chapters.length}`);
    const people = lore.people, ids = new Set(people.map(p => p.id)), texts = [];
    const say = (where, text) => { if (full(text)) texts.push({id: where, text}); };
    if (ids.size !== people.length) bad('people', 'two people share an id');
    const named = (where, text, at, level = bad) => { const a = parseAt(at); const n = a && full(text) ? laterNames(text, a.chapter, people) : []; if (n.length) level(where, `names someone not met yet: ${n.join(', ')}`); };
    for (const p of people) {
        const w = `person ${p.id}`;
        if (!full(p.id) || !full(p.name) || !full(p.line)) bad(w, 'shape');
        place(p.first, w); place(p.after, w, true);
        if (Boolean(p.after) !== full(p.lineAfter)) bad(w, 'after and lineAfter come together');
        if (p.after && compareAt(p.after, p.first) < 0) bad(w, 'after comes before first');
        // An id that carries a name only the ending gives away would sit in the page source from the first chapter on.
        const early = new Set(nameParts(`${p.name} ${p.line}`).map(x => x.toLowerCase())), late = nameParts(`${p.lineAfter || ''} ${p.nameAfter || ''}`).map(x => x.toLowerCase()).filter(x => !early.has(x));
        if (late.some(x => String(p.id).toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(x))) bad(w, 'the id carries a name that only comes out later');
        if (p.nameAfter && !p.after) bad(w, 'nameAfter needs after');
        named(w, p.line, p.first, warn); named(w, p.lineAfter, p.after, warn); say(`${w} line`, p.line); say(`${w} after`, p.lineAfter);
    }
    const partList = Array.isArray(lore.parts) ? lore.parts : [];
    partList.forEach((p, i) => { if (!full(p.title) || !(p.from <= p.to) || (i && p.from <= partList[i - 1].to)) bad(`part ${i + 1}`, 'shape or order'); });
    const rr = lore.reread;
    if (!rr) warn('file', 'does not say which chapters were reread');
    else if (!Array.isArray(rr.chapters) || rr.of !== lore.chapters || rr.chapters.length > rr.of || new Set(rr.chapters).size !== rr.chapters.length || (pack && rr.chapters.some(n => !pack.chapters.some(c => c.n === n)))) bad('reread', 'does not fit the book');
    else for (const e of lore.events) for (const h of e.hints || []) if (!rr.chapters.includes(parseAt(h.at)?.chapter)) warn(`event ${e.id}`, 'has a hint from a chapter that is not listed as wholly reread');
    const made = new Set(decoys), eventIds = new Set();
    lore.events.forEach((e, i) => {
        const w = `event ${e.id}`;
        if (eventIds.has(e.id)) bad(w, 'id used twice'); eventIds.add(e.id);
        if (made.has(e.title)) bad(w, 'this event was made up for the test');
        if (![e.title, e.what, e.changed].every(full)) bad(w, 'shape');
        place(e.at, w);
        if (i && compareAt(lore.events[i - 1].at, e.at) > 0) bad(w, 'out of reading order');
        if (full(e.teaser) !== Boolean(e.askedFrom)) bad(w, 'teaser and askedFrom come together');
        if (e.askedFrom && place(e.askedFrom, w)) { if (compareAt(e.askedFrom, e.at) >= 0) bad(w, 'question is asked after the event'); named(`${w} question`, e.teaser, e.askedFrom); }
        for (const k of ['title', 'what', 'changed', 'teaser', 'otherReading', 'open']) say(`${w} ${k}`, e[k]);
        named(w, `${e.title} ${e.what} ${e.changed} ${e.otherReading || ''} ${e.open || ''}`, e.at, warn);
        (e.chain || []).forEach((s, k) => { const x = `${w} step ${k + 1}`;
            if (!STEP_KINDS.includes(s.kind) || !full(s.what)) bad(x, 'shape');
            if (place(s.at, x) && compareAt(s.at, e.at) > 0) bad(x, 'comes after its event');
            if (k && compareAt(e.chain[k - 1].at, s.at) > 0) warn(x, 'out of reading order');
            for (const p of s.who || []) if (!ids.has(p)) bad(x, `unknown person: ${p}`);
            say(`${x} what`, s.what); say(`${x} because`, s.because); });
        (e.roles || []).forEach((r, k) => { const x = `${w} role ${k + 1}`;
            if (!ROLES.includes(r.role) || !full(r.did)) bad(x, 'shape');
            if (!ids.has(r.who)) bad(x, `unknown person: ${r.who}`);
            place(r.knewAt, x, true); for (const at of r.at || []) { place(at, x); } const own = latestChapter({...r, gap: '', gapAt: ''}); if (own > (parseAt(e.at)?.chapter ?? 0)) warn(x, `rests on a later place, so it waits until chapter ${own}`);
            if (r.gap !== undefined || r.gapAt !== undefined) {
                const places = [r.gapAt ?? []].flat(), last = Math.max(latestChapter({g: r.gap, places}), parseAt(e.at)?.chapter ?? 0);
                if (!full(r.gap)) bad(x, 'gapAt without a gap'); for (const at of places) place(at, x);
                if (latestChapter({g: r.gap, places}) < 0) warn(x, 'gap names no place, so it waits for the end of the book');
                named(`${x} gap`, r.gap, `c${last}p1`, warn);
            }
            if (FROM_OUTSIDE.test(r.knew || '')) warn(x, 'knew speaks from outside the person; what they missed goes in gap');
            for (const f of ['did', 'knew', 'gap', 'gains', 'pays']) say(`${x} ${f}`, r[f]); });
        (e.hints || []).forEach((h, k) => { const x = `${w} hint ${k + 1}`;
            for (const p of hintProblems(h, e, pack || {index: {has: () => true}}, people)) bad(x, p);
            const twice = (pack?.repeats || []).find(r => compareAt(r.from, h.at) <= 0 && compareAt(h.at, r.to) <= 0); if (twice) warn(x, `sits in a block the file prints twice (first at ${twice.of})`);
            for (const f of ['firstRead', 'secondRead', 'why']) say(`${x} ${f}`, h[f]); });
    });
    (lore.passages || []).forEach((p, i) => { place(p.at, `passage ${i + 1}`); named(`passage ${i + 1}`, p.firstRead, p.at); say(`passage ${i + 1}`, p.firstRead); });
    // A sign that stands alone in its chapter is as good as marked.
    const plainIn = new Set((lore.passages || []).map(p => parseAt(p.at)?.chapter)), signAt = new Set(lore.events.flatMap(e => (e.hints || []).map(h => h.at)));
    for (const n of new Set([...signAt].map(at => parseAt(at)?.chapter))) if ((lore.passages || []).length && !plainIn.has(n)) warn(`chapter ${n}`, 'has a sign and no ordinary moment beside it');
    (lore.passages || []).forEach((p, i) => { if (signAt.has(p.at)) bad(`passage ${i + 1}`, 'sits on the paragraph of a kept sign'); });
    if (lore.events.some(e => (e.hints || []).length) && !(lore.passages || []).length) warn('file', 'no ordinary passages, so hints stay out of sight until their event');
    if (pack) for (const id of copied(texts, pack, people.map(p => p.name))) bad(id, 'repeats the book’s wording');
    for (const s of styleWarnings(lore, pack)) warn(s.where, s.what);
    for (const l of leaks(lore)) bad('chapter limit', l);
    return out;
}

/** Every later fact that turns up in view(lore, limit), for every limit. Empty means the limit holds. */
export function leaks(lore, show = view) {
    const chapters = Math.max(0, lore.chapters || 0, ...lore.events.map(e => parseAt(e.at)?.chapter || 0)), out = [];
    for (let L = -1; L <= chapters; L++) {
        // The book's own title is on the cover, so a name inside it is not a leak.
        const v = show(lore, L), page = JSON.stringify({...v, title: ''}), later = at => (parseAt(at)?.chapter ?? Infinity) > L;
        // Compare as values, so a short word inside another sentence is not mistaken for a leak.
        const values = new Set(); (function walk(x) { if (typeof x === 'string') values.add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); })({...v, title: ''});
        const allowed = new Set(); const secret = [];
        const put = (text, hide, what) => { if (full(text)) (hide ? secret.push([text, what]) : allowed.add(text)); };
        for (const p of lore.people) { put(p.id, later(p.first), 'person'); put(p.name, later(p.first), 'name'); put(p.line, later(p.first), 'person line'); put(p.lineAfter, later(p.after), 'who they turn out to be'); put(p.nameAfter, later(p.after), 'later name'); }
        for (const p of lore.parts || []) put(p.title, p.from > L, 'part title');
        for (const e of lore.events) { const h = later(e.at);
            for (const k of ['title', 'what', 'changed', 'otherReading', 'open']) put(e[k], h, `event ${k}`);
            put(e.teaser, later(e.askedFrom), 'question');
            for (const s of e.chain || []) for (const k of ['what', 'because']) put(s[k], h || latestChapter(s) > L, `step ${k}`);
            for (const r of e.roles || []) for (const k of ['did', 'knew', 'gains', 'pays']) put(r[k], h || latestChapter({...r, gap: '', gapAt: ''}) > L, `role ${k}`);
            for (const r of e.roles || []) { const last = latestChapter({g: r.gap, a: r.gapAt}); put(r.gap, h || (last < 0 ? L < chapters : last > L), 'gap'); }
            for (const x of e.hints || []) { put(x.secondRead, h || later(x.at), 'second reading'); put(x.why, h || later(x.at), 'why'); put(x.firstRead, later(x.at), 'first reading'); } }
        for (const p of lore.passages || []) put(p.firstRead, later(p.at), 'passage');
        for (const [text, what] of secret) if (!allowed.has(text) && (values.has(text) || (text.length >= 12 && page.includes(JSON.stringify(text).slice(1, -1))))) out.push(`at chapter ${L}: ${what} shows (${createHash('sha256').update(text).digest('hex').slice(0, 8)})`);
        for (const m of page.matchAll(/"c(\d+)p\d+"/g)) if (Number(m[1]) > L) out.push(`at chapter ${L}: place ${m[0]} shows`);
        const shown = lore.events.filter(e => !later(e.at)).length;
        if (v.events.length !== shown || v.events.some((e, i) => e.id !== `e${i + 1}`)) out.push(`at chapter ${L}: event count or numbering gives something away`);
        for (const word of ['hidden', 'withheld', 'waiting', 'remaining', 'more', 'total', 'count']) if (page.includes(`"${word}":`)) out.push(`at chapter ${L}: says that something is held back`);
        if (v.chapters !== undefined || v.parts.some(p => p.to > L) || (v.reread && (v.reread.of > Math.max(L, 0) || v.reread.chapters.some(n => n > L)))) out.push(`at chapter ${L}: the length of the book shows`);
    }
    return [...new Set(out)];
}
