// Original proposal inspired by Proto23 disassembly/portable-tool mechanisms.
// No foreign code/assets. Native owners retain clock, custody and publication.
import {check, object as record} from '../../basics.js';
import {validateGameplaySnapshot, validateItemKey, applyGameplayEffect} from '../../gameplay_transactions.js';
import {stageAcquisition} from '../../acquisition.js';
import {assertNativeItemDisposition, nativeActionReasons} from '../../native_gameplay_adapter.js';
import {validateExpansionState} from '../../expansion_engine.js';
import {canonicalDurabilityKey, createDurability} from '../../absorb_e2/durability.js';
import {garmentPattern, ratLeather, wolfLeather, wolfGarments, reclaimedLot} from './garments.js';

const key = id => JSON.stringify({id});
export const SALVAGE = Object.freeze({salvage: 'p23.salvage.vest', craft: 'p23.salvage.survey_kit', reclaim: 'p23.salvage.rat_leather',
    tool: 'Portable leatherworking kit', material: key(wolfLeather), log: key('Rough wood log'),
    output: key('Prepared survey kit'), minimumQuality: 40, skill: 'Crafting', duration: 1,
    // A3 proposal (2026-12-13): the kit's own grade reaches the result. Below fullQuality a loose kit
    // tears one piece; at fineQuality or above a well-bound kit saves one more.
    fullQuality: 60, fineQuality: 90,
    // CRL44: the quartermaster pays a bounty only for sound issue-grade vests; worn ones are still dismantled.
    bountyCondition: 50, bountyCoin: 5});
export const kitShift = quality => quality >= SALVAGE.fineQuality ? 1 : quality < SALVAGE.fullQuality ? -1 : 0;
export const recoveryRecipe = id => id === 'Leather vest' ? SALVAGE.salvage : garmentPattern(id) ? SALVAGE.reclaim : null;
// Keep the existing vest curve. A smaller cut has fewer panels, and
// unpicking a seam always loses at least one piece of the original pattern.
export function leatherYield(pieces, wear, skill, quality) {
    const intact = Math.min(Math.ceil(pieces / 2), 1 + Math.floor(wear / 50));
    return Math.max(1, Math.min(pieces - 1, intact + Math.min(1, Math.floor(skill / 10)) + kitShift(quality)));
}
export const bountyFor = (recipe, wear) => recipe !== SALVAGE.salvage ? {eligible: false, coin: 0, reason: 'The quartermaster pays only for dismantled vests.'}
    : wear >= SALVAGE.bountyCondition ? {eligible: true, coin: SALVAGE.bountyCoin, reason: `Sound issue vest (condition ${wear}, ${SALVAGE.bountyCondition} needed): the quartermaster pays ${SALVAGE.bountyCoin} coin.`}
    : {eligible: false, coin: 0, reason: `Worn vest (condition ${wear}, ${SALVAGE.bountyCondition} needed): no quartermaster bounty.`};
export const salvageItemSpecifications = Object.freeze([{id: SALVAGE.tool, value: 30,
    description: 'Use at the Village gear workshop to reclaim leather. A working kit needs quality 40. A loose binding can lose a piece below 60. At 90 it can save one more.',
    quality: 100, equip_slot: 'sickle'}]);
const stableCopy = k => {validateItemKey(k); const id = JSON.parse(k).e2_instance; return /^e2\.[1-9]\d*$/.test(id || '') && Number.isSafeInteger(Number(id.slice(3)));};

function validProduct(r) {
    const id = JSON.parse(r.consumedKey).id;
    if (r.recipe === SALVAGE.craft) return id==='Leather vest' && r.outputKey === SALVAGE.output && r.outputCount === 1 && r.xp === 3;
    if (recoveryRecipe(id)!==r.recipe || r.xp!==2) return false;
    // Schema 1 vest receipts predate lots. Keep their plain stock fungible.
    if (r.recipe===SALVAGE.salvage && r.outputKey===SALVAGE.material) return true;
    if (r.recipe===SALVAGE.reclaim && r.bounty!==0) return false;
    const pattern = r.recipe===SALVAGE.salvage ? wolfGarments.Shirt : garmentPattern(id);
    const at=JSON.parse(r.outputKey)?.lineage?.history?.at(-1)?.at;
    return pattern && r.outputCount < pattern.count && Number.isSafeInteger(at) && at>=0 &&
        r.outputKey===reclaimedLot(r,at);
}

