import test from 'node:test';
import assert from 'node:assert/strict';
import {expeditionRegistry as registry} from '../src/expedition_content.js';
import {initializePartyBattle,commitPartyBattleAction} from '../src/party_battle.js';
import {PARTY_HELPER} from '../src/native_battle_contracts.js';
import {createFieldFixture,joinField,fieldCommand,fieldAdvance,fieldContext} from '../scripts/field_fixtures.mjs';
import {readCreditRule, shareCredit} from '../src/shared_credit.js';
import {VILLAGE_CREDIT, creditCases} from '../src/data/shared_credit.js';
import {partyCredit} from '../src/party_credit.js';

const rules = [['village', VILLAGE_CREDIT], ...creditCases.map(c => [c.id, c.rule])];
const member = (id, level = 0, present = true) => ({id, level, present});

test('every world row runs the one credit law: positive shares, the group shift and a fixed or growing pool', () => {
    for (const [id, rule] of rules) {
        readCreditRule(rule);
        const solo = shareCredit(rule, {base: 10, opponentLevel: 0, members: [member('a')]});
        assert.equal(solo.shares[0].xp, 10, id + ' solo takes the whole reward at an even match');
        const party = shareCredit(rule, {base: 10, opponentLevel: 0, members: [member('a'), member('b'), member('c')]});
        assert.ok(party.shares.every(s => s.xp > 0), id);
        assert.ok(party.shares[0].slice < 10, id + ' a party dilutes each slice');
        assert.equal(shareCredit(rule, {base: 10, opponentLevel: 0, members: [member('a', 0, false)]}).shares.length, 0);
    }
});

test('held-out cases cite census records and show their stated shapes', () => {
    for (const c of creditCases) for (const [id, locator] of c.sources) { assert.match(id, /^[a-z]+\.[a-z]+\.[a-z0-9-]+$/); assert.ok(locator.length < 30); }
    assert.ok(new Set(creditCases.map(c => c.sources[0][0].split('.')[0])).size >= 2);
    const az = creditCases.find(c => c.id === 'azarinth');
    const solo = shareCredit(az.rule, {base: 10, opponentLevel: 0, members: [member('a')]}).shares[0].xp;
    const five = shareCredit(az.rule, {base: 10, opponentLevel: 0, members: 'abcde'.split('').map(id => member(id))}).shares;
    assert.ok(Math.abs(solo / five[0].slice - 5) < 1e-9, 'a solo holder earns five times a member of five');
    assert.ok(five[0].xp > five[0].slice, 'a group still earns a bonus against a far stronger opponent because its gap threshold is lower');
    const far = shareCredit(az.rule, {base: 10, opponentLevel: 40, members: 'abcde'.split('').map(id => member(id))}).shares[0];
    assert.ok(far.factor > 1);
    const bd = creditCases.find(c => c.id === 'dragoneye');
    const pair = shareCredit(bd.rule, {base: 10, opponentLevel: 0, members: [member('holder'), member('beast')], bonded: bd.bonded}).shares;
    for (const s of pair) assert.ok(s.fromPartner > 0, 'a bonded pair shares both ways');
    assert.equal(pair[0].xp, pair[1].xp);
});

test('the Village contest: a pair, a partner who stepped out, and one who was released', () => {
    const win = partyCredit({playerLevel: 0, helperStatus: 'active', result: 'won'});
    assert.deepEqual(win.shares.map(s => s.id), ['player', PARTY_HELPER]);
    assert.ok(win.shares[0].xp > 12 && win.shares[0].fromPartner > 0 && win.shares[1].fromPartner > 0);
    assert.match(win.line, /you \d+(\.\d)? XP, Lio \d+(\.\d)? XP/);
    const solo = partyCredit({playerLevel: 0, helperStatus: 'released', result: 'won'});
    assert.deepEqual(solo.shares.map(s => s.id), ['player']);
    assert.match(solo.line, /whole reward is yours/);
    assert.ok(partyCredit({playerLevel: 0, helperStatus: 'yielded', result: 'won'}).shares.length === 2, 'a partner who yielded still took part');
    assert.equal(partyCredit({playerLevel: 0, helperStatus: 'active', result: 'lost'}), null);
    assert.ok(partyCredit({playerLevel: 9, helperStatus: 'active', result: 'won'}).shares[0].xp < win.shares[0].xp, 'a higher level earns less for the same opponent');
});

const context = p => fieldContext(p, 'Village', {vitals: {player: {health: 30 - (p.native?.hpToFull || 0), max_health: 30, stamina: 30 - (p.native?.staminaToFull || 0), max_stamina: 30}}});
const fighter = {attackPower: 8, stats: {attack_points: 10000, agility: 5, intuition: 5, defense: 1, attack_count: 1, crit_rate: 0, crit_multiplier: 1, stamina_efficiency: 1}, shield: 0, shieldSkill: 0};
const fighters = {player: {...fighter, attackPower: 100}, roadRival: fighter, partyPartner: fighter};
const begin = () => {
    let p = joinField(createFieldFixture());
    p = fieldAdvance(fieldCommand(fieldCommand(p, 'party.meet'), 'rival.begin'), 3);
    return initializePartyBattle(p.state, registry, {requestId: p.state.simulation.pursuits['frontier.road_rival'].request.id}, context(p));
};

test('a won road contest settles credit once from the saved record and keeps Lio\'s share on his own actor', () => {
    const p = begin(), session = p.state.simulation.sessions.player;
    const won = commitPartyBattleAction(p.state, registry, {actorId: 'player', type: 'strike', targetId: 'roadRival', sessionId: session.id, sequence: p.state.sequence,
        action: session.nativeBattle.actions, fighters}, {...context(p), levels: {player: 0}});
    assert.equal(won.state.actors.player.facts['party.lastResult'], 'won');
    assert.deepEqual(won.credit.shares.map(s => s.id), ['player', PARTY_HELPER]);
    assert.equal(won.state.actors[PARTY_HELPER].facts['party.xp'], Math.round(won.credit.shares[1].xp * 100) / 100);
    assert.equal(won.state.actors.player.facts['party.xp'], undefined);
    assert.throws(() => commitPartyBattleAction(won.state, registry, {actorId: 'player', type: 'strike', targetId: 'roadRival', sessionId: session.id, sequence: won.state.sequence, action: 1, fighters}, context(won)));
});
