// What a reader who has got as far as chapter `limit` may see. Pure and browser-safe: no imports, no clock, no storage, never throws.
// `view(lore, limit)` copies named fields only, so an unknown or new field in a lore file stays hidden until it is added here on purpose.
//
// Rules (lore/1):
// - A thing shows only when every place it cites is in chapter `limit` or earlier. A place that cannot be read hides the thing.
// - Before its event, a hint shows only as one of `passages`: place and first reading, no kind, no strength, no sureness, no link to an event.
// - `passages` also holds ordinary passages (`lore.passages`). If a file has none, hints whose event is still ahead are left out,
//   because a passage tied to nothing would itself say "this matters later".
// - A role or a step waits for the LATEST place it draws on, places written inside its sentences included ("comes out at c17p5").
//   Nothing says that rows are waiting.
// - `gap` is what a person did not see. It waits for its own latest place, apart from the row it belongs to. A gap that names no place
//   waits for the end of the book, because nothing says when a reader could know it.
// - People keep the name they came in with. `nameAfter` shows only from `after` on.
// - The book's length is not returned. Take it from the book list. `parts` end at the limit for the same reason.
// - Event ids are given out again in reading order, so a missing number never says that something is still to come.
const AT = /^c(\d{1,6})p(\d{1,6})$/;
const text = v => (typeof v === 'string' ? v : '');
const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);

/** 'c11p70' -> {chapter: 11, paragraph: 70}, or null. */
export function parseAt(at) {
    const m = AT.exec(typeof at === 'string' ? at : '');
    return m ? {chapter: Number(m[1]), paragraph: Number(m[2])} : null;
}
/** Reading order of two places. A place that cannot be read sorts last. */
export function compareAt(a, b) {
    const x = parseAt(a), y = parseAt(b);
    if (!x || !y) return x ? -1 : y ? 1 : 0;
    return x.chapter - y.chapter || x.paragraph - y.paragraph;
}
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The latest chapter any sentence in `row` speaks of: 'c17p5', 'c17' or 'chapter 17'. -1 when none. */
export function latestChapter(row) {
    let top = -1;
    (function walk(x) {
        if (typeof x === 'string') for (const m of x.matchAll(/(?<![\p{L}\p{N}])(?:c(\d{1,6})(?:p\d{1,6})?|chapters? (\d{1,6})(?:\s*(?:-|–|to|and)\s*(\d{1,6}))?)(?![\p{L}\p{N}])/giu)) top = Math.max(top, Number(m[1] ?? m[2]), Number(m[3] ?? -1));
        else if (x && typeof x === 'object') Object.values(x).forEach(walk);
    })(row);
    return top;
}
/** A whole chapter number, or -1 (shows nothing) for anything else. Chapter 0 exists in some books. */
export function chapterLimit(limit) {
    if (limit === null || typeof limit === 'boolean' || limit === '' || typeof limit === 'object') return -1;
    const n = Number(limit);
    return Number.isInteger(n) && n >= 0 ? n : -1;
}

