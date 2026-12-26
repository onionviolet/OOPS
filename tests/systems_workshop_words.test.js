import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpansionState} from '../src/expansion_engine.js';
import {expeditionRegistry as R, initializeExpedition} from '../src/expedition_content.js';
import {enrollSimulation, commitSimulationCommand, previewSimulationCommand} from '../src/simulation.js';
import {SW, SWK, PROVIDER, APPRENTICE} from '../src/systems_workshop_content.js';
import {priceLabel, whyShut, readyWords, standing} from '../src/systems_workshop_words.js';

const ctx = p => ({actorId: 'player', external: p.external, gameplay: p.gameplay, facts: {location: 'Village'}});
function begin() {
    const state = initializeExpedition(createExpansionState(17)), external = {money: 5};
    const gameplay = {player: {inventory: {}, skills: {}, reputation: {Village: 0}}};
    return enrollSimulation(state, R, ctx({external, gameplay}), state.sequence);
}
const act = (p, id) => {
    const d = R.simulation.commands.get(`${SW}.${id}`);
    return commitSimulationCommand(p.state, R, {id: d.id, targetId: d.targetId}, {...ctx(p), targetId: d.targetId}, p.state.sequence);
};
const worldOf = p => ({own: p.gameplay.player.inventory, points: p.state.actors.player.resources[`${SW}.points`] || 0, money: p.external.money,
    coins: p.state.actors[PROVIDER]?.resources.coins ?? 0, stock: (who, key) => p.state.simulation.owners[who]?.[key] || 0,
    assisted: false, installed: false, taught: !!p.state.actors[APPRENTICE]?.facts[`${SW}.taught`], ordered: false});
function line(p, id) {
    const d = R.simulation.commands.get(`${SW}.${id}`), quote = previewSimulationCommand(p.state, R, d.id, {...ctx(p), targetId: d.targetId || null});
    const given = {facts: p.state.actors.player.facts, world: worldOf(p), costs: d.costs, reasons: quote.reasons, duration: quote.duration};
    return quote.eligible ? `ON ${readyWords(given)}` : whyShut(id, given);
}

test('every shut button on Iona’s page names the next thing to do', () => {
    let p = begin();
    assert.equal(line(p, 'accept'), 'Meet Iona first.');
    p = act(p, 'join');
    assert.equal(line(p, 'commission_craft'), 'Accept the job first.');
    p = act(p, 'accept');
    assert.equal(line(p, 'commission_craft'), 'You need 1 Rough wood log.');
    assert.equal(line(p, 'claim'), 'Make the commissioned kit first.');
    assert.equal(line(p, 'learn'), 'You need 3 points and have 0.');
    assert.equal(line(p, 'buy_log'), 'ON She has 12.');
    assert.equal(line(p, 'work'), 'ON Ready.');
    p = act(p, 'buy_log');
    assert.equal(line(p, 'buy_log'), 'ON She has 11.');
    assert.equal(line(p, 'commission_craft'), 'ON What it uses is set aside when you start.');
    for (const d of R.simulation.commands.values()) if (d.group === SW && !/settle_|apply_model_|ren_make/.test(d.id))
        assert.doesNotMatch(line(p, d.id.slice(SW.length + 1)), /participant|required knowledge|systems_workshop|Refresh|undefined/, d.id);
});

test('her prices use the purse’s letters and her page says only what applies', () => {
    assert.equal(priceLabel('Buy a log from Iona · 1 coin'), 'Buy a log from Iona · 1W');
    assert.equal(priceLabel('stake 2 coins; Iona matches 2'), 'stake 2W; Iona matches 2');
    const p = act(begin(), 'join');
    assert.equal(standing({facts: p.state.actors.player.facts, world: worldOf(p)}), 'You have 0 points to spend with her.');
    const world = {...worldOf(p), own: {[SWK.wood]: 4}, points: 10};
    assert.equal(standing({facts: p.state.actors.player.facts, world, title: true}), 'Iona trusts your work. You have 10 points to spend with her. You carry 4 Rough wood log.');
});
