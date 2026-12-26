// Book key -> chapters, places, windows and a short timeline for the second reading. Read-only on every source folder.
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {join, dirname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {bookShards} from '../../lead_run/make_book_plans.mjs';
import {estimateTokens} from '../../lead_run/batch_lib.mjs';
import {profileId} from '../../lead_run/genre_profiles.mjs';
import {parseAt, compareAt} from './view.mjs';

const here = dirname(fileURLToPath(import.meta.url)), codeRoot = join(here, '..', '..', '..');
/** Private data lives in the main checkout; the code may run from a worktree inside it. */
export const dataRoot = process.env.ATLAS_DATA_ROOT || codeRoot.split(`${sep}.worktrees${sep}`)[0];
export const workDir = join(dataRoot, '.local', 'atlas-1226');
export const sha = v => createHash('sha256').update(v).digest('hex');
export const readJson = f => JSON.parse(readFileSync(f, 'utf8'));
const jsonl = f => readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));

const TITLES = {hp1: 'Harry Potter and the Sorcerer’s Stone', hp2: 'Harry Potter and the Chamber of Secrets', hp3: 'Harry Potter and the Prisoner of Azkaban',
    hp4: 'Harry Potter and the Goblet of Fire', hp5: 'Harry Potter and the Order of the Phoenix', hp6: 'Harry Potter and the Half-Blood Prince', hp7: 'Harry Potter and the Deathly Hallows',
    mol: 'Mother of Learning', worm: 'Worm', pr: 'The Perfect Run', sup: 'Super Supportive', rtoc: 'A Regressor’s Tale of Cultivation'};
const WORLD_TITLES = {lotm: 'Lord of the Mysteries', ri: 'Reverend Insanity', ss: 'Shadow Slave', coi: 'Circle of Inevitability', asl: 'A Soldier’s Life',
    yas: 'You Are Summoned', wus: 'Wish Upon the Stars', gc: 'Godclads', twi: 'The Wandering Inn'};
