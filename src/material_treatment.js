// Original hide preparation routes. The treatment is a process-derived lot fact;
// later recipes read it, so the same pelt stock can become different products.
// Pure: callers supply inventory counts, skill and played clock.
import {readItemKey} from './inventory_key.js';
import {planProcessedMaterial, readMaterialLineage} from './material_lineage.js';

export const HIDE_TREATMENTS = Object.freeze({
    smoked: {label: 'Smoke three rat pelts over a slow fire', supply: 'Rough wood log', requires: null,
        note: 'Smoke sets the fur: processed rat pelts gain 10 quality; dehaired leather loses 5.',
        shift: {'Processed rat pelt': 10, 'Piece of wolf rat leather': -5}},
    oiled: {label: 'Dress three rat pelts with lamp oil', supply: 'Lamp oil', requires: {skill: 'Crafting', level: 5},
        note: 'Oil loosens hair and softens the hide: wolf rat leather gains 10 quality; fur pelts lose 10.',
        shift: {'Piece of wolf rat leather': 10, 'Processed rat pelt': -10}},
});
export const HIDE_BATCH = 3;
const idOf = key => typeof key !== 'string' ? null : key.startsWith('{') ? readItemKey(key)?.id ?? null : key;
export const treatmentOf = key => readMaterialLineage(key)?.facts.treatment ?? null;

// Prefer the original single-stack quote. Harvested pelts carry individual
// specimen keys, so allocate compatible pieces without merging their histories.
function hideBatch(inventory) {
    const batches = new Map();
    let complete;
    for (const [item_key, available] of Object.entries(inventory)) {
        if (available < 1 || idOf(item_key) !== 'Rat pelt' || treatmentOf(item_key)) continue;
        const item = item_key.startsWith('{') ? readItemKey(item_key) : {};
        const facts = readMaterialLineage(item_key)?.facts ?? item;
        const quality = facts.quality;
        if (available >= HIDE_BATCH) return {quality, inputs: [{item_key, count: HIDE_BATCH}]};
        if (complete) continue;
        const grade = JSON.stringify([quality, facts.completeness, facts.origin_world]);
        const batch = batches.get(grade) ?? {quality, inputs: [], left: HIDE_BATCH};
        const count = Math.min(available, batch.left);
        batch.inputs.push({item_key, count});
        batch.left -= count;
        batches.set(grade, batch);
        if (!batch.left) complete = batch;
    }
    return complete;
}

export function quoteHideTreatment({treatmentId, inventory, skillLevel, clock, world}) {
    const t = HIDE_TREATMENTS[treatmentId];
    if (!t) return {eligible: false, reason: 'Choose a supported hide preparation.'};
    if (t.requires && !(skillLevel >= t.requires.level)) return {eligible: false, treatmentId, reason: `Learn ${t.requires.skill} to level ${t.requires.level} to dress hides with oil.`};
    const batch = hideBatch(inventory);
    if (!batch) return {eligible: false, treatmentId, reason: `Needs ${HIDE_BATCH} untreated rat pelts of matching quality, condition and origin.`};
    const supply = Object.entries(inventory).find(([key, n]) => idOf(key) === t.supply && n >= 1)?.[0];
    if (!supply) return {eligible: false, treatmentId, reason: `Needs one ${t.supply}.`};
    const {quality, inputs} = batch;
    const planned = planProcessedMaterial({stock: inventory, inputs,
        supportInputs: [{item_key: supply, count: 1, disposition: 'consumed'}],
        output: {id: 'Rat pelt', family: 'animal-hide', count: HIDE_BATCH, ...(quality != null ? {quality} : {}), treatment: treatmentId},
        process: {id: `hide.${treatmentId}`, revision: 2, at: clock, world_id: world, parameters: {supply: t.supply}}});
    return {eligible: true, treatmentId, reason: '', spend: planned.inputs.map(({item_key, count}) => ({key: item_key, count})),
        receive: [{key: planned.item_key, count: HIDE_BATCH}], summary: `${t.label}. ${t.note}`};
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
export function samePreparationQuote(reviewed, current) {
    const terms = quote => {
        const value = structuredClone(quote);
        delete value.sequence;
        for (const row of value.receive || []) {
            const item = JSON.parse(row.key);
            if (item.lineage?.history?.length === 1) delete item.lineage.history[0].at;
            row.key = JSON.stringify(item);
        }
        return JSON.stringify(value);
    };
    return terms(reviewed) === terms(current);
}
