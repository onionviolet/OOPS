// What a player reads in the first hour, in plain words. Each of these once showed builder's terms or half a sentence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plainAnswer} from '../src/talk_dialogue_host.js';
import {settleDefeatXp} from '../src/reward_scaling_native.js';
import {neighborAdvance, neighborView, regardWords, startNeighbors} from '../src/neighbors.js';
import {TACTICS, tacticWords} from '../src/absorb_p23/combat_options/runtime.js';
import {bookFinishedText} from '../src/book_finish_lines.js';
import {fieldView, FIELD_SITE} from '../src/absorb_p23/field_familiarity/index.js';

const frame = (over = {}) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, clock: 100, calendarMinute: 2000,
    day: 1, money: 0, have: () => 0, level: () => 0, ...over});

test('talk shows what a person does without asterisks around it', () => {
    assert.equal(plainAnswer('*[She looks away.]* Fine.'), '[She looks away.] Fine.');
    assert.equal(plainAnswer('Three * four'), 'Three * four');
});

test('one level is one level', () => {
    const {line} = settleDefeatXp({kind: 'Test rat', rank: 1, base: 1, level: () => 1});
    if (line) assert.match(line, /1 level below you/);
    assert.doesNotMatch(readFileSync(new URL('../src/reward_scaling_native.js', import.meta.url), 'utf8'), /\} levels (above|below) you/);
});

test('village news reads as a sentence', () => {
    const heard = neighborAdvance(startNeighbors(1), frame({day: 8}), 10).messages.filter(m => m.startsWith('Village news:'));
    assert.ok(heard.length);
    for (const line of heard) assert.match(line, /managed without you: .+\.$/);
});

test('a neighbor you never helped does not already know your face', () => assert.doesNotMatch(regardWords(0), /knows your face/));

test('a price is printed once: the cost, then what you hold', () => {
    const wend = neighborView(startNeighbors(1), frame()).people.find(p => p.id === 'wend');
    const timber = wend.trouble.options.find(o => o.cost === '3 Rough wood logs');
    assert.equal(timber.reason, 'You have 0.');
    for (const p of neighborView(startNeighbors(1), frame()).people) for (const o of p.trouble?.options || [])
        assert.ok(!o.cost || !o.reason.toLowerCase().includes(o.cost.toLowerCase()), `${o.cost} | ${o.reason}`);
});

test('the first shop names its goods in plain words', () => {
    for (const id of Object.keys(TACTICS)) {
        const {name, description} = tacticWords[id];
        assert.doesNotMatch(`${name} ${description}`, /P23|native|repeatable|projectile/);
    }
});

test('a finished book lists what it gave, and says nothing when it gave nothing', () => {
    assert.equal(bookFinishedText({}, 'Hero', () => ''), '');
    assert.match(bookFinishedText({rewards: {skills: ['a']}}, 'Hero', () => ''), /Hero.*a new skill/);
});

test('the herb bed says when it opens in days', () => {
    const calendar = {year: 999, month: 4, day: 4, hour: 9, minute: 0, day_count: 3};
    const v = fieldView(undefined, frame({knownSite: true, location: FIELD_SITE.location, calendar, conscious: true, controlled: true}));
    assert.match(v.summary, /The herb bed opens in \d+ days?/); assert.doesNotMatch(v.summary, /\d{3,} minutes|999/);
});

test('no builder’s terms are left in these lines', () => {
    const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    for (const [file, words] of [
        ['main.js', /Physical bed stock|adult Village cup maker\.'|without its rewards|native field outing/], ['display.js', /Carried, exact variant/],
        ['absorb_p23/host_joins/tranche_three_ui.js', /\(proposal\)/], ['absorb_p23/host_joins/tranche_one_ui.js', /\(proposal\)/], ['party_partner_content.js', /\(proposal\)/], ['book_world_lotm_ui.js', /canon run/],
        ['home_model.js', /in your own custody/], ['home_building_model.js', /at the actual site/],
        ['workspace_navigation.js', /now available in navigation|New panels/]]) assert.doesNotMatch(src(file), words, file);
});
