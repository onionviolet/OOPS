import {routeTable} from './layout_spec.js';

const storageKey = 'oops.keyboard.v1';
export const FIGHT_KEY_ROWS = Object.freeze({body: 'asdfghj', powers: 'qwert', items: 'zxcvb'});
export const FIGHT_KEY_LABELS = Object.freeze({body: 'Body and weapon', powers: 'Powers', items: 'Items'});

const fightGroups = Object.entries(FIGHT_KEY_ROWS).map(([id, keys]) => ({
    id, label: FIGHT_KEY_LABELS[id], scope: 'fight',
    slots: [...keys].map((key, index) => ({id: id + ':' + index, key, label: 'Slot ' + (index + 1)})),
}));
const navigation = {
    id: 'navigation', label: 'Navigation', scope: 'navigation',
    slots: routeTable().map(({id, label, key}) => ({id, label, key})),
};
export const keybindGroups = [...fightGroups, navigation];
const slots = keybindGroups.flatMap(({slots, scope, label}) => slots.map(slot => ({...slot, scope, group: label})));
const defaults = Object.fromEntries(slots.map(({id, key}) => [id, key]));
const letter = key => typeof key === 'string' && /^[a-z]$/i.test(key);

export function validateKeybinds(overrides) {
    const keys = {...defaults};
    for (const {id} of slots) {
        if (letter(overrides?.[id])) keys[id] = overrides[id].toLowerCase();
    }
    for (const scope of ['fight', 'navigation']) {
        const group = slots.filter(slot => slot.scope === scope);
        if (new Set(group.map(slot => keys[slot.id])).size !== group.length) {
            for (const {id, key} of group) keys[id] = key;
        }
    }
    return keys;
}

let keys;
let revision = 0;
function bindings() {
    if (!keys) {
        try { keys = validateKeybinds(JSON.parse(globalThis.localStorage.getItem(storageKey))); }
        catch { keys = {...defaults}; }
    }
    return keys;
}

export const keyFor = id => bindings()[id];
export const fightRowKeys = row => fightGroups.find(group => group.id === row)?.slots.map(({id}) => keyFor(id)) ?? [];
export const keybindRevision = () => revision;
export function saveKeybinds(updates) {
    const next = {...bindings(), ...updates};
    for (const {id, group, label, scope} of slots) {
        if (!letter(next[id])) return 'Choose a letter from A to Z.';
        next[id] = next[id].toLowerCase();
        const conflict = slots.find(other => other.scope === scope && other.id !== id && next[other.id]?.toLowerCase() === next[id]);
        if (conflict) {
            const owner = Object.hasOwn(updates, id) ? conflict : {group, label};
            return next[id].toUpperCase() + ' is already assigned to ' +
                (scope === 'fight' ? owner.group + ', ' + owner.label.toLowerCase() : owner.label) + '.';
        }
    }
    const overrides = Object.fromEntries(slots.filter(({id}) => next[id] !== defaults[id]).map(({id}) => [id, next[id]]));
    try { globalThis.localStorage.setItem(storageKey, JSON.stringify(overrides)); }
    catch { return 'This browser could not save your controls.'; }
    keys = next;
    revision++;
    return '';
}

export function resetKeybinds(groups = keybindGroups) {
    return saveKeybinds(Object.fromEntries(groups.flatMap(({slots}) => slots.map(({id, key}) => [id, key]))));
}
