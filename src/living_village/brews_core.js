// The arithmetic of a pot: what leaves a herb, what the liquid holds and what heat ruins. No
// world here and no chance, only whole numbers, so the same pot gives the same bottle. Heat,
// water and rot belong to matter; this reads them.
import {EFFECTS, SPECIES, speciesName} from './brews_herbs.js';

export const SLICE = 5;            // minutes between looks at a pot
export const FIRES = Object.freeze({cold: 0, warm: 55, low: 75, simmer: 95, boil: 110});
const FULL = 400;                  // points a measure of liquid will take before it is saturated

/** A new charge of herb in a pot. `left` is what it still has to give, per effect, in points. */
export const charge = (species, units, table) => {
    const left = Object.fromEntries((table[species]?.gives ?? []).map(g => [g.effect, g.strength * units * 100]));
    return {species, units, chopped: false, scorched: false, warmest: 0, had: total(left), left};
};

export const emptyPot = () => ({charges: [], holds: {}, lost: {}, still: 0, char: 0, seen: {}});
const add = (map, key, n) => { if (n) map[key] = (map[key] ?? 0) + n; };
export const total = map => Object.values(map).reduce((a, b) => a + b, 0);

/** One slice of time: `heat` is the pot's temperature, `liquid` {water, oil} in measures. */
export function steep(pot, table, {heat, water, oil, minutes}) {
    const volume = water + oil;
    pot.still += minutes;
    if (volume <= 0) {
        if (heat >= 130) { pot.char += minutes * 10; pot.seen.dry = true; for (const c of pot.charges) c.scorched = true; }
        return;
    }
    if (heat >= 100 && pot.still > 20 && pot.charges.length) { pot.char += minutes * 4; pot.seen.caught = true; }
    let room = volume * FULL - total(pot.holds);
    for (const c of pot.charges) {
        const h = table[c.species];
        if (!h || c.scorched) continue;
        c.warmest = Math.max(c.warmest ?? 0, heat);
        const fits = h.solvent === 'both' || (h.solvent === 'water' ? water > 0 : oil > 0);
        const share = h.solvent === 'both' || h.solvent === 'water' && water >= oil || h.solvent === 'oil' && oil >= water ? 100 : 60;
        for (const g of h.gives) {
            const have = c.left[g.effect] ?? 0;
            if (!have) continue;
            if (!fits) { pot.seen.solvent = c.species; continue; }
            const warmth = heat >= g.lo ? 100 : heat >= g.lo - 30 ? 20 : 3;
            if (warmth < 100) pot.seen.cold = c.species;
            // permille of what is left that comes out this slice; chopping and stirring open the way
            const rate = Math.min(900, Math.floor(minutes * 12 * warmth * share * (c.chopped ? 2 : 1) * (pot.still <= SLICE ? 2 : 1) / 10_000));
            let out = Math.ceil(have * rate / 1000);
            if (out > room) { out = Math.max(0, room); pot.seen.full = true; }
            c.left[g.effect] = have - out; room -= out; add(pot.holds, g.effect, out);
        }
    }
    // Heat above what a virtue bears drives it off, from whatever is already in the liquid.
    for (const c of pot.charges) for (const g of table[c.species]?.gives ?? []) {
        if (heat <= g.hi || !pot.holds[g.effect]) continue;
        const gone = Math.ceil(pot.holds[g.effect] * Math.min(600, (heat - g.hi) * minutes) / 1000);
        pot.holds[g.effect] -= gone; add(pot.lost, g.effect, gone);
    }
    // Two that fight cancel, point for point.
    for (const c of pot.charges) {
        const foe = table[c.species]?.fights;
        if (!foe || !pot.holds[foe]) continue;
        const gone = Math.min(pot.holds[foe], c.units * minutes * 4);
        pot.holds[foe] -= gone; add(pot.lost, foe, gone); pot.seen.fight = {species: c.species, effect: foe};
    }
}

/** What the herb itself tells you when you lift it out: this is how a wrong herb, a weak fire, too much
 *  liquid and a quarrel are told apart. */
export function scrapSigns(pot, table, {water, oil}) {
    const out = [], volume = water + oil, liquidName = oil > water ? 'oil' : 'water';
    let spent = pot.charges.length > 0, units = 0;
    for (const c of pot.charges) {
        const h = table[c.species];
        if (!h) continue;
        const name = `The ${speciesName(c.species)}`, kept = c.had ? Math.floor(total(c.left) * 100 / c.had) : 0;
        const wants = Math.max(0, ...h.gives.filter(g => c.left[g.effect] > 0).map(g => g.lo));
        units += c.units;
        if (kept >= 25) spent = false;
        if (c.scorched) out.push(`${name} comes out black.`);
        else if (volume > 0 && (h.solvent === 'water' && !water || h.solvent === 'oil' && !oil)) out.push(`${name} comes out as it went in, dry inside. The ${liquidName} cannot get into it.`);
        else if (kept < 25) out.push(`${name} comes out limp and pale. It has given all it has.`);
        else if (pot.seen.full) out.push(`${name} still smells strong, but the liquid would take no more.`);
        else if ((c.warmest ?? 0) < wants - 30) out.push(`${name} comes out firm and raw, smelling as strong as before. It wants much more heat.`);
        else if ((c.warmest ?? 0) < wants) out.push(`${name} has softened but kept most of its smell. A hotter fire would draw more.`);
        else out.push(`${name} still has some smell in it. Longer, chopped small or stirred, it would give more.`);
    }
    const strongest = Math.max(0, ...Object.values(pot.holds));
    if (spent && volume > 0 && strongest < 100 * volume)
        out.push(total(pot.holds) >= 250 * units ? 'What came out is thin, drowned in all that liquid. Less liquid, or more herb.' : 'There was never much in it to give.');
    return out;
}

