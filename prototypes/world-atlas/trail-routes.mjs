/** Serves the lore page. Mount with: const answer = trailRoute(req, url); if (answer) ...
 *  The chapter limit is applied here, so later material never reaches the browser. */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPack, loadPack} from '../../scripts/atlas/second_reading/packs.mjs';
import {GENRES, SHELVES} from './home-worlds.mjs';
import {parseAt, view} from './trail-view.mjs';
import {compareAt, latestChapter} from '../../scripts/atlas/second_reading/view.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const checkout = resolve(here, '../..');
// In a worktree the private files live in the main checkout, two folders above.
const mainCheckout = checkout.replace(/[\\/]\.worktrees[\\/][^\\/]+$/, '');
const loreDir = () => process.env.ATLAS_LORE_DIR || join(mainCheckout, '.local/atlas-1226/lore');

const FILES = {
    '/trail': ['trail.html', 'text/html; charset=utf-8'],
    '/trail.css': ['trail.css', 'text/css; charset=utf-8'],
    '/trail.mjs': ['trail.mjs', 'text/javascript; charset=utf-8'],
    '/trail-event.mjs': ['trail-event.mjs', 'text/javascript; charset=utf-8'],
    '/trail-known.mjs': ['trail-known.mjs', 'text/javascript; charset=utf-8'],
    '/trail-guess.mjs': ['trail-guess.mjs', 'text/javascript; charset=utf-8'],
    '/trail-tell.mjs': ['trail-tell.mjs', 'text/javascript; charset=utf-8'],
    '/trail-map.mjs': ['trail-map.mjs', 'text/javascript; charset=utf-8'],
    '/trail-accounts.mjs': ['trail-accounts.mjs', 'text/javascript; charset=utf-8'],
    '/trail-people.mjs': ['trail-people.mjs', 'text/javascript; charset=utf-8'],
    '/trail-plain.mjs': ['trail-plain.mjs', 'text/javascript; charset=utf-8'],
    '/trail-trial.mjs': ['trail-trial.mjs', 'text/javascript; charset=utf-8'],
    '/trail-dom.mjs': ['trail-dom.mjs', 'text/javascript; charset=utf-8'],
};
const FONTS = {'gothic-bitmap-14.woff2': 'font/woff2', 'gothic-bitmap-17.woff2': 'font/woff2', 'msgothic.ttc': 'font/collection'};
const BOOK = /^[a-z0-9][a-z0-9_-]{0,39}$/i;

const COMMON = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};
const answer = (status, body, type = 'text/plain; charset=utf-8') => ({status, headers: {...COMMON, 'Content-Type': type}, body});
const json = (status, value) => answer(status, JSON.stringify(value), 'application/json; charset=utf-8');
const problem = (status, message) => json(status, {error: message});

const parsed = new Map(), packs = new Map();
function cached(file, read) {
    const {mtimeMs, size} = statSync(file), stamp = mtimeMs + ':' + size, hit = parsed.get(file);
    if (hit?.stamp === stamp) return hit.value;
    const value = read(readFileSync(file, 'utf8'));
    if (parsed.size > 200) parsed.clear();
    parsed.set(file, {stamp, value});
    return value;
}

function readLore(book) {
    if (!BOOK.test(book)) return null;
    try {
        const lore = cached(join(loreDir(), book + '.json'), JSON.parse);
        return lore?.schema === 'lore/1' && lore.book === book && Number.isInteger(lore.chapters) && lore.chapters > 0 ? lore : null;
    } catch { return null; }
}

/** Lengths only, for the chapter picker. Titles of parts come with the reading, up to the limit. */
const partRanges = lore => (Array.isArray(lore.parts) ? lore.parts : []).filter(part => Number.isInteger(part?.from) && Number.isInteger(part?.to))
    .map(({from, to}) => ({from, to})).sort((a, b) => a.from - b.from);

/** What a reader should know about one book's signs before trusting them. A `note` in the lore file wins over this list. */
const NOTES = {
    ri1: 'This book raises many suspicions it never settles, so a sign here shows what the text suggests, not what the author planned.',
};
const noteOf = lore => typeof lore.note === 'string' && lore.note.trim() ? lore.note.trim() : Object.hasOwn(NOTES, lore.book) ? NOTES[lore.book] : '';

