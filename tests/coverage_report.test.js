import test from 'node:test';
import {tempDir} from './helpers/temp_dir.mjs';
import assert from 'node:assert/strict';
import {parseLedger, countLedger, renderReadme, canonicalSlugs} from '../scripts/coverage_report.mjs';
import {normalizeRow, normalizeText, readMap} from '../scripts/slug_normalize.mjs';

const CASE = {module: 'tests/x.js', id: 'x'};
const exists = file => file === 'tests/gu_catalogue.test.js';
const rows = [
    {id: 'a', source: 'idx#a', state: 'runs-canon', mechanisms: ['G'], test: 'tests/gu_catalogue.test.js', case: CASE},
    {id: 'b', source: 'idx#b', state: 'runs-authored', mechanisms: ['G', 'L'], test: 'tests/gu_catalogue.test.js#rank', case: CASE},
    {id: 'c', source: 'idx#c', state: 'blocked:PGB2', mechanisms: ['B'], test: null},
    {id: 'd', source: 'idx#d', state: 'not-a-thing:alias', mechanisms: []},
    {id: 'e', source: 'idx#e', state: 'unclassified', mechanisms: []},
];
const text = rows.map(r => JSON.stringify(r)).join('\n');

test('well-formed rows parse and count (CV1, CV2, CV4)', () => {
    const {rows: parsed, problems} = parseLedger(text, {exists});
    assert.deepEqual(problems, []);
    const c = countLedger(parsed);
    assert.deepEqual([c.total, c['runs-canon'], c['runs-authored'], c.blocked, c['not-a-thing'], c.unclassified], [5, 1, 1, 1, 1, 1]);
    assert.equal(c.runsShare, 50);
    assert.equal(c.classifiedShare, 80);
    assert.deepEqual(c.rules, {PGB2: 1});
});

test('only malformed rows fail, each by line', () => {
    const bad = [
        '{not json',
        JSON.stringify({id: 'a', source: 's', state: 'runs-canon', mechanisms: ['G'], test: 'tests/gone.test.js'}),
        JSON.stringify({id: 'a', source: 's', state: 'runs-canon', mechanisms: ['G']}),
        JSON.stringify({id: 'x', source: '', state: 'blocked:', mechanisms: 'G', extra: 1}),
    ].join('\n');
    const {problems} = parseLedger(bad, {exists, name: 'demo.jsonl'});
    for (const want of [/demo.jsonl:1: not JSON/, /2: test file tests\/gone.test.js does not exist/, /3: duplicate id a/,
        /3: a runs-canon row has no case/, /4: unknown field extra/, /4: source/, /4: state/, /4: mechanisms/]) {
        assert.ok(problems.some(p => want.test(p)), String(want));
    }
});

test('a derived row (PWC20) names its rule and inputs and counts apart from the runs share', () => {
    const ok = {id: 'f', source: 'rule:LOTM-conservation', state: 'runs-derived', mechanisms: ['B'], test: 'tests/gu_catalogue.test.js', case: CASE, derived: {rule: 'lotm.conservation', inputs: ['pathway', 'sequence']}};
    const {rows: parsed, problems} = parseLedger([text, JSON.stringify(ok)].join('\n'), {exists, scored: null});
    assert.deepEqual(problems, []);
    const c = countLedger(parsed);
    assert.equal(c['runs-derived'], 1);
    assert.equal(c.runsShare, 40);
    const bare = JSON.stringify({...ok, derived: undefined});
    assert.ok(parseLedger(bare, {exists}).problems.some(x => /derived row names/.test(x)));
    // PWC80: the rule needs a score row; the shipped file scores the rule ids the ledgers cite.
    const unscored = parseLedger(JSON.stringify(ok), {exists, scored: new Set(['gu.rank.family-median'])}).problems;
    assert.ok(unscored.some(x => /no score row/.test(x)));
    assert.equal(parseLedger(JSON.stringify({...ok, derived: {rule: 'gu.rank.family-median', inputs: []}}), {exists, scored: new Set(['gu.rank.family-median'])}).problems.length, 0);
});

test('the counts table lists every planned ledger, started or not', () => {
    const md = renderReadme([{name: 'hp_spells', rows: parseLedger(text, {exists}).rows}]);
    assert.match(md, /\| \[hp_spells\]\(hp_spells.jsonl\) \| S \| 117 \| 5 \| 1 \| 1 \| 0 \| 1 \| 1 \| 1 \| 80% \| 50% \|/);
    assert.match(md, /\| gu_kinds \| G \| 1466 \| not started/);
    assert.match(md, /\| hp_spells \| PGB2 \| 1 \|/);
});

