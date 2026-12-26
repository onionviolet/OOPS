// Native gear processes, GDP1–20/24/38. Pure: snapshots in, proposed native key
// changes out. No inventory, RNG, clock, save writer or actor singleton here.
import {readGearComponentLineage, recoveredGearComponent, replaceGearComponentLineage} from './gear_component_lineage.js';
import {wearScale} from './gear_dimensions.js';
import {quoteHeat, HEAT_WORLDS} from './heat_grades.js';
import {energyCharge} from './energy_resources.js';
import {getAffix, normalizeAffixes, rerollPool} from './gear_affixes.js';

const round = n => Math.round(n * 10000) / 10000;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
const finite = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const fail = message => { throw Error(message); };
// These are base-world proposals, not universal ceilings or foreign balance.
// Roles cost integrity through actual mass; exceeding the ordinary budget costs
// handling rather than forbidding an otherwise supported construction (AD38).
export const GEAR_WORK_LAWS = Object.freeze({
    'base.frontier': Object.freeze({revision: 1, heatGrade: 2, heatLoad: 4, hotMinutes: 5,
        coldSoak: Object.freeze({below: 8, extraWear: 1, insulationPerWarmth: .7}),
        repairUnit: 20, fieldEfficiency: 0.5, salvageShare: 0.5, honingUses: 5,
        // PS249 (proposal): reworking a mark is reworking metal. Default, dial, reason: the smith's control (skill and
        // station) lifts the lowest share of an affix range a new mark can land in, by controlLift; metal still hot from
        // heating lifts it by heatLift more; each earlier rework (reroll, reforge, hammer-back) fatigues the metal and
        // lowers the best share by fatigueEach, to at most fatigueMax. A fresh mark stays soft for revertMinutes, so it
        // can be hammered back to the old one for one more Charcoal, which is one more rework.
        rework: Object.freeze({controlLift: .5, heatLift: .15, fatigueEach: .15, fatigueMax: .6, revertMinutes: 30}),
        roles: Object.freeze({grip: 'Handling through a held part', lining: 'Padding spreads a blow', coating: 'A shell spreads impact', setting: 'A fitted component carries its native modifiers'})}),
});
export const GEAR_ACTIONS = Object.freeze({
    attach: 'Fit a material to it', detach: 'Take the fitted material off', heat: 'Heat workpiece',
    shape: 'Work hot metal', quench: 'Quench in oil', temper: 'Temper metal', finish: 'Finish the surface',
    refit: 'Refit the handling', hone: 'Improve through use', swap: 'Replace component',
    reroll:'Reroll selected inscription',revert:'Hammer back the last inscription',socket: 'Make rigid setting', reforge: 'Reforge craftsmanship', repair: 'Repair with material', fieldRepair: 'Field material repair', salvage: 'Dismantle for components',
});

export function validateWork(value) {
    if (value == null) return null;
    if (!record(value) || value.revision !== 1 || !record(value.roles) || !Array.isArray(value.history)
        || !Number.isSafeInteger(value.honedAt) || value.honedAt < 0 || !finite(value.finish, 0, 1)
        || !finite(value.fit, 0, 1)) fail('Unsupported worked gear record.');
    if(value.socket != null && (!record(value.socket) || value.socket.type !== 'rigid-setting' || typeof value.socket.material !== 'string')) fail('Invalid gear setting.');
    for (const [role, part] of Object.entries(value.roles)) {
        if (!['grip', 'lining', 'coating', 'setting'].includes(role) || !record(part)
            || typeof part.key !== 'string' || typeof part.name !== 'string' || !record(part.properties)
            || !finite(part.grade, 0, 2.5)) fail('Invalid gear role.');
        JSON.parse(part.key);
        for (const axis of ['strength', 'toughness', 'weight', 'warmth']) if (!finite(part.properties[axis], 0, 1000)) fail('Invalid role material.');
    }
    if (!record(value.treatment) || !finite(value.treatment.hardness, 0.1, 3) || !finite(value.treatment.toughness, 0.1, 3)
        || !['cold', 'heated', 'shaped', 'quenched', 'tempered'].includes(value.treatment.stage)
        || !finite(value.treatment.at, 0, Number.MAX_SAFE_INTEGER)) fail('Invalid gear treatment.');
    for (const row of value.history) if (!record(row) || typeof row.action !== 'string' || typeof row.maker !== 'string'
        || typeof row.location !== 'string' || !finite(row.at, 0, Number.MAX_SAFE_INTEGER)) fail('Invalid gear provenance.');
    return value;
}
export const freshWork = () => ({revision: 1, roles: {}, honedAt: 0, finish: 0, fit: 0,
    treatment: {stage: 'cold', at: 0, hardness: 1, toughness: 1}, history: []});

