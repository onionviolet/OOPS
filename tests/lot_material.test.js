// A3 proposal (2026-12-13): a lot's own record changes what the bench makes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeLot} from '../src/lot_material.js';
import {quoteMender} from '../src/material_apprentice.js';
import {quoteHideTreatment} from '../src/material_treatment.js';
import {readMaterialLineage} from '../src/material_lineage.js';

const log = JSON.stringify({id: 'Rough wood log'}), oil = JSON.stringify({id: 'Lamp oil'});
const rat = (quality, completeness = 'whole') => JSON.stringify({id: 'Rat pelt', quality, completeness});
const bind = (lotKey, method, facts = {}, inventory = {}) => quoteMender({action: 'bind:' + method, lotKey,
    inventory: {[log]: 1, [lotKey]: 1, ...inventory}, world: 'base.frontier', location: 'Village', materialClock: 50,
    state: {actors: {player: {facts: {'mender.methodsKnown': true, ...facts}}}}});

test('two grades of the same species fold into different kits, and the preview names why', () => {
    const low = bind(rat(60), 'fold'), high = bind(rat(120), 'fold');
    assert.equal(low.outcome, 'partial'); assert.ok(low.quality < 60);
    assert.equal(high.outcome, 'full'); assert.ok(high.quality >= 90);
    assert.equal(high.untested, true);
    assert.match(bind(rat(120), 'fold', {'mender.tested.Rat_pelt.raw.whole': true}).fit, /Fiber 390/);
    assert.deepEqual(gradeLot(rat(120), 'kit').steps, ['Rat pelt: fiber 300 · stiffness 10', 'quality 120: fiber ×1.30']);
});

test('an untested torn hide can be tried once; it costs the hide, teaches, and then the bench refuses', () => {
    const torn = rat(70, 'damaged'), first = bind(torn, 'fold');
    assert.equal(first.eligible, true); assert.equal(first.outcome, 'fail');
    assert.deepEqual(first.spend, [{key: torn, count: 1}]); assert.deepEqual(first.receive, []);
    const learned = Object.fromEntries(first.effects.map(e => [e.key, e.value]));
    assert.equal(learned['mender.tested.Rat_pelt.raw.damaged'], true);
    const again = bind(torn, 'fold', learned);
    assert.equal(again.eligible, false); assert.match(again.reason, /Too little fiber/);
});

test('a smoke batch mixes harvests, takes its weakest piece and keeps every parent', () => {
    const inventory = {[rat(70)]: 1, [rat(65, 'damaged')]: 1, [rat(90)]: 1, [log]: 1};
    const q = quoteHideTreatment({treatmentId: 'smoked', inventory, skillLevel: 0, clock: 10, world: 'base.frontier'});
    assert.equal(q.eligible, true);
    const facts = readMaterialLineage(q.receive[0].key).facts;
    assert.equal(facts.quality, 65); assert.equal(facts.completeness, 'damaged'); assert.equal(facts.treatment, 'smoked');
    assert.equal(readMaterialLineage(q.receive[0].key).history[0].inputs.filter(r => r.item_key.includes('Rat pelt')).length, 3);
    assert.match(q.summary, /weakest piece/);
});

test('an unlisted pairing works from properties alone: oiled boar hide folds whole', () => {
    const boar = JSON.stringify({id: 'Boar hide'});
    assert.match(bind(boar, 'fold').reason, /Too stiff/);
    const oiled = quoteHideTreatment({treatmentId: 'oiled', inventory: {[boar]: 3, [oil]: 1}, skillLevel: 5, clock: 10, world: 'base.frontier'}).receive[0].key;
    const kit = bind(oiled, 'fold');
    assert.equal(kit.eligible, true); assert.equal(kit.outcome, 'full');
    const made = readMaterialLineage(kit.receive[0].key).history.at(-1);
    assert.equal(made.parameters.outcome, 'full'); assert.equal(made.parameters.hardness, 30);
});

import {lineagePresentation} from '../src/processed_materials.js';
test('a kit tells its path from the harvested pelts to the bench', () => {
    const batch = quoteHideTreatment({treatmentId: 'smoked', inventory: {[rat(80)]: 1, [rat(80, 'damaged')]: 2, [log]: 1},
        skillLevel: 0, clock: 5, world: 'base.frontier'}).receive[0].key;
    const kit = quoteMender({action: 'tool', lotKey: batch, inventory: {[batch]: 3, [log]: 1}, world: 'base.frontier', location: 'Village',
        materialClock: 9, state: {actors: {player: {facts: {'mender.methodsKnown': true}}}}}).receive[0].key;
    assert.deepEqual(lineagePresentation(kit, 20).chain,
        ['smoked from 1× whole q80, 2× damaged q80', 'fitted on a frame from 1× damaged q80 (fit 827‰, full)']);
});

test('a batch spares surplus grades without lowering the best available result', () => {
    const quote = inventory => quoteHideTreatment({treatmentId: 'smoked', inventory: {...inventory, [log]: 1}, skillLevel: 0, clock: 10, world: 'base.frontier'});
    const stock = {[rat(95)]: 1, [rat(80)]: 3, [rat(60)]: 4, [rat(100, 'damaged')]: 4};
    const q = quote(stock);
    assert.deepEqual(q.spend, [{key: rat(80), count: 3}, {key: log, count: 1}]);
    assert.deepEqual(quote(Object.fromEntries(Object.entries(stock).reverse())), q);
    assert.equal(q.batch.quality, 80);
    assert.equal(q.batch.completeness, 'whole');
    const legacy = JSON.stringify({id: 'Rat pelt'});
    assert.equal(quote({[legacy]: 2, [rat(90)]: 1}).batch.quality, 60);
    assert.equal(quote({[legacy]: 3}).batch.quality, null);
});

test('the craftsman notices the first sound kit from each kind of hide, only when he is at the bench', () => {
    const lot = rat(120), facts = {'mender.tested.Rat_pelt.raw.whole': true};
    const at = (here, extra = {}) => quoteMender({action: 'bind:fold', lotKey: lot, inventory: {[log]: 1, [lot]: 1}, world: 'base.frontier', location: 'Village',
        materialClock: 50, craftsmanHere: here, state: {actors: {player: {facts: {'mender.methodsKnown': true, ...facts, ...extra}}}}});
    const seen = at(true), rel = seen.effects.find(e => e.type === 'relationship');
    assert.equal(seen.outcome, 'full');
    assert.deepEqual([rel.actor, rel.target, rel.axis, rel.amount], ['oldCraftsman', 'player', 'respect', 1]);
    assert.match(seen.summary, /looks the kit over/);
    assert.equal(at(false).effects.some(e => e.type === 'relationship'), false, 'absent craftsman sees nothing');
    assert.equal(at(true, {'mender.shown.Rat_pelt.raw.whole': true}).effects.some(e => e.type === 'relationship'), false, 'once per kind');
    assert.equal(bind(rat(60), 'fold').effects.some(e => e.type === 'relationship'), false, 'a weak kit earns no nod');
});