// ---- Reachability and the case runner (PC5, PC9, PC10, PC14) ----
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reachableFrom, walkFrom, importsOf, relativeSourcePath} from '../scripts/reachable.mjs';
import {computeLedgers, runCase, runCaseData, computedCounts, expectHolds} from '../scripts/coverage_report.mjs';

import {applyEngineOps, createEngineWorld} from '../src/engine_world.js';
import {configured} from './fixtures/coverage_cases/w_cases.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CASES = 'tests/fixtures/coverage_cases/w_cases.mjs';

test('reachability follows static, re-export and literal dynamic imports, and lists computed ones (PC14)', () => {
    const dir = tempDir(path.join(os.tmpdir(), 'reach-'));
    const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive: true}); fs.writeFileSync(path.join(dir, f), t); };
    put('main.js', "import {a} from './a.js';\nexport * from './re.js';\nconst l = () => import('./lazy.js');\n// import('./commented.js')\nconst n = 'x';\nawait import(`./packs/${n}.js`);\nimport 'node:fs';\n");
    put('a.js', "import b from './sub';\nexport const a = 1;\n");
    put('sub/index.js', 'export default 2;\n');
    put('re.js', 'export const r = 1;\n');
    put('lazy.js', 'export const z = 1;\n');
    put('commented.js', 'export const c = 1;\n');
    put('packs/hidden.js', 'export const h = 1;\n');
    const walk = walkFrom(path.join(dir, 'main.js'));
    const rel = new Set([...walk.reachable].map(f => relativeSourcePath(f, dir)));
    assert.deepEqual([...rel].sort(), ['a.js', 'lazy.js', 're.js', 'main.js', 'sub/index.js'].sort());
    // The pack loaded through a computed path is unreachable AND the gap is listed, not silent.
    assert.equal(rel.has('packs/hidden.js'), false);
    assert.equal(walk.computedImports.length, 1);
    assert.match(walk.computedImports[0].snippet, /packs\/\$\{n\}/);
    assert.equal(reachableFrom(path.join(dir, 'main.js')).size, 5);
    assert.deepEqual(importsOf("import x, {y} from './m.js'; export {z} from \"./n.js\";").specs.sort(), ['./m.js', './n.js']);
});

test('the real walk reaches src/main.js and no test fixture', () => {
    const r = reachableFrom();
    assert.ok(r.has(path.join(repo, 'src/main.js')));
    assert.equal(r.has(path.join(repo, CASES)), false);
});

const caseRow = (id, state, extra = {}) => ({id: `r-${id}`, source: 's', state, mechanisms: ['W'], test: null, case: {module: CASES, id}, ...extra});
const ledgerOf = rows => [{name: 'fx', file: 'fx.jsonl', rows}];

test('a case that changes the world computes expressed, and never runs from under tests/', async () => {
    const row = caseRow('cut', 'expressed-canon');
    const out = await runCase(row, {reachable: new Set()});
    assert.equal(out.state, 'expressed-canon');
    const fakeReach = new Set([path.join(repo, CASES)]);
    assert.equal((await runCase({...row, state: 'runs-authored'}, {reachable: fakeReach})).state, 'runs-authored');
    const real = await computeLedgers(ledgerOf([row]));
    assert.deepEqual(real.problems, []);
    assert.equal(real.computed.get('fx').get('r-cut').state, 'expressed-canon');
    assert.deepEqual(computedCounts(ledgerOf([row])[0].rows, real.computed.get('fx')), {typedRuns: 0, expressed: 1, runs: 0, noCase: 0});
});

test('a wrong expectation, a label-only expectation, a needed key and a working case compute blocked states', async () => {
    const run = id => runCase(caseRow(id, 'unclassified'), {reachable: new Set()});
    assert.equal((await run('wrong-direction')).state, 'blocked:runner-expect-mismatch');
    assert.equal((await run('needs-key')).state, 'blocked:runner-needs');
    assert.equal((await run('working')).state, 'blocked:runner-working-case');
    // Sentence words are not world terms: a label cannot satisfy expect.
    await assert.rejects(run('label'), /not a world term/);
});

function check(rows) {
    const dir = tempDir(path.join(os.tmpdir(), 'cov-'));
    fs.writeFileSync(path.join(dir, 'fx.jsonl'), rows.map(r => JSON.stringify(r)).join('\n'));
    return spawnSync(process.execPath, [path.join(repo, 'scripts/coverage_report.mjs'), '--check', '--dir', dir], {encoding: 'utf8'});
}

