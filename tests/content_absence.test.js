// A life and its optional content: what is missing is set aside and comes back; nothing is dropped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePackSave, packSaveState, validatePackState, declareSupplementIds} from '../src/content_packs.js';
import {describeAbsence, MissingContentError, parkLoose} from '../src/content_absence.js';

const pack = (id, places, items = [], containers = []) => ({schema: 2, id, title: `Story ${id}`, world: {id: `${id}.world`, label: id},
    locations: places.map(p => ({id: `${id}.${p}`})), items: items.map(i => ({id: `${id}.${i}`, label: i})),
    activities: [], simulation: {containers: containers.map(c => ({category: 'storage', id: `${id}.${c}`}))}});
const FULL = pack('tale', ['hall', 'loft'], ['coin', 'cloak'], ['chest']);
const CUT = pack('tale', ['hall'], ['coin'], []);
const key = (id, extra) => JSON.stringify({id, ...extra});
const defs = d => new Map(d ? [[d.id, d]] : []);

function life(over = {}) {
    const save = {
        'current location': 'Village', last_location_with_bed: 'tale.loft', last_combat_location: null,
        character: {name: 'Mira', equipment: {cape: {id: 'tale.cloak', quality: 120, inventory_key: key('tale.cloak', {quality: 120})}, weapon: null}},
        inventories: {person: {main_character: {[key('Stale bread')]: {count: 3}, [key('tale.cloak', {quality: 90})]: {count: 1}, [key('tale.coin')]: {count: 7}}},
            storage: {'tale.chest': {[key('tale.coin')]: {count: 2}}}},
        locations: {Village: {}, 'tale.hall': {seen: 1}, 'tale.loft': {seen: 2}},
        availabilities: {location: {'tale.hall': true, 'tale.loft': true}, item: {'tale.cloak': true}},
        content_packs: {schema: 1, packs: {}},
        ...over,
    };
    save.content_packs = packSaveState(save.content_packs, defs(FULL));
    return save;
}
const totals = save => {
    const count = {};
    const add = (rows = {}) => { for (const [k, v] of Object.entries(rows)) count[k] = (count[k] || 0) + v.count; };
    add(save.inventories.person.main_character);
    add(save.inventories.storage?.['tale.chest']);
    for (const r of Object.values(save.content_packs.registered)) {
        add(r.kept?.belongings?.inventory);
        for (const owners of Object.values(r.native?.inventories || {})) for (const rows of Object.values(owners)) add(rows);
    }
    for (const e of Object.values(save.character.equipment)) if (e) count[e.inventory_key] = (count[e.inventory_key] || 0) + 1;
    for (const r of Object.values(save.content_packs.registered)) for (const e of Object.values(r.kept?.belongings?.equipment || {})) count[e.inventory_key] = (count[e.inventory_key] || 0) + 1;
    return count;
};

for (const [label, missing] of [['part of a story', CUT], ['a whole pack', null]]) {
    test(`losing ${label} opens the life, keeps every belonging and gives it all back`, () => {
        const original = life();
        const away = preparePackSave(original, defs(missing));
        validatePackState(away.content_packs);
        assert.equal(away['current location'], 'Village');
        assert.deepEqual(Object.keys(away.inventories.person.main_character).filter(k => k.includes('cloak')), [], 'nothing from the missing files stays in the bag');
        assert.equal(away.character.equipment.cape, null);
        assert.equal(away.last_location_with_bed, null);
        assert.equal(away.locations['tale.loft'], undefined);
        assert.deepEqual(totals(away), totals(original), 'nothing is lost');
        assert.equal(away.inventories.person.main_character[key('Stale bread')].count, 3);

        // Saving and opening again while it is still missing changes nothing.
        const saved = {...away, content_packs: packSaveState(away.content_packs, defs(missing))};
        const again = preparePackSave(saved, defs(missing));
        assert.deepEqual(totals(again), totals(original));
        assert.deepEqual(again.content_packs.registered.tale.locationIds, ['tale.hall', 'tale.loft'], 'the save remembers what it had');

        const back = preparePackSave({...again, content_packs: packSaveState(again.content_packs, defs(missing))}, defs(FULL));
        assert.deepEqual(back.inventories, original.inventories);
        assert.deepEqual(back.character.equipment, original.character.equipment);
        assert.deepEqual(back.locations, original.locations);
        assert.deepEqual(back.availabilities, original.availabilities);
        assert.equal(back.last_location_with_bed, 'tale.loft');
        assert.equal(back.content_packs.registered.tale.native, undefined);
    assert.equal(back.content_packs.registered.tale.kept, undefined);
        assert.deepEqual(original, life(), 'the input is never edited');
    });
}

