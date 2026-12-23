import {stableId} from "./simulation_ids.js";
import {validateRiStoneEffect} from './ri_stone_pieces.js';
import {isKeeperColonyEffect} from './gu_keeper_colony.js';
import {isKeeperTimeEffect} from './gu_keeper_time.js';
import {isKeeperWildEffect} from './gu_keeper_wild.js';
import {isGuRefineEffect} from './gu_refiner_registry.js';
import {isKeeperRefinementEffect} from './gu_keeper_refinement.js';
import {isMoonlightTrialEffect} from './gu_keeper_moonlight_trial.js';
import {isKeeperMoveTrialEffect} from './gu_keeper_move_trial.js';
import {isKeeperRainbowEffect} from './world_packs/book_gu_keeper_sustained.js';
import {isCoordinationEffect} from './gu_coordination_trial.js';
import {isKeeperPropagationEffect} from './gu_keeper_propagation.js';
import {isKeeperFixedForgeEffect} from './gu_keeper_fixed_forge.js';
import {isKeeperFusionEffect} from './gu_keeper_fusion.js';
import {isKeeperGoalEffect} from './gu_keeper_goal.js';
import {isKeeperSpiritEffect} from './gu_keeper_spirit.js';
import {isKeeperProcedureEffect} from './gu_keeper_procedure.js';
import {isKeeperAntNestEffect} from './gu_keeper_ant_nest.js';
import {isKeeperAttitudeEffect} from './gu_keeper_attitude.js';
import {isKeeperFixedTravelEffect} from './gu_keeper_immortal_travel.js';
import {isKeeperCooperationEffect} from './gu_keeper_cooperation.js';
import {isHostedWolfEffect} from './gu_hosted_wolf.js';
export {stableId} from "./simulation_ids.js";
import {RF1_POWER,validateRehearsedRecord} from './rehearsed_foe.js';
import {PT_POWER,validatePowerTakingRecord,validateTakenMarks} from './power_taking.js';
import {validateFoundationInteractionEffect,validateFoundationDelivery,validateFoundationInteractionState} from './foundation_interaction_policy.js';
import {validateContainerDefinition,validateContainerEffect,validateContainerState} from './structured_container_runtime.js';
import {validateSituationDefinition, validateSituationEffect, validateSituations, validateKnowledgeBasis} from "./causal_situations.js";
import {evaluateRule} from "./rules.js";
import {check as assert, object as record, natural, finite, copy} from './basics.js';
// The leaf owns these bodies; they stay exported here for the existing importers.
export {assert, record, natural, finite, copy};
import {validateItemKey, validateGameplaySnapshot} from "./gameplay_transactions.js";
import {validateEnergyPolicy, validateEnergyEffect, validateEnergyState} from "./energy_resources.js";
import {validatePursuitDefinition, validatePursuitEffect, validatePursuits} from "./pursuit.js";
import {validateNativeBattle} from "./native_battle_contracts.js";
import {validateCausalStoryJob} from './world_completion_causal_job_validation.js';
import {causalStoryDefinitions} from './causal_story_content.js';
import {validateConstructEffect, validateConstructState} from './temporary_construct.js';
import {validateSourceSuppliers} from './source_suppliers.js';


function validateJsonValue(value, depth) {
    assert(depth < 32, "Simulation data is too deeply nested.");
    if(value === null || typeof value === "boolean" || typeof value === "string") return;
    if(typeof value === "number") {assert(finite(value), "Nonfinite simulation value."); return;}
    assert(Array.isArray(value) || record(value), "Simulation data must be JSON.");
    for(const key of Object.keys(value)) {
        assert(key !== "__proto__" && key !== "constructor" && key !== "prototype", "Unsafe simulation key.");
        const child = value[key];
        if(child === null || typeof child === "boolean" || typeof child === "string") continue;
        try {
            validateJsonValue(child, depth + 1);
        } catch (error) {
            (error.simulationPath ||= []).push(key);
            throw error;
        }
    }
}
export function jsonData(value, depth = 0, owner = 'root') {
    try {
        validateJsonValue(value, depth);
    } catch (error) {
        // Construct the path on failure. Successful save and tick validation stay allocation-free here.
        const path = [owner, ...(error.simulationPath || []).reverse()].join('.');
        error.message += ' At ' + path + '.';
        throw error;
    }
}
export function validatePredicate(rule) {
    if(rule == null) return;
    assert(record(rule), "Invalid simulation requirement.");
    if(rule.all || rule.any) {
        assert(!(rule.all && rule.any) && !rule.not && !rule.fact && Array.isArray(rule.all || rule.any), "Ambiguous requirement.");
        (rule.all || rule.any).forEach(validatePredicate);
    } else if(rule.not) {assert(!rule.fact, "Ambiguous negation."); validatePredicate(rule.not);}
    else assert(typeof rule.fact === "string" && ["eq", "gte", "lte"].includes(rule.op) &&
        (rule.op === "eq" ? ["boolean", "number", "string"].includes(typeof rule.value) : finite(rule.value)), "Invalid predicate.");
}
export function meets(rule, facts) {return !rule || evaluateRule(rule, facts).met;}
function selector(v) {return ["$actor", "$target", "$party"].includes(v) || typeof v === "string" && v.startsWith("$spawn.") && stableId(v.slice(7)) || stableId(v);}
export function numeric(v) {return finite(v) || record(v) && typeof v.fact === "string" && ["scale", "add", "min", "max"].every(k => v[k] == null || finite(v[k])) && (v.min == null || v.max == null || v.min <= v.max);}
// Lazy and hoisted so declarative project compilation can validate through the
// existing native-registry import cycle without weakening any effect checks.
var operations;
function simulationOperations() {return operations ||= new Set(["spawn", "relocate", "fact", "resource", "vital", "body", "item", "transfer", "xp", "reputation", "knowledge", "relationship", "claim", "condition", "life", "source", "faculty", "power", "progress", "title", "equipment", "custody", "unlock", "event", "world", "party", "energy", "observation", "site", "pursuit", "situation", "container", "foundationInteraction", "construct", "guColony", "guTime", "guWild", "guRefinement", "guMoonlightTrial", "guMoveTrial", "guRainbow", "guCoordinate", "guPropagate", "guHostedWolf", "guCooperation", "guFixedTravel", "guAttitude", "guAntNest", "guProcedure", "guSpirit", "guGoal", "guFusion", "guFixedForge", "guRefine"]);}


