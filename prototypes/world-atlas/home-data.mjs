// Everything the front door needs, small enough to travel inside the page. The big
// snapshot stays on the server. Place facts come from a throwaway fresh game, kept
// in .local until the game's files change.
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ideaThrough} from './reading-scope.mjs';
import {GENRES, SHELVES} from './home-worlds.mjs';
import {searchRows} from './home-life.mjs';
import {worldRoster} from './world-entry-inventory.mjs';
import {worldTitle} from './world-titles.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// A worktree has no private files. They stay in the checkout that owns it.
export const mainRoot = root.replace(/[\\/]\.worktrees[\\/][^\\/]+[\\/]?$/, '/');
export const assetPath = file => [join(root, file), join(mainRoot, file)].find(existsSync) || null;

function gameStamp() {
    const hash = createHash('sha256');
    for (const dir of ['src', 'src/data', 'src/ui', 'src/absorb_c2', 'src/absorb_d', 'locales', 'prototypes/world-atlas'])
        for (const name of readdirSync(join(root, dir)).sort()) {
            if (!/\.m?js$/.test(name) || dir.endsWith('world-atlas') && !/^home-(places|words)\.mjs$/.test(name)) continue;
            const {size, mtimeMs} = statSync(join(root, dir, name));
            hash.update(dir + '/' + name + ':' + size + ':' + mtimeMs + '\n');
        }
    return hash.digest('hex').slice(0, 16);
}
let placeFacts, building;
const cacheFile = () => join(root, '.local/atlas-home/places.json');
export function loadPlaces() {
    if (placeFacts) return Promise.resolve(placeFacts);
    return building ??= new Promise((done, fail) => {
        const stamp = gameStamp(), file = cacheFile();
        try {
            const kept = JSON.parse(readFileSync(file, 'utf8'));
            if (kept.stamp === stamp) return done(kept.facts);
        } catch { /* built below */ }
        execFile(process.execPath, [fileURLToPath(new URL('./home-places.mjs', import.meta.url))], {cwd: root, maxBuffer: 32e6, timeout: 60000}, (error, out) => {
            if (error) return fail(error);
            const facts = JSON.parse(out);
            mkdirSync(dirname(file), {recursive: true});
            writeFileSync(file, JSON.stringify({stamp, facts}));
            done(facts);
        });
    }).then(facts => placeFacts = facts).finally(() => { building = null; });
}
// Before the first answer arrives, the map still opens on what the snapshot knows.
export const roughPlaces = snapshot => ({rough: true, hours: [], choices: [], others: [], places: snapshot.frontier.map(p => ({
    id: p.id, name: p.label, about: '', open: p.current, current: p.current, parent: '', people: [], work: [], craft: p.craft.length > 0, bed: p.housing, home: null,
    marks: p.marks.map(mark => mark.key), danger: p.danger, fights: [], steps: [],
    routes: p.routes.map(r => ({id: r.id, minutes: r.minutes ?? snapshot.frontier.find(q => q.id === r.id)?.routes.find(back => back.id === p.id)?.minutes ?? 60})),
}))});

