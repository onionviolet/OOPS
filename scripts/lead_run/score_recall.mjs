// Recall against a reference set (READER_REDESIGN_PROPOSAL D9, 2026-12-11). Precision has been sampled before; recall never was, so a model
// or schema choice could not tell a thin read from a thin book. A reference lists what a careful reader would record for one shard and pass;
// each item names the strings (English name, Chinese name, alias) any of which in a row counts as found. A reference written by a person is
// `madeBy: "human"` (gold); one drafted by a model is `madeBy: "model"` and is a reference, not gold, until a person checks it.
//   node scripts/lead_run/score_recall.mjs --ref docs/research/reader-gold/<file>.json --dir <private reader dir> --lanes lotm2c010,lotm2c010abt,lotm2c010abl [--show]
// Reference format (reader-reference/1):
//   {"schema":"reader-reference/1","key":"lotm2","prefix":"lotm2c010","pass":"rules","kinds":["rules","rules_other"],"madeBy":"human","note":"...",
//    "items":[{"id":"spirit-vision","match":["spirit vision","灵视"],"facets":{"limit":["fog"],"cost":["spirituality"]}}]}
// `facets` are optional: for a found item, each facet counts as found when one of its strings appears in a row that also matches the item.
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const readJsonl = path => existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }) : null;
const norm = s => String(s).toLowerCase().normalize('NFKC');

/** Pure scoring of one lane's rows (any JSON objects) against a reference. */
export function scoreRows(reference, rows) {
    const texts = rows.map(r => norm(JSON.stringify(r)));
    const items = reference.items.map(item => {
        const keys = item.match.map(norm), hits = texts.filter(t => keys.some(k => t.includes(k)));
        const facets = Object.fromEntries(Object.entries(item.facets || {}).map(([name, words]) =>
            [name, hits.some(t => words.map(norm).some(w => t.includes(w)))]));
        // `evidence`: the first matching row, cut short, so a person can check that a hit is the right thing and not a loose string match.
        const first = rows[texts.findIndex(t => keys.some(k => t.includes(k)))];
        return {id: item.id, found: hits.length > 0, rows: hits.length, facets, evidence: first ? String(first.name || first.what || first.id || '').slice(0, 80) : null};
    });
    const found = items.filter(i => i.found).length;
    const facetTotal = items.flatMap(i => Object.values(i.facets)).length;
    const facetFound = items.flatMap(i => Object.values(i.facets)).filter(Boolean).length;
    return {recall: items.length ? found / items.length : null, found, total: items.length,
        facetRecall: facetTotal ? facetFound / facetTotal : null, rows: rows.length, missed: items.filter(i => !i.found).map(i => i.id), items};
}

/** Rows for one lane: every requested kind file, `<lane>_<kind>.jsonl`, or `<lane>m_<kind>.jsonl` for census and scenes. */
export function laneRows(dir, lane, kinds) {
    let any = false;
    const rows = kinds.flatMap(kind => {
        const got = readJsonl(join(dir, `${lane}_${kind}.jsonl`)) ?? readJsonl(join(dir, `${lane}m_${kind}.jsonl`));
        if (got) any = true;
        return got || [];
    });
    return any ? rows : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const a = process.argv.slice(2), flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
    const reference = JSON.parse(readFileSync(flag('--ref'), 'utf8'));
    if (reference.schema !== 'reader-reference/1') throw new Error('reference schema must be reader-reference/1');
    const kinds = reference.kinds || [reference.pass];
    const lanes = (flag('--lanes') || reference.prefix).split(',');
    const result = {reference: flag('--ref'), madeBy: reference.madeBy, gold: reference.madeBy === 'human', pass: reference.pass, lanes: {}};
    for (const lane of lanes) {
        const rows = laneRows(flag('--dir'), lane, kinds);
        result.lanes[lane] = rows ? (({items, ...rest}) => a.includes('--show') ? {...rest, hits: items.filter(i => i.found).map(i => `${i.id}: ${i.evidence}`)} : rest)(scoreRows(reference, rows)) : {missing: true};
    }
    console.log(JSON.stringify(result, null, 1));
}