test('something worn since the cloak was put away is not overwritten when it returns', () => {
    const away = preparePackSave(life(), defs(CUT));
    away.character.equipment.cape = {id: 'Sack cape', inventory_key: key('Sack cape')};
    const back = preparePackSave(away, defs(FULL));
    assert.equal(back.character.equipment.cape.id, 'Sack cape');
    assert.equal(back.inventories.person.main_character[key('tale.cloak', {quality: 120})].count, 1);
});

test('standing in a missing place is a real need: it stops, and going home is the player’s choice', () => {
    const inLoft = life({'current location': 'tale.loft'});
    assert.throws(() => preparePackSave(inLoft, defs(CUT)), error => {
        assert.ok(error instanceof MissingContentError);
        assert.equal(error.details.title, 'Story tale');
        assert.equal(error.details.canGoHome, true);
        return true;
    });
    const home = preparePackSave(inLoft, defs(CUT), {goHome: true});
    assert.equal(home['current location'], 'Village');
    assert.equal(home.content_packs.registered.tale.kept.stood, 'tale.loft');
    assert.equal(preparePackSave(home, defs(CUT)).content_packs.registered.tale.kept.stood, 'tale.loft', 'still remembered on the next load');
    assert.deepEqual(totals(home), totals(inLoft));
    // Standing in a place that is still there is no trouble at all.
    assert.equal(preparePackSave(life({'current location': 'tale.hall'}), defs(CUT))['current location'], 'tale.hall');
});

test('a changed story is still refused: renames and unexplained new places are not a removal', () => {
    for (const changed of [pack('tale', ['hall', 'attic'], ['coin', 'cloak'], ['chest']), pack('tale', ['hall', 'loft'], ['coin', 'cloak'], ['trunk'])])
        assert.throws(() => preparePackSave(life(), defs(changed)), /migration/);
});

test('files added after a life was first saved without them are accepted when they say what they add', () => {
    const early = {...life(), content_packs: packSaveState({schema: 1, packs: {}}, defs(pack('saga', ['door'])))};
    const later = pack('saga', ['door', 'tower'], ['key']);
    assert.throws(() => preparePackSave(early, defs(later)), /migration/);
    declareSupplementIds('saga', {locationIds: ['saga.tower'], itemIds: ['saga.key']});
    assert.deepEqual(preparePackSave(early, defs(later)).content_packs.registered.saga.locationIds, ['saga.door', 'saga.tower']);
});

test('the welcome card speaks only of what this life actually had', () => {
    const untouched = life({inventories: {person: {main_character: {}}, storage: {}}, character: {name: 'Mira', equipment: {}}, last_location_with_bed: null});
    assert.deepEqual(describeAbsence(preparePackSave(untouched, defs(CUT))).filter(r => r.touched), []);
    const [row] = describeAbsence(preparePackSave(life(), defs(CUT)));
    assert.equal(row.touched, true);
    assert.equal(row.title, 'Story tale');
    assert.equal(row.belongings, 1 + 1 + 2, 'cloak in the bag, cloak worn, coins in the chest; loose coins are still a known item');
    assert.equal(row.places, 1, 'the loft');
});

test('records no pack claims are parked in the save and come back once readable', () => {
    const loose = key('book.hp.lead.w9_flamel.card'), graded = key('book.hp.lead.w9_flamel.card', {quality: 120});
    const original = {'current location': 'Village', last_location_with_bed: 'lotm.place.cast-1',
        character: {equipment: {cape: {id: 'book.hp.lead.w8_mirror.cloak', inventory_key: key('book.hp.lead.w8_mirror.cloak')}}},
        locations: {Village: {}, 'lotm.place.cast-1': {killed: 3}},
        availabilities: {location: {'lotm.place.cast-1': true}, item: {'book.hp.lead.w7_halloween.nimbus': true, 'Rat pelt': true}, achievement: {'Old name': true}, textline: {'book.hp.x.line': true}},
        inventories: {person: {main_character: {[loose]: {count: 2}, [graded]: {count: 1}, [key('Rat pelt')]: {count: 4}}}, storage: {'book.su.box': {[loose]: {count: 9}}}},
        content_packs: {schema: 1, packs: {}}};
    const without = {place: id => !id.includes('.'), item: k => !JSON.parse(k).id.includes('.'), known: (category, id) => category === 'achievement' || !id.includes('.')};
    const with_ = {place: () => true, item: () => true, known: () => true};
    const away = parkLoose(structuredClone(original), without);
    validatePackState(away.content_packs);
    assert.deepEqual(away.availabilities.location, {});
    assert.equal(away.content_packs.loose.availability.location['lotm.place.cast-1'], true, 'the unlocked flag is kept as a flag');
    assert.deepEqual(away.content_packs.loose.locations['lotm.place.cast-1'], {killed: 3});
    assert.equal(away.content_packs.loose.availability.textline['book.hp.x.line'], true, 'any category, without trouble');
    assert.equal(away.availabilities.achievement['Old name'], true);
    assert.equal(away.character.equipment.cape, null);
    assert.deepEqual(Object.keys(away.inventories.person.main_character), [key('Rat pelt')]);
    assert.deepEqual(parkLoose(structuredClone(away), without), away, 'loading again changes nothing');
    const back = parkLoose(structuredClone(away), with_);
    assert.deepEqual(back, {...original, content_packs: {schema: 1, packs: {}}});

    // Something else worn in the meantime stays on; the parked cloak goes to the bag.
    const changed = structuredClone(away);
    changed.character.equipment.cape = {id: 'Sack cape'};
    const later = parkLoose(changed, with_);
    assert.equal(later.character.equipment.cape.id, 'Sack cape');
    assert.equal(later.inventories.person.main_character[key('book.hp.lead.w8_mirror.cloak')].count, 1);
    assert.equal(describeAbsence(away).find(r => r.id === 'loose').belongings, 2 + 1 + 9 + 1);
});

