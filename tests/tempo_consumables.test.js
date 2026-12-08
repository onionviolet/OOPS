// Consumables as moves in a tempo fight (FCD6, FCD7; Weibao, 2026-11-21: "Consumable usage?", then "send both"). A use row spends a carried
// means (petals), frees the rows it clears (a hungry Gu's blade), goes through the turn order and the log, and the player's own inventory is
// spent once at settlement, in the same commit as the result.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/native_battle.js';
import {expeditionRegistry as registry} from '../src/expedition_content.js';
import {loadExpansionState} from '../src/expansion_engine.js';
import {createFieldFixture, joinField, fieldContext} from '../scripts/field_fixtures.mjs';
import {beginTempoFight, commitTempoMove, tempoView, policyMove, driveTempoFight, TEMPO_DIALS} from '../src/tempo_fight.js';
import {wolfKit} from '../src/tempo_lead_fights.js';
import {tempoOpeners} from '../src/tempo_starters.js';
import {riLeadDayFacts, RI_DAY_DIETS} from '../src/ri_lead_day_facts.js';

const PETALS = JSON.stringify({id: 'book.ri.lead.dorm.petals'}), GU = JSON.stringify({id: 'book.ri.lead.moonglow.moonglow_gu'});
const stats = {attack_points: 45, agility: 5, intuition: 5, defense: 1, attack_count: 1, crit_rate: 0, crit_multiplier: 1.5, stamina_efficiency: 1};
const profile = {stats, attackPower: 8, shield: 0, shieldSkill: 0, emptyStaminaMultiplier: .5};
const reload = state => loadExpansionState(JSON.parse(JSON.stringify(state)), registry);
const battle = plan => plan.state.simulation.sessions.player.nativeBattle;
const move = (plan, context, command) => commitTempoMove(plan.state, registry, {...context, vitals: plan.vitals, gameplay: plan.gameplay}, command);
const HUNGRY = 'The Moonglow Gu is hungry and will not cut. Feed it first.';
const kit = () => ({
    moonblade: {label: 'Moonblade', text: 'A crescent of light.', cost: 5, force: 40, hit: 3, spends: {essence: 4}, blocked: HUNGRY, why: 'A thrown crescent.'},
    feed_moonglow: {label: 'Feed the Moonglow Gu', text: '2 Moon Orchid petals, so its blade will cut.', cost: 4, use: true, spends: {petals: 2}, clears: ['moonblade'],
        once: 'The Moonglow Gu has eaten.', why: 'Two petals a meal.'}});
function fight({petals = 2} = {}) {
    const p = joinField(createFieldFixture()); p.state.simulation.seed = 11;
    p.gameplay.player.inventory[PETALS] = 5; p.gameplay.player.inventory[GU] = 1;
    const context = fieldContext(p, 'Village', {vitals: {player: {health: 200, max_health: 200, stamina: 60, max_stamina: 60}}});
    const begun = beginTempoFight(p.state, registry, context, {id: 'feed-fx', title: 'Wolf at the wall', conditions: {}, stakes: {preset: 'hunt', lethal: true}, terms: {beast: 'finish'},
        fighters: [{id: 'player', name: 'You', side: 'a', speed: 200, hp: 200, maxHp: 200, stamina: 60, maxStamina: 60, profile, perception: 9, stealth: 9,
            moves: ['jab', 'guard', 'withdraw', 'moonblade', 'feed_moonglow'], kit: kit(), means: {essence: 40, petals}, meansLabels: {essence: 'essence', petals: 'Moon Orchid petals'},
            carries: {petals: {key: PETALS, start: petals}}},
        {id: 'w1', name: 'Wolf', side: 'b', speed: 40, hp: 30, maxHp: 30, stamina: 30, tags: ['beast'], profile: {...profile, attackPower: .5}, moves: ['jab'], perception: 1, stealth: 1}]});
    return {begun, context};
}
const view = plan => tempoView(battle(plan));
const row = (plan, id) => view(plan).moves.find(m => m.id === id);

test('feeding is an item move: it costs time, writes one log line, frees the blade, and the save keeps it', () => {
    const {begun, context} = fight();
    const feed = row(begun, 'feed_moonglow');
    assert.equal(feed.item, true, 'shown in the Items row');
    assert.equal(feed.usable, true);
    assert.equal(feed.quote, '2 of 2 Moon Orchid petals');
    assert.equal(feed.cost > 0, true, 'it costs beats');
    assert.equal(row(begun, 'moonblade').usable, false);
    assert.equal(row(begun, 'moonblade').why, HUNGRY);
    const before = battle(begun).fighters.player.ready;
    const fed = move(begun, context, {moveId: 'feed_moonglow'});
    const b = battle(fed);
    assert.ok(b.fighters.player.ready > before, 'the move went through the turn order');
    assert.equal(b.log.filter(l => /^You feed the Moonglow Gu \(2 Moon Orchid petals\)\. Moonblade can be used again\.$/.test(l)).length, 1);
    assert.equal(b.fighters.player.means.petals, 0);
    assert.equal(b.fighters.player.kit.moonblade.blocked, undefined, 'cleared by deleting, so the row still validates');
    assert.deepEqual(b.fighters.player.used, {feed_moonglow: 1});
    assert.equal(fed.gameplay.player.inventory[PETALS], 5, 'the bag is untouched until settlement');
    const restored = reload(fed.state);
    const rb = restored.simulation.sessions.player.nativeBattle;
    assert.equal(rb.fighters.player.means.petals, 0);
    assert.equal(rb.fighters.player.carries.petals.start, 2);
    assert.equal(tempoView(rb).moves.find(m => m.id === 'moonblade').usable, true, 'the blade stays free after reload');
    assert.equal(tempoView(rb).moves.find(m => m.id === 'feed_moonglow').why, 'The Moonglow Gu has eaten.');
});

