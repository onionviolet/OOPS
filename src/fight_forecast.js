// How far a fighter gets in a fighting place before it is time to leave, from the same hit, damage and
// stamina rules combat uses. Averages only: no draw is taken and nothing is stored. Callers decide who may see it.
import {get_hit_chance, mitigateCombatDamageFromStats} from './combat_math.js';
import {quoteCounterTrait} from './enemy_traits.js';

// Below this share of health the guide says rest, so a visit is over there too.
export const LEAVE_AT = 0.5;

const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;
// Combat rolls each blow between 0.8 and 1.2 of the attack. Five points along it carry the damage floor correctly.
const ROLLS = [0.84, 0.92, 1, 1.08, 1.16];
const blow = (power, stats) => mean(ROLLS.map(roll => mitigateCombatDamageFromStats([Math.round(10 * power * roll) / 10], stats)));

// What a foe's own trait does to a blow, by the side that owns it: before armor (on_strike) or after (on_connectedstrike).
const traitShare = (foe, owner, hook, opponent) => foe.counterTrait?.owner === owner && foe.counterTrait.hook === hook ? quoteCounterTrait(foe.counterTrait, opponent) : 1;
const bite = (foe, hero) => blow(foe.attack * traitShare(foe, 'attacker', 'on_strike', hero.stats), hero.stats) * traitShare(foe, 'attacker', 'on_connectedstrike', hero.stats)
    * (1 + (foe.crit_rate ?? 0.05) * ((foe.crit_multiplier ?? 1.3) - 1));
// A foe's blow is dodged on agility and intuition alone, as combat rolls it.
const dodge = hero => hero.stats.agility > 0 ? hero.stats.agility * Math.sqrt(hero.stats.intuition ?? 1) : hero.evasionPoints;

// hero: {power, attackPoints, evasionPoints, speed, critRate, critMultiplier, stamina, swingCost, staminaRegen (a second), health, maxHealth, stats}
// foes: the stats of each kind met there; groupSize: how many come at once on average.
export function fightForecast(hero, foes, {groupSize = 1, leaveAt = LEAVE_AT} = {}) {
    if (!hero || !foes?.length || !(hero.maxHealth > 0)) return null;
    const swings = mean(foes.map(foe => {
        const hit = get_hit_chance(hero.attackPoints, foe.agility * Math.sqrt(foe.intuition ?? 1));
        const crit = 1 + (hero.critRate || 0) * ((hero.critMultiplier || 1) - 1);
        const landed = Math.max(0.01, blow(hero.power * crit * traitShare(foe, 'defender', 'on_strike', hero.stats), foe));
        return (foe.health + landed / 2) / (Math.max(0.01, hit) * landed); // the last blow lands on what is left, so half of it is spare
    })) * groupSize;
    const hurtPerSecond = mean(foes.map(foe =>
        get_hit_chance((foe.dexterity || 0) * Math.sqrt(foe.intuition ?? 1), dodge(hero)) * bite(foe, hero) * (foe.attack_speed || 1) * (foe.attack_count || 1))) * (groupSize + 1) / 2;
    const spent = hero.swingCost - (hero.staminaRegen || 0) / hero.speed; // food gives some back between swings
    const tired = spent > 0 ? hero.stamina / spent / swings : Infinity;
    const spare = Math.max(0, hero.health - hero.maxHealth * leaveAt);
    const hurt = hurtPerSecond > 0 ? spare / (hurtPerSecond * swings / hero.speed) : Infinity;
    return {groups: Math.min(tired, hurt), limit: tired <= hurt ? 'stamina' : 'health', tired, hurt};
}

// One plain word for everything met there: the ending their names share ("Starving wolf rat", "Wolf rat").
export function foesWord(names) {
    const words = (names || []).map(name => String(name).toLowerCase().split(' '));
    const shared = [];
    for (let i = 1; words.length && words.every(w => w.length >= i && w.at(-i) === words[0].at(-i)); i++) shared.unshift(words[0].at(-i));
    const word = shared.join(' ');
    return word && !/(f|s|x|z|ch|sh|y)$/.test(word) ? word : 'fight';
}

// Rounded down: the average hides the bad visits, and a warning that comes late is no warning.
export const groupsWord = groups => groups < 0.5 ? 0 : Math.max(1, Math.floor(groups));

// The warning in the player's words. '' when one visit is likely enough, so the caller keeps its own line.
export function forecastText(forecast, {left, word = 'fight'} = {}) {
    if (!forecast || forecast.groups >= left) return null;
    const n = groupsWord(forecast.groups), many = `${n} ${word}${n === 1 ? '' : 's'}`;
    if (n < 1) return {short: 'Rest first', line: forecast.limit === 'stamina' ? 'You are too tired to win a fight there now.' : 'You are too hurt to fight there now.'};
    // Too close to call: both run low together, so name both.
    const both = Math.max(forecast.tired, forecast.hurt) < 1.25 * Math.min(forecast.tired, forecast.hurt);
    if (both) return {short: `Worn out after about ${many}`, line: `Your stamina and half your health will be gone after about ${many}.`};
    return forecast.limit === 'stamina'
        ? {short: `Out of stamina after about ${many}`, line: `You’ll run out of stamina after about ${many}.`}
        : {short: `Half your health gone after about ${many}`, line: `You’ll lose half your health after about ${many}.`};
}

// What a fight costs once stamina is gone: the same half that getStaminaMultiplier applies to attack and speed.
const TIRED_SHARE = 0.5;
const LOW_STAMINA = 0.25;
const FAINT_NEAR = 0.3;
// A sentence for a fight that will not be won from here, while there is still time to walk away. '' otherwise.
export function leaveAdvice(hero, foes, {groupSize = 1, left, total, tiredShare = TIRED_SHARE} = {}) {
    if (!hero || !foes?.length) return '';
    const hurt = hero.health < hero.maxHealth * LEAVE_AT, tired = hero.stamina < hero.maxStamina * LOW_STAMINA;
    if (!hurt && !tired) return '';
    // Down to no health at all: first at full strength, then the health that is left at the tired pace.
    const strong = fightForecast(hero, foes, {groupSize, leaveAt: 0});
    if (strong.limit === 'health' ? strong.hurt >= left : strong.tired >= left) return '';
    if (strong.limit === 'stamina') {
        const spent = fightForecast({...hero, power: hero.power * tiredShare, speed: hero.speed * tiredShare}, foes, {groupSize, leaveAt: 0});
        if (strong.tired + spent.hurt * (1 - strong.tired / strong.hurt) >= left) return '';
    }
    const out = hero.stamina < 1, half = tiredShare === 0.5 ? 'half as hard and half as fast' : 'weaker and slower';
    // Health leads once half is gone: it is what ends the fight, so a stamina line may not stand in front of it.
    const health = `Health ${Math.ceil(hero.health)}/${Math.round(hero.maxHealth)}`, faint = hero.health < hero.maxHealth * FAINT_NEAR ? ' At 0 you pass out.' : '';
    const why = hurt ? `${health}${tired ? out ? ', and out of stamina' : ', and tiring' : ''}.${faint || ` ${left} fight${left === 1 ? '' : 's'} left here.`}`
        : out ? `Out of stamina. You hit ${half}.` : `Stamina ${Math.floor(hero.stamina)}/${Math.round(hero.maxStamina)}. At 0 you hit ${half}.`;
    const kept = total - left;
    return `${why} Withdraw and rest.${kept > 0 ? ` Your ${kept} of ${total} stay cleared.` : ''}`;
}
