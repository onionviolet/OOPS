// Independently adapted from Kuroiteiken/yairp's makeable-recipe filter (3b43025).
// Projection only: no result creation, quality roll, XP, stock or unlock changes.
import {componentInputLots} from './processed_materials.js';

export function recipeMakeableNow({recipe, stationTier, inventory, itemTemplates, world,
    isMaterialKnown, canConsume}) {
    if(!recipe.isUnlocked() || !(stationTier > 0)) return false;

    if(Array.isArray(recipe.components)) {
        if(!recipe.components.length) return false;
        const required = new Map();
        for(const type of recipe.components) required.set(type, (required.get(type) || 0) + 1);
        return [...required].every(([type, count]) => {
            let available = 0;
            for(const [key, entry] of Object.entries(inventory)) {
                if(entry.item.component_type === type && entry.count > 0 && canConsume(key)) {
                    available += entry.count;
                }
            }
            return available >= count;
        });
    }

    if(recipe.recipe_type === "component" || recipe.recipe_type === "componentless") {
        // Use the pattern's actual allocation. A traced material can span
        // several compatible lots even when no single row is large enough.
        return recipe.materials.some(material => {
            if(!isMaterialKnown(material.material_id)) return false;
            return Object.entries(inventory).some(([key,entry]) => entry.item.id === material.material_id &&
                componentInputLots(inventory,key,material.result_id,world,canConsume)
                    .reduce((n,row)=>n+row.count,0)>=material.count);
        });
    }

    const availability = recipe.get_availability();
    return availability.available_ammount > 0 && availability.materials.every(group =>
        group.items.every(entry => canConsume(entry.item.inventory_key)));
}

// Crafting screen (2026-10-13): one read-only status per items recipe. The row's
// unavailable class, the "Makeable now" filter, the detail's Craft button and the
// requirement rows all read this. It reuses the exact get_availability() result the
// native craft uses and adds the same station and disposition checks the craft makes.
export function itemRecipeStatus({recipe, stationTier, findMaterial, isMaterialKnown, canConsume, isTypeKnown = () => true, taught = true}) {
    const availability = recipe.get_availability();
    const requirements = recipe.materials.map((material, i) => {
        // get_availability() stops after the first short material; later rows use the same lookup.
        const found = availability.materials[i] || findMaterial({material, needed_count: material.count});
        const known = material.material_type ? isTypeKnown(material.material_type) : isMaterialKnown(material.material_id); // the row and the detail name the same things (CP2)
        const need = found.need ?? material.count;
        const owned = found.items.reduce((n,entry)=>n+entry.count,0), usable = found.items.reduce((n,entry)=>n+(canConsume(entry.item.getInventoryKey())?entry.count:0),0);
        const blocked = Math.max(0,owned-usable), held_back = found.count >= need && blocked > 0;
        return {material, have: found.count, owned, usable, blocked, stockKnown: true, need, missing: found.count < need, known, held_back, items: found.items, heat: found.heat};
    });
    const reasons = [];
    if(!recipe.isUnlocked()) reasons.push('not learned');
    if(!taught) reasons.push('not taught');
    else if(!(stationTier > 0)) reasons.push('no station here');
    const missing = requirements.filter(r => r.missing);
    for(const r of missing) if(r.heat && !r.heat.ok) reasons.push(r.heat.reason);
    if(missing.some(r => !(r.heat && !r.heat.ok))) reasons.push(`missing ${missing.length} material${missing.length > 1 ? 's' : ''}`);
    if(requirements.some(r => r.held_back)) reasons.push('a material is reserved or you are busy');
    const available = !reasons.length && availability.available_ammount > 0;
    return {available, amount: available ? availability.available_ammount : 0, requirements, reasons, availability};
}

/** UIC172: a recipe row says how far it is from ready, not just "Missing". */
export function shortOfText(requirements) {
    const missing = requirements.filter(r => r.missing), short = missing.length, all = requirements.length;
    // UIC185: one known material short names it and how many, so the row says what to fetch without opening it.
    // An unrecognised material keeps the count alone (PRS1); a long name keeps the count so the row does not wrap.
    const one = missing[0], name = short === 1 && one.known && (one.material?.material_id || one.material?.material_type);
    // PS101: one short names it ("1 sinew short"; crafting uses it up, so it is no "need"); a material never seen still says what kind of gap it is.
    const n = short === 1 ? Math.max(1, (one.need ?? 1) - (one.have ?? 0)) : 0;
    if(name) return `${n} ${name} short`;
    if(short === 1) return `${n} unfamiliar ${n === 1 ? 'item' : 'items'} short`; // fits the row; "unfamiliar" tells Ready this is no gap you can go and fill
    return `${short} of ${all} materials short`;
}

/** PS103: the one status word a recipe row, Ready now and the inspector share: ready, near (one thing short), far, blocked (a reason, not a material). */
export function recipeStateWord(state) {
    if(state.available) return 'ready';
    const missing = state.requirements.filter(r => r.missing).length;
    if(!missing) return 'blocked';
    if(['no station here', 'not learned', 'not taught'].some(r => state.reasons.includes(r))) return 'blocked';
    return missing === 1 ? 'near' : 'far';
}

/** The short word on a recipe row and its longer spoken form, from one status. */
export function recipeRowSummary(state) {
    const noStation = state.reasons.includes('no station here'), short = state.requirements.some(r => r.missing);
    return state.available
        ? {short: `${state.amount} ready`, explanation: `${state.amount} ${state.amount === 1 ? 'attempt' : 'attempts'} ready; results may vary`}
        : state.reasons.includes('not taught') ? {short: 'Not taught yet', explanation: 'Nobody has taught you to craft yet; select for who will'}
        : noStation ? {short: 'No station', explanation: 'No station here'}
        : short ? {short: shortOfText(state.requirements), explanation: 'Missing materials; select for requirements'}
        : state.waiting ? {short: `${state.amount} once free`, explanation: `Materials for ${state.amount}; your hands are busy`}
        : {short: 'Unavailable', explanation: 'Unavailable; select for requirements'};
}

/**
 * UIC172: each skill tab shows how many of its item recipes can be made now, so an empty tab is known before it is
 * opened. Reads the rows' own readiness marks; one pass per frame however many rows repaint.
 */
let tabCountsQueued = false;
export function paintRecipeTabCounts(doc) {
    if (tabCountsQueued || !doc?.querySelectorAll) return;
    tabCountsQueued = true;
    const run = () => {
        tabCountsQueued = false;
        for (const tab of doc.querySelectorAll('.crafting_mainpage_button[data-crafting_category]')) {
            const category = tab.dataset.crafting_category;
            const ready = doc.querySelectorAll(`[data-crafting_category="${category}"][data-crafting_subcategory] .recipe_readiness[data-ready="true"]`).length;
            const next = ready ? String(ready) : '';
            if ((tab.dataset.readyCount || '') !== next) { if (next) tab.dataset.readyCount = next; else delete tab.dataset.readyCount; }
            const title = ready ? `${ready} ${ready === 1 ? 'recipe' : 'recipes'} ready to make` : 'Nothing ready to make here yet';
            if (tab.title !== title) tab.title = title;
        }
    };
    (globalThis.requestAnimationFrame || (fn => setTimeout(fn, 0)))(run);
}
