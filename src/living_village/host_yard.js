// The player's own yard as things a pair of hands can work on, and the hands themselves (spells_book.js). Data and wiring only:
// what heat, water or salt does to any of it is matter's business.
import {lot} from './matter.js';
import {createSpells} from './spells_book.js';

/** Off for players until the repairs to spells and brews are in. While it is off the pack is not in the world at all, so no save
 *  carries it; a life that began without it is given its yard and hands on the first load after it is on. Tests set the variable. */
export const MAGIC_OPEN = globalThis.process?.env?.VILLAGE_MAGIC === '1';
export const hands = createSpells();
export const YARD = 'holding';
/** What stands in the yard on the first morning: water to draw on, something wet, something that holds heat, and an empty jar. */
export const yardThings = () => [
    lot('y.trough', 'stone', {water: 40, bulk: 120}, YARD, {called: 'trough', holds: 50}),
    lot('y.washing', 'cloth', {humidity: 70, film: 60, bulk: 8}, YARD, {called: 'washing'}),
    lot('y.stove', 'iron', {bulk: 60}, YARD, {called: 'stove'}),
    lot('y.jar', 'clay', {bulk: 4}, YARD, {called: 'jar', holds: 10}),
];
/** The next minute a kept spell or a resting breath has something to do. */
export const handsDue = (h, clock) => {
    const s = h.state?.[hands.pack.id]; if (!s) return undefined;
    const rows = (s.standing ?? []).map(r => Math.min(r.due ?? Infinity, r.end ?? Infinity)), b = s.mind?.breath;
    if (b && !b.native && (h.quantities['energy:stamina'] ?? b.max) < b.max) rows.push(b.at ?? clock + 1);
    return rows.length ? Math.min(...rows) : undefined;
};
