import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene, pictureFor} from '../src/ui/stage/scene.js';
import {heroLook, lifeLook, lifePicture, LIFE_KINDS} from '../src/ui/stage/lives.js';
import {qiOf, returnsOf, wishOf} from '../src/ui/stage/lives_more.js';
import {stageState} from '../src/ui/live_stage.js';
import {regressorReturnLife} from '../src/world_packs/book_regressor_return.js';
import {regressorPriorLife, regressorReturnedLife} from '../src/world_packs/book_regressor_method.js';
import {revivalHunter} from '../src/world_packs/book_revival_hunter.js';
import {wishSteak} from '../src/world_packs/book_wish_steak.js';

const packs = [regressorReturnLife, regressorPriorLife, regressorReturnedLife, revivalHunter, wishSteak], sky = {hour: 12, season: 'Winter', weather: 'Dry'};
const frame = (pack, place) => ({worldId: pack.world.id, place, placeTypes: [], people: [], enemies: [], doing: {}, calendar: null}), labels = p => p.locations.map(l => l.label);
const own = (pack, i, story) => stageState(frame(pack, labels(pack)[i]), {...sky, timeless: true, story: {job: '', gu: [], stock: {}, done: {}, offers: [], people: [], ...story}});
const acts = (...names) => Object.fromEntries(names.map(n => [n, 1])), shot = (state, w = 187, h = 70, t = 9) => { const s = new Scene(); s.update(state, w, h, 0); return s.draw(t).slice(); };

test('every place in these lives has its own room, and the old picture returns without the setting', () => {
    assert.deepEqual(packs.map(p => labels(p).map(place => lifePicture({worldId: p.world.id, place})?.kind)), [['firstforest', 'practicecourt', 'sickroom'], ['practicecourt'], ['firstforest'], ['studio', 'alley', 'hotelroom', 'dollmansion'], ['wishpark']]);
    for (const p of packs) for (const place of labels(p)) {
        const state = stageState(frame(p, place), sky), scene = new Scene(); assert.equal('own' in state, false); scene.update(state, 90, 60, 0); assert.equal(scene.picture.kind, pictureFor(state).kind); assert.equal(LIFE_KINDS.includes(scene.picture.kind), false);
        for (const [w, h] of [[187, 48], [90, 60], [322, 130]]) { const s = new Scene(); s.update(stageState(frame(p, place), {...sky, timeless: true, story: {done: {}, stock: {}, offers: []}}), w, h, 0); s.draw(3); assert.ok(LIFE_KINDS.includes(s.picture.kind)); }
        assert.ok(heroLook(p.world.id, 'any'));
    }
});

test('the acts these rooms answer to are real acts of those lives', () => {
    const real = p => new Set(p.simulation.commands.map(c => c.id.split('.').at(-1)));
    for (const [p, names] of [[regressorReturnLife, ['mark_tree', 'later_years', 'prior_practice', 'prior_form', 'gather_branch', 'circulate_root', 'returned_form']], [regressorPriorLife, ['full_form']], [regressorReturnedLife, ['circulate_root', 'full_form', 'gather_branch']], [revivalHunter, ['post_comment', 'witness', 'approach_doll', 'return_trial']], [wishSteak, ['discuss_dinner', 'grant_dinner', 'taste_dinner']]]) for (const n of names) assert.ok(real(p).has(n), n);
});

test('the Qi drawn is the Qi the life holds', () => {
    const at = (worldId, place, ...done) => qiOf({worldId, place, done: acts(...done)}).held, R = regressorReturnLife.world.id, [forest, court, sick] = labels(regressorReturnLife);
    assert.deepEqual([at(R, forest), at(R, court), at(R, court, 'prior_practice'), at(R, court, 'prior_practice', 'prior_form'), at(R, sick, 'prior_practice', 'prior_form')], [0, 0, 4, 2, 2]);
    assert.deepEqual([at(R, forest, 'prior_practice', 'prior_form'), at(R, forest, 'circulate_root'), at(R, forest, 'circulate_root', 'returned_form')], [0, 2, 0], 'nothing of the old reserve comes back with him');
    assert.deepEqual([at(regressorPriorLife.world.id, 'Practice court'), at(regressorPriorLife.world.id, 'Practice court', 'full_form'), at(regressorReturnedLife.world.id, 'Forest shelter')], [2, 0, 0]);
});

test('the bark is whole again after the return', () => {
    const forest = (...done) => shot(own(regressorReturnLife, 0, {done: acts(...done)})); assert.notDeepEqual(forest('mark_tree'), forest()); assert.deepEqual(forest('mark_tree', 'later_years'), forest());
});

test('the comment goes with the day, the empty card fills and stays, and nobody unmet is given a look', () => {
    assert.deepEqual(returnsOf({}), {comment: false, cards: ['empty'], safe: false}); assert.deepEqual(returnsOf({done: acts('post_comment')}), {comment: true, cards: ['empty'], safe: false});
    assert.deepEqual(returnsOf({done: acts('post_comment', 'witness')}), {comment: false, cards: ['clock'], safe: false}); assert.deepEqual(returnsOf({done: acts('witness', 'approach_doll', 'return_trial')}), {comment: false, cards: ['clock', 'fire'], safe: true});
    for (const person of revivalHunter.simulation.people) assert.equal(lifeLook(person.id), null, person.id);
    const hall = (...done) => shot(own(revivalHunter, 3, {done: acts('witness', ...done)})); assert.notDeepEqual(hall('approach_doll'), hall('approach_doll', 'return_trial'));
});

test('three wishes, one spent on the dinner, and the plate is there only while Benny has it', () => {
    assert.deepEqual(wishOf({}), {left: 3, agreed: false, games: false, dinner: false}); assert.deepEqual(wishOf({done: acts('discuss_dinner')}), {left: 3, agreed: true, games: false, dinner: false});
    assert.deepEqual(wishOf({done: acts('discuss_dinner', 'grant_dinner')}), {left: 2, agreed: false, games: true, dinner: true}); assert.equal(wishOf({done: acts('grant_dinner', 'taste_dinner')}).dinner, false);
    const park = people => shot(own(wishSteak, 0, {people})); assert.notDeepEqual(park([{id: 'book.wus.steak.benny', name: 'Benny'}]), park([]));
});
