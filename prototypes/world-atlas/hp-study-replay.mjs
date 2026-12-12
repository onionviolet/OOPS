// Isolated native command exercise. Never accept saves, draft text or game
// commands from the browser. Only the published numerical results leave here.
import {applySituationEffect} from '../../src/causal_situations.js';
import {createContentRegistry, createExpansionState} from '../../src/expansion_engine.js';
import {advanceSimulationBoundary, commitSimulationCommand, enrollSimulation} from '../../src/simulation.js';
import {HP_LIBRARY_ACTIONS, HP_LIBRARY_COMMANDS, HP_LIBRARY_WORK, HP_LIBRARY_NOTE} from '../../src/hp_library_work.js';
import {HP_LEAD_DAY_COMMANDS} from '../../src/world_packs/book_hp_lead_day.js';
import {HP_SET_ITEM, HP_MARKED_ITEM, hpDayFacts, hpDayExamInputs} from '../../src/book_world_hp_day.js';
import {hpLessonFacts} from '../../src/book_world_hp_lessons.js';

const worldId = 'book.hp.lead.world', location = 'book.hp.lead.school_hall';
const key = id => JSON.stringify({id});

export function studyReplay(hasNotes) {
    const situationId = 'book.hp.lead.situation';
    const registry = createContentRegistry({
        worlds:[{id:'base.frontier', label:'Home'}, {id:worldId, label:'Hogwarts'}],
        simulation:{situations:[{id:situationId, revision:1, label:'School exercise', initialPhase:'present',
            phases:['present'], privateTruth:{role:'fixture'}, participants:['player'],
            context:{worldId, instanceId:'fixture.school', continuityId:situationId, eraId:'fixture.term', regionId:location}}],
            commands:[...HP_LIBRARY_COMMANDS, ...HP_LEAD_DAY_COMMANDS], people:[],
            powers:[{id:'book.hp.lead.levitation', revision:1, label:'Levitation', model:'practice', capacity:1, cooldown:0}]},
    });
    const state = createExpansionState(1);
    state.actors.player.worldId = worldId;
    state.worlds[worldId] = {facts:{}, resources:{}, completed:{}};
    state.actors.player.facts = {'hp.lead.atSchool':true, 'hp.lead.house':'gryffindor'};
    // Match the established in-term library exercise. Both runs start with the same assignment.
    const start = state.clock = 65 * 1440 + 60;
    const inventory = {[key(HP_SET_ITEM('astronomy'))]:1};
    if (hasNotes) inventory[key(HP_LIBRARY_NOTE)] = 1;
    const context = {actorId:'player', worldId, facts:{location}, external:{},
        vitals:{player:{health:100, stamina:100, max_health:100, max_stamina:100}},
        gameplay:{player:{inventory, skills:{}, reputation:{}}}};
    let live = enrollSimulation(state, registry, context);
    applySituationEffect(live.state,{type:'situation',situationId,operation:'begin'},registry.simulation,'fixture.school');
    live.state.simulation.knowledge.player ||= {};
    live.state.simulation.knowledge.player['book.hp.lead.opening'] =
        {at:0, stage:'understood', value:'School exercise', cause:'fixture'};
    const current = () => ({...context, ...live, facts:{location, ...hpLessonFacts(live.state),
        ...hpDayFacts(live.state, {gameplay:live.gameplay}),
        ['structured.extension.' + HP_LIBRARY_WORK + '.admitted']:true,
        'structured.extension.book.hp.lead.day.admitted':true}});
    const id = hasNotes ? HP_LIBRARY_ACTIONS.homework : 'book.hp.lead.day.homework_astronomy';
    live = commitSimulationCommand(live.state, registry, {id}, current());
    const job = live.state.simulation.jobs.find(j => j.commandId === id);
    live.state.clock = job.due;
    advanceSimulationBoundary(live, registry, {player:current()});
    const items = live.gameplay.player.inventory;
    const marked = items[key(HP_MARKED_ITEM('astronomy'))];
    if (marked !== 1 || items[key(HP_SET_ITEM('astronomy'))]) throw Error('Assignment did not settle');
    return {minutes:live.state.clock-start, marked, understanding:hpDayExamInputs(live.gameplay,'astronomy').understanding};
}
