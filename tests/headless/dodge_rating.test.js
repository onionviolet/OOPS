// Outside the ordinary unit glob (boots the whole game). Run explicitly:
//   node --test tests/headless/dodge_rating.test.js
// The evasion rating on screen used to count bonuses that no blow is ever rolled against.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from '../../scripts/headless/runner.mjs';
import {dodgeRating} from '../../src/combat_math.js';

test('no bonus moves the evasion rating unless it moves the number a blow is rolled against', async t => {
    const game=await boot(null,{seed:7,heroName:'Dodge check'});t.after(()=>game.close());
    const {character}=game.internals,stats=()=>character.getFullStats();
    assert.equal(stats().evasion_points,dodgeRating(stats()));
    const multiplier=character.getLevelableComponent().stats.multiplier;
    multiplier.trial={evasion_points:2,attack_points:2};
    const attack=stats().attack_points,evasion=stats().evasion_points;
    character.updateStatsAndDisplay();
    assert.equal(stats().evasion_points,evasion,'a bonus no fight rolls leaves the rating alone');
    assert.equal(stats().attack_points,2*attack,'a bonus that does reach fights still counts');
    delete multiplier.trial;
});
