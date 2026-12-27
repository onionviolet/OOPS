// World pages: story order, "Read to", who someone is, and which search result comes first. All records here are invented.
import assert from 'node:assert/strict';
import test from 'node:test';
import {limitsFor, chaptersOnly, homeScope, scopedIdeas, scopeRecords} from '../prototypes/world-atlas/reading-scope.mjs';
import {readingQuery, rememberChapter, resumeChapter, chapterLabel, inStoryOrder, keepReadTo, limitCast, limitName, limitReading, prepareReading, readTo, setReading, trailBooks, trailChapter, withLead} from '../prototypes/world-atlas/reading-order.mjs';
import {identities, rolePhrase} from '../prototypes/world-atlas/person-identity.mjs';
import {buildFindIndex, projectFindSubjects, searchAtlas} from '../prototypes/world-atlas/atlas-find.mjs';

const scene = (id, locator, shard, people = [], related = []) => ({id, locator, locators: [locator], shards: [shard], people, refs: [], place: null, detail: {related}});
const note = (what, locator, shard, about = []) => ({what, about, locator, label: 'S', sources: [{label: 'S', locator, shard}]});
function saga() {
    return {
        keys: ['saga2', 'saga7', 'saga1'], counts: {people: {distinct: 2}}, life: [], fills: [{id: 'f', what: 'a guess'}], rules: [
            {id: 'saga.ability.lamp', name: 'Lamp', kind: 'ability', locator: 'zh b2 第3章 p1', sources: [{label: 'S', locator: 'zh b2 第3章 p1'}, {label: 'S', locator: 'zh b7 第1章 p9'}], inputs: [],
                results: [{what: 'lights a room', locator: 'zh b2 第3章 p1'}, {what: 'ends the war', locator: 'zh b7 第1章 p9'}], conditions: ['only at the end'], people: ['saga.person.ada']}],
        scenes: [scene('last', 'zh 第1章 p4', 'saga7c001', ['saga.person.bo']), scene('middle', 'zh b2 第3章 p1', 'saga2c003', ['saga.person.ada']), scene('old', 'zh 第16章 p2', 's1v', ['saga.person.ada']), scene('lost', 'zh 第5章 p1', 'elsewherec1')],
        notes: [note('Ada keeps the gate', 'zh 第16章 p2', 's1v', ['saga.person.ada']), note('Bo burns the gate', 'zh 第1章 p4', 'saga7c001', ['saga.person.bo']), ...[1, 2, 3, 4, 5, 6].map(i => note('n' + i, `zh b2 第${i}章 p1`, 'saga2c00' + i))],
        entities: [
            {id: 'saga.person.ada', label: 'Ada', col: 'people', kind: 'person', first: 'zh 第16章 p2', aliases: ['Ada', 'The Last Queen'], names: [{name: 'Ada', locator: 'zh 第16章 p2'}, {name: 'The Last Queen', locator: 'zh b7 第1章 p9'}],
                facts: [{what: 'Ada keeps the gate', label: 'S', locator: 'zh 第16章 p2'}, {what: 'Ada is the last queen', label: 'S', locator: 'zh b7 第1章 p9'}], relations: [{with: 'saga.person.bo', kind: 'friend', locator: 'zh b2 第3章 p1'}]},
            {id: 'saga.person.bo', label: 'Bo', col: 'people', kind: 'person', first: 'zh 第1章 p4', aliases: [], names: [], facts: [{what: 'Bo burns the gate', label: 'S', locator: 'zh 第1章 p4'}]}],
    };
}

