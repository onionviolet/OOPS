// Reader dossier (stage 2, READER_REDESIGN_PROPOSAL D4-D8, 2026-12-11): one book's reader rows joined across shards into an ability dossier,
// fight anatomy with set-up joins, a clue and payoff ledger, plot threads, a scope ladder and lens counts. Reads output rows only: no source
// text, no model call, no cost. Every item keeps its locator and the output file it came from, so a person or an agent can check it.
// Lens numbers count what readers recorded; recall is unmeasured (gold-set scorer: scripts/lead_run/score_recall.mjs), so they are not book scores.
//   node prototypes/world-atlas/reader-dossier.mjs --key lotm2 [--out file.json] [--record]   (--record appends a history snapshot when it changed)
import {appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bookShards} from '../../scripts/lead_run/make_book_plans.mjs';
import {parseLocator, formatLocator} from '../../scripts/lead_run/world_profiles.mjs';
import {readingProfile} from '../../scripts/lead_run/genre_profiles.mjs';
import {readerDirectory} from './reader-directory.mjs';
import {REGISTRY} from './library-reading.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const DOSSIER_SCHEMA = 'atlas-reader-dossier/1';
const POWER_KINDS = new Set(['ability', 'spell', 'potion', 'rite', 'craft', 'reset']);
const LAYER_KINDS = new Set(['organization', 'deity']);
const CAP = 12;
/** Readers give one power several ids across shards ("Spirit vision", "Spirit vision (灵视)"); the dossier merges on the name without brackets. */
export const abilityKey = row => String(row.name || row.id).toLowerCase().replace(/[(（][^)）]*[)）]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || row.id;

/** Grouping key: like `abilityKey`, but a bracket that adds words ("Awakened Ability (Jet)") stays part of the name.
 *  Only a bracket without Latin letters or digits is dropped, since readers use it for the original-language gloss ("Spirit vision (灵视)"). */
export const nameKey = row => String(row.name || row.id).toLowerCase().replace(/[(（]([^)）]*)[)）]/g, (m, inner) => /[a-z0-9]/i.test(inner) ? ` ${inner} ` : ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || row.id;
const list = x => Array.isArray(x) ? x : [];
const text = x => typeof x === 'string' ? x : x == null ? '' : String(x);
const cmpJson = (a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); return x < y ? -1 : x > y ? 1 : 0; };
const POWER_ORDER = ({row: a, src: x}, {row: b, src: y}) => {
    const p = locKey(a.locator), q = locKey(b.locator);
    for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] - q[i];
    return x.file < y.file ? -1 : x.file > y.file ? 1 : String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : String(a.name) < String(b.name) ? -1 : String(a.name) > String(b.name) ? 1 : cmpJson(a, b);
};
/** Power rows in a fixed order, so grouping and the first recorded value never depend on file listing order. */
export const powerRows = rules => rules.filter(({row}) => row && row.id && POWER_KINDS.has(row.kind)).sort(POWER_ORDER);
/** Groups of ids. Rows with the same id always share an entry, and each id belongs to exactly one name: the `nameKey` it was
 *  recorded under most often (ties: earliest sighting, then alphabetical). Ids join only through that one name, so an id a reader
 *  reused for differently named powers cannot bridge them; its other names show as "Also recorded as".
 *  Order-independent: `rules` must come from `powerRows`, and the counts and tie-breaks do not depend on input order. */
