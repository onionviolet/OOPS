// Re:Zero web novel, WCT Arc 6 ch34, capture 3156. The conversation is
// paraphrased; the follow-up question is an authored choice for this seat.
import {createEngineWorld, restoreEngineWorld, applyEngineOps} from '../engine_world.js';
import {KNOWLEDGE_KINDS, recordsOf} from '../knowledge_record.js';

const config = {packs: ['n.knowledge'], shared: {properties: [{id: 'prior_sewing', type: 'flag'}]}};
const place = 'tower.room', witness = 'meili', player = 'subaru', episode = 'tower.sewing';
const sessionState = 'tower.conversation';
const report = e => recordsOf(e.world, player)[episode];
const scene = e => e.world.holders[player].state[sessionState] ?? {};
const remember = (to, kind, knowledge) => ({
    op: 'publish', kind, place, by: knowledge.from ?? to, detail: {knowledge: {to, ...knowledge}},
});
function create() {
    const e = createEngineWorld({...config, holders: [
        {id: place, kind: 'place'},
        {id: player, kind: 'body', place, properties: {prior_sewing: true}},
        {id: witness, kind: 'body', place},
    ]});
    return applyEngineOps(e, [remember(witness, KNOWLEDGE_KINDS.learn, {record: {
        id: episode, subject: {kind: 'fact', id: episode}, true: {holder: player, property: 'prior_sewing'},
        believed: {value: true}, source: {kind: 'recollection', by: witness},
    }})], 'tower:arrival');
}
function actions(e) {
    const s = scene(e);
    return [
        ...(!s.tried ? [{id:'recall', label:'Try to place her', detail:'Search your own memory for the last time you met.'}] : []),
        ...(!report(e) ? [{id:'ask', label:'Ask how she knows you', detail:'Give her time to describe something you did together.'}] : []),
        ...(report(e) && !s.answered ? [{id:'follow', label:'Ask which toy she would like', detail:'Follow up on what she told you about making things for her.'}] : []),
    ];
}
function act(e, id) {
    if (!actions(e).some(row => row.id === id)) return e;
    const next = {...scene(e)};
    const ops = [];
    if (id === 'recall') {
        next.tried = true;
        next.result = 'You study her face. You cannot remember meeting her.';
    }
    if (id === 'ask') {
        ops.push(remember(player, KNOWLEDGE_KINDS.teach, {from: witness, record: episode}));
        next.result = 'She introduces herself as Meili. She remembers the stuffed animals you made for her and asks whether you could sew another.';
    }
    if (id === 'follow') {
        next.answered = true;
        next.result = 'You ask Meili about her next toy. You can pick up the conversation from her account, even though you cannot recall making those toys.';
    }
    return applyEngineOps(e, [...ops, {op:'state', holder:player, pack:sessionState, value:next}], 'tower:'+id);
}
function view(e) {
    const s = scene(e);
    const heard = report(e);
    return {facts: [
        ['Your recollection', s.tried ? 'You cannot place the girl.' : 'You have yet to try to place her.'],
        ...(heard ? [['Meili’s account', 'She remembers you sewing toys for her.']] : []),
    ], actions:actions(e), result:s.result ?? 'A girl approaches you like an old friend.'};
}
export const towerRecognitionRun = {title:'Subaru · Tower visit', introduction:'A later visit to the watchtower. Someone here seems to know you. Begin to hear her out.',
    create, act, view, restore:saved => restoreEngineWorld(saved, config)};
