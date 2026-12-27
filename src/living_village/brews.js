// Brews (v.brews): herbs, a pot, a fire and a bottle. A brew never decides what happens to a
// target. It carries amounts, and using it lowers those amounts onto the acts matter already
// understands, so a fence, a wound, a seedling and a sack of flour answer in their own ways.
// Every herb is spent once, everything lives in the world (so a save is the whole truth), and a
// pot on the fire settles the same in one jump as in many steps.
//
// HOST USE. Compose with createBrewPack() beside createMatterPack({residues: BREW_RESIDUES}) and put
// brewRecord(seed, place) in the world once. Every act returns {world, ok, seen, notes} and never
// throws on a bad request.
import {applyWorldOps} from '../world_substrate.js';
import {applyEffect} from '../world_effects.js';
import {describe, lot, weigh, whyHeld, HELD} from './matter.js';
import {KINDS} from './vocabulary.js';
import {EFFECTS, herbTable, rawSigns, readTable, speciesName} from './brews_herbs.js';
import {FIRES, SLICE, age, charge, dose, emptyPot, inBottle, laws, level, normalizeLabel, normalizePot, potSigns, scrapSigns, steep, total} from './brews_core.js';

export const BREWS = 'v.brews';
/** Extra traces matter must know: astringent keeping slows rot and, in quantity, harms what lives. */
export const BREW_RESIDUES = Object.freeze({tannin: Object.freeze({keeps: 15, harms: 15})});
const RECORD = 'v.herbs';
const QUIET = 360; // minutes a pot off the fire and cold goes on being watched
const CRUST = 8; // percent of what is in the liquid that stays on a pot nobody washed

/** The one record of this world's herbs. Its numbers are saved, so later tuning changes new worlds only. */
export const brewRecord = (seed, place) => ({id: RECORD, kind: 'thing', place, tags: ['v.record'], quantities: {}, properties: {},
    state: {[BREWS]: {seed, table: herbTable(seed)}}});
export const tableOf = world => readTable(world?.holders?.[RECORD]?.state?.[BREWS]);
/** A basket of one herb, as a world holder. */
export const herbLot = (id, species, units, place, more = {}) => {
    const held = lot(id, 'herb', {herb: units}, place, {called: speciesName(species), ...more});
    return {...held, refs: {...held.refs, herb: species}};
};

const stateOf = (world, id) => world.holders[id]?.state?.[BREWS] ?? null;
/** What a herb that has been in a pot still has in it, for `units` of its handfuls; null for a fresh one. */
function steeped(saved, units) {
    const s = saved?.steeped;
    if (!s || !Number.isSafeInteger(s.units) || s.units < 1) return null;
    return Object.fromEntries(Object.entries(s.left ?? {}).filter(([, n]) => Number.isSafeInteger(n) && n > 0).map(([e, n]) => [e, Math.floor(n * Math.min(units, s.units) / s.units)]));
}
const potOf = (world, id) => normalizePot(stateOf(world, id), world.clock, stored => Object.values(world.holders)
    .filter(h => h.properties.contained_by === id && h.refs?.herb).map(h => ({lot: h.id, species: h.refs.herb, units: h.quantities['stock:herb'] ?? 0,
        left: stored.some(c => c.lot === h.id) ? null : steeped(h.state[BREWS], h.quantities['stock:herb'] ?? 0)})), tableOf(world));
export const labelOf = (world, id) => world.holders[id] ? normalizeLabel(stateOf(world, id), world.clock, liquid(world, id)) : null;
const qty = (world, id, name) => world.holders[id]?.quantities?.[name] ?? 0;
const nameOf = (world, id) => world.holders[id]?.refs?.called ?? world.holders[id]?.properties?.material ?? id;
const save = (rules, world, id, value) => applyWorldOps(rules, world, [{op: 'state', holder: id, pack: BREWS, value}], 'brew');
const carry = (rules, world, id, name) => name in world.holders[id].quantities ? world
    : applyWorldOps(rules, world, [{op: 'carry', holder: id, quantity: name}], 'brew');
