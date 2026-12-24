// What the player's own last fights in a place cost in health. Kept while the page is open and never saved:
// a guide with nothing to go on says nothing.
const KEPT = 5, costs = new Map();
let begun = null;

export function fightBegan(place, health, maxHealth) { begun = {place, health, maxHealth}; }
// A level gained in the fight refills health, so that fight says nothing about its cost. A lost fight cost all there was.
export function fightEnded(place, health, maxHealth) {
    const from = begun;
    begun = null;
    if (!from || from.place !== place || from.maxHealth !== maxHealth) return;
    costs.set(place, [...(costs.get(place) || []), Math.max(0, from.health - Math.max(0, health))].slice(-KEPT));
}
/** Average health lost over the last fights here, or null before the first. */
export function recentFightCost(place) {
    const rows = costs.get(place);
    return rows?.length ? rows.reduce((sum, n) => sum + n, 0) / rows.length : null;
}
export function forgetFightCosts() { costs.clear(); begun = null; }
