// Where a note sits in the story: volume, then chapter. Every page sorts, labels and limits by this one rule.
const PLACE = /\b(zh|en) (?:b(\d+) )?(?:第(\d+)章|c(\d+)) p(\d+)/;
const LOOSE = /\b(?:zh|en) (?:第\d+章|c\d+) p\d+/;
const FAR = 1e15;
let current = null;

const spot = locator => {const m = PLACE.exec(locator || ''); return m ? {lang: m[1], volume: m[2] ? Number(m[2]) : null, chapter: Number(m[3] || m[4]), page: Number(m[5])} : null;};
const withVolume = (locator, volume) => locator.replace(LOOSE, text => text.replace(' ', ` b${volume} `));

/**
 * Reads a world's digest once. Some readings left the volume out of their references ("zh 第1章 p4"). The file each row was
 * read from names it, so it is written back in here, on a copy: saved pins compare against the reading as it was written.
 * A row that still cannot be placed keeps its short form.
 */
const prepared = new WeakMap();
export function prepareReading(digest) {
    if (!digest?.scenes || digest.reading) return digest;
    if (prepared.has(digest)) return prepared.get(digest);
    let out = {...digest};
    const keys = (digest.keys || []).map(String), seen = new Map();
    const fromKey = key => /(\d+)$/.test(key) ? Number(/(\d+)$/.exec(key)[1]) : null;
    const sourced = [...digest.scenes, ...(digest.notes || []).flatMap(n => n.sources || [n]), ...(digest.life || []).flatMap(n => n.sources || [n])];
    const sides = new Map();
    for (const row of sourced) {
        const at = spot(row.locator); if (at?.volume) seen.set(at.volume, (seen.get(at.volume) || 0) + 1);
        const shard = row.shards?.[0] || row.shard, key = /^(.*?)c\d+$/.exec(shard || '')?.[1];
        if (at?.volume && key && !fromKey(key)) {const n = sides.get(key) || new Map(); n.set(at.volume, (n.get(at.volume) || 0) + 1); sides.set(key, n);}
    }
    const numbered = keys.map(fromKey).filter(Boolean), many = new Set([...[...seen].filter(([, n]) => n > 4).map(([v]) => v), ...numbered]).size > 1; // One or two stray numbers are not a volume.
    // "lotmx" is a book of side stories. Its number is the one its own rows carry.
    const side = new Map([...sides].filter(([key]) => /x$/.test(key)).map(([key, n]) => [key, [...n].sort((a, b) => b[1] - a[1])[0][0]]));
    // A key with no number is one book when all its rows say the same volume.
    const whole = new Map([...sides].flatMap(([key, n]) => {const [[v, most]] = [...n].sort((a, b) => b[1] - a[1]), all = [...n.values()].reduce((a, b) => a + b, 0); return most / all > .98 ? [[key, v]] : [];}));
    const volumeOf = shard => {
        const key = /^([a-z]+\w*?)c\d+$/.exec(shard || '')?.[1];
        if (key && keys.includes(key)) return fromKey(key) ?? side.get(key) ?? whole.get(key) ?? null;
        // The first volume was read before readings carried a book key.
        return shard && !key && numbered.includes(1) ? 1 : null;
    };
    if (many) {
        // Same words at the same paragraph, or the same person or thing at the same paragraph: that is the same row.
        // A bare paragraph number is not enough, since every volume has a chapter 21.
        const exact = new Map();
        const learn = (about, locator, shard) => {
            if (!about || !locator || spot(locator)?.volume) return; const v = volumeOf(shard), key = about + '\n' + locator;
            if (v) exact.set(key, exact.has(key) && exact.get(key) !== v ? 0 : v);
        };
        for (const s of digest.scenes) for (const l of s.locators || [s.locator]) for (const id of [s.place, ...(s.people || []), ...(s.refs || []), ...(s.powers || []), ...(s.groups || [])]) learn(id, l, s.shards?.[0]);
        for (const n of [...digest.notes || [], ...digest.life || []]) for (const s of n.sources || []) for (const about of [n.what, n.at, n.carriedBy, ...(n.about || [])]) learn(about, s.locator, s.shard);
        const fix = (locator, what, shard, id) => {
            if (typeof locator !== 'string' || !LOOSE.test(locator)) return locator;
            const v = volumeOf(shard) || exact.get(what + '\n' + locator) || exact.get(id + '\n' + locator);
            return v ? withVolume(locator, v) : locator;
        };
        const walk = (value, shard, id) => {
            if (!value || typeof value !== 'object') return value;
            const own = Array.isArray(value) ? shard : value.shard || (value.shards?.length === 1 ? value.shards[0] : shard);
            let copy = null;
            for (const key in value) {
                const v = value[key]; let next = v;
                if (key === 'locator' || key === 'first' || key === 'placeLocator') next = fix(v, value.what, own, id);
                else if (key === 'locators' && Array.isArray(v)) {const fixed = v.map(l => fix(l, null, own, id)); if (fixed.some((l, i) => l !== v[i])) next = fixed;}
                else if (v && typeof v === 'object') next = walk(v, own, id);
                if (next !== v) {copy ??= Array.isArray(value) ? value.slice() : {...value}; copy[key] = next;}
            }
            return copy || value;
        };
        for (const part of ['entities', 'rules', 'scenes', 'notes', 'life']) out[part] = digest[part]?.map(row => walk(row, undefined, part === 'entities' || part === 'rules' ? row.id : undefined));
    }
    const ends = new Map(), rows = new Map(); let zh = 0, en = 0;
    for (const row of [...out.scenes, ...out.notes || [], ...out.life || []]) {
        const at = spot(row.locator); if (!at || many && !at.volume) continue;
        const v = many ? at.volume : 1; if (at.lang === 'zh') zh++; else en++;
        ends.set(v, Math.max(ends.get(v) || 0, at.chapter)); if (!rows.has(v)) rows.set(v, []); rows.get(v).push(at.chapter);
    }
    const volumes = [...ends.keys()].sort((a, b) => a - b);
    // Some books count chapters straight through every volume. A few misfiled rows do not change that.
    const cut = (v, part) => {const list = rows.get(v).sort((a, b) => a - b); return list[Math.floor((list.length - 1) * part)];};
    const running = many && volumes.length > 1 && volumes.every((v, i) => !i || cut(v, .05) > cut(volumes[i - 1], .95));
    const reading = {many: many && !running && volumes.length > 1, unit: zh > en ? 'Volume' : 'Book', volumes: volumes.map(v => ({volume: v, chapters: ends.get(v), side: [...side.values()].includes(v)})), chapters: Math.max(0, ...ends.values())};
    out.reading = reading;
    prepared.set(digest, out);
    return out;
}
/** Which book the page is about. Labels follow it: "Volume 7, chapter 1", or plain "chapter 101" when there is one run of chapters. */
export const setReading = reading => {current = reading || null;};
const volumeName = (reading, v) => reading.volumes?.find(x => x.volume === v)?.side ? 'Side stories' : `${reading.unit} ${v}`;
export function chapterLabel(locator, reading = current) {
    const at = spot(locator); if (!at) return null;
    if (!reading) return (at.volume ? `Book ${at.volume}, ` : '') + 'chapter ' + at.chapter;
    if (!reading.many) return 'chapter ' + at.chapter;
    return at.volume ? `${volumeName(reading, at.volume)}, chapter ${at.chapter}` : `chapter ${at.chapter}, ${reading.unit.toLowerCase()} not noted`;
}
/** A number that grows with the story. Rows with no known place come last. */
export function storyOrder(locator, reading = current) {
    const at = spot(locator); if (!at || reading?.many && !at.volume) return at ? FAR + at.chapter * 1e5 + at.page : FAR * 2;
    return (reading?.many ? at.volume : reading ? 1 : at.volume || 1) * 1e10 + at.chapter * 1e5 + at.page;
}
export const inStoryOrder = (a, b) => storyOrder(a.locator) - storyOrder(b.locator);
export const placed = locator => storyOrder(locator) < FAR;

