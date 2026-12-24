import test from 'node:test';
import assert from 'node:assert/strict';
import {fightBegan, fightEnded, forgetFightCosts, recentFightCost} from '../src/fight_costs.js';
import {bindFightOutlook, placeOutlook} from '../src/fight_outlook.js';
import {nextStep} from '../src/first_hour.js';

const zone = {id: 'Infested field', name: 'Infested field', tags: {combat_zone: true}, enemy_count: 15, enemy_groups_killed: 0, enemies_list: ['Wolf rat'], enemy_group_size: [1, 1]};
bindFightOutlook({enemy_templates: {'Wolf rat': {stats: {health: 20, attack: 5, agility: 6, dexterity: 6, intuition: 6, defense: 0, attack_speed: 1, attack_count: 1}}}, enemy_killcount: {}});
const hero = (health = 60, stamina = 400) => ({getEquipment: () => ({weapon: {}}), getFullStats: () => ({attack_power: 9, attack_points: 20, evasion_points: 10, attack_speed: 1, crit_rate: .05, crit_multiplier: 1.3,
    stamina, max_stamina: 400, stamina_efficiency: 1, health, max_health: 60, agility: 8, intuition: 8, defense: 0})});
const fight = (cost, max = 60, place = zone.id) => { fightBegan(place, 60, 60); fightEnded(place, 60 - cost, max); };

test('no health warning before the first fight, then one from what your own fights cost', () => {
    forgetFightCosts();
    assert.equal(recentFightCost(zone.id), null);
    assert.notEqual(placeOutlook(hero(), zone).forecast.limit, 'health');
    fight(5); fight(3); fight(4);
    const {forecast, warning} = placeOutlook(hero(), zone);
    assert.equal(recentFightCost(zone.id), 4);
    assert.equal(forecast.hurt, 7.5, '30 health to spare at 4 a fight');
    assert.match(warning.line, /about 7 wolf rats/);
    assert.equal(placeOutlook(hero(), {...zone, id: 'Elsewhere'}), null, 'nothing is guessed about a place never seen');
});
test('only the last five count, a level gained is left out and a lost fight counts in full', () => {
    forgetFightCosts();
    for (const cost of [50, 2, 2, 2, 2, 2]) fight(cost);
    assert.equal(recentFightCost(zone.id), 2);
    fight(0, 65);
    assert.equal(recentFightCost(zone.id), 2);
    fight(60);
    assert.equal(recentFightCost(zone.id), 13.6);
    fightEnded(zone.id, 10, 60);
    assert.equal(recentFightCost(zone.id), 13.6, 'an end with no beginning says nothing');
});
test('the stamina warning has a number, and 40 of 45 is not a reason to rest', () => {
    const state = {tasks: [true, true, false], armed: true, wielding: true, location: 'Infested field', field: {cleared: 7, total: 15}, hp: 60, maxHp: 60, stamina: 40, maxStamina: 40, weapons: []};
    assert.equal(nextStep(state).how, 'Withdraw at half health, or when stamina falls to 10, and rest. What you cleared stays cleared.');
    const village = {...state, location: 'Village', maxStamina: 45};
    assert.notEqual(nextStep(village).id, 'rest-first');
    assert.match(nextStep({...village, stamina: 30}).line, /^Rest before the next fight\. Stamina 30\/45\.$/);
});
