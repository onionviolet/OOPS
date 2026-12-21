// Optional content that is not installed. A life keeps everything: places, stored goods,
// belongings and saved pointers that need the missing files are set aside inside the save
// and put back when the files return. Nothing here ever drops a record.

/** The life is standing in something that is not installed, so it cannot simply open. */
export class MissingContentError extends Error {
    constructor(details) {
        super(`This life is inside ${details.title}, whose files are not installed.`);
        this.name = 'MissingContentError';
        this.details = details;
    }
}

const sameBinding = (a, b) => a.category === b.category && a.id === b.id;
const union = (a = [], b = []) => [...a, ...b.filter(x => !a.includes(x))];

const currentIds = d => ({
    locationIds: d.locations.map(l => l.id),
    itemIds: (d.items || []).map(i => i.id),
    inventoryBindings: (d.simulation?.containers || []).map(c => ({category: c.category, id: c.id})),
});

/**
 * What a save knew that the installed definition no longer has, when that is the whole
 * difference. Anything new that no declaration explains means the content changed, which
 * is a different problem: null, so the strict checks refuse it.
 */
export function removalGap(row, d, additions) {
    const now = currentIds(d);
    const gone = {
        locations: row.locationIds.filter(id => !now.locationIds.includes(id)),
        items: (row.itemIds || []).filter(id => !now.itemIds.includes(id)),
        bindings: (row.inventoryBindings || []).filter(b => !now.inventoryBindings.some(n => sameBinding(n, b))),
    };
    if (!gone.locations.length && !gone.items.length && !gone.bindings.length) return null;
    const unexplained = now.locationIds.some(id => !row.locationIds.includes(id) && !additions.locationIds.includes(id))
        || row.itemIds != null && now.itemIds.some(id => !row.itemIds.includes(id) && !additions.itemIds.includes(id))
        || row.inventoryBindings != null && now.inventoryBindings.some(n => !row.inventoryBindings.some(b => sameBinding(n, b)));
    return unexplained ? null : gone;
}

/** The registration of a partly installed pack: what the save had, plus anything the files now add. */
export function rememberAll(row, d) {
    const now = currentIds(d), next = {...row, locationIds: union(row.locationIds, now.locationIds)};
    if (row.itemIds != null || now.itemIds.length) next.itemIds = union(row.itemIds, now.itemIds);
    const bindings = [...(row.inventoryBindings || []), ...now.inventoryBindings.filter(n => !(row.inventoryBindings || []).some(b => sameBinding(n, b)))];
    if (bindings.length) next.inventoryBindings = bindings;
    return next;
}

const keyIds = key => { const value = JSON.parse(key); return [value.id, ...Object.values(value.components || {})]; };
const wornIds = entry => [entry.id, entry.head, entry.handle, entry.shield_base, entry.internal, entry.external,
    ...Object.values(entry.components || {}), ...(entry.inventory_key ? keyIds(entry.inventory_key) : [])].filter(id => typeof id === 'string');

