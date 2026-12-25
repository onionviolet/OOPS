import {formatDuration} from './number_format.js';
// How long making things takes, from the recipe alone. No number per item:
//   shaping: three hours for each piece of cloth that goes in, one hour for each piece of anything else;
//   everything else at the bench, such as a try at sawing a log or working a hide, or fitting two parts together: twenty minutes.
// Cloth can be bought without limit, so its hours are what keep sewing level with other work.
// Food and medicine keep taking no time: nobody sells them on, and waiting for supper would only be a chore.
export const CRAFT_TIME = Object.freeze({cloth: 180, shape: 60, prepare: 20, instant: Object.freeze(['cooking', 'alchemy'])}); // dial (AD35)
const isCloth = id => /cloth$/i.test(id || '');

/** Minutes for one craft. `material` is the {material_id, count} chosen for a shaped piece. */
export function craftMinutes({category, subcategory, material}) {
    if (CRAFT_TIME.instant.includes(category)) return 0;
    if (subcategory === 'items' || !material?.count) return CRAFT_TIME.prepare;
    return (isCloth(material.material_id) ? CRAFT_TIME.cloth : CRAFT_TIME.shape) * material.count;
}

/** What a life that made things before they took time is told, once. */
export const makingTimeNews = () => `Making things now takes time. Shaping takes ${formatDuration(CRAFT_TIME.shape)} for each piece of wood, metal or leather, and ${formatDuration(CRAFT_TIME.cloth)} for each piece of cloth. `
    + `A try at a board or a hide takes ${formatDuration(CRAFT_TIME.prepare)}. Food and medicine are still made at once. Every button says how long it takes, and you can stop at any point without using up material.`;