test('--check fails on a typed/computed disagreement, a missing module, a missing export and a throwing case', () => {
    const ok = check([caseRow('cut', 'expressed-canon')]);
    assert.equal(ok.status, 0, ok.stderr);
    const typedRuns = check([caseRow('cut', 'runs-canon', {test: 'tests/coverage_report.test.js'})]);
    assert.equal(typedRuns.status, 1);
    assert.match(typedRuns.stderr, /typed state runs-canon disagrees with computed expressed-canon/);
    const wrong = check([caseRow('wrong-direction', 'expressed-canon')]);
    assert.match(wrong.stderr, /disagrees with computed blocked:runner-expect-mismatch/);
    const missing = check([{...caseRow('cut', 'unclassified'), case: {module: 'tests/fixtures/coverage_cases/nope.mjs', id: 'cut'}}]);
    assert.match(missing.stderr, /does not exist/);
    const noExport = check([{...caseRow('cut', 'unclassified'), case: {module: 'tests/fixtures/coverage_cases/no_export.mjs', id: 'cut'}}]);
    assert.match(noExport.stderr, /does not export coverageCase/);
    const throws = check([caseRow('throws', 'unclassified')]);
    assert.equal(throws.status, 1);
    assert.match(throws.stderr, /threw: boom/);
    assert.equal(check([caseRow('cut', 'expressed-canon', {case: undefined})]).status, 1);
});

test('a plain case uses the engine registry, pack settings, shared vocabulary and dials', async () => {
    const row = caseRow('configured', 'expressed-authored');
    assert.equal((await runCase(row, {reachable: new Set()})).state, 'expressed-authored');
    for (const pack of configured.engine.packs) {
        const engine = {...configured.engine, packs: configured.engine.packs.filter(id => id !== pack)};
        await assert.rejects(runCaseData({...configured, engine}), /undeclared quantity/);
    }
    const engine = structuredClone(configured.engine);
    engine.settings['m.market'].goods = ['grain'];
    await assert.rejects(runCaseData({...configured, engine}), /undeclared quantity stock\.herb/);
    engine.settings['m.market'].goods = ['herb'];
    engine.dials.chainCap = 0;
    await assert.rejects(runCaseData({...configured, engine}), /dial chainCap must be a whole number/);
    engine.dials.chainCap = 3;
    engine.shared.properties = [];
    await assert.rejects(runCaseData({...configured, engine}), /undeclared property ready/);
    engine.shared.properties = configured.engine.shared.properties;
    engine.settings['m.market'].dials = () => ({});
    await assert.rejects(runCaseData({...configured, engine}), /plain JSON configuration/);
});

test('law fields compare scope, kind, parameters and expiry against independent outcomes', async () => {
    const world = {clock: 5, holders: [{id: 'room', kind: 'place'}]};
    const data = {
        world, sentence: {verb: 'block', object: 'position', time: 'sustained'},
        details: {target: {shape: 'holder', id: 'room'}, field: 'ward', minutes: 2},
        expect: [{lawField: 'ward', direction: 'changed',
            to: {kind: 'block', scope: 'room', params: {object: 'position', verb: 'move'}, until: 7}}],
    };
    assert.equal((await runCaseData(data)).state, 'expressed-authored');
    const wrongExpiry = {...data, details: {...data.details, minutes: 3}};
    assert.equal((await runCaseData(wrongExpiry)).state, 'blocked:runner-expect-mismatch');
    const noChange = {...data, expect: [{lawField: 'ward', direction: 'unchanged'}]};
    await assert.rejects(runCaseData(noChange), /expect must name at least one change/);
    await assert.rejects(runCaseData({...data, sentence: undefined, kind: 'ward'}), /carries a sentence or a working/);
});

test('a new holder observation requires the holder to be absent before and present after', async () => {
    const engine = createEngineWorld({packs: ['w.sky'], holders: [{id: 'room', kind: 'place'}]});
    const expect = [
        {holder: 'copy', exists: true, direction: 'changed', to: true},
        {holder: 'copy', position: true, direction: 'changed', to: 'room'},
    ];
    const value = {id: 'copy', kind: 'thing', place: 'room'};
    const after = applyEngineOps(engine, [{op: 'holder_add', value}], 'fixture:copy');
    assert.equal(expectHolds(engine.world, after.world, expect), true);
    assert.equal(expectHolds(engine.world, engine.world, expect), false);
    assert.equal(expectHolds(after.world, after.world, expect), false);

    const data = {...configured, expect};
    assert.equal((await runCaseData(data)).state, 'blocked:runner-expect-mismatch');
    const world = {holders: [...configured.world.holders, {...value, place: 'stall'}]};
    await assert.rejects(runCaseData({...data, world}), /expected new holder copy already exists/);
    await assert.rejects(runCaseData({...data, expect: expect.slice(1)}), /case world does not define or expect to create/);
});

