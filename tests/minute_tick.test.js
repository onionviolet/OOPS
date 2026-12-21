// What keeps an idle game minute short on a late life. Each shortcut must answer exactly as the long way does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {entriesWhere} from '../src/basics.js';
import {withFactsFrame, readFactsFrame, invalidateFactsInput} from '../src/facts_frame.js';
import {beforeTickPass, packedCopy, tickPassFollows} from '../src/simulation_render.js';
import {advanceSimulation, commitAction, createExpansionState, createContentRegistry, validateExpansionState} from '../src/expansion_engine.js';
import {persistExpansionPlan} from '../src/expansion_persistence.js';
import {enrollSimulation} from '../src/simulation.js';
import {simulationFacts, simulationReasonFacts} from '../src/simulation_effects.js';
import {crushSocialPresentation, crushSocialShown} from '../src/crush_social_views.js';
import {expeditionRegistry, initializeExpedition} from '../src/expedition_content.js';
import {beginTidemark} from '../src/feature_expansion_destination_host.js';
import {featureWavePresentation, routeWavePresentation} from '../src/feature_expansion_wave_host.js';
import {hasRouteOwner} from '../src/known_routes_host.js';
import {worldCompletionSimulationContexts} from '../src/world_completion_runtime.js';
import {knownPeopleView} from '../src/people_knowledge.js';
import {compressText, decompressText} from '../src/save_storage_codec.js';
import {createHarvest, validateHarvestEnvelope} from '../src/harvest.js';

const crowded = () => JSON.parse(readFileSync(new URL('./fixtures/perf/crowded.json', import.meta.url), 'utf8'));

test('entriesWhere returns the pairs a filtered Object.entries would, and none for nothing', () => {
    const rows = {'a.1': 1, b: 2, 'a.2': null, 'a.3': undefined}, keep = k => k.startsWith('a.');
    assert.deepEqual(entriesWhere(rows, keep), Object.entries(rows).filter(([k]) => keep(k)));
    assert.deepEqual(entriesWhere(undefined, keep), []);
});

test('the route map stops early only when no world with a way back exists, and its short list keeps every travel button', () => {
    const owners = ['nestedCampaign', 'bookWorldCampaign', 'motherOfLearning', 'proto23Village', 'featureDestination', 'realmPrototype'];
    assert.equal(hasRouteOwner({}), false); assert.equal(hasRouteOwner(Object.fromEntries(owners.map(k => [k, null]))), false);
    for (const k of owners) assert.equal(hasRouteOwner({[k]: {}}), true, k);
    const context = {actorId: 'player', worldId: 'base.frontier', external: {money: 500}, nativeAlive: true, vitals: {player: {health: 100, stamina: 100}}, equipment: {player: {}},
        gameplay: {player: {inventory: {}, skills: {Climbing: {xp: 0, parent: null, enabled: true}, Perception: {xp: 0, parent: null, enabled: true}}, reputation: {Village: 0}}},
        facts: {location: 'Village', 'village.elderMet': true, 'village.craftsmanMet': true, strength: 12, climbing: 0, kits: 0, rope: 0}};
    const {state} = beginTidemark(initializeExpedition(createExpansionState(1)), expeditionRegistry, context);
    const view = list => list({state, context}, expeditionRegistry).sections, all = view(featureWavePresentation), short = view(routeWavePresentation);
    assert.ok(all.length > 1); assert.deepEqual(short.map(s => s.id), ['destination']);
    assert.ok(short[0].actions.some(a => a.id === 'tidemark.open'));
    assert.deepEqual(short[0], all.find(s => s.id === 'destination'));
});

test('settleReveals fills a revealed panel at once and leaves a closed one waiting', async () => {
    const saved = {MutationObserver: globalThis.MutationObserver, document: globalThis.document, requestAnimationFrame: globalThis.requestAnimationFrame};
    globalThis.MutationObserver = class {observe() {} disconnect() {}}; globalThis.document = {documentElement: {}}; globalThis.requestAnimationFrame = () => 1;
    try {
        const {shownOrDeferred, settleReveals} = await import('../src/panel_reveal.js');
        const open = {a: false, b: false}, drawn = [], draw = {a: () => drawn.push('a'), b: () => drawn.push('b')};
        for(const k of ['a', 'b']) assert.equal(shownOrDeferred(draw[k], () => open[k]), false);
        settleReveals(); assert.deepEqual(drawn, []);
        open.a = true; settleReveals(); assert.deepEqual(drawn, ['a']);
        settleReveals(); assert.deepEqual(drawn, ['a'], 'once');
        open.b = true; settleReveals(); assert.deepEqual(drawn, ['a', 'b']);
    } finally {Object.assign(globalThis, saved);}
});