const no = (world, ...notes) => ({world, ok: false, seen: [], notes});
const yes = (world, seen = [], notes = [], more = {}) => ({world, ok: true, seen, notes, ...more});
const count = n => Number.isSafeInteger(n) && n > 0;
const move = (rules, world, from, to, name, amount) =>
    applyEffect(rules, carry(rules, world, to, name), {verb: 'move', object: name, amount, target: {shape: 'holder', id: from}, to, by: 'brew'}, 'brew').world;
const spend = (rules, world, id, name, amount, how) =>
    applyWorldOps(rules, world, [{op: 'add', holder: id, quantity: name, amount: -amount, source: `${BREWS}:${how}`}], 'brew');
const liquid = (world, id) => ({water: qty(world, id, 'stock:water'), oil: qty(world, id, 'stock:oil')});

// ---------- the pot on the fire ----------

export function createBrewPack() {
    const tending = h => h?.state?.[BREWS]?.on === true;
    return {
        id: BREWS, revision: 0, reads: ['temperature', 'stock'], writes: ['stock'], publishes: [KINDS.heat_released],
        laws: [{
            // A bottle's brew follows its liquid. It costs nothing until the level moves.
            id: 'level', appliesTo: h => h?.state?.[BREWS]?.volume > 0,
            decide(view, id) {
                const saved = view.state(id), now = (view.has(id, 'stock:water') ? view.amount(id, 'stock:water') : 0) + (view.has(id, 'stock:oil') ? view.amount(id, 'stock:oil') : 0);
                const label = normalizeLabel(saved, view.clock, {water: now, oil: 0});
                return label && (label.share !== saved.share || label.seen !== saved.seen) ? [{op: 'state', holder: id, value: {...saved, share: label.share, seen: label.seen}}] : [];
            },
        }, {
            id: 'tend', appliesTo: tending,
            horizon: (view, id) => Math.max(1, normalizePot(view.state(id), view.clock).due - view.clock),
            decide(view, id) {
                const table = readTable(view.state(RECORD));
                // A law cannot see a basket's label, so it keeps the saved kind and checks the herb is still there.
                const s = normalizePot(view.state(id), view.clock, stored => stored.filter(c => view.holder(c.lot) && view.property(c.lot, 'contained_by') === id && view.has(c.lot, 'stock:herb'))
                    .map(c => ({lot: c.lot, species: c.species, units: view.amount(c.lot, 'stock:herb')})), table);
                if (!s?.on || view.clock < s.due) return [];
                const ops = [], minutes = view.clock - s.at, heat = view.amount(id, 'temperature');
                const water = view.has(id, 'stock:water') ? view.amount(id, 'stock:water') : 0;
                const oil = view.has(id, 'stock:oil') ? view.amount(id, 'stock:oil') : 0;
                steep(s.pot, table, {heat, water, oil, minutes});
                if (heat >= 90 && water > 0) {
                    s.steam = (s.steam ?? 0) + minutes;
                    const gone = Math.min(water, Math.floor(s.steam / 20));
                    if (gone) { s.steam -= gone * 20; ops.push({op: 'add', holder: id, quantity: 'stock:water', amount: -gone, source: `${BREWS}:steam`}); }
                }
                const want = FIRES[s.fire] ?? 0;
                if (want) {
                    s.burn = (s.burn ?? 0) + minutes;
                    const logs = Math.floor(s.burn / 20), have = s.fuel && view.has(s.fuel, 'stock:wood') ? view.amount(s.fuel, 'stock:wood') : 0;
                    const used = Math.min(logs, have);
                    if (used) ops.push({op: 'add', holder: s.fuel, quantity: 'stock:wood', amount: -used, source: `${BREWS}:hearth`});
                    s.burn -= used * 20;
                    if (logs > used) { s.fire = 'cold'; s.pot.seen.out = true; }
                    else if (heat < want) {
                        const mass = (view.property(id, 'bulk') ?? 0) + water + oil;
                        ops.push({op: 'publish', kind: KINDS.heat_released, place: view.placeOf(id), detail: {target: id, reach: 'through', amount: Math.ceil((want - heat) * (mass + 2 * water) / 10)}});
                    }
                }
                s.at = view.clock; s.due = view.clock + SLICE;
                // What a herb has given stays given, wherever it goes next.
                for (const c of s.pot.charges) ops.push({op: 'state', holder: c.lot, value: {steeped: {left: {...c.left}, units: c.units}}});
                // Off the fire and cold, a pot steeps a few hours more and then is left alone.
                s.quiet = s.fire === 'cold' && heat < 40 ? s.quiet + minutes : 0;
                if (s.quiet >= (s.pot.charges.length && water + oil ? QUIET : SLICE)) s.on = false;
                ops.push({op: 'state', holder: id, value: s});
                return ops;
            },
        }],
    };
}

