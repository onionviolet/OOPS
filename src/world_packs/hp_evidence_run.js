// B6 ch17 and ch22–23, B7 ch33, B2 ch13 inform separate archive objects.
// The examination visit and lending sequence are original connective play.
import {applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {defineRecord, KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';

const office = 'office', cabinet = 'cabinet', student = 'student';
const altered = 'clouded-vial', fuller = 'second-vial', portrait = 'portrait', diary = 'diary';
const progressKey = 'evidence_case_progress';
const config = {
    packs: ['a.mind', KNOWLEDGE_PACK],
    shared: {properties: [{id: progressKey, type: 'label'}, {id: 'evidence_account', type: 'label'}]},
};
const labels = {
    [altered]: 'First Pensieve memory',
    [fuller]: 'Second Pensieve memory',
    [portrait]: 'Portrait’s reply',
    [diary]: 'Diary’s reply',
};
const accounts = {
    [altered]: 'Fog and a broken exchange obscure the part of the conversation you came to hear.',
    [fuller]: 'The discussion continues across the missing exchange. The speakers discuss dividing a soul.',
    [portrait]: 'The portrait repeats guidance it was taught and sends you to the archivist for the keeper’s records.',
    [diary]: 'The hand on the page calls itself T. M. Riddle and attributes an old incident to another pupil.',
};
const key = id => `archive:${id}`;
const stage = engine => engine.world.holders[student].properties[progressKey] ?? 'arrival';
const setPhase = value => ({op: 'property', holder: student, property: progressKey, value});
const move = (holder, to) => ({op: 'move', holder, to});
function carrier(id, place) {
    const record = defineRecord({
        id: key(id), subject: {kind: 'fact', id: key(id)},
        true: {holder: id, property: 'evidence_account'}, believed: {value: accounts[id]},
        source: {kind: id === portrait ? 'instruction' : 'recollection'},
    });
    return {id, kind: 'thing', place, properties: {evidence_account: accounts[id]},
        state: {[KNOWLEDGE_PACK]: {records: {[record.id]: record}}}};
}
function create() {
    return createEngineWorld({...config, holders: [
        {id: office, kind: 'place'}, {id: cabinet, kind: 'place'},
        {id: student, kind: 'body', place: office, properties: {mind_awake: true, mind_memory: []}},
        {id: 'pensieve', kind: 'thing', place: office},
        carrier(altered, cabinet), carrier(fuller, cabinet), carrier(portrait, office), carrier(diary, office),
    ]});
}
function observe(engine, source) {
    const here = engine.world.holders[student].place;
    if (engine.world.holders[source].place !== here ||
        ((source === altered || source === fuller) && engine.world.holders.pensieve.place !== here)) {
        throw Error('Bring the evidence and its means of reading to the same room.');
    }
    return {op: 'publish', kind: KNOWLEDGE_KINDS.teach, place: here, by: source,
        detail: {knowledge: {from: source, to: student, record: key(source), at: engine.world.clock}}};
}
const actions = {
    arrival: {id: 'offer', next: 'at-basin', label: 'Ask the archivist for the first phial',
        detail: 'The archivist brings the stored memory to the school Pensieve.', ops: () => [move(altered, office)]},
    'at-basin': {id: 'view-first', next: 'clouded', label: 'Enter the first memory',
        detail: 'Watch what this vial actually contains.', ops: engine => [observe(engine, altered)]},
    clouded: {id: 'ask-portrait', next: 'guided', label: 'Ask the portrait where to look next',
        detail: 'Hear what the representation remembers being taught.', ops: engine => [observe(engine, portrait)]},
    guided: {id: 'ask-diary', next: 'answered', label: 'Write a question in the diary',
        detail: 'Give the responding book a chance to state its account.', ops: engine => [observe(engine, diary)]},
    answered: {id: 'request-copy', next: 'second', label: 'Ask for the later memory',
        detail: 'Return the first vial. The archivist brings the memory the witness later supplied.',
        ops: () => [move(altered, cabinet), move(fuller, office)]},
    second: {id: 'view-second', next: 'compared', label: 'Enter the later memory',
        detail: 'Compare the exchange with the earlier gap.', ops: engine => [observe(engine, fuller)]},
    compared: {id: 'file-note', next: 'complete', label: 'File the accounts with their sources',
        detail: 'Return the second vial and tell the archivist which claims the visit supports.', ops: () => [move(fuller, cabinet)]},
};
const results = {
    'at-basin': 'The archivist has brought one phial to the basin.',
    clouded: 'The fog cuts the exchange short. The first memory leaves the question open.',
    guided: 'The painted speaker can pass on learned guidance. The archivist still holds the records.',
    answered: 'The diary answers in writing. The accusation is the diary’s account.',
    second: 'The archivist returns the first vial to the cabinet and brings the later one.',
    compared: 'The later memory supplies part of the conversation that the first one obscured.',
    complete: 'The archivist accepts your record. The two memories support the comparison. You recorded the portrait’s guidance and left the diary’s accusation unverified. Both phials are back in the cabinet.',
};

function view(engine) {
    const phase = stage(engine), known = recordsOf(engine.world, student);
    const facts = [
        ['Pensieve phials', [altered, fuller].some(id => engine.world.holders[id].place === office) ? 'One at the basin' : 'Kept by the archivist'],
        ...Object.entries(labels).flatMap(([id, label]) => known[key(id)] ? [[label, known[key(id)].believed.value]] : []),
    ];
    const action = actions[phase];
    return {facts, actions: action ? [{id: action.id, label: action.label, detail: action.detail}] : [], result: results[phase]};
}

export const hpEvidenceRun = {
    title: 'Hogwarts · Sources and witnesses',
    introduction: 'An optional later-book archive visit. Compare evidence kept in a vessel, a painted witness and a book that answers. Progress belongs to this visit.',
    reportResults: false,
    create,
    restore: saved => restoreEngineWorld(saved, config),
    view,
    act(engine, id) {
        const action = actions[stage(engine)];
        if (action?.id !== id) throw Error('That action is unavailable.');
        return applyEngineOps(engine, [...action.ops(engine), setPhase(action.next)], id);
    },
};