// Belongings, pointers and the spot stopped at live in `registration.kept`, not in `native`: a build from before
// this module restores `native` and then deletes it whole, but carries an unknown field of the record through.
/** Move everything that needs `gone` out of the live save and into the registration's dormant records. */
export function setAside(save, registration, gone) {
    const native = registration.native ??= {locations: {}, availability: {}};
    for (const binding of gone.bindings) if (Object.hasOwn(save.inventories?.[binding.category] || {}, binding.id)) {
        (native.inventories ??= {})[binding.category] ??= {};
        native.inventories[binding.category][binding.id] = save.inventories[binding.category][binding.id];
        delete save.inventories[binding.category][binding.id];
    }
    for (const item of gone.items) if (Object.hasOwn(save.availabilities?.item ?? {}, item)) {
        (native.itemAvailability ??= {})[item] = save.availabilities.item[item];
        delete save.availabilities.item[item];
    }
    for (const location of gone.locations) {
        if (Object.hasOwn(save.locations ?? {}, location)) { native.locations[location] = save.locations[location]; delete save.locations[location]; }
        if (Object.hasOwn(save.availabilities?.location ?? {}, location)) { native.availability[location] = save.availabilities.location[location]; delete save.availabilities.location[location]; }
    }
    if (gone.items.length) {
        const items = new Set(gone.items), bag = save.inventories?.person?.main_character || {};
        for (const key of Object.keys(bag)) if (keyIds(key).some(id => items.has(id))) {
            const held = ((registration.kept ??= {}).belongings ??= {}).inventory ??= {};
            held[key] = {...bag[key], count: (held[key]?.count || 0) + bag[key].count};
            delete bag[key];
        }
        for (const [slot, entry] of Object.entries(save.character?.equipment || {})) if (entry && wornIds(entry).some(id => items.has(id))) {
            (((registration.kept ??= {}).belongings ??= {}).equipment ??= {})[slot] = entry;
            save.character.equipment[slot] = null;
        }
    }
    for (const field of ['last_location_with_bed', 'last_combat_location']) if (gone.locations.includes(save[field])) {
        ((registration.kept ??= {}).pointers ??= {})[field] = save[field];
        save[field] = null;
    }
    return native;
}

/** Put a registration's dormant records back into the live save. Anything taken up since stays. */
export function bringBack(save, registration) {
    // A save written by the first build of this module holds belongings under `native`; fold them in first.
    const old = registration.native;
    if (old && (old.belongings || old.pointers || old.stood)) registration.kept = {belongings: old.belongings, pointers: old.pointers, stood: old.stood, ...registration.kept};
    const native = registration.native, kept = registration.kept;
    if (native) {
        Object.assign(save.locations ??= {}, native.locations);
        Object.assign((save.availabilities ??= {}).location ??= {}, native.availability);
        if (Object.keys(native.itemAvailability || {}).length) Object.assign(save.availabilities.item ??= {}, native.itemAvailability);
        for (const [category, owners] of Object.entries(native.inventories || {})) Object.assign((save.inventories ??= {})[category] ??= {}, owners);
        delete registration.native;
    }
    if (!kept) return;
    const bag = () => ((save.inventories ??= {}).person ??= {}).main_character ??= {};
    const give = (key, row) => { const held = bag(); held[key] = {...row, count: (held[key]?.count || 0) + row.count}; };
    for (const [key, row] of Object.entries(kept.belongings?.inventory || {})) give(key, row);
    for (const [slot, entry] of Object.entries(kept.belongings?.equipment || {})) {
        const worn = (save.character ??= {}).equipment ??= {};
        if (worn[slot] == null) worn[slot] = entry;
        else give(entry.inventory_key || JSON.stringify({id: entry.id, ...(entry.quality != null ? {quality: entry.quality} : {})}), {count: 1});
    }
    for (const [field, value] of Object.entries(kept.pointers || {})) if (save[field] == null) save[field] = value;
    delete registration.kept;
}

// A save written before titles were recorded still needs a name a player recognises.
const family = id => id.startsWith('book.hp') ? 'a Harry Potter story' : id.startsWith('book.lotm') ? 'a Lord of the Mysteries story'
    : id.startsWith('book.') ? 'a story add-on' : 'an add-on';
export const titleOf = (save, id, definition) => definition?.title || save.content_packs?.titles?.[id] || family(id);

const total = rows => Object.values(rows || {}).reduce((sum, row) => sum + row.count, 0);