test('a build that only knows the older records cannot drop parked belongings', () => {
    const away = preparePackSave(life(), defs(CUT));
    // What the earlier build does with files present: restore \`native\`, delete it whole, keep the rest of the record.
    const older = structuredClone(away);
    delete older.content_packs.registered.tale.native;
    older.content_packs = packSaveState(older.content_packs, defs(FULL));
    const back = preparePackSave(older, defs(FULL));
    assert.equal(back.inventories.person.main_character[key('tale.cloak', {quality: 90})].count, 1);
    assert.equal(back.character.equipment.cape.id, 'tale.cloak');
});

test('parked belongings written under the first layout are still returned', () => {
    const away = preparePackSave(life(), defs(CUT));
    const row = away.content_packs.registered.tale;
    row.native = {...row.native, ...row.kept};
    delete row.kept;
    const back = preparePackSave(away, defs(FULL));
    assert.equal(back.character.equipment.cape.id, 'tale.cloak');
    assert.equal(back.inventories.person.main_character[key('tale.cloak', {quality: 90})].count, 1);
    assert.equal(back.content_packs.registered.tale.kept, undefined);
});

test('only what the loader reported is parked, and it stays parked on the next ordinary load', () => {
    const tin = key('Old ration tin'), blade = key('Long sword', {components: {head: 'Lost blade', handle: 'Ash handle'}});
    const save = {'current location': 'Village', character: {equipment: {weapon: {components: {head: 'Lost blade', handle: 'Ash handle'}, inventory_key: blade}}},
        locations: {Village: {}, 'Old mill': {seen: 1}, 'Renamed camp': {seen: 2}}, availabilities: {location: {'Old mill': true}},
        inventories: {person: {main_character: {[tin]: {count: 2}, [blade]: {count: 1}, [key('Legacy bread')]: {count: 3}}}, storage: {'Old chest': {[key('Rat pelt')]: {count: 4}}}}};
    const known = ['Rat pelt', 'Ash handle', 'Long sword'];
    const world = {place: id => id === 'Village', item: k => { const v = JSON.parse(k); return Object.values(v.components || {id: v.id}).every(part => known.includes(part)); },
        known: (category, id) => id === 'Village', owner: (category, id) => id === 'main_character'};
    const named = [{kind: 'place', name: 'Old mill'}, {kind: 'belonging', name: 'Old ration tin'}, {kind: 'belonging', name: 'Lost blade'}, {kind: 'store of goods', name: 'Old chest'}];
    const chosen = parkLoose(structuredClone(save), {...world, named});
    assert.deepEqual(Object.keys(chosen.inventories.person.main_character), [key('Legacy bread')], 'something the loader did not report is left for it to rename or report');
    assert.deepEqual(Object.keys(chosen.locations), ['Village', 'Renamed camp']);
    assert.equal(chosen.character.equipment.weapon, null);
    assert.ok(!('Old chest' in chosen.inventories.storage), 'no empty shell for the loader to report');
    assert.deepEqual(parkLoose(structuredClone(chosen), world), chosen, 'nothing unreadable is handed back on the next open');
    const back = parkLoose(structuredClone(chosen), {place: () => true, item: () => true, known: () => true, owner: () => true});
    assert.equal(back.inventories.person.main_character[tin].count, 2);
    assert.equal(back.inventories.person.main_character[blade].count, 1);
    assert.equal(back.character.equipment.weapon.inventory_key, blade);
    assert.equal(back.inventories.storage['Old chest'][key('Rat pelt')].count, 4);
    assert.deepEqual(back.locations['Old mill'], {seen: 1});
});