/** Advance the whole world; the pot tends itself inside it. */
const pass = (rules, world, minutes, advance) => advance(rules, world, world.clock + minutes).world;

export function start(rules, world, {pot, by = null} = {}) {
    const h = world.holders[pot];
    if (!h) return no(world, 'There is no pot by that name.');
    if (!h.properties.holds) return no(world, `The ${nameOf(world, pot)} will not hold liquid.`);
    if (!world.holders[RECORD]) return no(world, 'Nobody has said what grows in this world yet.');
    const prior = potOf(world, pot), pot0 = prior?.pot ?? emptyPot(), old = prior?.log ?? [];
    const again = prior && !prior.finished;
    const crusted = prior?.finished && total(pot0.holds) > 0;
    // A pot already going is left exactly as it is: starting it twice gets nothing and loses nothing.
    if (again && prior.on) return yes(save(rules, world, pot, {...prior, by: by ?? prior.by}), [], ['It is already going.']);
    const value = {on: true, at: world.clock, due: world.clock + SLICE, fire: 'cold', fuel: prior?.fuel ?? null, by,
        steam: prior?.steam ?? 0, burn: prior?.burn ?? 0, quiet: 0,
        pot: again ? pot0 : {...emptyPot(), holds: pot0.holds, charges: pot0.charges}, log: again ? old : []};
    return yes(save(rules, world, pot, value), crusted ? ['The pot still smells of what was in it last.'] : [],
        again && pot0.charges.length ? ['You take up where the pot was left.'] : []);
}

