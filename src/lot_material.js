// A3 PROPOSAL (2026-12-13, provisional until Weibao settles the recipe policy).
// A lot's own record decides how it behaves at the bench. The species row in the
// native catalogue is only the starting point. Quality, completeness and treatment
// are read from the lot key at quote time (no stored vector, no new save field),
// each process is a transform on the derived properties, and the existing
// property-fit grader (craft_material_fit, chain A) scores the result.
// Pure: no inventory, clock, random draw or save ownership.
import {nativeCatalogue, nativeMaterialFor} from './native_material_catalogue.js';
import {gradeMaterialFit} from './craft_material_fit.js';
import {readItemKey} from './inventory_key.js';
import {readMaterialLineage} from './material_lineage.js';

// Tuning proposals. Reference grade 60 reproduces the catalogue row exactly,
// so ungraded legacy keys keep their earlier results.
export const LOT_LAW = Object.freeze({
    reference: 60,
    fiberPerQuality: 0.005,
    completeness: Object.freeze({whole: 1, damaged: 0.85, scraps: 0.6}),
    treatment: Object.freeze({
        smoked: Object.freeze({fiber: 1, hardness: 10, note: 'smoke sets the hide: stiffer'}),
        oiled: Object.freeze({fiber: 0.95, hardness: -10, note: 'oil softens the hide: suppler, a little weaker'}),
    }),
});

// One process profile per product. `full` and `partial` are fit floors in permille.
// Quality follows fit: 60 at the full floor, +1 per 5 permille, capped by the fit at 100.
export const LOT_PROFILES = Object.freeze({
    kit: Object.freeze({label: 'portable kit', targets: [{axis: 'fiber', value: 400}],
        essential: {property: {axis: 'hardness', max: 30}}, full: 800, partial: 700}),
    lining: Object.freeze({label: 'lining', targets: [{axis: 'fiber', value: 300}],
        essential: {property: {axis: 'hardness', max: 15}}, full: 800, partial: 650}),
});

const object = v => v && typeof v === 'object' && !Array.isArray(v);
export function lotFacts(key) {
    if(typeof key !== 'string' || !key.startsWith('{')) return null;
    const item = readItemKey(key), facts = readMaterialLineage(key)?.facts ?? {};
    if(!item?.id || !nativeMaterialFor(item.id)) return null;
    const quality = Number.isFinite(facts.quality) ? facts.quality : Number.isFinite(item.quality) ? item.quality : null;
    const completeness = facts.completeness ?? item.completeness ?? null;
    return {id: item.id, quality, completeness, treatment: facts.treatment ?? null, graded: quality != null};
}

// Derived properties with the reasons, in the order they apply.
export function lotProperties(key, transform = null) {
    return propertiesFor(lotFacts(key), transform);
}
// The same derivation for a lot that does not exist yet (a planned batch).
export function propertiesFor(facts, transform = null) {
    if(!facts || !nativeMaterialFor(facts.id)) return null;
    const base = nativeMaterialFor(facts.id);
    let fiber = base.properties.fiber, hardness = base.properties.hardness;
    const steps = [`${facts.id}: fiber ${fiber} · stiffness ${hardness}`];
    if(facts.quality != null && facts.quality !== LOT_LAW.reference) {
        const factor = 1 + LOT_LAW.fiberPerQuality * (facts.quality - LOT_LAW.reference);
        fiber *= factor; steps.push(`quality ${facts.quality}: fiber ×${factor.toFixed(2)}`);
    }
    const kept = LOT_LAW.completeness[facts.completeness];
    if(kept != null && kept !== 1) {fiber *= kept; steps.push(`${facts.completeness}: fiber ×${kept}`);}
    const treated = LOT_LAW.treatment[facts.treatment];
    if(treated) {
        fiber *= treated.fiber; hardness += treated.hardness;
        steps.push(`${facts.treatment}: ${treated.fiber !== 1 ? `fiber ×${treated.fiber}, ` : ''}stiffness ${treated.hardness > 0 ? '+' : ''}${treated.hardness}`);
    }
    if(transform && (transform.fiber || transform.hardness)) {
        fiber += transform.fiber || 0; hardness += transform.hardness || 0;
        steps.push(`${transform.name}: fiber ${transform.fiber >= 0 ? '+' : ''}${transform.fiber || 0}, stiffness ${transform.hardness >= 0 ? '+' : ''}${transform.hardness || 0}`);
    }
    const others = Object.entries(base.properties).filter(([axis]) => nativeCatalogue.axes[axis].kind === 'fraction' && axis !== 'fiber' && axis !== 'matrix')
        .reduce((sum, [, value]) => sum + value, 0);
    fiber = Math.max(0, Math.min(nativeCatalogue.basis - others, Math.round(fiber)));
    hardness = Math.max(0, Math.min(100, Math.round(hardness)));
    return {facts, fiber, hardness, steps};
}

// The lot as a generated catalogue material, so chain A grades it like any other.
export function lotMaterial(key, transform = null) {
    return materialFor(lotProperties(key, transform));
}
function materialFor(derived) {
    if(!derived) return null;
    const base = nativeMaterialFor(derived.facts.id);
    const properties = {...base.properties, fiber: derived.fiber, hardness: derived.hardness};
    delete properties.matrix;
    return {...derived, material: {id: `lot:${derived.facts.id}:${derived.fiber}:${derived.hardness}`, revision: 1, name: derived.facts.id,
        tags: [...base.tags], properties, origin: {generator: 'lot-record', catalogue: nativeCatalogue.ref, scope: 'bench', index: 0}}};
}

export const qualityForFit = (profile, permille) => Math.max(5, Math.min(100, Math.round((60 + (permille - profile.full) / 5) / 5) * 5));

// Outcome: full, partial (made, with a weak point) or fail (nothing usable comes out).
export function gradeLot(key, profileId, transform = null) {
    return gradeDerived(lotMaterial(key, transform), profileId);
}
// Grade a planned lot from its facts ({id, quality, completeness, treatment}).
export function gradeFacts(facts, profileId, transform = null) {
    return gradeDerived(materialFor(propertiesFor(facts ? {graded: facts.quality != null, ...facts} : null, transform)), profileId);
}
function gradeDerived(lot, profileId) {
    const profile = LOT_PROFILES[profileId];
    if(!object(profile)) throw Error('Unknown lot profile.');
    if(!lot) return null;
    const fit = gradeMaterialFit(nativeCatalogue, lot.material, {essential: profile.essential, targets: profile.targets, floor: 1});
    const stiff = fit.status === 'rejected' && fit.permille === 0;
    const permille = stiff ? 0 : fit.permille;
    const outcome = stiff ? 'stiff' : permille >= profile.full ? 'full' : permille >= profile.partial ? 'partial' : 'fail';
    return {...lot, permille, outcome, quality: outcome === 'full' || outcome === 'partial' ? qualityForFit(profile, permille) : null,
        need: {fiber: Math.ceil(profile.targets[0].value * profile.full / 1000), partialFiber: Math.ceil(profile.targets[0].value * profile.partial / 1000),
            hardness: profile.essential.property.max}};
}

// Player-facing line: numbers first, reasons on demand.
export function fitLine(graded) {
    if(!graded) return '';
    const {fiber, hardness, need} = graded;
    return `Fiber ${fiber} (full ${need.fiber}, partial ${need.partialFiber}) · stiffness ${hardness} (limit ${need.hardness})`;
}
