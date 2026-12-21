import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContentRegistry} from '../src/expansion_engine.js';
import {emptyPackState,validatePack,loadContentPacks,enterPack,actPack,advancePackSettlement} from '../src/content_packs.js';
import {parkLoose} from '../src/content_absence.js';

const file = () => JSON.parse(readFileSync(new URL('./fixtures/packs/example.lantern/pack.json', import.meta.url), 'utf8'));
const serve = data => async path => ({ok: true, status: 200, json: async () => path.endsWith('manifest.json') ? {schema: 1, packs: ['example/pack.json']} : data});

test('a pack file adds a place and a skill, and its timed work raises the skill', async () => {
    const registry = createContentRegistry({worlds: [{id: 'base.frontier', label: 'Home'}]}), locations = {}, added = [], errors = [];
    const skillPort = {has: () => false, add: row => added.push(row.id)};
    const loaded = await loadContentPacks({registry, locations, skillPort, makeLocation: x => x, fetchFile: serve(file()), onError: e => errors.push(e.message)});
    assert.deepEqual([errors, added], [[], ['example.lampcraft']]);
    assert(locations['example.loft.room']);
    let state = actPack(enterPack(emptyPackState(), loaded.get('example')), loaded.get('example'), 'example.trim');
    const part = advancePackSettlement(state, loaded, 4);
    assert.deepEqual(part.grants, []);
    const done = advancePackSettlement(part.state, loaded, 1);
    assert.deepEqual(done.grants, [{skill: 'example.lampcraft', xp: 15}]);
    assert.equal(done.state.packs.example.values.lit, 1);
});

test('a skill that cannot be added, or practice with no duration, is refused', async () => {
    const registry = createContentRegistry({worlds: [{id: 'base.frontier', label: 'Home'}]}), locations = {}, errors = [];
    await loadContentPacks({registry, locations, makeLocation: x => x, fetchFile: serve(file()), onError: e => errors.push(e.message)});
    assert.deepEqual(errors, ['Optional skill cannot be added here.']);
    assert.deepEqual(locations, {});
    const instant = file();
    instant.activities[0].duration = 0;
    assert.throws(() => validatePack(instant), /practice needs/);
});

test('removing the file keeps the practice in the save and hands it back when the file returns', () => {
    const save = {levels: {person: {main_character: {total_xp: 3, skill_xp: {Running: 7, 'example.lampcraft': 30}}}}};
    const ports = {place: () => true, item: () => true, known: (category, id) => id !== 'example.lampcraft'};
    parkLoose(save, ports);
    assert.deepEqual(save.levels.person.main_character.skill_xp, {Running: 7});
    const stored = JSON.parse(JSON.stringify(save));
    parkLoose(stored, ports);
    assert.equal(stored.content_packs.loose.skills.main_character['example.lampcraft'], 30, 'a second load without the file keeps it');
    parkLoose(stored, {...ports, known: () => true});
    assert.equal(stored.levels.person.main_character.skill_xp['example.lampcraft'], 30);
    assert.equal(stored.content_packs.loose, undefined);
});