/** One thing done at the pot. {do: 'pour'|'add'|'chop'|'stir'|'heat'|'wait'|'strain'|'wash', ...} */
export function step(rules, world, pot, action = {}, {advance} = {}) {
    const s = potOf(world, pot);
    if (!s) return no(world, 'Nothing is started in that pot.');
    let w = world;
    const log = entry => { s.log.push(entry); };
    // Doing anything at a pot that had gone quiet wakes it.
    if (['pour', 'add', 'chop', 'stir', 'heat'].includes(action.do) && !s.on && !s.finished) { s.on = true; s.at = world.clock; s.due = world.clock + SLICE; s.quiet = 0; }
    const done = (seen = [], notes = []) => yes(save(rules, w, pot, s), seen, notes);
    switch (action.do) {
    case 'pour': {
        const liquidName = action.liquid === 'oil' ? 'stock:oil' : 'stock:water', {from, n} = action;
        if (!count(n)) return no(world, 'Pour how much? Give a whole number of measures.');
        if (!world.holders[from] || qty(world, from, liquidName) < n) return no(world, `There is not that much ${liquidName.slice(6)} there.`);
        const {water, oil} = liquid(world, pot);
        if (water + oil + n > world.holders[pot].properties.holds) return no(world, 'It will not all go in the pot.');
        w = move(rules, w, from, pot, liquidName, n);
        log({do: 'pour', liquid: liquidName.slice(6), n});
        return done([`You pour ${n} of ${liquidName.slice(6)} into the pot.`]);
    }
    case 'add': {
        const {from, n, chop} = action, source = world.holders[from];
        if (!count(n)) return no(world, 'Add how much? Give a whole number of handfuls.');
        if (!source?.refs?.herb) return no(world, 'That is not a herb you can put in a pot.');
        if (qty(world, from, 'stock:herb') < n) return no(world, `Only ${qty(world, from, 'stock:herb')} handfuls of ${speciesName(source.refs.herb)} are left.`);
        const species = source.refs.herb, id = `${pot}.h${world.seq}.${s.pot.charges.length + 1}`;
        w = applyWorldOps(rules, w, [{op: 'holder_add', value: herbLot(id, species, 0, w.holders[pot].place, {in: pot})}], 'brew');
        w = move(rules, w, from, id, 'stock:herb', n);
        const c = charge(species, n, tableOf(w));
        c.lot = id; c.chopped = chop === true;
        // A herb that has been in a pot before brings only what it has left.
        const stock = qty(world, from, 'stock:herb'), rest = steeped(stateOf(world, from), n);
        if (rest) {
            c.left = rest;
            const old = steeped(stateOf(world, from), stock);
            w = save(rules, w, from, {steeped: {left: Object.fromEntries(Object.entries(old).map(([e, v]) => [e, Math.max(0, v - (rest[e] ?? 0))])), units: stock - n}});
        }
        w = save(rules, w, id, {steeped: {left: {...c.left}, units: n}});
        s.pot.charges.push(c); s.pot.still = 0;
        log({do: 'add', species, n, chop: chop === true});
        return done([`In go ${n} ${n === 1 ? 'handful' : 'handfuls'} of ${speciesName(species)}${chop ? ', chopped' : ''}.`, ...rawSigns(tableOf(w), species).slice(1)]);
    }
    case 'chop':
        if (!s.pot.charges.length) return no(world, 'There is nothing in the pot to chop.');
        for (const c of s.pot.charges) c.chopped = true;
        log({do: 'chop'});
        return done(['You break everything up small with the knife.']);
    case 'stir':
        s.pot.still = 0; log({do: 'stir'});
        return done(['You stir from the bottom.']);
    case 'heat': {
        const {fire, fuel = s.fuel} = action;
        if (!(fire in FIRES)) return no(world, `The fire can be ${Object.keys(FIRES).join(', ')}.`);
        if (fire !== 'cold' && !qty(world, fuel, 'stock:wood')) return no(world, 'There is no wood to hand.');
        s.fire = fire; s.fuel = fuel; s.burn = s.burn ?? 0; log({do: 'heat', fire});
        return done([fire === 'cold' ? 'You take the pot off the fire.' : `You set it on a ${fire} fire.`]);
    }
    case 'wait': {
        const {minutes} = action;
        if (!count(minutes) || minutes > 20160) return no(world, 'Wait how long? Give minutes, up to two weeks.');
        if (!advance) return no(world, 'Time does not pass here.');
        w = pass(rules, w, minutes, advance);
        const now = stateOf(w, pot);
        log({do: 'wait', minutes});
        now.log = s.log;
        const out = now.pot.seen.out; delete now.pot.seen.out;
        return yes(save(rules, w, pot, now), potSigns(now.pot, {...liquid(w, pot), heat: qty(w, pot, 'temperature')}), out ? ['The wood ran out and the fire died.'] : []);
    }
    case 'strain': {
        if (!s.pot.charges.length) return no(world, 'There is nothing in the pot to strain out.');
        for (const c of s.pot.charges) {
            const n = qty(w, c.lot, 'stock:herb');
            if (n) w = applyEffect(rules, carry(rules, w, c.lot, 'stock:compost'), {verb: 'transform', object: 'stock:herb', into: 'stock:compost', amount: n, target: {shape: 'holder', id: c.lot}, by: 'brew'}, 'brew').world;
            w = applyEffect(rules, w, {verb: 'transform', object: 'property:contained_by', value: null, target: {shape: 'holder', id: c.lot}, by: 'brew'}, 'brew').world;
        }
        const told = scrapSigns(s.pot, tableOf(world), liquid(world, pot));
        s.pot.charges = []; s.strained = true; log({do: 'strain'});
        return done(['You lift the herb out. It will do for the garden bed.', ...told]);
    }
    case 'rinse': {
        const {from} = action, {water, oil} = liquid(world, pot);
        if (water + oil) return no(world, 'Empty the pot before you rinse it.');
        if (qty(world, from, 'stock:water') < 2) return no(world, 'There is not enough water to rinse it.');
        if (!advance) return no(world, 'Time does not pass here.');
        w = move(rules, w, from, pot, 'stock:water', 2);
        const air = qty(w, w.holders[pot].place, 'temperature'), over = qty(w, pot, 'temperature') - air;
        if (over > 0) w = applyEffect(rules, w, {verb: 'remove', object: 'heat:through', amount: Math.ceil(over * ((w.holders[pot].properties.bulk ?? 0) + 6) / 10), target: {shape: 'holder', id: pot}, by: 'brew'}, 'brew').world;
        w = spend(rules, w, pot, 'stock:water', 2, 'rinse');
        w = pass(rules, w, 5, advance);
        return done(['You slosh cold water round it and throw it out.']);
    }
    case 'wash': {
        const {water, oil} = liquid(world, pot);
        if (water) w = spend(rules, w, pot, 'stock:water', water, 'poured');
        if (oil) w = spend(rules, w, pot, 'stock:oil', oil, 'poured');
        for (const c of s.pot.charges) w = applyEffect(rules, w, {verb: 'transform', object: 'property:contained_by', value: null, target: {shape: 'holder', id: c.lot}, by: 'brew'}, 'brew').world;
        s.pot = emptyPot(); log({do: 'wash'});
        return done(['You tip it out and scour the pot clean.'], s.strained ? [] : ['The herb in it is set aside, soaked through.']);
    }
    default: return no(world, 'You do not know how to do that at a pot.');
    }
}

