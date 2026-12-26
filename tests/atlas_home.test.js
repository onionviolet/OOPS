import {playFor, readingFor} from '../prototypes/world-atlas/home-life.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readLife, freshLife, walksFrom, wayTo, whereText, opensText, purposeText, hoursAt, nextToOpen, foldedFights, minutesText, searchRows} from '../prototypes/world-atlas/home-life.mjs';
import {choicesIn, nameAndRole, openingSteps} from '../prototypes/world-atlas/home-places.mjs';
import {homeData, findRows, homeFind, roughPlaces, choicesFor} from '../prototypes/world-atlas/home-data.mjs';

const source = name => readFile(new URL('../prototypes/world-atlas/' + name, import.meta.url), 'utf8');
const place = (id, routes, more = {}) => ({id, name: id, about: '', open: false, parent: '', people: [], work: [], craft: false, bed: false, home: null, marks: [], danger: null, fights: [], steps: [],
    routes: Object.entries(routes).map(([to, minutes]) => ({id: to, minutes})), ...more});
const places = [
    place('Village', {Mill: 30, Road: 240, Field: 15, Duel: 0}, {open: true, current: true, people: [{id: 'hesk', name: 'Old Hesk', role: 'the elder', met: true}, {id: 'dun', name: 'Dunstan', role: '', trader: true, met: true}], work: [{name: 'patrolling', type: 'JOB'}]}),
    place('Mill', {Village: 30}, {steps: [{kind: 'talk', who: 'Old Hesk', text: 'I cleared the cave'}], work: [{name: 'balancing', type: 'TRAINING'}]}),
    place('Road', {Village: 240, Town: 240}, {steps: [{kind: 'clear', at: 'Field', times: 2}]}),
    place('Town', {Road: 240}, {open: true}),
    place('Field', {Village: 15}, {danger: {rank: 1}, fights: ['Wolf rat'], steps: [{kind: 'do', at: 'Mill', text: 'Look about'}]}),
    place('Duel', {Village: 0}, {danger: {rank: 4, challenge: true}, name: 'Fight the guard!'}),
];
const save = (at, open, more = {}) => ({'current location': at, character: {name: 'Hero'}, 'current time': {year: 999, month: 4, day: 2, hour: 8, minute: 5, day_count: 2},
    availabilities: {location: open}, ...more});

