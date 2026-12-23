import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene, pictureFor} from '../src/ui/stage/scene.js';
import {heroLook, lifeLook, lifePicture, LIFE_KINDS} from '../src/ui/stage/lives.js';
import {vesselOf, hallOf, carrierOf} from '../src/ui/stage/lives_local.js';
import {stageState} from '../src/ui/live_stage.js';
import * as hall from '../src/world_packs/riverward_hall.js';
import * as bank from '../src/local_livelihood_content.js';

const sky = {hour: 12, season: 'Winter', weather: 'Dry'}, H = 'original.riverward_hall.world', B = 'reedbank.district';
const PLACES = [[H, 'Riverward landing', 'wardlanding'], [H, 'Riverward work hall', 'lamphall'], [B, 'Reedbank repair stall', 'mendstall'], [B, 'Reedbank lane', 'breadlane']];
const state = (worldId, place, story) => stageState({worldId, place, placeTypes: [], people: [], enemies: [], doing: {}, calendar: null}, {...sky, timeless: true, ...(story ? {story: {job: '', gu: [], stock: {}, done: {}, offers: [], people: [], ...story}} : {})});
const acts = (...names) => Object.fromEntries(names.map(n => [n, 1])), shot = (s, w = 187, h = 70, t = 9) => { const q = new Scene(); q.update(s, w, h, 0); return q.draw(t).slice(); };
const strings = (value, seen = new Set(), out = new Set()) => { if (typeof value === 'string') out.add(value); else if (value && typeof value === 'object' && !seen.has(value)) { seen.add(value); for (const v of Object.values(value)) strings(v, seen, out); } return out; };

test('both lives have a room for each of their places, and the old picture returns without the setting', () => {
    const real = strings([hall.riverwardHall, bank.createLocalLivelihoodContent()]);
    for (const [world, place, kind] of PLACES) {
        assert.ok(real.has(place) && real.has(world), place); assert.equal(lifePicture({worldId: world, place})?.kind, kind); assert.ok(LIFE_KINDS.includes(kind)); assert.ok(heroLook(world, kind, {}));
        const plain = state(world, place), s = new Scene(); assert.equal('own' in plain, false); s.update(plain, 90, 60, 0); assert.equal(s.picture.kind, pictureFor(plain).kind); assert.equal(LIFE_KINDS.includes(s.picture.kind), false);
        for (const [w, h] of [[187, 42], [90, 60], [322, 130]]) { const q = new Scene(); q.update(state(world, place, {}), w, h, 0); q.draw(3); assert.equal(q.picture.kind, kind); }
    }
});
test('the acts, things and people these rooms answer to are real ones', () => {
    const last = new Set([...strings([hall.riverwardHall, bank.createLocalLivelihoodContent()])].map(s => s.split('.').at(-1)));
    for (const name of ['fill_vessel', 'shape_pitcher', 'pour_measure', 'reverse_shape', 'empty_cup', 'withdraw_witness', 'seat_replacement', 'light_senna', 'light_elio', 'repair_basket', 'deliver_basket', 'repair_crate', 'joint_crate', 'deliver_crate', 'deliver_crate_joint', 'basket_worn', 'basket_fixed', 'crate_worn', 'crate_fixed']) assert.ok(last.has(name), name);
    for (const who of ['keeper', 'treasurer', 'senna', 'elio', 'mara', 'sella']) assert.ok(lifeLook('x.' + who) && last.has(who), who);
});
test('the vessel is one thing: its shape and its water are the ones the hall recorded', () => {
    assert.deepEqual(vesselOf({}), {shape: 0, water: 0}); assert.deepEqual(vesselOf({done: acts('fill_vessel'), act: 'shape_pitcher', progress: .5}), {shape: .5, water: 2});
    assert.deepEqual(vesselOf({done: acts('fill_vessel', 'shape_pitcher', 'pour_measure')}), {shape: 1, water: 1}); assert.deepEqual(vesselOf({done: acts('fill_vessel', 'shape_pitcher', 'pour_measure', 'reverse_shape', 'empty_cup')}), {shape: 0, water: 0});
    const at = done => shot(state(H, 'Riverward work hall', {done})); assert.notDeepEqual(at({}), at(acts('fill_vessel'))); assert.notDeepEqual(at(acts('fill_vessel')), at(acts('fill_vessel', 'shape_pitcher')));
});
test('the lamp is dark until somebody in the witness seat lights it', () => {
    const lit = done => { const q = new Scene(); q.update(state(H, 'Riverward work hall', {done}), 187, 70, 0); q.draw(3); return !!q.painting.lamp; }; assert.equal(lit({}), false); assert.equal(lit(acts('light_senna')), true);
    assert.deepEqual(hallOf({}), {lit: false, seat: 'senna'}); assert.equal(hallOf({done: acts('withdraw_witness')}).seat, null); assert.deepEqual(hallOf({done: acts('withdraw_witness', 'seat_replacement', 'light_elio')}), {lit: true, seat: 'elio'});
});
test('the basket and the crate are where the life says, and as mended', () => {
    assert.deepEqual(carrierOf({}, 'basket'), {at: 'stand', mended: 0, shared: false}); assert.deepEqual(carrierOf({stock: {basket_worn: 1}}, 'basket'), {at: 'bench', mended: 0, shared: false});
    assert.deepEqual(carrierOf({act: 'repair_basket', progress: .5}, 'basket'), {at: 'bench', mended: .5, shared: false}); assert.equal(carrierOf({done: acts('deliver_basket')}, 'basket').at, 'round');
    assert.deepEqual(carrierOf({done: acts('joint_crate', 'deliver_crate_joint')}, 'crate'), {at: 'round', mended: 1, shared: true}); assert.equal(carrierOf({done: acts('take_basket', 'return_basket')}, 'basket').at, 'stand');
});
test('the Reedbank coat is drawn on you only while you wear it', () => {
    const at = (worn, stock = {}) => shot(stageState({worldId: B, place: 'Reedbank repair stall', placeTypes: [], people: [], enemies: [], doing: {worn}, calendar: null}, {...sky, timeless: true, story: {job: '', gu: [], done: {}, offers: [], people: [], stock}}));
    assert.deepEqual(at([], {coat: 1}), at([]), 'in the bag'); assert.notDeepEqual(at(['reedbank.coat']), at([]), 'on your back');
});