/** Stop part way. The liquid and herb stay where they are and can be taken up again. */
export function cancel(rules, world, pot) {
    const s = potOf(world, pot);
    if (!s) return no(world, 'Nothing is started in that pot.');
    s.on = false; s.fire = 'cold';
    const {water, oil} = liquid(world, pot);
    return yes(save(rules, world, pot, s), potSigns(s.pot, {water, oil, heat: qty(world, pot, 'temperature')}),
        [`You leave it. The pot keeps ${water + oil} of liquid and whatever is in it.`]);
}

/** Pour off into a bottle. `bottle` is a new id; at most `holds` measures go in. */
export function finish(rules, world, pot, {bottle, holds = 20} = {}) {
    const s = potOf(world, pot);
    if (!s || s.finished) return no(world, 'There is no brew in that pot to bottle.');
    if (typeof bottle !== 'string' || world.holders[bottle]) return no(world, 'Name a fresh bottle for it.');
    const {water, oil} = liquid(world, pot), volume = water + oil;
    if (!volume) return no(world, 'The pot holds no liquid. Nothing to bottle, though the dregs remain.');
    const takeWater = Math.min(water, holds), takeOil = Math.min(oil, holds - takeWater), taken = takeWater + takeOil;
    const share = n => Math.floor(n * taken / volume);
    let w = applyWorldOps(rules, world, [{op: 'holder_add', value: lot(bottle, 'glass', {bulk: 1}, world.holders[pot].place, {holds, sealed: true, called: 'bottle'})}], 'brew');
    if (takeWater) w = move(rules, w, pot, bottle, 'stock:water', takeWater);
    if (takeOil) w = move(rules, w, pot, bottle, 'stock:oil', takeOil);
    const held = {}, rest = {};
    for (const [e, points] of Object.entries(s.pot.holds)) {
        const crust = Math.floor(points * CRUST / 100);
        held[e] = share(points - crust);
        rest[e] = points - held[e];
    }
    const murky = s.pot.charges.length > 0;
    const label = {holds: held, share: taken * 1000, seen: taken, volume: taken, water: takeWater, oil: takeOil, made: world.clock, murky, char: share(s.pot.char), log: s.log.map(x => ({...x})), by: s.by};
    w = save(rules, w, bottle, label);
    s.pot.holds = rest; s.on = false; s.fire = 'cold'; s.finished = true;
    const notes = laws(s.pot, tableOf(w), speciesName).map(x => x.line);
    if (!total(held)) notes.push('Little came across. It will still do to wet something or feed a bed.');
    return yes(save(rules, w, pot, s), look(w, bottle).seen, notes, {bottle});
}

