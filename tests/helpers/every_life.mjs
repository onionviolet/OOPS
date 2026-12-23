// Every life the game offers, registered through the game's own registration, and a player that walks each one to reach its work.
import {expeditionRegistry as registry} from '../../src/expedition_content.js';
import {createStructuredNativeRegistration} from '../../src/structured_native_registration.js';
import {registerBookBeginnings} from '../../src/book_world_beginning_registration.js';
import {createStructuredBeginningChoices} from '../../src/structured_beginning_choice.js';
import {createLocalLivelihoodContent} from '../../src/local_livelihood_content.js';
import {createWarmHandStartContent} from '../../src/warm_hand_start_content.js';
import {createLanternLoanStartContent} from '../../src/lantern_loan_start_content.js';
import {createSlakeBenchStartContent} from '../../src/slake_bench_start_content.js';
import {createExpansionState, advanceSimulation} from '../../src/expansion_engine.js';
import {adoptStructuredExtension, beginStructuredCampaign, planStructuredSelection, structuredCampaignView} from '../../src/structured_pack_runtime.js';
import {structuredAdmittedLocations, structuredContainerBindings} from '../../src/structured_pack_extensions.js';
import {cancelSimulationJob, commitSimulationCommand, previewSimulationCommand} from '../../src/simulation.js';
import {publishJobRecords} from '../../src/job_records.js';

export {registry};
let loaded = null;
export const everyLife = () => loaded ||= registerAll();
async function registerAll() {
    const lives = new Map(), blank = id => ({id, connected_locations: [], getAvailabilityComponent: () => ({})});
    const register = createStructuredNativeRegistration({registry, locations: {}, items: {}, inventories: {}, availabilities: {location: {}, item: {}, skill: {}},
        definitions: lives, makeLocation: l => blank(l.id), makeItem: i => blank(i.id), makeInventory: () => ({})});
    for (const make of [createLocalLivelihoodContent, createWarmHandStartContent, createLanternLoanStartContent, createSlakeBenchStartContent]) await register(make());
    await registerBookBeginnings(register, createStructuredBeginningChoices(lives),
        {registry, state: () => null, calendarMinute: () => 0, read: () => null, command() {}});
    return lives;
}
export const commandsOf = d => [...d.simulation.commands, ...(d.extensions || []).flatMap(e => e.commands || [])];

