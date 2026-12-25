import test from 'node:test';
import {leftLine} from '../src/fight_outlook.js';
import assert from 'node:assert/strict';
import {loadNative} from './helpers/native_loader.mjs';
import {fightForecast, foesWord, forecastText, leaveAdvice} from '../src/fight_forecast.js';
import {pressureTemplate} from '../src/zone_pressure.js';

// A new Village life, as the first screen shows it.
const newLife = (power, extra = {}) => ({power: 1.2 * power, attackPoints: 32, evasionPoints: 25, speed: 1,
    critRate: .05, critMultiplier: 1.3, stamina: 40, swingCost: 1, health: 60, maxHealth: 60, stats: {defense: 1, agility: 8, intuition: 10, strength: 12, dexterity: 10}, ...extra});

test('the estimate agrees with whole first visits played in the built game', async () => {
    const {enemy_templates, item_templates} = await loadNative('export {item_templates} from "./src/items.js"; export {enemy_templates} from "./src/enemies.js";', {prefix: 'forecast-'});
    const foes = ['Starving wolf rat', 'Wolf rat'].map(name => ({...pressureTemplate(enemy_templates[name], 1.05).stats, counterTrait: enemy_templates[name].counterTrait}));
    const at = (id, extra) => {
        const held = id && item_templates[id], mods = held ? held.getStats(50) : {};
        return fightForecast(newLife(held ? held.getAttack(50) : 1, {speed: mods.attack_speed?.multiplier ?? 1, critRate: .05 + (mods.crit_rate?.flat ?? 0), ...extra}), foes);
    };
    // Rats down when stamina ran out or health passed half, over two to five played visits each.
    const played = {'': [0, 2], 'Cheap iron dagger': [1, 2], 'Cheap iron sword': [1, 3], 'Cheap iron axe': [3, 6], 'Cheap iron battle hammer': [4, 6]};
    for (const [id, [low, high]] of Object.entries(played)) {
        const {groups} = at(id);
        assert.ok(groups >= low - .5 && groups <= high + .5, `${id || 'bare hands'}: ${groups.toFixed(2)} against ${low} to ${high}`);
    }
    if(process.env.SHOW)for(const id of [...Object.keys(played),'Cheap iron spear'])console.log(id,at(id));
    assert.match(forecastText(at('Cheap iron dagger'), {left: 15, word: 'wolf rat'}).line, /^Your stamina and half your health .* about 1 wolf rat\.$/, 'the dagger runs out of both together, as it did in play');
    // 10,000 separately written fights a weapon: rats down before stamina ran out, and before half health.
    const fought = {'Cheap iron dagger': [1.54, 1.25], 'Cheap iron sword': [2.46, 1.74], 'Cheap iron axe': [4.33, 2.74], 'Cheap iron battle hammer': [6.58, 3.86]};
    for (const [id, [tired, hurt]] of Object.entries(fought)) {
        const f = at(id);
        assert.ok(f.hurt < hurt * 1.25 && f.hurt > hurt * .8, `${id} half health: ${f.hurt.toFixed(2)} against ${hurt}`);
        assert.ok(f.tired < tired * 1.25 && f.tired > tired * .8, `${id} stamina: ${f.tired.toFixed(2)} against ${tired}`);
    }
    assert.equal(at('Cheap iron battle hammer').limit, 'health');
    assert.ok(at('Cheap iron battle hammer').groups > 2 * at('Cheap iron dagger').groups);
    assert.ok(at('Cheap iron sword', {stamina: 0}).groups === 0);
    assert.equal(at('Cheap iron sword', {health: 25}).limit, 'health');
});
test('the warning says which runs out first, and says nothing when one visit is enough', () => {
    assert.equal(forecastText({groups: 2.2, limit: 'stamina'}, {left: 15, word: 'wolf rat'}).line, 'You’ll run out of stamina after about 2 wolf rats.');
    assert.equal(forecastText({groups: 1, limit: 'health'}, {left: 15, word: 'wolf rat'}).line, 'Half your health may go after about 1 wolf rat.');
    assert.equal(forecastText({groups: .2, limit: 'stamina'}, {left: 15}).short, 'Rest first');
    assert.equal(forecastText({groups: 20, limit: 'stamina'}, {left: 15}), null);
    assert.equal(forecastText(null, {left: 15}), null);
});
test('a count is rounded down, because a warning that comes late is no warning', () => {
    assert.match(forecastText({groups: 1.8, limit: 'health', tired: 5, hurt: 1.8}, {left: 15, word: 'wolf rat'}).line, /may go after about 1\./);
    assert.match(forecastText({groups: .8, limit: 'health', tired: 5, hurt: .8}, {left: 15, word: 'wolf rat'}).line, /may go after about 1\./);
});
test('foes are named by the ending they share, and otherwise counted as fights', () => {
    assert.equal(foesWord(['Starving wolf rat', 'Wolf rat']), 'wolf rat');
    assert.equal(foesWord(['Wolf rat', 'Starving wolf']), 'fight');
    assert.equal(foesWord(['Wolf', 'Starving wolf']), 'fight', 'no broken plural');
    assert.equal(foesWord([]), 'fight');
});
test('a place without foes, or a fighter without health, gets no estimate', () => {
    assert.equal(fightForecast(newLife(1), []), null);
    assert.equal(fightForecast(null, [{}]), null);
});

test('leaving is offered while there is still time, and only in a fight that is being lost', () => {
    const foes = [{health: 30, agility: 6, dexterity: 5, intuition: 6, attack: 6, attack_speed: 1, defense: 1}];
    const now = (extra, left = 13) => leaveAdvice(newLife(1.7, {maxStamina: 40, ...extra}), foes, {left, total: 15});
    assert.equal(now({}), '', 'fresh');
    assert.match(now({stamina: 9}), /^Stamina 9\/40\. At 0 you hit half as hard and half as fast\./);
    assert.match(now({stamina: 9}), /2 of 15 stay cleared/);
    assert.match(now({stamina: 0}), /^Out of stamina\. You hit half as hard and half as fast\./);
    assert.match(now({health: 28}), /^Health 28\/60\. 13 fights left here\./);
    // Low on both: health is what ends the fight, so it is never hidden behind stamina.
    assert.match(now({health: 28, stamina: 9}), /^Health 28\/60, and tiring\./);
    assert.match(now({health: 4, stamina: 0}), /^Health 4\/60, and out of stamina\. At 0 you pass out\. Withdraw and rest\./);
    assert.equal(leaveAdvice(newLife(60, {maxStamina: 40, stamina: 0}), foes, {left: 13, total: 15}), '', 'a strong fighter is not nagged');
    assert.doesNotMatch(now({health: 28}, 15), /stay cleared/, 'nothing cleared yet, nothing to promise');
});

test('walking out of a half-cleared place says what stays cleared', () => {
    const zone = {name: 'Infested field', tags: {combat_zone: true}, enemy_count: 15, enemy_groups_killed: 17};
    assert.equal(leftLine(zone), 'Infested field: 2 of 15 cleared. They stay cleared while you rest.');
    assert.equal(leftLine({...zone, enemy_groups_killed: 15}), '');
    assert.equal(leftLine({...zone, tags: {}}), '');
    assert.equal(leftLine(undefined), '');
});
