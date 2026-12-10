import test from 'node:test';
import assert from 'node:assert/strict';
import {packRights, PUBLIC_TIERS} from '../src/pack_rights.js';

const manifest = extra => ({schema: 1, packs: ['alpha/pack.json', 'beta/pack.json'], supplements: ['gamma/cast.json', 'gamma/duel.json'], ...extra});

test('unlabelled folders count as private', () => {
    const r = packRights(manifest());
    assert.deepEqual(r.unlabelled, ['alpha', 'beta', 'gamma']);
    assert.deepEqual(r.publicFolders, []);
});

test('only public tiers ship', () => {
    const r = packRights(manifest({rights: {alpha: 'original', beta: 'fanwork-private', gamma: 'canon-reference'}}));
    assert.deepEqual(r.publicFolders, ['alpha', 'gamma']);
    assert.deepEqual(r.unlabelled, []);
    assert.ok(PUBLIC_TIERS.includes('canon-reference'));
    assert.ok(!PUBLIC_TIERS.includes('fanwork-private'));
});

test('private research is a known label that never ships', () => {
    const r = packRights(manifest({rights: {alpha: 'private-research'}}));
    assert.equal(r.entries.find(e => e.folder === 'alpha').shippable, false);
});

test('unknown tiers and bad shapes fail; stale labels are reported', () => {
    assert.throws(() => packRights(manifest({rights: {alpha: 'public-domain-ish'}})), /Unknown rights label/);
    assert.throws(() => packRights(manifest({rights: []})), /Invalid pack rights/);
    assert.throws(() => packRights({schema: 2}), /Invalid optional manifest/);
    assert.deepEqual(packRights(manifest({rights: {gone: 'original'}})).stale, ['gone']);
});