test('scenes sort by volume, then chapter, and a scene with no volume says so and comes last', () => {
    const raw = saga(), digest = prepareReading(raw); setReading(digest.reading);
    assert.deepEqual(digest.scenes.slice().sort(inStoryOrder).map(s => s.id), ['old', 'middle', 'last', 'lost']);
    assert.equal(chapterLabel(digest.scenes[0].locator), 'Volume 7, chapter 1');
    assert.equal(chapterLabel(digest.scenes.at(-1).locator), 'chapter 5, volume not noted');
    // Saved pins compare the wording as read, so the reading itself is untouched.
    assert.equal(raw.scenes[0].locator, 'zh 第1章 p4'); assert.equal(prepareReading(raw), digest);
    setReading(null);
});
test('a book whose chapters run straight through shows the chapter alone', () => {
    const digest = prepareReading({keys: ['x1', 'x2'], entities: [], rules: [], life: [], notes: [], scenes: [scene('a', 'zh b1 第9章 p1', 'x1c1'), scene('b', 'zh b2 第101章 p1', 'x2c1')]});
    assert.equal(digest.reading.many, false); assert.equal(chapterLabel('zh b2 第101章 p1', digest.reading), 'chapter 101');
});
test('Read to hides every later row, its name, its count and anything with no known place', () => {
    const digest = prepareReading(saga()), early = limitReading(digest, {volume: 2, chapter: 10});
    assert.deepEqual(early.scenes.map(s => s.id), ['middle', 'old']);
    assert.deepEqual(early.entities.map(e => e.id), ['saga.person.ada']); assert.equal(early.counts.people.distinct, 1);
    const [ada] = early.entities;
    assert.deepEqual(ada.aliases, ['Ada']); assert.deepEqual(ada.facts.map(f => f.what), ['Ada keeps the gate']); assert.deepEqual(ada.relations, []);
    assert.deepEqual(early.rules[0].results.map(r => r.what), ['lights a room']); assert.deepEqual(early.rules[0].conditions, []); assert.equal(early.rules[0].sources.length, 1);
    assert.deepEqual(early.fills, []); assert.doesNotMatch(JSON.stringify([early.entities, early.rules, early.scenes, early.notes]), /Queen|queen|burns|war/);
    assert.equal(limitReading(digest, null), digest); assert.equal(limitReading(early, {volume: 2, chapter: 10}), early);
    const pack = limitCast({people: [{id: 'p1', indexId: 'saga.person.ada', locator: 'x', meetings: [{locator: 'zh b7 第1章 p1'}]}, {id: 'p2', indexId: 'saga.person.bo'}], places: [{id: 'q', locator: 'zh b2 第1章 p1', scenes: [], people: [{id: 'p1'}, {id: 'p2'}]}]}, early);
    assert.deepEqual(pack.people.map(p => [p.id, p.meetings.length]), [['p1', 0]]); assert.deepEqual(pack.places[0].people, [{id: 'p1'}]);
});
test('the choice is remembered per world and everything is the default', () => {
    const kept = new Map(), store = {getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k)};
    assert.equal(readTo('saga', store), null);
    keepReadTo('saga', {volume: 2, chapter: 5}, store); assert.deepEqual(readTo('saga', store), {volume: 2, chapter: 5}); assert.equal(readTo('other', store), null);
    assert.equal(limitName({volume: 2, chapter: 5}, prepareReading(saga()).reading), 'Volume 2, chapter 5');
    keepReadTo('saga', null, store); assert.equal(readTo('saga', store), null);
});
test('the turning points link carries the same limit', () => {
    const books = [{book: 'hp1', chapters: 17, parts: []}, {book: 'hps', chapters: 35, parts: [{from: 1, to: 17}, {from: 18, to: 35}]}, {book: 'lotm2', chapters: 269, parts: []}, {book: 'lotm1', chapters: 213, parts: []}], many = {many: true};
    assert.deepEqual(trailBooks(books, 'hp').map(b => b.book), ['hps']); assert.deepEqual(trailBooks(books, 'lotm').map(b => b.book), ['lotm1', 'lotm2']); assert.deepEqual(trailBooks(books, 'worm'), []);
    assert.equal(trailChapter(books[1], {volume: 2, chapter: 4}, many), 21); assert.equal(trailChapter(books[1], null, many), 35);
    assert.equal(trailChapter(books[2], {volume: 1, chapter: 20}, many), null); assert.equal(trailChapter(books[2], {volume: 2, chapter: 20}, many), 20); assert.equal(trailChapter(books[3], {volume: 3, chapter: 2}, many), 213);
});

const when = l => Number(/c(\d+)/.exec(l)[1]), fact = (what, c, label = 'S') => ({what, label, locator: `en b1 c${c} p1`});
const headline = (person, names = {}) => identities({aliases: [], routine: [], relations: [], ...person}, {when, nameOf: id => names[id], proper: new Set(['hillschool'])})[0]?.text;
test('a headline is the work someone does, early and often, never one late remark', () => {
    const keeper = {label: 'Odo Fern', facts: [fact('Odo is the gatekeeper', 1), fact('Odo works as gamekeeper', 2), fact('Odo carries a lamp', 9), fact('Odo is a king, joked about on the radio', 40)], routine: [fact('Hillschool gamekeeper', 3), fact('Hillschool gamekeeper', 5), fact('gamekeeper; mends fences', 6)]};
    assert.equal(headline(keeper), 'Hillschool gamekeeper');
    assert.equal(headline({label: 'Ina Vole', facts: [fact('Ina walks home', 1), fact('Ina sings', 2), fact('Ina eats', 3), fact('Ina is a queen', 50)]}), undefined);
    assert.equal(headline({label: 'Ina Vole', facts: [fact('Ina is disguised as a doctor', 1), fact('Ina is not a teacher', 1), fact('Ina is a sailor', 1, 'I')]}), undefined);
});
test('without a job, the closest tie or the group says who they are', () => {
    const names = {t: {label: 'Pim Fern', type: 'people', seen: 9}, g: {label: 'Lamp Watch', type: 'groups'}, d: {label: 'Sea God', type: 'groups', kind: 'deity'}};
    const tie = (w, kind, c) => ({with: w, kind, label: 'S', locator: `en b1 c${c} p1`});
    assert.equal(headline({label: 'Pam Fern', facts: [], relations: [tie('t', 'twin sister', 1), tie('t', 'twin', 2), tie('g', 'member', 1)]}, names), 'Twin of Pim Fern');
    assert.equal(headline({label: 'Rue Ash', facts: [], relations: [tie('g', 'member', 1), tie('g', 'member', 2), tie('d', 'leader', 1)]}, names), 'Member of the Lamp Watch');
});
test('only a plain role phrase passes', () => {
    assert.equal(rolePhrase('fourth boatswain of the Grey Heron, under Mara').text, 'Fourth boatswain of the Grey Heron');
    for (const text of ['meets students at the station', 'brother', 'dead king', 'master', 'told to be a teacher', 'keeper of 3 keys']) assert.equal(rolePhrase(text), null, text);
});

