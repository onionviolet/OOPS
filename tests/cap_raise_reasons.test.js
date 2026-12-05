import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEnergyEffect} from '../src/energy_resources.js';
import {quoteGrowthPoints, emptyGrowthPoints} from '../src/growth_points.js';
import {VILLAGE_GROWTH_POINTS as village} from '../src/data/growth_points.js';
import {LOTM_ENERGY} from '../src/book_world_lotm_ids.js';

// AXD2 audit (docs/audits/CAP_RAISE_PATH_AUDIT_2026-12-05.md): a cap that blocks says where it stands and how to move.
test('a spent energy names itself, the shortfall and that it recovers', () => {
    const state = {simulation: {}}, registry = {energies: new Map([[LOTM_ENERGY.id, LOTM_ENERGY]])};
    applyEnergyEffect(state, 'player', {energyId: LOTM_ENERGY.id, operation: 'learn'}, registry);
    assert.throws(() => applyEnergyEffect(state, 'player', {energyId: LOTM_ENERGY.id, operation: 'use', output: 1, control: 1}, registry),
        /^Error: Spirituality is too low \(0 of 3, this needs 1\)\. Recover it before using this method\.$/);
});
test('a full growth allocation names its fill and where to reset it', () => {
    const option = village.options.find(o => Number.isFinite(o.cap));
    const state = {...emptyGrowthPoints(), allocated: {[option.id]: option.cap}, earned: {[option.pool]: 99}};
    const q = quoteGrowthPoints(village, state, option.id);
    assert.equal(q.reason, `This allocation is full (${option.cap} of ${option.cap}). ${village.respec.reason}`);
});
