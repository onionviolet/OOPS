// OOPS-R2 prototype: compare the known routes for one hide before spending it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compareHide} from '../src/bench_compare.js';
import {quoteMender} from '../src/material_apprentice.js';
import {quoteHideTreatment} from '../src/material_treatment.js';

const log = JSON.stringify({id: 'Rough wood log'});
const rat = (quality, completeness = 'whole') => JSON.stringify({id: 'Rat pelt', quality, completeness});
const setup = (key, inventory, facts = {}, craftingLevel = 0) => {
    const state = {actors: {player: {facts: {'mender.methodsKnown': true, ...facts}}}};
    const choices = ['fold', 'thin', 'brace', 'strip'].map(m => ({id: 'bind:' + m, label: m, quote: quoteMender({action: 'bind:' + m, lotKey: key, inventory,
        world: 'base.frontier', location: 'Village', materialClock: 5, state})}));
    const hides = ['smoked', 'oiled'].map(id => ({id, quote: quoteHideTreatment({treatmentId: id, inventory, skillLevel: craftingLevel, clock: 5, world: 'base.frontier'})}));
    return compareHide({key, choices, inventory, hides, facts: state.actors.player.facts, craftingLevel});
};

test('a known damaged pelt shows fold weak, thin refused and smoke-then-frame better, with the math kept', () => {
    const key = rat(80, 'damaged'), inventory = {[key]: 1, [rat(80)]: 2, [log]: 2};
    const c = setup(key, inventory, {'mender.tested.Rat_pelt.raw.damaged': true});
    const row = id => c.rows.find(r => r.id === id);
    assert.equal(c.title, 'Rat pelt · damaged · q80');
    assert.match(row('bind:fold').result, /^weak kit \d+/);
    assert.equal(row('bind:thin').result, 'refused'); assert.equal(row('bind:thin').reason, 'too little fiber');
    assert.equal(row('bind:brace'), undefined, 'no saved strip, no reinforce row');
    const smoke = row('batch:smoked'), fold = Number(row('bind:fold').result.match(/\d+/)[0]);
    assert.ok(Number(smoke.result.match(/\d+/)[0]) > fold, 'smoke and frame beat the raw fold on this lot');
    assert.equal(smoke.act, true); assert.match(smoke.math, /Fiber \d+ .* smoked/);
    assert.equal(row('batch:oiled').act, false); assert.match(row('batch:oiled').reason, /Crafting 5/);
});

test('an untested kind hides its numbers and names the risk; a short batch names what is missing', () => {
    const key = rat(75, 'damaged'), c = setup(key, {[key]: 1, [log]: 1});
    const fold = c.rows.find(r => r.id === 'bind:fold');
    assert.equal(fold.result, 'untested'); assert.equal(fold.loss, 'hide if it tears'); assert.doesNotMatch(fold.math, /Fiber/);
    const smoke = c.rows.find(r => r.id === 'batch:smoked');
    assert.equal(smoke.act, false); assert.match(smoke.reason, /1 of 3/);
});

test('a saved fold quotes the selected hide without revealing an untested result',async()=>{
    const {bindingActionLabel}=await import('../src/gear_workshop_panel.js');
    const {repeatBinding}=await import('../src/binding_methods.js');
    const original=rat(80,'damaged'),learned={method:'fold',saved:{key:original,allowChange:true}};
    const state={actors:{player:{facts:{'mender.methodsKnown':true,'mender.tested.Rat_pelt.raw.damaged':true}}}};
    const quote=(action,lotKey)=>quoteMender({action,lotKey,inventory:{[lotKey]:1,[log]:1},state,
        world:'base.frontier',location:'Village',materialClock:5});
    for(const [lot,kind] of [[rat(80,'scraps'),'scraps'],[rat(75),'whole']]){
        const offer=repeatBinding(learned,lot,{},quote);
        assert.ok(offer.substitute&&offer.material.includes(kind));
        assert.equal(bindingActionLabel('Repeat',offer),'Repeat · 5 min · untested');
    }
    const known=repeatBinding(learned,original,{},quote);
    assert.equal(bindingActionLabel('Repeat',known),'Repeat · 5 min · weak kit quality 40');
});

test('treated or unknown keys get no comparison', () => {
    assert.equal(compareHide({key: log}), null);
});

test('a makeable batch is graded from the pieces the bench would pick, not the selected hide', () => {
    const key = rat(80, 'damaged'), inventory = {[key]: 1, [rat(85, 'damaged')]: 3, [log]: 2};
    const c = setup(key, inventory, {'mender.tested.Rat_pelt.raw.damaged': true});
    const smoke = c.rows.find(r => r.id === 'batch:smoked');
    assert.match(smoke.result, /^kit 70 \(damaged q85\)$/);
    assert.match(smoke.math, /quality 85/);
});