const shortTitle = title => String(title || '').split(' (')[0];
// A choice is lit only when the game that opens for it really has it.
export function choicesFor(facts, {map, built, worldOf}) {
    const ideas = new Map((map?.ideas || []).map(idea => [idea.id, idea]));
    return facts.choices.filter(row => built.has(row.idea)).map(row => {
        const idea = ideas.get(row.idea), edition = map?.editions?.[idea?.edition];
        const until = ideaThrough(idea, edition);
        return {...row, title: row.title || ideas.get(row.idea)?.name || 'A choice from a book',
            from: edition ? shortTitle(edition.title) : '', fromWorld: edition ? worldOf(edition.key) : '', source: !!edition,
            ...(until ? {until} : {})};
    });
}
const upper = text => text.replace(/^./, c => c.toUpperCase());
export function worldRows(snapshot, trails) {
    const found = new Map((snapshot.findings?.worlds || []).map(row => [row.world, row]));
    return worldRoster(snapshot, worldTitle).filter(w => w.id !== 'testpacks').map(w => {
        const shelf = SHELVES[w.id] || {title: w.label, tags: 'uncategorized'}, counts = found.get(w.id)?.counts || {}, entry = w.nativeEntry;
        const line = entry && (entry.choice.startsWith(shelf.title + ' · ') ? upper(entry.choice.slice(shelf.title.length + 3)) : entry.choice);
        return {id: w.id, title: shelf.title, tags: shelf.tags.split(' '), opens: shelf.opens || null, views: w.views,
            people: counts.people?.distinct || snapshot.books?.[w.cast]?.people.length || 0, places: counts.places?.distinct || snapshot.books?.[w.cast]?.places.length || 0,
            scenes: found.get(w.id)?.sceneIndex || 0,
            game: entry ? {line: line === 'PLAY' ? 'An ordinary Village life' : line, how: entry.route} : null,
            note: w.source || w.registeredOnly ? w.note || '' : '', trails: trails.filter(t => t.world === w.id).map(({book, title}) => ({book, title}))};
    });
}
export function trailList(dir = process.env.ATLAS_LORE_DIR || join(mainRoot, '.local/atlas-1226/lore')) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter(name => /^[a-z0-9][a-z0-9_-]*\.json$/i.test(name)).sort().flatMap(name => {
        try {
            const lore = JSON.parse(readFileSync(join(dir, name), 'utf8'));
            if (lore.schema !== 'lore/1') return [];
            // Only the question a first reader would already have. Titles would give the event away.
            return [{book: lore.book, world: lore.world, title: lore.title || lore.book, volume:lore.volume, parts:lore.parts,
                asks: (lore.events || []).filter(e => e.teaser).map(e => ({id: e.id, text: e.teaser, from: e.askedFrom || ''}))}];
        } catch { return []; }
    });
}
export function homeData({snapshot, facts, map, built, worldOf, trails, trailOpen}) {
    const {others, choices, ...light} = facts;
    return {...light, start: facts.places.find(p => p.current)?.id || 'Village', build: snapshot.commit || '',
        choices: choicesFor(facts, {map, built, worldOf}), genres: GENRES, worlds: worldRows(snapshot, trails), trailOpen: !!trailOpen};
}
// Places a save can stand in that the Village map does not draw.
export function elsewhere(snapshot, facts) {
    const worldByGroup = {'Lord of the Mysteries': 'lotm', 'Mother of Learning': 'mol', 'Harry Potter': 'hp', 'Reverend Insanity': 'ri', 'Shadow Slave': 'ss', 'Reincarnation Paradise': 'paradise', 'Proto23 reference': 'proto23'};
    const named = Object.fromEntries(facts.others.map(([id, name]) => [id, [name, '']]));
    for (const p of snapshot.others || []) named[p.id] = [p.label, worldByGroup[p.group] || 'frontier'];
    for (const [world, book] of Object.entries(snapshot.books || {})) for (const p of book.places) named[p.id] = [p.name, world];
    return named;
}
const at = (path, params) => path + '?' + new URLSearchParams(params);
export function findRows(data, snapshot, trails) {
    const titles = new Map(data.worlds.map(w => [w.id, w.title]));
    return [
        ...data.places.map(p => ({kind: 'Place', label: p.name, note: 'Village region', more: p.about, weight: 1, href: at('/', {place: p.id})})),
        ...data.places.flatMap(p => p.people.filter(who => !who.name.startsWith('Strange')).map(who => ({kind: 'Person', label: who.name, note: [who.role, p.name].filter(Boolean).join(', '), weight: 1, href: at('/', {place: p.id, person: who.id})}))),
        ...data.worlds.map(w => ({kind: 'World', label: w.title, note: w.people ? w.people.toLocaleString('en-US') + ' people' : w.game ? 'Playable in OOPS' : '', weight: 0, href: at('/worlds', {world: w.id})})),
        ...data.worlds.flatMap(w => (w.opens?.people || []).map(([id, name]) => ({kind: 'Person', label: name, note: w.title, weight: 2, href: '/classic#world/' + w.id + '/things/' + encodeURIComponent(id)}))),
        ...Object.entries(snapshot.books || {}).flatMap(([world, book]) => [
            ...book.people.map(p => ({kind: 'Person', label: p.name, note: titles.get(world) || world, weight: 3, href: '/classic#world/' + world + '/things/' + encodeURIComponent(p.indexId || p.id)})),
            ...book.places.map(p => ({kind: 'Place', label: p.name, note: titles.get(world) || world, weight: 4, href: '/classic#world/' + world + '/places/' + encodeURIComponent(p.id)}))]),
        ...(data.trailOpen ? trails.flatMap(t => t.asks.map(ask => ({kind: 'Turning point', label: ask.text, note: t.title, weight: 2,
            href: at('/trail', {book: t.book})}))) : []),
    ].filter(row => row.label);
}
export const homeFind = (rows, q) => searchRows(rows, String(q).slice(0, 120), 9);

// The game's own save reader, made into one file the page can load when a save arrives.
let reader;
export function saveReader() {
    return reader ??= import('esbuild').then(({build}) => build({
        stdin: {contents: 'export {decodeSaveFile, validateSaveEnvelope} from "./src/save_files.js"; export {game_version} from "./src/game_version.js";', resolveDir: root},
        bundle: true, format: 'esm', write: false, minify: true, logLevel: 'silent', platform: 'browser',
    })).then(result => result.outputFiles[0].contents).catch(error => { reader = null; throw error; });
}