export function validateSimulationEffect(e) {
    if(e?.type==='riStoneDraw'){validateRiStoneEffect(e);return;}
    assert(record(e) && simulationOperations().has(e.type), `Unsupported simulation effect: ${e?.type}`);
    if(e.actor != null) assert(selector(e.actor), "Invalid effect actor.");
    if(e.origin != null) assert(["source", "faculty"].includes(e.type) && ["unknown", "inherited", "trained", "acquired"].includes(e.origin), "Invalid acquisition origin.");
    if(e.type === "spawn") {
        assert((stableId(e.personId) || stableId(e.instanceKey)) && stableId(e.definitionId), "Invalid new actor identity.");
        if(e.template) {validatePersonDefinition(e.template); assert(e.template.id === e.definitionId && e.template.inventory === "simulation", "Invalid frozen actor template.");}
    }
    if(e.type === "relocate") assert(typeof e.location === "string" && e.location.length > 0, "Invalid actor destination.");
    if(e.target != null) assert(selector(e.target), "Invalid effect target.");
    if(e.type === "fact") assert(["actor", "world", "campaign", "journey"].includes(e.scope) && stableId(e.key) && ["boolean", "number", "string"].includes(typeof e.value), "Invalid fact effect.");
    if(e.type === "guFixedForge") assert(isKeeperFixedForgeEffect(e), "Invalid Fixed Immortal Travel forge effect.");
    if(e.type === "guFusion") assert(isKeeperFusionEffect(e), "Invalid Moonlight fusion effect.");
    if(e.type === "guGoal") assert(isKeeperGoalEffect(e), "Invalid Gu research effect.");
    if(e.type === "guSpirit") assert(isKeeperSpiritEffect(e), "Invalid Fighting Spirit effect.");
    if(e.type === "guProcedure") assert(isKeeperProcedureEffect(e), "Invalid Gu procedure effect.");
    if(e.type === "guAntNest") assert(isKeeperAntNestEffect(e), "Invalid Ant Nest effect.");
    if(e.type === "guAttitude") assert(isKeeperAttitudeEffect(e), "Invalid Attitude Gu effect.");
    if(e.type === "guFixedTravel") assert(isKeeperFixedTravelEffect(e), "Invalid Fixed Immortal Travel effect.");
    if(e.type === "guCooperation") assert(isKeeperCooperationEffect(e), "Invalid Gu cooperation effect.");
    if(e.type === "guHostedWolf") assert(isHostedWolfEffect(e), "Invalid hosted Gu effect.");
    if(e.type === "guPropagate") assert(isKeeperPropagationEffect(e), "Invalid Thunder Potato propagation effect.");
    if(e.type === "guCoordinate") assert(isCoordinationEffect(e), "Invalid Gu coordination effect.");
    if(e.type === "guRainbow") assert(isKeeperRainbowEffect(e), "Invalid Rainbow Light effect.");
    if(e.type === "guMoveTrial") assert(isKeeperMoveTrialEffect(e), "Invalid Gu move trial effect.");
    if(e.type === "guMoonlightTrial") assert(isMoonlightTrialEffect(e), "Invalid Moonlight Gu trial effect.");
    if(e.type === "guRefinement") assert(isKeeperRefinementEffect(e), "Invalid Gu refinement effect.");
    if(e.type === "guWild") assert(isKeeperWildEffect(e), "Invalid wild Gu effect.");
    if(e.type === "guRefine") assert(isGuRefineEffect(e), "Invalid Gu refinement effect for this world.");
    if(e.type === "guTime") assert(isKeeperTimeEffect(e), "Invalid Gu time effect.");
    if(e.type === "guColony") assert(isKeeperColonyEffect(e), "Invalid firefly colony effect.");
    if(e.type === "resource") assert(stableId(e.key) && numeric(e.amount), "Invalid resource effect.");
    if(e.type === "vital") assert(["health", "stamina"].includes(e.key) && numeric(e.amount), "Invalid vital effect.");
    if(e.minimumCapacity!==undefined)assert(e.type==='vital'&&finite(e.minimumCapacity)&&e.minimumCapacity>0, "Invalid supported vital capacity.");
    if(e.type === "body") assert(stableId(e.key) && ["boolean", "number", "string"].includes(typeof e.value), "Invalid body property.");
    if(e.type === "item") {validateItemKey(e.key); assert(Number.isSafeInteger(e.amount) && e.amount !== 0, "Invalid item amount.");}
    if(e.reservationReturn != null) assert(e.reservationReturn === true && (e.type === "item" && e.amount > 0 || e.type === "transfer"), "Invalid reservation return.");
    if(e.type === "transfer" || e.type === "custody") {validateItemKey(e.key); assert(selector(e.from) && selector(e.to) && e.from !== e.to && natural(e.count) && e.count > 0, "Invalid transfer.");}
    if(e.type==='custody'&&e.operation!=null)assert(e.operation==='release'&&selector(e.actor),"A custody release needs its actual creditor actor.");
    if(e.replacementKey != null) {assert(e.type === "custody", "Equivalent returns need a custody contract.");validateItemKey(e.replacementKey);}
    if(e.equivalentKey != null) {assert(e.type === "custody", "Equivalent terms need a custody contract.");validateItemKey(e.equivalentKey);}
    if(e.type === "xp") assert(typeof e.skill === "string" && finite(e.amount) && e.amount > 0, "Invalid native XP.");
    if(e.type === "reputation") assert(typeof e.region === "string" && finite(e.amount), "Invalid native reputation.");
    if(e.type === "knowledge") assert(stableId(e.key) && ["seen", "interpreted", "understood"].includes(e.stage) && typeof e.value === "string", "Invalid knowledge.");
    if(e.type === "relationship") assert(selector(e.target) && stableId(e.axis) && finite(e.amount), "Invalid directed relationship.");
    if(e.type === "claim") assert(stableId(e.key) && ["acquire", "release", "transfer", "settle"].includes(e.operation), "Invalid claim operation.");
    if(e.type === "condition") assert(stableId(e.id) && ["apply", "remove"].includes(e.operation) && (e.duration == null || natural(e.duration) && e.duration > 0), "Invalid condition.");
    if(e.type === "life") assert(["alive", "incapacitated", "dead", "departed"].includes(e.status) && typeof e.reason === "string", "Invalid story-life effect.");
    if(e.type === "source" || e.type === "faculty") assert(stableId(e.sourceId) && ["grant", "remove", "awaken", "activate", "suppress", "develop"].includes(e.operation), "Invalid faculty effect.");
    if(e.supplier != null) assert(["source", "faculty"].includes(e.type) && stableId(e.supplier), "Invalid source supplier.");
    if(e.shifts != null) assert(["source", "faculty"].includes(e.type) && e.operation === "grant" && Array.isArray(e.shifts) && e.shifts.every(x => record(x) && (x.type === "body" && stableId(x.key) && ["boolean", "number", "string"].includes(typeof x.value) || x.type === "condition" && stableId(x.id))), "Invalid source shifts.");
    if(e.type === "construct") validateConstructEffect(e);
    if(e.type === "power") assert(stableId(e.powerId) && ["learn", "copy", "transfer", "remove", "fragment", "refine"].includes(e.operation), "Invalid power acquisition.");
    if(e.type === "power" && e.functions != null) assert(e.operation === "learn" && Array.isArray(e.functions) && e.functions.length > 0 && new Set(e.functions).size === e.functions.length && e.functions.every(f => typeof f === "string" && f.length > 0), "Invalid chosen power design.");
    if(e.type === "progress") assert(stableId(e.track) && stableId(e.field) && finite(e.amount), "Invalid progress effect.");
    if(e.type === "title") assert(stableId(e.id) && ["grant", "remove"].includes(e.operation), "Invalid title.");
    if(e.type === "equipment") {assert(stableId(e.slot), "Invalid equipment slot."); if(e.key != null) validateItemKey(e.key);}
    if(e.type === "unlock") assert(["skill", "recipe", "availability", "flag", "quest"].includes(e.kind) && typeof e.id === "string", "Invalid native unlock.");
    if(e.type === "event") assert(stableId(e.eventId) && natural(e.delay || 0), "Invalid authored event.");
    if(e.type === "world") assert(stableId(e.worldId) && stableId(e.key) && ["boolean", "number", "string"].includes(typeof e.value), "Invalid world state.");
    if(e.type === "party") assert(selector(e.target) && ["join", "leave"].includes(e.operation), "Invalid party membership.");
    if(e.type === "energy") {assert(stableId(e.energyId), "Invalid energy identity."); validateEnergyEffect(e);}
    if(e.type === "observation") assert(e.scope === "world" && stableId(e.key) && stableId(e.as), "Invalid explicit observation.");
    if(e.type === "site") assert(stableId(e.siteId) && e.operation === "open", "Invalid site access effect.");
    if(e.type === "pursuit") validatePursuitEffect(e);
    if(e.type === "situation") validateSituationEffect(e);
    if(e.type === "knowledge") validateKnowledgeBasis(e.basis);
    if(e.type === "container") validateContainerEffect(e);
    if(e.type==='foundationInteraction')validateFoundationInteractionEffect(e);
    if(e.delivery){
        assert(e.type==='vital','Scoped delivery requires an actual vital recipient.');
        validateFoundationDelivery(e.delivery);
    }
    jsonData(e);
}

