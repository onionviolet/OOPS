// Supplied English EPUB, ch156–157 and ch210. Two scene cuts preserve
// the supported costs and consequences without replaying the entire fights.
import {applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {defineRecord, KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';
import {WORLD_QUANTITIES} from '../world_quantities.js';

const castle = 'dark-castle', complex = 'industrial-complex', factory = 'factory';
const dokja = 'dokja', brocade = 'brocade', tentacio = 'tentacio', hyunsung = 'hyunsung', nobles = 'nobles';
const memory = 'brocade-memory', story = 'bug-slaughter';
const probability = 'energy:orv-memory-probability', memoryPurse = 'stock:orv-memory-coin-purse';
const coins = 'stock:orv-coin', magic = 'energy:orv-fight-magic';
const phase = 'orv_story_phase', credited = 'orv_story_owner', grade = 'orv_story_grade', name = 'orv_name_in_memory';
const fell = 'orv_tentacio_defeated', braced = 'orv_scenario_cap', wall = 'orv_fourth_wall';
const fragile = 'orv_fragile_body', exile = 'orv_exile_accelerated', status = 'orv_local_status';
const restraint = 'story-restraint', earlyRestraint = 'tentacio-restraint', laterRestraint = 'dokja-restraint';
const account = 'orv:brocade-memory';
const capCost = 116400, encounterReward = 30000;
const config = {
    packs: ['a.mind', KNOWLEDGE_PACK],
    shared: {quantities: [WORLD_QUANTITIES.stock, WORLD_QUANTITIES.energy],
        properties: [
            ...[phase, credited, grade, name].map(id => ({id, type: 'label'})),
            ...[fell, braced, wall, fragile, exile].map(id => ({id, type: 'flag'})),
            {id: status, type: 'level', min: 0, max: 3},
        ],
    },
};
const body = (id, place, quantities, properties) => ({id, kind: 'body', place, quantities,
    properties: {...properties, mind_awake: true, mind_memory: []}});
function create() {
    return createEngineWorld({...config, holders: [
        ...[castle, complex, factory].map(id => ({id, kind: 'place'})),
        body(dokja, castle, {[coins]: 120000, [magic]: 1}, {[wall]: true, [status]: 3}),
        body(hyunsung, castle, {}, {[status]: 1}),
        body(brocade, castle, {[probability]: 1, [memoryPurse]: 1}),
        body(tentacio, castle, {}, {[status]: 2}),
        body(nobles, complex, {}, {[status]: 2}),
        {id: memory, kind: 'thing', place: castle, properties: {[name]: 'yoo-joonghyuk'}},
        {id: story, kind: 'thing', place: castle, properties: {[credited]: tentacio, [grade]: 'historical'}},
    ]});
}

const where = (engine, holder) => engine.world.holders[holder].place;
const property = (engine, holder, id) => engine.world.holders[holder].properties[id];
const stock = (engine, holder, key) => engine.world.holders[holder].quantities[key];
const stage = engine => property(engine, dokja, phase) ?? 'arrival';
const set = (holder, property, value = true) => ({op: 'property', holder, property, value});
const change = (holder, quantity, amount) => ({op: 'add', holder, quantity, amount});
const move = (holder, to) => ({op: 'move', holder, to});
const boundBy = (engine, id, target) => engine.world.laws.some(law => law.id === id && law.scope === target);

function showMemory(engine) {
    if (where(engine, dokja) !== where(engine, brocade) || stock(engine, brocade, probability) < 1 ||
        stock(engine, brocade, memoryPurse) < 1 || recordsOf(engine.world, dokja)[account]) {
        throw Error('Brocade’s memory needs both her allocated Probability and her purse.');
    }
    const record = defineRecord({id: account, subject: {kind: 'fact', id: account}, true: {holder: memory, property: name},
        believed: {value: property(engine, memory, name)}, source: {kind: 'observation', by: brocade, at: engine.world.clock}});
    return [change(brocade, probability, -1), change(brocade, memoryPurse, -1),
        {op: 'publish', kind: KNOWLEDGE_KINDS.learn, place: where(engine, dokja), by: brocade, detail: {knowledge: {to: dokja, record}}}];
}
function tellStory(engine, teller, target, impression) {
    const standing = property(engine, teller, status);
    if (property(engine, story, credited) !== teller || property(engine, story, grade) !== 'historical' ||
        standing < 2 || standing <= property(engine, target, status) || where(engine, teller) !== where(engine, target)) {
        throw Error('Bug Slaughter needs its holder, sufficient status and a weaker target here.');
    }
    return {op: 'law_add', field: {id: impression, kind: restraint, scope: target, source: story, params: {teller}}};
}

const steps = {
    arrival: {id: 'see-memory', next: 'learned', label: 'Accept Brocade’s offer to show her memory',
        detail: 'She spends her allotted Probability and pays from her own coin purse. Only Dokja sees the account.',
        ops: showMemory},
    learned: {id: 'face-tentacio', next: 'standing', label: 'Stand your ground as Tentacio tells his Story',
        detail: 'Keep your footing and see what happens to Hyunsung.',
        ops(engine) {
            if (!property(engine, dokja, wall)) throw Error('Dokja’s Fourth Wall is unavailable.');
            return [tellStory(engine, tentacio, hyunsung, earlyRestraint)];
        }},
    standing: {id: 'raise-cap', next: 'raised', label: 'Spend 116,400 coins to reach the scenario limit',
        detail: 'Draw on Dokja’s own purse to raise all four stats to level 90.',
        ops(engine) {
            if (stock(engine, dokja, coins) < capCost) throw Error('Dokja cannot afford these stat increases.');
            return [change(dokja, coins, -capCost), set(dokja, braced)];
        }},
    raised: {id: 'defeat-tentacio', next: 'won', label: 'Use Kyrgios’s Electrification with Blade of Faith',
        detail: 'The prepared Bookmark fits after Miniaturization. The fight uses the rest of your magic.',
        ops(engine) {
            if (!property(engine, dokja, braced) || !boundBy(engine, earlyRestraint, hyunsung) || stock(engine, dokja, magic) < 1 ||
                where(engine, tentacio) !== where(engine, dokja)) throw Error('Dokja cannot finish this encounter with Electrification.');
            return [change(dokja, magic, -1), set(tentacio, fell), {op: 'law_remove', id: earlyRestraint}, change(dokja, coins, encounterReward)];
        }},
    won: {id: 'claim-story', next: 'earned', label: 'Claim Bug Slaughter from the defeated earl',
        detail: 'Take the historical-grade Story whose former holder you faced.',
        ops(engine) {
            if (!property(engine, tentacio, fell) || property(engine, story, credited) !== tentacio) {
                throw Error('The Story is unavailable to claim.');
            }
            return [set(story, credited, dokja)];
        }},
    earned: {id: 'later', next: 'fragile', label: 'Later, face the nobles in the Demon Realm',
        detail: 'Keep the earned Story as the visit moves to the industrial complex.',
        ops: () => [move(dokja, complex), move(story, complex), set(dokja, fragile)]},
    fragile: {id: 'try-bookmark', next: 'refused', label: 'Try Bookmark in the weakened body',
        detail: 'See whether the method you used in Dark Castle is still available.',
        ops(engine) {
            if (!property(engine, dokja, fragile)) throw Error('This attempt requires the unstable body in this encounter.');
            return [set(dokja, exile)];
        }},
    refused: {id: 'open-story', next: 'opened', label: 'Open Bug Slaughter against the approaching nobles',
        detail: 'Use the historical-grade Story you earned. It can overpower beings with lower status.',
        ops: engine => [tellStory(engine, dokja, nobles, laterRestraint)]},
    opened: {id: 'press-advantage', next: 'retreat', label: 'Press your advantage',
        detail: 'The remaining nobles retreat to the Factory.',
        ops(engine) {
            if (!boundBy(engine, laterRestraint, nobles)) throw Error('This retreat needs the Story’s active pressure.');
            return [move(nobles, factory)];
        }},
    retreat: {id: 'end', next: 'finished', label: 'Face the limit of the weakened body',
        detail: 'See what the strain ends and what you keep.',
        ops(engine) {
            if (!property(engine, dokja, fragile)) throw Error('The body can still sustain this working.');
            return [{op: 'law_remove', id: laterRestraint}];
        }},
};
const results = {
    learned: 'Brocade spends Probability and coins. In her memory, Dokja sees Min Jiwon name Yoo Joonghyuk.',
    standing: 'Tentacio tells Bug Slaughter. Hyunsung freezes, but Dokja remains able to move.',
    raised: 'The four stats reach the scenario’s limit of level 90. The Story is still Tentacio’s.',
    won: 'Electrification exhausts Dokja’s magic. Tentacio falls and the encounter grants 30,000 coins.',
    earned: 'You acquire the historical-grade Story Bug Slaughter from Tentacio.',
    fragile: 'Your status strains this body. The nobles close in.',
    refused: 'Bookmark fails in the unstable body. The exile penalty accelerates.',
    opened: 'Bug Slaughter takes hold. The nobles’ lower status leaves them unable to resist.',
    retreat: 'The remaining nobles break away toward the Factory.',
    finished: 'Your body can sustain no more. Bug Slaughter ends, but you still hold the Story and the survivors remain at the Factory.',
};
function view(engine) {
    const current = stage(engine), step = steps[current];
    const paid = stock(engine, brocade, probability) === 0;
    const seen = recordsOf(engine.world, dokja)[account];
    const facts = [
        ['Brocade’s Probability for the memory', paid ? 'Spent' : 'Available'],
        ['Brocade’s coin purse for the memory', stock(engine, brocade, memoryPurse) === 0 ? 'Spent' : 'Set aside'],
    ];
    if (seen) facts.push(['What Dokja saw in Brocade’s memory', 'Min Jiwon named Yoo Joonghyuk.']);
    if (property(engine, dokja, braced)) facts.push(['Dokja’s balance from this visit', stock(engine, dokja, coins).toLocaleString('en-US') + ' coins']);
    if (boundBy(engine, earlyRestraint, hyunsung)) facts.push(['Hyunsung', 'Held in place by Tentacio’s Story']);
    if (property(engine, story, credited) === dokja) facts.push(['Bug Slaughter', 'Historical-grade Story · held by Dokja']);
    if (current === 'opened') facts.push(['The nobles', 'Overpowered by Bug Slaughter']);
    if (where(engine, nobles) === factory) facts.push(['Surviving nobles', 'At the Factory']);
    if (current === 'finished') facts.push(['Bug Slaughter’s effect', 'Ended as Dokja’s body weakened']);
    return {facts, actions: step ? [{id: step.id, label: step.label, detail: step.detail}] : [], result: results[current]};
}

export const orvStoryCostRun = {
    title: 'Omniscient Reader · The weight of a Story',
    introduction: 'Follow Kim Dokja from Dark Castle to the Demon Realm. Watch what a constellation is willing to spend and put an earned Story to use.',
    reportResults: false,
    create,
    restore: saved => restoreEngineWorld(saved, config),
    view,
    act(engine, id) {
        const step = steps[stage(engine)];
        if (step?.id !== id) throw Error('That action is unavailable.');
        return applyEngineOps(engine, [...step.ops(engine), set(dokja, phase, step.next)], id);
    },
};
