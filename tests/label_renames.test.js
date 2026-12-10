import test from 'node:test';
import assert from 'node:assert/strict';
import {LABEL_RENAMES, renamedLabel, renameSavedKeys} from '../src/label_renames.js';
import {migrateSavedAchievementIds} from '../src/data/achievements.js';

test('each rename row is a pure label move with a source', () => {
    const seen = new Set();
    for (const row of LABEL_RENAMES) {
        assert.ok(row.kind && row.from && row.to && row.source);
        assert.notEqual(row.from, row.to);
        const key = `${row.kind}:${row.from}`;
        assert.ok(!seen.has(key), `duplicate ${key}`);
        seen.add(key);
        assert.ok(!LABEL_RENAMES.some(r => r.kind === row.kind && r.from === row.to), `chained ${key}`);
    }
});

test('saved keys move to the new label and an existing new entry wins', () => {
    const map = {"Adventurers' guild": {is_unlocked: true}, Village: {is_unlocked: true}};
    renameSavedKeys('location', map);
    assert.deepEqual(Object.keys(map).sort(), ["Adventurer's guild", 'Village']);
    const both = {'Master of fate': 1, 'Twisted fate': 2};
    renameSavedKeys('achievement', both);
    assert.deepEqual(both, {'Twisted fate': 2});
    assert.equal(renameSavedKeys('location', undefined), undefined);
});

test('labels pass through unless renamed for their kind', () => {
    assert.equal(renamedLabel('location', "Adventurers' guild"), "Adventurer's guild");
    assert.equal(renamedLabel('location', 'Village'), 'Village');
    assert.equal(renamedLabel('location', 'Master of fate'), 'Master of fate');
});

test('achievement migration still reads the table', () => {
    const saved = {achievement: {'Master of fate': true}, achievement_notification: {'Master of fate': false}};
    migrateSavedAchievementIds(saved);
    assert.deepEqual(saved, {achievement: {'Twisted fate': true}, achievement_notification: {'Twisted fate': false}});
});