const families = ["people", "commands", "powers", "advancements", "sites", "events", "controllers", "transitions", "origins", "conditions", "encounters", "energies", "pursuits", "situations", "containers"];
function validatePersonDefinition(d) {
    assert(stableId(d.id) && natural(d.revision) && d.revision > 0 && typeof d.label === "string" && stableId(d.worldId) && typeof d.location === "string" && ["native", "simulation"].includes(d.inventory), "Invalid person binding.");
    if(d.lifePolicy) assert(natural(d.lifePolicy.lifespan) && d.lifePolicy.lifespan > 0 && ["dead", "departed"].includes(d.lifePolicy.ending) && ["refund", "forfeit", "finish"].includes(d.lifePolicy.work), "Invalid authored lifespan/work policy.");
}
// The family each row was checked for: a command's checks do not cover a condition.
const registeredSimulation = new WeakMap();
const referenceTypes = new Set(["container", "energy", "event", "site", "situation", "pursuit"]);
const referencesByDefinition = new WeakMap();
function definitionReferences(definition) {
    let found = referencesByDefinition.get(definition);
    if(found) return found;
    found = [];
    const collect = value => {
        if(Array.isArray(value)) {value.forEach(collect); return;}
        if(!record(value)) return;
        if(referenceTypes.has(value.type)) found.push(value);
        Object.values(value).forEach(collect);
    };
    collect(definition);
    referencesByDefinition.set(definition, found);
    return found;
}
function freeze(v) {if(record(v) || Array.isArray(v)) {Object.values(v).forEach(freeze); Object.freeze(v);} return v;}
export function createSimulationRegistry(definitions = {}) {
    const registry = {};
    if (definitions.situationGenerators) {
        registry.situationGenerators = new Map();
        for (const generator of definitions.situationGenerators) {
            assert(stableId(generator?.id) && typeof generator.validate === "function" &&
                !registry.situationGenerators.has(generator.id), "Invalid or duplicate situation generator.");
            registry.situationGenerators.set(generator.id, Object.freeze({id: generator.id, validate: generator.validate}));
        }
    }
    registry.onEnroll = freeze(copy(definitions.onEnroll || [])); registry.onEnroll.forEach(validateSimulationEffect);
    for(const family of families) {
        registry[family] = new Map();
        for(const d of definitions[family] || []) {
            assert(record(d) && stableId(d.id) && natural(d.revision) && d.revision > 0 && typeof d.label === "string" && !registry[family].has(d.id), `Invalid or duplicate ${family} definition.`);
            // Already validated, copied and frozen by an earlier registry (pack rebuilds).
            if(registeredSimulation.get(d) === family) {registry[family].set(d.id, d); continue;}
            jsonData(d); validatePredicate(d.requires); validatePredicate(d.visibleWhen);
            if(d.audience) assert(family === "commands" && Array.isArray(d.audience) && d.audience.length > 0 && new Set(d.audience).size === d.audience.length && d.audience.every(id => ["$actor","$target"].includes(id) || stableId(id)), "Invalid command audience.");
            for(const key of ["costs", "effects", "onExpire", "onComplete"]) (d[key] || []).forEach(validateSimulationEffect);
            for(const cost of d.costs || []) assert(["item", "resource", "vital", "transfer", "custody", "energy"].includes(cost.type) && !(cost.type==='custody'&&cost.operation==='release') && (cost.type !== "energy" || cost.operation === "use") &&
                (!["item", "resource", "vital"].includes(cost.type) || typeof cost.amount === "object" || cost.amount < 0), "Costs must reserve existing means.");
            const frozen = freeze(copy(d)); registeredSimulation.set(frozen, family); registry[family].set(d.id, frozen);
        }
    }
    for(const d of registry.situations.values()) validateSituationDefinition(d);
    for(const d of registry.people.values()) validatePersonDefinition(d);
    for(const d of registry.energies.values()) validateEnergyPolicy(d);
    for(const d of registry.containers.values()) {validateContainerDefinition(d); assert(registry.energies.has(d.energyId), "Unknown container energy.");}
    for(const d of registry.pursuits.values()) {
        validatePursuitDefinition(d);
        const c=registry.commands.get(d.encounterCommand);
        assert(registry.people.has(d.actorId) && c?.encounterId && c.pursuitId === d.id && c.actorId === d.targetId && c.targetId === d.actorId && c.participants?.includes("$target"), "Invalid pursuit encounter binding.");
    }
    for(const d of registry.commands.values()) {
        if(d.participantsCoLocated!=null)assert(typeof d.participantsCoLocated==='boolean', 'Invalid participant contact policy.');
        assert(natural(d.duration || 0) && ["none", "refund", "forfeit"].includes(d.cancellation || "none"), "Invalid command timing.");
        if(d.durationRecovery!=null)assert(record(d.durationRecovery)&&Object.keys(d.durationRecovery).every(k=>['energyId','minutesPerPart','anchorKnowledge'].includes(k))&&stableId(d.durationRecovery.energyId)&&registry.energies.has(d.durationRecovery.energyId)&&Number.isSafeInteger(d.durationRecovery.minutesPerPart)&&d.durationRecovery.minutesPerPart>0&&d.durationRecovery.minutesPerPart<=1440&&(d.durationRecovery.anchorKnowledge==null||stableId(d.durationRecovery.anchorKnowledge))&&d.duration>0&&!d.durationSinceKnowledge&&!d.fluency,'Invalid energy recovery duration.');
        if(d.durationSinceKnowledge!=null)assert(stableId(d.durationSinceKnowledge)&&d.duration>0&&!d.fluency,'Invalid command time anchor.');
        if(d.fluency !== undefined) assert(d.powerId && natural(d.fluency.floor) && d.fluency.floor >= 1 && d.fluency.floor <= d.duration && natural(d.fluency.halfAt) && d.fluency.halfAt > 0 && Object.keys(d.fluency).length === 2, "Invalid command fluency.");
        assert(d.reservationReturns === undefined || d.reservationReturns === 1, 'Unsupported authored reservation return accounting.');
        if(d.completionRequires || d.completionCoLocated != null) {
            validatePredicate(d.completionRequires);
            assert(d.duration > 0 && ['refund','forfeit'].includes(d.cancellation) && d.completionFailure === d.cancellation && (d.completionCoLocated == null || typeof d.completionCoLocated === "boolean"), "Invalid selected completion support.");
        }
        if(d.siteId) assert(registry.sites.has(d.siteId), "Unknown work site.");
        if(d.powerId) assert(registry.powers.has(d.powerId), "Unknown command power.");
        if(d.encounterId) assert(registry.encounters.has(d.encounterId), "Unknown encounter.");
        if(d.encounterId) assert(!d.siteId && !d.duration && !(d.effects || []).length && !d.outcomes, "An encounter cannot overlap a site job or command outcome.");
        if(d.targetDefinitionId) assert(registry.people.has(d.targetDefinitionId), "Unknown target role.");
        if(d.pursuitId) assert(registry.pursuits.get(d.pursuitId)?.encounterCommand === d.id, "Unsupported pursuit entry command.");
        if(d.participants) assert(Array.isArray(d.participants) && d.participants.length > 0 && new Set(d.participants).size === d.participants.length && d.participants.every(id => ["$actor", "$target", "$party"].includes(id) || stableId(id)), "Invalid participating actors.");
        for(const o of d.outcomes || []) {assert(stableId(o.id) && numeric(o.weight) && (typeof o.weight !== "number" || o.weight >= 0), "Invalid weighted command outcome."); (o.effects || []).forEach(validateSimulationEffect);}
        if(d.outcomes) assert(d.outcomes.length > 0 && (d.outcomes.some(o => typeof o.weight === "object") || d.outcomes.reduce((n,o) => n + o.weight, 0) > 0), "Empty command distribution.");
    }
    for(const d of registry.sites.values()) assert(natural(d.capacity) && d.capacity > 0 &&
        (d.provision == null || typeof d.provision === 'boolean'), "Invalid site capacity or provisioning policy.");
    for(const d of registry.events.values()) {
        assert(natural(d.interval) && d.interval > 0 && natural(d.lifetime || 0) && ["ambient", "offer", "decision"].includes(d.mode), "Invalid event timing.");
        assert(numeric(d.chance ?? 1) && (typeof d.chance !== "number" || d.chance >= 0 && d.chance <= 1), "Invalid event chance.");
        if(d.guaranteeAfter != null) assert(natural(d.guaranteeAfter) && d.guaranteeAfter > 0, "Invalid event guarantee.");
        if(d.maxOccurrences != null) assert(natural(d.maxOccurrences) && d.maxOccurrences > 0, "Invalid event occurrence limit.");
        for(const r of d.responses || []) {
            assert(stableId(r.id) && typeof r.label === "string", "Invalid event response."); validatePredicate(r.requires);
            if(r.requiresIdle != null)assert(typeof r.requiresIdle === "boolean", "Invalid response interruption policy.");
            [...(r.costs || []), ...(r.effects || [])].forEach(validateSimulationEffect);
        }
    }
    for(const d of registry.controllers.values()) {
        assert(registry.people.has(d.actorId) && natural(d.interval) && d.interval > 0 && Array.isArray(d.actions), "Invalid actor controller.");
        for(const a of d.actions) {
            assert(finite(a.priority), "Invalid controller priority."); validatePredicate(a.when);
            const kind = a.kind || "command";
            assert(kind === "command" && registry.commands.has(a.commandId) || kind === "encounter" && registry.encounters.has(a.encounterId) && stableId(a.responseId) || kind === "event" && registry.events.has(a.eventId) && stableId(a.responseId), "Invalid controller action.");
        }
    }
    for(const d of registry.powers.values()) {
        assert(["practice", "design", "investment", "authority", "hybrid"].includes(d.model), "Unsupported power model.");
        validatePredicate(d.execution); assert(finite(d.capacity ?? 1) && (d.capacity ?? 1) >= 0, "Invalid power capacity.");
        for(const c of d.constituents || []) assert(registry.powers.has(c), "Unknown power constituent.");
        for(const b of d.masteryBands || []) assert(finite(b.at) && b.at >= 0 && (b.costScale == null || finite(b.costScale) && b.costScale > 0) && (b.capacity == null || finite(b.capacity) && b.capacity >= 0), "Invalid mastery band.");
        for(const f of Object.values(d.functions || {})) assert(finite(f.capacity) && f.capacity >= 0, "Invalid designed function capacity.");
    }
    for(const d of registry.conditions.values()) {
        if(d.absence!=null)assert(d.absence==='zero', 'Invalid condition absence policy.');
        validatePredicate(d.immunity);
        if(d.interval != null) assert(natural(d.interval) && d.interval > 0, "Invalid condition tick interval.");
        (d.onTick || []).forEach(validateSimulationEffect);
    }
    for(const d of registry.advancements.values()) {
        assert(stableId(d.track) && stableId(d.branch), "Invalid advancement track.");
        for(const p of d.parents || []) assert(registry.advancements.has(p), "Unknown advancement parent.");
    }
    for(const d of registry.encounters.values()) {
        assert(Array.isArray(d.turns) && d.turns.length > 0 && typeof d.lethal === "boolean", "Invalid encounter.");
        (d.settlement || []).forEach(validateSimulationEffect);
        for(const t of d.turns) {
            assert(typeof t.cue === "string" && Array.isArray(t.responses) && t.responses.length > 0, "Invalid encounter turn.");
            for(const r of t.responses) {assert(stableId(r.id), "Invalid encounter response."); validatePredicate(r.requires); validatePredicate(r.visibleWhen); [...(r.costs || []), ...(r.effects || [])].forEach(validateSimulationEffect);}
        }
    }
    for(const d of registry.transitions.values()) {
        assert(["travel", "return", "ascend", "rebirth", "replay"].includes(d.kind), "Invalid campaign transition.");
        assert(stableId(d.worldId), "Invalid destination world.");
        assert(Array.isArray(d.reset || []) && (d.reset || []).every(k => ["journey", "world", "actorFacts", "completions", "sources", "techniques", "body", "resources", "knowledge", "powers", "progression", "relationships", "conditions", "equipment", "native"].includes(k)), "Invalid reset policy.");
    }
    // Validate references in nested responses and outcomes as well as commands.
    // Definitions here are frozen, so where they point never changes. What they
    // point at is looked up in this registry every time.
    for(const family of families) for(const d of registry[family].values()) {
        for(const value of definitionReferences(d)) {
            if(value.type === "container") assert(registry.containers.has(value.containerId), "Unknown authored container.");
            if(value.type === "energy") assert(registry.energies.has(value.energyId), "Unknown authored energy.");
            if(value.type === "event") assert(registry.events.has(value.eventId), "Unknown authored caused event.");
            if(value.type === "site") assert(registry.sites.has(value.siteId), "Unknown authored site.");
            if(value.type === "situation") assert(registry.situations.has(value.situationId), "Unknown authored situation.");
            if(value.type === "pursuit") assert(registry.pursuits.has(value.pursuitId), "Unknown authored pursuit.");
        }
    }
    // Cycle detection makes hybrid/fusion/advancement authoring fail before play.
    for(const [family, key] of [["powers", "constituents"], ["advancements", "parents"]]) {
        const visit = (id, path) => {assert(!path.has(id), `Cyclic ${family} lineage.`); const next = new Set(path).add(id); (registry[family].get(id)[key] || []).forEach(child => visit(child, next));};
        for(const id of registry[family].keys()) visit(id, new Set());
    }
    return Object.freeze(registry);
}