test('search puts the most seen person of that name first, and finds other names', () => {
    const person = (id, label, seen, aliases = []) => ({id, label, col: 'people', kind: 'person', seen, aliases});
    const index = buildFindIndex({subjects: projectFindSubjects({digests: [{world: 'saga', scenes: [], entities: [person('a', 'Orrin', 2), person('b', 'Orrin Vale', 300, ['The Lamplighter']), person('c', 'Instructor Orrin', 20), {...person('d', 'Orrin’s hut', 40), col: 'places'}, person('e', 'Corrington', 900)]}]})});
    const labels = q => searchAtlas(index, {q}).groups[0].rows.map(r => r.label);
    assert.deepEqual(labels('orrin'), ['Orrin Vale', 'Orrin', 'Instructor Orrin', 'Orrin’s hut', 'Corrington']);
    const [hit] = searchAtlas(index, {q: 'the lamplighter'}).groups[0].rows;
    assert.equal(hit.label, 'Orrin Vale'); assert.equal(hit.alias, 'The Lamplighter');
    assert.deepEqual(Object.keys(hit).filter(k => ['seen', 'names', 'nameSearch', 'search'].includes(k)), []);
});

test('a scene uses the main character’s name, only where the book has one', () => {
    assert.equal(withLead('Lead takes the post', 'lr.lotm.main.1'), 'Klein takes the post');
    assert.equal(withLead('The lead’s room is searched', 'lr.ri.main.1'), 'Fang Yuan’s room is searched');
    assert.equal(withLead('Lead takes the post', 'lr.asl.main.1'), 'Lead takes the post');
    assert.equal(withLead('Leads go cold here', 'lr.lotm.main.1'), 'Leads go cold here');
});

test('search holds back what a reader has not met, by name as well as by chapter', () => {
    const digest = {world: 'saga', keys: ['saga'], notes: [], life: [], rules: [], entities: [
        {id: 'saga.person.ann', label: 'Ann', col: 'people', kind: 'person', first: 'en c1 p1', aliases: ['The Masked Queen'], names: [{name: 'The Masked Queen', locator: 'en c9 p2'}]},
        {id: 'saga.person.queen-guard', label: 'Queen’s guard', col: 'people', kind: 'person', first: 'en c8 p1'},
        {id: 'saga.person.lost', label: 'Queen nobody placed', col: 'people', kind: 'person'}],
    scenes: [{id: 'lr.saga.1', locator: 'en c1 p1', locators: ['en c1 p1', 'en c7 p1'], shards: ['s'], people: ['saga.person.ann'], refs: [], detail: {}}]};
    const index = buildFindIndex({readings: {saga: {many: false}}, subjects: projectFindSubjects({digests: [digest]}),
        rules: {worlds: [{id: 'book.saga', label: 'Saga'}], records: [{id: 'r1', key: 'r1', name: 'Queen rule', statement: 'A queen rules.', world: 'book.saga', sourceKind: 'source', implementation: {}, sources: {books: [], locators: []}}]}});
    const labels = (q, readTo) => {const found = searchAtlas(index, {q, readTo}); return [found.groups.flatMap(g => g.rows.map(r => r.label)).sort(), found.ahead];};
    assert.deepEqual(labels('queen', {})[0], ['Ann', 'Queen nobody placed', 'Queen rule', 'Queen’s guard']);
    assert.deepEqual(labels('queen', {saga: [1, 3]}), [[], 4]);
    assert.deepEqual(labels('ann', {saga: [1, 3]})[0], ['Ann']);
    assert.deepEqual(labels('queen', {saga: [1, 9]})[0], ['Ann', 'Queen’s guard']);
    assert.deepEqual(labels('lr.saga.1', {saga: [1, 6]}), [[], 1]);
    assert.deepEqual(labels('queen', {other: [1, 1]})[1], 0);
    assert.ok(!JSON.stringify(searchAtlas(index, {q: 'ann', readTo: {saga: [1, 3]}}).groups).includes('Masked'));
    assert.throws(() => searchAtlas(index, {q: 'ann', readTo: {saga: ['x', 1]}}));
});

