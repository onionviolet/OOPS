import test from 'node:test';
import {readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Scene, pictureFor} from '../src/ui/stage/scene.js';
import {paintPlace} from '../src/ui/stage/places.js';
import {villagerLook} from '../src/ui/stage/actors.js';
import {doorOf, dressOf, heroLook, lifePicture, lifeLook, LIFE_KINDS, wardOf, weaveOf} from '../src/ui/stage/lives.js';
import {storyOf} from '../src/ui/stage/happenings.js';
import {stageClock, stageState} from '../src/ui/live_stage.js';
import {shadowSlaveApprentice} from '../src/world_packs/book_shadow_slave_life.js';
import {wanderingInnDoor} from '../src/world_packs/book_wandering_inn_door.js';
import {supLeadLife} from '../src/world_packs/book_sup_lead_life.js';

const packs = [shadowSlaveApprentice, supLeadLife, wanderingInnDoor], sky = {hour: 12, season: 'Summer', weather: 'Dry'};
const frame = (pack, place, extra) => ({worldId: pack.world.id, place, placeTypes: [], people: [], enemies: [], doing: {}, calendar: null, ...extra});
const labels = pack => pack.locations.map(l => l.label), own = (pack, place, story) => stageState(frame(pack, place), {...sky, timeless: true, story: {job: '', gu: [], ...story}});

test('three lives have rooms of their own, and without the setting every one keeps its old picture', () => {
    const kinds = packs.map(p => labels(p).map(place => lifePicture({worldId: p.world.id, place})?.kind || null));
    assert.deepEqual(kinds, [['weaveroom'], ['ward', null, null], ['inn', 'stitchworks']]);
    for (const p of packs) for (const place of labels(p)) {
        const state = stageState(frame(p, place), sky), scene = new Scene(); assert.equal('own' in state, false); scene.update(state, 90, 60, 0);
        assert.equal(scene.picture.kind, pictureFor(state).kind); assert.equal(LIFE_KINDS.includes(scene.picture.kind), false); scene.draw(2);
    }
});

test('every act a room answers to is a real act of that life, and everyone it places has a look', () => {
    const acts = pack => new Set(pack.simulation.commands.map(c => c.id.split('.').at(-1)));
    for (const n of ['study', 'fit_coat', 'fit_gloves', 'bind_pair', 'dormant_coat', 'sever_coat', 'rebind_coat', 'dormant_gloves', 'sever_gloves']) assert.ok(acts(packs[0]).has(n), n);
    for (const n of ['console_off', 'welcome_hannah']) assert.ok(acts(packs[1]).has(n), n);
    for (const n of ['out_first', 'return_early', 'out_last', 'check_door', 'wait_for_link', 'return_after_link', 'take_sample', 'deliver_sample']) assert.ok(acts(packs[2]).has(n), n);
    for (const p of packs) for (const person of p.simulation.people) assert.ok(lifeLook(person.id), person.id);
});

test('the weave, the door and the ward follow what was really done', () => {
    assert.deepEqual(weaveOf({stock: {coat: 1}, done: {study: 1, fit_coat: 1}, offers: ['sever_coat', 'dormant_coat']}).coat, {here: true, fitted: true, bound: true, awake: true});
    assert.equal(weaveOf({stock: {coat: 1}, done: {fit_coat: 1}, offers: ['sever_coat', 'wake_coat']}).coat.awake, false);
    assert.equal(weaveOf({stock: {gloves: 1}}).coat.here, false, 'a coat you wear is not on its stand');
    const left = (...acts) => doorOf({done: Object.fromEntries(acts.map(a => [a, 1]))}).left;
    assert.deepEqual([left(), left('out_first'), left('out_first', 'return_early'), left('out_first', 'return_early', 'out_last')], [3, 2, 1, 0]);
    assert.equal(left('out_first', 'return_early', 'out_last', 'wait_for_link'), 2);
    assert.deepEqual(wardOf({}), {console: true, chair: false});
});