export function materialProperties(template) {
    if (!Number.isFinite(template?.material_strength)) return null;
    return {strength: template.material_strength, toughness: template.material_toughness,
        weight: template.material_weight ?? 100, warmth: template.material_warmth ?? 100};
}
export function workedWearProfile(profile, work) {
    if (!profile || !work) return profile;
    validateWork(work);
    const strength = profile.parts.reduce((sum,p) => sum + p.strength * (p.family === 'metal' ? work.treatment.hardness : 1), 0) / profile.parts.length;
    const toughness = profile.parts.reduce((sum,p) => sum + p.toughness * (p.family === 'metal' ? work.treatment.toughness : 1), 0) / profile.parts.length;
    return {...profile, strength, toughness, scale: wearScale({strength, toughness}) * (1 - work.finish * .05)};
}

// Final item contributions sit after native part/quality/rarity math. Nothing is
// rolled or scaled a second time. Both native people and creatures read these.
export function workContributions(work, {condition = 100, tier = 1, weapon = false} = {}) {
    if (!work) return [];
    validateWork(work);
    const rows = [], mass = Object.values(work.roles).reduce((sum, r) => sum + r.properties.weight / 100, 0);
    const add = (label, stat, kind, value) => rows.push({label, stat, [kind]: round(value)});
    const n = Object.keys(work.roles).length;
    for (const [role, part] of Object.entries(work.roles)) {
        // A shared trait is diluted by the full set of add-on parts, so adding
        // unrelated materials cannot stack their strongest property undiluted.
        const grade = part.grade / Math.max(1, n), p = part.properties;
        const label = `${role}: ${part.name} (lot grade ${round(part.grade)})`;
        if (role === 'grip') add(label, 'attack_points', 'multiplier', 1 + .03 * grade * p.toughness / 100);
        if (role === 'lining') {add(label, 'crit_resistance', 'flat', .03 * grade * p.warmth / 100); add(label, 'cold_tolerance', 'flat', 2 * grade * p.warmth / 100);}
        if (role === 'coating') add(label, 'damage_taken', 'multiplier', 1 - .02 * grade * p.strength / 100 * condition / 100);
        if (role === 'setting') add(label, 'min_damage_share', 'multiplier', 1 - .03 * grade * p.strength / 100);
    }
    if (mass) add('Added material mass', 'stamina_efficiency', 'multiplier', 1 / (1 + mass * .015));
    if (mass > tier) add('Integrity strain from added mass', 'attack_speed', 'multiplier', 1 / (1 + (mass - tier) * .03));
    if (work.fit) add('Refitted handling', 'attack_points', 'multiplier', 1 + work.fit * .03);
    if (work.treatment.hardness !== 1) add(weapon ? 'Heat-treated edge' : 'Heat-treated shell', weapon ? 'attack_power' : 'min_damage_share', 'multiplier', weapon ? 1 + (work.treatment.hardness - 1) * .2 : 1 / work.treatment.hardness);
    if (!weapon && work.treatment.toughness !== 1) add('Heat-treated toughness', 'crit_resistance', 'flat', (work.treatment.toughness - 1) * .02);
    return rows;
}
// Authored armor need (default, dial, reason): metal worn against the body
// conducts cold, so in air at or below `below` unlined metal armor wears
// (1 + extraWear)x faster per landed hit. A lining of warm material insulates
// by grade x warmth x insulationPerWarmth, capped at full. Read-only fact; the
// consequence lands as ordinary durability condition (no second ledger).
export function coldSoakNeed({armor, metal, work, temperature, law}) {
    const rule = law?.coldSoak;
    if (!rule || !armor || !metal || !Number.isFinite(temperature)) return {active: false, factor: 1, insulation: 0};
    const lining = work?.roles?.lining, insulation = lining ? Math.min(1, lining.grade * lining.properties.warmth / 100 * rule.insulationPerWarmth) : 0;
    const active = temperature <= rule.below;
    return {active, insulation: round(insulation), factor: active ? round(1 + rule.extraWear * (1 - insulation)) : 1, below: rule.below, temperature: round(temperature)};
}
export function mergeWorkStats(stats, contributions) {
    const out = structuredClone(stats);
    for (const row of contributions) {
        const value = out[row.stat] ||= {};
        if (row.flat != null) value.flat = (value.flat ?? 0) + row.flat;
        if (row.multiplier != null) value.multiplier = (value.multiplier ?? 1) * row.multiplier;
    }
    return out;
}
export function gearWorkSourceRows(equipment, stat) {
    return Object.values(equipment || {}).flatMap(item => (item?.getWorkContributions?.() || [])
        .filter(r => r.stat === stat).map(r => ({...r, label: `${r.label} (${item.getName()})`, includedInEquipment: true})));
}