test('server holds back later names, whole-book counts, cast and guesses, even in JSON', () => {
    const raw = {...saga(), world:'saga', future:'secret', peopleV16:{slices:['secret']}, sealedScenes:18};
    const early = chaptersOnly(raw,[2,3]);
    assert.deepEqual(early.scenes.map(s=>s.id), ['middle','old']);
    assert.deepEqual(early.entities.map(e=>e.label), ['Ada']);
    assert.doesNotMatch(JSON.stringify(early), /secret|Queen|queen|burns|war|sealedScenes/);
    assert.equal(chaptersOnly(raw,[7,3]).entities.length,2);
    const data = {books:{saga:{people:[{name:'secret'}]}},findings:{worlds:[{world:'saga',counts:{total:712}}]},
        library:[{world:'saga',label:'secret'}],actors:{},others:[]};
    assert.doesNotMatch(JSON.stringify(scopeRecords(data,{saga:[2,3]})), /secret|712/);
    assert.equal(scopeRecords(data,{}), data);
});

test('a rewind in People wins over a stale turning point, including across editions', () => {
    const store = {getItem: key => key.endsWith(':saga') ? '{"volume":1,"chapter":2}' : null};
    const book = {book:'saga',world:'saga',chapters:60};
    assert.equal(resumeChapter(book,43,store),2);
    assert.equal(resumeChapter({...book,volume:2},43,store),0);
    assert.equal(resumeChapter({...book,world:'other'},43,store),43);
    assert.equal(resumeChapter(book,0,store),0);
    assert.equal(resumeChapter({...book,parts:[{from:1,to:4},{from:5,to:60}]},5,store),2);
});

test('chapter limits follow volume boundaries from the trail to the map and quick search', () => {
    const store = new Map();
    store.setItem = (k,v) => store.set(k,v);
    store.getItem = k => store.get(k);
    rememberChapter({world:'saga',book:'saga17',limit:5},store);
    assert.deepEqual(readTo('saga',store),{volume:17,chapter:5});
    rememberChapter({world:'saga',book:'sagas',parts:[{from:1,to:8},{from:9,to:12}],limit:9},store);
    assert.deepEqual(readTo('saga',store),{volume:2,chapter:1});
    const raw = {data:{worlds:[{id:'saga',people:17,opens:{place:'later'}}],choices:[
        {fromWorld:'saga',until:[2,2],title:'later'},{fromWorld:'saga',until:[1,8],title:'earlier'}]},
        trails:[{book:'saga2',world:'saga',asks:[{from:'c2p1',text:'later'},{from:'c1p1',text:'earlier'}]}]};
    const early = homeScope(raw,{saga:[2,1]});
    assert.doesNotMatch(JSON.stringify(early),/later/);
    assert.equal(early.data.worlds[0].people,0);
    assert.equal(early.trails[0].asks[0].text,'earlier');
    assert.equal(homeScope(raw,{saga:[2,2]}).data.choices.length,2);
    for (const read of ['null','[]','x','{"saga":[1,0]}','{"saga":[1,1,1]}','{"saga":[false,5]}']) {
        assert.equal(limitsFor(new URLSearchParams({read})),null);
    }
    assert.deepEqual(limitsFor(new URLSearchParams(readingQuery({saga:[2,1]}))),{saga:[2,1]});
    assert.equal(limitsFor(new URLSearchParams('read={}&read={}')),null);
});

test('the same idea gate protects the shelf, direct links and creator marks', () => {
    const map = {editions:{one:{key:'story',book:1}, two:{key:'story',book:2}, loose:{key:'story'}},
        ideas:[{edition:'one',at:{1:'1',3:'2'}},{edition:'two',at:{1:'1'}},{edition:'loose',at:{1:'1'}}]};
    const allowed = (v,c) => scopedIdeas(map, {story:[v,c]}, key=>key).ideas.map(row=>row.edition);
    assert.deepEqual(allowed(1,2),[]);
    assert.deepEqual(allowed(1,3),['one']);
    assert.deepEqual(allowed(2,1),['one','two']);
    assert.equal(scopedIdeas(map,{},key=>key),map);
});