// ---------- looking ----------

export function look(world, id) {
    const h = world.holders[id];
    if (!h) return no(world, 'You see nothing by that name.');
    const s = potOf(world, id), label = s ? null : labelOf(world, id);
    if (s) {
        const signs = potSigns(s.pot, {...liquid(world, id), heat: qty(world, id, 'temperature')});
        return yes(world, s.finished && total(s.pot.holds) ? [...signs, 'A crust of the last brew clings inside.'] : signs);
    }
    if (label) {
        const left = qty(world, id, 'stock:water') + qty(world, id, 'stock:oil'), a = age(label, world.clock);
        const top = Object.entries(inBottle(label)).filter(([, n]) => n >= 40 * Math.max(1, left)).sort((x, y) => y[1] - x[1]);
        const out = [`${left} ${left === 1 ? 'measure' : 'measures'} of ${top.length ? top.slice(0, 2).map(([e]) => EFFECTS[e].brew).join(' and ') : label.oil > label.water ? 'plain oil' : 'thin, plain water'}${label.murky ? ', cloudy with scraps' : ', clear of scraps'}.`];
        if (label.char >= 100) out.push('There is a burnt edge to the smell.');
        if (a.sour) out.push('It has turned. The smell is sharp and wrong.');
        else if (a.strength < 100) out.push('The smell has gone flat.');
        else if (a.days > 0) out.push(`It has stood ${a.days} ${a.days === 1 ? 'day' : 'days'}.`);
        return yes(world, left ? out : ['The bottle is empty.']);
    }
    if (h.refs?.herb) return yes(world, [`${qty(world, id, 'stock:herb')} handfuls of ${speciesName(h.refs.herb)}.`, ...rawSigns(tableOf(world), h.refs.herb),
        ...(stateOf(world, id)?.steeped ? ['They have been in a pot already.'] : [])]);
    return no(world, 'There is nothing to make out there.');
}

// ---------- using ----------

export const WAYS = Object.freeze({
    // wet: how the liquid lands; `alive`: needs something living to take it
    drink: {wet: null, alive: true, said: 'drinks'},
    paint: {wet: 'film', alive: false, said: 'paints'},
    pour: {wet: 'humidity', alive: false, said: 'pours'},
    water: {wet: 'humidity', alive: false, said: 'waters'},
});
// One row per effect: the matter act it is, and how many points make a unit of it on a thing of this weight.
const ACTS = Object.freeze({
    keep: [{verb: 'add', object: 'residue:tannin', per: W => W, cap: 30, needs: 'residue:mould', none: 'There is nothing there that can rot.'}],
    mend: [{verb: 'add', object: 'vitality', per: () => 20, needs: 'vitality', none: 'There is nothing living there to mend.'}],
    bite: [{verb: 'remove', object: 'vitality', per: () => 60}, {verb: 'remove', object: 'residue:mould', per: W => Math.ceil(W / 2), needs: 'residue:mould'}],
    bind: [{verb: 'add', object: 'condition', per: W => W * 2, needs: 'condition'}],
    // Warmth and cold are degrees of the thing, so a dose means the same on a cup and a cauldron. Painted
    // warmth stays in the skin, where a strong coat blisters.
    warm: [{verb: 'add', object: 'heat:through', needs: 'heat:through', degrees: points => Math.min(10, Math.floor(points / 100))}],
    cool: [{verb: 'remove', object: 'heat:through', needs: 'heat:through', degrees: points => Math.min(10, Math.floor(points / 100))}],
    quicken: [{verb: 'add', object: 'growth', per: W => 30 + W * 6, cap: 60, needs: 'growth', none: 'Nothing rooted there to hurry along.'}],
    oil: [{verb: 'add', object: 'residue:oil', per: W => W, cap: 30, carry: true, needs: 'temperature'}],
});