test('a second display pass is promised only inside a visible tick', () => {
    const saved = globalThis.document;
    try {
        assert.equal(tickPassFollows(), false);
        assert.equal(beforeTickPass(() => {assert.equal(tickPassFollows(), true); return 7;}), 7);
        assert.throws(() => beforeTickPass(() => {throw Error('fixture');}), /fixture/);
        assert.equal(tickPassFollows(), false, 'a failed tick promises nothing');
        globalThis.document = {hidden: true};
        beforeTickPass(() => assert.equal(tickPassFollows(), false, 'a hidden page puts that pass off'));
    } finally {if(saved === undefined) delete globalThis.document; else globalThis.document = saved;}
});

test('a facts frame meets the same context in either order and never a changed one', () => {
    const state = {clock: 1, sequence: 1}, registry = {}, gameplay = {}; let builds = 0;
    const read = context => readFactsFrame(state, context, registry, () => ({build: ++builds})).build;
    withFactsFrame(state, () => {
        assert.equal(read({actorId: 'player', facts: {a: 1, b: 2}, gameplay}), 1);
        assert.equal(read({actorId: 'player', facts: {a: 1, b: 2}, gameplay}), 1);
        assert.equal(read({gameplay, facts: {b: 2, a: 1}, actorId: 'player'}), 1, 'order carries no meaning');
        assert.equal(read({actorId: 'player', facts: {a: 1, b: 3}, gameplay}), 2);
        assert.equal(read({actorId: 'player', facts: {a: 1, c: 2}, gameplay}), 3, 'another name');
        assert.equal(read({actorId: 'player', facts: {a: 1, b: 2, c: undefined}, gameplay}), 4, 'one name more');
        invalidateFactsInput(gameplay);
        assert.equal(read({actorId: 'player', facts: {a: 1, b: 2}, gameplay}), 5);
    });
});

test('reasons read the same facts as a full build for every name their rules use', () => {
    const registry = createContentRegistry({worlds: [{id: 'base.frontier'}], simulation: {commands: [{id: 'fixture.noop', revision: 1, label: 'Wait', effects: []}]}});
    const context = {actorId: 'player', facts: {location: 'Village', met: true}, gameplay: {player: {inventory: {}, skills: {}, reputation: {}}}, external: {money: 3}};
    const state = enrollSimulation(createExpansionState(12), registry, context).state;
    state.actors.player.facts['fixture.fact'] = 4; state.actors.player.completed['fixture.done'] = 1;
    (state.simulation.knowledge.player ??= {})['fixture.known'] = {stage: 'understood', value: 'x', at: 0, cause: 'fixture', basis: {kind: 'observation', attributedTo: 'someone', situationId: 'fixture'}};
    const names = ['location', 'met', 'actor.fixture.fact', 'completed.fixture.done', 'completed.fixture.absent', 'money', 'knowledge.fixture.known.seen',
        'knowledge.fixture.known.understood', 'knowledge.fixture.known.value', 'knowledge.fixture.known.basis', 'knowledge.fixture.known.attributedTo', 'knowledge.fixture.absent.seen'];
    const rules = [{all: names.map(fact => ({fact, op: 'eq', value: true}))}], full = simulationFacts(state, context, registry, rules), some = simulationReasonFacts(state, context, registry, rules, rules);
    for(const name of names) assert.equal(some[name], full[name], name);
    assert.equal(full['knowledge.fixture.known.understood'], true); assert.equal(full['completed.fixture.done'], true); assert.equal(full['actor.fixture.fact'], 4);
});

test('whether the social panel shows agrees with its full view', () => {
    const save = crowded(), state = save.expansion, context = {actorId: 'player', facts: {location: 'Village'}, gameplay: {player: {inventory: {}, skills: {}, reputation: {}}}, external: {money: 5}};
    const agrees = shown => {assert.equal(crushSocialShown(state, expeditionRegistry), shown); assert.equal(!!crushSocialPresentation(state, expeditionRegistry, context).visible, shown);};
    agrees(false);
    const note = value => ({stage: 'seen', value, at: 0, cause: 'fixture'});
    state.actors.player.facts['party.met'] = true; agrees(false);
    state.simulation.knowledge.player['party.lio'] = note('Lio carries parcels.'); agrees(true);
    delete state.actors.player.facts['party.met']; agrees(false);
});

test('each actor joins the player\'s facts, their own and their place, and nothing leaks back', () => {
    const registry = createContentRegistry({worlds: [{id: 'base.frontier'}], simulation: {people: [{id: 'field.worker', revision: 1, label: 'Worker', worldId: 'base.frontier', location: 'Village road', inventory: 'simulation'}]}});
    const state = enrollSimulation(createExpansionState(81), registry, {actorId: 'player', facts: {location: 'Village'}, external: {money: 9}, gameplay: {}}).state;
    const mine = {location: 'Village', shared: 1, zero: 0, gone: 1}, theirs = {shared: 2, zero: -0, own: null, gone: undefined}, contexts = {player: {actorId: 'player', facts: mine}, 'field.worker': {actorId: 'field.worker', facts: theirs}};
    const out = worldCompletionSimulationContexts(state, contexts)['field.worker'].facts;
    for(const [k, v] of Object.entries({...mine, ...theirs, location: 'Village road'})) {assert.ok(Object.hasOwn(out, k), k); assert.ok(Object.is(out[k], v), k);}
    assert.deepEqual(mine, {location: 'Village', shared: 1, zero: 0, gone: 1}); assert.deepEqual(Object.keys(theirs), ['shared', 'zero', 'own', 'gone']);
});

