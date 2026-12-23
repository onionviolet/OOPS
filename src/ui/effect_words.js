// Words for a Condition entry. Saves keep the effect's own text and check it on load (validateCraftedExposure),
// so a line that needs plainer words changes here, where it is shown, and never in the save.
const TONIC = 'Crafted herbal preparation';
export function effectDescription(effect) {
    if (effect?.id === TONIC && effect.craftExposure) return 'You drank a tonic you mixed. If you drink another, it replaces this one.';
    return effect?.description || '';
}