// Optional save domain: absence grants no knowledge and changes no old inventory.
// Validate fully before returning a clone, never repair malformed input in place.
export function loadSalvage(value) {
    if (value === undefined) return {schema: 1, learned: false, receipts: {}};
    check(record(value) && Object.keys(value).length===3 && value.schema === 1 && typeof value.learned === 'boolean' && record(value.receipts), 'Unsupported salvage save.');
    for (const [id, r] of Object.entries(value.receipts)) {
        check(/^p23\.salvage:[1-9]\d*$/.test(id) && record(r) && (Object.keys(r).length===10 || (Object.keys(r).length===12 && Number.isSafeInteger(r.bounty) && r.bounty >= 0 && r.bounty <= SALVAGE.bountyCoin && typeof r.bountyReason === 'string' && r.bountyReason.length <= 160)) && r.id === id &&
            Number.isSafeInteger(r.sequence) && r.sequence > 0 &&
            id === `p23.salvage:${r.sequence}` && Number.isSafeInteger(r.at) && r.at >= 0 &&
            stableCopy(r.consumedKey) && typeof r.toolKey === 'string' && Number.isFinite(r.condition) && r.condition >= 0 && r.condition <= 100 &&
            Number.isSafeInteger(r.outputCount) && r.outputCount >= 1 && r.outputCount <= 4 &&
            validProduct(r), 'Invalid salvage receipt.');
        validateItemKey(r.toolKey); check(JSON.parse(r.toolKey).id === SALVAGE.tool, 'Invalid salvage tool receipt.');
    }
    check(value.learned || Object.values(value.receipts).every(r => r.recipe === SALVAGE.reclaim), 'Salvage receipt requires learned recipe.');
    return structuredClone(value);
}

function preflight(c) {
    validateExpansionState(c.state); validateGameplaySnapshot(c.gameplay);
    check(c.state.actors.player.worldId === 'base.frontier' && c.location === 'Village', 'Use the Village workbench.');
    const reasons = nativeActionReasons(c.state); check(!reasons.length, reasons.join(' '));
    check(typeof c.getItem === 'function' && c.durability?.condition && c.durability?.serialize, 'Bind native item and condition owners.');
    return loadSalvage(c.saved);
}
function permitted(c, k) {
    assertNativeItemDisposition(c.state, k);
    assertNativeItemDisposition(c.state, canonicalDurabilityKey(k));
}
function usableGarment(c,k) {
    permitted(c,k);
    check(!c.favorites?.[k] && !c.favorites?.[canonicalDurabilityKey(k)], 'This garment is a favorite. Unmark it in Inventory first.');
}
// Give exactly one untracked copy its normal equipment identity. This is
// the same native handoff for the vest and the earlier leather garments.
export function inspectGarment(c, k) {
    preflight(c);
    usableGarment(c,k);
    const item = c.getItem(k);
    check(c.gameplay.player.inventory[k] > 0 && recoveryRecipe(item?.id) && !JSON.parse(k).e2_instance,
        'Choose a carried leather garment that still needs inspection.');
    const wear = createDurability(c.durability.serialize());
    const copy = wear.prepareEquip(item,c.getItem,{requireIdentity:true}), copyKey = copy.getInventoryKey();
    check(stableCopy(copyKey) && canonicalDurabilityKey(copyKey) === k, 'Check the identity of this garment.');
    const gameplay = structuredClone(c.gameplay), state = structuredClone(c.state);
    applyGameplayEffect(gameplay,{type:'item',key:k,amount:1},'player',true);
    applyGameplayEffect(gameplay,{type:'item',key:copyKey,amount:1},'player');
    state.sequence++;
    return {copyKey,plan:{state,gameplay,external:{money:c.money},nativePatch:{equipment_durability:wear.serialize()}}};
}
function condition(c, k) {
    const n = c.durability.condition(k);
    check(Number.isFinite(n) && n >= 0 && n <= 100, 'Invalid native condition.');
    return n;
}
function ingredient(c, k, recipe = SALVAGE.salvage) {
    check(stableCopy(k), 'Choose an identified garment.');
    check(c.gameplay.player.inventory[k] === 1 && !Object.values(c.equipment?.player || {}).includes(k), 'Choose one carried, unequipped copy.');
    usableGarment(c,k);
    const id = c.getItem(k)?.id;
    check(id === JSON.parse(k).id && (recipe === SALVAGE.reclaim ? garmentPattern(id) : id === 'Leather vest'),
        recipe === SALVAGE.reclaim ? 'Choose clothing made from wolf rat leather.' : 'This recipe needs a leather vest.');
    return condition(c, k);
}
export function wornSalvageChoices(c) {
    preflight(c);
    return Object.keys(c.gameplay.player.inventory).flatMap(k => {
        // A normal bag contains many separate harvests. Only a vest is a
        // candidate for this pattern. Keep all checks on the actual copy.
        try {
            if(JSON.parse(k).id !== 'Leather vest') return [];
            return [{key: k, condition: ingredient(c, k)}];
        } catch {return [];}
    }).sort((a, b) => a.condition - b.condition || a.key.localeCompare(b.key));
}