export const SERIES = {hps: {title: 'Harry Potter', books: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7']}};
/** Editions in the original language that are on the shelf but not in books.json. editions.mjs writes their text files. */
export const ORIGINALS = {coizh: {key: 'coizh', world: 'coi', lang: 'zh', type: 'edition', book: 1, title: '宿命之环 (Circle of Inevitability, Chinese original)', replaces: ['coi', 'coix'],
    dir: '.local/atlas-1226/pipeline/editions/coizh'}};
/** Read in translation because no original-language copy was found on the shelf (source catalogue checked 2026-12-26). */
export const TRANSLATED_ONLY = {ri: 'Chinese', rtoc: 'Korean'};

let registryCache;
export function registry() {
    registryCache ??= readJson(join(dataRoot, 'docs/gm/dispatch/batch-reading-2026-10-27/plans/books.json')).books;
    return registryCache;
}
export const isNarrative = b => profileId(b.world, {type: b.type}) !== 'rulebook';
const USE_ORDER = ['lotm', 'ri', 'mol', 'hp', 'ss', 'coi', 'twi', 'worm', 'pr'];
/** Every narrative book, most used first, with an original-language edition in place of its translation where one is on the shelf. */
export function booksByUse(books = registry(), originals = ORIGINALS) {
    const replaced = new Set(Object.values(originals).flatMap(o => o.replaces || []));
    const all = [...books.filter(b => isNarrative(b) && !replaced.has(b.key)), ...Object.values(originals)];
    const firstSeen = new Map(); for (const b of all) if (!firstSeen.has(b.world)) firstSeen.set(b.world, firstSeen.size);
    const rank = b => { const i = USE_ORDER.indexOf(b.world); return i < 0 ? USE_ORDER.length + firstSeen.get(b.world) : i; };
    const num = b => Number(/(\d+)$/.exec(b.key.replace(/^ttks/, ''))?.[1] || 0);
    return all.sort((a, b) => rank(a) - rank(b) || (/\dx$|x$/.test(a.key) - /\dx$|x$/.test(b.key)) || num(a) - num(b) || (a.key < b.key ? -1 : 1));
}
const titleOf = b => b.title || TITLES[b.key] || (WORLD_TITLES[b.world] ? `${WORLD_TITLES[b.world]}, volume ${b.book}` : b.key);

/** Shard file names of one book in reading order. LOTM volume 1 predates the registry naming: s1-s9, then w1s10 to w7s72 (`shard_s9v` is a copy of s9). */
export function shardFiles(b, files) {
    if (b.key === 'lotm1') return files.map(f => [f, /^shard_(s[1-9]|w[1-7]s\d+)_ch(\d+)-(\d+)\.txt$/.exec(f)]).filter(([, m]) => m)
        .sort((x, y) => x[1][2] - y[1][2]).map(([file, m]) => ({file, prefix: m[1], first: Number(m[2])}));
    if (b.type === 'edition') return files.filter(f => /^shard_.*\.txt$/.test(f)).sort().map(file => ({file, prefix: file, first: Number(/ch(\d+)/.exec(file)[1])}));
    return bookShards(b, files).map(s => ({file: s.file, prefix: s.prefix, first: Number(s.chapters.split('-')[0])}));
}
export function bookEntry(key) {
    if (ORIGINALS[key]) return ORIGINALS[key];
    const b = registry().find(x => x.key === key);
    if (!b) throw new Error(`no book called ${key}`);
    // The registry's lotm1 row points at an empty folder; the read text sits with the other volumes.
    return key === 'lotm1' ? {...b, dir: registry().find(x => x.key === 'lotm2').dir} : b;
}

const HEAD = /^=== (?:.*?第(\d+)章|Chapter (\d+)\b:?|PDF page (\d+)) ?(.*)$/;
/** Shard texts -> chapters with unique places. `shards` is [{prefix, text}] in reading order. */
export function parseChapters(shards) {
    const chapters = [];
    for (const {prefix, text} of shards) {
        let ch = null;
        for (const line of text.split(/\r?\n/)) {
            if (line.startsWith('===')) {
                const m = HEAD.exec(line);
                if (!m) throw new Error(`${prefix}: heading not understood: ${line.slice(0, 80)}`);
                ch = {source: Number(m[1] ?? m[2] ?? m[3]), title: m[4].split(' | ')[0].trim(), prefix, paras: []};
                chapters.push(ch); continue;
            }
            if (!line.trim()) continue;
            const m = /^p(\d+):\s?(.*)$/u.exec(line);
            if (!m || !ch) throw new Error(`${prefix}: line without a paragraph number`);
            if (m[2].trim()) ch.paras.push({p: Number(m[1]), text: m[2].trim()});
        }
    }
    // Three LOTM volumes print a wrong chapter number once. The wrong one is the number that repeats or runs past its
    // neighbour, and the number it should have had is the gap left behind.
    const nums = chapters.map(c => c.source), used = new Set(nums), notes = [];
    chapters.forEach((c, i) => {
        const prev = i ? chapters[i - 1].n : -1, next = nums[i + 1] ?? Infinity;
        c.n = c.source;
        if (c.source > prev && c.source < next) return;
        const again = nums.filter(n => n === c.source).length > 1, want = prev + 1;
        if (again && want !== c.source && !used.has(want) && want < next) { c.n = want; used.add(want); notes.push({from: c.source, to: want, prefix: c.prefix}); }
    });
    for (let i = 1; i < chapters.length; i++) if (chapters[i].n <= chapters[i - 1].n)
        throw new Error(`${chapters[i].prefix}: chapter ${chapters[i].source} comes after ${chapters[i - 1].source}; places would repeat`);
    return {chapters, renumbered: notes};
}
// ---- text that is not the story, and text printed twice ------------------------------------------------------------
const NOTE_ZH = /^[（(【\[]?\s*(?:p\.?\s?s\.?\s*\d*\s*[:：.，,、 ]|ps\b|作者的话|作者有话说|题外话|本章说|求(?:月票|推荐票|票|订阅|收藏|保底)|感谢.{0,30}(?:打赏|盟主|月票|舵主))/i;
const ASK_ZH = /月票|推荐票|打赏|盟主|加更|求订阅|求收藏|首订|书友群|更新时间|请假/;
const NOTE_EN = /^[\[(*~\s]*(?:author['’]?s?['’]? (?:note|thoughts|comment)s?|a\/n\b|t\/n\b|tl(?:er)?[ :]|translator['’]?s?['’]? (?:note|thoughts)s?|translator:|editor:|editor['’]?s? note|(?:tl )?note:.{0,80}(?:chapter|translat))/i;
const ASK_EN = /\bpatreon\b|\bvote (?:with|for)\b.{0,40}\bstones?\b|\bpower stones?\b.{0,40}\bvot|\broyal ?road\b|\bdiscord\b.{0,60}\b(?:join|link|server)\b|\b(?:next|more) (?:chapter|release)s?\b.{0,60}\b(?:patreon|monday|friday|release|advance)\b/i;
/** Places that hold an author's or translator's note. A note that opens near the end of a chapter runs to its end; a P.S. inside a letter in the story does not count. */
export function notesIn(paras, lang) {
    const out = new Set(), byChapter = new Map();
    for (const q of paras) { if (!byChapter.has(q.n)) byChapter.set(q.n, []); byChapter.get(q.n).push(q); }
    for (const list of byChapter.values()) list.forEach((q, i) => {
        const opens = (lang === 'zh' ? NOTE_ZH : NOTE_EN).test(q.text), asks = (lang === 'zh' ? ASK_ZH : ASK_EN).test(q.text), left = list.length - i;
        if (opens && left <= 12) list.slice(i).forEach(x => out.add(x.at)); else if (opens && i <= 3 && lang !== 'zh') out.add(q.at); else if (asks && left <= 6) out.add(q.at);
    });
    return out;
}
/** Blocks of three or more paragraphs in a row that were already printed earlier: [{from, to, of}]. `of` is where the first copy starts. */
export function repeatsIn(paras) {
    const first = new Map(), out = [], norm = paras.map(q => q.text.replace(/[\s\p{P}]+/gu, '').toLowerCase());
    for (let i = 0; i + 3 <= paras.length;) {
        const key = norm.slice(i, i + 3).join('|');
        if (key.length < 60) { i++; continue; }
        const at = first.get(key);
        if (at === undefined || at + 3 > i) { if (at === undefined) first.set(key, i); i++; continue; }
        let n = 3; while (i + n < paras.length && at + n < i && norm[i + n] === norm[at + n]) n++;
        out.push({from: paras[i].at, to: paras[i + n - 1].at, of: paras[at].at}); i += n;
    }
    return out;
}
const isHan = /[㐀-鿿]/g;
/** English words, or for Chinese the usual rule of thumb of 0.6 words per character. */
export const countWords = (text, lang) => lang === 'zh' ? Math.round((text.match(isHan) || []).length * 0.6) : (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || []).length;

export function buildPack({key, world, lang, title, shards, parts = null}) {
    const {chapters, renumbered} = parseChapters(shards);
    const paras = [], index = new Map();
    for (const c of chapters) for (const q of c.paras) {
        const at = `c${c.n}p${q.p}`;
        if (index.has(at)) throw new Error(`${key}: two paragraphs share the place ${at}`);
        index.set(at, paras.length);
        paras.push({at, n: c.n, text: q.text});
    }
    if (!paras.length) throw new Error(`${key}: no text`);
    return {key, world, lang, title, edition: sha(shards.map(s => s.text).join('')).slice(0, 16), renumbered, parts, paras, index, notes: notesIn(paras, lang), repeats: repeatsIn(paras),
        chapters: chapters.map(c => ({n: c.n, source: c.source, prefix: c.prefix, title: c.title, words: c.paras.reduce((a, q) => a + countWords(q.text, lang), 0)})),
        words: paras.reduce((a, q) => a + countWords(q.text, lang), 0)};
}

function loadOne(key) {
    const b = bookEntry(key), dir = join(dataRoot, b.dir);
    if (!existsSync(dir)) throw new Error(`${key}: text folder missing`);
    const files = shardFiles(b, readdirSync(dir));
    if (!files.length) throw new Error(`${key}: no text files`);
    return {b, dir, shards: files.map(f => ({...f, text: readFileSync(join(dir, f.file), 'utf8')}))};
}
/** A series file (`turns/<key>.parts.json`) wins over the built-in list, and has to agree with the text it names. */
export function seriesParts(key) {
    const f = join(workDir, 'turns', `${key}.parts.json`);
    if (!existsSync(f)) return null;
    const j = readJson(f); return Array.isArray(j) ? {parts: j} : j;
}
/** Pages after a book's last line (adverts, the next book's title) are not the story: the series file says where each story ends. */
function dropTail(pack, ends) { for (const at of ends) { const i = pack.index.get(at), n = i === undefined ? -1 : pack.paras[i].n; for (let k = i + 1; n >= 0 && k < pack.paras.length && pack.paras[k].n === n; k++) pack.notes.add(pack.paras[k].at); } return pack; }
export function loadPack(key) {
    if (!SERIES[key]) {
        const {b, dir, shards} = loadOne(key), own = join(dir, 'parts.json');
        const pack = buildPack({key, world: b.world, lang: b.lang, title: titleOf(b), shards, parts: existsSync(own) ? readJson(own).parts : null});
        const series = Object.keys(SERIES).find(s => SERIES[s].books.includes(key)), part = series && seriesParts(series)?.parts?.[SERIES[series].books.indexOf(key)], end = parseAt(part?.storyEnds);
        return end ? dropTail(pack, [`c${end.chapter - part.from + 1}p${end.paragraph}`]) : pack;
    }
    const paras = [], index = new Map(), chapters = [], parts = [], texts = []; let offset = 0, first;
    for (const part of SERIES[key].books) {
        const {b, shards} = loadOne(part), one = buildPack({key: part, world: b.world, lang: b.lang, title: titleOf(b), shards});
        first ??= one; texts.push(...shards.map(s => s.text));
        for (const q of one.paras) { const p = parseAt(q.at), at = `c${q.n + offset}p${p.paragraph}`; index.set(at, paras.length); paras.push({at, n: q.n + offset, text: q.text}); }
        for (const c of one.chapters) chapters.push({...c, n: c.n + offset, offset, part});
        parts.push({title: one.title, from: one.chapters[0].n + offset, to: one.chapters.at(-1).n + offset});
        offset += one.chapters.at(-1).n;
    }
    const given = seriesParts(key);
    if (given?.parts) {
        const say = given.parts.map(p => `${p.from}-${p.to}`).join(), have = parts.map(p => `${p.from}-${p.to}`).join();
        if (say !== have) throw new Error(`${key}: turns/${key}.parts.json says chapters ${say}, the text gives ${have}`);
        given.parts.forEach((p, i) => { parts[i].title = p.title || parts[i].title; });
    }
    return dropTail({key, world: first.world, lang: first.lang, title: given?.title || SERIES[key].title, edition: sha(texts.join('')).slice(0, 16), renumbered: [], parts, paras, index, notes: notesIn(paras, first.lang), repeats: repeatsIn(paras), chapters,
        words: chapters.reduce((a, c) => a + c.words, 0)}, (given?.parts || []).map(p => p.storyEnds).filter(Boolean));
}

const tokenCache = new WeakMap();
/** Estimated tokens of each paragraph, counted once per text. */
export function paraTokens(pack) { if (!tokenCache.has(pack)) tokenCache.set(pack, pack.paras.map(q => estimateTokens(q.text) + 4)); return tokenCache.get(pack); }
/**
 * Stretches of about `tokens`, in reading order. `cuts` are event places: a stretch never runs across one, so an event is never inside the
 * text it is asked about (a real event would show itself and a made-up one would be found out). Events closer together than `min` share a stretch.
 */
export function windows(pack, {tokens = 10000, overlap = 400, min = 1500, cuts = []} = {}) {
    const cost = paraTokens(pack), cut = new Set(cuts.map(at => pack.index.get(at)).filter(i => i > 0)), out = [];
    // In a very short text a stretch may be shorter still, or no stretch would ever end before an event.
    const least = Math.min(min, cost.reduce((a, b) => a + b, 0) / 10); let start = 0, sum = 0;
    const close = end => { if (end >= start) out.push([start, end]); start = end + 1; sum = 0; };
    pack.paras.forEach((q, i) => {
        if (i > start && ((cut.has(i) && sum >= least) || sum + cost[i] > tokens)) close(i - 1);
        sum += cost[i];
    });
    close(pack.paras.length - 1);
    return out.map(([a, b]) => {
        let from = a, extra = 0;
        while (from > 0 && extra + cost[from - 1] <= overlap) extra += cost[--from];
        const slice = pack.paras.slice(from, b + 1);
        return {from: pack.paras[from].at, to: pack.paras[b].at, fresh: pack.paras[a].at, a: from, b,
            words: slice.reduce((s, q) => s + countWords(q.text, pack.lang), 0)};
    });
}
/** The text of paragraphs a..b as a reader sees it. */
export function renderText(pack, a, b) {
    const lines = []; let n = null;
    for (const q of pack.paras.slice(a, b + 1)) {
        if (pack.notes?.has(q.at)) continue;
        if (q.n !== n) { n = q.n; const c = pack.chapters.find(x => x.n === n); lines.push(`=== Chapter ${n}${c.title ? `: ${c.title.replace(/^[:：]\s*/, '')}` : ''}`); }
        lines.push(`${q.at}: ${q.text}`);
    }
    return lines.join('\n');
}

// ---- timeline -------------------------------------------------------------------------------------------------
const PLACE = /zh (?:b\d+ )?第(\d+)章 ?p(\d+)|en b\d+ c(\d+) p(\d+)|\bc(\d+)p(\d+)\b/g;
const clip = (s, n = 260) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
const tail = id => String(id || '').split('.').at(-1).replace(/-/g, ' ');
function sceneText(r) {
    const steps = (r.steps || []).map(s => s.verb).filter(Boolean).join('; ');
    const learnt = (r.knowledge || []).map(k => k.fact).filter(Boolean).join('; ');
    const who = (r.present || []).slice(0, 6).map(tail).join(', ');
    return clip(`${who ? `[${who}] ` : ''}${steps}${learnt ? `. Learnt: ${learnt}` : ''}`, 340);
}
/** Row files of one shard, best variant only (a shard can have several trial reads beside the kept one). */
function rowFiles(b, prefix, files) {
    if (b.type === 'edition') return {scenes: null, notes: []};
    if (b.key === 'lotm1') {
        const n = Number(/s(\d+)$/.exec(prefix)[1]);
        const want = n === 1 ? 's1m' : n <= 6 ? `s${n}rm` : n <= 9 ? `s${n}vm` : n <= 41 ? `${prefix}m` : `b${prefix.slice(1)}m`;
        return {scenes: [`${want}_scenes.jsonl`, `${prefix}m_scenes.jsonl`].find(f => files.has(f)) || null, notes: []};
    }
    const notes = [...files].filter(f => f.startsWith(`${prefix}v18_`) && /_(window|arc|forecast|first)_(structure|decisions|relationships)\.jsonl$/.test(f));
    return {scenes: [`${prefix}m_scenes.jsonl`, `${prefix}_scenes.jsonl`].find(f => files.has(f)) || null, notes, clues: [`${prefix}v17_clues.jsonl`].filter(f => files.has(f))};
}
/** One line per scene, note or clue: {at, upto, text, from}. `upto` is the last place it draws on, so a chain never sees past its event. */
export function timelineFor(b, dir, pack, {offset = 0} = {}) {
    const files = new Set(readdirSync(dir)), out = [], bySource = new Map(pack.chapters.map(c => [`${c.prefix}:${c.source}`, c.n]));
    const byNumber = new Map(pack.chapters.map(c => [c.source, c.n]));
    for (const {prefix} of shardFiles(b, [...files])) {
        const add = (row, text, from, places, plain = '') => {
            const ats = [...places.matchAll(PLACE)].map(m => { const ch = Number(m[1] ?? m[3] ?? m[5]); return `c${(bySource.get(`${prefix}:${ch}`) ?? byNumber.get(ch) ?? -1) + offset}p${m[2] ?? m[4] ?? m[6]}`; })
                .filter(at => pack.index.has(at)).sort(compareAt);
            if (ats.length && text) out.push({at: ats[0], upto: ats.at(-1), text, from, great: row.weight === 'great', ...(plain ? {plain} : {})});
        };
        const {scenes, notes, clues = []} = rowFiles(b, prefix, files);
        if (scenes) for (const r of jsonl(join(dir, scenes))) add(r, sceneText(r), 'scene', JSON.stringify(r));
        for (const f of notes) for (const r of jsonl(join(dir, f))) add(r, clip(`${r.subject}: ${r.evidence}`), 'note', `${r.first} ${r.second || ''}`, r.evidence);
        for (const f of clues) for (const r of jsonl(join(dir, f))) add(r, clip(r.what || r.text || r.clue || ''), 'clue', JSON.stringify(r));
    }
    return out.sort((x, y) => compareAt(x.at, y.at) || compareAt(x.upto, y.upto));
}
/** Small facts with one place each ({at, firstRead}): ordinary passages for a first reading. Empty for books without these rows. */
export function smallFacts(key, pack) {
    if (SERIES[key]) { let offset = 0; return SERIES[key].books.flatMap(part => { const one = loadPack(part), r = smallFacts(part, one).map(x => ({...x, at: shift(x.at, offset)})); offset += one.chapters.at(-1).n; return r; }); }
    const b = bookEntry(key), dir = join(dataRoot, b.dir), files = readdirSync(dir), have = new Set(files), out = [];
    if (b.type === 'edition') return out;
    const chapterOf = new Map(pack.chapters.map(c => [`${c.prefix}:${c.source}`, c.n]));
    for (const {prefix} of shardFiles(b, files)) {
        const rows = b.key === 'lotm1' ? [prefix, `${prefix}r`, `${prefix}v`, `b${prefix.slice(1)}`] : [prefix, `${prefix}v16`];
        for (const f of rows.flatMap(r => ['texture_other', 'people_other', 'rules_other'].map(k => `${r}_${k}.jsonl`)).filter(x => have.has(x)))
            for (const r of jsonl(join(dir, f))) {
                const m = [...String(r.locator || '').matchAll(PLACE)][0]; if (!m || !r.what) continue;
                const at = `c${chapterOf.get(`${prefix}:${Number(m[1] ?? m[3] ?? m[5])}`)}p${m[2] ?? m[4] ?? m[6]}`;
                if (pack.index.has(at)) out.push({at, firstRead: String(r.what).trim()});
            }
    }
    return out;
}
/** Timeline of any key, series included, plus lines the LINES pass already produced ({at, text}). */
export function loadTimeline(pack, extra = []) {
    const own = SERIES[pack.key]
        ? (() => { let offset = 0; const all = []; for (const part of SERIES[pack.key].books) { const one = loadPack(part), b = bookEntry(part);
            all.push(...timelineFor(b, join(dataRoot, b.dir), one).map(r => ({...r, at: shift(r.at, offset), upto: shift(r.upto, offset)}))); offset += one.chapters.at(-1).n; } return all; })()
        : timelineFor(bookEntry(pack.key), join(dataRoot, bookEntry(pack.key).dir), pack);
    const more = extra.filter(r => pack.index.has(r.at) && r.text).map(r => ({at: r.at, upto: r.at, text: clip(r.text), from: 'line', great: false}));
    const lines = [...own, ...more].sort((x, y) => compareAt(x.at, y.at) || compareAt(x.upto, y.upto));
    const covered = new Set(lines.flatMap(r => [parseAt(r.at).chapter, parseAt(r.upto).chapter]));
    return {lines, gaps: pack.chapters.filter(c => c.words > 0 && !covered.has(c.n)).map(c => c.n)};
}
const shift = (at, by) => { const p = parseAt(at); return `c${p.chapter + by}p${p.paragraph}`; };