export function abilityGroups(rules) {
    const namesOf = new Map();
    rules.forEach(({row}, i) => {
        if (!namesOf.has(row.id)) namesOf.set(row.id, new Map());
        const k = nameKey(row), m = namesOf.get(row.id), n = m.get(k) || {count: 0, first: i};
        n.count++; m.set(k, n);
    });
    const group = new Map();
    for (const [id, names] of namesOf) {
        const [primary] = [...names].sort(([a, x], [b, y]) => y.count - x.count || x.first - y.first || (a < b ? -1 : 1))[0];
        group.set(id, 'name:' + primary);
    }
    return group;
}
/** Keep one item per distinct observation; repeat sightings add their locator and file to `at` instead of disappearing. */
function keep(items, item) {
    if (!item.what) return;
    const {locator, file, ...value} = item, key = JSON.stringify(value);
    let found = items.find(x => x.key === key);
    if (!found) { found = {...value, locator, file, at: [], key}; Object.defineProperty(found, 'key', {enumerable: false}); items.push(found); }
    if (!found.at.some(x => x.locator === locator && x.file === file)) found.at.push({locator, file});
}
/** Costs named the same with different amounts or units: a range, a compound price, a later change or two readers disagreeing. Shown, not resolved. */
function costDisagreements(costs) {
    const by = Map.groupBy(costs, c => c.what.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
    return [...by.values()].filter(cs => new Set(cs.map(c => JSON.stringify([c.amount, c.unit]))).size > 1)
        .map(cs => ({what: cs[0].what, values: cs.map(c => ({amount: c.amount, unit: c.unit, locator: c.locator, file: c.file, sightings: c.at.length}))}));
}

const LOC_KEYS = new Set(['locator', 'firstMention', 'setupLocator']);
/** Readers often drop the `bN` tag that later books need (`zh 第75章` inside book 2). Tag such locators with the registry book so order holds. */
export function tagLocators(value, bookNo) {
    if (!bookNo || bookNo < 2) return value;
    if (Array.isArray(value)) return value.map(v => tagLocators(v, bookNo));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => {
        if (LOC_KEYS.has(k) && typeof v === 'string') { const m = parseLocator(v); return [k, m && !m.book && !m.pdf ? formatLocator(m.lang, {...m, book: bookNo}) : v]; }
        return [k, typeof v === 'object' ? tagLocators(v, bookNo) : v];
    }));
}
const readJsonl = path => readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
/** Sort key for a locator: book, chapter, paragraph. Unparsed locators sort last. */
export const locKey = loc => { const m = parseLocator(loc || ''); return m ? [m.book || 0, m.ch || 0, m.p || 0] : [1e9, 0, 0]; };
export const locBefore = (a, b) => { const x = locKey(a), y = locKey(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
const earliest = locs => locs.filter(Boolean).sort((a, b) => locBefore(a, b) ? -1 : locBefore(b, a) ? 1 : 0)[0] || null;
const push = (list, item, key) => { if (list.length < CAP && !list.some(x => key(x) === key(item))) list.push(item); };

/** Which file holds a shard's rows for one kind: 1.7 lane (then its A/B trial lanes) first for rules and story, the 1.6 lane for people, then plain, then Luna. */
export function shardFile(files, prefix, pass, kind) {
    // A/B trial lanes (v17abt Terra, then v17abl Luna) stand in until a production v17 read exists.
    const lanes = pass === 'rules' || pass === 'story' ? [`${prefix}v17`, `${prefix}v17abt`, `${prefix}v17abl`, prefix, `${prefix}L`]
        : pass === 'people' ? [`${prefix}v16`, prefix, `${prefix}L`] : [prefix, `${prefix}L`];
    for (const lane of lanes) {
        if (files.has(`${lane}_${pass}.partial`)) continue;
        const name = pass === 'census' || pass === 'scenes' ? `${lane}m_${kind}.jsonl` : `${lane}_${kind === 'other' ? `${pass}_other` : kind}.jsonl`;
        if (files.has(name)) return {name, lane};
    }
    return null;
}

/** Load the rows a dossier needs, tagged with their source file. */
export function loadRows(book, {dir = readerDirectory(book)} = {}) {
    const names = existsSync(dir) ? readdirSync(dir) : [], files = new Set(names), shards = bookShards(book, names);
    const rows = {census: [], rules: [], fights: [], clues: [], threads: [], layers: []}, coverage = {shards: shards.length, census: 0, rules: 0, rules17: 0, story: 0};
    for (const s of shards) {
        for (const [pass, kind] of [['census', 'census'], ['rules', 'rules'], ['story', 'fights'], ['story', 'clues'], ['story', 'threads'], ['story', 'layers']]) {
            const hit = shardFile(files, s.prefix, pass, kind);
            if (!hit) continue;
            const src = {file: hit.name, prefix: hit.lane, pass, kind, chapters: s.chapters};
            rows[kind].push(...readJsonl(join(dir, hit.name)).map(row => ({row: tagLocators(row, book.book), src})));
            if (kind === 'census') coverage.census++;
            if (kind === 'rules') { coverage.rules++; if (/v17(ab[lt])?$/.test(hit.lane)) coverage.rules17++; }
            if (kind === 'fights') coverage.story++;
        }
    }
    return {rows, coverage};
}

/** Pure join over loaded rows. */
export function buildDossier(book, {rows, coverage, worldCensus = []}) {
    // First sighting of every id and name across the whole world (all its books), so a fight's decider can be traced to an earlier book.
    const firstSeen = new Map(), nameSeen = new Map();
    const see = (id, loc, name) => {
        if (id && loc && (!firstSeen.has(id) || locBefore(loc, firstSeen.get(id)))) firstSeen.set(id, loc);
        const k = name && abilityKey({name});
        if (k && loc && (!nameSeen.has(k) || locBefore(loc, nameSeen.get(k)))) nameSeen.set(k, loc);
    };
    for (const {row} of [...worldCensus, ...rows.census]) see(row.id, row.firstMention, row.label);

    // D6 ability dossier
    // Rows are visited in a fixed order (locator, file, id) so the same rows always give the same groups and the same first values.
    const ruleRows = powerRows(rows.rules);
    const groupOf = abilityGroups(ruleRows);
    const abilities = new Map(), resultKeys = new WeakMap(), named = new WeakSet();
    for (const {row, src} of ruleRows) {
        const g = groupOf.get(row.id);
        const a = abilities.get(g) || {id: row.id, ids: [], name: row.name, kind: row.kind, worldKind: row.worldKind || null, firstSeen: null, mentions: 0,
            costs: [], limits: [], results: [], consequences: [], counters: [], telegraph: [], rank: [], growth: [], acquire: [], sources: [], maybeSame: [], names: []};
        a.mentions++;
        // The entry is named after a row recorded under the group's own name, so "Stealth Skill" never heads a group keyed on another name.
        if (!named.has(a) && 'name:' + nameKey(row) === g) { a.name = row.name; a.kind = row.kind; a.worldKind = row.worldKind || null; named.add(a); }
        if (row.name && !a.names.includes(row.name)) a.names.push(row.name);
        if (!a.ids.includes(row.id)) a.ids.push(row.id);
        a.firstSeen = earliest([a.firstSeen, row.locator]);
        see(row.id, row.locator, row.name);
        // Every observation keeps its amount, unit, locator and file. Identical observations fold into one item with every sighting in `at`.
        const file = src.file;
        for (const c of list(row.costs)) keep(a.costs, {what: typeof c === 'string' ? c : text(c?.what) || (c?.amount != null ? 'Amount only' : ''), amount: c?.amount ?? null, unit: c?.unit ?? null, locator: c?.locator || row.locator || null, file});
        // Older rows hold limits as strings; some readers wrote objects. Keep the words either way, with the row locator when the limit has none.
        for (const l of list(row.limits)) keep(a.limits, typeof l === 'string' ? {what: l, locator: row.locator || null, file}
            : {what: l?.what || l?.text || l?.limit || JSON.stringify(l), locator: l?.locator || row.locator || null, file});
        for (const c of list(row.consequences)) keep(a.consequences, {what: `${c?.trigger}: ${c?.response}`, locator: c?.locator || row.locator || null, file});
        // A conditional outcome is neither an activation cost nor a guaranteed effect.
        for (const result of list(row.results)) {
            if (!result?.what) continue;
            // Search needs every distinct observation, including those past the summary cap.
            if (!resultKeys.has(a)) resultKeys.set(a, new Set());
            const seen = resultKeys.get(a);
            const entry = {when: result.when, what: result.what, label: result.label || row.label,
                locator: result.locator || row.locator, src};
            const key = JSON.stringify([entry.when, entry.what, entry.label, entry.locator, src.file]);
            if (!seen.has(key)) a.results.push(entry);
            seen.add(key);
        }
        const ab = row.ability;
        if (ab) {
            for (const l of list(ab.limitRows)) keep(a.limits, {what: text(l?.what), locator: l?.locator || ab.locator || row.locator || null, file});
            for (const c of list(ab.counters)) keep(a.counters, {what: typeof c === 'string' ? c : text(c?.what), locator: c?.locator || ab.locator || row.locator || null, file});
            if (ab.telegraph) keep(a.telegraph, {what: text(ab.telegraph), locator: ab.locator || row.locator || null, file});
            if (ab.rank) keep(a.rank, {what: text(ab.rank), locator: ab.locator || row.locator || null, file});
            if (ab.growth) keep(a.growth, {what: text(ab.growth), locator: ab.locator || row.locator || null, file});
        }
        if (row.acquire) keep(a.acquire, {what: ['teacher', 'prerequisites', 'time', 'practice', 'progressSign', 'failure', 'ceiling']
            .flatMap(k => row.acquire[k] ? [`${k}: ${[row.acquire[k]].flat().join(', ')}`] : []).join('; ') || 'learned', locator: row.acquire.locator || row.locator || null, file});
        if (!a.sources.some(x => x.file === src.file)) a.sources.push(src);
        abilities.set(g, a);
    }
    const abilityList = [...abilities.values()].sort((x, y) => locBefore(x.firstSeen, y.firstSeen) ? -1 : locBefore(y.firstSeen, x.firstSeen) ? 1 : x.id < y.id ? -1 : 1);
    // Entries that share a name once brackets are dropped stay separate; each lists the others so a reader can merge them by hand.
    const loose = Map.groupBy(abilityList, a => abilityKey(a));
    for (const a of abilityList) {
        a.differs = a.costs.length ? costDisagreements(a.costs) : [];
        a.maybeSame = (loose.get(abilityKey(a)) || []).filter(b => b !== a).map(b => ({id: b.id, name: b.name, firstSeen: b.firstSeen}));
    }

    // Fight anatomy with the cross-shard set-up join (D2 + stage 2)
    const fights = rows.fights.map(({row, src}) => {
        const refs = (row.deciderRefs || []).map(id => ({id, firstSeen: firstSeen.get(id) || nameSeen.get(abilityKey({name: String(id).split('.').pop().replace(/-/g, ' ')})) || null}));
        const earlier = refs.some(r => r.firstSeen && locBefore(r.firstSeen, row.locator));
        const setupAcrossBook = row.setup === 'shown-earlier-in-shard' ? 'in-shard' : earlier ? 'earlier-shard' : row.setup || 'unstated';
        return {id: row.id, sides: row.sides || [], stakes: row.stakes || null, decider: row.decider, deciderKind: row.deciderKind, refs, setup: row.setup,
            setupAcrossBook, reasoning: row.reasoning || null, outcome: row.outcome, cost: row.cost || null, exchanges: (row.exchanges || []).length, locator: row.locator, src};
    }).sort((x, y) => locBefore(x.locator, y.locator) ? -1 : 1);

    // D5 clue and payoff ledger: a payoff links to the earliest earlier clue or question sharing an `about` id (a candidate link, not a ruling).
    const clues = rows.clues.map(({row, src}) => ({what: row.what, kind: row.kind, about: row.about || [], by: row.by || null, resolves: row.resolves || null, locator: row.locator, src}))
        .sort((x, y) => locBefore(x.locator, y.locator) ? -1 : 1);
    const ledger = clues.filter(c => c.kind === 'payoff').map(p => {
        const setup = clues.find(c => ['clue', 'question'].includes(c.kind) && locBefore(c.locator, p.locator) && c.about.some(id => p.about.includes(id)));
        return {payoff: p.what, resolves: p.resolves, payoffAt: p.locator, setup: setup?.what || null, setupAt: setup?.locator || null};
    });
    const reasoning = clues.filter(c => ['hypothesis', 'test', 'correction'].includes(c.kind));

    // D4 threads (arcs come from thread spans)
    const threads = new Map();
    for (const {row, src} of [...rows.threads].sort((a, b) => locBefore(a.row.locator, b.row.locator) ? -1 : locBefore(b.row.locator, a.row.locator) ? 1 : cmpJson(a, b))) {
        const t = threads.get(row.id) || {id: row.id, what: row.what, who: new Set(), opened: null, last: null, closed: null, steps: 0, sources: []};
        t.steps++;
        for (const w of row.who || []) t.who.add(w);
        if (row.status === 'opened' || !t.opened) t.opened = earliest([t.opened, row.locator]);
        if (!t.last || locBefore(t.last, row.locator)) t.last = row.locator;
        if (row.status === 'closed') t.closed = row.locator;
        push(t.sources, src, x => x.file);
        threads.set(row.id, t);
    }
    const threadList = [...threads.values()].map(t => ({...t, who: [...t.who]})).sort((x, y) => locBefore(x.opened, y.opened) ? -1 : 1);

    // D7 scope ladder, per shard: story layers where the story pass read that shard, census organizations and deities by first mention elsewhere (marked).
    const shardOf = src => src.prefix.replace(/(v1[67](ab[lt])?|L)$/, '');
    // Only shards whose story read listed layers replace census; a story read with no layer rows keeps that shard's census fallback.
    const storyShards = new Set(rows.layers.map(({src}) => shardOf(src)));
    let layers = rows.layers.map(({row, src}) => ({what: row.what, scale: row.scale, via: row.via, gloss: row.gloss, locator: row.locator, src, from: 'story'}));
    const seen = new Map();
    for (const {row, src} of rows.census) if (!storyShards.has(shardOf(src)) && LAYER_KINDS.has(row.kind) && row.firstMention && (!seen.has(row.id) || locBefore(row.firstMention, seen.get(row.id).locator)))
        seen.set(row.id, {what: row.label, scale: null, via: row.claimant || null, gloss: row.kind, locator: row.firstMention, src, from: 'census-fallback'});
    const storyNames = new Set(layers.map(l => String(l.what).toLowerCase()));
    layers = [...layers, ...[...seen.values()].filter(l => !storyNames.has(String(l.what).toLowerCase()))];
    layers.sort((x, y) => locBefore(x.locator, y.locator) ? -1 : 1);

    // D8 lens counts (reader counts; recall unmeasured)
    const ratio = (n, d) => d ? Math.round(100 * n / d) : null;
    const lenses = {
        note: 'Counts of what readers recorded. Recall is unmeasured, so a low number can mean a thin read, not a weak book.',
        abilities: abilityList.length,
        abilitiesWithCostPct: ratio(abilityList.filter(a => a.costs.length).length, abilityList.length),
        abilitiesWithLimitPct: ratio(abilityList.filter(a => a.limits.length).length, abilityList.length),
        abilitiesWithCounterPct: ratio(abilityList.filter(a => a.counters.length).length, abilityList.length),
        fights: fights.length,
        fightsSetUpPct: ratio(fights.filter(f => ['in-shard', 'earlier-shard'].includes(f.setupAcrossBook)).length, fights.length),
        fightRefsResolvedPct: ratio(fights.flatMap(f => f.refs).filter(r => r.firstSeen).length, fights.flatMap(f => f.refs).length),
        fightsWithReasoningPct: ratio(fights.filter(f => f.reasoning).length, fights.length),
        payoffs: ledger.length, payoffsLinkedPct: ratio(ledger.filter(l => l.setupAt).length, ledger.length),
        reasoningSteps: reasoning.length,
        threads: threadList.length, threadsClosed: threadList.filter(t => t.closed).length,
        layers: layers.length, layersViaPersonPct: ratio(layers.filter(l => l.via && l.via !== 'narration').length, layers.length),
    };
    const profile = readingProfile(book.world, {type: book.type});
    return {schema: DOSSIER_SCHEMA, key: book.key, world: book.world, title: book.title || null, profile: {id: profile.id, label: profile.label},
        coverage, lenses, abilities: abilityList, fights, ledger, reasoning, clues: clues.filter(c => c.kind !== 'payoff'), threads: threadList, layers};
}

/** The book's rows plus the census of every other registry book in its world (for first sightings across books). */
export function readDossier(book, {registry = join(root, REGISTRY), ...options} = {}) {
    const loaded = loadRows(book, options);
    const others = JSON.parse(readFileSync(registry, 'utf8')).books.filter(b => b.world === book.world && b.key !== book.key);
    const worldCensus = others.flatMap(b => { try { return loadRows(b).rows.census; } catch { return []; } });
    return buildDossier(book, {...loaded, worldCensus});
}

// ---- change tracking: what a book's dossier gained since the previous different snapshot ----
export const historyDir = () => process.env.ATLAS_DOSSIER_HISTORY || join(root, 'work/atlas-dossier-history');
const snapshotOf = d => ({coverage: d.coverage, lenses: d.lenses, abilities: d.abilities.map(a => a.id), layers: d.layers.map(l => l.what),
    threads: d.threads.map(t => t.id), fights: d.fights.map(f => f.id)});
const digest = snap => createHash('sha256').update(JSON.stringify(snap)).digest('hex').slice(0, 16);

/** Append a snapshot when the dossier changed, then return `changes` against the previous different snapshot (null on the first read). */
export function recordHistory(d, {dir = historyDir(), now = new Date()} = {}) {
    const snap = snapshotOf(d), hash = digest(snap), path = join(dir, `${d.key}.jsonl`);
    const history = existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
    if (history.at(-1)?.hash !== hash) {
        mkdirSync(dir, {recursive: true});
        appendFileSync(path, JSON.stringify({hash, at: now.toISOString(), ...snap}) + '\n');
        history.push({hash, at: now.toISOString(), ...snap});
    }
    const current = history.at(-1), previous = [...history].reverse().find(h => h.hash !== current.hash);
    return diffSnapshots(previous, current, history.length);
}

/** Pure: what `current` adds over `previous`, and how each numeric lens moved. */
export function diffSnapshots(previous, current, snapshots = 1) {
    if (!previous) return {since: null, snapshots, added: null, lensDelta: null};
    const added = Object.fromEntries(['abilities', 'layers', 'threads', 'fights'].map(k => [k, current[k].filter(x => !new Set(previous[k]).has(x))]));
    const lensDelta = Object.fromEntries(Object.entries(current.lenses).filter(([, v]) => typeof v === 'number')
        .map(([k, v]) => [k, v - (typeof previous.lenses[k] === 'number' ? previous.lenses[k] : 0)]).filter(([, v]) => v));
    return {since: previous.at, snapshots, added, lensDelta, shardsDelta: current.coverage.shards - previous.coverage.shards,
        story: current.coverage.story - previous.coverage.story, rules17: current.coverage.rules17 - previous.coverage.rules17};
}

export function registryBook(key, {registry = join(root, REGISTRY)} = {}) {
    return JSON.parse(readFileSync(registry, 'utf8')).books.find(b => b.key === key) || null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const a = process.argv.slice(2), flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
    const book = registryBook(flag('--key'));
    if (!book) throw new Error('usage: --key <registry key> [--out file]');
    const d = readDossier(book);
    if (a.includes('--record')) d.changes = recordHistory(d);
    const text = JSON.stringify(d, null, 1);
    if (flag('--out')) writeFileSync(flag('--out'), text + '\n');
    else console.log(JSON.stringify({key: d.key, profile: d.profile.id, coverage: d.coverage, lenses: d.lenses}, null, 1));
}