const markWords = m => { const a = getAffix(m.id); return a ? `${a.name} ${a.operation === 'percent' ? `${Math.round(m.v * 1000) / 10}%` : m.v}` : m.id; };
// PS249: the odds of a new mark, from the mechanism (law.rework). Returns the band [lo, hi] of each range a new value can
// land in and one line per factor, in the words the preview shows.
export function reworkOdds({work, control, hot, skill, station, law}) {
    const rule = law.rework, pct = n => `${Math.round(n * 100)}%`;
    const reworks = (work?.history || []).filter(r => ['reroll', 'reforge', 'revert'].includes(r.action)).length;
    const fatigue = Math.min(rule.fatigueMax, reworks * rule.fatigueEach);
    const lift = control * rule.controlLift, heat = hot ? rule.heatLift : 0;
    const hi = round(1 - fatigue), lo = round(Math.min(hi, lift + heat));
    return {band: [lo, hi], reworks, factors: [
        {id: 'skill', label: `Forging ${skill} at a tier ${station} forge`, effect: `the worst a new mark can be is ${pct(lift)} of its range`},
        {id: 'heat', label: hot ? 'The metal is still hot' : 'The metal is cold', effect: hot ? `lifts that by ${pct(heat)}` : 'no lift; heat it first and the mark takes better'},
        {id: 'fatigue', label: reworks ? `Reworked ${reworks === 1 ? 'once' : `${reworks} times`} before` : 'Never reworked', effect: fatigue ? `the metal is tired, so the best a new mark can be is ${pct(hi)}` : 'the metal is fresh, so the top of the range is open'},
    ]};
}