export function view(lore, limit) {
    const L = chapterLimit(limit);
    const src = lore && typeof lore === 'object' ? lore : {};
    const seen = at => { const p = parseAt(at); return Boolean(p) && p.chapter <= L; };
    // Rows that speak of a later place wait; single sentences that do are left blank.
    const ripe = row => latestChapter(row) <= L, say = v => (ripe(text(v)) ? text(v) : '');
    const out = {schema: 'lore-view/1', book: text(src.book), world: text(src.world), title: text(src.title), limit: L,
        parts: [], people: [], events: [], questions: [], passages: []};

    out.parts = list(src.parts).filter(p => Number.isInteger(p.from) && Number.isInteger(p.to) && p.from <= L)
        .sort((a, b) => a.from - b.from).map(p => ({title: text(p.title), from: p.from, to: Math.min(p.to, L)}));

    // How much of the book so far was reread. `of` counts to the limit, not to the end, so the book's length stays out.
    if (src.reread && Array.isArray(src.reread.chapters) && Number.isInteger(src.reread.of) && L >= 0)
        out.reread = {chapters: src.reread.chapters.filter(n => Number.isInteger(n) && n >= 0 && n <= L).sort((a, b) => a - b), of: Math.min(src.reread.of, L)};

    const people = list(src.people).filter(p => typeof p.id === 'string' && p.id && seen(p.first))
        .sort((a, b) => compareAt(a.first, b.first) || byText(a.id, b.id));
    const known = new Set(people.map(p => p.id));
    out.people = people.map(p => ({id: p.id, name: text(p.name), first: p.first, line: say(p.line),
        ...(seen(p.after) && say(p.lineAfter) ? {after: p.after, lineAfter: p.lineAfter, ...(text(p.nameAfter) ? {nameAfter: p.nameAfter} : {})} : {})}));

    const end = Math.max(Number.isInteger(src.chapters) ? src.chapters : Infinity, latestChapter(src.events));
    const gapOf = r => { const about = {gap: r.gap, gapAt: r.gapAt}, last = latestChapter(about); return text(r.gap) && (last < 0 ? end : last) <= L ? {gap: r.gap, gapAt: [r.gapAt].flat().filter(at => parseAt(at))} : {}; };
    const events = list(src.events), shown = events.filter(e => seen(e.at)), hidden = events.filter(e => !seen(e.at));
    shown.sort((a, b) => compareAt(a.at, b.at) || byText(text(a.title), text(b.title)));
    const hintsOf = e => list(e.hints).filter(h => seen(h.at) && ripe(h.firstRead)).sort((a, b) => compareAt(a.at, b.at) || byText(text(a.firstRead), text(b.firstRead)));
    out.events = shown.map((e, i) => ({
        id: `e${i + 1}`, at: e.at, title: say(e.title), what: say(e.what), changed: say(e.changed),
        ...(seen(e.askedFrom) && say(e.teaser) ? {teaser: e.teaser, askedFrom: e.askedFrom} : {}),
        chain: list(e.chain).filter(s => seen(s.at) && ripe(s)).map(s => ({at: s.at, kind: text(s.kind), what: text(s.what),
            who: (Array.isArray(s.who) ? s.who : []).filter(w => known.has(w)), because: text(s.because)})),
        // A role is one statement about one person, so all of it waits together.
        roles: list(e.roles).filter(r => known.has(r.who) && (Array.isArray(r.at) ? r.at : []).every(seen) && (!r.knewAt || seen(r.knewAt)) && ripe({...r, gap: '', gapAt: ''}))
            .map(r => ({who: r.who, role: text(r.role), did: text(r.did), knew: text(r.knew), knewAt: text(r.knewAt), gains: text(r.gains), pays: text(r.pays),
                at: (Array.isArray(r.at) ? r.at : []).slice(), ...gapOf(r)})),
        hints: hintsOf(e).filter(ripe).map(h => ({at: h.at, kind: text(h.kind), firstRead: text(h.firstRead), secondRead: text(h.secondRead),
            strength: text(h.strength), sure: text(h.sure), why: text(h.why)})),
        otherReading: say(e.otherReading), open: say(e.open),
    }));

    // Questions a first reader already has. No event id and no order that follows the events.
    out.questions = [...new Map(hidden.filter(e => seen(e.askedFrom) && say(e.teaser)).map(e => [`${e.askedFrom} ${e.teaser}`, {at: e.askedFrom, text: e.teaser}])).values()]
        .sort((a, b) => compareAt(a.at, b.at) || byText(a.text, b.text));

    // One list, one shape. At a place with several readings, the one already shown on an event wins, then the first by text,
    // so comparing this list with the events never shows that a second hint sits there.
    const plain = list(src.passages).filter(p => seen(p.at) && say(p.firstRead)), at = new Map();
    const put = (place, line) => { if (!at.has(place)) at.set(place, line); };
    for (const e of out.events) for (const h of e.hints) if (h.firstRead) put(h.at, h.firstRead);
    const rest = [...plain, ...(plain.length ? hidden.flatMap(hintsOf) : [])].filter(h => text(h.firstRead));
    for (const h of rest.sort((a, b) => compareAt(a.at, b.at) || byText(a.firstRead, b.firstRead))) put(h.at, h.firstRead);
    out.passages = [...at].map(([place, line]) => ({at: place, text: line})).sort((a, b) => compareAt(a.at, b.at));
    return out;
}
