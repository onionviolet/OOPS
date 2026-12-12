// Browser-only authoring records. Each pin belongs to an exact reader generation.
const LEGACY = 'atlas:choices:';
const PIN = 'atlas:choice-pin:1:';
const VARIANT = 'atlas:choice-variant:1:';
const GENERATION = /^[a-f0-9-]{36}$/;
const WORLD = /^[a-z0-9-]+$/;

export const collectionRoute = '#workbench/drafts/variants';
export const generationOf = data => data.snapshot?.readerGeneration || 'legacy';
export const pinId = entry => JSON.stringify([entry.world, entry.generation, entry.id]);

export function sceneReference(world, generation, id) {
    return '#world/' + world + '/reader-scenes/evidence:' + encodeURIComponent(JSON.stringify([generation, id]));
}

export const validReaderGeneration = value => typeof value === 'string' && (value === 'legacy' || GENERATION.test(value));

export function parseSceneReference(focus) {
    try {
        const [generation, id] = JSON.parse(focus.slice('evidence:'.length));
        if (validReaderGeneration(generation) && typeof id === 'string' && id) return {generation, id};
    } catch {}
    return null;
}

const amount = row => [row.approx ? 'about' : '', row.value, row.unit].filter(v => v != null && v !== '').join(' ');

export function pinScene({world, generation, scene, title, place}) {
    const {options = [], anchors = []} = scene.detail || {};
    return {world, generation, id: scene.id, title, place, locator: scene.locator || null, shards: [...(scene.shards || [])],
        options: options.map(({text, needs, taken, label, locator}) => ({text, needs: [...(needs || [])], taken, label, locator})),
        amounts: anchors.map(row => ({fact: row.fact, text: amount(row), scope: row.scope, locator: row.locator}))};
}

export function assumptions(entry) {
    return [
        ...entry.amounts.map(row => ({name: row.fact, text: row.text, locator: row.locator})),
        ...entry.options.flatMap(row => [
            {name: 'Action', label: row.label, text: row.text, locator: row.locator},
            ...row.needs.map(text => ({name: 'Requirement', label: row.label, text, locator: row.locator})),
        ]),
    ].filter(row => row.text);
}

// A matching id is a candidate only. Never update saved evidence in place.
export function currentCandidate(entry, generation, digest) {
    if (!digest || generation === entry.generation) return null;
    const matches = digest.scenes.filter(scene => scene.id === entry.id);
    if (matches.length !== 1) return null;
    const scene = matches[0];
    const place = digest.entities.find(entity => entity.id === scene.place)?.label || scene.place;
    return pinScene({world: entry.world, title: entry.title, generation, scene, place});
}

// Compare full observations, including multiplicity. A changed locator or
// evidence level matters even if the wording stayed the same.
export function readingChanges(before, after) {
    const rows = entry => [...entry.options.map(o => ['choice', o]), ...entry.amounts.map(a => ['amount', a])];
    const added = rows(after), removed = [];
    for (const row of rows(before)) {
        const i = added.findIndex(r => JSON.stringify(r) === JSON.stringify(row));
        if (i < 0) removed.push(row);
        else added.splice(i, 1);
    }
    return {removed, added};
}

function stored(storage, prefix) {
    const rows = [];
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key?.startsWith(prefix)) continue;
        rows.push([key.slice(prefix.length), JSON.parse(storage.getItem(key))]);
    }
    return rows;
}

export function readCollection(storage, data) {
    const pins = stored(storage, PIN).map(([, row]) => row);
    const variants = stored(storage, VARIANT).map(([id, row]) => ({...row, id}));
    const legacy = stored(storage, LEGACY).flatMap(([world, row]) => {
        if (!row || !WORLD.test(world) || !Array.isArray(row.ids)) return [];
        const generation = row.generation && row.generation === data.snapshot?.builtAt ? generationOf(data) : row.generation;
        return [...new Set(row.ids)].filter(id => typeof id === 'string').map(id => ({world, generation, id}));
    });
    return {pins, variants, legacy};
}

export function writePin(storage, entry, collected) {
    const key = PIN + pinId(entry);
    if (collected && storage.getItem(key) == null) storage.setItem(key, JSON.stringify(entry));
    if (!collected) storage.removeItem(key);
}

export function saveVariant(storage, id, value, expected) {
    const key = VARIANT + id;
    const existing = storage.getItem(key);
    if (existing !== (expected ? JSON.stringify(expected) : null)) return false;
    if (expected && JSON.stringify(expected.entries) !== JSON.stringify(value.entries)) {
        throw Error('Create a new variant to change its source evidence.');
    }
    storage.setItem(key, JSON.stringify(value));
    return true;
}
