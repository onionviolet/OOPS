// Words for a Condition entry. Saves keep the effect's own text and check it on load (validateCraftedExposure),
// so a line that needs plainer words changes here, where it is shown, and never in the save.
const TONIC = 'Crafted herbal preparation', TOO_MUCH = 'Herbal overdose';
export function effectDescription(effect) {
    if (effect?.id === TONIC && effect.craftExposure) return 'You drank a tonic you mixed. If you drink another, it replaces this one.';
    // One strong brew can be too much by itself, so this can't blame an earlier one.
    if (effect?.id === TOO_MUCH && effect.craftExposure) return 'You drank more than your body could take. The sourness passes with time.';
    return effect?.description || '';
}