// How far someone has read. One choice per world, kept on this computer. No choice means everything.
const KEY = 'oops-atlas:read-to:';
export function readTo(world, store = globalThis.localStorage) {
    try {const saved = JSON.parse(store.getItem(KEY + world)); return Number.isInteger(saved?.chapter) && saved.chapter > 0 && Number.isInteger(saved.volume) ? saved : null;} catch {return null;}
}
export function keepReadTo(world, limit, store = globalThis.localStorage) {
    try {if (limit) store.setItem(KEY + world, JSON.stringify({volume: limit.volume, chapter: limit.chapter})); else store.removeItem(KEY + world);} catch {/* A private window still limits this page. */}
}
/** Every limit set on this computer, as the search sends them: {lotm: [2, 60]}. */
export function allLimits(store = globalThis.localStorage) {
    const found = {};
    try {for (let i = 0; i < store.length; i++) {const key = store.key(i); if (!key?.startsWith(KEY)) continue; const world = key.slice(KEY.length), limit = readTo(world, store); if (limit) found[world] = [limit.volume, limit.chapter];}} catch {/* No storage, no limits. */}
    return found;
}
/** Rule sets name the same book in other ways. A limit belongs to the book. */
export const limitWorld = world => {const id = String(world || '').replace(/^book\./, ''); return id === 'reverend-insanity' ? 'ri' : id;};
/** Where a limit ends, on the scale of storyOrder. */
export const limitEnd = (reading, volume, chapter) => (reading?.many ? volume : 1) * 1e10 + (chapter + 1) * 1e5;
/** When a reader first meets someone or something, by the same evidence limitReading uses. */
export function firstMet(entity, sceneFirst, reading) {
    const where = ['names', 'facts', 'routine', 'relations', 'affordances', 'whereabouts', 'sightings'].flatMap(k => entity[k] || []).map(r => r?.locator);
    return Math.min(sceneFirst ?? Infinity, ...[entity.first, ...where].map(l => storyOrder(l, reading)));
}
export const limitName = (limit, reading) => reading.many ? `${volumeName(reading, limit.volume)}, chapter ${limit.chapter}` : `chapter ${limit.chapter}`;

