// LOTM ch1327, ch1342–44 and ch1360. The small desk visit and the
// timing of the restored doorway are original connective play.
import {applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {defineRecord, KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';
import {linkExits, worldLinks} from '../world_substrate.js';

const washroom = 'mi9-washroom', quarters = 'mi9-quarters', lobby = 'utopia-lobby';
const castle = 'sefirah-castle', cellar = 'cathedral-cellar';
const klein = 'klein', wendel = 'wendel', biles = 'biles', courier = 'courier';
const curtain = 'curtain', castleWorms = 'castle-worms', receipt = 'arrival-receipt', subpoena = 'subpoena';
const door = 'washroom-door', threads = 'utopia-threads', castleReach = 'castle-reach', support = 'utopia-support';
const phase = 'utopia_phase', owner = 'utopia_paper_holder', willing = 'utopia_willing';
const received = 'utopia_arrival_recorded', signed = 'utopia_countersigned', reported = 'utopia_record_retained';
const arrivalRecord = 'utopia:arrival-receipt';
const config = {
    packs: ['a.mind', KNOWLEDGE_PACK],
    shared: {properties: [
        ...[phase, owner].map(id => ({id, type: 'label'})),
        ...[willing, received, signed, reported].map(id => ({id, type: 'flag'})),
    ]},
};
const body = (id, place) => ({id, kind: 'body', place, properties: {mind_awake: true, mind_memory: []}});
const thing = (id, place, properties) => ({id, kind: 'thing', place, properties});
function create() {
    return createEngineWorld({...config,
        holders: [
            ...[washroom, quarters, lobby, castle, cellar].map(id => ({id, kind: 'place'})),
            body(klein, cellar), body(wendel, washroom), body(biles, lobby), body(courier, washroom), body(castleWorms, castle),
            thing(curtain, castle), thing(subpoena, washroom, {[owner]: wendel}),
            thing(receipt, lobby, {[owner]: biles, [received]: false, [signed]: false}),
        ],
        links: [{id: door, kind: 'door', from: washroom, to: quarters}],
        lawFields: [
            {id: threads, kind: support, scope: biles, params: {supplier: klein}},
            {id: castleReach, kind: support, scope: klein, params: {supplier: castleWorms}},
        ],
    });
}

const stage = engine => engine.world.holders[klein].properties[phase] ?? 'ordinary';
const where = (engine, holder) => engine.world.holders[holder].place;
const value = (engine, holder, key) => engine.world.holders[holder].properties[key];
const set = (holder, property, value = true) => ({op: 'property', holder, property, value});
const move = (holder, to) => ({op: 'move', holder, to});
const hasSupplier = (engine, subject, supplier) => engine.world.laws.some(row =>
    row.kind === support && row.scope === subject && row.params.supplier === supplier);
const castleReady = engine => hasSupplier(engine, klein, castleWorms) && where(engine, curtain) === where(engine, castleWorms);
const doorTo = engine => worldLinks(engine.world).find(link => link.id === door)?.to;
const atDoor = engine => doorTo(engine) === lobby ? 'Utopia lobby' : 'MI9 quarters';
const visitRecord = at => defineRecord({id: arrivalRecord, subject: {kind: 'fact', id: arrivalRecord},
    true: {holder: receipt, property: received}, believed: {value: true}, source: {kind: 'instruction', by: biles, at}});

function redirect(engine, from, to) {
    if (doorTo(engine) !== from || !castleReady(engine)) throw Error('The Curtain cannot change this doorway.');
    return {op: 'link_set', id: door, to, oneWay: to === lobby};
}
function cross(engine, actor) {
    const exit = linkExits(worldLinks(engine.world), where(engine, actor)).find(row => row.link === door);
    if (!exit) throw Error('There is no open doorway here.');
    if (exit.to === lobby && (actor !== wendel || !value(engine, wendel, willing) ||
        value(engine, subpoena, owner) !== actor || where(engine, subpoena) !== where(engine, actor))) {
        throw Error('Wendel must choose to answer the summons and bring it to the door.');
    }
    return [move(actor, exit.to), ...(actor === wendel ? [move(subpoena, exit.to)] : [])];
}
function desk(engine, counterSign = false) {
    if (!hasSupplier(engine, biles, klein) || where(engine, biles) !== where(engine, wendel)) return [];
    if (counterSign) return value(engine, receipt, owner) === wendel ? [set(receipt, signed)] : [];
    if (value(engine, receipt, received)) throw Error('This arrival already has a receipt.');
    return [set(receipt, received), set(receipt, owner, wendel),
        {op: 'publish', kind: KNOWLEDGE_KINDS.learn, place: where(engine, biles), by: biles,
            detail: {knowledge: {to: wendel, record: visitRecord(engine.world.clock)}}}];
}

const steps = {
    ordinary: {id: 'agree', next: 'agreed', label: 'Wendel agrees to answer the summons',
        detail: 'He brings the court paper to the MI9 washroom.', ops: () => [set(wendel, willing)]},
    agreed: {id: 'graft', next: 'grafted', label: 'Use the Curtain to graft the door to Utopia',
        detail: 'The path changes at the door. Utopia stays where it is.', ops: engine => [redirect(engine, quarters, lobby)]},
    grafted: {id: 'cross', next: 'entered', label: 'Wendel opens the door and steps through',
        detail: 'He follows the opening in front of him, carrying the summons.', ops: engine => cross(engine, wendel)},
    entered: {id: 'register', next: 'recorded', label: 'Have Biles record Wendel’s arrival',
        detail: 'Biles records attendance and hands Wendel the arrival receipt.',
        ops(engine) {
            const work = desk(engine);
            if (!work.length) throw Error('The intake desk cannot take this statement.');
            return work;
        }},
    recorded: {id: 'interruption', next: 'severed', label: 'Continue to the interruption in Utopia',
        detail: 'An interruption cuts the residents’ link to Klein’s true body.',
        ops: () => [{op: 'law_remove', id: threads}]},
    severed: {id: 'ask-again', next: 'failed', label: 'Ask Biles to countersign the receipt',
        detail: 'Wendel brings the same receipt back to the same officer.',
        ops(engine) {
            const work = desk(engine, true);
            if (work.length) throw Error('The desk still has its working link.');
            return work;
        }},
    failed: {id: 'inspect-receipt', next: 'retained', label: 'Check the receipt Wendel already holds',
        detail: 'See what survives the interruption.',
        ops(engine) {
            if (value(engine, receipt, owner) !== wendel || !recordsOf(engine.world, wendel)[arrivalRecord]) {
                throw Error('Wendel must retain the original paper and his account of it.');
            }
            return [set(wendel, reported)];
        }},
    retained: {id: 'lift', next: 'restored', label: 'Have the Castle lift the graft',
        detail: 'The Curtain’s separate help can restore the ordinary doorway.', ops: engine => [redirect(engine, lobby, quarters)]},
    restored: {id: 'check-door', next: 'finished', label: 'Watch the MI9 courier use the restored door',
        detail: 'The courier takes the ordinary route while Wendel stays in Utopia.', ops: engine => cross(engine, courier)},
};
const results = {
    agreed: 'Wendel is ready to testify and has the summons in hand.',
    grafted: 'The door now opens into Utopia. Wendel is still in the washroom.',
    entered: 'The place on the other side of the door is Utopia’s lobby. Wendel meets Biles there.',
    recorded: 'Biles records Wendel’s arrival and hands him the receipt.',
    severed: 'The link between the residents and Klein’s true body falls silent. Biles stops working where he stood.',
    failed: 'Biles is still at the desk. Wendel gets no countersignature.',
    retained: 'Wendel still holds the receipt and can recall who recorded his arrival.',
    restored: 'The Castle lifts the graft. The door leads to the MI9 quarters again. Wendel remains in Utopia.',
    finished: 'The courier comes out in the MI9 quarters. Wendel and his receipt are still in Utopia.',
};
function view(engine) {
    const current = stage(engine), step = steps[current];
    const facts = [
        ['Where the MI9 door leads', atDoor(engine)],
        ['Wendel', where(engine, wendel) === lobby ? 'In Utopia with his summons' : 'At the MI9 washroom'],
    ];
    if (where(engine, wendel) === lobby) facts.push(['Biles’s desk',
        hasSupplier(engine, biles, klein) ? 'Receiving witnesses' : 'Biles is present and the desk has stopped']);
    if (value(engine, receipt, owner) === wendel) facts.push(['Arrival receipt', 'Issued by Biles · held by Wendel']);
    if (value(engine, wendel, reported)) facts.push(['Countersignature', value(engine, receipt, signed) ? 'Received' : 'Still missing']);
    if (current === 'finished') facts.push(['MI9 courier', 'Reached the quarters']);
    return {facts, actions: step ? [{id: step.id, label: step.label, detail: step.detail}] : [], result: results[current]};
}

export const lotmUtopiaRun = {
    title: 'Lord of the Mysteries · A door to Utopia',
    introduction: 'Visit a later period with Klein and a witness summoned to Utopia. Follow the changed doorway and the witness’s arrival.',
    reportResults: false,
    create,
    restore: saved => restoreEngineWorld(saved, config),
    view,
    act(engine, id) {
        const step = steps[stage(engine)];
        if (step?.id !== id) throw Error('That action is unavailable.');
        return applyEngineOps(engine, [...step.ops(engine), set(klein, phase, step.next)], id);
    },
};
