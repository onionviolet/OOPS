// The player's own yard as things a pair of hands can work on, and the hands themselves (spells_book.js). Data and wiring only:
// what heat, water or salt does to any of it is matter's business.
import {lot} from './matter.js';
import {createSpells} from './spells_book.js';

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
