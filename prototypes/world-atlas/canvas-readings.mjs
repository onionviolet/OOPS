// Local authoring evidence. Read retained paraphrases by registry key, never request files or source text.
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readBatches} from './batch-status.mjs';
import {readerDirectory} from './reader-directory.mjs';
import {publicLifeRow} from './texture-life.mjs';

const kinds = {
    scenes:'scenes', people:'people', rules:'rules', texture_other:'texture', rules_other:'rules',
    people_other:'people', story_other:'story', clues:'story', threads:'story', fights:'story', layers:'story',
};
const list = x => Array.isArray(x) ? x.filter(publicLifeRow) : [];
const text = x => typeof x === 'string' ? x.trim().slice(0, 480) : '';
const hash = x => createHash('sha256').update(x).digest('hex');
const label = x => ['S','T','I','U'].includes(x) ? x : 'U';
const describe = id => id.split('.').at(-1).replaceAll('-', ' ');

export function observations(row, source) {
    if (!publicLifeRow(row)) return [];
    const subject = text(row.beat || row.id || row.about?.[0]);
    const name = text(row.name || row.place) || describe(subject);
    const rows = [];
    function add(field, detail, words, title = name, fallback = row.locator) {
        if (!publicLifeRow(detail) || !text(words)) return;
        const locator = text(detail.locator || fallback);
        rows.push({...source, subject, name:title, field, words:text(words), locator,
            label:label(detail.label || row.label), index:rows.length});
    }
    switch (source.kind) {
    case 'scenes':
        for (const c of list(row.choices)) {
            add('Choice', c, c.taken);
            for (const alternative of list(c.options)) {
                if (alternative !== c.taken) add('Alternative', {...c,label:'U'}, alternative);
            }
        }
        for (const o of list(row.options)) add(o.taken === true ? 'Taken' : o.taken === false ? 'Untaken' : 'Option', o, o.action);
        for (const o of list(row.outcomes)) add('Outcome', o, [text(o.fact),text(o.value)].filter(Boolean).join(' · '));
        for (const k of list(row.knowledge)) add('Knowledge', k, k.fact);
        break;
    case 'people':
        for (const r of list(row.reacts)) add('Reaction', r, [text(r.to),text(r.response)].filter(Boolean).join(' → '));
        for (const k of list(row.knows)) add('Knowledge', k, k.fact);
        for (const r of list(row.relations)) add('Relationship',r,[describe(text(r.with)),text(r.kind),text(r.attitude),text(r.basis)].filter(Boolean).join(' · '));
        break;
    case 'rules':
        for (const s of list(row.steps)) add('Step',s,s.what);
        for (const r of list(row.results)) add('Result',r,r.what);
        for (const c of list(row.costs)) add('Cost', c,[text(c.what),Number.isFinite(c.amount) ? c.amount : '',text(c.unit)].join(' '));
        if (publicLifeRow(row.ability)) {
            for (const l of list(row.ability.limitRows)) add('Limit', l,l.what);
            for (const c of list(row.ability.counters)) add('Counter',c,c.what);
        }
        break;
    default:
        add(source.kind.endsWith('_other') ? 'Note' : source.kind, row, row.what || row.decider || row.clue || row.gloss);
    }
    return rows;
}

// Only qualified, non-partial files. Preserve competing lanes instead of merging on a power's name.
function filesFor(key, names, prefixes) {
    const files = new Set(names), chosen = [];
    for (const name of names.sort()) {
        if (!name.startsWith(key+'c')) continue;
        const m = /^(.*?c\d{3,})(v17ab[lt]|v17|v16|L)?(m?)_([a-z_]+)\.jsonl$/.exec(name);
        if (!m || !Object.hasOwn(kinds,m[4]) || !m[1].startsWith(key+'c') ||
            !/^\d+$/.test(m[1].slice(key.length+1)) || (prefixes && !prefixes.has(m[1]))) continue;
        const [,prefix,lane='',migrated,kind] = m;
        const pass = kinds[kind];
        if ((kind === 'scenes') !== !!migrated || files.has(prefix+lane+'_'+pass+'.partial') ||
            (pass === 'scenes' && files.has(prefix+lane+'_full.partial'))) continue;
        chosen.push({key,file:name,prefix,pass,kind,lane:lane || 'standard'});
    }
    return chosen;
}

async function readBook(book, prefixes) {
    const dir = readerDirectory(book);
    const names = await readdir(dir).catch(e => { if (e.code === 'ENOENT') return []; throw e; });
    const files = filesFor(book.key,names,prefixes);
    const hidden = new Set(), entries = [];
    let skipped = 0;
    for (const source of files) {
        let body;
        try { body = await readFile(join(dir,source.file),'utf8'); }
        catch { skipped++; continue; }
        const revision = hash(body);
        const lines = body.split('\n');
        for (const [i,line] of lines.entries()) {
            if (!line.trim()) continue;
            let row;
            try { row = JSON.parse(line); } catch { skipped++; continue; }
            if (!publicLifeRow(row)) { if (row) hidden.add(row.id || row.beat); continue; }
            for (const r of observations(row,{...source,world:book.world,revision,line:i+1})) {
                if (list(row.about).some(x => typeof x !== 'string')) continue;
                entries.push({r,refs:row.about});
            }
        }
    }
    return {files:files.length,skipped,rows:entries.filter(({r,refs})=>!hidden.has(r.subject) &&
        !list(refs).some(id => hidden.has(id))).map(e=>e.r)};
}

// Use the entire registry to resolve overlapping book keys. These counts are
// disjoint local file states. They do not measure accepted observations.
export function localBatchStages(batch) {
    const {plans,submitted,collected}=batch;
    return {planned:plans-submitted,receipt:submitted-collected,summary:collected};
}

// Keep two recent searches in memory. A deliberate refresh checks file contents again.
const cache = new Map();
export async function canvasReadings(registry, params) {
    const key = params.get('book');
    if (!key) return {books:registry.map(({key,world})=>({key,world}))};
    const book = registry.find(b => b.key === key);
    if (!book) return null;
    if (params.has('batch')) {
        const entry=readBatches(registry.map(b=>b.key)).find(b=>b.key===key);
        return localBatchStages(entry);
    }
    const prefixes = params.getAll('shard');
    const id = readerDirectory(book)+'/'+key;
    if (params.has('refresh')) cache.delete(id);
    let data = cache.get(id);
    if (!data) {
        data = await readBook(book,prefixes.length ? new Set(prefixes) : null);
        if (!prefixes.length) {
            if (cache.size >= 2) cache.delete(cache.keys().next().value);
            cache.set(id,data);
        }
    }
    const tokens = (params.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean);
    const pass = params.get('pass');
    const subject=params.get('subject'),locator=params.get('locator');
    const matches = data.rows.filter(r => (!subject || subject===r.subject) && (!locator || locator===r.locator) && (!prefixes.length || prefixes.includes(r.prefix)) &&
        (!pass || pass === r.pass) && (!tokens.length || tokens.every(t =>
            [r.subject,r.name,r.locator,r.field,r.words,r.file].join(' ').toLowerCase().includes(t))));
    const start = Math.max(0,Number.parseInt(params.get('start'),10)||0);
    return {files:data.files,skipped:data.skipped,observations:data.rows.length,total:matches.length,
        rows:prefixes.length ? matches : matches.slice(start,start+30)};
}
