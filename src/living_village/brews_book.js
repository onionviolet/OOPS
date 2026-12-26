// What a brewer believes. A notebook is only claims: it may be wrong, it can be told to
// someone else, and a recipe in it can be run again without doing each step by hand.
import {applyWorldOps} from '../world_substrate.js';
import {EFFECTS, SPECIES, speciesName, substitutes} from './brews_herbs.js';
import {SLICE, validStep} from './brews_core.js';
import {BREWS, finish, labelOf, start, step, tableOf} from './brews.js';

const no = (world, ...notes) => ({world, ok: false, seen: [], notes});
const yes = (world, seen = [], notes = [], more = {}) => ({world, ok: true, seen, notes, ...more});
const state = (world, id) => world.holders[id]?.state?.[BREWS] ?? {};

/** Any saved or hand-made notebook, made safe to read. Numbers are kept as written. */
export function normalizeBook(book) {
    const out = {herbs: {}, recipes: {}};
    for (const [sp, row] of Object.entries(book?.herbs ?? {})) if (SPECIES[sp]) {
        const does = {};
        for (const [e, how] of Object.entries(row?.does ?? {})) if (EFFECTS[e] && typeof how === 'string') does[e] = how;
        out.herbs[sp] = {does};
    }
    for (const [name, r] of Object.entries(book?.recipes ?? {})) if (r && Array.isArray(r.log))
        out.recipes[name] = {log: r.log.filter(validStep).map(x => ({...x})), for: typeof r.for === 'string' ? r.for : '', from: typeof r.from === 'string' ? r.from : 'your own pot'};
    return out;
}

export const bookOf = (world, who) => normalizeBook(state(world, who).book);
const keep = (rules, world, who, book) => applyWorldOps(rules, world, [{op: 'state', holder: who, pack: BREWS, value: {...state(world, who), book}}], 'brew');

/** Note that a herb does something. `how` is 'seen', or who said so. A claim can be wrong. */
export function believe(rules, world, who, species, effect, how = 'seen') {
    if (!world.holders[who] || !SPECIES[species] || !EFFECTS[effect]) return no(world, 'That is not something you can write down.');
    const book = bookOf(world, who);
    (book.herbs[species] ??= {does: {}}).does[effect] = how;
    return yes(keep(rules, world, who, book), [`You note: ${speciesName(species)} for ${EFFECTS[effect].name}.`]);
}

/** Try a pinch of a herb (from its basket) or a drop of a brew on a scrap. Spends what it tries. */
export function sample(rules, world, who, from) {
    const h = world.holders[from];
    if (!world.holders[who] || !h) return no(world, 'There is nothing to try.');
    const table = tableOf(world), seen = [];
    let w = world, found = [], species = h.refs?.herb;
    if (species) {
        if (!(h.quantities['stock:herb'] >= 1)) return no(world, 'The basket is empty.');
        w = applyWorldOps(rules, w, [{op: 'add', holder: from, quantity: 'stock:herb', amount: -1, source: `${BREWS}:tasted`}], 'brew');
        // A chewed pinch is warm, not boiled: only what lets go gently shows.
        found = (table[species]?.gives ?? []).filter(g => g.lo <= 55 && table[species].solvent !== 'oil').map(g => g.effect);
        seen.push(`You chew a pinch of ${speciesName(species)}.`);
        for (const e of found) seen.push(`It ${EFFECTS[e].sign}.`);
        if (!found.length) seen.push('It tastes of very little. Whatever is in it wants heat, or something other than spit, to come out.');
    } else {
        const label = labelOf(world, from);
        if (!label || !(h.quantities['stock:water'] + (h.quantities['stock:oil'] ?? 0) >= 1)) return no(world, 'There is nothing left to try.');
        const name = h.quantities['stock:water'] >= 1 ? 'stock:water' : 'stock:oil';
        w = applyWorldOps(rules, w, [{op: 'add', holder: from, quantity: name, amount: -1, source: `${BREWS}:tried`}], 'brew');
        const ranked = Object.entries(label.holds).filter(([, n]) => n >= 10 * label.volume).sort((a, b) => b[1] - a[1]);
        found = ranked.filter(([, n]) => n >= 40 * label.volume).map(([e]) => e);
        for (const e of found) seen.push(`On a scrap of cloth and a leaf, ${EFFECTS[e].proof}.`);
        for (const [e, n] of ranked) if (n < 40 * label.volume) seen.push(`Very faintly, if you wait for it: ${EFFECTS[e].proof}.`);
        if (!found.length) seen.push('On a scrap of cloth it dries and leaves no mark at all.');
        const added = label.log.filter(x => x.do === 'add').map(x => x.species);
        species = new Set(added).size === 1 ? added[0] : null; // only a single-herb brew teaches anything about a herb
    }
    if (species) for (const e of found) w = believe(rules, w, who, species, e).world;
    return yes(w, seen, [], {found});
}

