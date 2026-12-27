// The land, part one: weather as a run of spells. Three looks a day (five in the morning, one, and eight at night). A spell is
// drawn when the last one ends, by the kind of sky the place lives under, and every slow thing (the ground's wetness, the
// river, the snow, the well) moves by whole numbers with it. Nothing here knows about people.
export const LOOKS = [300, 780, 1200];
export const KINDS_OF_SKY = Object.freeze({
    wet: {rain: 60, mist: 14, fair: 26}, dry: {heat: 60, still: 30, rain: 10}, cold: {frost: 46, snow: 32, fair: 22}, windy: {gale: 38, fair: 30, rain: 20, still: 12}, mild: {fair: 50, rain: 30, mist: 8, gale: 8, heat: 4},
});
const RUN = {rain: [4, 10], mist: [2, 4], fair: [2, 6], heat: [6, 14], still: [3, 6], frost: [4, 9], snow: [3, 5], gale: [2, 4]};
export const ORDER = Object.keys(RUN);         // a spell is kept as its place in this list
// What one look of each does to the slow things.
const DOES = {rain: {wet: 14, river: 8, well: 12, snow: -12}, mist: {wet: 4, river: 1, well: 1}, fair: {wet: -9, river: -6, well: -1, snow: -3}, heat: {wet: -14, river: -5, well: -3, snow: -20}, still: {wet: -6, river: -4, well: -2},
    frost: {wet: -4, river: -3, snow: 0}, snow: {snow: 13, river: -2}, gale: {wet: 3, river: 4, snow: 2}};
export const START = Object.freeze({wet: 35, river: 38, well: 52, snow: 12});
const lid = (n, a, b) => n < a ? a : n > b ? b : n;

/** The next spell: {kind, left}. The same sky never follows itself, or nobody would notice it end. */
export function nextSpell(sky, last, draw) {
    const rows = Object.entries(KINDS_OF_SKY[sky]).filter(([k]) => k !== last), all = rows.reduce((n, [, w]) => n + w, 0);
    let at = draw('kind') % all; const kind = rows.find(([, w]) => (at -= w) < 0)[0], [a, b] = RUN[kind];
    return {kind, left: a + draw('run') % (b - a + 1)};
}
/** The slow things one look later. */
export const slowly = (kind, was) => Object.fromEntries(Object.keys(START).map(k => [k, lid(was[k] + (DOES[kind][k] ?? 0), 0, 100)]));
export const wetSky = kind => kind === 'rain' || kind === 'mist';
/** Air for matter: how warm and how damp it is out of doors. */
export const AIR = Object.freeze({rain: [11, 95], mist: [9, 98], fair: [16, 60], heat: [27, 35], still: [19, 50], frost: [-6, 70], snow: [-2, 85], gale: [10, 75]});
