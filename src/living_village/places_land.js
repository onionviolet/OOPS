// Places, part one: the land. Slope, water, soil and sky are drawn first, each leaning on the one before.
// Everything after is read off them: what grows, what burns, what people can sell, what they must send for,
// and what there is never enough of. A living is offered only where the ground allows it, and the best offer
// wins, so nobody "rolls" a salt town: a flat coast with something to burn becomes one.
import {address, drawU32} from '../gen_kit.js';

/** Addressed draws for one place. The same question always gets the same answer, whatever was asked before it. */
export function dice(seed) {
    const n = (size, ...at) => size > 0 ? drawU32(seed, address('place', ...at)) % size : 0;
    return {n, between: (a, b, ...at) => a + n(b - a + 1, ...at), pick: (list, ...at) => list[n(list.length, ...at)],
        weigh: (rows, ...at) => { const all = Object.entries(rows).filter(([, w]) => w > 0), sum = all.reduce((t, [, w]) => t + w, 0); let k = n(sum, ...at); for (const [name, w] of all) { if (k < w) return name; k -= w; } return null; }};
}
const lid = (n, a = 0, b = 10) => n < a ? a : n > b ? b : n;

/** The ground, the water and the sky, and ten plain facts that follow. `fix` lets a caller choose the ground. */
export function surveyLand(seed, fix = {}) {
    const d = dice(seed), got = (k, rows) => fix[k] ?? d.weigh(rows, 'land', k);
    const rise = got('rise', {flat: 5, rolling: 3, steep: 4});
    const water = got('water', {flat: {sea: 4, marsh: 4, river: 4, lake: 1, spring: 1}, rolling: {sea: 2, river: 3, spring: 3, lake: 2}, steep: {sea: 2, river: 2, spring: 5, lake: 1}}[rise]);
    const soil = got('soil', water === 'marsh' ? {peat: 6, clay: 4} : water === 'sea' && rise === 'flat' ? {sand: 4, clay: 4, peat: 1}
        : {flat: {loam: 4, clay: 3, chalk: 2, sand: 2}, rolling: {loam: 3, chalk: 3, clay: 2, stone: 2, peat: 2, sand: 1}, steep: {stone: 6, chalk: 2, loam: 2, peat: 1}}[rise]);
    const sky = got('sky', {wet: water === 'marsh' ? 4 : 3, dry: water === 'spring' ? 5 : 2, cold: rise === 'steep' ? 4 : 2, windy: water === 'sea' ? 5 : 1});
    const days = fix.days ?? d.between(1, 6, 'land', 'days');
    const by = (k, rows, or = 0) => rows[k] ?? or;
    const crop = lid(by(soil, {loam: 8, clay: 6, chalk: 5, peat: 2, sand: 2, stone: 1}) + by(rise, {flat: 1, steep: -3}) + by(sky, {cold: -2, dry: -1, wet: -1, windy: -1}));
    const trees = lid(by(soil, {loam: 5, clay: 5, chalk: 3, stone: 4, peat: 1, sand: 3}) + by(rise, {steep: 3, flat: -1}) + by(water, {marsh: -3, sea: -2}) + by(sky, {windy: -3, wet: 2, dry: -1}));
    const grass = lid(by(rise, {flat: 2, rolling: 4, steep: 4}) + by(soil, {chalk: 3, loam: 2, stone: 1, peat: 1}) + by(sky, {wet: 1, dry: -1, cold: 1}));
    const fuel = lid(Math.max(trees, soil === 'peat' ? 8 : 0)), fresh = lid(by(water, {river: 9, lake: 9, marsh: 5, spring: 4, sea: 2}) + by(sky, {wet: 2, dry: -3}) + by(soil, {chalk: -1}));
    const facts = {crop, trees, grass, fuel, fresh, fish: by(water, {sea: 8, river: 5, marsh: 7, lake: 6})};
    const land = {rise, water, soil, sky, days, facts};
    const best = (table, jitter, k) => Object.entries(table).map(([id, row]) => ({id, v: row.suits(land, facts)})).filter(r => r.v > 0).map(r => ({...r, v: r.v + d.n(jitter, 'land', k, r.id)})).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1));
    const livings = best(LIVINGS, 4, 'living'), staple = best(STAPLES, 3, 'staple')[0];
    land.living = fix.living ?? livings.find(r => LIVINGS[r.id].made).id;                              // what goes out of the place to be sold
    land.fares = !!(fix.fares ?? livings.slice(0, 2).some(r => r.id === 'ferry'));    // a crossing pays coin and grows nothing
    land.staple = fix.staple ?? staple.id;
    // How much of its own food the place can raise, in percent of what it eats.
    land.feeds = lid(30 + 7 * (staple.v - 1), 35, 105);
    // What there is never enough of: whichever want is sharpest on this ground.
    const wants = {food: 100 - land.feeds, fuel: 55 - 11 * fuel, water: 62 - 11 * fresh, coin: 9 * days - 14, dry: sky === 'wet' ? 30 : 0};
    land.short = fix.short ?? Object.entries(wants).map(([k, v]) => [k, v + d.n(12, 'land', 'short', k)]).sort((a, b) => b[1] - a[1])[0][0];
    return land;
}

