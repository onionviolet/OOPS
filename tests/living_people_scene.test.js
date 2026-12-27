// Telling it back, and running a place nobody planned for: every ending has words or none, never broken ones,
// and a scene that shares nothing with the Village runs on its own people, hours and nouns.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceEngineWorld, createEngineWorld} from '../src/engine_world.js';
import {chronicle, createPeoplePack, overheard, why, wordsOf} from '../src/living_village/people.js';
import {WAYS} from '../src/living_village/plans.js';
import {createPlace, packsFor} from '../src/living_village/places.js';
import {SCENE, createScene} from '../src/living_village/scene.js';

const DAY = 1440, P = 'v.people', pack = createPeoplePack(), BROKEN = /undefined|null|NaN|\[object/;
const run = (scene, drawRoot, days, packs = {ownPacks: [pack], packs: [pack.id]}) => advanceEngineWorld(createEngineWorld({...packs, drawRoot, ...scene}), days * DAY).engine;
const log = e => e.world.holders['v.annals'].state[P].list;
const said = e => [...chronicle(e, 0, Infinity, {most: 999}).map(r => r.text), ...log(e).map(r => why(e, r.id) ?? ''), ...Object.values(e.world.holders).filter(h => h.kind === 'place').flatMap(p => overheard(e, p.id, {since: 1e6}).map(r => r.text))];

test('every way can end in every "no" and still be told', () => {
    const base = run(createScene(), 7, 1), code = readFileSync(new URL('../src/living_village/people.js', import.meta.url), 'utf8');
    const nos = [...new Set([...[...code.matchAll(/no: (?:\w+ \? )?'([^']+)'(?: : '([^']+)')?/g)].flatMap(m => m.slice(1)), ...[...code.matchAll(/facts\.no = '([^']+)'/g)].map(m => m[1])].filter(Boolean))];
    assert.ok(nos.length >= 18 && ['away', 'stubborn', 'cant', 'wont', 'stood', 'called'].every(n => nos.includes(n)), nos.join());
    const want = {days: 12, coin: 5, top: 'food'}, o = {x: 'red', h: 'dunstan', g: 'bread', n: 3, c: 30, id: 'p1', y: 'gray', with: ['harl'], does: 'a stool'}, full = {x: 'red', y: 'gray', g: 'bread', n: 3, had: 1, over: {k: 'refused'}, with: ['harl'], name: 'the mill wheel'};
    let told = 0;
    for (const way of Object.keys(WAYS)) for (const no of nos) for (const facts of [{}, {x: 'red'}, full]) {
        const e = structuredClone({world: base.world}), id = way === 'dream' ? 'chair' : way === 'mend' ? 'wheel' : 'p1', at = 600;
        e.world.holders['v.annals'].state[P].list = [{id: 'e1', at, w: 9, k: 'plan', by: 'wend', way, o: {...o, id}, th: 'n1', want, word: [], terms: [], but: null, other: null}, {id: 'e2', at: at + 60, w: 9, k: 'fail', by: 'wend', way, o: {...o, id}, th: 'n1', no, ...facts}];
        for (const line of [...chronicle(e).map(r => r.text), why(e, 'e1') ?? '', why(e, 'e2') ?? '', ...overheard(e, 'lane').map(r => r.text)]) { assert.doesNotMatch(line, BROKEN, `${way} ending in ${no} with ${Object.keys(facts)}`); told++; }
    }
    assert.ok(told > 1000);
});

test('the months that used to throw read cleanly', () => {
    const village = run(createScene({field: {poor: 35}}), 4, 28), p = createPlace(12), place = run(p.scene, 12, 28, packsFor(p, {only: 'people'}));
    for (const e of [village, place]) { const gone = log(e).filter(r => r.k === 'fail' && r.no === 'away' && ['press', 'mediate'].includes(r.way)); for (const r of gone) assert.ok(r.x, 'the record says who was not in'); for (const line of said(e)) assert.doesNotMatch(line, BROKEN); }
});

// A salt town on a causeway. Nothing here is the Village's: no cart, no watch, no mill, and the tide sets the hours.
const person = (name, house, they, tr, keeps) => ({name, house, they, ...(keeps ? {keeps} : {}), tr: {honest: 5, bold: 5, proud: 5, warm: 5, mouth: 6, thrift: 5, craft: 5, spite: 5, ...tr}, dreams: []});
const HOLDS = {bread: 0, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 0, stool: 0}, HE = ['he', 'him', 'his'], SHE = ['she', 'her', 'her'];
const SALT = {
    loaf: 5, dreamRest: 9, places: {lane: 'the weigh-house', field: 'the kale strips', road: 'the causeway', pans: 'the pans', smoke: 'the smokehouse', loft: 'the net loft'},
    links: [['lane', 'pans', 4], ['lane', 'smoke', 6], ['lane', 'loft', 3], ['lane', 'field', 12], ['lane', 'road', 240]],
    houses: {
        marlers: {name: 'the Marlers', at: 'pans', members: ['ivo', 'nan'], oven: true, open: true, spend: 200, goods: {...HOLDS, bread: 6, flour: 60, grain: 40, coin: 200}, keep: {bread: 8, flour: 60}, sells: {bread: 30, flour: 5}, buys: {grain: 2},
            works: [{id: 'grind', at: 'pans', takes: {grain: 1}, gives: {flour: 1}, most: 40}, {id: 'bake', at: 'pans', takes: {flour: 5}, gives: {bread: 1}, most: 8}]},
        tove: {name: 'Tove', at: 'smoke', members: ['tove'], oven: true, spend: 160, goods: {...HOLDS, bread: 2, flour: 20, grain: 30, coin: 90}, keep: {grain: 40}, sells: {}, buys: {}, works: [{id: 'bake', at: 'smoke', takes: {flour: 5}, gives: {bread: 1}, most: 4}]},
        brand: {name: 'Brand', at: 'loft', members: ['brand'], spend: 180, goods: {...HOLDS, bread: 1, coin: 40}, keep: {}, sells: {}, buys: {}, works: []},
        player: {name: 'you', at: 'loft', members: ['player'], player: true, spend: 100, goods: {...HOLDS}, keep: {}, sells: {}, buys: {}, works: []}},
    field: {ripe: 60, most: 160, grow: 40, weeks: [100], reap: 30, poor: 60, rats: 5},
    people: {ivo: person('Ivo', 'marlers', HE, {proud: 7, warm: 3, thrift: 8, craft: 7}, 'shop'), nan: person('Nan', 'marlers', SHE, {warm: 7, mouth: 7}, 'night'), tove: person('Tove', 'tove', SHE, {mouth: 8, spite: 7}),
        brand: person('Brand', 'brand', HE, {honest: 3, bold: 8}), player: person('you', 'player', ['you', 'you', 'your'], {mouth: 0}, 'player')},
    ties: [['tove', 'ivo', -6, 1, 'the year the pans were moved'], ['ivo', 'tove', -4, 2, 'the year the pans were moved'], ['brand', 'nan', 4, 5, 'she left the door open in the storm'], ['nan', 'brand', 4, 4, 'he mends her nets']],
    promises: [['brand', 'tove', 'bread', 2, 4]],
    day: {slots: {day: [[0, 'home'], [180, 'sleep'], [660, 'home'], [700, 'work'], [945, 'lane'], [1010, 'work'], [1230, 'home']], night: [[0, 'watch'], [360, 'sleep'], [690, 'home'], [945, 'lane'], [1010, 'work'], [1080, 'home'], [1260, 'watch']]}, round: [[0, 'pans'], [180, 'smoke'], [300, 'loft'], [1260, 'lane']], noon: [965, 1005]},
    nouns: {goods: {bread: ['kelp cake', 'kelp cakes', 'kelp cake'], flour: ['scoop of meal', 'scoops of meal', 'meal'], grain: ['armful of kale', 'armfuls of kale', 'kale']}, lane: 'the causeway side', shop: 'the pans', oven: 'griddle', baked: 'griddled', baking: 'griddling',
        say: {poor: 'the sea got into the strips', poorLong: 'The sea came over the bank and took half the strips.'}},
};

test('a scene the pack has never seen runs on its own people, hours and words', t => {
    const e = run(createScene({}, SALT), 1, 28), text = said(e).join('\n');
    t.diagnostic(chronicle(e).map(r => r.text).join(' | ').slice(0, 900));
    assert.ok(log(e).length > 25 && new Set(log(e).map(r => r.by).filter(Boolean)).size >= 4, 'everybody there does something');
    assert.match(text, /kelp cake/); assert.match(text, /The sea came over the bank/);
    assert.doesNotMatch(text, /\b(bread|flour|grain|loaf|loaves|Town|well|mill|baked|oven|rats)\b/i); assert.doesNotMatch(text, BROKEN);
    assert.ok(!Object.keys(e.world.holders).some(id => Object.keys(SCENE.people).filter(x => x !== 'player').includes(id)), 'nobody from the Village came along');
    const words = wordsOf(e); assert.equal(words.amount('bread', 1), 'a kelp cake'); assert.equal(words.W.meet, 'the weigh-house');
    // They meet when the tide lets them, not at the Village's noon, and are asleep in what would be its morning.
    const heard = overheard(e, 'lane', {since: 1e6}); assert.ok(heard.length && heard.every(r => r.at % DAY >= 700));
    const midday = run(createScene({}, SALT), 1, 3.35), tove = midday.world.holders.tove; assert.equal(tove.place, 'smoke'); assert.equal(midday.world.clock % DAY, 504);
});

test('the Village has the same words with and without being asked for them', () => {
    const plain = run(createScene(), 3, 10), named = run(createScene({}, SCENE), 3, 10);
    assert.deepEqual(named.world, plain.world); assert.equal(wordsOf(plain).amount('bread', 2), 'two loaves'); assert.equal(wordsOf(plain).W.cart, 'the Town cart');
});
