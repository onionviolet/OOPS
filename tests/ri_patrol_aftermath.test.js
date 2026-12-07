import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/tempo_lead_fights.js';
import {tempoOpeners} from '../src/tempo_starters.js';
import {riLeadDayFacts} from '../src/ri_lead_day_facts.js';

test('a wounded patrol victory records the actual spoils and costs and blocks the next watch', () => {
    const day = 'book.ri.lead.day', wall = `${day}.wolf_at_wall`;
    const state = {clock: 1439, actors: {player: {worldId: 'book.ri.lead.world', facts: {[wall]: true}}},
        simulation: {knowledge: {player: {}}, people: {}, energies: {player: {'book.ri.lead.primeval': {reserve: 24}}}}};
    const plan = {state, gameplay: {player: {inventory: {}}}};
    const wolf = {'ri.wolf.tide.wolf': {end: 'killed'}};
    const player = {hp: 43, maxHp: 60, stamina: 28, startVitals: {health: 60, stamina: 40},
        parts: {eyes: 'shaken'}, means: {essence: 16, petals: 0}, carries: {petals: {start: 2}}};
    tempoOpeners().find(o => o.id === 'ri.wolf.tide').after(plan, 'won', {
        id: 'ri-wolf-tide-patrol', startEssence: 24, fighters: {player, ...wolf},
    });
    assert.deepEqual(plan.fightAftermath, {kind: 'ri-patrol', result: 'won', killed: true, injured: true,
        gains: plan.fightCarry.join(' '), health: 17, stamina: 12, essence: 8, petals: 2});
    assert.match(plan.fightAftermath.gains, /wolf eye for the board/);
    assert.equal(plan.gameplay.player.inventory[JSON.stringify({id: 'book.ri.lead.ear_grass.cached_wolf_eyes'})], 1);
    assert.equal(plan.gameplay.player.inventory[JSON.stringify({id: 'book.ri.lead.ear_grass.merit'})], undefined);
    assert.equal(state.simulation.energies.player['book.ri.lead.primeval'].reserve, 16);
    assert.equal(state.actors.player.facts[wall], false);
    state.clock += 1500;
    assert.equal(riLeadDayFacts(state)[`${day}.hurt`], true);
});

test('the repeat hunt produces a Reports receipt without taking the patrol wound or tally route', () => {
    const day = 'book.ri.lead.day', wall = `${day}.wolf_at_wall`;
    const state = {clock: 124, actors: {player: {worldId: 'book.ri.lead.world', facts: {[wall]: false}}},
        simulation: {knowledge: {player: {}}, people: {}, energies: {player: {'book.ri.lead.primeval': {reserve: 24}}}}};
    const plan = {state, gameplay: {player: {inventory: {}}}};
    const player = {hp: 48, maxHp: 60, stamina: 28, startVitals: {health: 60, stamina: 40}, parts: {eyes: 'shaken'}, means: {essence: 16}};
    tempoOpeners().find(o => o.id === 'ri.wolf.tide').after(plan, 'won', {
        id: 'ri-wolf-tide', startEssence: 24, fighters: {player, 'ri.wolf.tide.wolf': {status: 'left'}},
    });
    assert.equal(plan.fightAftermath.kind, 'ri-hunt');
    assert.equal(plan.fightAftermath.injured, false);
    assert.equal(state.actors.player.facts[`${day}.injured`], undefined);
    assert.equal(plan.fightAftermath.essence, 8);
    assert.deepEqual(plan.gameplay.player.inventory, {});
});
