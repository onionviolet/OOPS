import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/native_battle.js';
import {expeditionRegistry as registry} from '../src/expedition_content.js';
import {loadExpansionState} from '../src/expansion_engine.js';
import {joinField, fieldContext} from '../scripts/field_fixtures.mjs';
import {beginTempoFight, commitTempoMove, tempoView} from '../src/tempo_fight.js';

const stats = {attack_points: 45, agility: 5, intuition: 5, defense: 0, attack_count: 1, crit_rate: 0, crit_multiplier: 1.5, stamina_efficiency: 1};
const profile = {stats, attackPower: 8, shield: 0, shieldSkill: 0, emptyStaminaMultiplier: .5};
const battle = state => state.simulation.sessions.player.nativeBattle;
const reload = plan => loadExpansionState(JSON.parse(JSON.stringify(plan.state)), registry);

function trial(player = {}, foe = {}) {
    const starting = joinField();
    const context = fieldContext(starting, 'Village', {
        vitals: {player: {health: 60, max_health: 60, stamina: 60, max_stamina: 60}},
    });
    let plan = beginTempoFight(starting.state, registry, context, {
        id: 'meter-trial', title: 'Meter trial', stakes: {preset: 'brawl'},
        fighters: [
            {id: 'player', side: 'a', name: 'You', hp: 60, maxHp: 60, speed: 200,
                stamina: 60, maxStamina: 60, profile, ...player},
            {id: 'opponent', side: 'b', name: 'The sentry', hp: 30, maxHp: 30, speed: 35,
                stamina: 30, profile: {...profile, attackPower: .2}, moves: ['jab'], ...foe},
        ],
    });
    return {
        current: () => plan,
        move(id) {
            plan = commitTempoMove(plan.state, registry, {...context, vitals: plan.vitals, gameplay: plan.gameplay}, {moveId: id});
            return plan;
        },
    };
}

test('a torn bar starts below full health and regains capacity before it regains HP', () => {
    const session = trial({hp: 42, torn: 18, moves: ['tend', 'bind_wound']});
    const before = session.current();
    assert.equal(before.native.hpToFull, 18);
    assert.equal(before.vitals.player.health, 42);
    assert.throws(() => session.move('tend'), /Bind the tear/);
    const bound = session.move('bind_wound');
    assert.equal(battle(reload(bound)).fighters.player.torn, 0);
    assert.ok(bound.vitals.player.health <= 42);
    assert.ok(session.move('tend').vitals.player.health > 42);
});

test('reading the ink outline reveals a health assessment and unlocks its strike', () => {
    const session = trial({moves: ['read_stance', 'strike_opening']}, {ink: 'unread'});
    const before = tempoView(battle(session.current().state));
    assert.equal(before.foes[0].hurt, 'unread');
    assert.equal(before.foes[0].hp, undefined);
    assert.equal(before.moves.find(move => move.id === 'strike_opening').usable, false);
    assert.throws(() => session.move('strike_opening'), /Read the stance first/);
    const after = tempoView(battle(reload(session.move('read_stance'))));
    assert.equal(after.foes[0].hurt, 'fresh');
    assert.equal(after.moves.find(move => move.id === 'strike_opening').usable, true);
});

test('a prism only takes the matching attack family and keeps the remaining band on reload', () => {
    const session = trial({
        moves: ['swing', 'ray'], means: {essence: 8},
        kit: {ray: {label: 'A ray', text: 'A light strike.', cost: 3, hit: 2, force: 30, spends: {essence: 1}}},
    }, {facets: [{id: 'impact', hp: 1, max: 1}, {id: 'power', hp: 1, max: 1}]});
    const initialMoves = tempoView(battle(session.current().state)).moves;
    assert.deepEqual(initialMoves.find(move => move.id === 'swing').bands, {opponent: 'impact'});
    assert.equal(initialMoves.find(move => move.id === 'ray').bands, undefined);
    assert.equal(battle(session.move('ray').state).fighters.opponent.facets[0].hp,1);
    for(let tries=0; tries<7 && battle(session.current().state).fighters.opponent.facets[0].hp; tries++) session.move('swing');
    const middle = battle(reload(session.current())).fighters.opponent;
    assert.deepEqual(middle.facets.map(band => band.hp), [0, 1]);
    assert.equal(middle.hp, 30);
    const nextMoves = tempoView(battle(session.current().state)).moves;
    assert.equal(nextMoves.find(move => move.id === 'swing').bands, undefined);
    assert.deepEqual(nextMoves.find(move => move.id === 'ray').bands, {opponent: 'power'});
    for(let tries=0; tries<7 && battle(session.current().state).fighters.opponent.facets[1].hp; tries++) session.move('ray');
    const end = battle(session.current().state).fighters.opponent;
    assert.deepEqual(end.facets.map(band => band.hp), [0, 0]);
    assert.equal(end.hp, 30);
});
