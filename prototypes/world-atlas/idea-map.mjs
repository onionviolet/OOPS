// Author-only join between a private source passage and an opaque idea key that a
// game choice carries. The mapping file, the passages and the readings are private
// and ignored by git. Without them every key resolves to nothing.
//
// Hand-written per idea: id, edition, name, taken, changed, at, readings.
// `node prototypes/world-atlas/idea-map.mjs pin [id]` fills the hashes.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {filesFor, observations} from './canvas-readings.mjs';
import {anchorsIn} from './canvas-play.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const IDEA_ID = /^idea-\d{4}$/;
const sha = text => createHash('sha256').update(text).digest('hex').slice(0, 16);

export function ideaPaths(env = process.env) {
    const base = env.ATLAS_READER_ROOT || root;
    const file = env.ATLAS_IDEA_MAP || resolve(base, '.local/idea-map/ideas.json');
    return {base, file, starts: join(dirname(file), 'starts')};
}
export function loadIdeaMap(paths = ideaPaths()) {
    if (!existsSync(paths.file)) return null;
    const map = JSON.parse(readFileSync(paths.file, 'utf8'));
    if (map?.schema !== 'oops-idea-map/1' || !Array.isArray(map.ideas)) throw Error('The idea map has an unknown shape.');
    return map;
}
// The Atlas reads every map beside the main one (`*.map.json`), so a list of ideas
// can stay in its own file. Pinning still works on one file at a time.
export function loadIdeaMaps(paths = ideaPaths()) {
    const main = loadIdeaMap(paths), dir = dirname(paths.file);
    const more = existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.map.json') && join(dir, name) !== paths.file).sort()
        .map(name => loadIdeaMap({file: join(dir, name)})) : [];
    const maps = [main, ...more].filter(Boolean);
    if (!maps.length) return null;
    const all = {schema: maps[0].schema, editions: {}, ideas: []}, seen = new Set();
    maps.forEach((map, n) => {
        for (const [key, edition] of Object.entries(map.editions)) all.editions[n + ':' + key] = edition;
        for (const idea of map.ideas) {
            if (seen.has(idea.id)) throw Error('Two maps use ' + idea.id + '.');
            seen.add(idea.id);
            all.ideas.push({...idea, edition: n + ':' + idea.edition});
        }
    });
    return all;
}
// An idea is in the game when a choice in the source carries its key.
export function ideasInGame(gameRoot = root) {
    const dir = join(gameRoot, 'src'), found = new Set();
    for (const name of existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.js')) : [])
        for (const m of readFileSync(join(dir, name), 'utf8').matchAll(/\bidea:\s*['"](idea-\d{4})['"]/g)) found.add(m[1]);
    return found;
}
export const ideaList = (map, built) => (map?.ideas || []).map(({id, name, taken, support}) =>
    ({id, name, taken, support: support || '', built: built.has(id)}));
// "17-20 24" -> [17,18,19,20,24]
export function paragraphList(ranges) {
    return String(ranges).trim().split(/[\s,]+/).flatMap(part => {
        const m = /^(\d+)(?:-(\d+))?$/.exec(part), from = Number(m?.[1]), to = Number(m?.[2] ?? m?.[1]);
        if (!m || to < from || to - from > 400) throw Error('Bad paragraph range: ' + part);
        return Array.from({length: to - from + 1}, (_, i) => from + i);
    });
}
const sceneAnchors = idea => Object.entries(idea.at).flatMap(([chapter, ranges]) => paragraphList(ranges).map(n => 'c' + chapter + 'p' + n));
// Chapter numbers repeat between volumes, so the edition names the shard prefix
// (and its volume when the headers carry one) instead of trusting a number.
// A chapter found twice is ambiguous and resolves to nothing.
export function chapterParagraphs(base, edition, chapter) {
    const dir = resolve(base, edition.dir);
    if (!existsSync(dir)) return null;
    const paragraphs = new Map();
    let headers = 0;
    for (const name of readdirSync(dir).sort()) {
        if (!name.startsWith(edition.shards) || !name.endsWith('.txt')) continue;
        const range = /ch0*(\d+)-0*(\d+)\.txt$/.exec(name);
        if (range && (chapter < Number(range[1]) || chapter > Number(range[2]))) continue;
        let inside = false;
        for (const line of readFileSync(join(dir, name), 'utf8').split(/\r?\n/)) {
            if (line.startsWith('===')) {
                const head = /^=== (?:Chapter |第)(\d+)/.exec(line);
                inside = Number(head?.[1]) === chapter && (edition.book == null || new RegExp('\\| book ' + edition.book + '(?: \\||\\s*$)').test(line));
                if (inside) headers++;
                continue;
            }
            const m = inside && /^p(\d+):\s?(.*)$/u.exec(line);
            if (m) paragraphs.set(Number(m[1]), m[2]);
        }
    }
    return headers === 1 ? paragraphs : null;
}
function readingLines(base, edition, file) {
    if (!/^[\w.-]+\.jsonl$/.test(file)) return null;
    const path = resolve(base, edition.dir, file);
    return existsSync(path) ? readFileSync(path, 'utf8').split('\n') : null;
}
// A rewritten file may move a row. The same bytes elsewhere are still that reading.
function findReading(lines, line, pin) {
    if (!lines || !pin) return null;
    if (lines[line - 1] != null && sha(lines[line - 1]) === pin) return line;
    const at = lines.findIndex(text => sha(text) === pin);
    return at < 0 ? null : at + 1;
}
// Layer and note rows carry one sentence. Rule rows carry their steps and results.
const words = row => [[row.evidence, row.what, row.name, row.role, row.fact, row.reading].find(x => typeof x === 'string' && x),
    ...[row.steps, row.results].flatMap(list => Array.isArray(list) ? list.map(item => item?.what) : [])].filter(Boolean).join(' · ');

export function resolveIdea(map, id, base = ideaPaths().base) {
    const idea = IDEA_ID.test(id) && map?.ideas.find(row => row.id === id);
    if (!idea) return null;
    const edition = map.editions?.[idea.edition];
    if (!edition) return null;
    const differs = [];
    let seen = 0;
    const passage = Object.entries(idea.at).map(([chapter, ranges]) => {
        const text = chapterParagraphs(base, edition, Number(chapter));
        return {chapter: Number(chapter), paragraphs: paragraphList(ranges).map(n => {
            const found = text?.get(n), pin = idea.pins?.[chapter + ':' + n];
            if (found != null) seen++;
            if (found == null || !pin || sha(found) !== pin) differs.push({chapter: Number(chapter), paragraph: n});
            return {n, text: found ?? null};
        })};
    });
    const status = !seen ? 'unavailable' : differs.length ? 'changed' : 'matched';
    const inScene = new Set(sceneAnchors(idea));
    const readings = (idea.readings || []).map(([file, line, verdict, note]) => {
        const lines = readingLines(base, edition, file), at = findReading(lines, line, idea.readingPins?.[file + ':' + line]);
        let row = null;
        if (at) try { row = JSON.parse(lines[at - 1]); } catch { /* reported as changed */ }
        // The paragraph Canvas can open this row at, taken from the rows it really lists.
        const source = row && filesFor(edition.key, [file])[0];
        const anchor = source ? observations(row, {...source, line: at}).flatMap(o => anchorsIn(o.locator)).find(a => inScene.has(a)) ?? '' : '';
        return {file, line: at ?? line, verdict, note: note || '', ok: !!row,
            key: edition.key, id: row?.id ?? '', pass: row?.lens ?? '',
            anchor,
            words: row ? words(row) : ''};
    });
    // Never show text that no longer matches: it may be the wrong passage.
    return {id, name: idea.name, taken: idea.taken, changed: idea.changed, choice: idea.choice || '',
        examples: idea.examples || [], support: idea.support || '', edition: edition.title || idea.edition,
        key: edition.key, status, differs, passage: status === 'matched' ? passage : [], readings};
}
// Canvas rows that became a choice. Only readings whose bytes still match.
export function ideaMarks(map, base = ideaPaths().base, built = null) {
    return (map?.ideas || []).filter(idea => !built || built.has(idea.id)).flatMap(idea => (resolveIdea(map, idea.id, base)?.readings || [])
        .filter(r => r.ok).map(r => ({idea: idea.id, key: r.key, file: r.file, line: r.line, at: sceneAnchors(idea)})));
}
export function pinIdeas(map, base, only) {
    for (const idea of map.ideas) {
        if (only && idea.id !== only) continue;
        const edition = map.editions[idea.edition];
        idea.pins = {};
        for (const [chapter, ranges] of Object.entries(idea.at)) {
            const text = chapterParagraphs(base, edition, Number(chapter));
            for (const n of paragraphList(ranges)) {
                if (text?.get(n) == null) throw Error(idea.id + ': no paragraph ' + chapter + ':' + n);
                idea.pins[chapter + ':' + n] = sha(text.get(n));
            }
        }
        idea.readingPins = {};
        for (const [file, line] of idea.readings || []) {
            const row = readingLines(base, edition, file)?.[line - 1];
            if (!row) throw Error(idea.id + ': no reading ' + file + ':' + line);
            idea.readingPins[file + ':' + line] = sha(row);
        }
    }
    return map;
}
if (import.meta.main) {
    const [command, only] = process.argv.slice(2), paths = ideaPaths();
    if (command !== 'pin') {
        console.log('Use: node prototypes/world-atlas/idea-map.mjs pin [idea-0000]. It reads ATLAS_IDEA_MAP or .local/idea-map/ideas.json.');
        process.exitCode = 2;
    } else {
        const map = loadIdeaMap(paths);
        if (!map) throw Error('No idea map at ' + paths.file);
        writeFileSync(paths.file, JSON.stringify(pinIdeas(map, paths.base, only), null, 1) + '\n');
        for (const idea of map.ideas) {
            if (only && idea.id !== only) continue;
            const found = resolveIdea(map, idea.id, paths.base);
            console.log(idea.id, found.status, Object.keys(idea.pins).length, 'paragraphs', found.readings.length, 'readings');
        }
    }
}