test('each room paints at a phone size and a wide one without a hole, and moves', () => {
    for (const kind of LIFE_KINDS) for (const [w, h] of [[187, 48], [90, 60], [322, 130]]) { const p = paintPlace({kind, w, h}); assert.equal(p.rgb.length, w * h * 3); assert.ok(p.floor > h * .4 && p.floor < h, kind); }
    for (const p of packs) { const scene = new Scene(); scene.update(own(p, labels(p)[0], {people: p.simulation.people.map(({id, label}) => ({id, name: label}))}), 187, 60, 0); const a = scene.draw(4).slice(); assert.notDeepEqual(a, scene.draw(4.6).slice(), p.id); }
});

test('only people who are here are drawn, and stepping through the door settles in the new room', () => {
    const [inn, shop] = labels(wanderingInnDoor), who = n => ({id: `book.twi.door.${n}`, name: n}), with_ = people => { const s = new Scene(); s.update(own(wanderingInnDoor, inn, {people}), 200, 90, 0); return s.draw(9).slice(); };
    assert.notDeepEqual(with_([who('moore')]), with_([])); assert.deepEqual(with_([who('octavia')]), with_([]), 'she keeps the shop, not the inn');
    const at = people => { const s = new Scene(); s.update(own(wanderingInnDoor, shop, {people}), 200, 90, 0); return s.draw(9).slice(); }; assert.deepEqual(at([]), at([who('octavia')]), 'the place says she is at her bench from the first visit');
    const scene = new Scene(); scene.update(own(wanderingInnDoor, inn), 200, 90, 0); scene.draw(5); const next = own(wanderingInnDoor, shop, {done: {out_first: 1}}); scene.update(next, 200, 90, 6); assert.ok(scene.through); scene.draw(6.3); scene.draw(8);
    assert.equal(scene.through, null); const calm = new Scene(); calm.update(own(wanderingInnDoor, inn), 200, 90, 0); calm.draw(1); calm.update(next, 200, 90, 1000); calm.settle(); const plain = new Scene(); plain.update(next, 200, 90, 0); plain.settle(); assert.deepEqual(calm.draw(1000).slice(), plain.draw(1000).slice(), 'a still picture shows the finished step');
});

test('a life that never says the hour gets no borrowed sun, moon or evening', () => {
    const home = {hour: 22, minute: 0}, clock = stageClock({calendar: null}, {}, home); assert.equal(clock.timeless, true);
    assert.equal('timeless' in stageClock({}, {}, home), false); assert.equal('timeless' in stageClock({calendar: {hour: 9}}, {}, home), false);
    const at = hour => { const s = new Scene(); s.update(stageState(frame(supLeadLife, 'A road outside'), {hour, season: 'Summer', weather: 'Dry', timeless: true, story: {}}), 120, 70, 0); s.settle(); return s.draw(4).slice(); };
    assert.deepEqual(at(2), at(18));
});

test('the panel hands over acts by name and never a person who is elsewhere', () => {
    const s = storyOf({active: true, jobs: [{label: 'Fit', commandId: 'book.ss.apprentice.fit_coat', remaining: 3, duration: 12}], completions: {'book.ss.apprentice.study': 1}, stock: {'book.ss.apprentice.coat': {label: 'Coat', count: 1}}, actions: [{id: 'book.ss.apprentice.sever_coat'}], present: []});
    assert.deepEqual(s, {job: 'Fit', act: 'fit_coat', progress: .75, done: {study: 1}, stock: {coat: 1}, offers: ['sever_coat'], people: [], gu: []});
});

test('everyone gets clothes, whatever their name adds up to, and wears what fits the place', () => {
    for (let i = 0; i < 400; i++) assert.ok(villagerLook(`person.${i}`).top, String(i));
    const hp = 'book.hp.lead.world'; assert.ok(heroLook(hp, 'greathall').scarf); assert.equal(heroLook(hp, 'cupboard').scarf, undefined);
    assert.ok(dressOf(hp, 'greathall', 'book.hp.lead.ron').coat); assert.equal(dressOf(hp, 'suburb', 'book.hp.lead.vernon').scarf, undefined); assert.equal(dressOf('base.frontier', 'village', 'x'), null);
});