test('one display pass shares the people list without sharing its rows', () => {
    const state = crowded().expansion, facts = {'village.elderMet': true, 'village.craftsmanMet': true}, plain = knownPeopleView(state, facts);
    assert.ok(plain.length > 1);
    withFactsFrame(state, () => {
        const first = knownPeopleView(state, facts); assert.deepEqual(first, plain);
        first[0].name = 'changed'; first.pop();
        assert.deepEqual(knownPeopleView(state, facts), plain);
        assert.equal(knownPeopleView(state, {}).some(p => p.id === 'villageElder'), knownPeopleView({...state}, {}).some(p => p.id === 'villageElder'), 'what the facts decide stays apart');
    });
});

test('a packed copy keeps every key, value and the order', () => {
    const facts = {}; for(let i = 0; i < 1500; i++) facts[`k.${(i * 7919) % 1500}`] = i % 3 ? i : undefined;
    const copy = packedCopy(facts); assert.deepEqual(copy, facts); assert.deepEqual(Object.keys(copy), Object.keys(facts)); assert.notEqual(copy, facts);
});

test('a store that takes the envelope gets the same one whether or not the text is asked for', () => {
    const kept = [];
    const write = options => {const plan = {state: createExpansionState(3), external: {money: 1}}; return persistExpansionPlan(plan, {createSave: () => JSON.stringify({character: {money: 1}, expansion: null}), key: 'test', storage: {setEnvelope: (key, envelope) => kept.push(JSON.stringify(envelope))}, ...options});};
    write({}); write({returnSerialized: false});
    assert.equal(kept.length, 2); assert.equal(kept[0], kept[1]); assert.equal(JSON.parse(kept[0]).expansion.schema, createExpansionState(3).schema);
    let text = null; persistExpansionPlan({state: createExpansionState(3), external: {money: 1}}, {createSave: () => JSON.stringify({character: {money: 1}, expansion: null}), key: 'test', returnSerialized: false, storage: {setItem: (key, value) => {text = value;}}});
    assert.equal(text, kept[0], 'a plain string store always gets the text');
});

test('the stored form of a crowded life keeps its exact characters', () => {
    const text = JSON.stringify(crowded()), packed = compressText(text);
    assert.equal(decompressText(packed), text);
    assert.equal(createHash('sha256').update(packed, 'utf16le').digest('hex'), '560d344d2bb99f08e76770cc1355e0d6304f8e85ebef77ec1b942fbd783e8d80');
});

test('a damaged graded item is refused as a key and as a value, at any depth', () => {
    const bad = JSON.stringify({id: 'Fixture', completeness: 'half'}), harvest = createHarvest();
    validateHarvestEnvelope({harvest, inventories: {person: {main_character: {'{"id":"Bread"}': {count: 1}}}}, note: 'text', n: 3, none: null});
    assert.throws(() => validateHarvestEnvelope({harvest, inventories: {person: {main_character: {[bad]: {count: 1}}}}}));
    assert.throws(() => validateHarvestEnvelope({harvest, jobs: [{reserved: [bad]}]}));
});

test('a plan checked without keeping a copy comes out the same, and a bad state is still refused', () => {
    const owned = () => ({player: {inventory: {}, skills: {Climbing: {xp: 0, parent: null, enabled: true}, Perception: {xp: 0, parent: null, enabled: true}}, reputation: {Village: 0}}});
    const begun = commitAction(initializeExpedition(createExpansionState(1)), expeditionRegistry, 'frontier.inspect', {actorId: 'player', worldId: 'base.frontier',
        external: {money: 102}, gameplay: owned(), facts: {location: 'Village', strength: 12, climbing: 0, kits: 0, rope: 0}});
    const run = options => advanceSimulation(begun.state, expeditionRegistry, 3, begun.external, begun.gameplay, {}, options);
    assert.deepEqual(run({keepCheck: false}), run(undefined));
    const bad = {...run({keepCheck: false}).state, rng: 0};
    for (const keep of [false, true, false]) assert.throws(() => validateExpansionState(bad, expeditionRegistry, {keep}), /random state/);
    assert.throws(() => advanceSimulation(bad, expeditionRegistry, 1, begun.external, begun.gameplay, {}, {keepCheck: false}), /random state/);
});
