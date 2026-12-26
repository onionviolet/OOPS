// What grows, and what it gives up. Every world draws each herb's habits from its own seed inside
// its family's habits: bark tends to act like bark, but this world's bark must be learned.
// Traits are generated once and saved with the world, so retuning a family never changes a save.
import {address, drawU32} from '../gen_kit.js';

/** What a brew can carry. `sign` is what a careful nose and tongue get; `proof` what a drop does to a scrap. */
export const EFFECTS = Object.freeze({
    keep: {name: 'keeping', sign: 'puckers the mouth dry', proof: 'the cloth goes tea brown and stiffens', brew: 'tea brown'},
    mend: {name: 'mending', sign: 'is slippery and tastes green', proof: 'a torn leaf closes its edge a little', brew: 'cloudy green'},
    bite: {name: 'biting', sign: 'stings the back of the nose', proof: 'the leaf blackens at the edge', brew: 'sharp yellow'},
    cool: {name: 'cooling', sign: 'leaves a cold line down the throat', proof: 'the wet cloth feels colder than the room', brew: 'pale'},
    warm: {name: 'warming', sign: 'tingles and warms the lips', proof: 'the wet cloth steams faintly on your palm', brew: 'ruddy'},
    quicken: {name: 'quickening', sign: 'is faintly sweet, like new shoots', proof: 'a soaked bean on the sill splits early', brew: 'honey'},
    bind: {name: 'binding', sign: 'clings to the teeth', proof: 'the cloth edges stick together as they dry', brew: 'thick and ropy'},
    oil: {name: 'greasing', sign: 'leaves a film on the lips', proof: 'water beads on the cloth instead of soaking', brew: 'greasy'},
});

// Per family: what it tends to give (weights), the heat it usually wants, and how long it keeps fresh.
const FAMILIES = Object.freeze({
    bark: {gives: {keep: 7, mend: 2, bite: 1}, lo: 80, hi: 110, days: 30, smell: 'dry and woody'},
    leaf: {gives: {mend: 3, bite: 3, cool: 3, quicken: 1}, lo: 45, hi: 80, days: 5, smell: 'green and sharp'},
    root: {gives: {mend: 4, warm: 3, quicken: 2, keep: 1}, lo: 70, hi: 100, days: 20, smell: 'earthy'},
    flower: {gives: {cool: 4, mend: 3, quicken: 2, warm: 1}, lo: 20, hi: 60, days: 4, smell: 'sweet and thin'},
    gum: {gives: {bind: 6, oil: 3, keep: 1}, lo: 70, hi: 120, days: 90, smell: 'like a split log'},
    seed: {gives: {bind: 4, quicken: 3, oil: 3}, lo: 55, hi: 100, days: 60, smell: 'faint and nutty'},
    fungus: {gives: {bite: 5, keep: 4, mend: 1}, lo: 80, hi: 110, days: 8, smell: 'damp and musty'},
});

export const SPECIES = Object.freeze({
    willow_bark: ['bark', 'willow bark'], oak_bark: ['bark', 'oak bark'], birch_bark: ['bark', 'birch bark'],
    mint: ['leaf', 'mint'], nettle: ['leaf', 'nettle'], plantain: ['leaf', 'plantain'],
    comfrey: ['root', 'comfrey root'], burdock: ['root', 'burdock root'],
    chamomile: ['flower', 'chamomile'], yarrow: ['flower', 'yarrow'],
    pine_gum: ['gum', 'pine gum'], flax_seed: ['seed', 'flax seed'], shelf_fungus: ['fungus', 'shelf fungus'],
});
export const speciesName = id => SPECIES[id]?.[1] ?? 'something unnamed';

/** A whole-number draw, the same every time for the same seed and address. */
const roll = (seed, n, ...parts) => drawU32(seed, address('brews', ...parts)) % n;
function pick(seed, weights, ...parts) {
    const rows = Object.entries(weights), total = rows.reduce((n, [, w]) => n + w, 0);
    let at = roll(seed, total, ...parts);
    for (const [name, w] of rows) { if (at < w) return name; at -= w; }
    return rows[0][0];
}