test('an act plus an unanswered publish cannot earn expression for the act alone', async () => {
    const data = {
        world: {holders: [{id: 'room', kind: 'place'},
            {id: 'subject', kind: 'body', place: 'room', properties: {concealed: []}}]},
        sentence: {verb: 'conceal', object: 'information', time: 'instant'},
        details: {target: {shape: 'holder', id: 'subject'}, channel: 'sight'},
        expect: [{holder: 'subject', property: 'concealed', direction: 'changed', to: ['sight']}],
    };
    const result = await runCaseData(data);
    assert.equal(result.state, 'blocked:runner-waiting');
    assert.match(result.detail, /effect.conceal.information/);
});

test('a named timeline observes a ward before and after expiry and keeps the original baseline', async () => {
    const data = {
        world: {clock: 5, holders: [{id: 'room', kind: 'place'}]},
        timeline: [
            {id: 'ward', sentence: {verb: 'block', object: 'position', time: 'sustained'},
                details: {target: {shape: 'holder', id: 'room'}, field: 'ward', minutes: 2},
                expect: [{lawField: 'ward', direction: 'changed',
                    to: {kind: 'block', scope: 'room', params: {object: 'position', verb: 'move'}, until: 7}}]},
            {id: 'add-marker', ops: [{op: 'holder_add', value: {id: 'marker', kind: 'thing', place: 'room'}}]},
            {id: 'expire', advanceTo: 8, expect: [{lawField: 'ward', direction: 'changed', to: null}]},
        ],
        expect: [
            {holder: 'marker', exists: true, direction: 'changed', to: true},
            {lawField: 'ward', direction: 'unchanged', to: null},
        ],
    };
    assert.equal((await runCaseData(data)).state, 'expressed-authored');

    const early = structuredClone(data);
    early.timeline[2].advanceTo = 6;
    const mismatch = await runCaseData(early);
    assert.equal(mismatch.state, 'blocked:runner-expect-mismatch');
    assert.match(mismatch.detail, /^expire:/);

    // The ward already expires at the partial endpoint. These observations
    // would pass if the runner credited a clock advance that remained pending.
    const pending = await runCaseData({...data, engine: {dials: {segmentBudget: 1}}});
    assert.equal(pending.state, 'blocked:runner-clock-advance');
    assert.match(pending.detail, /expire: advance to 8 is pending at 7/);
});

// ---- Working cases through the engine host (E9) ----
import {coverageCase as workingCase} from './fixtures/coverage_cases/working_cases.mjs';

test('a working case computes: a cast with its cost, a shortfall, a process that takes time and a stored working that fires', async () => {
    const run = id => runCaseData(workingCase(id), {id});
    for (const id of ['shield-then-strike', 'overdrawn-strike', 'tempered-blade', 'ward-fires']) assert.equal((await run(id)).state, 'expressed-authored', id);
    assert.deepEqual(await run('blocked-strike'), {state: 'blocked:runner-working-interrupted', detail: 'case.working step 0: role-unavailable'});
    assert.match((await run('unknown-family')).detail, /no law family named alchemy/);
    // The outcome is computed, not typed: a wrong expectation on the same working is a mismatch.
    const wrong = workingCase('overdrawn-strike');
    wrong.expect[2].amount = 1;
    assert.equal((await runCaseData(wrong)).state, 'blocked:runner-expect-mismatch');
    const both = {...workingCase('overdrawn-strike'), sentence: {verb: 'add', object: 'heat'}};
    await assert.rejects(runCaseData(both), /a sentence or a working, not both/);
    const row = {id: 'r-blade', source: 'fixture', state: 'expressed-authored', mechanisms: ['F'], case: {module: 'tests/fixtures/coverage_cases/working_cases.mjs', id: 'tempered-blade'}};
    assert.equal((await runCase(row, {reachable: new Set()})).state, 'expressed-authored');
});

