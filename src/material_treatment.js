// Original hide preparation routes. The treatment is a process-derived lot fact;
// later recipes read it, so the same pelt stock can become different products.
// Pure: callers supply inventory counts, skill and played clock.
import {readItemKey} from './inventory_key.js';
import {planProcessedMaterial, readMaterialLineage} from './material_lineage.js';
import {nativeMaterialFor} from './native_material_catalogue.js';

export const HIDE_TREATMENTS = Object.freeze({
    smoked: {label: 'Smoke three pelts over a slow fire', supply: 'Rough wood log', requires: null,
        note: 'Smoke sets the fur: processed rat pelts gain 10 quality; dehaired leather loses 5.',
        shift: {'Processed rat pelt': 10, 'Piece of wolf rat leather': -5}},
    oiled: {label: 'Dress three pelts with lamp oil', supply: 'Lamp oil', requires: {skill: 'Crafting', level: 5},
        note: 'Oil loosens hair and softens the hide: wolf rat leather gains 10 quality; fur pelts lose 10.',
        shift: {'Piece of wolf rat leather': 10, 'Processed rat pelt': -10}},
});
export const HIDE_BATCH = 3;
const idOf = key => typeof key !== 'string' ? null : key.startsWith('{') ? readItemKey(key)?.id ?? null : key;
export const treatmentOf = key => readMaterialLineage(key)?.facts.treatment ?? null;

// A3 proposal (2026-12-13): a batch may mix grades of one species from one world.
// It is only as good as its weakest piece: lowest quality, worst completeness.
// Every parent stays in the lineage. The earlier rule demanded three identical
// pelts, which separate harvests almost never produce.
const WORST = ['whole', 'damaged', 'scraps'];
const peltSpecies = key => {const id = idOf(key); return nativeMaterialFor(id)?.tags.includes('pelt') ? id : null;};
const condition = row => WORST.indexOf(row.completeness ?? 'whole');
const grade = row => row.quality ?? 60;

// The last piece needed sets the batch floor. Count stacks without expanding them.
function batchThreshold(rows, compare) {
    let needed = HIDE_BATCH;
    for (const row of rows.sort(compare)) {
        needed -= row.available;
        if (needed <= 0) return row;
    }
}

function batchCandidates(rows) {
    // Keep the best attainable condition, then maximize the minimum grade.
    // Use the least valuable pieces that achieve both so better ones stay available.
    const limit = batchThreshold(rows, (a, b) => condition(a) - condition(b));
    if (!limit) return [];
    const pool = rows.filter(row => condition(row) <= condition(limit));
    const floor = batchThreshold(pool, (a, b) => grade(b) - grade(a));
    return pool.filter(row => grade(row) >= grade(floor))
        .sort((a, b) => grade(a) - grade(b) || condition(b) - condition(a) || a.item_key.localeCompare(b.item_key));
}

function hideBatch(inventory) {
    const groups = new Map();
    for (const [item_key, available] of Object.entries(inventory)) {
        const species = peltSpecies(item_key);
        if (available < 1 || !species || treatmentOf(item_key)) continue;
        const item = item_key.startsWith('{') ? readItemKey(item_key) : {};
        const facts = readMaterialLineage(item_key)?.facts ?? item;
        const group = JSON.stringify([species, facts.origin_world ?? null]);
        const rows = groups.get(group) ?? [];
        rows.push({item_key, available, quality: facts.quality ?? null, completeness: facts.completeness ?? null});
        groups.set(group, rows);
    }
    for (const rows of groups.values()) {
        const suitable = batchCandidates(rows);
        const inputs = []; let left = HIDE_BATCH;
        for (const row of suitable) {
            if (!left) break;
            const count = Math.min(row.available, left);
            inputs.push({...row, count}); left -= count;
        }
        if (left) continue;
        // Keep parent ordering stable for lineage, summaries and quote equality.
        inputs.sort((a, b) => condition(a) - condition(b) || grade(b) - grade(a) || a.item_key.localeCompare(b.item_key));
        const quality = inputs.some(r => r.quality != null) ? Math.min(...inputs.map(grade)) : undefined;
        const completeness = inputs.some(r => r.completeness) ? WORST[Math.max(...inputs.map(r => WORST.indexOf(r.completeness ?? 'whole')))] : undefined;
        return {species: peltSpecies(inputs[0].item_key), quality, completeness, inputs: inputs.map(({item_key, count}) => ({item_key, count}))};
    }
    return null;
}

