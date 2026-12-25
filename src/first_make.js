// The first thing to make with Wend's lesson: axe, logs, boards, one short handle. Wend's words, Right now and the page
// Crafting opens on all read this, so they cannot disagree. Pure, and it stores nothing.
export const FIRST_MAKE = Object.freeze({axe: 'Old axe', log: 'Rough wood log', board: 'Processed rough wood', handle: 'Simple wooden short handle', activity: 'woodcutting', place: 'Village'});
// A log gives 0.9 of a board on average for a beginner, and a batch pays its average, so two sawn together nearly always leave one.
export const FIRST_LOGS = 2;

/** Which part comes next: 'hold', 'cut', 'saw' or 'shape'; '' once something is made, or with no axe to start with. */
export function firstMake({taught, made, axe, logs = 0, boards = 0} = {}) {
    if (!taught || made) return '';
    if (boards > 0) return 'shape';
    if (logs >= FIRST_LOGS) return 'saw';
    return axe === 'worn' ? 'cut' : axe === 'carried' ? 'hold' : '';
}

/** The recipe Crafting opens on while the first thing is still to be made. */
export const firstRecipe = part => !part ? null : part === 'shape'
    ? {category: 'woodworking', subcategory: 'components', recipe_id: 'Short hilt', material_id: FIRST_MAKE.board}
    : {category: 'woodworking', subcategory: 'items', recipe_id: FIRST_MAKE.board};

const held = (items, id) => Object.values(items || {}).reduce((n, row) => n + (row?.item?.id === id ? row.count : 0), 0);

/** The facts above, read from what the save already holds. `ever(id)` is how many of an item this life has had. Sawing counts
 *  as a success too, so other crafts only show as more successes than boards. */
export function firstMakeFacts({items, equipment, taught, keep = null, successes = 0, ever = () => 0, parts = [FIRST_MAKE.handle]}) {
    const kept = parts.reduce((n, id) => n + held(items, id), 0);
    // Unsold while every handle this life ever had is still in the bag: selling one, or building with it, ends the reminder.
    return {taught, keep: keep?.item === FIRST_MAKE.log ? keep.count : 0, unsold: kept > 0 && kept >= parts.reduce((n, id) => n + ever(id), 0), made: parts.some(id => ever(id) > 0) || successes > 1 + ever(FIRST_MAKE.board), logs: held(items, FIRST_MAKE.log), boards: held(items, FIRST_MAKE.board),
        axe: equipment?.axe ? 'worn' : Object.values(items || {}).some(row => row?.item?.equip_slot === 'axe') ? 'carried' : ''};
}

// A recipe with worse odds than this is a poor thing to open a page on.
const FAIR = 0.25;
/** The item recipe to open Crafting on: the likeliest one ready now, else the likeliest one short of a single material you know. */
export function openingRecipe(rows) {
    const best = (state, fair) => rows.filter(r => r.state === state && r.known && r.chance >= fair).sort((a, b) => b.chance - a.chance)[0];
    return best('ready', FAIR) || best('near', FAIR) || best('ready', 0) || null;
}