// Preview and commit share every guard, including held tool and native custody.
export function quoteSalvage(c, request) {
    const saved = preflight(c);
    check(Number.isFinite(c.money) && c.money >= 0, 'Invalid native purse.');
    check(request && request.sequence === c.state.sequence, 'Stale craft request. Refresh the recipe.');
    check([SALVAGE.salvage, SALVAGE.craft, SALVAGE.reclaim].includes(request.recipe), 'Unknown salvage recipe.');
    if (request.recipe === SALVAGE.craft) check(saved.learned, 'Salvage one leather vest to learn this recipe.');
    const wear = ingredient(c, request.itemKey, request.recipe);
    validateItemKey(request.toolKey);
    check(request.toolKey !== request.itemKey && (c.gameplay.player.inventory[request.toolKey] > 0 ||
        Object.values(c.equipment?.player || {}).includes(request.toolKey)), 'Carry a portable leatherworking kit.');
    permitted(c, request.toolKey);
    const tool = c.getItem(request.toolKey);
    check(tool?.id === SALVAGE.tool && Number.isFinite(tool.quality) && tool.quality >= SALVAGE.minimumQuality &&
        condition(c, request.toolKey) > 0, `A usable portable leatherworking kit of quality ${SALVAGE.minimumQuality} or more is required.`);
    const skill = c.gameplay.player.skills[SALVAGE.skill];
    check(skill?.enabled && Number.isFinite(c.skillLevel) && c.skillLevel >= 0, 'Crafting must be available.');
    if (request.recipe === SALVAGE.craft) {
        check(c.gameplay.player.inventory[SALVAGE.log] >= 1, 'Bring one rough wood log.'); permitted(c, SALVAGE.log);
    }
    const survey = request.recipe === SALVAGE.craft, reclaim = request.recipe === SALVAGE.reclaim;
    const pieces = reclaim ? garmentPattern(JSON.parse(request.itemKey).id).count : wolfGarments.Shirt.count;
    const quote = {recipe: request.recipe, sequence: c.state.sequence, consumedKey: request.itemKey,
        toolKey: request.toolKey, condition: wear, toolQuality: tool.quality, skillLevel: c.skillLevel,
        outputKey: survey ? SALVAGE.output : reclaim ? key(ratLeather) : SALVAGE.material,
        outputCount: survey ? 1 : leatherYield(pieces, wear, c.skillLevel, tool.quality),
        xp: survey ? 3 : 2, duration: SALVAGE.duration, bounty: reclaim ?
            {eligible: false, coin: 0, reason: 'No issue vest bounty for wolf rat leather.'} : bountyFor(request.recipe, wear)};
    return {...quote, token: JSON.stringify(quote)};
}

// A tick changes the sequence. It must not authorize a different garment,
// kit, cost, yield or reward than the player reviewed.
export function salvageTerms({sequence, token, ...terms}) {
    return JSON.stringify(terms);
}
export function checkSalvageTerms(quote, reviewed) {
    if (reviewed != null) check(salvageTerms(quote) === reviewed, 'The leatherwork changed. Review the garment and kit again.');
}

// Pure staged plan for persistExpansionPlan, not a live inventory mutation.
// P00 publishes saved state and availability only after durable persistence.
export function stageSalvage(c, request) {
    const quote = quoteSalvage(c, request);
    check(request.token === quote.token, 'Craft preview changed. Refresh the recipe.');
    const saved = loadSalvage(c.saved), next = structuredClone(c.state), gameplay = structuredClone(c.gameplay);
    check(next.sequence < Number.MAX_SAFE_INTEGER, 'Craft sequence exhausted.');
    next.sequence++;
    const id = `p23.salvage:${next.sequence}`;
    check(!Object.hasOwn(saved.receipts, id), 'This craft event is already settled.');
    const consumes = [{owner: 'player', key: quote.consumedKey, count: 1}];
    if (quote.recipe === SALVAGE.craft) consumes.push({owner: 'player', key: SALVAGE.log, count: 1});
    const outputKey=quote.recipe===SALVAGE.craft ? quote.outputKey : reclaimedLot({...quote,id},c.materialClock??next.clock);
    const acquisitions = [{key: outputKey, count: quote.outputCount}];
    gameplay.player.inventory = stageAcquisition({player: gameplay.player.inventory}, {consumes,
        grants: acquisitions.map(r => ({owner: 'player', ...r}))}).player;
    const nativeXP=c.nativeXP ?? quote.xp;
    check(Number.isFinite(nativeXP)&&nativeXP>=0,'Invalid native salvage XP quote.');
    if(nativeXP)applyGameplayEffect(gameplay, {type: 'xp', skill: SALVAGE.skill, amount: nativeXP}, 'player');
    const receipt = {id, recipe: quote.recipe, sequence: next.sequence, at: next.clock,
        consumedKey: quote.consumedKey, toolKey: quote.toolKey, condition: quote.condition,
        outputKey, outputCount: quote.outputCount, xp: quote.xp,
        bounty: quote.bounty.coin, bountyReason: quote.bounty.reason};
    saved.receipts[id] = receipt;
    if (quote.recipe === SALVAGE.salvage) saved.learned = true;
    const durability = c.durability.serialize(); delete durability.condition[quote.consumedKey];
    loadSalvage(saved); validateExpansionState(next); validateGameplaySnapshot(gameplay);
    return {state: next, gameplay, external: {money: c.money + quote.bounty.coin},
        nativePatch: {p23_salvage: saved, equipment_durability: durability}, acquisitions,
        receipt, learnedRecipe: saved.learned ? SALVAGE.craft : null, duration: quote.duration};
}
