// pirateaba, The Wandering Inn 5.07 and 7.32 D. This shelf and handling times are authored for the comparison.
import {all, eq, gte, heldBodyReady, itemKey, windowKit} from '../window_chain.js';

const packId = 'book.twi.preservation';
const id = name => `${packId}.${name}`;
const worldId = id('world');
const inn = id('inn');
const yard = id('yard');
const octavia = id('octavia');
const host = id('innkeeper');
const field = id('field');
const shelf = id('shelf');
const unit = id('sample_unit');
const title = id('sample_title');
const waiting = 3;
const energyId = id('handling');
const capacity = 4;
const {note, item, status, reserve, recover} = windowKit({prefix: packId, energyId,
    reserveReason: n => `You need ${n} handling effort to open the loaded shelf and move the plate.`});
const sample = id('sample');
const changed = id('sample_changed');
const freshKey = itemKey(sample);
const changedKey = itemKey(changed);
const claim = (key, operation = 'acquire', target) => ({type: 'claim', actor: 'player', key, operation, ...(target ? {target} : {})});
const fresh = eq(`object.${unit}.fresh`, true);
const altered = eq(`object.${unit}.fresh`, false);
const stored = gte(`container.${shelf}.item.${freshKey}`, 1);
const held = gte(`item.${freshKey}`, 1);
const record = name => eq(`knowledge.${id(name)}.understood`, true);
const move = location => ({type: 'relocate', actor: 'player', location});
const useShelf = (operation, key) => ({type: 'container', actor: 'player', containerId: shelf, operation,
    ...(key ? {key, whole: true} : {})});
const handle = operation => [useShelf('open'), useShelf(operation, freshKey), useShelf('close')];
const withField = heldBodyReady({claim: host, faculty: field, place: inn});
const ready = all(eq('actor.life', 'alive'), eq('native.ready'), eq('native.alive'), eq('body.ownerId', 'player'),
    eq('body.controllerId', 'player'), eq('body.mobile'));

function command(name, label, location, description, needs, effects, {duration = 0, target} = {}) {
    const requires = all(ready, ...needs);
    return {id: id(name), revision: 1, label, description, worldId, location, actorId: 'player', group: 'structured_local',
        audience: ['$actor'], duration, once: true, requires, costs: [], effects,
        ...(target ? {targetId: target, coLocated: true} : {}),
        ...(duration ? {completionRequires: requires, completionCoLocated: true, cancellation: 'refund', completionFailure: 'refund'} : {})};
}

