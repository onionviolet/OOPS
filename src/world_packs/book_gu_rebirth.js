const packId = 'book.ri_rebirth';
const id = name => `${packId}.${name}`;
const worldId = id('world');
const late = id('cornered');
const before = id('bound');
const inside = id('inside');
const outside = id('outside');
const cicada = id('cicada');
const ancestor = id('ancestor');
const crane = id('crane');
const key = name => JSON.stringify({id: id(name)});
const player = 'player';
const eq = (fact, value, reason) => ({fact, op: 'eq', value, ...(reason ? {reason} : {})});
const ge = (fact, value) => ({fact, op: 'gte', value});
const all = (...rules) => ({all: rules});
const set = (name, value) => ({type: 'fact', actor: player, scope: 'actor', key: id(name), value});
const amount = (name, change) => ({type: 'resource', actor: player, key: id(name), amount: change});
const item = (name, change) => ({type: 'item', actor: player, key: key(name), amount: change});
const note = (name, value, stage = 'seen') => ({type: 'knowledge', actor: player, key: id(name), stage, value});
const move = (actor, location) => ({type: 'relocate', actor, location});
const bodyShift = (actor, field, value) => ({type: 'body', actor, key: field, value});
const lateRankThree = 3;
const lateEssence = 3;
const arrivedEssence = 2;

const human = name => ({id: id(`${name}_body`), ownerId: name === 'fang_yuan' ? player : id(name),
    controllerId: name === 'fang_yuan' ? player : id(name), form: 'human', lifeStage: 'adult', hands: 2, mobile: true});
const person = (name, label, location, body) => ({id: id(name), revision: 1, label, worldId, location,
    inventory: 'simulation', provision: false, body, vitals: {health: 100, max_health: 100, stamina: 100, max_stamina: 100}});
const ready = all(eq('actor.life', 'alive'), eq('native.alive', true), eq('body.ownerId', player), eq('body.controllerId', player));

function command(name, label, description, location, effects, options = {}) {
    return {id: id(name), revision: 1, label, description, worldId, location, actorId: player,
        group: 'structured_local', audience: ['$actor'], duration: 0, once: true, costs: [], requires: ready, effects, ...options};
}

