// ORV ch36, ch37 and ch43, supplied English EPUB. The optional seat
// connects three source moments and gives Heewon a private conversation.
import {applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {defineRecord, KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';
import {WORLD_QUANTITIES} from '../world_quantities.js';

const station = 'chungmuro', theatre = 'theatre', stairs = 'station-stairs';
const reader = 'dokja', sangah = 'sangah', pildu = 'pildu', heewon = 'heewon';
const broker = 'bihyung', sponsor = 'defense-master', buyer = 'prophet-customer', form = 'contract';
const coin = 'stock:orv-coin', potion = 'stock:orv-potion', command = 'stock:orv-command';
const phase = 'orv_phase', gold = 'orv_gold', magic = 'orv_magic_restored', safe = 'orv_party_clear';
const signed = 'orv_signed', supportRequested = 'orv_support_requested', owner = 'orv_contract_owner';
const counterparty = 'orv_contract_counterparty', subject = 'orv_contract_subject';
const onlyTwo = 'orv_only_two', paidTip = 'orv_paid_tip', foresight = 'orv_partial_foresight', heewonInBook = 'orv_heewon_in_book';
const remember = 'orv:remembered-theatre', witness = 'orv:paid-theatre-tip';
const disclosure = 'orv:partial-foresight', absence = 'orv:heewon-absent';
const goldPrice = 5000, suppliesPrice = 15000;
const config = {
    packs: ['a.mind', KNOWLEDGE_PACK],
    shared: {quantities: [WORLD_QUANTITIES.stock], properties: [
        ...[phase, owner, counterparty, subject].map(id => ({id, type: 'label'})),
        ...[gold, magic, safe, signed, supportRequested, onlyTwo, paidTip, foresight, heewonInBook].map(id => ({id, type: 'flag'})),
    ]},
};
const place = id => ({id, kind: 'place'});
function person(id, place, {quantities, properties, memories = []} = {}) {
    return {id, kind: 'body', place, quantities, properties: {...properties, mind_awake: true, mind_memory: memories.map(record => record.id)},
        state: {[KNOWLEDGE_PACK]: {records: Object.fromEntries(memories.map(record => [record.id, record]))}}};
}
function fact(id, holder, property, value, source) {
    return defineRecord({id, subject: {kind: 'fact', id}, true: {holder, property}, believed: {value}, source});
}
function create() {
    const recollection = {kind: 'recollection', by: reader};
    return createEngineWorld({...config, holders: [
        place(station), {...place(theatre), properties: {[onlyTwo]: false}}, place(stairs),
        person(reader, station, {quantities: {[coin]: 21000, [potion]: 0, [command]: 0},
            properties: {[foresight]: true, [heewonInBook]: false}, memories: [
                fact(remember, theatre, onlyTwo, true, recollection),
                fact(disclosure, reader, foresight, true, recollection),
                fact(absence, reader, heewonInBook, false, recollection),
            ]}),
        person(sangah, station, {quantities: {[potion]: 0}}),
        person(pildu, station, {quantities: {[potion]: 0}, properties: {[magic]: false, [safe]: false}}),
        person(heewon, theatre), person(broker, station, {quantities: {[coin]: 0, [potion]: 10}}),
        {id: sponsor, kind: 'thing', place: station, properties: {[supportRequested]: true}},
        {id: form, kind: 'thing', place: station, properties: {[signed]: false, [owner]: broker}},
        person(buyer, theatre, {properties: {[paidTip]: true}, memories: [
            fact(witness, buyer, paidTip, true, {kind: 'instruction', by: 'prophets'}),
        ]}),
    ]});
}
const stage = engine => engine.world.holders[reader].properties[phase] ?? 'arrival';
const value = (engine, holder, key) => engine.world.holders[holder].properties[key];
const stock = (engine, holder, quantity) => engine.world.holders[holder].quantities[quantity];
const nearby = (engine, from, to) => engine.world.holders[from].place === engine.world.holders[to].place;
const mark = (holder, property, value = true) => ({op: 'property', holder, property, value});
const change = (holder, quantity, amount) => ({op: 'add', holder, quantity, amount});
const move = (holder, to) => ({op: 'move', holder, to});
function handOver(engine, from, to, quantity, amount) {
    if (stock(engine, from, quantity) < amount || !nearby(engine, from, to)) throw Error('The payment or handover is unavailable here.');
    return [change(from, quantity, -amount), change(to, quantity, amount)];
}
function tell(engine, from, to, record) {
    if (!nearby(engine, from, to) || !recordsOf(engine.world, from)[record]) {
        throw Error('This speaker cannot pass that account to this listener.');
    }
    return {op: 'publish', kind: KNOWLEDGE_KINDS.teach, place: engine.world.holders[from].place, by: from,
        detail: {knowledge: {from, to, record, at: engine.world.clock}}};
}

const steps = {
    arrival: [{id: 'upgrade', next: 'gold', label: 'Pay 5,000 coins for Gold membership', detail: 'Open the rest of Bihyung’s shop.',
        ops: engine => [...handOver(engine, reader, broker, coin, goldPrice), mark(reader, gold)]}],
    gold: [{id: 'buy', next: 'bought', label: 'Buy the contract and ten recovery potions', detail: 'Pay 15,000 coins from your saved balance.',
        ops(engine) {
            if (!value(engine, reader, gold) || value(engine, form, owner) !== broker) throw Error('This stock requires Gold membership.');
            return [...handOver(engine, reader, broker, coin, suppliesPrice), ...handOver(engine, broker, reader, potion, 10),
                mark(form, owner, reader)];
        }}],
    bought: [{id: 'sign', next: 'signed', label: 'Accept the Defense Master’s terms',
        detail: 'Keep Gong Pildu alive and help him grow. Gain up to ten commands a day for five years, with no automatic renewal.',
        ops(engine) {
            if (!value(engine, sponsor, supportRequested) || value(engine, form, owner) !== reader || value(engine, form, signed) ||
                !nearby(engine, sponsor, reader)) throw Error('The Defense Master’s offer is unavailable.');
            return [mark(form, signed), mark(form, counterparty, sponsor), mark(form, subject, pildu),
                change(reader, command, 10)];
        }}],
    signed: [{id: 'send-aid', next: 'supplied', label: 'Give Yoo Sangah one potion for Gong Pildu',
        detail: 'She carries the paid supply to him. Gong Pildu drinks it.',
        ops(engine) {
            const handoff = handOver(engine, reader, sangah, potion, 1);
            if (!nearby(engine, sangah, pildu) || value(engine, pildu, magic)) throw Error('Gong Pildu cannot take the potion.');
            return [...handoff, change(sangah, potion, -1), change(pildu, potion, 1), change(pildu, potion, -1), mark(pildu, magic)];
        }}],
    supplied: [{id: 'order', next: 'intervened', label: 'Tell Gong Pildu to keep your party clear of the turrets',
        detail: 'Use one command from the signed terms.',
        ops(engine) {
            if (!value(engine, form, signed) || value(engine, form, subject) !== pildu || !value(engine, pildu, magic) || stock(engine, reader, command) < 1 ||
                !nearby(engine, reader, pildu)) throw Error('The protective order is unavailable.');
            return [change(reader, command, -1), mark(pildu, safe)];
        }}],
    intervened: [{id: 'approach', next: 'lobby', label: 'Head to the theatre at Exit 1',
        detail: 'Check the place you remember from Ways of Survival.',
        ops(engine) {
            if (!value(engine, pildu, safe)) throw Error('The route past Gong Pildu is still unsafe.');
            return [move(reader, theatre)];
        }}],
    lobby: [{id: 'listen', next: 'diverged', label: 'Listen to the voices upstairs',
        detail: 'Find out who reached the lobby ahead of you.', ops: engine => [tell(engine, buyer, reader, witness)]}],
    diverged: [{id: 'later', next: 'private', label: 'Later, take the stairs with Jung Heewon',
        detail: 'She asks how much you know about what is coming.', ops: () => [move(reader, stairs), move(heewon, stairs)]}],
    private: [
        {id: 'tell-heewon', next: 'told', label: 'Tell Heewon you know part of the future',
            detail: 'Answer her question about her future and say what you actually read.',
            ops: engine => [tell(engine, reader, heewon, disclosure), tell(engine, reader, heewon, absence)]},
        {id: 'stay-quiet', next: 'quiet', label: 'Leave her question unanswered',
            detail: 'Keep your knowledge to yourself for this visit.', ops: () => []},
    ],
};
const results = {
    gold: 'Bihyung opens the Gold listings.',
    bought: 'You have the blank agreement and ten recovery potions. Payment alone gives you no command over Gong Pildu.',
    signed: 'The Defense Master agrees. You owe support for Gong Pildu’s survival and growth. The signed agreement gives you authority over him.',
    supplied: 'Yoo Sangah delivers the potion. Gong Pildu drinks it, his magic returns, and his turrets rise again.',
    intervened: 'Gong Pildu obeys. His turrets keep clear of your party.',
    lobby: 'From the lobby you hear other people talking upstairs.',
    diverged: 'Strangers reached the theatre and already know what they came for. One says they paid the prophets 1,000 coins for that tip.',
    private: 'Heewon asks how you knew. The two of you have a moment away from the others.',
    told: 'Heewon hears what you can honestly say. She asks about her own future, and you tell her you never read one for her.',
    quiet: 'You keep the source of your knowledge to yourself. Heewon leaves with her question still open.',
};

function view(engine) {
    const current = stage(engine);
    const known = recordsOf(engine.world, reader), heard = recordsOf(engine.world, heewon);
    const facts = [['Coins', stock(engine, reader, coin).toLocaleString('en-US')]];
    if (value(engine, form, owner) === reader) facts.push(['Recovery potions you carry', String(stock(engine, reader, potion))]);
    if (value(engine, form, signed)) facts.push(['Commands left today', String(stock(engine, reader, command)) + ' of 10']);
    if (value(engine, pildu, magic)) facts.push(['Gong Pildu’s magic', 'Recovered']);
    if (value(engine, pildu, safe)) facts.push(['Your party', 'Clear of Gong Pildu’s turrets']);
    if (known[remember]?.believed.value) facts.push(['Your memory of the theatre', 'At this point, only you and Yoo Joonghyuk should know about the hidden theatre.']);
    if (known[witness]?.believed.value) facts.push(['What you heard in the lobby', 'A stranger says the prophets sold them the location.']);
    if (heard[disclosure]?.source.by === reader) facts.push(['What you told Heewon',
        heard[absence]?.believed.value === false ? 'You know part of the future. You have no account of hers.' : 'You know part of the future.']);
    return {facts, actions: (steps[current] ?? []).map(({id, label, detail}) => ({id, label, detail})), result: results[current]};
}

export const orvChungmuroRun = {
    title: 'Omniscient Reader · Familiar tracks',
    introduction: 'Take Kim Dokja’s seat in Chungmuro. Use the coins he saved and find out where the novel stops predicting who arrives.',
    reportResults: false,
    create,
    restore: saved => restoreEngineWorld(saved, config),
    view,
    act(engine, id) {
        const action = steps[stage(engine)]?.find(step => step.id === id);
        if (!action) throw Error('That action is unavailable.');
        return applyEngineOps(engine, [...action.ops(engine), mark(reader, phase, action.next)], id);
    },
};