test('two saves in two places give two different green boxes, and reading changes neither', () => {
    const one = save('Village', {Village: 1, Mill: 1}), two = save('Town', {Village: 1, Mill: 0, Road: 1, Town: 1}), before = JSON.stringify([one, two]);
    const a = readLife(one, places), b = readLife(two, places);
    assert.equal(a.here, 'Village');
    assert.equal(b.here, 'Town');
    assert.equal(JSON.stringify([one, two]), before);
    assert.deepEqual([...walksFrom(places, a.here, a.open).keys()].sort(), ['Mill', 'Village']);
    assert.equal(walksFrom(places, b.here, b.open).get('Village').minutes, 480);
    assert.deepEqual([a.day, a.hour, a.minute], [2, 8, 5]);
});
test('a place that is finished, shut, or unknown to an older save is not called open by mistake', () => {
    const life = readLife(save('Village', {Village: 1, Mill: 3, Road: 5}), places);
    assert.deepEqual([life.open.has('Mill'), life.open.has('Road'), life.open.has('Town'), life.open.has('Field')], [false, false, true, false]);
    assert.equal(readLife(save('book.elsewhere', {Village: 1}), places).here, null);
    const travelling = readLife(save('Village', {Village: 1}, {expansion: {actors: {player: {facts: {'original_frontier.travel.remaining': 12, 'original_frontier.travel.to': 'Mill'}}}}}), places);
    assert.deepEqual(travelling.journey, {to: 'Mill', minutes: 12});
});
test('the three answers say where, what opens it and what it is for', () => {
    const fresh = {places, life: null, start: 'Village'}, by = id => places.find(p => p.id === id);
    assert.equal(whereText(by('Village'), fresh), 'Every ordinary life begins here.');
    assert.equal(whereText(by('Mill'), fresh), '30 min from the Village.');
    assert.equal(whereText(by('Town'), fresh), '8 h from the Village, by Road.');
    assert.equal(opensText(by('Mill'), fresh), 'Say to Old Hesk: “I cleared the cave”');
    assert.equal(opensText(by('Road'), fresh), 'Clear Field 2 times.');
    assert.equal(opensText(by('Town'), fresh), 'Open as soon as you can reach Road.');
    assert.equal(purposeText(by('Mill'), places), 'Train: balancing.');
    assert.equal(purposeText(by('Field'), places), 'Fight wolf rat. Winning opens Road.');
    const life = readLife(save('Mill', {Village: 1, Mill: 1}), places), mine = {places, life, start: 'Village'};
    assert.equal(whereText(by('Mill'), mine), 'You are here.');
    assert.equal(opensText(by('Village'), mine), 'Open to you now.');
    assert.match(whereText(by('Road'), mine), /^4 h 30 min from you, by Village, once it opens\.$/);
    assert.deepEqual(nextToOpen(places, life).map(row => row.place.id), ['Field'], 'Road waits on a fight this life cannot reach yet');
    assert.equal(minutesText(2160), '36 h');
});
test('the way to a box follows real walks, and a one-off fight folds into its place', () => {
    const walks = walksFrom(places, 'Village');
    assert.deepEqual(wayTo(walks, 'Town'), ['Village', 'Road', 'Town']);
    assert.deepEqual(wayTo(walks, 'Nowhere'), []);
    assert.deepEqual([...foldedFights(places)], [['Duel', 'Village']]);
    assert.deepEqual([...walksFrom(places, 'Village', freshLife(places).open).keys()], ['Village']);
});
test('hours tell what is on now for this life', () => {
    const hours = [{place: 'Village', what: 'Watch', who: 'Harl', period: 1440, opens: 420, closes: 600}], life = readLife(save('Village', {Village: 1}), places);
    assert.deepEqual(hoursAt(places[0], hours, life), [{what: 'Watch', who: 'Harl', when: '07:00 to 10:00', now: true}]);
    assert.equal(hoursAt(places[0], hours, null)[0].now, false);
});
test('place facts come from game data shapes', () => {
    assert.deepEqual(nameAndRole('Old Hesk, the village elder'), {name: 'Old Hesk', role: 'the village elder'});
    const rows = choicesIn({a: [{idea: 'idea-0001', world: 'base.frontier', place: 'Village', title: 'The count', text: 'Harl waits.'}]}, {b: {name: 'Edda', who: 'laundress', visits: {e1: {ask: 'Sign?', choices: {none: {idea: 'idea-0112'}}}}}});
    assert.deepEqual(rows.map(r => [r.idea, r.place, r.who]), [['idea-0001', 'Village', ''], ['idea-0112', '', 'Edda']]);
    const steps = openingSteps({dialogues: {elder: {textlines: {x: {name: 'key', rewards: {locations: [{location: 'Mill'}]}}}}}, locations: {Cave: {repeatable_reward: {locations: [{location: 'Deep'}]}}}}, () => 'Old Hesk', () => 'All done');
    assert.deepEqual([steps.get('Mill'), steps.get('Deep')], [[{kind: 'talk', who: 'Old Hesk', text: 'All done'}], [{kind: 'clear', at: 'Cave', times: 1}]]);
});
test('a choice lights a place only when the game that opens really has it', () => {
    const facts = {choices: [{idea: 'idea-0001', place: 'Village', title: 'The count'}, {idea: 'idea-0002', place: 'Mill', title: 'The gap'}]};
    const map = {editions: {e: {key: 'twi', title: 'The Wandering Inn, volume 1 (notes)'}}, ideas: [{id: 'idea-0001', edition: 'e', name: 'n'}]};
    assert.deepEqual(choicesFor(facts, {map, built: new Set(['idea-0001']), worldOf: () => 'twi'}).map(c => [c.place, c.from, c.fromWorld]), [['Village', 'The Wandering Inn, volume 1', 'twi']]);
});
test('search finds a place, person, world and turning point, and an event title never leaves the server', () => {
    const snapshot = {frontier: [], others: [], books: {}, findings: {worlds: []}, commit: 'abc'}, trails = [{book: 'hp1', world: 'hp', title: 'Book one', asks: [{id: 'e1', text: 'Who is Nicolas Flamel?', from: 'c11p121'}]}];
    const data = homeData({snapshot, facts: {places, hours: [], choices: [], others: []}, map: null, built: new Set(), worldOf: () => '', trails, trailOpen: true}), rows = findRows(data, snapshot, trails);
    const first = q => homeFind(rows, q)[0];
    assert.equal(first('mill').href, '/?place=Mill');
    assert.deepEqual([first('hesk').kind, first('hesk').href], ['Person', '/?place=Village&person=hesk']);
    assert.equal(first('lord of the').href, '/worlds?world=lotm');
    assert.deepEqual([first('flamel').kind, first('flamel').href], ['Turning point', '/trail?book=hp1']);
    assert.deepEqual(homeFind(rows, '   '), []);
    assert.deepEqual(searchRows([{kind: 'Place', label: 'Cat café'}], 'cafe').length, 1);
});
test('the first ever start still has a map, with walks home from a fight', () => {
    const rough = roughPlaces({frontier: [{id: 'Village', label: 'Village', current: true, routes: [{id: 'Field', minutes: 15}], craft: [], marks: []}, {id: 'Field', label: 'Field', routes: [{id: 'Village'}], craft: [], marks: []}]});
    assert.equal(rough.places[1].routes[0].minutes, 15);
    assert.equal(rough.rough, true);
});
test('the page keeps a save in memory, forwards old addresses and links the old tools once', async () => {
    const [html, view, serve, old] = await Promise.all(['home.html', 'home-view.mjs', 'serve.mjs', 'index.html'].map(source));
    assert.match(html, /location\.replace\('\/classic' \+ location\.search \+ location\.hash\)/);
    assert.doesNotMatch(view, /localStorage|sessionStorage|indexedDB|method:\s*['"]POST|sendBeacon|XMLHttpRequest/);
    assert.match(serve, /creatures\|studio\|classic/);
    assert.match(serve, /'\/calm\.css':/);
    assert.ok(old.indexOf('/atlas-type.css') < old.indexOf('/calm.css'));
    for (const id of ['systems', 'library', 'creatures', 'progress', 'workbench', 'codex', 'changes', 'find']) assert.match(html, new RegExp('/classic#' + id + '"'));
});

test('a second choice of one idea names the start that really opens, and carries where it was opened from', () => {
    const choices = [{idea: 'idea-0002', title: 'Harl’s heel', place: 'Village'}, {idea: 'idea-0002', title: 'The gap under the mill door', place: 'Eastern & mill'}, {idea: 'idea-0112', title: 'A loan', place: ''}];
    const places = [{id: 'Village', name: 'Village'}, {id: 'Eastern & mill', name: 'Eastern mill'}], play = n => playFor(choices[n], choices, places);
    assert.deepEqual(play(0), {own: true, href: '/idea-play?idea=idea-0002&at=Village', text: 'Play it in a throwaway game'});
    assert.deepEqual(play(1), {own: false, href: '/idea-play?idea=idea-0002&at=Eastern%20%26%20mill', text: 'Play the Village version, “Harl’s heel”'});
    assert.equal(play(2).href, '/idea-play?idea=idea-0112');
});

test('a choice leads to the very volume it grew from, never a neighbour', () => {
    const worlds = [{id: 'mlm', trails: [{book: 'mlm1', title: 'Millennial Mage 1'}]}, {id: 'mol', trails: [{book: 'mol', title: 'Mother of Learning'}]},
        {id: 'lotm', trails: [{book: 'lotm1', title: 'Lord of the Mysteries, volume 1'}]}, {id: 'none', trails: []}];
    const book = (fromWorld, from) => readingFor({fromWorld, from}, worlds)?.book ?? null;
    assert.deepEqual([book('mlm', 'Millennial Mage, book 1'), book('mlm', 'Millennial Mage, book 2'), book('mol', 'Mother of Learning'), book('lotm', 'Lord of Mysteries, volume 2'), book('none', 'X, book 1'), book('gone', 'X')],
        ['mlm1', null, 'mol', null, null, null]);
});
