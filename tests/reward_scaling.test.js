import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyFamiliarity, familiarityFactor, levelGapFactor, readFamiliarity, readRewardRule, recordKill, rewardFactor, scaleReward,
    FAMILIARITY_KINDS} from '../src/reward_scaling.js';
import {VILLAGE_REWARD, rewardCases} from '../src/data/reward_scaling.js';

const rules = [['village', VILLAGE_REWARD], ...rewardCases.map(c => [c.id, c.rule])];

test('every world row runs the one law: graded, continuous, floored and exact at an even match', () => {
    for (const [id, rule] of rules) {
        readRewardRule(rule);
        assert.equal(levelGapFactor(rule, 0), 1, id);
        let last = 0;
        for (let gap = -250; gap <= 250; gap += 0.5) {
            const f = levelGapFactor(rule, gap);
            assert.ok(f >= last - 1e-12, `${id} rises with the gap`);
            last = f;
        }
        const low = rewardFactor(rule, {holderLevel: 500, opponentLevel: 0, familiarity: 999});
        assert.ok(low.factor >= rule.floor && low.factor > 0, `${id} never switches off`);
        const high = scaleReward(rule, 10, {holderLevel: 0, opponentLevel: 500});
        assert.ok(high.amount > 10, `${id} pays more above you`);
    }
});

test('familiarity decays toward its floor and a first kill pays in full', () => {
    for (const [id, rule] of rules) {
        assert.equal(familiarityFactor(rule, 0), 1, id);
        assert.ok(familiarityFactor(rule, 5) < familiarityFactor(rule, 1));
        assert.ok(familiarityFactor(rule, 1e6) >= rule.familiarity.floor);
    }
});

test('held-out cases cite census records from at least two worlds with locators and no prose', () => {
    const worlds = new Set(rewardCases.map(c => c.id));
    assert.ok(worlds.size >= 2);
    for (const c of rewardCases) {
        for (const [id, locator] of c.sources) assert.match(id, /^[a-z]+\.[a-z]+\.[a-z0-9-]+$/), assert.ok(locator.length < 30);
        for (const gap of c.gaps) assert.ok(levelGapFactor(c.rule, gap) > 0);
    }
    assert.ok(levelGapFactor(rewardCases[0].rule, 140) > levelGapFactor(rewardCases[0].rule, 10));
});

test('the Village row: worked values', () => {
    assert.equal(scaleReward(VILLAGE_REWARD, 8, {holderLevel: 5, opponentLevel: 5}).amount, 8);
    assert.ok(Math.abs(scaleReward(VILLAGE_REWARD, 10, {holderLevel: 0, opponentLevel: 3}).amount - 12.5) < 1e-9);
    assert.ok(Math.abs(scaleReward(VILLAGE_REWARD, 10, {holderLevel: 5, opponentLevel: 0}).amount - 5) < 1e-9);
});

test('familiarity state is bounded, additive and reads legacy saves as empty', () => {
    assert.deepEqual(readFamiliarity(undefined), emptyFamiliarity());
    let state = emptyFamiliarity();
    for (let i = 0; i < FAMILIARITY_KINDS + 10; i++) state = recordKill(state, 'kind' + i);
    assert.equal(Object.keys(state.kills).length, FAMILIARITY_KINDS);
    assert.ok(!('kind0' in state.kills));
    state = recordKill(recordKill(state, 'Wolf rat'), 'Wolf rat');
    assert.equal(state.kills['Wolf rat'], 2);
    assert.deepEqual(readFamiliarity(JSON.parse(JSON.stringify(state))), state);
    assert.throws(() => readFamiliarity({schema: 'x', kills: {}}));
    assert.throws(() => readFamiliarity({schema: state.schema, kills: {a: 0}}));
});

test('the reward_familiarity domain writes nothing when empty, round-trips, and loads a legacy envelope as empty', async () => {
    const {domainRegistry} = await import('../src/domain_registry.js');
    await import('../src/reward_scaling_native.js');
    domainRegistry.initialize();
    assert.equal(domainRegistry.save({}).reward_familiarity, undefined);
    domainRegistry.load({reward_familiarity: {schema: 'reward.familiarity@1', kills: {'Wolf rat': 3}}});
    assert.deepEqual(domainRegistry.save({}).reward_familiarity, {schema: 'reward.familiarity@1', kills: {'Wolf rat': 3}});
    assert.throws(() => domainRegistry.validate({reward_familiarity: {schema: 'bad', kills: {}}}));
    domainRegistry.load({});
    assert.equal(domainRegistry.save({}).reward_familiarity, undefined);
});

test('a settled defeat scales once, counts the kill and names why in its Reports line', async () => {
    const {domainRegistry} = await import('../src/domain_registry.js');
    const {settleDefeatXp} = await import('../src/reward_scaling_native.js');
    domainRegistry.load({});
    const first = settleDefeatXp({kind: 'Wolf rat', rank: 1, base: 1, level: () => 5});
    assert.equal(first.amount, .5);
    assert.match(first.line, /^Wolf rat: 0\.5 XP instead of 1 \(50%\) because it is 5 levels below you\.$/);
    assert.equal(domainRegistry.save({}).reward_familiarity.kills['Wolf rat'], 1);
    const even = settleDefeatXp({kind: 'Starving wolf rat', rank: 1, base: 1, level: () => 0});
    assert.equal(even.amount, 1);
    assert.equal(even.line, undefined);
    const above = settleDefeatXp({kind: 'Wall rat', rank: 8, base: 10, level: () => 5});
    assert.ok(above.amount > 10 && /stands 9 levels above you/.test(above.line));
    domainRegistry.load({});
});

test('one jump or many gives the same reward: the factor reads only the gap and the count', () => {
    let a = emptyFamiliarity(), total = 0;
    for (let i = 0; i < 12; i++) { total += scaleReward(VILLAGE_REWARD, 1, {holderLevel: 4, opponentLevel: 4, familiarity: a.kills.x ?? 0}).amount; a = recordKill(a, 'x'); }
    let b = emptyFamiliarity(), again = 0;
    for (let i = 0; i < 12; i++) { again += scaleReward(VILLAGE_REWARD, 1, {holderLevel: 4, opponentLevel: 4, familiarity: b.kills.x ?? 0}).amount; b = recordKill(JSON.parse(JSON.stringify(b)), 'x'); }
    assert.equal(total, again);
    assert.ok(total < 12);
});
