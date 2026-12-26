import test from 'node:test';
import {tempDir} from './helpers/temp_dir.mjs';
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {once} from 'node:events';
import {pinIdeas, resolveIdea, ideaMarks, loadIdeaMap, loadIdeaMaps, ideasInGame, ideaList, paragraphList} from '../prototypes/world-atlas/idea-map.mjs';
import {createGameServer, gameFile, startSave, visitUrl} from '../prototypes/world-atlas/idea-game.mjs';
import {playChoice, playPage} from '../prototypes/world-atlas/play-bar.mjs';
import {ideasFor} from '../prototypes/world-atlas/canvas-play.mjs';
import {ideaSwitch} from '../src/ui/idea_link.js';

// Everything here is made up. Two volumes reuse chapter 3.
function fixture() {
    const base = tempDir(join(tmpdir(), 'idea-'));
    mkdirSync(join(base, 'readings'));
    const shard = (name, book, second) => writeFileSync(join(base, 'readings', name),
        `=== Chapter 3: title | book ${book}\np1: The lamp is out.\np2: ${second}\np3: She waits.\n`);
    shard('made_b1_ch003-003.txt', 1, 'A clerk names a rate.');
    shard('made_b2_ch003-003.txt', 2, 'A different volume.');
    writeFileSync(join(base, 'readings', 'madec003_rules.jsonl'),
        JSON.stringify({id:'made.rule', locator:'en b1 c3 p2', results:[{what:'A rate is not money.', locator:'en b1 c3 p2'}]}) + '\n');
    const map = {schema:'oops-idea-map/1',
        editions:{one:{key:'made', dir:'readings', shards:'made_b1_', book:1}},
        ideas:[{id:'idea-9999', edition:'one', name:'A lamp', taken:'taken', changed:'changed',
            at:{3:'1-2'}, readings:[['madec003_rules.jsonl', 1, 'right', 'note']]}]};
    return {base, map:pinIdeas(map, base)};
}
const passageFile = base => join(base, 'readings', 'made_b1_ch003-003.txt');

test('a pinned idea shows its own volume and marks its reading', () => {
    const {base, map} = fixture(), found = resolveIdea(map, 'idea-9999', base);
    assert.equal(found.status, 'matched');
    assert.deepEqual(found.passage[0].paragraphs.map(p => p.text), ['The lamp is out.', 'A clerk names a rate.']);
    assert.equal(found.readings[0].ok, true);
    assert.equal(found.readings[0].anchor, 'c3p2');
    const marks = ideaMarks(map, base);
    const row = {key:'made', file:'madec003_rules.jsonl', line:1, locator:'en b1 c3 p2'};
    assert.deepEqual(ideasFor(row, marks), ['idea-9999']);
    assert.deepEqual(ideasFor({...row, line:2}, marks), []);
    // The same stored line also holds observations from outside the scene.
    assert.deepEqual(ideasFor({...row, locator:'en b1 c3 p3'}, marks), []);
    assert.deepEqual(paragraphList('1-3 7'), [1, 2, 3, 7]);
});

test('changed text is named and never shown', () => {
    const {base, map} = fixture();
    writeFileSync(passageFile(base), readFileSync(passageFile(base), 'utf8').replace('A clerk names a rate.', 'Something else.'));
    const found = resolveIdea(map, 'idea-9999', base);
    assert.equal(found.status, 'changed');
    assert.deepEqual(found.differs, [{chapter:3, paragraph:2}]);
    assert.deepEqual(found.passage, []);
    assert.doesNotMatch(JSON.stringify(found), /Something else/);
});

test('a volume header may carry page numbers after it', () => {
    const {base, map} = fixture();
    writeFileSync(passageFile(base), readFileSync(passageFile(base), 'utf8').replaceAll('| book 1', '| book 1 | pages 4-9'));
    assert.equal(resolveIdea(map, 'idea-9999', base).status, 'matched');
});

test('a chapter number found twice resolves to nothing', () => {
    const {base, map} = fixture();
    writeFileSync(passageFile(base), readFileSync(passageFile(base), 'utf8') + '=== Chapter 3: again | book 1\np1: Other.\n');
    assert.equal(resolveIdea(map, 'idea-9999', base).status, 'unavailable');
});

test('a rewritten reading loses its mark', () => {
    const {base, map} = fixture();
    writeFileSync(join(base, 'readings', 'madec003_rules.jsonl'), '{"id":"made.rule","what":"new"}\n');
    assert.equal(resolveIdea(map, 'idea-9999', base).readings[0].ok, false);
    assert.deepEqual(ideaMarks(map, base), []);
});

test('without the private files no key resolves', () => {
    const {base, map} = fixture();
    assert.equal(loadIdeaMap({file:join(base, 'absent.json')}), null);
    assert.equal(resolveIdea(null, 'idea-9999', base), null);
    assert.equal(resolveIdea(map, '../etc', base), null);
    assert.deepEqual(ideaMarks(null, base), []);
    assert.equal(resolveIdea(map, 'idea-9999', join(base, 'nowhere')).status, 'unavailable');
});

