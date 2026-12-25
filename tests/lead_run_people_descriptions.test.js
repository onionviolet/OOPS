import test from 'node:test';
import {tempDir} from './helpers/temp_dir.mjs';
import assert from 'node:assert/strict';
import {writeFileSync, existsSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {shardSchema, systemText, lintExtra, enQuoteIssues, collect, sanitizePeople16, parseMessage} from '../scripts/lead_run/batch_lib.mjs';
import {parseShard} from '../scripts/lead_run/lint_lead_run.mjs';

const shard = parseShard('=== Chapter 7 | book 2\np1: The courier waits.');
const locator = 'en b2 c7 p1';
const look = {text: 'Folded green cuffs.', label: 'S', locator};
const person = {id: 'courier', looks: [look], traits: [], role: 'Night courier', prominence: 'minor'};
const issues = row => lintExtra({people: [row]}, shard, '1.6').map(i => i.code);

test('1.6 adds sourced descriptions only to people and retains predecessor schemas', () => {
    for (const version of ['1.3', '1.4', '1.5'])
        assert.equal(shardSchema('people', {version}).properties.people.items.properties.looks, undefined);
    for (const pass of ['scenes', 'full', 'census', 'texture', 'rules'])
        assert.deepEqual(shardSchema(pass, {version: '1.6'}), shardSchema(pass, {version: '1.5'}));
    const schema = shardSchema('people', {version: '1.6'}).properties.people.items;
    assert.ok(schema.required.includes('prominence'));
    assert.match(systemText('people', {version: '1.6'}), /one-scene/);
    assert.deepEqual(issues(person), []);
    assert.deepEqual(issues({...person, looks: [], role: undefined, prominence: 'mention'}), []);
});

test('description lint checks per-field budgets, labels, scope and copied language', () => {
    for (const entry of [{label: 'U'}, {locator: 'en b1 c7 p1'}, {locator: 'en b2 c7 p8'}, {locator: undefined}])
        assert.ok(issues({...person, looks: [{...look, ...entry}]}).includes('looks'));
    assert.ok(issues({...person, traits: Array(9).fill(look)}).includes('traits-length'));
    assert.ok(issues({...person, role: 'a\nb'}).includes('role'));
    assert.ok(issues({...person, prominence: 'unknown'}).includes('prominence'));
    const copied = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen';
    const copiedMap = parseShard('=== Chapter 7 | book 2\np1: ' + copied + '.');
    assert.ok(lintExtra({people: [{...person, role: copied.toUpperCase()}]}, copiedMap, '1.6')
        .some(issue => issue.code === 'description-quote'));
    assert.ok(enQuoteIssues({people: [{...person, looks: [{...look, text: copied}]}]}, copied).length);
    assert.deepEqual(lintExtra({people: [{}]}, shard, '1.5'), []);
});

test('1.6 collect keeps rows over their word budget or sharing words with the book, recording the codes', async () => {
    const dir = tempDir(join(tmpdir(), 'people16-'));
    const text = '=== Chapter 7 | book 2\np1: one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.';
    writeFileSync(join(dir, 'a.txt'), text);
    writeFileSync(join(dir, 'b.txt'), text);
    const plan = {label: 'p16', pass: 'people', schemaVersion: '1.6', world: 'test', privateDir: join(dir, 'p'), outDir: join(dir, 'o'),
        shards: [{prefix: 'a1v16', shard: join(dir, 'a.txt'), base: '0001', chapters: '7-7'}, {prefix: 'b1v16', shard: join(dir, 'b.txt'), base: '0002', chapters: '7-7'}]};
    const long = {text: Array(30).fill('green').join(' '), label: 'S', locator};
    const copied = {text: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen', label: 'S', locator};
    const reply = (id, people) => ({custom_id: id, result: {type: 'succeeded', message: {stop_reason: 'end_turn', usage: {input_tokens: 10, output_tokens: 10},
        content: [{type: 'text', text: JSON.stringify({people, other: [{what: 'kept', label: 'S', locator}, {what: 'malformed', label: 'S', locator: 'en b2c7 p1'}]})}]}}});
    const results = [reply('a1v16-people', [{...person, looks: [long]}]), reply('b1v16-people', [{...person, looks: [copied]}])];
    const client = {messages: {batches: {retrieve: async () => ({processing_status: 'ended', request_counts: {succeeded: 2}}),
        results: async () => (async function* () { yield* results; })()}}};
    const sum = await collect({client, batchId: 'b', plan, outDir: plan.outDir, sleep: async () => {}, runTools: false});
    const byId = Object.fromEntries(sum.shards.map(s => [s.id, s]));
    assert.equal(byId['a1v16-people'].status, 'ok');
    assert.ok(byId['a1v16-people'].issueCodes.includes('looks-length'));
    assert.ok(existsSync(join(plan.privateDir, 'a1v16_people.jsonl')));
    assert.match(readFileSync(join(plan.privateDir, 'a1v16_people.jsonl'), 'utf8'), /courier/);
    const other = readFileSync(join(plan.privateDir, 'a1v16_people_other.jsonl'), 'utf8');
    assert.match(other, /kept/);
    assert.doesNotMatch(other, /malformed/);
    assert.equal(byId['b1v16-people'].status, 'ok');
    assert.ok(byId['b1v16-people'].issueCodes.includes('quote-guard'));
    assert.ok(existsSync(join(plan.privateDir, 'b1v16_people.jsonl')));
});

test('1.6 people rows are repaired row by row instead of costing the shard', () => {
    const reacts = [{to: 'a knock', response: 'opens the door', class: 'play', label: 'S', locator}, {to: 'rain', response: 'waits', class: 'rest', label: 'S', locator: 'en b2 c9 p1'}];
    const rows = [{...person, role: '', reacts}, {...person, id: 'ghost', prominence: 'unknown'}, {...person, id: 'far', looks: [look, {...look, locator: 'en b2 c8 p1'}]}];
    const {people, dropped} = sanitizePeople16(rows, shard);
    assert.deepEqual(people.map(p => p.id), ['courier', 'far']);
    assert.equal(people[0].role, undefined);
    assert.deepEqual(people[0].reacts.map(r => r.class), ['other']);
    assert.equal(people[1].looks.length, 1);
    assert.equal(dropped, 3);
    assert.deepEqual(lintExtra({people}, shard, '1.6').map(i => i.code), []);
});

test('a reply with stray closing brackets after a complete object still parses', () => {
    const msg = text => ({stop_reason: 'end_turn', content: [{type: 'text', text}]});
    assert.equal(parseMessage(msg('{"people":[]}}')).rows.people.length, 0);
    assert.equal(parseMessage(msg('{"people":[]} and more')).error, 'json-parse');
});
