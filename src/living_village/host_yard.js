// The player's own yard as things a pair of hands can work on, and the hands themselves (spells_book.js). Data and wiring only:
// what heat, water or salt does to any of it is matter's business.
import {createMatterPack, embody, ground, lot} from './matter.js';
import {createSpells} from './spells_book.js';
import {PARTS} from './spells.js';
import {brewFor} from './brews_port.js';
import {herbTable} from './brews_herbs.js';
import {BREWS} from './brews.js';
import {brewPort, spellPort} from './plans.js';
import {composeSubstrate, createWorld} from '../world_substrate.js';
import {stock} from './vocabulary.js';

/** One switch for the whole of it. While it is off the pack is not in the world at all, so no save carries it; a life that began
 *  without it is given its yard and hands on the first load after it is on. Tests may set the variable to 0. */
export const MAGIC_OPEN = globalThis.process?.env?.VILLAGE_MAGIC !== '0';
/** What a few neighbours can do with their hands, and how somebody who has never heard of such a thing would come to ask. */
export const KNOWS = {
    dunstan: {heat: 'how his hands know when the oven is ready', other: 'how he carries it from the oven to the dough', stop: 'how he knows when to leave off'},
    hesk: {water: 'how he tells what will dry before the rain', here: 'what the air has to do with it'},
    red: {wear: 'how they feel a crack in the wheel before it shows', skin: 'how they work on only the outside of a thing'},
    harl: {hurt: 'what she does with her hands when her leg is bad', when: 'how she leaves something to wait for her'},
};
export const hands = createSpells();
// ---- what a few neighbours can do for themselves ----
// The same workings and pot the player has, weighed beside their ordinary ways. The herbs are each life's own, so the one
// thing lent to the brew is which world it is brewing in (the host says, every time the Village is run).
let herbSeed = 0;
export const brewingIn = seed => { herbSeed = seed >>> 0; };
export const MEANS = MAGIC_OPEN ? [spellPort(hands), brewPort({slice: BREWS, brewFor: (world, spec) => brewFor(world, {...spec, seed: herbSeed})})] : [];
const WORKINGS = {hesk: ['water', 'dry', 'here'], red: ['wear', 'whole', 'other'], harl: ['hurt', 'well', 'me']};
let minds = null;
/** What each of them already knows how to do, learned the way anybody learns it. */
function workings() {
    if (minds) return minds;
    const rules = composeSubstrate({packs: [createMatterPack({goods: ['stool']}), hands.pack]});
    return minds = Object.fromEntries(Object.entries(WORKINGS).map(([id, [what, stop, into]]) => {
        let world = createWorld(rules, {clock: 0, holders: [ground('p'), embody({id, kind: 'body', place: 'p', tags: []}, 'body')]});
        world = hands.begin(rules, world, id, {parts: Object.keys(KNOWS[id]).filter(p => Object.hasOwn(PARTS, p))}).world;
        const taught = hands.learn(rules, world, id, {steps: [{do: 'take', what, from: 'it', stop}, {do: 'put', into}]});
        return [id, (taught.ok ? taught.world : world).holders[id].state[hands.pack.id]];
    }));
}
/** Give the scene's people their crafts, and Harl a recipe for a bad leg with what it takes to make it once or twice. */
export function skilled(holders, seed) {
    if (!MAGIC_OPEN) return holders;
    const table = herbTable(seed >>> 0), herb = Object.keys(table).find(id => table[id].gives.some(g => g.effect === 'mend'));
    const leg = herb && {book: {herbs: {}, recipes: {'leg wash': {for: 'well', from: 'her mother', log: [{do: 'add', species: herb, n: 2}, {do: 'pour', liquid: 'water', n: 6}, {do: 'heat', fire: 'low'}, {do: 'wait', minutes: 60}]}}}};
    return holders.map(h => {
        if (h.id === 'h.harl' && leg) return {...h, quantities: {...h.quantities, [stock('herb')]: 4, [stock('wood')]: (h.quantities[stock('wood')] ?? 0) + 6, [stock('water')]: 12}};
        const arts = {...(workings()[h.id] ? {[hands.pack.id]: workings()[h.id]} : {}), ...(h.id === 'harl' && leg ? {[BREWS]: leg} : {})}, state = h.state?.['v.people'];
        return state && Object.keys(arts).length ? {...h, state: {...h.state, 'v.people': {...state, arts: {spells: arts[hands.pack.id], brews: arts[BREWS]}}}} : h;
    });
}
export const YARD = 'holding';
/** What stands in the yard on the first morning: water to draw on, something wet, something that holds heat, and an empty jar. */
export const yardThings = () => [
    lot('y.trough', 'stone', {water: 40, bulk: 120}, YARD, {called: 'trough', holds: 50}),
    lot('y.washing', 'cloth', {humidity: 70, film: 60, bulk: 8}, YARD, {called: 'washing'}),
    lot('y.stove', 'iron', {bulk: 60}, YARD, {called: 'stove'}),
    lot('y.pot', 'iron', {bulk: 6}, YARD, {called: 'pot', holds: 12}),
    lot('y.pile', 'wood', {wood: 0, bulk: 1}, YARD, {called: 'woodpile'}),
    lot('y.jar', 'clay', {bulk: 4}, YARD, {called: 'jar', holds: 10}),
];
/** The next minute a kept spell or a resting breath has something to do. */
export const handsDue = (h, clock) => {
    const s = h.state?.[hands.pack.id]; if (!s) return undefined;
    const rows = (s.standing ?? []).map(r => Math.min(r.due ?? Infinity, r.end ?? Infinity)), b = s.mind?.breath;
    if (b && !b.native && (h.quantities['energy:stamina'] ?? b.max) < b.max) rows.push(b.at ?? clock + 1);
    return rows.length ? Math.min(...rows) : undefined;
};