test('the petals leave the inventory once, at settlement, and nothing else in the bag moves', () => {
    const {begun, context} = fight();
    const fed = move(begun, context, {moveId: 'feed_moonglow'});
    const done = driveTempoFight(fed.state, registry, {...context, vitals: fed.vitals, gameplay: fed.gameplay}, 'aggressive');
    assert.equal(done.state.simulation.sessions.player?.nativeBattle?.schema, undefined, 'the fight ended');
    assert.equal(done.gameplay.player.inventory[PETALS], 3, 'five less the two eaten');
    assert.equal(done.gameplay.player.inventory[GU], 1, 'the Gu itself is not spent');
    const rest = inv => Object.fromEntries(Object.entries(inv).filter(([k]) => k !== PETALS));
    assert.deepEqual(rest(done.gameplay.player.inventory), rest(begun.gameplay.player.inventory), 'nothing else in the bag moved');
});

test('without petals the row is shown blocked with the count, and refusing it changes nothing', () => {
    const {begun, context} = fight({petals: 0});
    const feed = row(begun, 'feed_moonglow');
    assert.equal(feed.usable, false);
    assert.equal(feed.why, 'Needs 2 Moon Orchid petals; 0 left.');
    assert.throws(() => move(begun, context, {moveId: 'feed_moonglow'}), /Needs 2 Moon Orchid petals/);
});

test('Fight on feeds a hungry Gu first, by a dial with its reason', () => {
    const {begun} = fight();
    const pick = policyMove(battle(begun), 'player', 'steady');
    assert.equal(pick.moveId, 'feed_moonglow');
    assert.match(pick.why, /frees Moonblade/);
    TEMPO_DIALS.useToUnblock.value = false;
    try { assert.notEqual(policyMove(battle(begun), 'player', 'steady').moveId, 'feed_moonglow'); } finally { TEMPO_DIALS.useToUnblock.value = true; }
    assert.equal(policyMove(battle(begun), 'player', 'safe').moveId === 'feed_moonglow', false, 'the careful hand-over never spends stock');
});

test('the wolf fights build the feed from the day\'s Moonglow meal rule and write its fed note at settlement', () => {
    const diet = RI_DAY_DIETS.find(d => d.slot === 'moonglow');
    const state = {clock: 5000, actors: {player: {worldId: 'book.ri.lead.world', facts: {}}}, simulation: {knowledge: {player: {}}, people: {}, energies: {}}};
    const context = {gameplay: {player: {inventory: {[GU]: 1}}}, structuredNative: {extensions: [{id: 'book.ri.lead.day'}]}};
    assert.equal(wolfKit(state, {gameplay: context.gameplay, structuredNative: {extensions: []}}).feed_moonglow, undefined, 'no meal row in a life without the day extension, whose note it would write');
    assert.equal(riLeadDayFacts(state)['book.ri.lead.day.moonglow.hungry'], true, 'never fed reads as hungry');
    const k = wolfKit(state, context);
    assert.deepEqual(k.feed_moonglow.spends, {petals: diet.perMeal});
    assert.deepEqual(k.feed_moonglow.clears, ['moonblade']);
    assert.ok(k.moonblade.blocked);
    const pack = tempoOpeners().find(o => o.id === 'ri.wolf.pack');
    const plan = {state, gameplay: {player: {inventory: {}}}};
    pack.after(plan, 'won', {id: 'ri-wolf-pack', startEssence: 0, fighters: {player: {hp: 10, maxHp: 10, means: {essence: 0, petals: 0}, used: {feed_moonglow: 1}}}});
    assert.equal(state.simulation.knowledge.player[diet.fed].at, 5000);
    assert.equal(riLeadDayFacts(state)['book.ri.lead.day.moonglow.hungry'], false, 'fed by the fight');
    assert.equal(wolfKit(state, context).feed_moonglow, undefined, 'a fed Gu offers no meal in the next fight');
});

test('a pack fight that ends without a kill writes no zero-count parts', () => {
    const state = {clock: 10, actors: {player: {worldId: 'book.ri.lead.world', facts: {}}}, simulation: {knowledge: {player: {}}, people: {}, energies: {}}};
    const plan = {state, gameplay: {player: {inventory: {}}}};
    tempoOpeners().find(o => o.id === 'ri.wolf.pack').after(plan, 'withdrawn', {id: 'ri-wolf-pack', startEssence: 0, fighters: {player: {hp: 10, maxHp: 10, means: {essence: 0}}, 'ri.wolf.pack.1': {end: undefined}}});
    assert.deepEqual(plan.gameplay.player.inventory, {}, 'no part rows at zero');
});
