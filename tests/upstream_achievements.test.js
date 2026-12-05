import test from 'node:test';
import assert from 'node:assert/strict';
import {achievements, migrateSavedAchievementIds} from '../src/data/achievements.js';
import {dialogues} from '../src/data/dialogues.js';

test('a save earned under the old temple achievement id keeps it under the renamed id', () => {
    const saved = {achievement: {'Master of fate': 1, Rat: 0}, achievement_notification: {'Master of fate': 1}, item: {'Master of fate': 2}};
    migrateSavedAchievementIds(saved);
    assert.deepEqual(saved.achievement, {Rat: 0, 'Twisted fate': 1});
    assert.deepEqual(saved.achievement_notification, {'Twisted fate': 1});
    assert.deepEqual(saved.item, {'Master of fate': 2}, 'other categories are untouched');
    const both = {achievement: {'Master of fate': 0, 'Twisted fate': 1}};
    assert.deepEqual(migrateSavedAchievementIds(both).achievement, {'Twisted fate': 1}, 'an existing new-id status wins');
    assert.equal(migrateSavedAchievementIds(undefined), undefined);
});

test('every dialogue achievement reward is a list of real achievement ids', () => {
    const rewards = [];
    for(const [dialogue_id, dialogue] of Object.entries(dialogues))
        for(const kind of ['textlines', 'actions'])
            for(const [id, entry] of Object.entries(dialogue[kind] || {}))
                if(entry.rewards?.achievements !== undefined) rewards.push([`${dialogue_id} ${kind} ${id}`, entry.rewards.achievements]);
    assert.ok(rewards.length >= 2, 'the temple and rat rewards are found');
    for(const [where, list] of rewards) {
        assert.ok(Array.isArray(list), `${where}: achievements must be an array, not ${JSON.stringify(list)}`);
        for(const id of list) assert.ok(achievements[id], `${where}: unknown achievement ${id}`);
    }
});
