// Pack player-text check: authoring notes must not reach Journal > Knows or act text.
import test from 'node:test';
import {tempDir} from './helpers/temp_dir.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {scanPack, run} from '../scripts/check_pack_player_text.mjs';

const pack = over => ({householdActs: {acts: [{id: 'a1', label: 'Ride', description: 'You ride to work.', report: 'You arrived.',
 effects: [{type: 'knowledge', key: 'k', value: 'Nothing odd.'}], ...over}]}});
const tmp = (obj, allow) => {
 const dir = tempDir(path.join(os.tmpdir(), 'packtext-'));
 fs.writeFileSync(path.join(dir, 'cast.json'), JSON.stringify(obj));
 if (allow) fs.writeFileSync(path.join(dir, 'player_text_allow.txt'), allow);
 return path.join(dir, 'cast.json');
};

test('flags "is authored" in a description', () => {
 const hits = scanPack(pack({description: 'The ride lasts thirty minutes; that length is authored.'}));
 assert.deepEqual(hits.map(h => h.path), ['$.householdActs.acts[0].description']);
});
test('flags a source locator in a knowledge value', () => {
 const hits = scanPack(pack({effects: [{type: 'knowledge', key: 'k', value: 'The lessons were seen (ch55 P023).'}]}));
 assert.deepEqual(hits.map(h => h.path), ['$.householdActs.acts[0].effects[0].value']);
});
test('ignores the same text in locator, sourceIds and basis fields', () => {
 const hits = scanPack(pack({locator: 'ch55 P023-P024', sourceIds: ['ch55 P023'], basis: {note: 'inferred from ch55', value: 'is authored'},
  effects: [{type: 'knowledge', key: 'ch55', value: 'Fine.', basis: {at: 'zh 第28章 p35'}}]}));
 assert.deepEqual(hits, []);
});
test('allowlist path suppresses one hit and no other', () => {
 const bad = pack({description: 'Price not given.', report: 'Distance not shown.'});
 const file = tmp(bad, '# spoken line\n$.householdActs.acts[0].description\n');
 const lines = [];
 assert.equal(run([file], l => lines.push(l)), 1);
 assert.equal(lines.filter(l => l.includes('.report:')).length, 1);
 assert.equal(lines.some(l => l.includes('.description:')), false);
 assert.equal(run([file, '--allow', file + '.none'], () => {}), 1);
});
test('exit 0 on a clean pack, 1 on a dirty pack', () => {
 const out = [];
 assert.equal(run([tmp(pack({}))], l => out.push(l)), 0);
 assert.match(out.at(-1), /clean/);
 assert.equal(run([tmp(pack({report: 'Five minutes is authored.'}))], () => {}), 1);
});

test('an id path in the allowlist survives rows inserted earlier', () => {
 const act = {id: 'a.watch', description: 'The watch had not shown the hour.'};
 const allow = new Set(['$.householdActs.acts[id=a.watch].description']);
 assert.deepEqual(scanPack({householdActs: {acts: [act]}}, {allow}), []);
 assert.deepEqual(scanPack({householdActs: {acts: [{id: 'new.row', label: 'Sit'}, act]}}, {allow}), []);
 assert.equal(scanPack({householdActs: {acts: [act]}})[0].idPath, '$.householdActs.acts[id=a.watch].description');
});

