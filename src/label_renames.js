// Renamed base labels (foundation F1, option B; agent default 2026-12-09,
// docs/audits/FOUNDATIONS_BLANK_SLATE_2026-12-09.md#f1--stable-ids).
// Inherited YAIR places, items and achievements are keyed by their English
// labels, as upstream keys them, so upstream absorbs merge without translation.
// A rename adds one row here instead of a hand migration at the load site.
// Rows hold pure renames only; a rename that also unlocks or moves something
// keeps that side effect with its owner. Pure: no imports, no game state.

export const LABEL_RENAMES = Object.freeze([
    Object.freeze({kind: 'location', from: "Adventurers' guild", to: "Adventurer's guild", source: 'YAIR dev v0.6 spelling (U1, 2026-11-27)'}),
    Object.freeze({kind: 'achievement', from: 'Master of fate', to: 'Twisted fate', source: 'YAIR dev rename (U2, 2026-12-04)'}),
]);

const rows = kind => LABEL_RENAMES.filter(row => row.kind === kind);

// The current label for a saved one; unknown labels pass through unchanged.
export function renamedLabel(kind, label) {
    return rows(kind).find(row => row.from === label)?.to ?? label;
}

// Moves saved entries keyed by an old label to the new label in place.
// An entry already under the new label wins. Returns the same map.
export function renameSavedKeys(kind, map) {
    if (!map || typeof map !== 'object') return map;
    for (const {from, to} of rows(kind)) {
        if (!Object.hasOwn(map, from)) continue;
        map[to] ??= map[from];
        delete map[from];
    }
    return map;
}
