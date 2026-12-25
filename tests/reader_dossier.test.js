// Schema 1.7 reader upgrade (READER_REDESIGN_PROPOSAL, 2026-12-11): older schemas stay byte-stable, the story pass lints, profiles pick passes,
// the dossier joins rows across shards, the feedback inbox stays immutable, and the recall scorer counts what a reference expects.
import test from 'node:test';
import {tempDir} from './helpers/temp_dir.mjs';
import assert from 'node:assert/strict';
import {existsSync, writeFileSync, readFileSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {shardSchema, systemText, lintExtra, passDone, EXTRA_PASSES} from '../scripts/lead_run/batch_lib.mjs';
import {parseShard} from '../scripts/lead_run/lint_lead_run.mjs';
import {readingProfile, profileEmphasis} from '../scripts/lead_run/genre_profiles.mjs';
import {buildDossier, loadRows, shardFile, tagLocators, locBefore} from '../prototypes/world-atlas/reader-dossier.mjs';
import {saveFeedback, setStatus, listFeedback, preparePacket} from '../prototypes/world-atlas/reader-feedback.mjs';
import {buildQueue} from '../scripts/lead_run/feedback_queue.mjs';
import {scoreRows} from '../scripts/lead_run/score_recall.mjs';

test('schemas 1.3 to 1.6 are unchanged by 1.7 (pinned hash)', () => {
    const h = createHash('sha256');
    for (const v of ['1.3', '1.4', '1.5', '1.6']) for (const p of ['census', 'scenes', 'full', 'rules', 'people', 'texture']) h.update(JSON.stringify(shardSchema(p, {version: v})));
    assert.equal(h.digest('hex'), '9baf56c95d7fbfe4066e0f266385e14b887bb49495db8b775ebbc84ba1f06156');
    for (const v of ['1.3', '1.6']) for (const p of ['rules', 'people']) {
        const text = systemText(p, {world: 'lotm', version: v});
        assert.ok(!text.includes('Schema 1.7') && !text.includes('Reading profile'));
    }
});

test('1.7 adds the ability block and a story pass with profile emphasis', () => {
    assert.ok(shardSchema('rules', {version: '1.7'}).properties.rules.items.properties.ability);
    assert.deepEqual(Object.keys(shardSchema('story', {version: '1.7'}).properties), EXTRA_PASSES.story);
    assert.ok(systemText('story', {world: 'lotm', version: '1.7'}).includes('PASS 6 (story)'));
    assert.ok(systemText('rules', {world: 'ph', version: '1.7', lang: 'en'}).includes('Progression'));
    assert.equal(readingProfile('cyberpunk').passes.includes('story'), false);
    assert.equal(readingProfile('unknownworld', {type: 'pdf-pages'}).id, 'rulebook');
    assert.equal(profileEmphasis('hp', 'story'), '');
    assert.ok(passDone('story', 'xc001', new Set(['xc001v17_fights.jsonl'])));
});

test('story lint checks enums and the in-shard set-up locator', () => {
    const map = parseShard('=== 第1章 x\np1: a\np2: b\n');
    const fight = {id: 'f1', sides: [], exchanges: [], decider: 'x', deciderKind: 'ability', deciderRefs: [], setup: 'shown-earlier-in-shard', setupLocator: 'zh 第1章 p9', outcome: 'won', label: 'S', locator: 'zh 第1章 p2'};
    const codes = lintExtra({fights: [fight], clues: [{what: 'q', kind: 'riddle', about: [], label: 'S', locator: 'zh 第1章 p1'}], threads: [], layers: [], other: []}, map, '1.7').map(i => i.code);
    assert.ok(codes.includes('setup-locator') && codes.includes('clue-kind'));
    const ok = lintExtra({fights: [{...fight, setupLocator: 'zh 第1章 p1'}], clues: [], threads: [], layers: [], other: []}, map, '1.7');
    assert.deepEqual(ok, []);
});

test('dossier joins abilities, fight set-up across shards, payoffs, threads and layers', () => {
    const dir = tempDir(join(tmpdir(), 'reader-dossier-'));
    const w = (name, rows) => writeFileSync(join(dir, name), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
    writeFileSync(join(dir, 'shard_tb_ch001-001.txt'), ''); writeFileSync(join(dir, 'shard_tb_ch002-002.txt'), '');
    w('tbc001m_census.jsonl', [{id: 'tb.ability.blink', kind: 'item', firstMention: 'en b1 c1 p3'}, {id: 'tb.org.guild', label: 'Guild', kind: 'organization', firstMention: 'en b1 c1 p1'}]);
    w('tbc001_rules.jsonl', [{id: 'tb.ability.blink', name: 'Blink', kind: 'ability', costs: [{what: 'mana', locator: 'en b1 c1 p4'}], limits: ['line of sight'], consequences: [], locator: 'en b1 c1 p3'}]);
    w('tbc002v17_rules.jsonl', [{id: 'tb.ability.blink', name: 'Blink', kind: 'ability', costs: [], limits: [], consequences: [], locator: 'en b1 c2 p1',
        results: [{when: 'partial', what: 'Only the shadow moves', label: 'U', locator: 'en b1 c2 p5'},
            {when: 'failure', what: 'Only the shadow moves', label: 'S'}],
        ability: {rank: 'tier 1', counters: [{what: 'anchor ward', label: 'S', locator: 'en b1 c2 p2'}], label: 'S', locator: 'en b1 c2 p1'}}]);
    w('tbc001v17_clues.jsonl', [{what: 'Who sent the letter?', kind: 'question', about: ['tb.person.x'], label: 'S', locator: 'en b1 c1 p5'}]);
    w('tbc002v17_clues.jsonl', [{what: 'The guild sent it', kind: 'payoff', about: ['tb.person.x'], resolves: 'letter', label: 'S', locator: 'en b1 c2 p4'},
        {what: 'Blink needs sight', kind: 'hypothesis', about: [], label: 'S', locator: 'en b1 c2 p3'}]);
    w('tbc002v17_fights.jsonl', [{id: 'f1', sides: ['a', 'b'], exchanges: [{}], decider: 'blink behind', deciderKind: 'ability', deciderRefs: ['tb.ability.blink'], setup: 'shown-at-use', outcome: 'won', reasoning: 'saw the gap', label: 'S', locator: 'en b1 c2 p6'}]);
    w('tbc001v17_threads.jsonl', [{id: 'thread.tb.letter', what: 'the letter', status: 'opened', who: ['a'], label: 'S', locator: 'en b1 c1 p5'}]);
    w('tbc002v17_threads.jsonl', [{id: 'thread.tb.letter', what: 'the letter', status: 'closed', who: ['b'], label: 'S', locator: 'en b1 c2 p4'}]);
    w('tbc002m_census.jsonl', [{id: 'tb.org.court', label: 'Court', kind: 'organization', firstMention: 'en b1 c2 p1'}]);
    w('tbc002v17_layers.jsonl', [{what: 'Sky court', scale: 'realm', via: 'a', label: 'S', locator: 'en b1 c2 p2'}]);
    const book = {key: 'tb', world: 'ph', type: 'html', dir: pathToFileURL(dir).href};
    assert.equal(shardFile(new Set(readdirSync(dir)), 'tbc002', 'rules', 'rules').name, 'tbc002v17_rules.jsonl');
    const d = buildDossier(book, loadRows(book));
    assert.equal(d.profile.id, 'progression');
    assert.equal(d.abilities.length, 1);
    assert.equal(d.abilities[0].firstSeen, 'en b1 c1 p3');
    assert.equal(d.abilities[0].counters[0].what, 'anchor ward');
    assert.deepEqual(d.abilities[0].results.map(r => [r.when, r.label, r.locator, r.src.file]), [
        ['partial', 'U', 'en b1 c2 p5', 'tbc002v17_rules.jsonl'],
        ['failure', 'S', 'en b1 c2 p1', 'tbc002v17_rules.jsonl'],
    ]);
    assert.equal(d.fights[0].setupAcrossBook, 'earlier-shard');
    assert.equal(d.ledger[0].setupAt, 'en b1 c1 p5');
    assert.equal(d.threads[0].closed, 'en b1 c2 p4');
    assert.deepEqual(d.threads[0].who.sort(), ['a', 'b']);
    assert.equal(d.layers[0].from, 'census-fallback');
    // Per shard: story layers replace census only where the story pass listed layers (shard 2), census stays for shard 1.
    assert.deepEqual(d.layers.map(l => `${l.what}:${l.from}`), ['Guild:census-fallback', 'Sky court:story']);
    assert.equal(d.lenses.fightsSetUpPct, 100);
    assert.equal(d.reasoning.length, 1);
});

test('untagged later-book locators are tagged so they sort after earlier chapters of that book', () => {
    const row = tagLocators({locator: 'zh 第75章 p4', costs: [{locator: 'zh 第75章 p5'}], firstMention: 'zh b2 第3章 p20'}, 2);
    assert.equal(row.locator, 'zh b2 第75章 p4');
    assert.equal(row.costs[0].locator, 'zh b2 第75章 p5');
    assert.ok(locBefore('zh b2 第3章 p20', row.locator));
    assert.equal(tagLocators({locator: 'zh 第75章 p4'}, 1).locator, 'zh 第75章 p4');
});

test('feedback packets are immutable, deduplicated, validated, and queue re-reads as proposals', () => {
    const dir = tempDir(join(tmpdir(), 'reader-feedback-'));
    const now = new Date('2026-12-11T12:00:00Z');
    const a = saveFeedback({kind: 'reread', key: 'lotm2', pass: 'story', prefix: 'lotm2c027', body: 'fights missing', author: {type: 'agent', name: 'scout'}}, {dir, now});
    const again = saveFeedback({kind: 'reread', key: 'lotm2', pass: 'story', prefix: 'lotm2c027', body: 'fights missing', author: {type: 'agent', name: 'scout'}}, {dir, now});
    assert.equal(a.id, again.id);
    saveFeedback({kind: 'correction', key: 'lotm2', body: 'wrong cost', locator: 'zh 第27章 p7', author: {type: 'human', name: 'Weibao'}}, {dir, now});
    assert.throws(() => preparePacket({kind: 'question', key: 'lotm2', body: 'x'}), /author/);
    assert.throws(() => preparePacket({kind: 'nope', key: 'lotm2', body: 'x'}), /kind/);
    assert.throws(() => preparePacket({kind: 'question', key: 'LOTM 2', body: 'x'}), /key/);
    const before = readFileSync(join(dir, `${a.id}.json`), 'utf8');
    setStatus(a.id, 'accepted', {dir, now, by: 'Weibao'});
    assert.throws(() => setStatus(a.id, 'done', {dir, now}), /by/);
    assert.equal(readFileSync(join(dir, `${a.id}.json`), 'utf8'), before);
    assert.equal(listFeedback({dir, key: 'lotm2', status: 'accepted'}).length, 1);
    const [book] = buildQueue(listFeedback({dir}));
    assert.equal(book.review.length, 1);
    assert.match(book.proposal.command, /--schema 1\.7 --passes story/);
    assert.match(book.proposal.approval, /PENDING/);
});

test('recall scorer counts items and facets found in rows', () => {
    const ref = {items: [{id: 'a', match: ['spirit vision', '灵视'], facets: {cost: ['spirituality']}}, {id: 'b', match: ['whistle']}]};
    const r = scoreRows(ref, [{name: 'Spirit Vision', costs: [{what: 'spirituality'}]}]);
    assert.equal(r.found, 1);
    assert.equal(r.facetRecall, 1);
    assert.deepEqual(r.missed, ['b']);
});

test('timeline places items by chapter in lanes and links payoffs and fight deciders', async () => {
    const {timelineGraph, chapterOf} = await import('../prototypes/world-atlas/reader-dossier-timeline.mjs');
    assert.equal(chapterOf('zh b2 第75章 p4'), 75);
    assert.equal(chapterOf('en b1 c12 p3'), 12);
    const d = {threads: [{id: 't1', what: 'letter', opened: 'en b1 c1 p1', last: 'en b1 c9 p1', closed: null}],
        fights: [{id: 'f1', decider: 'blink', locator: 'en b1 c5 p1', setupAcrossBook: 'earlier-shard', refs: [{id: 'x.blink'}]}],
        clues: [{what: 'who?', kind: 'question', locator: 'en b1 c2 p1'}], ledger: [{payoff: 'guild', payoffAt: 'en b1 c8 p1', setup: 'who?', setupAt: 'en b1 c2 p1'}],
        abilities: [{id: 'x.blink', ids: ['x.blink'], name: 'Blink', firstSeen: 'en b1 c3 p1', mentions: 2}], layers: [{what: 'Guild', locator: 'en b1 c1 p2'}]};
    const g = timelineGraph(d, {fresh: new Set(['a:x.blink'])});
    const node = id => g.nodes.find(n => n.id === id);
    assert.ok(node('t:t1').w > node('f:f1').w);
    assert.ok(node('a:x.blink').x < node('f:f1').x);
    assert.equal(node('a:x.blink').group, 'fresh');
    assert.deepEqual(g.edges.map(e => e.from + '>' + e.to).sort(), ['a:x.blink>f:f1', 'c:0>p:0']);
    assert.deepEqual(g.chapters, [1, 9]);
});

test('dossier history records only changes and diffs against the previous different snapshot', async () => {
    const {recordHistory, diffSnapshots} = await import('../prototypes/world-atlas/reader-dossier.mjs');
    const dir = tempDir(join(tmpdir(), 'reader-history-'));
    const base = {key: 'tb', coverage: {shards: 2, story: 0, rules17: 0}, lenses: {abilities: 1, note: 'x'}, abilities: [{id: 'a1'}], layers: [], threads: [], fights: []};
    assert.equal(recordHistory(base, {dir}).since, null);
    assert.equal(recordHistory(base, {dir}).snapshots, 1);
    const grown = {...base, coverage: {shards: 2, story: 2, rules17: 0}, lenses: {abilities: 2, note: 'x'}, abilities: [{id: 'a1'}, {id: 'a2'}]};
    const c = recordHistory(grown, {dir, now: new Date('2026-12-12T00:00:00Z')});
    assert.deepEqual(c.added.abilities, ['a2']);
    assert.deepEqual(c.lensDelta, {abilities: 1});
    assert.equal(c.story, 2);
    assert.equal(diffSnapshots(null, {}).since, null);
});

function verifyRecallMatches(ref) {
    const found = rows => scoreRows(ref, rows).items.filter(i => i.found).map(i => i.id);
    assert.deepEqual(found([{name: 'Loen religious restrictions', what: 'only the Earth Mother Church may preach'}]), []);
    assert.deepEqual(found([{name: 'Gathering trade', products: [{item: 'lotm.item.filthy-ear'}]}]), []);
    assert.ok(found([{name: 'Law of Non-Dissipation of Traits'}]).includes('characteristic-conservation'));
}

test('recall requires specific terms and recognizes the conservation rule', () => {
    verifyRecallMatches({items: [
        {id: 'earth-mother-pathways', match: ['planter', 'apothecary']},
        {id: 'ear', match: ['listener ear']},
        {id: 'characteristic-conservation', match: ['non-dissipation']},
    ]});
});

const privateReference = new URL('../docs/research/reader-gold/lotm2c027_rules.json', import.meta.url);
test('LOTM c027 reference strings do not credit loose matches found in the 1.7 hit audit',
    {skip: !existsSync(privateReference) && 'local reader reference unavailable'}, () => {
        verifyRecallMatches(JSON.parse(readFileSync(privateReference, 'utf8')));
    });

test('timeline clips sentence labels to two short lines', async () => {
    const {clip} = await import('../prototypes/world-atlas/reader-dossier-timeline.mjs');
    assert.equal(clip('Blink'), 'Blink');
    const long = clip("Backlund's worsening fog and air pollution prompt public criticism");
    assert.ok(long.length <= 26 && long.endsWith('…'), long);
});