/** Write down what was done in `pot` (or what a bottle came from) under a name. */
export function recipe(rules, world, who, name, from, purpose = '') {
    const raw = state(world, from).log, log = Array.isArray(raw) ? raw.filter(validStep) : null;
    if (!world.holders[who] || typeof name !== 'string' || !name) return no(world, 'Give the recipe a name.');
    if (!log?.some(x => x.do === 'add')) return no(world, 'No herb went into that. There is nothing to write down.');
    const book = bookOf(world, who);
    book.recipes[name] = {log: log.map(x => ({...x})), for: purpose, from: 'your own pot'};
    return yes(keep(rules, world, who, book), [`You write down how to make ${name}.`]);
}

/** Tell someone a recipe, and what you believe about its herbs. Mistakes travel too. */
export function teach(rules, world, from, to, name) {
    const mine = bookOf(world, from), r = mine.recipes[name];
    if (!world.holders[to]) return no(world, 'There is nobody there to teach.');
    if (!r) return no(world, 'You do not know a recipe by that name.');
    const theirs = bookOf(world, to);
    theirs.recipes[name] = {...r, from};
    for (const x of r.log) if (x.species && mine.herbs[x.species]) {
        const row = theirs.herbs[x.species] ??= {does: {}};
        for (const e of Object.keys(mine.herbs[x.species].does)) row.does[e] ??= from;
    }
    return yes(keep(rules, world, to, theirs), [`You walk them through ${name}.`]);
}

/** What a run of logged steps takes: the amounts, hours and fuel a price is worked out from.
 *  `rinse` is the water and `minutes` includes the time to rinse a hot pot between batches. */
export function recipeNeeds(log, batches = 1) {
    const out = {herbs: {}, water: 0, oil: 0, wood: 0, minutes: 0, rinse: 2 * (batches - 1), holds: 0, batches};
    let fire = 'cold', burn = 0, liquid = 0;
    for (const x of log) {
        if (x.do === 'add') out.herbs[x.species] = (out.herbs[x.species] ?? 0) + x.n * batches;
        if (x.do === 'pour') { out[x.liquid] += x.n * batches; liquid += x.n; }
        if (x.do === 'heat') fire = x.fire;
        if (x.do === 'wait') { out.minutes += x.minutes * batches; if (fire !== 'cold') burn += x.minutes; }
    }
    out.wood = Math.floor(burn / 20) * batches;
    out.minutes += 5 * (batches - 1);
    out.holds = liquid;
    return out;
}
/** For someone deciding whether to brew it, buy it or do without. No price: that is for whoever trades. */
export function needs(world, who, name, batches = 1) {
    const r = bookOf(world, who).recipes[name];
    return r ? recipeNeeds(r.log, batches) : null;
}

/** Another herb this brewer believes can stand in, with what it costs. */
export function standIns(world, who, species, effect) {
    const believed = bookOf(world, who).herbs;
    return substitutes(tableOf(world), species, effect).filter(x => believed[x.species]?.does[effect]);
}