export const guRebirth = {
    schema: 2, id: packId, revision: 1, title: 'Reverend Insanity · One return at Qing Mao Mountain',
    description: 'A short Fang Yuan episode from the confrontation on Qing Mao Mountain.',
    compatibility: {legacy: 'preserve-dormant', origin: 'mandatory'}, capabilities: ['native-stock', 'jobs'],
    world: {id: worldId, label: 'Reverend Insanity · Qing Mao Mountain confrontation'},
    locations: [
        {id: late, label: 'Cornered at Qing Mao', underRoof: false, description: 'Two rank-five Gu Masters close in. The weakened Cicada can make one desperate attempt.'},
        {id: before, label: 'Caught by white eyebrows', underRoof: false, description: 'The white eyebrows pin your arms and drain your primeval essence. The ancestor is still chained.'},
        {id: inside, label: 'Inside the blood curtain', underRoof: false, description: 'The red curtain divides the field. Its creator is recovering among the people trapped inside.'},
        {id: outside, label: 'Outside the blood curtain', underRoof: false, description: 'Lord Sky Crane is waiting beyond the red curtain.'},
    ],
    items: [
        {id: id('late_lotus'), label: 'Treasure Lotus Gu · cornered moment', value: 1,
            description: 'Your Heavenly Essence Treasure Lotus at the moment of the sacrifice.'},
        {id: id('earlier_lotus'), label: 'Treasure Lotus Gu · earlier moment', value: 1,
            description: 'Your Heavenly Essence Treasure Lotus as you held it before the blood curtain opened.'},
    ],
    starts: [{id: id('start'), locationId: late, body: {...human('fang_yuan'), physicalMoment: late, apertureRank: lateRankThree,
        apertureCondition: 'stone', restrained: false}, description: 'Begin as Fang Yuan at rank three peak, after the blood curtain confrontation has gone against him.',
        effects: [
            amount('late_body', 1), amount('late_cultivation', lateRankThree), amount('late_essence', lateEssence),
            amount('arrival_essence', 0), item('late_lotus', 1), set('used', false),
            note('ancestor', 'The ancestor is closing in for your blood.'),
            note('crane', 'Lord Sky Crane attacks from the other side.'),
            note('condition', 'The rank-six Spring Autumn Cicada is still bound to you, but it has only partly recovered.'),
        ]}],
    simulation: {
        people: [
            person('cicada', 'Spring Autumn Cicada', late, {id: id('cicada_body'), ownerId: player, controllerId: player,
                form: 'gu', mobile: false, condition: 'weak_ready'}),
            person('ancestor', 'First gen Gu Yue', late, human('ancestor')),
            person('crane', 'Lord Sky Crane', late, human('crane')),
        ],
        events: [],
        commands: [
            command('return', 'Detonate and entrust your memories to the Cicada',
                'Spend this body, its cultivation, your remaining primeval essence and the Lotus from this moment. At its current strength the Cicada could fail. This episode follows Fang Yuan’s single recorded return.',
                late, [
                    set('used', true),
                    bodyShift(player, 'physicalMoment', before), bodyShift(player, 'restrained', true),
                    bodyShift(cicada, 'condition', 'spent'), move(cicada, before),
                    move(player, before), move(ancestor, before), move(crane, outside),
                    amount('arrival_essence', arrivedEssence), item('earlier_lotus', 1),
                    note('payment', 'The outgoing body, its rank-three cultivation, remaining essence and Lotus drove the Cicada upstream.'),
                    note('condition', 'The same Cicada reached this moment weakened and cannot carry you upstream again here.'),
                    note('memory', 'You remember the third Gu the talisman drew out. The Blood Curtain Skyflower freed you when its curtain broke the white eyebrows. That happened in the life you left.', 'understood'),
                    note('ancestor', 'The ancestor is still chained.'),
                    note('crane', 'Lord Sky Crane is drawing out your primeval essence.'),
                    note('present', 'White eyebrows pin you again. In this moment the blood curtain has yet to rise. The earlier Lotus is in your hands.'),
                ], {
                    requires: all(ready, eq(`actor.${id('used')}`, false)),
                    costs: [amount('late_body', -1), amount('late_cultivation', -lateRankThree),
                        amount('late_essence', -lateEssence), item('late_lotus', -1)],
                }),
            command('wait', 'Wait for the third light · 1 primeval essence',
                'Hold on while the white eyebrows keep drawing essence. Watch to see if the Gu you remember appears in this moment.',
                before, [
                    move(player, inside), move(cicada, inside), move(ancestor, inside),
                    bodyShift(player, 'physicalMoment', inside), bodyShift(player, 'restrained', false),
                    note('ancestor', 'The ancestor is asking the people inside for primeval stones.'),
                    note('crane', 'Lord Sky Crane remains outside the blood curtain.'),
                    note('present', 'The third light was the Blood Curtain Skyflower. The curtain cut the white eyebrows and freed your arms.'),
                ], {
                    duration: 1, costs: [amount('arrival_essence', -1)], cancellation: 'refund',
                    completionFailure: 'refund', completionRequires: ready, completionCoLocated: true, reservationReturns: 1,
                    requires: all(ready, ge(`resource.${id('arrival_essence')}`, 1),
                        eq(`knowledge.${id('memory')}.understood`, true, 'Recall how the white eyebrows broke.')),
                }),
            command('feint', 'Offer the Lotus and throw the ancestor through the curtain',
                'Use the earlier Lotus to get close, then put your strength into the throw.',
                inside, [
                    move(ancestor, outside), bodyShift(ancestor, 'position', 'with_sky_crane'),
                    note('ancestor', 'The ancestor is now outside with Lord Sky Crane.'),
                    note('present', 'The ancestor let you approach. You threw him outside with Lord Sky Crane. You still hold the earlier Lotus.'),
                ], {targetId: ancestor, coLocated: true, requires: all(ready, ge(`item.${key('earlier_lotus')}`, 1))}),
        ],
    },
    presentation: {
        people: {[cicada]: {introductionKnowledgeKey: id('condition')},
            [ancestor]: {introductionKnowledgeKey: id('ancestor')}, [crane]: {introductionKnowledgeKey: id('crane')}},
        status: [
            {id: id('payment_status'), label: 'What the return spent', knowledgeKey: id('payment')},
            {id: id('memory_status'), label: 'What you remember', knowledgeKey: id('memory')},
            {id: id('present_status'), label: 'What you see now', knowledgeKey: id('present')},
        ],
    },
};

export async function registerGuRebirth(register, choices) {
    const pack = await register(guRebirth);
    choices.register({packId: pack.id, label: guRebirth.title,
        arrival: 'Play Fang Yuan during the confrontation at Qing Mao Mountain, cornered by two rank-five Gu Masters.',
        means: 'A stone aperture, the Heavenly Essence Treasure Lotus and a weakened Spring Autumn Cicada.'});
}
