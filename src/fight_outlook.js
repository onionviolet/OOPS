// The fight estimate for real places and the real character. Reads only; the arithmetic is in fight_forecast.js.
import {LEAVE_AT, enoughText, fightForecast, foesWord, forecastText, leaveAdvice, mayCost} from './fight_forecast.js';
import {pressureTemplate, zonePressure} from './zone_pressure.js';
import {recentFightCost} from './fight_costs.js';

// main.js supplies the enemy tables, so this file joins no import cycle.
let enemy_templates = {}, enemy_killcount = {};
export function bindFightOutlook(tables) { ({enemy_templates, enemy_killcount} = tables); }

// Old Hesk describes these rats before anyone goes, so the first visit is not a guess.
const TOLD_OF = new Set(['Infested field']);

// `swing` is the stance's stamina cost a blow. `trade` prices the same fighter with another weapon in hand: {weapon, quality}.
export function fighterFrom(character, {swing = 1, trade = null} = {}) {
    const s = character.getFullStats(), held = character.getEquipment().weapon;
    const fighter = {power: s.attack_power, attackPoints: s.attack_points, evasionPoints: s.evasion_points, speed: s.attack_speed, critRate: s.crit_rate, critMultiplier: s.crit_multiplier,
        stamina: s.stamina, maxStamina: s.max_stamina, swingCost: swing / (s.stamina_efficiency || 1), staminaRegen: (s.stamina_regeneration_flat || 0) + (s.max_stamina * (s.stamina_regeneration_percent || 0)) / 100,
        health: s.health, maxHealth: s.max_health, stats: s};
    if (!trade || held) return fighter;
    const mods = trade.weapon.getStats?.(trade.quality) || {};
    return {...fighter, power: s.strength / 10 * trade.weapon.getAttack(trade.quality) * character.getLevelableComponent().stats.total_multiplier.attack_power,
        speed: s.attack_speed * (mods.attack_speed?.multiplier ?? 1), critRate: s.crit_rate + (mods.crit_rate?.flat ?? 0)};
}

export function foesAt(zone) {
    const groups = zone.enemy_groups_list?.length ? zone.enemy_groups_list.map(g => g.enemies) : null, names = groups ? groups.flat() : zone.enemies_list || [];
    const size = groups ? names.length / groups.length : ((zone.enemy_group_size?.[0] ?? 1) + (zone.enemy_group_size?.[1] ?? 1)) / 2;
    const pressure = zonePressure(zone), known = names.filter(name => enemy_templates[name]);
    return {names: known, stats: known.map(name => ({...pressureTemplate(enemy_templates[name], pressure).stats, counterTrait: enemy_templates[name].counterTrait})), groupSize: Math.max(1, size)};
}
const cleared = zone => zone.enemy_groups_killed % zone.enemy_count;
// Only what the character could know: a place they were told about, or foes they have already put down.
const knows = (zone, names) => TOLD_OF.has(zone.id) || names.length > 0 && names.every(name => enemy_killcount[name] > 0);

// The foes a character has been told about but not yet beaten, with the open place each one is in.
export function toldFoes(zones) {
    return zones.filter(zone => zone && TOLD_OF.has(zone.id) && zone.isUnlocked() && !zone.isFinished())
        .flatMap(zone => [...new Set(foesAt(zone).names)].filter(name => !(enemy_killcount[name] > 0)).map(name => ({name, place: zone.name})));
}

// How long health lasts is read off the fights already fought here. Before the first one only stamina decides anything;
// `mayHurt` is for the words, and gives the drawn number until your own fights replace it.
function fromOwnFights(drawn, hero, cost) {
    const spare = hero.health - hero.maxHealth * LEAVE_AT, hurt = spare <= 0 ? 0 : cost > 0 ? spare / cost : Infinity;
    return {groups: Math.min(drawn.tired, hurt), limit: drawn.tired <= hurt ? 'stamina' : 'health', tired: drawn.tired, hurt, mayHurt: cost === null ? drawn.hurt : hurt};
}

// {forecast, warning, enough, may, cleared, total, word} for a place, or null where nobody could say yet.
export function placeOutlook(character, zone, {swing = 1, trade = null, rested = false} = {}) {
    if (!zone?.tags?.combat_zone || !zone.enemy_count) return null;
    const {names, stats, groupSize} = foesAt(zone);
    if (!names.length || !knows(zone, names)) return null;
    const now = fighterFrom(character, {swing, trade}), hero = rested ? {...now, stamina: now.maxStamina, health: now.maxHealth} : now;
    const drawn = fightForecast(hero, stats, {groupSize}), forecast = trade || !drawn ? drawn : fromOwnFights(drawn, hero, recentFightCost(zone.id));
    const word = groupSize === 1 ? foesWord(names) : 'fight';
    const left = zone.enemy_count - cleared(zone), warning = forecastText(forecast, {left, word});
    return {forecast, warning, enough: warning || !forecast ? '' : enoughText(forecast, {left, word}), may: warning || !forecast ? null : mayCost(forecast, {left, word}), cleared: cleared(zone), total: zone.enemy_count, word};
}

// Said once on the way out, so a second visit reads as going on and not as starting over.
export function leftLine(zone) {
    if (!zone?.tags?.combat_zone || !zone.enemy_count || !cleared(zone)) return '';
    return `${zone.name}: ${cleared(zone)} of ${zone.enemy_count} cleared. They stay cleared while you rest.`;
}

// The line for a fight already underway in a place that is cleared group by group.
export function fightLeaveLine(character, zone, {swing = 1} = {}) {
    if (!zone?.tags?.combat_zone || !zone.enemy_count) return '';
    const {stats, groupSize} = foesAt(zone);
    // getStaminaMultiplier gives half, plus what Persistence has earned back.
    const tiredShare = 0.5 + (character.getLevelableComponent().getTotalLevelBonus('Persistence') || 0);
    return leaveAdvice(fighterFrom(character, {swing}), stats, {groupSize, left: zone.enemy_count - cleared(zone), total: zone.enemy_count, tiredShare});
}
