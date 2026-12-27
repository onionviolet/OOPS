// Server projections for the home page, its quick search and the older tools.
// A limit covers a world, not all the books that happen to share a name.
import {prepareReading, limitReading, limitWorld, trailChapter} from './reading-order.mjs';

export function limitsFor(query) {
    if (!query.has('read')) return {};
    if (query.getAll('read').length !== 1) return null;
    let limits;
    try { limits = JSON.parse(query.get('read')); } catch { return null; }
    if (!limits || typeof limits !== 'object' || Array.isArray(limits)) return null;
    for (const [id, pair] of Object.entries(limits)) {
        if (!/^[a-z0-9][a-z0-9_-]{0,48}$/.test(id) || !Array.isArray(pair) || pair.length !== 2 ||
            pair.some(n => !Number.isSafeInteger(n) || n < 1 || n >= 100000)) return null;
    }
    return limits;
}

export function chaptersOnly(raw, [volume, chapter]) {
    const digest = prepareReading(raw);
    if (!digest?.reading) throw new Error('Cannot apply a chapter to this reading.');
    const cut = limitReading(digest, {volume, chapter});
    // Counts, shard inventories and aggregate descriptions in the source file
    // describe the entire edition. Only copy the chapter-scoped collections.
    const {world, reading, limited, entities, rules, scenes, life, notes} = cut;
    const counts = Object.fromEntries(Object.entries(cut.counts).map(([key, row]) => [key, {distinct:row.distinct, rows:row.distinct}]));
    return {world, reading, limited, entities, rules, scenes, life, notes, counts, notesTotal:notes.length, fills:[], fillsTotal:0};
}

export function ideaThrough(idea, edition) {
    const chapters = Object.keys(idea?.at || {}).map(Number);
    if (!Number.isSafeInteger(edition?.book) || edition.book < 1 || !chapters.length ||
        chapters.some(ch => !Number.isSafeInteger(ch) || ch < 1)) return null;
    return [edition.book, Math.max(...chapters)];
}
const within = (end, limit) => !limit || !!end && (end[0] < limit[0] || end[0] === limit[0] && end[1] <= limit[1]);

export function scopedIdeas(map, limits, worldOf) {
    if (!map || !Object.keys(limits).length) return map;
    return {...map, ideas:map.ideas.filter(idea => {
        const edition = map.editions?.[idea.edition];
        return edition && within(ideaThrough(idea, edition), limits[worldOf(edition.key)]);
    })};
}

export function homeScope({data, trails}, limits) {
    if (!Object.keys(limits).length) return {data, trails};
    const worlds = data.worlds.map(w => limits[w.id] ? {...w, limited:true, people:0, places:0, scenes:0, opens:null} : w);
    const choices = data.choices.filter(c => within(c.until, limits[c.fromWorld]));
    const books = trails.map(t => {
        const pair = limits[t.world];
        if (!pair) return t;
        const [volume, chapter] = pair;
        const end = trailChapter({chapters:Infinity, ...t}, {volume, chapter}, {many:true}) ?? 0;
        return {...t, asks:t.asks.filter(a => Number(/^c(\d+)p\d+$/.exec(a.from)?.[1]) <= end)};
    });
    return {data:{...data, worlds, choices}, trails:books};
}

export function scopeRecords(data, limits) {
    if (!Object.keys(limits).length) return data;
    const held = id => Object.hasOwn(limits, limitWorld(id));
    const without = rows => Object.fromEntries(Object.entries(rows || {}).filter(([id]) => !held(id)));
    const books = {...data.books};
    // Cast entries are game records, often without a chapter. The indexed
    // reader supplies the chapter-safe people and places on these pages.
    for (const id of Object.keys(books)) if (held(id)) books[id] = {world:id, people:[], places:[]};
    const groups = {lotm:'Lord of the Mysteries', mol:'Mother of Learning', hp:'Harry Potter', ri:'Reverend Insanity', ss:'Shadow Slave', paradise:'Reincarnation Paradise'};
    const hidden = new Set(Object.keys(limits).map(id => groups[id]).filter(Boolean));
    const allowed = row => !held(row.world) && !hidden.has(row.group) && !hidden.has(row.world);
    return {...data, books, library:data.library.filter(allowed), others:data.others.filter(allowed),
        actors:Object.fromEntries(Object.entries(data.actors).filter(([, row]) => allowed(row))),
        placeActivities:without(data.placeActivities), placeActions:without(data.placeActions), personActions:without(data.personActions),
        findings:{...data.findings, worlds:data.findings.worlds.map(w => held(w.world) ?
            {world:w.world, read:true, limited:true, counts:{}, keys:[]} : w)}};
}