/** When a book was last reread. The lore file itself is touched by every edit of its wording, so the date comes
 *  from the made-up events each rereading writes once, when it starts. */
function rereadAt(book) {
    try { return statSync(join(loreDir(), '../turns', book + '.decoys.json')).mtimeMs; } catch { return 0; }
}
const shelfOf = world => Math.max(0, GENRES.findIndex(([id]) => id === (Object.hasOwn(SHELVES, world) ? SHELVES[world].tags.split(' ')[0] : 'uncategorized')));

function readBooks() {
    let names = [];
    try { names = readdirSync(loreDir()).filter(name => name.endsWith('.json')).sort(); } catch { /* no folder yet */ }
    const books = names.map(name => readLore(name.slice(0, -5))).filter(Boolean);
    const dates = new Map(books.map(lore => [lore.book, Date.parse(lore.reviewed) || rereadAt(lore.book)])), latest = Math.max(...dates.values());
    return books.sort((a, b) => shelfOf(a.world) - shelfOf(b.world) || String(a.title).localeCompare(b.title, 'en', {numeric: true}))
        .map(lore => ({book: lore.book, world: lore.world, volume: lore.volume, title: lore.title || lore.book, chapters: lore.chapters, parts: partRanges(lore),
            scope: Array.isArray(lore.reread?.spots) ? 'Selected passages' :
                lore.reread?.chapters?.length < lore.reread?.of ? 'Selected chapters' : '',
            shelf: GENRES[shelfOf(lore.world)][1], newest: books.length > 1 && latest > 0 && dates.get(lore.book) === latest, note: noteOf(lore)}));
}

/** The limit is required. Leaving it out is an error, never "show everything". */
function readLimit(url, lore) {
    const values = url.searchParams.getAll('through');
    if (values.length !== 1 || !/^[1-9]\d{0,5}$/.test(values[0])) return null;
    return Math.min(Number(values[0]), lore.chapters);
}

/** The same text and numbering the reading was made from. ATLAS_TEXT_DIR holds a stand-in for tests and the made-up story. */
function readPack(lore) {
    const hit = packs.get(lore.book);
    if (hit) return hit;
    let pack;
    try {
        const dir = process.env.ATLAS_TEXT_DIR;
        pack = !dir ? loadPack(lore.book) : buildPack({key: lore.book, shards: readdirSync(dir).filter(name => name.startsWith('shard_' + lore.book + '_')).sort()
            .map(name => ({prefix: name, text: readFileSync(join(dir, name), 'utf8')}))});
    } catch { return null; }
    if (packs.size >= 3) packs.delete(packs.keys().next().value);
    packs.set(lore.book, pack);
    return pack;
}

function passage(url) {
    const lore = readLore(url.searchParams.get('book') ?? '');
    if (!lore) return problem(404, 'No such book.');
    const limit = readLimit(url, lore), at = parseAt(url.searchParams.get('at'));
    if (!limit || !at) return problem(400, 'Say which paragraph, and how far you have read.');
    // Later and nonexistent get one answer.
    if (at.chapter > limit) return problem(404, 'That is not in the chapters you have read.');
    const pack = readPack(lore);
    if (!pack) return problem(404, 'The text of this book is not on this computer.');
    if (lore.edition && lore.edition !== pack.edition) return problem(409, 'This computer has a different copy of the book, so this may be the wrong paragraph.');
    const index = pack.index.get(`c${at.chapter}p${at.paragraph}`);
    if (index === undefined) return problem(404, 'That paragraph is not in this copy of the book.');
    const near = pack.paras.slice(Math.max(0, index - 1), index + 2).filter(item => item.n === at.chapter);
    return json(200, {paragraph: at.paragraph, text: near.map(item => ({paragraph: parseAt(item.at).paragraph, text: item.text}))});
}