/** A logged step that can be run again. */
export const validStep = x => !!x && (x.do === 'add' ? !!SPECIES[x.species] && Number.isSafeInteger(x.n) && x.n > 0
    : x.do === 'pour' ? (x.liquid === 'water' || x.liquid === 'oil') && Number.isSafeInteger(x.n) && x.n > 0
    : x.do === 'heat' ? x.fire in FIRES : x.do === 'wait' ? Number.isSafeInteger(x.minutes) && x.minutes > 0 : ['chop', 'stir', 'strain', 'wash'].includes(x.do));

// ---------- reading saves ----------
// State from an older or damaged save is read into shape. Saved numbers are kept as written; what is
// missing becomes nothing, never a guess that would make virtue or herb out of air.
const whole = (n, other = 0) => Number.isSafeInteger(n) && n >= 0 ? n : other;
const amounts = map => Object.fromEntries(Object.entries(map && typeof map === 'object' ? map : {}).filter(([e, n]) => EFFECTS[e] && Number.isSafeInteger(n) && n > 0));
const steps = log => (Array.isArray(log) ? log : []).filter(validStep).map(x => ({...x}));

/** `lying(saved charges)` says what herb is really in the pot, [{lot, species, units}]; the saved
 *  charges only say how far each has given itself up, never more than its herb could hold. */
export function normalizePot(saved, clock, lying = null, table = null) {
    if (!saved || typeof saved !== 'object' || !('pot' in saved || 'on' in saved)) return null;
    const p = saved.pot && typeof saved.pot === 'object' ? saved.pot : {}, at = Math.min(whole(saved.at, clock), clock);
    const stored = (Array.isArray(p.charges) ? p.charges : []).filter(c => c && typeof c.lot === 'string');
    const read = ({lot, species, units, left: spare}) => {
        const c = stored.find(x => x.lot === lot) ?? (spare ? {left: spare} : null);
        let left = amounts(c?.left);
        if (table) left = Object.fromEntries(Object.entries(left).map(([e, n]) => [e, Math.min(n, (table[species]?.gives.find(g => g.effect === e)?.strength ?? 0) * units * 100)]));
        return {lot, species, units, chopped: c?.chopped === true, scorched: c?.scorched === true, warmest: whole(c?.warmest), had: whole(c?.had, total(left)), left};
    };
    const order = lot => { const i = stored.findIndex(c => c.lot === lot); return i < 0 ? stored.length : i; };
    const charges = lying ? lying(stored).filter(h => SPECIES[h.species] && h.units > 0).sort((a, b) => order(a.lot) - order(b.lot)).map(read) : [];
    return {...saved, on: saved.on === true, at, due: whole(saved.due, whole(saved.at, -1) < 0 ? clock : at + SLICE), fire: saved.fire in FIRES ? saved.fire : 'cold',
        fuel: typeof saved.fuel === 'string' ? saved.fuel : null, steam: whole(saved.steam), burn: whole(saved.burn), quiet: whole(saved.quiet), log: steps(saved.log),
        pot: {charges, holds: amounts(p.holds), lost: amounts(p.lost), still: whole(p.still), char: whole(p.char), seen: p.seen && typeof p.seen === 'object' ? {...p.seen} : {}}};
}

export function normalizeLabel(saved, clock, liquid) {
    if (!saved || typeof saved !== 'object' || !('holds' in saved || 'volume' in saved)) return null;
    const water = whole(saved.water, liquid.water), oil = whole(saved.oil, liquid.oil);
    const volume = whole(saved.volume) || liquid.water + liquid.oil || water + oil;
    if (!volume) return null;
    // `share` is how much of the brewed liquid is still in there, in thousandths of a measure, and `seen`
    // how much liquid the bottle held when that was last worked out. Water added later is only water.
    const now = liquid.water + liquid.oil;
    return {...level({share: whole(saved.share, Math.min(now, volume) * 1000), seen: whole(saved.seen, now)}, now), holds: amounts(saved.holds), volume, water, oil, made: Math.min(whole(saved.made, clock), clock), murky: saved.murky === true,
        char: whole(saved.char), log: steps(saved.log), by: typeof saved.by === 'string' ? saved.by : null};
}