// What a place eats: the raw stuff, what it is worked into, what lands on the table, and where it comes from.
// `bad` is what takes half of it in a bad week, and `badly` the same as gossip.
export const STAPLES = Object.freeze({
    barley: {suits: (l, f) => f.crop > 3 && l.sky !== 'cold' ? f.crop + (l.sky === 'dry' ? 2 : 0) : 0, raw: ['measure of barley', 'measures of barley', 'barley'], mid: ['measure of meal', 'measures of meal', 'meal'], food: ['flat loaf', 'flat loaves', 'bread'],
        field: 'the barley strips', part: 'the millstone', tool: l => l.sky === 'windy' ? 'the windmill' : 'the horse mill', works: 'ground', bad: 'Crows came down on the barley strips and took half of what was standing.', badly: 'crows got the barley', cooks: 'baked'},
    oats: {suits: (l, f) => Math.max(1, l.sky === 'dry' ? f.crop - 2 : f.crop + (l.sky === 'cold' ? 4 : 1)), raw: ['measure of oats', 'measures of oats', 'oats'], mid: ['measure of oatmeal', 'measures of oatmeal', 'oatmeal'], food: ['oatcake', 'oatcakes', 'oatcakes'],
        field: 'the oat strips', part: 'the quern', tool: () => 'the quern house', works: 'ground', bad: 'Hail flattened the oat strips and half of what was standing was lost.', badly: 'hail got the oats', cooks: 'baked'},
    chestnut: {suits: (l, f) => l.rise === 'steep' && f.trees >= 5 && l.sky !== 'cold' ? 3 + Math.floor(f.trees * 2 / 3) : 0, raw: ['basket of chestnuts', 'baskets of chestnuts', 'chestnuts'], mid: ['measure of chestnut flour', 'measures of chestnut flour', 'chestnut flour'], food: ['chestnut cake', 'chestnut cakes', 'chestnut cakes'],
        field: 'the chestnut terraces', part: 'the kiln floor', tool: () => 'the drying house', works: 'dried and ground', bad: 'Boar came through the chestnut terraces and ate half of what had dropped.', badly: 'boar got the chestnuts', cooks: 'baked'},
    milk: {suits: (l, f) => f.grass >= 5 ? f.grass + (l.rise === 'steep' ? 1 : 0) : 0, raw: ['pail of milk', 'pails of milk', 'milk'], mid: ['measure of curd', 'measures of curd', 'curd'], food: ['cheese', 'cheeses', 'cheese'],
        field: 'the summer pasture', part: 'the big copper', tool: () => 'the dairy', works: 'curdled', bad: 'Something got among the ewes in the dark, and half the milk was lost.', badly: 'something got among the ewes', cooks: 'made cheese'},
    rush: {suits: l => l.water === 'marsh' ? 7 : l.water === 'lake' && l.rise === 'flat' ? 5 : 0, raw: ['basket of rush root', 'baskets of rush root', 'rush root'], mid: ['measure of rush flour', 'measures of rush flour', 'rush flour'], food: ['rush cake', 'rush cakes', 'rush cakes'],
        field: 'the rush beds', part: 'the pounding beam', tool: () => 'the pounding house', works: 'pounded', bad: 'The water came up over the rush beds and half of the root rotted.', badly: 'the water got the rush root', cooks: 'baked'},
    acorn: {suits: (l, f) => f.trees >= 5 && f.crop < 6 ? f.trees - 1 : 0, raw: ['basket of acorns', 'baskets of acorns', 'acorns'], mid: ['measure of acorn meal', 'measures of acorn meal', 'acorn meal'], food: ['acorn cake', 'acorn cakes', 'acorn cakes'],
        field: 'the old oaks', part: 'the sluice gate', tool: () => 'the washing house', works: 'washed and ground', bad: 'Boar were under the old oaks all night and left half of what had dropped.', badly: 'boar got the acorns', cooks: 'baked'},
    fish: {suits: (l, f) => f.fish >= 6 && f.crop < 6 && l.water !== 'marsh' ? f.fish - 1 : 0, raw: ['string of whiting', 'strings of whiting', 'whiting'], mid: ['measure of fish meal', 'measures of fish meal', 'fish meal'], food: ['fish cake', 'fish cakes', 'fish cakes'],
        field: 'the long nets', part: 'the drying racks', tool: () => 'the drying loft', works: 'dried and pounded', bad: 'Something tore the long nets in the night and half the catch was gone.', badly: 'the long nets were torn', cooks: 'baked'},
});

