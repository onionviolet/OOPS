// Two players read "about 6 rats" as how many they could survive. Both limits now show together, always in the same order.
import test from 'node:test';
import assert from 'node:assert/strict';
import {enoughText, forecastText, mayCost} from '../src/fight_forecast.js';
import {bindFightOutlook, placeOutlook} from '../src/fight_outlook.js';
import {fightBegan, fightEnded, forgetFightCosts} from '../src/fight_costs.js';
import {placeExits} from '../src/nearby_context_view.js';
import {nextStep} from '../src/first_hour.js';

const say = (tired, hurt, left = 15) => forecastText({groups: Math.min(tired, hurt), limit: tired <= hurt ? 'stamina' : 'health', tired, hurt}, {left, word: 'wolf rat'});
const zone = (killed = 0, more = {}) => ({id: 'Infested field', name: 'Infested field', tags: {combat_zone: true}, enemy_count: 15, enemy_groups_killed: killed, enemies_list: ['Wolf rat'], enemy_group_size: [1, 1], canBeStarted: () => true, ...more});
bindFightOutlook({enemy_templates: {'Wolf rat': {stats: {health: 40, attack: 8, agility: 6, dexterity: 8, intuition: 8, defense: 0, attack_speed: 1, attack_count: 1}}}, enemy_killcount: {}});
const hero = (stamina = 40) => ({getEquipment: () => ({weapon: {}}), getFullStats: () => ({attack_power: 9, attack_points: 20, evasion_points: 10, attack_speed: 1, crit_rate: .05, crit_multiplier: 1.3,
    stamina, max_stamina: 400, stamina_efficiency: 1, health: 60, max_health: 60, agility: 8, intuition: 8, defense: 0})});
const road = (to, outlook) => placeExits({id: 'Village', connected_locations: [{location: to}]}, {}, {Village: {[to.id]: 15}}, {}, outlook)[0].role;

test('stamina and health are both named, stamina first whichever ends sooner', () => {
    assert.equal(say(6.6, 3.5).line, 'You’ll run out of stamina after about 6 wolf rats. Half your health may go after about 3.');
    assert.equal(say(3.2, 7).line, 'You’ll run out of stamina after about 3 wolf rats. Half your health may go after about 7.');
    assert.equal(say(6.6, 3.5).short, 'Out of stamina after about 6 wolf rats, and half your health may go after 3');
    assert.equal(say(1.7, 1.4).line, 'Your stamina and half your health will be gone after about 1 wolf rat.');
});
test('a limit that will not be reached is called fine, so the line never switches without a word', () => {
    assert.equal(say(20, 3.5).line, 'Half your health may go after about 3 wolf rats. Your stamina should last.');
    assert.equal(say(4.4, 30).line, 'You’ll run out of stamina after about 4 wolf rats. Your health should hold.');
    assert.equal(say(Infinity, 3.5).line, 'Half your health may go after about 3 wolf rats. Your stamina should last.', 'as after bread');
});
test('before your first fight there the health number the game works out shows as well, and decides nothing', () => {
    forgetFightCosts();
    const first = placeOutlook(hero(), zone());
    assert.equal(first.forecast.limit, 'stamina');
    assert.equal(first.forecast.hurt, Infinity, 'the guide still waits for your own fights');
    assert.ok(first.forecast.mayHurt > 0 && Number.isFinite(first.forecast.mayHurt));
    assert.match(first.warning.line, /out of stamina after about \d+ wolf rats?\. Half your health may go/);
    fightBegan('Infested field', 60, 60); fightEnded('Infested field', 55, 60);
    assert.equal(placeOutlook(hero(), zone()).forecast.mayHurt, 6, 'then your own fights take over');
    forgetFightCosts();
});
test('a road that is not safe always says why', () => {
    assert.equal(enoughText({groups: 6, tired: 6, hurt: 7, mayHurt: 7}, {left: 4, word: 'wolf rat'}), '4 wolf rats left, and you should last long enough');
    assert.equal(enoughText({groups: 6, tired: 6, hurt: Infinity, mayHurt: 3.5}, {left: 4, word: 'wolf rat'}), '4 wolf rats left, and half your health may go after 3');
    assert.equal(enoughText({groups: 6, tired: 6, hurt: 7, mayHurt: 7}, {left: 1, word: 'wolf rat'}), '1 wolf rat left, and you should last long enough');
    const near = zone(11), at = to => placeOutlook(hero(400), to);
    forgetFightCosts(); for (let i = 0; i < 3; i++) { fightBegan('Infested field', 60, 60); fightEnded('Infested field', 56, 60); }
    assert.equal(at(near).warning, null);
    assert.equal(road(near, at), '15 min away · Not safe: 4 wolf rats left, and you should last long enough');
    const dark = zone(0, {id: 'Cellar', name: 'Cellar'});
    assert.equal(road(dark, at), '15 min away · Not safe: you don’t know yet what is in there');
    forgetFightCosts();
});
test('choosing a weapon shows both limits, luck, when to leave, and what bread does', () => {
    const state = {tasks: [true, true, false], weapons: [{name: 'battle hammer', groups: 6.6, health: 3.5, speed: .8}, {name: 'dagger', groups: 1.8, health: 1.4, speed: 1.3}]};
    assert.match(nextStep(state).how, /^The battle hammer is slow to swing but kills in the fewest swings: about 6 rats before you're out of stamina, and about 3 before half your health may go\. The others: dagger 1 and 1\. Luck can make it sooner, so leave at half health\. Talk with/);
    assert.match(nextStep({...state, meal: 'Stale bread'}).how, /Stale bread makes your stamina last longer\./);
    const go = nextStep({tasks: [true, true, false], armed: true, wielding: true, location: 'Village', field: {cleared: 0, total: 15, warning: say(6.6, 3.5)}});
    const spent = nextStep({tasks: [true, true, false], armed: true, wielding: true, location: 'Village', field: {cleared: 0, total: 15, warning: say(.2, 9)}});
    assert.match(spent.how, /too tired to win a fight there now\. Withdraw at half health and rest here\./);
    assert.match(go.how, /may go after about 3\. Luck can make it sooner, so withdraw at half health and rest here\. What you cleared stays cleared\./);
});
test('after bread the guide still says what the field may cost in health', () => {
    forgetFightCosts();
    const field = placeOutlook(hero(4000), zone());
    assert.equal(field.warning, null, 'stamina lasts, so the bread step is over');
    const how = nextStep({tasks: [true, true, false], armed: true, wielding: true, location: 'Village', field}).how;
    assert.match(how, /^Half your health may go after about \d+ wolf rats?\. Your stamina should last\. Luck can make it sooner, so withdraw at half health/);
    assert.equal(mayCost({groups: 20, tired: 20, hurt: 7, mayHurt: 7}, {left: 4, word: 'wolf rat'}), null, 'and nothing when health should hold as well');
});