export function quoteHideTreatment({treatmentId, inventory, skillLevel, clock, world}) {
    const t = HIDE_TREATMENTS[treatmentId];
    if (!t) return {eligible: false, reason: 'Choose a supported hide preparation.'};
    if (t.requires && !(skillLevel >= t.requires.level)) {
        const skill=t.requires.skill==='Crafting'?'Tinkering':t.requires.skill;
        return {eligible:false, treatmentId, needsSkill:skill+' '+t.requires.level,
            reason:`Learn ${skill} to level ${t.requires.level} to dress hides with oil.`};
    }
    const batch = hideBatch(inventory);
    if (!batch) return {eligible: false, treatmentId, reason: `Needs ${HIDE_BATCH} untreated pelts or hides of one kind. Mixed grades are fine; the batch takes its weakest piece.`};
    const supply = Object.entries(inventory).find(([key, n]) => idOf(key) === t.supply && n >= 1)?.[0];
    if (!supply) return {eligible: false, treatmentId, reason: `Needs one ${t.supply}.`};
    const {quality, completeness, species, inputs} = batch;
    const planned = planProcessedMaterial({stock: inventory, inputs,
        supportInputs: [{item_key: supply, count: 1, disposition: 'consumed'}],
        output: {id: species, family: 'animal-hide', count: HIDE_BATCH, ...(quality != null ? {quality} : {}), ...(completeness ? {completeness} : {}), treatment: treatmentId},
        process: {id: `hide.${treatmentId}`, revision: 2, at: clock, world_id: world, parameters: {supply: t.supply}}});
    return {eligible: true, treatmentId, reason: '', spend: planned.inputs.map(({item_key, count}) => ({key: item_key, count})),
        receive: [{key: planned.item_key, count: HIDE_BATCH}], batch: {species, quality: quality ?? null, completeness: completeness ?? null, pieces: inputs.length},
        summary: `${t.label}. Batch: ${[species, completeness, quality != null && 'quality ' + quality].filter(Boolean).join(' · ')}, from ${inputs.length} lot${inputs.length === 1 ? '' : 's'} (the weakest piece sets the grade). ${t.note}`};
}

// Reader for the existing recipe executor: weighted quality change for the
// exact allocated inputs. Untreated inputs contribute nothing.
export function treatmentQualityShift(resultId, allocations) {
    let total = 0, weight = 0;
    for (const row of allocations) {
        weight += row.count;
        const t = HIDE_TREATMENTS[treatmentOf(row.item_key)];
        total += row.count * (t?.shift[resultId] ?? 0);
    }
    return weight ? Math.round(total / weight / 5) * 5 : 0;
}
export function treatedRecipeQuality(base, resultId, allocations) {
    const shift = treatmentQualityShift(resultId, allocations);
    return base == null || !shift ? base : Math.max(5, Math.min(1000, base + shift));
}

// Review actual preparation terms, not the idle sequence or the timestamp of
// a product that has not been made yet. Exact parents, output properties and
// effects still participate; execution uses the freshly quoted production time.
export function preparationTerms(quote) {
    const {sequence, ...terms} = quote;
    if (terms.receive) terms.receive = terms.receive.map(row => {
        const item = JSON.parse(row.key);
        if (item.lineage?.history?.length === 1) delete item.lineage.history[0].at;
        return {...row, key: JSON.stringify(item)};
    });
    return terms;
}
export function samePreparationQuote(reviewed, current) {
    return JSON.stringify(preparationTerms(reviewed)) === JSON.stringify(preparationTerms(current));
}