/** Take `n` measures out of a bottle: the brew in them goes too. */
export function draw(rules, world, bottle, n, how) {
    const label = labelOf(world, bottle), water = Math.min(n, qty(world, bottle, 'stock:water'));
    let w = world;
    if (water) w = spend(rules, w, bottle, 'stock:water', water, how);
    if (n > water) w = spend(rules, w, bottle, 'stock:oil', n - water, how);
    const now = qty(w, bottle, 'stock:water') + qty(w, bottle, 'stock:oil');
    return save(rules, w, bottle, {...stateOf(w, bottle), ...level(label, now)});
}

/** The matter acts a dose comes to on one holder, and what to say about the ones it cannot do. */
export function actsOn(effects, h, way = 'pour') {
    const W = weigh(h), acts = [], notes = [];
    let strong = false;
    for (const [effect, points] of Object.entries(effects)) for (const row of ACTS[effect]) {
        if (row.needs && !(row.needs in h.quantities)) { if (row.none) notes.push(row.none); continue; }
        let object = row.object, amount;
        if (row.degrees) {
            const heavy = Math.ceil(W * (100 + 2 * (h.quantities.humidity ?? 0)) / 100) + 2 * (h.quantities['stock:water'] ?? 0);
            const skin = effect === 'warm' && way === 'paint', degrees = skin ? Math.min(90, Math.floor(points / 40)) : row.degrees(points);
            if (skin) object = 'heat:surface';
            // There is only so much warmth in a dose, however big the thing is.
            amount = Math.min(Math.ceil(degrees * heavy / (skin ? 100 : 10)), Math.floor(points / 8));
            // Cold put into someone already chilled does them harm.
            if (effect === 'cool' && degrees && h.properties.alive === true && !h.properties.rooted && h.quantities.temperature < 34) {
                acts.push({verb: 'remove', object: 'vitality', amount: degrees});
                notes.push('They were cold already. This goes right through them.');
            }
        } else amount = Math.min(row.cap ?? 1000, Math.floor(points / row.per(W)));
        // Mending restores what was lost and goes no further than whole.
        if (object === 'vitality' && row.verb === 'add') amount = Math.min(amount, Math.max(0, (h.properties.hale ?? 100) - h.quantities.vitality));
        if (!amount) continue;
        strong = true;
        acts.push({verb: row.verb, object, amount});
    }
    if (!strong && total(effects)) notes.push('Spread that thin, it does little. Use more, or boil it down stronger.');
    if (!total(effects)) notes.push('There is nothing in it but the liquid.');
    return {acts, notes};
}

const person = h => h?.kind === 'body' && !h.properties.rooted;
/** "Ann", "the sack": people go by their names. */
const the = (world, id) => person(world.holders[id]) && /^[A-Z]/.test(nameOf(world, id)) ? nameOf(world, id) : `the ${nameOf(world, id)}`;
const The = (world, id) => the(world, id).replace(/^t/, 'T');
const whereIs = (world, id, n = 0) => {
    const h = world.holders[id], box = h?.properties.contained_by;
    return !h ? null : h.kind === 'place' ? id : box && world.holders[box] && n < 6 ? whereIs(world, box, n + 1) : h.place;
};

/** Use `measures` of a bottle on a holder. What comes of it is matter's business. `by` is who does it: they,
 *  the bottle and the target must be in one place, and anything done to another person needs their yes
 *  (their id in `willing`). A bottle someone carries (contained_by them) goes where they go. */
