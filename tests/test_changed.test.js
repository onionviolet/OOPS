import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {isDoc, reachGraph, selectTests, slowTier, smallSelection, stripComments} from '../scripts/test_changed.mjs';

const pick = (changed, graph, texts = {}, tests = [...graph.keys()].filter(f => f.endsWith('.test.js'))) =>
    selectTests({changed, tests, graph, readText: f => texts[f] ?? ''});

test('a change selects tests that import it directly or through other imports, and says why', () => {
    const graph = new Map([
        ['tests/a.test.js', ['src/a.js']], ['src/a.js', ['src/b.js']], ['src/b.js', []],
        ['tests/other.test.js', ['src/other.js']], ['src/other.js', []]]);
    const {mode, why} = pick(['src/b.js'], graph);
    assert.equal(mode, 'changed');
    assert.deepEqual([...why.keys()], ['tests/a.test.js']);
    assert.match(why.get('tests/a.test.js')[0], /reaches src\/b\.js through its imports/);
});

test('a changed test runs itself; package files run everything; docs-only marks the doc checks', () => {
    const graph = new Map([['tests/a.test.js', []], ['tests/b.test.js', []]]);
    assert.deepEqual([...pick(['tests/b.test.js'], graph).why.keys()], ['tests/b.test.js']);
    assert.equal(pick(['package.json'], graph).mode, 'full');
    assert.equal(pick(['package.json'], graph).why.size, 2);
    const docs = pick(['docs/X.md', 'PROJECT.md'], graph);
    assert.equal(docs.docsOnly, true);
    assert.equal(docs.why.size, 0);
    assert.ok(isDoc('AGENTS.md') && isDoc('docs/a/b.json') && !isDoc('docs/gm/check.mjs') && !isDoc('src/x.js'));
});

test('named paths count as whole tokens outside comments; folder walkers see game files only', () => {
    const graph = new Map([['tests/read.test.js', []], ['tests/walk.test.js', []], ['tests/near.test.js', []]]);
    const texts = {
        'tests/read.test.js': "readFileSync(new URL('../docs/T.md', import.meta.url))",
        'tests/near.test.js': "// see docs/T.md\nimport('./src/combat_items.js')",
        'tests/walk.test.js': "for (const f of readdirSync('src')) {}",
    };
    assert.deepEqual([...pick(['docs/T.md'], graph, texts).why.keys()], ['tests/read.test.js']);
    assert.deepEqual([...pick(['src/items.js'], graph, texts).why.keys()], ['tests/walk.test.js']);
    assert.deepEqual([...pick(['scripts/tool.mjs'], graph, texts).why.keys()], []);
    assert.equal(stripComments("a // b\nc 'https://x' /* d */"), "a \nc 'https://x' ");
});

test('on the real repo, a helper and a module select their known dependents', async () => {
    const tests = ['tests/accessory_utility.test.js', 'tests/authority.test.js', 'tests/slot_run.test.js'];
    const {graph, unparsed} = await reachGraph(tests);
    assert.deepEqual(unparsed, []);
    const helper = pick(['tests/helpers/native_loader.mjs'], graph, {}, tests);
    assert.deepEqual([...helper.why.keys()], ['tests/accessory_utility.test.js']);
    const heat = pick(['src/heat.js'], graph, {}, tests);
    assert.ok(heat.why.has('tests/authority.test.js'), 'authority.test.js imports src/heat.js');
    assert.ok(!heat.why.has('tests/slot_run.test.js'));
    // loadNative('...from "./src/items.js"') is followed as an edge, not only as text.
    assert.ok(graph.get('tests/accessory_utility.test.js').some(f => f.startsWith('src/')));
});

test('Hogwarts coverage citations do not bridge runtime dependencies; ledger edits still select the cited cases', async () => {
    const pack = 'src/spell_pack_hogwarts.js';
    const cited = ['tests/hp_accidental_magic.test.js', 'tests/hp_unbreakable_vow.test.js', 'tests/hp_occlumency.test.js'];
    const grammar = 'tests/spell_grammar.test.js';
    const {graph, unparsed} = await reachGraph([grammar]);
    assert.deepEqual(unparsed, []);
    assert.ok(graph.has(pack), 'the grammar test consumes the real pack');
    for (const file of cited) assert.ok(!graph.get(pack).includes(file), file);
    assert.ok(graph.get(pack).includes('src/world_packs/hp_occlumency.js'), 'the case module stays a dependency');
    const texts = {[pack]: readFileSync(pack, 'utf8')};
    assert.ok(!pick([cited[0]], graph, texts, [grammar]).why.has(grammar), 'citation does not reappear through text search');
    const withRead = {...texts, [pack]: texts[pack] + `\nreadFileSync('${cited[0]}');\n`};
    assert.ok(pick([cited[0]], graph, withRead, [grammar]).why.has(grammar), 'a genuine read of the same path still counts');
    for (const ledger of [pack, 'docs/coverage/hp_spells.jsonl']) {
        const {why} = pick([ledger], graph, texts, [grammar, ...cited]);
        for (const file of cited) assert.match(why.get(file)[0], /cited by the changed Hogwarts spell ledger/);
    }
});

