import test from 'node:test';
import assert from 'node:assert/strict';
import {coldAdvice} from '../src/cold_advice.js';

const item = (name, equip_slot, flat) => ({name, equip_slot, getStats: () => flat ? {cold_tolerance: {flat}} : {}});
const pants = item('Cheap leather pants', 'legs', .5), wool = item('Wool shirt', 'torso', 5), spear = item('Cheap iron spear', 'weapon', 0);
const ask = more => coldAdvice({temperature: 17, tolerance: 0, limit: 14, wetLoss: -5, items: [pants, spear], worn: {}, name: i => i.name, ...more});

test('a job in the rain or the cold names warmer clothes the character owns, and only then', () => {
    assert.equal(ask({raining: true}), 'You’ll catch cold in this rain, dressed like this. Cheap leather pants from your Inventory would help a little: open it and press Equip.');
    assert.equal(ask({raining: true, items: [pants, wool, spear]}), 'You’ll catch cold in this rain, dressed like this. Wool shirt from your Inventory would keep it off: open it and press Equip.');
    assert.match(ask({temperature: 11}), /^You’ll catch cold out here/);
    assert.match(ask({temperature: 11, cold: true}), /^You’re cold already, and won’t warm up out here/);
    assert.equal(ask({}), '', 'dry and mild');
    assert.equal(ask({temperature: 24, raining: true}), '', 'warm rain never makes you cold');
    assert.equal(ask({temperature: 11, items: [spear]}), '', 'nothing warmer to put on');
    assert.equal(ask({temperature: 11, items: [pants], worn: {legs: pants}}), '', 'already wearing one as warm');
    assert.match(ask({temperature: 17, tolerance: -4, raining: true, wet: true}), /in this rain/, 'already wet, so the rain is not counted twice');
});
