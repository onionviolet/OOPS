/** Serves the lore page. Mount with: const answer = trailRoute(req, url); if (answer) ...
 *  The chapter limit is applied here, so later material never reaches the browser. */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPack, loadPack} from '../../scripts/atlas/second_reading/packs.mjs';
import {parseAt, view} from './trail-view.mjs';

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
    '/trail-guess.mjs': ['trail-guess.mjs', 'text/javascript; charset=utf-8'],
    '/trail-tell.mjs': ['trail-tell.mjs', 'text/javascript; charset=utf-8'],
    '/trail-people.mjs': ['trail-people.mjs', 'text/javascript; charset=utf-8'],
    '/trail-plain.mjs': ['trail-plain.mjs', 'text/javascript; charset=utf-8'],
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

function readBooks() {
    let names = [];
    try { names = readdirSync(loreDir()).filter(name => name.endsWith('.json')).sort(); } catch { /* no folder yet */ }
    return names.map(name => readLore(name.slice(0, -5))).filter(Boolean)
        .map(lore => ({book: lore.book, title: lore.title || lore.book, chapters: lore.chapters, parts: partRanges(lore)}));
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
    if (lore.edition && lore.edition !== pack.edition) return problem(409, 'The copy of this book on this computer is not the one this reading was made from, so the paragraph may not match.');
    const index = pack.index.get(`c${at.chapter}p${at.paragraph}`);
    if (index === undefined) return problem(404, 'That paragraph is not in this copy of the book.');
    const near = pack.paras.slice(Math.max(0, index - 1), index + 2).filter(item => item.n === at.chapter);
    return json(200, {paragraph: at.paragraph, text: near.map(item => ({paragraph: parseAt(item.at).paragraph, text: item.text}))});
}

export function trailRoute(req, url) {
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
    return json(200, view(lore, limit));
}