/** One life at one moment. Every act returns a new moment, so a job can be tried and the walk can go on from before it. */
export class Life {
    constructor(d, plan, record, base, whole = d) { Object.assign(this, {d, plan, record, base, whole}); }
    static begin(d, seed) {
        const base = {registry, actorId: 'player', worldId: 'base.frontier', nativeAlive: true, nativeReady: true, busy: false,
            nativeBody: {id: 'native.body', ownerId: 'player', controllerId: 'player', form: 'human', lifeStage: 'adult'},
            facts: {location: 'Village'}, external: {money: 0}, equipment: {player: {}},
            gameplay: {player: {inventory: {}, skills: {}, reputation: {}}}, vitals: {player: {health: 100, max_health: 100, stamina: 100, max_stamina: 100}}};
        const chosen = planStructuredSelection(createExpansionState(seed), d, base);
        const {plan, record} = beginStructuredCampaign(chosen.plan.state, d, base, null, chosen.selection);
        plan.vitals ??= structuredClone(base.vitals);
        return new Life(d, plan, record, base);
    }
    context(id) {
        const {plan, base, d, record} = this, me = plan.state.simulation.people.player;
        return {...base, worldId: d.world.id, facts: {location: me.location}, gameplay: plan.gameplay, external: plan.external, vitals: plan.vitals,
            // The game keeps what a shelf or a sleeve holds beside the hero's bag, and reads the hero's own hands.
            inventoryOwners: plan.ownership || Object.fromEntries([...d.simulation.containers || [], ...(d.extensions || []).flatMap(e => e.containers || [])].map(c => [c.id, {}])), nativeBody: {...me.body, hands: 2, channel: 1, control: 9, mobile: true},
            targetId: registry.simulation.commands.get(id)?.targetId, structuredNative: {...record, bound: true, bodyId: me.body.id}};
    }
    then(plan) {
        // Time hands health and stamina back as the distance from full, which the game then applies to the hero.
        if (!plan.vitals) { const v = structuredClone(this.plan.vitals), n = plan.native || {}; plan.vitals = v; for (const [key, gap] of [['health', n.hpToFull], ['stamina', n.staminaToFull]]) if (gap != null) v.player[key] = Math.max(0, v.player[`max_${key}`] - gap); }
        if (!plan.ownership && this.plan.ownership) plan.ownership = structuredClone(this.plan.ownership);
        publishJobRecords(plan); return new Life(this.d, plan, this.record, this.base, this.whole); }
    can(id) { try { return previewSimulationCommand(this.plan.state, registry, id, this.context(id)).eligible; } catch { return false; } }
    start(id) { return this.then(commitSimulationCommand(this.plan.state, registry, {id}, this.context(id))); }
    cancel(id) { return this.then(cancelSimulationJob(this.plan.state, registry, id, this.context())); }
    step(minutes) {
        const c = this.context();
        return this.then(advanceSimulation(this.plan.state, registry, minutes, this.plan.external, this.plan.gameplay, {player: {...c, vitals: c.vitals.player}}));
    }
    moved(location) { const plan = structuredClone(this.plan); plan.state.simulation.people.player.location = location; return new Life(this.d, plan, this.record, this.base, this.whole); }
    adoptAll() {
        let life = this;
        for (const e of this.d.extensions || []) if (!life.record.extensions?.some(x => x.id === e.id)) try {
            const {plan, record} = adoptStructuredExtension(life.plan.state, this.d, life.record, {id: e.id, revision: e.revision, contentHash: e.contentHash}, life.context());
            life = new Life(this.d, {...life.plan, ...plan, vitals: plan.vitals || life.plan.vitals, gameplay: plan.gameplay || life.plan.gameplay, external: plan.external || life.plan.external}, record, this.base);
        } catch { /* its own requirement is not met yet */ }
        return life;
    }
    view() { return {...structuredCampaignView(this.plan.state, this.d, this.record, this.context()), canWrite: true}; }
    /** The same life with this one action within reach: every chapter open, its gates lifted, the means in hand, `outcome` certain to be drawn. */
    within(command, outcome = null) {
        const open = {all: []}, lifted = {...registry.simulation.commands.get(command.id), requires: open, visibleWhen: undefined, completionRequires: command.completionRequires && open, once: false};
        delete lifted.visibleWhen; if (!command.completionRequires) delete lifted.completionRequires;
        if (outcome) lifted.outcomes = lifted.outcomes.map(o => ({...o, weight: o.id === outcome ? 1 : 0}));
        registry.simulation.commands.set(command.id, lifted);
        const plan = structuredClone(this.plan), own = plan.gameplay.player, me = plan.state.actors.player, s = plan.state.simulation; s.energies ||= {};
        const all = [...command.costs || [], ...command.effects || [], ...(command.outcomes || []).flatMap(o => o.effects || [])], bag = id => id === 'player' || id === '$actor' || id == null ? own.inventory : s.owners?.[id];
        for (const e of all) {
            const need = 9 * -(e.amount || 0);
            if (e.type === 'item' && need > 0 && bag(e.actor)) bag(e.actor)[e.key] = (bag(e.actor)[e.key] || 0) + need;
            else if (e.type === 'transfer' && bag(e.from)) bag(e.from)[e.key] = (bag(e.from)[e.key] || 0) + 9 * e.count;
            else if (e.type === 'resource' && need > 0) { if (e.native) plan.external.money += need; else me.resources[e.key] = Math.min(e.capacity ?? Infinity, (me.resources[e.key] || 0) + need); }
            else if (e.type === 'xp' && !own.skills[e.key || e.skill]) own.skills[e.key || e.skill] = {enabled: true, xp: 0};
            else if (e.type === 'energy' && e.operation !== 'learn' && registry.simulation.energies.has(e.energyId)) {
                const {recoverHint, ...policy} = structuredClone(registry.simulation.energies.get(e.energyId));
                (s.energies.player ||= {})[e.energyId] ||= {policy, reserve: 0, strain: 0};
            }
        }
        for (const e of Object.values(s.energies?.player || {})) { e.reserve = e.policy.capacity; e.strain = 0; }
        if (command.powerId) (s.powers.player ||= {})[command.powerId] ||= {revision: registry.simulation.powers.get(command.powerId).revision, owned: true, mastery: 0, fragments: [], executions: 0, readyAt: 0};
        if (command.location) s.people.player.location = command.location;
        if (command.targetId && s.people[command.targetId]) s.people[command.targetId].location = s.people.player.location;
        for (const id of command.participants || []) if (s.people[id]) s.people[id].location = s.people.player.location;
        const d = this.whole, only = rows => d.expeditions ? rows : rows.filter(c => c.id === command.id).map(() => lifted), record = structuredClone(this.record);
        if (d.extensions?.length) {
            record.extensions = d.extensions.map(({id, revision, contentHash}) => ({id, revision, contentHash}));
            record.locationIds = structuredAdmittedLocations(d, record).map(l => l.id);
            const held = structuredContainerBindings(d, record); if (held.length) record.containerBindings = held;
        }
        return new Life({...d, simulation: {...d.simulation, commands: only(d.simulation.commands)}, extensions: d.extensions?.map(e => ({...e, commands: only(e.commands || [])}))}, plan, record, this.base, d);
    }
    get jobs() { return this.plan.state.simulation.jobs.filter(j => j.actorId === 'player'); }
}