test('selection retains dynamic dependencies, fixture reads and a full fallback for parse failures', async () => {
    const cwd = mkdtempSync(path.join(tmpdir(), 'yairpg-test-reach-'));
    try {
        for (const dir of ['tests', 'tests/fixtures', 'scripts', 'scripts/loaders']) mkdirSync(path.join(cwd, dir));
        const files = {
            'tests/dynamic.test.js': "import {load} from '../scripts/loader.mjs'; await load('case.mjs');",
            'tests/fixture.test.js': "import {readFileSync} from 'node:fs'; JSON.parse(readFileSync(new URL('./fixtures/input.json', import.meta.url)));",
            'tests/fixtures/input.json': '{broken fixture',
            'scripts/loader.mjs': "export const load = name => import(`./loaders/${name}`);",
            'scripts/loaders/case.mjs': "import '../../src/dependency.js';",
            'scripts/loaders/README.md': 'Not an executable case.',
        };
        for (const [file, contents] of Object.entries(files)) writeFileSync(path.join(cwd, file), contents);
        const tests = ['tests/dynamic.test.js', 'tests/fixture.test.js'];
        const {graph, unparsed} = await reachGraph(tests, {cwd});
        assert.deepEqual(unparsed, []);
        for (const dependency of ['scripts/loaders/case.mjs', 'scripts/loaders/deleted.mjs', 'src/dependency.js']) {
            assert.deepEqual([...pick([dependency], graph, files, tests).why.keys()], [tests[0]], dependency);
        }
        assert.deepEqual([...pick(['tests/fixtures/input.json'], graph, files, tests).why.keys()], [tests[1]]);
        const selected = [...pick(['src/dependency.js', 'tests/fixtures/input.json'], graph, files, tests).why.keys()];
        assert.deepEqual(selected.sort(), tests);
        const env = {...process.env};
        delete env.NODE_TEST_CONTEXT;
        for (const group of [selected, tests]) {
            const run = spawnSync(process.execPath, ['--test', ...group], {cwd, env, encoding: 'utf8'});
            assert.equal(run.status, 1);
            assert.match(run.stdout, /ERR_MODULE_NOT_FOUND/);
            assert.match(run.stdout, /SyntaxError:.*JSON/);
        }
        writeFileSync(path.join(cwd, 'scripts/loaders/case.mjs'), 'export const broken =');
        const broken = await reachGraph(tests, {cwd});
        const fallback = selectTests({changed: ['src/dependency.js'], tests, ...broken, readText: f => files[f]});
        assert.equal(fallback.mode, 'full');
        assert.equal(fallback.why.size, tests.length);
    } finally {
        rmSync(cwd, {recursive: true, force: true});
    }
});

test('only a selection of at most a tenth of the suite may use the second heavy slot', () => {
    assert.ok(smallSelection(84, 840));
    assert.ok(!smallSelection(430, 840));
    assert.ok(smallSelection(1, 5));
});

test('slow-tier files keep explicit transitive dependencies and defer broad folder matches', () => {
    const graph = new Map([['tests/play.test.js', ['src/a.js']], ['src/a.js', ['src/b.js']], ['src/b.js', []]]);
    const slow = slowTier({files: {'tests/play.test.js': {ms: 60000, tier: 'slow', why: 'plays the game'}}});
    const far = selectTests({changed: ['src/b.js'], tests: ['tests/play.test.js'], graph, readText: () => '', slow});
    assert.match(far.why.get('tests/play.test.js')[0], /reaches src\/b\.js/);
    const near = selectTests({changed: ['src/a.js'], tests: ['tests/play.test.js'], graph, readText: () => '', slow});
    assert.ok(near.why.has('tests/play.test.js'));
    const self = selectTests({changed: ['tests/play.test.js'], tests: ['tests/play.test.js'], graph, readText: () => '', slow});
    assert.ok(self.why.has('tests/play.test.js'));
    const broad = selectTests({changed: ['src/other.js'], tests: ['tests/play.test.js'], graph, readText: () => 'readdirSync(dir)', slow});
    assert.match(broad.deferred.get('tests/play.test.js')[0], /walks folders/);
});