// Key itself owns the completed processes. Host binds the instance ID before
// execution; factory decoding validates the record and preserves the exact key.
export function quoteGearWork({request, inventory, templates, maker, condition = 100, cap = 100, uses = 0, clock, law = GEAR_WORK_LAWS[maker.world]}) {
    const q = {request: structuredClone(request), eligible: false, reason: '', spend: [], receive: []};
    const block = reason => ({...q, reason});
    if (!law) return block('This world has no authored workshop process yet.');
    if (!record(request) || !GEAR_ACTIONS[request.action] || typeof request.key !== 'string') return block('Choose a carried item and a supported process.');
    const held = inventory[request.key];
    if (!held?.item?.tags?.equippable || held.item.tags.structuredEquipment) return block('Choose ordinary gear from your pack, not a piece built from parts. Take it off first if you are wearing it.');
    const item = held.item, key = JSON.parse(request.key);
    if (!item.components) return block('This process needs material-filled components.');
    const parts = Object.values(item.components).map(id => templates[id]);
    if (parts.some(p => !materialProperties(p))) return block('These components have no modeled material properties yet.');
    const work = structuredClone(validateWork(key.gearwork) || freshWork());
    const skill = Math.max(0, maker.skill);
    let control = Math.min(1, (skill + maker.station) / 20), energy = null;
    const action = request.action, field = action === 'fieldRepair';
    if (request.focus) {
        if (!['quench', 'temper'].includes(action)) return block('Measured focus steadies quenching or tempering; it does not supply forge heat.');
        if (control >= 1) return block('Your hand control already reaches this process\'s full precision. Work by hand without spending focus.');
        if (request.maker === 'oldCraftsman') return block('Choose your own learned focus when you are the maker.');
        const owned = maker.focus;
        if (!owned) return block('Learn measured focus through the field association first.');
        energy = {energyId: 'field.focus', operation: 'use', output: 1, control: 2};
        if (owned.policy.output < energy.output || owned.policy.control < energy.control) return block('This focus method cannot supply the required precision.');
        if (owned.reserve < energyCharge(owned.policy, energy)) return block('Recover measured focus at the Shack before this process.');
        if (owned.strain + owned.policy.strainPerUse > owned.policy.strainLimit) return block('Rest measured focus at the Shack before adding more strain.');
        control = Math.min(1, control + .25);
    }
    const metal = parts.some(p => p.material_family === 'metal');
    if (maker.blocked) return block(maker.blocked);
    if (!field && maker.station < 1) return block('A local crafting station is needed for this process.');
    const costs = new Map(), returns = new Map();
    const take = (k, n = 1) => costs.set(k, (costs.get(k) || 0) + n);
    const give = (k, n = 1) => returns.set(k, (returns.get(k) || 0) + n);
    const chosen = inventory[request.material]?.item;
    const chosenTemplate = chosen && templates[chosen.id];
    const properties = materialProperties(chosenTemplate);
    const hot = ['heated', 'shaped'].includes(work.treatment.stage) && clock - work.treatment.at <= law.hotMinutes;
    let repair = null, destroyed = false, nextQuality = key.quality ?? item.quality, summary;
    const lineage = readGearComponentLineage(key);
    const recover = (slot, operation) => recoveredGearComponent({
        id: item.components[slot],
        quality: Math.max(1, Math.floor(Math.min(item.quality || 100,
            lineage?.[slot] ? JSON.parse(lineage[slot]).quality : Infinity) * condition / 100 * law.salvageShare)),
        previous: lineage?.[slot], at: clock, world: maker.world, operation, condition
    });
    if (action === 'attach') {
        const role = request.role;
        if(role === 'setting' && (!work.socket || chosenTemplate?.socket_kind !== work.socket.type)) return block('Make a rigid setting first, then select a fitted mineral insert of that type.');
        if (!Object.hasOwn(law.roles, role)) return block('Choose a modeled add-on role.');
        if (!properties || !chosen.tags.component) return block('Select a material-filled component from your pack.');
        if (work.roles[role]) return block('Remove the existing part in this role before fitting another.');
        if (role === 'grip' && !item.components.handle) return block('A grip needs a held handle to act through.');
        if (role === 'lining' && !item.components.internal) return block('A lining needs an armor interior to pad.');
        take(request.material);
        work.roles[role] = {key: request.material, name: chosen.getName(), grade: (chosen.quality ?? 100) / 100, properties};
        summary = `Fit ${chosen.getName()} as ${role}; its material acts through that role, with an added mass cost.`;
    } else if (action === 'socket') {
        if(work.socket) return block('This item already carries its ordinary rigid setting.');
        if(chosen?.id !== 'Iron ingot') return block('Select one Iron ingot for the modeled rigid mount.');
        take(request.material);work.socket={type:'rigid-setting',material:request.material};
        summary='Make a rigid setting with one iron ingot. The mount stays with the item; a fitted gem can be installed and removed.';
    } else if(action==='reroll'){
        if(!item.components.internal)return block('The Village inscription process currently works through armor interiors.');
        const target=key.affixes?.find(a=>a.id===request.affix);
        if(!target||target.s==='mechanism')return block('Select an existing rolled inscription; material-derived affixes require changing the component.');
        if(skill<3)return block('Inscription isolation needs Forging 3 to preserve neighboring marks.');
        const ingot=JSON.stringify({id:'Iron ingot'}),fuel=JSON.stringify({id:'Charcoal'});take(ingot);take(fuel);
        const odds=reworkOdds({work,control,hot,skill,station:maker.station,law});
        const rarity=item.getRarity?.()??'common',pool=rerollPool({list:key.affixes,id:target.id,rarity,band:odds.band});
        if(!pool.length)return block('No other inscription fits beside the marks this item keeps.');
        q.preview={kind:'reroll',target:{...target,name:getAffix(target.id)?.name||target.id},stays:key.affixes.filter(a=>a.id!==target.id).map(a=>({...a,name:getAffix(a.id)?.name||a.id})),
            quality:item.quality,parts:Object.values(item.components),history:work.history.length,band:odds.band,factors:odds.factors,pool};
        summary=`Re-inscribe ${q.preview.target.name}. One Iron ingot and one Charcoal are consumed. Other affixes stay fixed; the new mark lands between ${Math.round(odds.band[0]*100)}% and ${Math.round(odds.band[1]*100)}% of its range.`;
    } else if(action==='revert'){
        const last=work.history.at(-1),rule=law.rework;
        if(last?.action!=='reroll'||!last.affix?.from||!last.affix?.to)return block('Only a fresh inscription can be hammered back; the last work on this item was not a reroll.');
        if(clock-last.at>rule.revertMinutes)return block(`The mark has set. A fresh one can be hammered back only within ${rule.revertMinutes} played minutes.`);
        if(!key.affixes?.some(a=>a.id===last.affix.to.id))return block('The fresh mark is no longer on this item.');
        if(skill<3)return block('Hammering a mark back needs Forging 3 to spare the marks beside it.');
        take(JSON.stringify({id:'Charcoal'}));
        key.affixes=normalizeAffixes([...key.affixes.filter(a=>a.id!==last.affix.to.id),last.affix.from]);
        summary=`Hammer back ${markWords(last.affix.to)} to ${markWords(last.affix.from)}. One Charcoal reheats the metal, and the metal takes one more rework.`;
    } else if (action === 'reforge') {
        if(!properties || !chosen?.tags.component || !parts.some(p=>p.material_family===chosenTemplate.material_family)) return block('Select a component whose material family can support this reforge.');
        const target=Math.max(item.quality,Math.min(250,Math.round((item.quality*2+(chosen.quality??100)+skill*2+maker.station*5)/3)));
        if(target<=item.quality&&!item.components.internal)return block('This maker, station and material cannot improve this item.');
        const heat=quoteHeat({minGrade:law.heatGrade,load:law.heatLoad},Object.values(inventory).map(r=>({id:r.item.id,count:r.count})),{world:HEAT_WORLDS[maker.world]});
        if(!heat.ok||heat.have<heat.unitsPerCraft)return block(heat.reason||'Not enough forge fuel.');
        take(request.material);let left=heat.unitsPerCraft;
        for(const [k,r]of Object.entries(inventory))if(r.item.id===heat.fuelId&&left>0){const count=Math.min(left,r.count);take(k,count);left-=count;}
        nextQuality=target;summary=`Reforge craftsmanship ${item.quality}% → ${target}%. Matching material and forge fuel are consumed. Armor affixes resolve once at commitment; the preview never rolls them.`;
    } else if (action === 'detach') {
        if (!work.roles[request.role]) return block('No part is fitted in that role.');
        // A removable fitting returns its one real component, never bulk raw units.
        give(work.roles[request.role].key); delete work.roles[request.role];
        summary = 'Remove the fitting and recover its component. Assembly effort is lost.';
    } else if (['heat', 'shape', 'quench', 'temper'].includes(action)) {
        if (!metal) return block('These heat-treatment laws model metal workpieces; these parts need a different material process.');
        if (action === 'heat' || action === 'temper') {
            if (action === 'temper' && work.treatment.stage !== 'quenched') return block('Temper a quenched workpiece to trade some hardness for toughness.');
            const heat = quoteHeat({minGrade: law.heatGrade, load: law.heatLoad}, Object.values(inventory).map(r => ({id: r.item.id, count: r.count})), {world: HEAT_WORLDS[maker.world]});
            if (!heat.ok || heat.have < heat.unitsPerCraft) return block(heat.reason || `Costs ${heat.unitsPerCraft} ${heat.fuelId}; you have ${heat.have}.`);
            let left = heat.unitsPerCraft;
            for (const [k, row] of Object.entries(inventory)) if (row.item.id === heat.fuelId && left > 0) {const n = Math.min(left, row.count); take(k, n); left -= n;}
            if (action === 'heat') {
                const shaped = work.treatment.stage === 'shaped';
                work.treatment = {...work.treatment, stage: shaped ? 'shaped' : 'heated', at: clock};
                summary = shaped
                    ? `Reheat the shaped metal; quench within ${law.hotMinutes} played minutes. Fuel is spent now.`
                    : `Heat the metal; work or quench within ${law.hotMinutes} played minutes. Fuel is spent now.`;
            } else {
                work.treatment = {stage: 'tempered', at: clock, hardness: 1.05, toughness: 1.1 + .1 * control};
                summary = 'Temper the quenched metal: less hardness, more toughness. Fuel is spent now.';
            }
        } else {
            if (!hot) return block('Heat the metal first; this workpiece has cooled or already settled.');
            if (action === 'shape') {
                if (work.treatment.stage === 'shaped') return block('This hot workpiece has already been shaped.');
                work.treatment = {...work.treatment, stage: 'shaped', toughness: 1 + .1 * control};
                summary = 'Work the hot metal; maker control limits the retained toughness.';
            } else {
                if (chosen?.id !== 'Lamp oil') return block('Select carried Lamp oil as the modeled quench medium.');
                take(request.material);
                work.treatment = {stage: 'quenched', at: clock, hardness: 1.15 + .05 * control, toughness: .8 + .1 * control};
                summary = 'Oil quench: the shell hardens and becomes more brittle. Oil is consumed.';
            }
        }
    } else if (action === 'finish' || action === 'refit') {
        const axis = action === 'finish' ? 'finish' : 'fit', target = round(.25 + .75 * control);
        if (work[axis] >= target) return block('This maker and station cannot improve the existing work.');
        work[axis] = target;
        summary = action === 'finish' ? 'Finish the surface to reduce material wear.' : 'Refit the handling for more precise attacks; no body or armor truth changes.';
    } else if (action === 'hone') {
        if (uses - work.honedAt < law.honingUses) return block(`Use this item meaningfully ${law.honingUses - (uses - work.honedAt)} more times before improving it.`);
        const ceiling = Math.min(250, 100 + skill * 3 + maker.station * 5);
        if (nextQuality >= ceiling) return block('This maker and station cannot improve its current quality.');
        nextQuality = Math.min(ceiling, nextQuality + 1 + Math.floor(control * 2)); work.honedAt = uses;
        summary = `Improve learned handling from ${item.quality}% to ${nextQuality}% quality using ${law.honingUses} or more new uses.`;
    } else if (action === 'swap') {
        const oldId = item.components[request.slot], old = templates[oldId];
        if (!old || !chosen?.tags.component || chosenTemplate?.component_type !== old.component_type || !properties) return block('Choose a carried replacement with the same physical component role.');
        take(request.material);
        // Replaced material is recovered degraded, so repeated swaps cannot
        // manufacture valuable full-grade stock from a worn assembly.
        give(recover(request.slot, 'swap'));
        replaceGearComponentLineage(key, request.slot, request.material);
        key.components = {...key.components, [request.slot]: chosen.id};
        nextQuality = Math.round((item.quality * (parts.length - 1) + (chosen.quality ?? 100)) / parts.length);
        summary = 'Replace the structural component. Identity, condition and provenance stay; the removed part returns at reduced quality.';
    } else if (action === 'repair' || field) {
        if (!maker.durability) return block('Enable equipment durability to track material repairs.');
        if (condition >= cap) return block('This item is already at its best condition.');
        if (!properties || !chosen?.tags.component) return block('Select a carried component as compatible repair material.');
        const same = parts.some(p => p.material_label === chosenTemplate.material_label);
        const compatible = same || parts.some(p => p.material_family === chosenTemplate.material_family);
        if (!compatible) return block('The modeled materials do not form a compatible repair.');
        const efficiency = (field ? law.fieldEfficiency : 1) * (same ? 1 : .5);
        const unit = law.repairUnit * (chosen.quality ?? 100) / 100 * efficiency;
        const units = Math.min(inventory[request.material].count, Math.ceil((cap - condition) / unit));
        if (!units) return block('No compatible repair units are available.');
        take(request.material, units); repair = round(Math.min(cap, condition + units * unit));
        summary = `Restore condition ${round(condition)} → ${repair}/${cap}; ${same ? 'matching material' : 'compatible substitute at half efficiency'}${field ? ', field efficiency' : ''}.`;
    } else if (action === 'salvage') {
        for (const slot of Object.keys(item.components)) give(recover(slot, 'salvage'));
        for (const p of Object.values(work.roles)) give(p.key);
        destroyed = true; summary = 'Dismantle this item. Structural parts lose quality; removable fittings return. The assembled item is consumed.';
    }
    for (const [k, count] of costs) if ((inventory[k]?.count || 0) < count + (k === request.key ? 1 : 0)) return block('The quoted input stock is no longer available.');
    work.history.push({action, maker: maker.id, location: maker.location, at: clock});
    key.quality = nextQuality; key.gearwork = work;
    q.spend = [{key: request.key, count: 1}, ...[...costs].map(([key, count]) => ({key, count}))];
    q.receive = [...returns].map(([key, count]) => ({key, count}));
    if (!destroyed) q.receive.unshift({key: JSON.stringify(key), count: 1});
    if (energy) summary += ` Measured focus steadies control by up to 25 percentage points; spends ${energyCharge(maker.focus.policy, energy)} focus and adds ${maker.focus.policy.strainPerUse} strain. Fuel and oil costs still apply.`;
    return {...q, eligible: true, summary, repair, destroyed, condition, uses, lawRevision: law.revision, reforge: action === 'reforge',reroll:action==='reroll'?request.affix:null, maker: structuredClone(maker), clock, ...(energy ? {energy} : {})};
}