export const wanderingInnPreservation = {
    schema: 2, id: packId, revision: 1, title: 'The Wandering Inn · The preservation field',
    description: 'Erin and Octavia compare the same sample at a marked kitchen shelf and outside in the yard.',
    compatibility: {legacy: 'preserve-dormant', origin: 'mandatory'}, capabilities: ['native-stock', 'jobs', 'source-function'],
    world: {id: worldId, label: 'The Wandering Inn · The preservation field'},
    locations: [
        {id: inn, label: 'Kitchen at The Wandering Inn', underRoof: true, description: 'The shelf is inside Erin’s inn. Food keeps here under her Field of Preservation.'},
        {id: yard, label: 'Yard outside The Wandering Inn', underRoof: false, description: 'Octavia waits to see whether the plate changes beyond the inn’s field.'},
    ],
    sources: [{id: field, revision: 1, label: 'Field of Preservation', kind: 'support', grants: []}],
    items: [
        {id: sample, label: 'Octavia’s marked plate', value: 0, description: 'One marked plate for comparing the shelf and the yard.'},
        {id: changed, label: 'Octavia’s marked plate · changed', value: 0, description: 'The same marked plate after its sample changed outside.'},
    ],
    units: [{id: unit, titleOwner: 'player', titleRecipients: [octavia], titleClaimId: title, keys: [freshKey, changedKey]}],
    starts: [{id: id('start'), locationId: inn,
        description: 'You are Erin. Octavia wants a plate that can change over time, but the inn keeps its food from changing.',
        body: {id: id('body'), ownerId: 'player', controllerId: 'player', form: 'human', lifeStage: 'adult', hands: 2,
            mobile: true, channel: 1, control: 1},
        effects: [claim(host), claim(title), item(sample, 1), {type: 'faculty', actor: 'player', sourceId: field, operation: 'grant',
            origin: 'acquired', awakened: true, active: true}, {type: 'energy', actor: 'player', energyId, operation: 'learn'},
            recover(capacity), useShelf('install'), note('trial', 'Octavia marked this plate so you can follow the same sample indoors and out.'),
            note('octavia', 'Octavia is waiting in the yard for the marked plate.')]}],
    simulation: {
        people: [{id: octavia, revision: 1, label: 'Octavia', worldId, location: yard, inventory: 'simulation', provision: false}],
        energies: [{id: energyId, revision: 1, label: 'Shelf handling effort', capacity, output: 1, control: 1,
            efficiencyNumerator: 1, efficiencyDenominator: 1, strainLimit: 0, strainPerUse: 0}],
        containers: [{id: shelf, revision: 1, label: 'Kitchen shelf', holder: 'player', worldId, sourceId: field, energyId,
            category: 'storage', aperture: [2, 2, 1], capacity: 4, knowledgeKey: id('trial'), output: 1, control: 1,
            trainedOutput: 1, developmentThreshold: 1, objects: [{unitId: unit, key: freshKey, expiredKey: changedKey,
                titleClaimId: title, titleOwner: 'player', dimensions: [2, 2, 1], volume: 4, expiresAfter: waiting}]}],
        events: [],
        commands: [
            command('shelf', 'Put Octavia’s plate on the kitchen shelf', inn,
                'Use two measures of handling effort to open the shelf and set down the marked plate.',
                [withField, held, fresh, reserve(2)], handle('store')),
            command('inside', 'Check the plate after three minutes on the shelf', inn,
                'Use your inn shelf to keep the same plate under Field of Preservation.',
                [withField, stored, fresh], [note('kept', 'Three minutes later, the marked plate still looks as it did when you put it down.')], {duration: waiting}),
            command('retrieve', 'Lift the same plate off the shelf', inn,
                'Use two measures of handling effort to open the shelf and lift the plate. Carry it straight outside.',
                [withField, stored, fresh, record('kept'), reserve(2)], handle('retrieve')),
            command('out', 'Carry the plate outside the inn', inn, 'Take the same plate down to Octavia in the yard.',
                [held, fresh, record('kept')], [move(yard), note('boundary', 'You are still the innkeeper. The plate is standing beyond the inn’s Field of Preservation.')]),
            command('outside', 'Watch the plate for three minutes in the yard', yard,
                'Give the same plate the same length of time beyond the inn’s field.',
                [record('boundary')], [], {duration: waiting}),
            command('inspect', 'Check what changed on the marked plate', yard, 'Look for the change Octavia was waiting for.',
                [altered, record('boundary'), gte(`item.${changedKey}`, 1)],
                [note('changed', 'The marked plate changed in the yard. It stayed as it was during the same wait on the protected shelf.')]),
            command('deliver', 'Hand Octavia the changed plate', yard, 'Give Octavia the marked plate she was waiting for.',
                [record('changed'), gte(`item.${changedKey}`, 1)], [
                    {type: 'transfer', from: 'player', to: octavia, key: changedKey, count: 1}, claim(title, 'transfer', octavia),
                    note('delivered', 'Octavia takes the marked plate. She can keep her work outside the inn, where it has time to change.'),
                ], {target: octavia}),
        ],
    },
    presentation: {people: {[octavia]: {introductionKnowledgeKey: id('octavia')}},
        status: [status('kept', 'On the kitchen shelf'), status('boundary', 'Outside the inn'),
            status('changed', 'What changed'), status('delivered', 'Octavia’s plate')]},
};

export async function registerWanderingInnPreservation(register, choices) {
    const pack = await register(wanderingInnPreservation);
    choices.register({packId: pack.id, label: wanderingInnPreservation.title,
        arrival: 'Start as Erin in her inn after she has earned Field of Preservation.',
        means: 'One marked plate, a protected kitchen shelf and Octavia waiting in the yard.'});
}