/** {species: {gives: [{effect, strength, lo, hi}], solvent, fights, days}} for one world. */
export function herbTable(seed) {
    const table = {};
    for (const [id, [family]] of Object.entries(SPECIES)) {
        const f = FAMILIES[family], gives = [];
        const first = pick(seed, f.gives, id, 'first'), second = pick(seed, f.gives, id, 'second');
        for (const [i, effect] of (second === first ? [first] : [first, second]).entries()) {
            const shift = (roll(seed, 5, id, 'heat', i) - 2) * 5;
            gives.push({effect, strength: i ? 1 + roll(seed, 3, id, 'weak') : 4 + roll(seed, 6, id, 'strong'), lo: f.lo + shift, hi: f.hi + shift});
        }
        const solvent = gives[0].effect === 'oil' || family === 'gum' ? 'oil' : family === 'seed' || roll(seed, 6, id, 'both') === 0 ? 'both' : 'water';
        const fights = roll(seed, 4, id, 'fights') === 0 ? ['keep', 'mend', 'bite', 'cool'].filter(e => !gives.some(g => g.effect === e))[roll(seed, 2, id, 'foe')] : null;
        table[id] = {family, gives, solvent, fights, days: f.days};
    }
    return table;
}

const sound = row => !!row && Array.isArray(row.gives) && row.gives.every(g => EFFECTS[g?.effect] && [g.strength, g.lo, g.hi].every(Number.isSafeInteger))
    && ['water', 'oil', 'both'].includes(row.solvent) && Number.isSafeInteger(row.days);
const drawn = new Map();
/** A saved record read safely: sound rows keep their own numbers; a herb the save never had is drawn from its seed. */
export function readTable(record) {
    const saved = record?.table ?? {}, seed = record?.seed;
    const out = {};
    for (const id of Object.keys(SPECIES)) {
        if (sound(saved[id])) { out[id] = saved[id]; continue; }
        if (!Number.isSafeInteger(seed)) continue;
        if (!drawn.has(seed)) { if (drawn.size > 50) drawn.clear(); drawn.set(seed, herbTable(seed)); }
        out[id] = drawn.get(seed)[id];
    }
    return out;
}

/** What anyone notices handling a herb raw: its family shows, its virtue mostly does not. */
export function rawSigns(table, id) {
    const h = table?.[id];
    if (!h) return ['You do not know this plant at all.'];
    const out = [`The ${speciesName(id)} smells ${FAMILIES[h.family]?.smell ?? 'of nothing much'}.`];
    if (h.solvent === 'oil') out.push('A drop of water rolls straight off it.');
    return out;
}

/** Others that give the same virtue, weakest cost first, each with its price in plain words. */
export function substitutes(table, species, effect) {
    const of = id => table[id]?.gives.find(g => g.effect === effect);
    const want = of(species);
    if (!want) return [];
    return Object.keys(table).filter(id => id !== species && of(id)).map(id => {
        const g = of(id), ratio = Math.ceil(want.strength * 100 / g.strength), costs = [];
        if (ratio > 100) costs.push(`needs ${ratio >= 200 ? Math.ceil(ratio / 100) + ' times' : 'about half as much again'} the amount`);
        if (table[id].solvent !== table[species].solvent && table[id].solvent !== 'both') costs.push(`only gives it up to ${table[id].solvent}`);
        if (Math.abs(g.lo - want.lo) >= 10) costs.push(g.lo > want.lo ? 'wants more heat' : 'wants less heat');
        if (table[id].days < table[species].days) costs.push('will not keep as long in the basket');
        if (table[id].fights) costs.push(`spoils any ${EFFECTS[table[id].fights].name} it meets`);
        return {species: id, ratio, costs};
    }).sort((a, b) => a.ratio - b.ratio || a.costs.length - b.costs.length || (a.species < b.species ? -1 : 1));
}