/** What the liquid shows right now: colour, body, smell, scum. Signs, not names. */
export function potSigns(pot, {water, oil, heat}) {
    const out = [], volume = water + oil, strong = Object.entries(pot.holds).filter(([, n]) => n >= 40 * Math.max(1, volume)).sort((a, b) => b[1] - a[1]);
    if (volume <= 0) out.push(pot.charges.length ? 'The pot is dry and the herb is sticking.' : 'The pot is empty.');
    else if (!strong.length) out.push(total(pot.holds) > 0 ? `The ${oil > water ? 'oil' : 'water'} has barely taken any colour.` : `It looks like plain ${oil > water ? 'oil' : 'water'}.`);
    else {
        const depth = strong[0][1] / volume < 110 ? 'faintly ' : strong[0][1] / volume >= 250 ? 'deeply ' : '';
        out.push(`The liquid is ${depth}${strong.slice(0, 2).map(([e]) => EFFECTS[e].brew).join(' and ')}.`);
        for (const [e] of strong.slice(0, 2)) out.push(`A drop ${EFFECTS[e].sign}.`);
    }
    if (heat >= 100 && volume > 0) out.push('It is rolling and hissing.');
    else if (heat >= 70 && volume > 0) out.push('It steams and shivers.');
    if (pot.seen.full) out.push('A skin has formed. The liquid will take no more.');
    if (pot.seen.solvent) out.push(`The ${pot.seen.solvent.replace(/_/g, ' ')} just sits there, shedding the liquid.`);
    if (pot.char >= 100) out.push('There is a burnt, black smell from the bottom.');
    const gone = Object.entries(pot.lost).filter(([, n]) => n >= 150).sort((a, b) => b[1] - a[1])[0];
    if (gone) out.push(pot.seen.fight?.effect === gone[0] ? 'Grey scum has gathered where the two herbs met.' : 'A good smell filled the room a while ago and has thinned out.');
    return out;
}

/** Why a pot came out poorly, one plain line per law that cost something. */
export function laws(pot, table, name) {
    const out = [], {seen} = pot;
    const say = (law, line) => out.push({law, line});
    if (seen.solvent) say('solvent', `The ${name(seen.solvent)} gives nothing to this liquid. It wants ${table[seen.solvent].solvent}.`);
    if (seen.fight) say('fight', `The ${name(seen.fight.species)} and the ${EFFECTS[seen.fight.effect].name} in the pot undo each other.`);
    if (seen.full) say('full', 'The liquid was full. More herb would have been wasted: use more liquid or a second pot.');
    if (Object.values(pot.lost).some(n => n >= 150) && !seen.fight) say('heat', 'Too hot for part of it. Some virtue went up with the steam.');
    if (seen.cold && total(pot.holds) < 100 * pot.charges.reduce((n, c) => n + c.units, 0)) say('cold', `The ${name(seen.cold)} never got warm enough to let go.`);
    if (seen.dry) say('dry', 'The pot boiled dry and the herb scorched.');
    else if (seen.caught) say('stir', 'It caught on the bottom while nobody stirred.');
    return out;
}

/** How a bottle has aged: percent of its strength left, and whether it has turned. */
export function age(label, clock) {
    const days = Math.floor((clock - label.made) / 1440);
    const oily = label.oil > label.water, per = Math.max(1, label.volume);
    const shelf = (oily ? 40 : 3) + Math.min(30, Math.floor(((label.holds.keep ?? 0) + (label.holds.oil ?? 0)) / (per * 12))) - (label.murky ? 2 : 0) - (label.char >= 100 ? 1 : 0);
    const over = days - Math.max(1, shelf);
    return {days, shelf: Math.max(1, shelf), strength: over <= 0 ? 100 : Math.max(10, 100 - over * 15), sour: over > 2};
}

/** What the bottle's liquid level says about the brew in it. Liquid that went takes its share along. */
export function level({share, seen}, now) {
    return {share: now < seen ? Math.floor(share * now / seen) : share, seen: now};
}
/** Points of each effect in the whole bottle as it stands. */
export const inBottle = label => Object.fromEntries(Object.entries(label.holds).map(([e, points]) => [e, Math.floor(points * label.share / (label.volume * 1000))]));

/** Effects in `measures` of a bottle at this minute, in points. */
export function dose(label, clock, measures) {
    const a = age(label, clock), out = {}, part = label.seen ? Math.min(measures, label.seen) / label.seen : 0;
    for (const [effect, points] of Object.entries(inBottle(label))) {
        const n = Math.floor(points * part * a.strength / 100);
        if (n > 0) out[effect] = n;
    }
    const char = Math.floor((label.char ?? 0) * label.share * part / (label.volume * 1000));
    if (char) out.bite = (out.bite ?? 0) + Math.floor(char / 2);
    return {effects: out, sour: a.sour};
}