test('the train ride is drawn as the train, in the light of the real hour, and stops when the ride does', () => {
    const ride = {worldId: 'book.hp.lead.world', place: 'Your room under the stairs', job: 'Take the train to Hogwarts · 8 h'};
    assert.equal(lifePicture(ride).kind, 'train'); assert.equal(lifePicture({...ride, job: ''}), null); assert.equal(lifePicture({...ride, place: 'Hogwarts, the Great Hall', job: 'Attend Potions'}), null);
    const at = (hour, t = 4) => { const s = new Scene(); s.update({...ride, own: true, hour, season: 'Autumn', weather: 'Dry', enemies: [], people: [], types: []}, 160, 80, 0); s.settle(); return s.draw(t).slice(); };
    assert.notDeepEqual(at(10), at(20)); assert.notDeepEqual(at(10), at(10, 4.5));
});

test('nobody without a stated body is drawn as a person unless we know they are one', async () => {
    const folder = new URL('../src/world_packs/', import.meta.url), known = new Set(['academy_elder', 'yoo_soo_ha', 'hellfire_maiden', 'octavia', 'moore', 'lyonette', 'benny']), {drawnAsPerson} = await import('../src/structured_pack_runtime.js');
    for (const file of readdirSync(folder).filter(f => f.endsWith('.js'))) for (const pack of Object.values(await import(new URL(file, folder)))) for (const p of pack?.simulation?.people || []) if (!p.body?.form) assert.equal(drawnAsPerson(p), known.has(p.id.split('.').at(-1)), p.id);
});

test('a coat you wear is not on its stand while you do something else, and a thread needs an active bond', () => {
    const worn = {job: 'Study', act: 'study', stock: {gloves: 1}, done: {fit_coat: 1}}; assert.equal(weaveOf(worn).coat.here, false); assert.equal(weaveOf(worn).gloves.here, true);
    for (const act of ['bind_pair', 'practice_pair']) assert.deepEqual([weaveOf({job: 'x', act}).coat.here, weaveOf({job: 'x', act}).gloves.here], [true, true], act);
    assert.deepEqual([weaveOf({job: 'x', act: 'rebind_coat'}).coat.here, weaveOf({job: 'x', act: 'rebind_coat'}).gloves.here], [true, false]);
    const link = (offers, act = '') => weaveOf({stock: {coat: 1, gloves: 1}, done: {fit_coat: 1, fit_gloves: 1}, offers, act, job: act}).linked;
    assert.equal(link(['sever_coat', 'dormant_coat', 'sever_gloves', 'dormant_gloves']), true); assert.equal(link(['sever_coat', 'wake_coat', 'sever_gloves', 'dormant_gloves']), false, 'one side sleeps');
    assert.equal(link([], 'rebind_coat'), false, 'the gloves are still severed'); assert.equal(link(['sever_coat', 'sever_gloves']), false);
});

test('the last crossing is walked too, though the door is dark on the other side', () => {
    const [inn, shop] = labels(wanderingInnDoor), done = (...n) => Object.fromEntries(n.map(a => [a, 1])), scene = new Scene();
    scene.update(own(wanderingInnDoor, inn, {done: done('out_first', 'return_early')}), 200, 90, 0); scene.draw(5); scene.update(own(wanderingInnDoor, shop, {done: done('out_first', 'return_early', 'out_last')}), 200, 90, 6);
    assert.ok(scene.through); assert.equal(scene.painting.door, undefined, 'and it gives no light'); scene.draw(6.4); scene.draw(8); assert.equal(scene.through, null);
});

test('the picture is told what you are wearing, at home and in another life', async () => {
    const {wornBy} = await import('../src/ui/live_stage.js');
    const home = {id: 'Wolf pelt cape'}, coat = {id: 'book.ss.apprentice.coat'};
    const told = (worldId, place, gear, story) => stageState({worldId, place, placeTypes: [], people: [], enemies: [], doing: {worn: wornBy(gear)}}, {hour: 9, season: 'Summer', weather: 'Dry', story});
    assert.deepEqual(told('base.frontier', 'Village', {cape: home, torso: null}).worn, [home.id]); assert.deepEqual(told('base.frontier', 'Village', {}).worn, []);
    const life = told('book.ss.apprentice.world', 'Awakened artisan workroom', {torso: coat}, {}); assert.deepEqual(life.worn, ['book.ss.apprentice.coat']);
    assert.notDeepEqual(heroLook(life.worldId, 'weaveroom', life), heroLook(life.worldId, 'weaveroom', {...life, worn: []}), 'the coat is on you');
});
