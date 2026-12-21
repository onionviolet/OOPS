import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneChoices} from '../prototypes/world-atlas/scene-choices.mjs';
import {assumptions, currentCandidate, readingChanges, parseSceneReference, pinId, pinScene, readCollection, saveVariant, sceneReference, writePin}
    from '../prototypes/world-atlas/scene-collection.mjs';

test('archived choices stay separate from manual and later readings, including on search', () => {
    const make = (key, taken) => ({shards:[key], detail:{options:[{text:'Take a carriage', locator:'Ch 6', taken}]}});
    const scenes = [make('s7v', false), make('w1s10', true), make('b4s42', null),
        make('lotm1c001', false), make('lotm2c001', false), {shards:['b4s43']}];
    assert.deepEqual(sceneChoices(scenes,{archive:true,query:' CARRIAGE '}),scenes.slice(0,3));
    assert.deepEqual(sceneChoices(scenes,{archive:true,untaken:true}),[scenes[0]]);
    assert.equal(sceneChoices(scenes,{query:'ch 6',untaken:true}).length,3);
    assert.deepEqual(sceneChoices(scenes,{query:'unrecorded'}),[]);
});

const older = '653426d4-97cb-4987-a19f-282e8ff856f2';
const newer = 'c04bbcef-3a54-4a3b-b203-195bee298e94';
function memoryStorage() {
    const data = new Map();
    return {
        get length() { return data.size; },
        key: index => [...data.keys()][index],
        getItem: key => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
        removeItem: key => data.delete(key),
    };
}

test('scene collections keep editions and worlds distinct and leave legacy IDs recoverable', () => {
    const storage = memoryStorage();
    const legacy = JSON.stringify({generation: older, ids: ['legacy-scene']});
    storage.setItem('atlas:choices:lotm', legacy);
    const scene = {id: 'a/b', locator: 'Ch 30', shards: ['w1s11'], detail: {
        options: [{text: 'Rent weekly', taken: true, label: 'S', locator: null}],
        anchors: [{fact: 'weekly rent agreed', value: 12, unit: 'soli'}],
        knowledge: [{text: 'private text outside the projected fields'}],
    }};
    const input = {world: 'lotm', title: 'Lord of Mysteries', scene, generation: older};
    const old = pinScene(input);
    writePin(storage, old, true);
    scene.detail.anchors[0].value = 13;
    const changed = pinScene({...input, generation: newer});
    writePin(storage, changed, true);
    const anotherWorld = pinScene({...input, world: 'coi', generation: newer});
    writePin(storage, anotherWorld, true);

    const collection = readCollection(storage, {snapshot: {readerGeneration: newer}});
    assert.equal(new Set(collection.pins.map(pinId)).size, 3);
    assert.deepEqual(collection.legacy, [{world: 'lotm', generation: older, id: 'legacy-scene'}]);
    assert.equal(collection.pins[0].amounts[0].text, '12 soli');
    assert.equal(collection.pins[1].amounts[0].text, '13 soli');
    assert.equal(collection.pins[0].options[0].locator, null);
    assert.equal('knowledge' in collection.pins[0], false);
    assert.equal(assumptions(old)[0].text, '12 soli');
    const focus = decodeURIComponent(sceneReference('lotm', older, scene.id).split('/').at(-1));
    assert.deepEqual(parseSceneReference(focus), {generation: older, id: 'a/b'});
    assert.equal(parseSceneReference('evidence:["current","a/b"]'), null);
    writePin(storage, old, false);
    assert.equal(readCollection(storage, {}).pins.length, 2);
    assert.equal(storage.getItem('atlas:choices:lotm'), legacy);
});

test('private variant evidence survives pin removal and stale edits cannot overwrite another tab', () => {
    const storage = memoryStorage();
    const pin = pinScene({world: 'lotm', generation: older, scene: {id: 'rent'}});
    writePin(storage, pin, true);
    const value = {entries: [pin], title: 'Flat with weekly renewal', basis: 0, proposed: 'Weekly payment'};
    assert.equal(saveVariant(storage, 'id', value, null), true);
    writePin(storage, pin, false);
    const {id, ...reopened} = readCollection(storage, {}).variants[0];
    assert.equal(id, 'id');
    assert.equal(reopened.entries[0].id, 'rent');
    assert.throws(() => saveVariant(storage, 'id', {...reopened, entries: []}, reopened), /change its source evidence/);
    assert.equal(saveVariant(storage, 'id', {...value, proposed: 'Monthly payment'}, reopened), true);
    assert.equal(saveVariant(storage, 'id', {...value, proposed: 'Lost edit'}, value), false);
    assert.equal(readCollection(storage, {}).variants[0].proposed, 'Monthly payment');
});

test('a refreshed reading must match uniquely and keeps its own evidence levels', () => {
    const entry = pinScene({world:'lotm', generation:older, scene:{id:'rent'}});
    const scene = {id:'rent', detail:{options:[{label:'I', text:'Negotiate', needs:['Credit']}]}, place:'home'};
    const digest = {scenes:[scene], entities:[{id:'home', label:'Flat'}]};
    assert.equal(currentCandidate(entry, older, digest), null);
    assert.equal(currentCandidate(entry, newer, {...digest, scenes:[]}), null);
    assert.equal(currentCandidate(entry, newer, {...digest, scenes:[scene,scene]}), null);
    const next = currentCandidate(entry, newer, digest);
    assert.equal(next.place, 'Flat');
    assert.equal(next.generation, newer);
    assert.deepEqual(assumptions(next).map(row => row.label), ['I','I']);
    assert.equal(entry.options.length, 0);
});

test('reading changes keep duplicate claims and citation-only changes visible', () => {
    const amount = {fact:'Rent', text:'12 soli', locator:'p38'};
    const option = {text:'Ask', label:'I'};
    const before = {amounts:[amount, amount], options:[option]};
    const after = {amounts:[amount, {...amount, locator:null}], options:[{...option, label:'S'}]};
    const changes = readingChanges(before, after);
    assert.deepEqual(changes.removed, [['choice', option], ['amount', amount]]);
    assert.equal(changes.added[0][1].label, 'S');
    assert.equal(changes.added[1][1].locator, null);
    assert.equal(after.amounts.length, 2);
});

test('Desk ties an ungraded mention to one matching outcome without changing the original options', async () => {
    const {deskOptions}=await import('../prototypes/world-atlas/scene-choices.mjs');
    const purchase={text:'Buy',taken:false,locator:'p29',needs:['purchase price']};
    const mention={text:'Buy',taken:null,locator:'p38'};
    const rows=deskOptions([mention,purchase]);
    assert.equal(rows.length,1);
    assert.equal(rows[0].row,purchase);
    assert.deepEqual(rows[0].mentions,[mention]);
    assert.equal(deskOptions([purchase,mention,{...purchase,taken:true,locator:'p33'}]).length,3);
    assert.equal(deskOptions([purchase,{...mention,needs:['another condition']}]).length,2);
});