test('a second list joins the first, and only a choice in the source counts as in the game', () => {
    const {base, map} = fixture(), dir = join(base, 'maps'), file = join(dir, 'ideas.json');
    mkdirSync(dir);
    mkdirSync(join(base, 'src'));
    writeFileSync(join(base, 'src', 'offers.js'), "export const A = {idea:'idea-9999'};");
    writeFileSync(file, JSON.stringify(map));
    // The same edition key may mean another volume in the other file.
    const other = {...map, editions:{one:{...map.editions.one, shards:'made_b2_', book:2}},
        ideas:[{...map.ideas[0], id:'idea-9998', name:'Not built', readings:[], examples:[['Village', 'A day.']], support:'1 book'}]};
    writeFileSync(join(dir, 'more.map.json'), JSON.stringify(pinIdeas(other, base)));
    const all = loadIdeaMaps({file}), built = ideasInGame(base);
    assert.deepEqual(ideaList(all, built).map(row => [row.id, row.built, row.support]), [['idea-9999', true, ''], ['idea-9998', false, '1 book']]);
    assert.equal(resolveIdea(all, 'idea-9998', base).passage[0].paragraphs[1].text, 'A different volume.');
    assert.equal(resolveIdea(all, 'idea-9999', base).passage[0].paragraphs[1].text, 'A clerk names a rate.');
    assert.equal(ideaMarks(all, base, built).length, 1);
    assert.equal(ideaMarks(all, base, new Set()).length, 0);
    writeFileSync(join(dir, 'twice.map.json'), JSON.stringify(map));
    assert.throws(() => loadIdeaMaps({file}), /Two maps use idea-9999/);
    assert.equal(loadIdeaMaps({file:join(base, 'absent', 'ideas.json')}), null);
});

test('the author switch starts off and works on this computer only', () => {
    const store = () => {const m = new Map(); return {getItem:k => m.get(k) ?? null, setItem:(k, v) => m.set(k, v), removeItem:k => m.delete(k)};};
    const at = (hostname, search) => ({hostname, search});
    const s = store();
    assert.equal(ideaSwitch(at('localhost', ''), s), null);
    assert.deepEqual(ideaSwitch(at('localhost', '?ideas=1&atlas_port=50123'), s), {atlas:'http://127.0.0.1:50123'});
    assert.deepEqual(ideaSwitch(at('localhost', ''), s), {atlas:'http://127.0.0.1:50123'});
    assert.equal(ideaSwitch(at('localhost', '?ideas=0'), s), null);
    assert.equal(ideaSwitch(at('example.org', '?ideas=1'), store()), null);
    assert.equal(ideaSwitch(at('localhost.example.org', '?ideas=1'), store()), null);
    assert.deepEqual(ideaSwitch(at('atlas-ab.localhost', '?ideas=1&atlas_port=//evil'), store()), {atlas:'http://127.0.0.1:4178'});
});

test('the disposable copy has its own origin and serves no private path', async t => {
    const {base} = fixture(), starts = join(base, 'starts');
    mkdirSync(starts);
    writeFileSync(join(base, 'index.html'), '<p>game</p>');
    writeFileSync(join(starts, 'idea-9999.json'), JSON.stringify({note:'</script><x>'}));
    for (const path of ['/.local/x', '/src/../.local/x', '/src/%2e%2e/index.html', '/private_packs/a', '/dist/.hidden', '/src//x'])
        assert.equal(gameFile(base, path), null, path);
    for (const path of ['/', '/style.css', '/assets/a.svg']) assert.ok(gameFile(base, path), path);
    assert.notEqual(visitUrl(1, 2, 'idea-9999', false), visitUrl(1, 2, 'idea-9999', false));
    assert.match(visitUrl(1, 2, 'idea-9999', true), /^http:\/\/atlas-[a-f0-9]+\.localhost:1\/__idea_start\?idea=idea-9999&atlas_port=2$/);
    assert.equal(startSave(starts, 'idea-0000'), null);
    const server = createGameServer({root:base, starts}).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const port = server.address().port;
    const get = (path, host) => new Promise((done, fail) => request({host:'127.0.0.1', port, path, headers:{host}}, res => {
        let body = '';
        res.on('data', c => body += c).on('end', () => done({status:res.statusCode, body}));
    }).on('error', fail).end());
    const own = 'atlas-ab12.localhost:' + port;
    assert.equal((await get('/', own)).body, '<p>game</p>');
    assert.equal((await get('/', 'evil.example:' + port)).status, 403);
    const start = await get('/__idea_start?idea=idea-9999&atlas_port=50001', own);
    assert.match(start.body, /if\(!localStorage\.getItem\("save data"\)\)/);
    assert.doesNotMatch(start.body, /<x>/);
    assert.match(start.body, /<iframe[^>]* src="\/\?ideas=1&#38;atlas_port=50001"/);
    assert.match(start.body, /href="http:\/\/127\.0\.0\.1:50001\/"/);
});

test('the strip above a throwaway game says which choice it opens', () => {
    const rows = [{idea:'idea-0001', place:'Village', title:'The well rope', who:'Hesk'}, {idea:'idea-0001', place:'the stairs&', title:'The lamp', who:'Melissa'},
        {idea:'idea-0002', place:'', title:'', who:'Edda Marsh'}];
    assert.equal(playChoice(rows, 'idea-0009'), null);
    assert.deepEqual([playChoice(rows, 'idea-0001').back, playChoice(rows, 'idea-0001').instead], ['/?place=Village', '']);
    const other = playChoice(rows, 'idea-0001', 'the stairs&');
    assert.equal(other.title, 'The well rope');
    assert.equal(other.back, '/?place=the%20stairs%26');
    assert.match(other.instead, /The lamp.*no start of its own/);
    assert.equal(playChoice(rows, 'idea-0002').press, 'See Edda Marsh');
    const page = playPage({save:'{"a":"</script>"}', src:'/', atlasOrigin:'http://127.0.0.1:1', choice:{...other, title:'<b>'}});
    assert.doesNotMatch(page, /<b>/);
    assert.equal(page.match(/<\/script>/g).length, 2);
});