const views = new WeakMap();
/** The same digest with only what has happened by then. Anything that cannot be placed in the story is left out, not guessed. */
export function limitReading(digest, limit) {
    const reading = digest?.reading; if (!limit || !reading || digest.limited) return digest;
    const name = limit.volume + ':' + limit.chapter, known = views.get(digest);
    if (known?.name === name) return known.value;
    const end = limitEnd(reading, limit.volume, limit.chapter), open = locator => storyOrder(locator, reading) < end;
    const visible = row => row.locator ? open(row.locator) : (row.sources || []).some(s => open(s.locator));
    const rows = list => (list || []).filter(r => r && typeof r === 'object' && visible(r)).map(r => r.sources ? {...r, sources: r.sources.filter(s => open(s.locator))} : r);
    const lists = (row, keep) => Object.fromEntries(Object.entries(row).filter(([, v]) => Array.isArray(v) && v.some(x => x && typeof x === 'object')).map(([k, v]) => [k, keep.includes(k) ? v : rows(v)]));
    const earliest = list => list.filter(Boolean).sort((a, b) => storyOrder(a, reading) - storyOrder(b, reading))[0];
    const scenes = digest.scenes.filter(s => (s.locators?.length ? s.locators : [s.locator]).every(open));
    const named = new Set(scenes.flatMap(s => [s.place, ...(s.people || []), ...(s.refs || []), ...(s.powers || []), ...(s.groups || [])]).filter(Boolean));
    const rules = (digest.rules || []).filter(visible).map(rule => {
        const slim = lists(rule, ['coverage']), sources = slim.sources || rule.sources;
        return {...rule, ...slim, locator: open(rule.locator) ? rule.locator : earliest((sources || []).map(s => s.locator)), label: sources?.[0]?.label || rule.label,
            conditions: [], limits: [], people: [], groups: [], creatures: [], place: null, minutes: null, otherMinutes: [], outcome: null, seen: sources?.length || 1};
    });
    const entities = digest.entities.flatMap(e => {
        const slim = lists(e, ['coverage']), where = [...(slim.names || []), ...(slim.facts || []), ...(slim.routine || []), ...(slim.relations || []), ...(slim.affordances || []), ...(slim.whereabouts || []), ...(slim.sightings || [])];
        const first = open(e.first) ? e.first : earliest(where.map(r => r.locator));
        if (!first && !named.has(e.id)) return [];
        const known = new Set((slim.names || []).flatMap(n => [n.name, n.zh]));
        return [{...e, ...slim, first, aliases: (e.aliases || []).filter(a => known.has(a)), places: [...new Set((slim.whereabouts || []).map(w => w.place))], hours: null, access: [], amount: null, prominence: null,
            within: open(e.placeLocator) ? e.within : null, notes: null, seen: where.length}];
    });
    const ids = new Set(entities.map(e => e.id)), here = new Set(scenes.map(s => s.id));
    const isPlain = id => typeof id !== 'string' || !/^[a-z0-9]+\.[a-z]+\./.test(id) || ids.has(id) || id === 'lead';
    for (const e of entities) if (e.relations) e.relations = e.relations.filter(r => isPlain(r.with));
    const value = {...digest, entities, rules, scenes: scenes.map(s => s.detail?.related?.length ? {...s, detail: {...s.detail, related: s.detail.related.filter(r => here.has(r.id))}} : s),
        life: rows(digest.life), notes: rows(digest.notes), notesTotal: null, fills: [], fillsTotal: 0, limited: limit};
    const count = {}; for (const e of entities) count[e.col] = (count[e.col] || 0) + 1;
    value.counts = Object.fromEntries([...new Set([...Object.keys(digest.counts || {}), ...Object.keys(count)])].map(k => [k, {...digest.counts?.[k], distinct: k === 'life' ? value.life.length : k === 'notes' ? value.notes.length : k === 'fills' ? 0 : count[k] || 0}]));
    value.open = open;
    views.set(digest, {name, value});
    return value;
}
/** The game's own cast notes under the same limit. */
export function limitCast(pack, digest) {
    if (!pack || !digest?.limited) return pack;
    const open = digest.open, ids = new Set(digest.entities.map(e => e.id)), rows = list => (list || []).filter(r => open(r.locator));
    const kept = row => ids.has(row.indexId) || ids.has(row.id) || open(row.locator);
    const people = (pack.people || []).filter(kept).map(p => ({...p, meetings: rows(p.meetings)})), who = new Set(people.map(p => p.id));
    return {...pack, people, places: (pack.places || []).filter(kept).map(p => ({...p, scenes: rows(p.scenes), people: (p.people || []).filter(x => who.has(x.id))}))};
}
/** "Read to [everything] ", with the same words as the turning points page. */
export function limitControl({world, reading, el, change, store}) {
    const form = el('form', null, 'read-to'), now = readTo(world, store), pick = el('select'), number = el('input'), of = el('span');
    const label = el('label', 'Read to '); pick.setAttribute('aria-label', reading.many ? 'Book you have read to' : 'How far you have read');
    const option = (value, text) => {const o = el('option', text); o.value = value; pick.append(o);};
    option('', 'everything');
    if (reading.many) for (const v of reading.volumes) option(String(v.volume), volumeName(reading, v.volume)); else option('1', 'chapter');
    const size = v => reading.many ? reading.volumes.find(x => x.volume === v)?.chapters || 1 : reading.chapters;
    const valid = now && (!reading.many || reading.volumes.some(v => v.volume === now.volume)) ? now : null;
    pick.value = valid ? String(valid.volume) : '';
    number.type = 'number'; number.min = 1; number.required = true; number.inputMode = 'numeric'; number.setAttribute('aria-label', 'Chapter you have read to');
    const word = el('label', reading.many ? 'chapter ' : ''), draw = () => {
        const v = Number(pick.value); word.hidden = of.hidden = !v; if (!v) return;
        number.max = size(v); of.textContent = ' of ' + size(v);
    };
    number.value = valid ? Math.min(valid.chapter, size(valid.volume)) : ''; label.append(pick); word.append(number, of); form.append(label, word); draw();
    const save = () => {
        const v = Number(pick.value); if (!v) {keepReadTo(world, null, store); return change(null);}
        const chapter = Math.min(size(v), Math.max(1, Math.round(Number(number.value) || size(v)))); number.value = chapter;
        const limit = {volume: v, chapter}; keepReadTo(world, limit, store); change(limit);
    };
    pick.onchange = () => {number.value = ''; draw(); save();};
    number.onchange = save;
    form.onsubmit = event => {event.preventDefault(); save();};
    return form;
}

