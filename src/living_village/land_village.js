// The hand-made Village's own ground: a mill on a race, barley, a rolling field, wood up the hill and a mild sky that can turn.
// Host, one line in VILLAGE_PACKS, and `land: landPort()` beside `pour` in the people line:
//   {id: 'v.field', make: createLandPack, holders: seed => [villageLand(seed)], due: landDue}
import {createScene} from './scene.js';
import {HOLDER, LAND, withLand} from './land.js';

/** No custom: how people here ask, owe and forgive is already written into them, and changing it is not the weather's business. */
export const VILLAGE_LAND = Object.freeze({sky: 'mild', water: 'river', rise: 'rolling', soil: 'loam', living: 'stools', staple: 'barley', short: 'hands', fares: false, rows: ['race', 'harvest', 'gale'], custom: null});
/** The record to add to a Village, new or saved. An older save has none, and until it is added nothing is different. */
export function villageLand(seed = 0) {
    const land = withLand(createScene(), VILLAGE_LAND, {seed: seed >>> 0}).holders.find(h => h.id === HOLDER);
    // How wet the winter was is each world's own, so the same dry week stops one millrace early, another late and a third not at all.
    land.quantities['land:wet'] = 34 + (seed >>> 0) % 53;
    return land;
}
export const landDue = world => world.holders[HOLDER]?.state[LAND]?.next ?? Infinity;