/** What is set aside right now. `touched` is true when this life had something there to miss. */
export function describeAbsence(save, definitions) {
    const rows = [];
    for (const [id, registration] of Object.entries(save.content_packs?.registered || {})) {
        const native = registration.native, kept = registration.kept;
        if (!native) continue;
        let belongings = total(kept?.belongings?.inventory) + Object.keys(kept?.belongings?.equipment || {}).length;
        for (const owners of Object.values(native.inventories || {})) for (const bag of Object.values(owners)) belongings += total(bag);
        const visited = !!save.content_packs.packs?.[id];
        rows.push({id, title: titleOf(save, id, definitions?.get(id)), belongings, visited, stood: kept?.stood || null,
            places: Object.keys(native.locations).length, touched: belongings > 0 || visited || !!kept?.stood});
    }
    const loose = save.content_packs?.loose;
    if (loose) {
        let belongings = Object.keys(loose.equipment || {}).length;
        for (const owners of Object.values(loose.inventories || {})) for (const bag of Object.values(owners)) belongings += total(bag);
        rows.push({id: 'loose', title: 'an add-on', belongings, visited: false, stood: loose.stood || null,
            places: Object.keys(loose.locations || {}).length, touched: belongings > 0 || !!loose.stood});
    }
    return rows;
}

// ---- records no pack claims ------------------------------------------------------
// An optional file can also add single items or places that no registration lists. Without
// the file the loader cannot read them, so they are parked inside the save, in
// content_packs.loose, and taken out again the moment they are readable. Parked in the save
// itself, so every writer of the save carries them.
// Ids from optional files are dotted. A few built-in ids are dotted too: parking one of
// those keeps its record rather than dropping it, which is the safe way to be wrong.
export const optionalId = id => typeof id === 'string' && /^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/i.test(id);
const emptyLoose = () => ({locations: {}, availability: {}, inventories: {}, equipment: {}, pointers: {}, skills: {}});
const POINTERS = ['last_location_with_bed', 'last_combat_location'];
const empty = value => !value || (typeof value === 'object' && Object.values(value).every(empty));

/**
 * Run once the stories have registered what they add, before anything is restored.
 * `place(id)`, `item(key)` and `known(category, id)` say what this build can read.
 */