export function use(rules, world, bottle, target, way = 'pour', measures = 1, {by = null, willing = []} = {}) {
    const label = labelOf(world, bottle), how = WAYS[way], h = world.holders[target];
    if (!label) return no(world, 'That is not a brew.');
    if (!h) return no(world, 'There is nothing there to use it on.');
    if (!how) return no(world, `You can ${Object.keys(WAYS).join(', ')} it.`);
    if (!count(measures)) return no(world, 'How many measures? Give a whole number.');
    const have = qty(world, bottle, 'stock:water') + qty(world, bottle, 'stock:oil');
    if (have < measures) return no(world, `Only ${have} measures are left.`);
    if (how.alive && h.properties.alive !== true) return no(world, `${The(world, target)} cannot drink. Paint or pour it.`);
    if (by !== null && !world.holders[by]) return no(world, 'Nobody is there to do it.');
    const here = whereIs(world, target);
    if (whereIs(world, bottle) !== here || by !== null && whereIs(world, by) !== here) return no(world, `${The(world, target)} is not here with you and the bottle.`);
    if (person(h)) {
        if (by === null) return no(world, 'Someone has to hand it to them.');
        if (by !== target && !willing.includes(target)) return no(world, `${The(world, target)} has not said yes to that.`);
    }
    const {effects, sour} = dose(label, world.clock, measures), W = weigh(h);
    const water = Math.min(measures, qty(world, bottle, 'stock:water'));
    let w = draw(rules, world, bottle, measures, 'used');
    const {acts, notes} = actsOn(effects, h, way);
    for (const act of acts) if (act.object.startsWith('residue:') && act.verb === 'add') w = carry(rules, w, target, act.object);
    // A measure of water is a measure of water: what will not make a whole percent is kept for the next.
    if (how.wet && water && how.wet in h.quantities) {
        const kept = stateOf(w, target)?.wet ?? 0, hundredths = water * 100 + (Number.isSafeInteger(kept) && kept > 0 ? kept : 0), amount = Math.floor(hundredths / W);
        w = save(rules, w, target, {...stateOf(w, target), wet: hundredths - amount * W});
        if (amount) acts.unshift({verb: 'add', object: how.wet, amount});
    }
    // A turned brew upsets a stomach and seeds food with its own rot.
    if (sour && how.alive) acts.push({verb: 'remove', object: 'vitality', amount: measures * 3});
    else if (sour && h.properties.alive !== true && 'residue:mould' in h.quantities) acts.push({verb: 'add', object: 'residue:mould', amount: Math.min(30, Math.ceil(measures * 200 / W))});
    const before = w.holders[target], seq = w.seq;
    const already = way !== 'drink' && water && h.properties.alive !== true && 'residue:mould' in h.quantities && (h.quantities.humidity ?? 0) >= 25;
    for (const act of acts) w = applyEffect(rules, w, {...act, target: {shape: 'holder', id: target}, by: bottle}, `${BREWS}:${way}`).world;
    w = save(rules, w, target, {...(stateOf(w, target) ?? {}), dosed: {from: bottle, at: w.clock, measures}});
    const seen = [], line = describe(before, w.holders[target]);
    if (line) seen.push(line);
    for (const row of w.chain) if (row.seq > seq && row.kind === HELD && row.detail.holder === target) { const why = whyHeld(row.detail, nameOf(w, target)); if (why) seen.push(why); }
    const gained = name => (w.holders[target].quantities[name] ?? 0) - (before.quantities[name] ?? 0);
    if (gained('residue:tannin') > 0) seen.push(`${The(w, target)} is stained brown where it touched.`);
    if (gained('residue:oil') > 0) seen.push(`${The(w, target)} takes on a dull shine.`);
    if (gained('vitality') > 0) seen.push('The colour comes back a little.');
    if (gained('vitality') < 0) seen.push('It stings. Too much of this would hurt.');
    if (gained('temperature') >= 3) seen.push(`${The(w, target)} is warmer for it.`);
    if (gained('temperature') <= -3) seen.push(`${The(w, target)} is cooler for it.`);
    if (gained('growth') > 0) seen.push(`${The(w, target)} stretches while you watch.`);
    if (gained('residue:mould') < 0) seen.push('The grey spots shrink back.');
    if (already) seen.push(`It goes on wet, and ${the(w, target)} has too much wet already.`);
    if (!seen.length) seen.push('Nothing you can see yet.');
    return yes(w, seen, [...new Set(notes)]);
}