/** Make it again from the written steps. All the stores are checked before anything is spent.
 *  `sources` {species: basket id}, `swap` {species: {species, ratio}} in percent. */
export function repeat(rules, world, who, name, {pot, bottle, sources = {}, water, oil, fuel, swap = {}, batches = 1} = {}, {advance} = {}) {
    const r = bookOf(world, who).recipes[name];
    if (!r) return no(world, 'You do not know a recipe by that name.');
    if (!Number.isSafeInteger(batches) || batches < 1 || batches > 12) return no(world, 'Make between 1 and 12 batches.');
    if (!world.holders[pot]) return no(world, 'You need a pot.');
    const amount = x => swap[x.species] ? Math.ceil(x.n * swap[x.species].ratio / 100) : x.n;
    const sp = x => swap[x.species]?.species ?? x.species;
    const log = r.log.map(x => x.do === 'add' ? {...x, species: sp(x), n: amount(x)} : x);
    const want = recipeNeeds(log, batches);
    const has = (id, n) => world.holders[id]?.quantities?.[n] ?? 0, short = [];
    for (const [species, n] of Object.entries(want.herbs)) if (has(sources[species], 'stock:herb') < n)
        short.push(`You need ${n} handfuls of ${speciesName(species)} and have ${has(sources[species], 'stock:herb')}.`);
    if (has(water, 'stock:water') < want.water) short.push(`You need ${want.water} of water.`);
    if (has(oil, 'stock:oil') < want.oil) short.push(`You need ${want.oil} of oil.`);
    if (has(fuel, 'stock:wood') < want.wood) short.push(`You need ${want.wood} of wood.`);
    if (short.length) return no(world, ...short, 'Nothing has been used.');
    let w = world;
    const made = [], notes = [];
    const run = result => { if (!result.ok) return result; w = result.world; return null; };
    for (let i = 1; i <= batches; i++) {
        const id = batches === 1 ? bottle : `${bottle}.${i}`;
        let failed = run(start(rules, w, {pot, by: who}));
        if (failed) return {...failed, world: w, bottles: made};
        failed = run(step(rules, w, pot, {do: 'wash'}));
        if (failed) return {...failed, world: w, bottles: made};
        // A warm pot would draw harder and boil off more, so it is rinsed, or left to cool if water is short.
        const warm = () => (w.holders[pot].quantities.temperature ?? 0) > 30;
        if (warm()) {
            const spare = has(water, 'stock:water') - want.water / batches * (batches - i + 1);
            if (spare >= 2 && advance) failed = run(step(rules, w, pot, {do: 'rinse', from: water}, {advance}));
            else for (let t = 0; advance && !failed && warm() && t < 144; t++) failed = run(step(rules, w, pot, {do: 'wait', minutes: 10}, {advance}));
            if (failed) return {...failed, world: w, bottles: made};
        }
        // The rinsing and cooling are not part of the recipe: the written steps start from here.
        w = applyWorldOps(rules, w, [{op: 'state', holder: pot, pack: BREWS, value: {...w.holders[pot].state[BREWS], log: [], at: w.clock, due: w.clock + SLICE}}], 'brew');
        for (const x of log) {
            if (x.do === 'wash') continue;
            const action = x.do === 'add' ? {...x, from: sources[x.species]} : x.do === 'pour' ? {...x, from: x.liquid === 'oil' ? oil : water}
                : x.do === 'heat' ? {...x, fuel} : x;
            failed = run(step(rules, w, pot, action, {advance}));
            if (failed) return {...failed, world: w, bottles: made};
        }
        const out = finish(rules, w, pot, {bottle: id});
        if (!out.ok) return {...out, world: w, bottles: made};
        w = out.world; made.push(id); notes.push(...out.notes);
    }
    return yes(w, [`You make ${name}${batches > 1 ? ` ${batches} times over` : ''} without having to think about it.`], [...new Set(notes)], {bottles: made});
}