// `named` is what the loader reported and the player chose to set aside: those ids are parked
// whether or not they are dotted. Nothing else is guessed at. `aliases(id)` adds the loader's renames.
export function parkLoose(save, {place, item, known, owner = () => true, named = [], aliases = id => [id]}) {
    const content = save.content_packs ??= {schema: 1, packs: {}};
    const loose = {...emptyLoose(), ...structuredClone(content.loose || {})};
    const names = kind => new Set(named.filter(row => row.kind === kind).map(row => row.name));
    const places = names('place'), things = names('belonging'), stores = names('store of goods');
    const reported = id => aliases(id).some(name => things.has(name));
    const unreadable = key => keyIds(key).some(reported) || keyIds(key).some(optionalId) && !item(key);
    const unreadableWorn = entry => wornIds(entry).some(id => reported(id) || optionalId(id) && !item(JSON.stringify({id})));
    const wornKey = entry => entry.inventory_key || JSON.stringify({id: entry.id, ...(entry.quality != null ? {quality: entry.quality} : {})});
    const give = (category, owner, key, row) => {
        const rows = (((save.inventories ??= {})[category] ??= {})[owner] ??= {});
        rows[key] = {...row, count: (rows[key]?.count || 0) + row.count};
    };

    // First take back whatever can be read again. Anything picked up since is kept too.
    // Readable means this build has it, whatever first caused it to be parked.
    const wornReadable = entry => wornIds(entry).every(id => item(JSON.stringify({id})));
    for (const [id, record] of Object.entries(loose.locations)) if (place(id)) { (save.locations ??= {})[id] ??= record; delete loose.locations[id]; }
    for (const [category, records] of Object.entries(loose.availability)) for (const [id, value] of Object.entries(records)) if (known(category, id)) {
        ((save.availabilities ??= {})[category] ??= {})[id] ??= value;
        delete records[id];
    }
    const owner_ = owner;
    for (const [category, owners] of Object.entries(loose.inventories)) for (const [holder, rows] of Object.entries(owners))
        for (const [key, row] of Object.entries(rows)) if (item(key) && owner_(category, holder)) { give(category, holder, key, row); delete rows[key]; }
    for (const [slot, entry] of Object.entries(loose.equipment)) if (wornReadable(entry)) {
        const worn = (save.character ??= {}).equipment ??= {};
        if (worn[slot] == null) worn[slot] = entry; else give('person', 'main_character', wornKey(entry), {count: 1});
        delete loose.equipment[slot];
    }
    for (const field of POINTERS) if (loose.pointers[field] && place(loose.pointers[field])) { save[field] ??= loose.pointers[field]; delete loose.pointers[field]; }
    if (loose.stood && place(loose.stood)) delete loose.stood;
    // Practice in a skill from an optional file waits here; the loader would otherwise drop it at the next save.
    const practice = Object.values(save.levels || {}).flatMap(owners => Object.entries(owners || {}));
    for (const [holder, record] of practice) for (const [id, xp] of Object.entries(loose.skills[holder] || {})) if (known('skill', id)) {
        (record.skill_xp ??= {})[id] = (record.skill_xp[id] || 0) + xp;
        delete loose.skills[holder][id];
    }

    // Then park what cannot be read.
    const mine = id => optionalId(id) || places.has(id);
    for (const [holder, record] of practice) for (const [id, xp] of Object.entries(record.skill_xp || {})) if (optionalId(id) && !known('skill', id)) {
        const kept = (loose.skills[holder] ??= {});
        kept[id] = (kept[id] || 0) + xp;
        delete record.skill_xp[id];
    }
    for (const [id, record] of Object.entries(save.locations || {})) if (mine(id) && !place(id)) { loose.locations[id] = record; delete save.locations[id]; }
    for (const [category, records] of Object.entries(save.availabilities || {})) for (const [id, value] of Object.entries(records || {}))
        if ((mine(id) || reported(id)) && !known(category, id)) { (loose.availability[category] ??= {})[id] = value; delete records[id]; }
    for (const [category, owners] of Object.entries(save.inventories || {})) for (const [name, rows] of Object.entries(owners))
        for (const [key, row] of Object.entries(rows)) if (unreadable(key) || (stores.has(category) || stores.has(name)) && !owner(category, name)) {
            const kept = ((loose.inventories[category] ??= {})[name] ??= {});
            kept[key] = {...row, count: (kept[key]?.count || 0) + row.count};
            delete rows[key];
        }
    // A store this build lacks leaves no empty shell behind: the loader reports even that.
    for (const [category, owners] of Object.entries(save.inventories || {})) {
        for (const name of Object.keys(owners)) if ((stores.has(category) || stores.has(name)) && !owner(category, name)) delete owners[name];
        if (stores.has(category) && !Object.keys(owners).length) delete save.inventories[category];
    }
    for (const [slot, entry] of Object.entries(save.character?.equipment || {})) if (entry && unreadableWorn(entry)) {
        // Two things parked from one slot: the older one goes to the parked bag.
        const earlier = loose.equipment[slot];
        if (earlier) { const bag = ((loose.inventories.person ??= {}).main_character ??= {}), key = wornKey(earlier); bag[key] = {count: (bag[key]?.count || 0) + 1}; }
        loose.equipment[slot] = entry;
        save.character.equipment[slot] = null;
    }
    for (const field of POINTERS) if (save[field] && mine(save[field]) && !place(save[field])) { loose.pointers[field] = save[field]; save[field] = null; }

    for (const part of ['availability', 'inventories', 'skills']) for (const [name, group] of Object.entries(loose[part])) if (empty(group)) delete loose[part][name];
    if (Object.entries(loose).every(([name, part]) => name === 'stood' ? !part : !Object.keys(part).length)) delete content.loose;
    else content.loose = loose;
    return save;
}