// A verdict only exists alongside two distinct sources on the visible turn.
export function comparisonFor(event, checks, limit) {
    const pair = checks.find(x => x?.turn === event.at);
    if (!pair || !Array.isArray(pair.sources) || pair.sources.length !== 2) return null;
    const {question, sources, left, right, both} = pair;
    const cited = new Set([event.at, ...event.hints.map(h => h.at), ...event.chain.map(s => s.at), ...event.roles.flatMap(r => r.at)]);
    if (sources[0]?.at === sources[1]?.at || sources.some(s => !cited.has(s?.at) || !parseAt(s.at) || compareAt(s.at, event.at) > 0)) return null;
    if (![question, left, right, both, ...sources.map(s => s.line)].every(s => typeof s === 'string' && s.trim()) || latestChapter(pair) > limit) return null;
    return {question, left, right, both, sources:sources.map(({at, line}) => ({at, line}))};
}

// Project only an authored comparison tied to this turn, edition and cited paragraphs.
export function routesFor(event, lore, limit, pack) {
    const map = lore.routes?.find?.(r => r?.turn === event.at);
    if (!map || !pack?.edition || pack.edition !== lore.edition || pack.key !== lore.book ||
        !Array.isArray(map.stops) || map.stops.length !== 2 || map.stops[0] === map.stops[1] ||
        !Array.isArray(map.cases) || !map.cases.length || latestChapter(map) > limit) return null;
    const {turn, link, question, hub, stops} = map;
    const valid = s => typeof s === 'string' && s.trim();
    if (![link, question, hub, ...stops].every(valid)) return null;
    const cited = new Set(lore.reread?.spots || []);
    const cases = [];
    for (const item of map.cases) {
        if (!valid(item?.name) || !Array.isArray(item.paths) || item.paths.length !== 2) return null;
        const paths = [];
        for (const path of item.paths) {
            const {at, result, line, uncertain} = path || {};
            if (!parseAt(at) || compareAt(at, turn) > 0 || !cited.has(at) || !pack.index.has(at) || !valid(result) || !valid(line)) return null;
            paths.push({at, result, line, uncertain:uncertain === true});
        }
        cases.push({name:item.name, paths});
    }
    return {turn, link, question, hub, stops, cases};
}

export function trailRoute(req, url, trials) {
    const path = url.pathname;
    const font = path.startsWith('/trail-font/') ? path.slice(12) : '';
    const ours = Object.hasOwn(FILES, path) || font || path === '/data/lore' || path.startsWith('/data/lore/') || path === '/data/passage';
    if (!ours) return null;
    if (req.method !== 'GET' && req.method !== 'HEAD') return problem(405, 'Reading only.');
    if (Object.hasOwn(FILES, path)) return answer(200, readFileSync(join(here, FILES[path][0])), FILES[path][1]);
    if (font) {
        const file = Object.hasOwn(FONTS, font) && [checkout, mainCheckout].map(root => join(root, 'resources/fonts/private', font)).find(existsSync);
        return file ? answer(200, readFileSync(file), FONTS[font]) : problem(404, 'No such font.');
    }
    if (path === '/data/lore') return json(200, {books: readBooks()});
    if (path === '/data/passage') return passage(url);
    const lore = readLore(path.slice('/data/lore/'.length));
    if (!lore) return problem(404, 'No such book.');
    const limit = readLimit(url, lore);
    if (!limit) return problem(400, 'Say how far you have read.');
    const seen = view(lore, limit);
    if (Array.isArray(lore.reread?.spots)) {
        const spots = lore.reread.spots.filter(at => parseAt(at)?.chapter <= limit);
        seen.sample = {passages: new Set(spots).size, chapters: [...new Set(spots.map(at => parseAt(at).chapter))]};
    }
    if (Array.isArray(lore.checks)) for (const event of seen.events) {
        const pair = comparisonFor(event, lore.checks, limit);
        if (pair) event.comparison = pair;
    }
    if (Array.isArray(lore.routes)) for (const event of seen.events) {
        const routes = routesFor(event, lore, limit, readPack(lore));
        if (routes) event.routes = routes;
    }
    if (Number.isInteger(lore.volume) && lore.volume > 0) seen.volume = lore.volume;
    if (trials && Array.isArray(lore.trips) && lore.trips.some(t => seen.events.some(e => e.at === t.turn))) {
        try { seen.trials = trials(lore, seen, readPack(lore)); }
        catch (error) { console.warn('Cannot check a prepared life:', error.message); }
    }
    return json(200, seen);
}