test('a runs-* row with no case fails; a demoted row keeps its typed label (PSA25)', () => {
    const typedOnly = JSON.stringify({id: 'a', source: 's', state: 'runs-authored', mechanisms: ['G'], test: 'tests/gu_catalogue.test.js'});
    assert.ok(parseLedger(typedOnly, {exists, name: 'd.jsonl'}).problems.some(p => /d.jsonl:1: a runs-authored row has no case/.test(p)));
    const demoted = JSON.stringify({id: 'a', source: 's', state: 'catalogued', mechanisms: ['G'], test: 'tests/gu_catalogue.test.js', typed: 'runs-authored'});
    assert.deepEqual(parseLedger(demoted, {exists}).problems, []);
    const badTyped = JSON.stringify({id: 'a', source: 's', state: 'catalogued', mechanisms: ['G'], typed: 'blocked:x'});
    assert.ok(parseLedger(badTyped, {exists}).problems.some(p => /typed must be/.test(p)));
});

test('the headline counts computed runs and expressed, with typed beside, per world (PSA25)', async () => {
    const {worldHeadline} = await import('../scripts/coverage_report.mjs');
    const ledgers = [{name: 'l1', rows: [
        {id: 'a', state: 'catalogued', typed: 'runs-canon'}, {id: 'b', state: 'expressed-authored', case: CASE},
        {id: 'c', state: 'runs-authored', case: CASE}, {id: 'd', state: 'not-a-thing:alias'}]}];
    const computed = new Map([['l1', new Map([['b', {state: 'expressed-authored'}], ['c', {state: 'runs-authored'}]])]]);
    const [w] = worldHeadline(ledgers, computed, [{name: 'World', cells: {powers: {ledger: 'l1'}}}]);
    assert.deepEqual([w.name, w.things, w.runs, w.expressed, w.typed], ['World', 3, 1, 1, 2]);
});

test('demoteTypedRuns is idempotent and reversible, and leaves rows with a case alone (PSA34)', async () => {
    const {demoteTypedRuns, restoreTyped} = await import('../scripts/typed_runs.mjs');
    const row = {id: 'a', state: 'runs-derived', test: 't'};
    const down = demoteTypedRuns(row);
    assert.deepEqual([down.state, down.typed], ['catalogued', 'runs-derived']);
    assert.equal(demoteTypedRuns(down), down);
    assert.deepEqual(restoreTyped(down), row);
    const withCase = {...row, case: CASE};
    assert.equal(demoteTypedRuns(withCase), withCase);
});

// PWC59: blocked slugs come from one map; a slug outside it warns unless the row says why.
test('a blocked slug outside the canonical map warns unless the row carries a reason (PWC59)', () => {
    const slugs = new Set(['area-field', 'needs-material']);
    const line = (id, state, extra = {}) => JSON.stringify({id, source: 's', state, mechanisms: [], ...extra});
    const text = [line('a', 'blocked:area-field'), line('b', 'blocked:needs-zither'), line('c', 'blocked:odd-new-slug', {reason: 'one-off, checked by hand'}),
        line('d', 'blocked:needs-material', {needs: 'wax'})].join('\n');
    const {problems, warnings} = parseLedger(text, {name: 'demo.jsonl', exists, slugs});
    assert.deepEqual(problems, []);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /demo\.jsonl:2: blocked slug needs-zither is not in/);
    assert.deepEqual(parseLedger(text, {exists}).warnings, [], 'no map, no warnings');
});

test('the committed ledgers use only mapped blocked slugs, and the map folds needs-* with the input in a field (PWC59)', () => {
    const map = readMap(), slugs = canonicalSlugs();
    assert.ok(slugs.has('needs-material') && !slugs.has('time-stop'));
    assert.deepEqual(normalizeRow({state: 'blocked:needs-wax'}, map), {state: 'blocked:needs-material', needs: 'wax'});
    assert.deepEqual(normalizeRow({state: 'blocked:time-stop'}, map), {state: 'blocked:time-manipulation', was: 'time-stop'});
    assert.equal(normalizeRow({state: 'blocked:area-field'}, map), null);
    assert.equal(normalizeRow({state: 'blocked:never-seen'}, map).unknown, 'never-seen');
    assert.equal(normalizeRow({state: 'blocked:never-seen', reason: 'checked'}, map), null);
    const text = JSON.stringify({id: 'x', state: 'blocked:needs-fox'}) + '\n' + JSON.stringify({id: 'y', state: 'catalogued'}) + '\n';
    const out = normalizeText(text, map);
    assert.equal(out.changed, 1);
    assert.equal(normalizeText(out.text, map).changed, 0, 'idempotent');
});
