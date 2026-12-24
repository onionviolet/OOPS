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
    if (source.kind==='layer') {
        if(row.schema!=='reading-layer/1'||row.scope!=='author'||row.book!==source.key||
            row.lens!==source.pass||row.phase!==source.lane||!text(row.evidence)||!text(row.id)||
            !Array.isArray(row.anchors)||!row.anchors.length||row.anchors.length>2||
            !row.anchors.every(a=>publicLifeRow(a)&&/^\d+$/.test(a.chapter)&&/^\d+$/.test(a.paragraph)))return [];
        const anchors=row.anchors.map(a=>'c'+a.chapter+'p'+a.paragraph);
        if(source.lane==='trial'){
            if(!text(row.prior).startsWith('aw5-'+source.key+'-')||!/^([0-9a-f]{64})$/.test(row.priorSha)||
                anchors.length!==2||anchors[0]===anchors[1]||!text(row.trial)||!text(row.rival))return [];
            source={...source,prior:row.prior,priorSha:row.priorSha};
        }
        if(source.lane==='forecast'){
            if(row.lens!=='structure'||!['setup','open','promise','misdirection'].includes(row.kind)||
                !row.id.startsWith('aw5-'+source.key+'-forecast-')||!text(row.rival)||
                row.anchors.some(a=>a.chapter!==row.anchors[0].chapter))return [];
        }
        if(source.lane==='arc'&&row.origins){
            if(!Array.isArray(row.origins)||row.origins.length!==2||!row.origins.every(id=>typeof id==='string'&&id.startsWith('aw5-'+source.key+'-'))||
                row.anchors.length!==2||Number(row.anchors[0].chapter)>=Number(row.anchors[1].chapter))return [];
            source={...source,origins:row.origins};
        }
        if(source.lane==='checked'){
            const change=row.amendment,hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
            if(!change||!publicLifeRow(change)||!text(change.by)||!text(change.origin)||!hex(change.prior)||!hex(row.sourceHash)||
                !text(change.batchId)||row.id!=='checked-'+change.origin||!change.origin.startsWith('aw5-'+source.key+'-'))return [];
            source={...source,reviewer:text(change.by),original:text(change.origin),prior:change.prior};
        }
        if(source.lane==='channel'){
            const c=row.channels,hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
            if(source.pass!=='relationships'||!hex(row.sourceHash)||!publicLifeRow(c)||!text(c.by)||
                !text(c.from)||!text(c.to)||!text(row.knower)||!text(row.rival)||!text(row.reading)||row.trial!==''||
                anchors.length!==2||anchors[0]===anchors[1]||row.id!=='channel-'+source.key+'-'+anchors.join('-')||
                !Array.isArray(c.inputs)||c.inputs.length!==2||!c.inputs.every(r=>publicLifeRow(r)&&text(r.id)&&text(r.batchId)&&hex(r.sha))||
                ['batchId','id','sha'].some(k=>c.inputs[0][k]===c.inputs[1][k]))return [];
            source={...source,reviewer:text(c.by),channel:text(c.from)+' → '+text(c.to)};
        }
        if(source.lane==='echo'&&(anchors.length!==2||row.anchors[0].chapter===row.anchors[1].chapter||!text(row.rival)))return [];
        if(row.first!==anchors[0]||(row.second||'')!==(anchors[1]||''))return [];
        return [{...source,index:0,subject:text(row.id),name:text(row.subject),field:text(row.kind),
            words:text(row.evidence),locator:anchors.join(' → '),
            label:row.kind==='apparent-conflict'?'U':label(({shown:'S',reported:'T',inferred:'I'})[row.status]),
            analysis:{reading:text(row.reading),rival:text(row.rival),knower:text(row.knower),trial:text(row.trial)}}];
    }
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
        // Append new projections so saved file/line/index references still select the same observation.
        for (const step of list(row.steps)) {
            if (step.locator && text(step.verb)) add('Action',step,[describe(text(step.actor)),text(step.verb)].filter(Boolean).join(' · '));
        }
        for (const a of list(row.anchors)) {
            if (Number.isFinite(a.value)) add('Amount',a,[text(a.fact),a.value,text(a.unit)].join(' '));
        }
        for (const m of list(row.motives)) add('Motive',m,m.tag);
        break;
    case 'fights':
        // This pass also covers negotiations and games. Its first observation keeps its original key.
        add('fights',row,row.what || row.decider || row.clue || row.gloss);
        add('Stakes',row,row.stakes);
        for (const exchange of list(row.exchanges)) {
            const move=[describe(text(exchange.by)),text(exchange.move)].filter(Boolean).join(' · ');
            if (text(exchange.move)) add('Exchange',exchange,[move,text(exchange.answer)].filter(Boolean).join(' → '));
        }
        add('Reasoning',row,row.reasoning);
        add('Outcome',row,row.outcome);
        add('Cost',row,row.cost);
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
export function filesFor(key, names, prefixes) {
    const files = new Set(names), chosen = [];
    for (const name of names.sort()) {
        if (!name.startsWith(key+'c')) continue;
        const layer=/^(.*?c\d{3,})v18_(first|window|review|arc|forecast|trial|echo|checked|channel)_(decisions|relationships|structure|craft|continuity)\.jsonl$/.exec(name);
        if (layer) {
            const [,prefix,lane,pass]=layer;
            if (/^\d+$/.test(prefix.slice(key.length+1)) && (!prefixes||prefixes.has(prefix)) &&
                !files.has(name.replace(/\.jsonl$/,'.partial')))chosen.push({key,file:name,prefix,pass,kind:'layer',lane});
            continue;
        }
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

async function readBook(book, prefixes, names, layersOnly=false) {
    const dir = readerDirectory(book);
    const files = filesFor(book.key,names,prefixes).filter(f=>!layersOnly||f.kind==='layer');
    const hidden = new Set(), entries = [];
    const audits=new Set(names.filter(n=>n.includes('.audit-')));
    let skipped = 0;
    for (const source of files) {
        let body;
        try { body = await readFile(join(dir,source.file),'utf8'); }
        catch { skipped++; continue; }
        const revision = hash(body);
        // A review mark belongs to exactly one immutable response, never to a later edition.
        const audit=source.file+'.audit-'+revision+'.json';
        let flagged;
        if(source.kind==='layer'&&audits.has(audit)){
            try{
                const ids=JSON.parse(await readFile(join(dir,audit),'utf8'));
                if(!Array.isArray(ids)||!ids.every(x=>typeof x==='string'))throw Error('Invalid audit');
                flagged=new Set(ids);
            }catch{skipped++;continue;}
        }
        const lines = body.split('\n');
        for (const [i,line] of lines.entries()) {
            if (!line.trim()) continue;
            let row;
            try { row = JSON.parse(line); } catch { skipped++; continue; }
            if (!publicLifeRow(row)) { if (row) hidden.add(row.id || row.beat); continue; }
            for (const r of observations(row,{...source,world:book.world,revision,line:i+1})) {
                if (list(row.about).some(x => typeof x !== 'string')) continue;
                if(flagged?.has(r.subject)){
                    r.label='U';
                    r.checkChapter=true;
                }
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

// New batch files and partial markers invalidate a search. Find also rechecks in-place edits.
const cache = new Map();
// The search is already scoped to one edition. An anchor match offers a comparison, never a causal claim.
function atParagraph(row,anchor) {
    if(row.kind==='layer')return row.locator.split(' → ').includes(anchor);
    const m=/(?:^|\s)(?:c(\d+)|第(\d+)章)\s+p(\d+)$/.exec(row.locator);
    return !!m && 'c'+Number(m[1]||m[2])+'p'+Number(m[3])===anchor;
}
// One example per world keeps a long series from filling the first page.
// Ignore private trial ideas and hypotheses as matches for an event in the text.
async function acrossBooks(registry,params) {
    const pass=params.get('pass');
    const tokens=(params.get('q')||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const world=params.get('world');
    const start=Math.max(0,Number.parseInt(params.get('start'),10)||0);
    const selected=world?registry.filter(b=>b.world===world):registry;
    const byWorld=new Map(),directories=new Map(),page=[];
    let books=0,skipped=0,total=0;
    async function bookRows(book) {
        const dir=readerDirectory(book);
        if(!directories.has(dir))directories.set(dir,readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;}));
        const names=await directories.get(dir);
        return readBook(book,null,names.filter(n=>n.startsWith(book.key+'c')&&n.includes('v18_')),true);
    }
    for(let i=0;i<selected.length;i+=4) {
        const group=await Promise.all(selected.slice(i,i+4).map(bookRows));
        for(const data of group) {
            skipped+=data.skipped;
            if(data.rows.length)books++;
            for(const row of data.rows) {
                if(pass&&row.pass!==pass)continue;
                const evidence=row.words.toLowerCase();
                if(!tokens.every(t=>evidence.includes(t)))continue;
                total++;
                if(world){
                    if(total>start&&page.length<30)page.push({row});
                    continue;
                }
                const hit=byWorld.get(row.world)||{count:0};
                hit.count++;
                // Prefer a shown example. A reported claim still carries its label.
                if(!hit.row||hit.row.checkChapter&&!row.checkChapter||hit.row.label!=='S'&&row.label==='S')hit.row=row;
                byWorld.set(row.world,hit);
            }
        }
    }
    return {books,total,skipped,worlds:world?page:[...byWorld.values()]};
}

// Only the receipt totals for this edition cross the local authoring boundary.
export function editionProgress(snapshot,book) {
    const item=snapshot?.books?.[book.key];
    if(snapshot?.schema!=='atlas-reading-coverage/1'||!item||item.world!==book.world||
        typeof snapshot.at!=='string'||!Number.isFinite(Date.parse(snapshot.at)))return null;
    const {planned,sent,returned,empty,held}=item;
    if(![planned,sent,returned,empty,held].every(n=>Number.isSafeInteger(n)&&n>=0)||
        planned<sent||sent<returned||returned<empty)return null;
    return {at:new Date(snapshot.at).toISOString(),planned,sent,returned,empty,held};
}

// A pinned adaptation is a dated comparison. Checking its inputs again
// does not make a new game build or turn an author note into a playtest.
export function useStatus({sources,receipt,consumers}){
    if(!sources)return 'Recheck the readings';
    if(!receipt)return 'Play record missing or changed';
    if(!consumers)return 'Game code changed · replay needed';
    return 'Dated playtest · matched files';
}
async function readingUses(registry){
    const root=new URL('../../',import.meta.url);
    async function matches(path,sha){
        if(!/^(?:src|docs\/representations\/evidence)\/[a-zA-Z0-9_./-]+$/.test(path)||path.includes('..'))return false;
        try{return hash(await readFile(new URL(path,root)))===sha;}catch{return false;}
    }
    const pins=JSON.parse(await readFile(new URL('docs/representations/evidence/atlas-reading-uses-2026-12-13.json',root),'utf8'));
    return Promise.all(pins.map(async pin=>{
        const {study,life,change,build}=pin;
        const checks=await Promise.all(pin.sources.map(async s=>{
            const params=new URLSearchParams({book:s.book,shard:s.prefix,pass:s.pass,locator:s.locator,refresh:'1'});
            const data=await canvasReadings(registry,params);
            const rows=data?.rows.filter(r=>r.kind==='layer'&&r.lane===s.lane)||[];
            return rows.length===1&&!rows[0].checkChapter&&rows[0].subject===s.subject&&rows[0].revision===s.revision;
        }));
        const sources=checks.length===2&&checks.every(Boolean);
        const receipt=await matches(pin.receipt,pin.sha);
        const consumers=pin.consumers.length>0&&(await Promise.all(pin.consumers.map(c=>matches(c.path,c.sha)))).every(Boolean);
        const port=process.env.ATLAS_LIBRARY_PORT;
        const preview=life==='harry-library'&&receipt&&consumers&&/^[1-9]\d{3,4}$/.test(port)&&+port>=1024&&+port<=65535?
            'http://127.0.0.1:'+port+'/library.html':null;
        return {study,life,change,build,preview,matched:sources&&receipt&&consumers,
            status:useStatus({sources,receipt,consumers}),sources:pin.sources.map(({book,pass,revision,subject})=>({book,pass,revision,subject}))};
    }));
}
export async function canvasReadings(registry, params) {
    if(params.has('uses')){
        try{return {entries:await readingUses(registry)};}catch{return {entries:null};}
    }
    if(params.has('usage')){
        let snapshot;
        try {snapshot=JSON.parse(await readFile(new URL('../../.local/atlas-reading-coverage.json',import.meta.url),'utf8'));}
        catch {return {books:[],at:null};}
        const books=registry.flatMap(b=>{
            const info=editionProgress(snapshot,b);
            return info?[{key:b.key,world:b.world,...info}]:[];
        });
        return {books,at:books[0]?.at||null};
    }
    if(params.get('across')==='1')return acrossBooks(registry,params);
    const key = params.get('book');
    if (!key) return {books:registry.map(({key,world})=>({key,world}))};
    const book = registry.find(b => b.key === key);
    if (!book) return null;
    if (params.has('batch')) {
        const entry=readBatches(registry.map(b=>b.key)).find(b=>b.key===key);
        const stages=localBatchStages(entry);
        try {
            const path=new URL('../../.local/atlas-reading-coverage.json',import.meta.url);
            const wave=editionProgress(JSON.parse(await readFile(path,'utf8')),book);
            if(wave)return {...stages,wave};
        } catch { /* Available only alongside a local receipt review. */ }
        return stages;
    }
    const prefixes = params.getAll('shard');
    const dir = readerDirectory(book), id = dir+'/'+key;
    const names = await readdir(dir).catch(e => { if (e.code === 'ENOENT') return []; throw e; });
    const inventory = names.filter(n=>n.startsWith(key+'c') && (/\.(jsonl|partial)$/.test(n)||n.includes('.audit-'))).sort().join('\n');
    if (params.has('refresh')) cache.delete(id);
    const cached = cache.get(id);
    let data = cached?.inventory === inventory ? cached.data : null;
    if (!data) {
        cache.delete(id);
        data = await readBook(book,prefixes.length ? new Set(prefixes) : null,names);
        if (!prefixes.length) {
            if (cache.size >= 2) cache.delete(cache.keys().next().value);
            cache.set(id,{inventory,data});
        }
    }
    const tokens = (params.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean);
    const pass = params.get('pass');
    const subject=params.get('subject'),locator=params.get('locator');
    const anchor=params.get('anchor');
    const layers={};
    for(const r of data.rows)if(r.kind==='layer')layers[r.pass]=(layers[r.pass]||0)+1;
    const lane=params.get('lane');
    const matches = data.rows.filter(r => (!lane||r.lane===lane) && (!subject || subject===r.subject) && (!locator || locator===r.locator) && (!prefixes.length || prefixes.includes(r.prefix)) &&
        (!anchor || atParagraph(r,anchor)) &&
        (!pass || pass === r.pass) && (!tokens.length || tokens.every(t =>
            [r.subject,r.name,r.locator,r.field,r.words,r.file,...Object.values(r.analysis||{})].join(' ').toLowerCase().includes(t))));
    const start = Math.max(0,Number.parseInt(params.get('start'),10)||0);
    return {files:data.files,skipped:data.skipped,layers,observations:data.rows.length,total:matches.length,
        rows:prefixes.length ? matches : matches.slice(start,start+30)};
}