export function createSimulationState(seed = 1) {
    return {schema: 1, seed, enrolledAt: null, people: {}, owners: {}, equipment: {}, custody: {}, knowledge: {}, relationships: {}, claims: {}, faculties: {}, powers: {}, progression: {}, titles: {}, conditions: {}, sites: {}, jobs: [], events: {}, checks: {}, controllers: {}, programs: {}, sessions: {}, party: [], causes: {}, transitions: [], log: []};
}

export function validateSimulationState(s, state, registry) {
    if(s == null) return;
    assert(record(s) && [1,2,3,4,5,6].includes(s.schema) && natural(s.seed) && s.seed > 0 && s.seed <= 0xffffffff && natural(s.enrolledAt) && s.enrolledAt <= state.clock, "Invalid simulation schema/anchor.");
    // Schema 3 is the caused-situation upgrade. Later versions can be
    // entered independently for reservation/learning support before any situation.
    assert(s.schema !== 3 || record(s.situations) && Object.keys(s.situations).length > 0, "Simulation schema3 needs a caused situation.");
    assert(s.pursuits == null || s.schema >= 2, "Pursuits need simulation schema2.");
    validateFoundationInteractionState(state);
    jsonData(s);
    for(const key of ["people", "owners", "equipment", "custody", "knowledge", "relationships", "claims", "faculties", "powers", "progression", "titles", "conditions", "sites", "events", "checks", "controllers", "programs", "sessions", "causes"]) assert(record(s[key]), `Invalid simulation ${key}.`);
    for(const key of ["jobs", "party", "transitions", "log"]) assert(Array.isArray(s[key]), `Invalid simulation ${key}.`);
    const person = id => assert(stableId(id) && s.people[id] && state.actors[id], `Unknown persistent actor ${id}.`);
    validateContainerState(s,state,registry,person);
    validateConstructState(state); validateSourceSuppliers(state);
    validateSituations(s, state, registry, person);
    for(const knowledge of Object.values(s.knowledge)) for(const k of Object.values(knowledge)) validateKnowledgeBasis(k.basis, person, s.situations || {});
    if(s.energies != null) validateEnergyState(s.energies, person, registry);
    for(const [id, p] of Object.entries(s.people)) {
        person(id); assert(["alive", "incapacitated", "dead", "departed"].includes(p.life) && ["native", "simulation"].includes(p.inventory) && typeof p.location === "string" && natural(p.bornAt), "Invalid persistent life/binding.");
        if(registry && id !== "player") assert(registry.people.has(p.definitionId || id), "Unsupported persistent person.");
        for(const [key,v] of Object.entries(p.vitals || {})) assert(["health", "stamina", "max_health", "max_stamina"].includes(key) && finite(v) && v >= 0, "Invalid saved body vitals.");
        if(p.lifePolicy) assert(natural(p.lifePolicy.lifespan) && p.lifePolicy.lifespan > 0 && ["dead", "departed"].includes(p.lifePolicy.ending) && ["refund", "forfeit", "finish"].includes(p.lifePolicy.work), "Invalid saved life policy.");
    }
    for(const [id, inventory] of Object.entries(s.owners)) {
        person(id); assert(s.people[id].inventory === "simulation", "Native inventory cannot have a second owner.");
        validateGameplaySnapshot({[id]: {inventory, skills: {}, reputation: {}}});
    }
    for(const [actor, slots] of Object.entries(s.equipment)) {person(actor); for(const [slot, key] of Object.entries(slots)) {assert(stableId(slot), "Invalid equipment slot."); validateItemKey(key);}}
    for(const [key,c] of Object.entries(s.custody)) {assert(stableId(key) && natural(c.count) && c.count > 0 && natural(c.at) && c.at <= state.clock, "Invalid custody."); person(c.owner); person(c.holder); validateItemKey(c.key);if(c.equivalentKey!=null)validateItemKey(c.equivalentKey);}
    for(const [actor, knowledge] of Object.entries(s.knowledge)) {person(actor); for(const [key, k] of Object.entries(knowledge)) assert(stableId(key) && ["seen", "interpreted", "understood"].includes(k.stage) && typeof k.value === "string" && natural(k.at) && k.at <= state.clock && stableId(k.cause), "Invalid observed knowledge.");}
    for(const [actor, relations] of Object.entries(s.relationships)) {person(actor); for(const [target,r] of Object.entries(relations)) {person(target); assert(record(r.axes) && Array.isArray(r.memories) && r.memories.length <= 32, "Invalid directed memory."); for(const [axis,v] of Object.entries(r.axes)) assert(stableId(axis) && finite(v), "Invalid relationship axis.");}}
    for(const [id,c] of Object.entries(s.claims)) {assert(stableId(id) && ["held", "settled"].includes(c.status) && stableId(c.cause), "Invalid unique claim."); person(c.owner);}
    for(const [actor, records] of Object.entries(s.conditions)) {person(actor); for(const [id,c] of Object.entries(records)) {assert(stableId(id) && (c.expiresAt == null || natural(c.expiresAt)) && finite(c.intensity) && c.intensity >= 0, "Invalid actor condition."); if(c.nextTick != null) {assert(natural(c.nextTick) && c.nextTick >= state.clock && natural(c.interval) && c.interval > 0, "Invalid condition boundary."); c.onTick.forEach(validateSimulationEffect);} if(registry) assert(registry.conditions.has(id), "Unsupported condition.");}}
    for(const [actor, records] of Object.entries(s.faculties)) {person(actor); for(const [id,f] of Object.entries(records)) assert(stableId(id) && state.actors[actor].sources[id] && typeof f.awakened === "boolean" && typeof f.active === "boolean" && typeof f.suppressed === "boolean" && finite(f.development) && f.development >= 0, "Invalid faculty lifecycle.");}
    for(const [actor, powers] of Object.entries(s.powers)) {person(actor); for(const [id,p] of Object.entries(powers)) {if(id===RF1_POWER)validateRehearsedRecord(p,actor);if(id===PT_POWER)validatePowerTakingRecord(p,actor);validateTakenMarks(p);assert(stableId(id) && natural(p.revision) && p.revision > 0 && finite(p.mastery) && p.mastery >= 0 && typeof p.owned === "boolean" && Array.isArray(p.fragments) && natural(p.executions), "Invalid power record."); if(p.design != null) assert(record(p.design) && Array.isArray(p.design.functions) && p.design.functions.every(f => typeof f === "string"), "Invalid saved power design."); if(registry) {assert(registry.powers.has(id), "Unsupported saved power."); for(const f of p.design?.functions || []) assert(registry.powers.get(id).functions?.[f], "Unsupported saved power design.");}}}
    for(const [actor, tracks] of Object.entries(s.progression)) {person(actor); for(const t of Object.values(tracks)) {assert(record(t.values) && record(t.branches) && record(t.receipts), "Invalid progression track."); for(const v of Object.values(t.values)) assert(finite(v) && v >= 0, "Invalid progress value.");}}
    const busy = new Set();
    for(const j of s.jobs) {
        person(j.actorId); assert(stableId(j.id) && !busy.has(j.actorId) && natural(j.due) && j.due >= state.clock && natural(j.sequence) && j.sequence <= state.sequence && stableId(j.commandId) && natural(j.revision) && j.revision > 0 && ["none", "refund", "forfeit"].includes(j.cancellation), "Invalid saved simulation job.");
        if(j.duration!=null)assert(natural(j.duration)&&j.duration>0&&j.duration<=j.due,"Invalid saved job duration.");
        if(j.audience) {assert(Array.isArray(j.audience) && j.audience.length > 0 && new Set(j.audience).size === j.audience.length, "Invalid saved job audience.");j.audience.forEach(person);}
        const participants = j.participants || [j.actorId];
        assert(Array.isArray(participants) && participants.includes(j.actorId) && new Set(participants).size === participants.length, "Invalid reserved participants.");
        for(const id of participants) {person(id); assert(!busy.has(id) && !state.pending.some(p => p.context.actorId === id) && !Object.values(state.actors[id].techniques).some(t => t.practice), "Overlapping participant work."); busy.add(id);}
        [...j.costs, ...j.effects].forEach(validateSimulationEffect);
        if(j.reservationReturns != null) assert(s.schema >= 4 && j.reservationReturns === 1, "Unsupported saved reservation return accounting.");
        if(j.causalStory != null) {
            validateCausalStoryJob(j,state,registry);
            const d = registry ? registry.commands.get(j.commandId) : causalStoryDefinitions.commands.find(d => d.id === j.commandId),
                accepted = state.causalStories?.receipts?.find(r =>
                r.kind === 'accepted_work' && r.actorId === 'player' && r.result?.jobId === j.id);
            assert(d?.group === 'causal_story' && d.duration === 3 && j.id === `simulation:${j.sequence}` &&
                j.context?.actorId === 'player' && j.context.targetId === d.targetId &&
                JSON.stringify(j.participants) === JSON.stringify(['player',d.targetId,'causal.story.nell']) &&
                j.claim === (d.claim || null) && j.siteId === d.siteId &&
                accepted?.cause === j.id && accepted.sequence === j.sequence && natural(accepted.at) && accepted.at <= state.clock &&
                j.due === accepted.at + d.duration && accepted.result.commandId === d.id && accepted.result.duration === d.duration &&
                accepted.result.cancellation === d.cancellation && s.sites[j.siteId]?.reservations[j.id] === 'player',
                'A timed causal counter requires its exact authored participants, actual accepted-work cause and live reservation.');
        }
        if(j.frontierContribution) {
            const contribution=j.frontierContribution, f=state.actors.player.facts;
            const expected=j.commandId==='original_frontier.work_cave_protected'?['Cave room','Nearby cave']:j.commandId==='original_frontier.work_forest_protected'?['Forest','Forest road']:null;
            assert(s.schema>=4&&j.actorId==='player'&&expected&&contribution.schema===1&&contribution.zone===expected[0]&&contribution.parent===expected[1]&&
                natural(contribution.baseline)&&natural(contribution.count)&&contribution.count>contribution.baseline&&natural(contribution.at)&&contribution.at<=state.clock&&
                f['original_frontier.control.encounterReady']===true&&f['original_frontier.control.encounterConsumed']===true&&
                contribution.zone===f['original_frontier.control.encounterZone']&&contribution.parent===f['original_frontier.control.encounterParent']&&
                contribution.baseline===f['original_frontier.control.encounterBaseline']&&contribution.count===f['original_frontier.control.encounterCount']&&contribution.at===f['original_frontier.control.encounterAt'], 'Invalid reserved native encounter contribution.');
        }
        if(j.completionSupport) {
            const support = j.completionSupport;
            assert(s.schema >= 4 && support.schema === 1 && ['refund','forfeit'].includes(support.failure) && support.failure === j.cancellation && typeof support.coLocated === "boolean" && typeof support.location === "string", "Unsupported saved completion support.");
            validatePredicate(support.requires);
        }
        if(registry) assert(registry.commands.has(j.commandId), "Unsupported saved job.");
        if(j.siteId) assert(s.sites[j.siteId]?.reservations[j.id] === j.actorId, "Lost site reservation.");
    }
    for(const [id, site] of Object.entries(s.sites)) {assert(stableId(id) && natural(site.capacity) && site.capacity > 0 && record(site.reservations) && Object.keys(site.reservations).length <= site.capacity, "Invalid site capacity/reservation."); if(site.owner)person(site.owner);for(const job of Object.keys(site.reservations)) assert(s.jobs.some(j => j.id === job && j.siteId === id), "Orphan site reservation.");}
    for(const [id, e] of Object.entries(s.events)) {
        assert(stableId(id) && stableId(e.definitionId) && natural(e.at) && e.at <= state.clock && (e.expiresAt == null || natural(e.expiresAt)) && ["open", "resolved", "expired"].includes(e.status) && ["ambient", "offer", "decision"].includes(e.mode), "Invalid occurrence.");
        if(registry) assert(registry.events.has(e.definitionId), "Unsupported occurrence.");
        person(e.actorId); if(e.targetId) person(e.targetId);
        for(const r of e.responses) {validatePredicate(r.requires);if(r.requiresIdle != null)assert(typeof r.requiresIdle === "boolean", "Invalid saved response interruption policy.");[...(r.costs || []), ...(r.effects || [])].forEach(validateSimulationEffect);}
        e.onExpire.forEach(validateSimulationEffect);
    }
    for(const [id,c] of Object.entries(s.checks)) {
        assert(stableId(id) && natural(c.due) && c.due >= state.clock && natural(c.rng) && c.rng > 0 && c.rng <= 0xffffffff && natural(c.count) && natural(c.interval) && c.interval > 0 && (c.attempts == null || natural(c.attempts)) && (c.misses == null || natural(c.misses)) && (c.occurrences == null || natural(c.occurrences)), "Invalid saved event check.");
        if(c.actorId) person(c.actorId); if(c.targetId) person(c.targetId);
        if(registry) assert(registry.events.has(c.definitionId || id), "Unsupported event check.");
    }
    for(const [id,c] of Object.entries(s.controllers)) {person(c.actorId); assert(stableId(id) && natural(c.due) && (c.due >= state.clock || s.people[c.actorId].life !== "alive") && natural(c.interval) && c.interval > 0, "Invalid controller boundary."); if(registry) assert(registry.controllers.has(c.definitionId || id), "Unsupported controller.");}
    for(const [actor,p] of Object.entries(s.programs)) {person(actor); assert(stableId(p.commandId) && natural(p.remaining) && p.remaining <= 10000 && ["running", "paused", "complete"].includes(p.status), "Invalid bounded automation."); if(registry) assert(registry.commands.has(p.commandId), "Unsupported automation command.");}
    for(const [actor,session] of Object.entries(s.sessions)) {person(actor); assert(Array.isArray(session.turns) && natural(session.turn) && session.turn < session.turns.length && typeof session.lethal === "boolean", "Invalid resumable encounter.");
        if(session.nativeBattle) {
            validateNativeBattle(session.nativeBattle,session,state);
        }
        const participants = session.participants || [actor]; assert(Array.isArray(participants) && participants.includes(actor) && new Set(participants).size === participants.length, "Invalid encounter participants.");
        for(const id of participants) {person(id); assert(!busy.has(id) && !state.pending.some(j => j.context.actorId === id) && !Object.values(state.actors[id].techniques).some(t => t.practice), "Overlapping encounter participants."); busy.add(id);}
        for(const turn of session.turns) for(const r of turn.responses) [...(r.costs || []), ...(r.effects || [])].forEach(validateSimulationEffect); session.settlement.forEach(validateSimulationEffect);}
    if(s.pursuits != null) validatePursuits(s.pursuits,state,registry,person,busy);
    for(const actor of s.party) person(actor);
    assert(new Set(s.party).size === s.party.length && s.log.length <= 100 && s.transitions.length <= 32, "Invalid bounded simulation history.");
}