// What a place sells: raw stuff fetched from somewhere, worked into a thing Town will pay for.
// `night` livings keep people up after dark. `hurt` is how that goes wrong: which part, and how it is told ({xs} is whose). `spot` is where the raw stuff is, `shed` where it is worked.
export const LIVINGS = Object.freeze({
    salt: {made: ['sack of salt', 'sacks of salt', 'salt'], piece: 'a sack of salt in flakes as big as a thumbnail', raw: l => l.soil === 'peat' || l.facts.trees < 4 ? ['load of turf', 'loads of turf', 'turf'] : ['load of firewood', 'loads of firewood', 'firewood'],
        suits: l => l.water === 'sea' ? 7 + (l.rise === 'flat' ? 2 : -3) + (l.sky === 'dry' ? 1 : 0) : 0, night: true, trade: 'salt boiler', fetch: 'turf cutter', spot: l => l.soil === 'peat' || l.facts.trees < 4 ? 'the turf banks' : 'the wood', shed: 'the pans', hurt: ['foot', '{xs} foot got scalded at the pans'], far: 45, town: 'salt', skill: 'boil'},
    eels: {made: ['barrel of smoked eels', 'barrels of smoked eels', 'eels'], piece: 'a side of eel smoked so dark it looked like leather', raw: () => ['creel of eels', 'creels of eels', 'live eels'], suits: l => ({marsh: 8, river: 5, lake: 5})[l.water] ?? 0, night: true, trade: 'eel smoker', fetch: 'eel catcher', spot: () => 'the weirs', shed: 'the smokehouse', hurt: ['knee', '{xs} knee went through the boards at the weir'], far: 35, town: 'eels', skill: 'smoke'},
    wool: {made: ['blanket', 'blankets', 'blankets'], piece: 'a blanket with no seam in it that anybody could find', raw: () => ['fleece', 'fleeces', 'wool'], suits: (l, f) => f.grass >= 5 ? f.grass : 0, trade: 'weaver', fetch: 'shepherd', spot: () => 'the high fold', shed: 'the loom shed', far: 70, town: 'blankets', skill: 'weave'},
    charcoal: {made: ['sack of charcoal', 'sacks of charcoal', 'charcoal'], piece: 'a branch turned to charcoal whole, with every twig on it', raw: () => ['cord of wood', 'cords of wood', 'wood'], suits: (l, f) => f.trees >= 6 ? f.trees : 0, night: true, trade: 'charcoal burner', fetch: 'woodcutter', spot: () => 'the coppice', shed: 'the burning ground', hurt: ['foot', '{xs} foot went through the crust of a burning stack'], far: 40, town: 'charcoal', skill: 'burn'},
    stone: {made: ['millstone', 'millstones', 'millstones'], piece: 'a millstone cut so true it would spin on a nail', raw: () => ['rough block', 'rough blocks', 'stone'], suits: l => l.soil === 'stone' ? 6 + (l.rise === 'steep' ? 2 : 0) : 0, trade: 'stone dresser', fetch: 'quarryman', spot: () => 'the quarry', shed: 'the dressing floor', far: 30, town: 'millstones', skill: 'dress'},
    reeds: {made: ['reed mat', 'reed mats', 'mats'], piece: 'a mat plaited in one piece, with a fish in the middle', raw: () => ['bundle of reeds', 'bundles of reeds', 'reeds'], suits: l => ({marsh: 7, lake: 6})[l.water] ?? 0, trade: 'mat maker', fetch: 'reed cutter', spot: () => 'the reed beds', shed: 'the drying floor', far: 25, town: 'mats', skill: 'plait'},
    pots: {made: ['crate of pots', 'crates of pots', 'pots'], piece: 'a jug that poured without a drip', raw: () => ['load of clay', 'loads of clay', 'clay'], suits: (l, f) => l.soil === 'clay' ? 6 + (f.fuel > 4 ? 2 : 0) : 0, night: true, trade: 'potter', fetch: 'clay digger', spot: () => 'the clay pit', shed: 'the kiln', hurt: ['arm', '{xs} arm got burned drawing the kiln'], far: 20, town: 'pots', skill: 'fire'},
    glass: {made: ['case of bottles', 'cases of bottles', 'glass'], piece: 'a bottle blown inside another bottle', raw: () => ['load of washed sand', 'loads of washed sand', 'sand'], suits: (l, f) => l.soil === 'sand' && f.trees >= 2 ? 7 : 0, night: true, trade: 'glassblower', fetch: 'sand washer', spot: () => 'the white sand', shed: 'the glasshouse', hurt: ['foot', '{xs} foot found hot glass at the end of a shift'], far: 25, town: 'bottles', skill: 'blow'},
    wax: {made: ['box of candles', 'boxes of candles', 'candles'], piece: 'a candle marked off in hours, and right', raw: () => ['cake of wax', 'cakes of wax', 'wax'], suits: l => ['peat', 'sand', 'chalk'].includes(l.soil) && l.sky !== 'wet' && l.water !== 'marsh' ? 5 + (l.sky === 'dry' ? 2 : 0) : 0, trade: 'chandler', fetch: 'beekeeper', spot: () => 'the hives', shed: 'the dipping room', far: 30, town: 'candles', skill: 'dip'},
    rope: {made: ['coil of rope', 'coils of rope', 'rope'], piece: 'a rope laid in four colours', raw: () => ['bundle of hemp', 'bundles of hemp', 'hemp'], suits: l => ['loam', 'clay'].includes(l.soil) && l.rise !== 'steep' ? 5 + (l.sky === 'wet' ? 2 : 0) : 0, trade: 'rope maker', fetch: 'hemp grower', spot: () => 'the retting ponds', shed: 'the rope walk', far: 30, town: 'rope', skill: 'lay'},
    ferry: {suits: l => l.water === 'river' ? 7 + (l.days <= 3 ? 2 : 0) + (l.rise === 'flat' ? 1 : 0) : 0},
});
