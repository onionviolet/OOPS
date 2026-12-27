// One brew, made and given in a single act, for packs whose people brew while time passes for them.
// The same herb traits, extraction and doses as the player's pot, as engine ops to apply together.
// What it leaves out: the pot is taken to reach its fire after one slice, and nothing is bottled.
import {herbTable, speciesName} from './brews_herbs.js';
import {FIRES, SLICE, charge, emptyPot, laws, steep, total} from './brews_core.js';
import {actsOn, BREWS} from './brews.js';

const no = (...notes) => ({ok: false, ops: [], notes, effects: {}});
const count = n => Number.isSafeInteger(n) && n > 0;

/**
 * world: anything with `holders` (ids to {place, quantities, properties}).
 * spec: {by, patient, willing, herb: holder of stock:herb, species, units, water: holder, n, fuel: holder,
 *        fire, minutes, chop, measures, table | seed}
 * Returns {ok, ops, effects, measures, minutes, wood, notes}. Apply every op or none: they spend the herb
 * (to compost), the water and the wood, and put the dose's matter acts on the patient.
 */
export function brewFor(world, {by, patient, willing = [], herb, species, units = 3, water, n = 6, fuel, fire = 'simmer', minutes = 60, chop = true, measures = null, table = null, seed = null} = {}) {
    const h = id => world?.holders?.[id], has = (id, name) => h(id)?.quantities?.[name] ?? 0;
    const herbs = table ?? (Number.isSafeInteger(seed) ? herbTable(seed) : null);
    if (!herbs?.[species]) return no('Nobody knows what that herb does.');
    if (!(fire in FIRES) || !count(units) || !count(n) || n > 20 || !count(minutes) || minutes > 1440) return no('That is not a way to brew.');
    if (!h(by) || !h(patient)) return no('Someone is missing.');
    if ([patient, herb, water, fuel].some(id => id && h(id) && h(id).place !== h(by).place && id !== h(by).place)) return no('It is not all in one place.');
    if (by !== patient && !willing.includes(patient)) return no('They have not said yes to drinking it.');
    if (has(herb, 'stock:herb') < units) return no(`There are not ${units} handfuls of herb.`);
    if (has(water, 'stock:water') < n) return no('There is not the water for it.');
    const wood = fire === 'cold' ? 0 : Math.floor(minutes / 20);
    if (wood && has(fuel, 'stock:wood') < wood) return no('There is not the wood for it.');

    const pot = emptyPot(), c = charge(species, units, herbs);
    c.chopped = chop; pot.charges.push(c);
    let left = n, steam = 0;
    for (let t = 0; t < minutes; t += SLICE) {
        const dt = Math.min(SLICE, minutes - t), heat = t && fire !== 'cold' ? FIRES[fire] : 15;
        pot.still = 0;                                   // someone stands and stirs it
        steep(pot, herbs, {heat, water: left, oil: 0, minutes: dt});
        if (heat >= 90) { steam += dt; const gone = Math.min(left, Math.floor(steam / 20)); steam -= gone * 20; left -= gone; }
    }
    const notes = laws(pot, herbs, speciesName).map(x => x.line);
    const taken = Math.min(measures ?? left, left);
    if (!taken || !total(pot.holds)) notes.push('It comes to very little.');
    const effects = Object.fromEntries(Object.entries(pot.holds).map(([e, p]) => [e, left ? Math.floor(p * taken / left) : 0]).filter(x => x[1]));

    const ops = [], source = `${BREWS}:brewed`;
    const add = (holder, quantity, amount) => {
        if (!amount) return;
        if (!(quantity in h(holder).quantities)) ops.push({op: 'carry', holder, quantity});
        ops.push({op: 'add', holder, quantity, amount, source});
    };
    add(herb, 'stock:herb', -units);
    add(herb, 'stock:compost', units);
    add(water, 'stock:water', -n);
    if (wood) add(fuel, 'stock:wood', -wood);
    const dose = actsOn(effects, h(patient), 'drink');
    for (const a of dose.acts) add(patient, a.object, a.verb === 'add' ? a.amount : -a.amount);
    return {ok: true, ops, effects, measures: taken, minutes, wood, notes: [...notes, ...dose.notes]};
}