/** The matching chapter in a turning points book, or null when that book starts later than the limit. */
export function trailChapter(book, limit, reading) {
    if (!limit) return book.chapters;
    if (reading?.many && book.parts?.length) {const part = book.parts[limit.volume - 1]; return part ? Math.min(part.to, part.from - 1 + limit.chapter) : book.chapters;}
    const own = book.volume || Number(/(\d+)$/.exec(book.book)?.[1] || 1);
    if (!reading?.many) return own > 1 ? null : Math.min(book.chapters, limit.chapter);
    return limit.volume > own ? book.chapters : limit.volume === own ? Math.min(book.chapters, limit.chapter) : null;
}
/** A saved page in this edition may predate a rewind on the world page. */
export function resumeChapter(book, previous, store = globalThis.localStorage) {
    if (!previous) return 0;
    const limit = book.world ? readTo(book.world, store) : null;
    return Math.min(previous, trailChapter(book, limit, {many:true}) ?? 0);
}
/** The turning points books for a world, in order. One that covers the whole series stands in for its volumes. */
export function trailBooks(books, world) {
    const mine = (books || []).filter(b => b.book === world || b.book.startsWith(world) && /^(?:s|\d+)$/.test(b.book.slice(world.length)));
    const all = mine.find(b => b.parts?.length);
    return all ? [all] : mine.sort((a, b) => a.book.localeCompare(b.book, 'en', {numeric: true}));
}

// The readers' notes say "Lead" for the main character. These books have one, so a title can use the name.
const LEADS = {hp: 'Harry', lotm: 'Klein', mol: 'Zorian', pr: 'Ryan', ri: 'Fang Yuan'};
export const withLead = (text, id) => {const lead = LEADS[/^lr\.(\w+)\./.exec(id)?.[1]]; return lead ? text.replace(/^(?:the )?lead(?= |['’]s )/i, lead) : text;};

// Keep the chapter picker, quick search, classic tools and the two deeper views in step.
export function rememberChapter({book, world, limit, parts, volume}, store = globalThis.localStorage) {
    if (!world || !Number.isSafeInteger(limit) || limit < 1) return;
    const index = parts?.findIndex(part => limit >= part.from && limit <= part.to) ?? -1;
    const own = volume || Number(/(\d+)$/.exec(book)?.[1] || 1);
    keepReadTo(world, index < 0 ? {volume:own, chapter:limit} :
        {volume:index + 1, chapter:limit - parts[index].from + 1}, store);
}

export function readingQuery(limits = allLimits()) {
    return Object.keys(limits).length ? 'read=' + encodeURIComponent(JSON.stringify(limits)) : '';
}