test('scraps become a strip, and the strip lifts a damaged hide from a weak fold to a sound kit', () => {
    const scraps = rat(70, 'scraps'), damaged = rat(80, 'damaged'), known = {'mender.tested.Rat_pelt.raw.damaged': true};
    const s = setup(scraps, {[scraps]: 1, [log]: 1}), strip = s.rows.find(r => r.id === 'bind:strip');
    assert.equal(strip.result, '1 strip'); assert.equal(strip.act, true);
    const cut = quoteMender({action: 'bind:strip', lotKey: scraps, inventory: {[scraps]: 1}, world: 'base.frontier', location: 'Village', materialClock: 5,
        state: {actors: {player: {facts: {'mender.methodsKnown': true}}}}});
    assert.deepEqual(cut.spend, [{key: scraps, count: 1}]);
    const trim = cut.effects.find(e => e.key === 'mender.bindingTrim').value;
    const d = setup(damaged, {[damaged]: 1, [log]: 1}, {...known, 'mender.bindingTrim': trim});
    assert.equal(d.rows.some(r => r.id === 'bind:strip'), false, 'whole and damaged hides are not cut into strips');
    assert.match(d.rows.find(r => r.id === 'bind:fold').result, /^weak kit/);
    assert.match(d.rows.find(r => r.id === 'bind:brace').result, /^kit \d+$/);
});

test('a batch of ungraded old pelts leaves no empty brackets behind its kit', () => {
    const key = '{"id":"Rat pelt"}', c = setup(key, {[key]: 4, [log]: 1}, {});
    assert.match(c.rows.find(r => r.id === 'batch:smoked').result, /^kit \d+$/);
});

test('a batch too weak for a kit is not offered as a kit route', () => {
    const key = rat(55, 'damaged'), inventory = {[key]: 2, [rat(60, 'scraps')]: 2, [log]: 2};
    const smoke = setup(key, inventory, {'mender.tested.Rat_pelt.raw.damaged': true}).rows.find(r => r.id === 'batch:smoked');
    assert.equal(smoke.result, 'too weak'); assert.equal(smoke.act, false); assert.match(smoke.reason, /too weak/);
});

test('each route reads as one short line, fewer words than the quoted sentences it replaces', () => {
    const key = rat(80, 'damaged'), inventory = {[key]: 1, [rat(85, 'damaged')]: 3, [log]: 2};
    const c = setup(key, inventory, {'mender.tested.Rat_pelt.raw.damaged': true});
    const words = t => t.split(/\s+/).filter(Boolean).length;
    const compact = c.rows.reduce((n, r) => n + words([r.route, r.result, r.reason, r.loss, r.time].filter(Boolean).join(' ')), 0);
    const sentences = c.rows.filter(r => r.id.startsWith('bind:')).length * 20;
    assert.ok(c.rows.every(r => words([r.route, r.result, r.loss, r.time].join(' ')) <= 16), 'one line per route');
    assert.ok(compact < sentences + 40, `compact ${compact} words`);
});

// W-OOPS4: the "last" line names what the last bench action really was.
test('after a strip cut the bench says Last cut, and a real kit still says Last kit', async () => {
    const {lastBindingLine} = await import('../src/gear_workshop_panel.js');
    const {quoteBinding} = await import('../src/hide_binding.js');
    const scraps = JSON.stringify({id: 'Rat pelt', quality: 70, completeness: 'scraps'});
    const strip = quoteBinding({action: 'bind:strip', key: scraps, inventory: {[scraps]: 1}, world: 'base.frontier', materialClock: 5, facts: {}});
    const kind = q => q.effects.find(e => e.key === 'mender.lastBindingKind')?.value;
    assert.equal(kind(strip), 'cut');
    const whole = rat(80), kit = quoteBinding({action: 'bind:fold', key: whole, inventory: {[whole]: 1, [log]: 1}, world: 'base.frontier', materialClock: 5, facts: {'mender.tested.Rat_pelt.raw.whole': true}});
    assert.equal(kind(kit), 'kit', 'a later kit resets the label so a stale cut cannot show');
    assert.match(lastBindingLine('x', 'cut'), /^Last cut · x/);
    assert.match(lastBindingLine('x', 'kit'), /^Last kit · x/);
    assert.equal(lastBindingLine('tore at the fold','try'),'Last try · tore at the fold');
    // The old save kept the text of a failed fold without a separate kind.
    const torn='Rat pelt · damaged · quality 75 · Fold whole · tore at the fold (fiber 274, a kit needs 280)';
    assert.equal(lastBindingLine(torn,undefined),'Last result · '+torn);
});
