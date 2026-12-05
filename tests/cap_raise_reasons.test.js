import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEnergyEffect} from '../src/energy_resources.js';
import {quoteGrowthPoints, emptyGrowthPoints} from '../src/growth_points.js';
import {VILLAGE_GROWTH_POINTS as village} from '../src/data/growth_points.js';
import {LOTM_ENERGY} from '../src/book_world_lotm_ids.js';
import {BE_SEER_ENERGY} from '../src/book_world_lotm_be_seer.js';
import {lotmEnergies} from '../src/book_world_lotm_actions.js';
const live = id => lotmEnergies.find(e => e.id === id);

// AXD2 audit (docs/audits/CAP_RAISE_PATH_AUDIT_2026-12-05.md): a cap that blocks says where it stands and how to move.
test('a spent energy names itself, the shortfall and that it recovers', () => {
    const state = {simulation: {}}, registry = {energies: new Map([[LOTM_ENERGY.id, live(LOTM_ENERGY.id)]])};
    applyEnergyEffect(state, 'player', {energyId: LOTM_ENERGY.id, operation: 'learn'}, registry);
    assert.throws(() => applyEnergyEffect(state, 'player', {energyId: LOTM_ENERGY.id, operation: 'use', output: 1, control: 1}, registry),
        /^Error: Spirituality is too low \(0 of 3, this needs 1\)\. Sleep at your lodging to recover it\.$/);
    assert.equal('recoverHint' in state.simulation.energies.player[LOTM_ENERGY.id].policy, false, 'the hint is read live, never saved');
});
test('the Seer pool names Cogitation as its recovery', () => {
    const state = {simulation: {}}, registry = {energies: new Map([[BE_SEER_ENERGY.id, live(BE_SEER_ENERGY.id)]])};
    applyEnergyEffect(state, 'player', {energyId: BE_SEER_ENERGY.id, operation: 'learn'}, registry);
    assert.throws(() => applyEnergyEffect(state, 'player', {energyId: BE_SEER_ENERGY.id, operation: 'use', output: 1, control: 1}, registry),
        /^Error: Spirituality is too low \(0 of 3, this needs 1\)\. Cogitate quietly to recover it\.$/);
});
test('a policy without a hint keeps the general line', () => {
    const plain = LOTM_ENERGY, state = {simulation: {}}, registry = {energies: new Map([[plain.id, plain]])};
    applyEnergyEffect(state, 'player', {energyId: plain.id, operation: 'learn'}, registry);
    assert.throws(() => applyEnergyEffect(state, 'player', {energyId: plain.id, operation: 'use', output: 1, control: 1}, registry), /Recover it before using this method\.$/);
});
test('a full growth allocation names its fill and where to reset it', () => {
    const option = village.options.find(o => Number.isFinite(o.cap));
    const state = {...emptyGrowthPoints(), allocated: {[option.id]: option.cap}, earned: {[option.pool]: 99}};
    const q = quoteGrowthPoints(village, state, option.id);
    assert.equal(q.reason, `This allocation is full (${option.cap} of ${option.cap}). ${village.respec.reason}`);
});
