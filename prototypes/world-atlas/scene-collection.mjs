// Browser-only authoring records. Each pin belongs to an exact reader generation.
import {recordedOptions} from './scene-choices.mjs';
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
    const options = recordedOptions(scene.detail);
    const {anchors = []} = scene.detail || {};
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

// The link belongs to one reviewed reading. A reused id or different
// alternative must never silently inherit a playable interpretation.
export function studySource(entry) {
    if (entry.world !== 'hp' || entry.id !== 'lr.hp.main.501404' || !entry.shards.includes('hp5c014')) return null;
    const option = entry.options.find(o => o.text === 'do homework before practice' && o.taken === false &&
        o.label === 'S' && o.locator === 'en b5 c14 p94');
    const practice = entry.amounts.find(a => a.fact === 'practice before lunch' &&
        a.locator === 'en b5 c14 p98' && a.text === 'about 2 hour');
    if (!option || !practice || practice.scope !== 'lead' ||
        !entry.options.some(o => o.text === 'practise Quidditch with Ron' && o.taken === true &&
            o.label === 'S' && o.locator === 'en b5 c14 p95')) return null;
    return {basis:assumptions(entry).findIndex(a => a.name === 'Action' && a.locator === option.locator && a.text === option.text),
        practiceMinutes:120, option, practice};
}

export function housingSource(entry) {
    if (entry.world !== 'lotm' || entry.id !== 'lr.lotm.main.1106' || !entry.shards.includes('w1s11')) return null;
    const offer = 'zh 第30章 p29', agreement = 'zh 第30章 p38';
    const option = entry.options.find(o => o.text === 'buy outright' && o.taken === false &&
        o.label === 'S' && o.locator === offer);
    if (!option || !entry.options.some(o => o.text === 'rent weekly and haggle down' && o.taken === true &&
        o.label === 'S' && o.locator === agreement)) return null;
    const terms = [['full purchase price','850 pound',offer], ['deposit','2 pound',agreement],
        ['weekly rent agreed','12 soli',agreement], ['furniture fee agreed','3 penny',agreement]];
    if (!terms.every(([fact,text,locator]) => entry.amounts.some(a =>
        a.fact === fact && a.scope === 'household' && a.text === text && a.locator === locator))) return null;
    return {option, basis:assumptions(entry).findIndex(a => a.name === 'Action' && a.locator === offer && a.text === option.text),
        price:850, deposit:2};
}

export function housingBalance(source, pounds, {pound,soli,weekly}) {
    if (!Number.isSafeInteger(pounds) || pounds < 0 || pounds > 99999) throw Error('Invalid budget');
    if (pound !== 240 || soli !== 12 || weekly !== 12*soli+3) throw Error('Rent rule differs from the reading');
    return {purchase:(pounds-source.price)*pound, rental:(pounds-source.deposit)*pound-weekly};
}
