// Original later-life exercise. HB1, HB3–HB6 qualify the history, supplier and
// cargo distinctions. The room, reserve units and duration here are authored.
// The Tingen campaign reserves book.lotm.* for its own saved life.
const packId = 'book.lotm_borrowing';
const id = name => `${packId}.${name}`;
const worldId = id('world');
const location = id('records_room');
const fors = id('fors');
const clerk = id('clerk');
const reserve = id('spirituality');
const observed = id('klein_at_the_table');
const image = id('image');
const imageSource = id('borrowed_reach');
const bottle = JSON.stringify({id: id('bottle')});
const holdMinutes = 5;
const draw = 2;
const startingReserve = 3;
const all = (...rules) => ({all: rules});
const is = (fact, value = true, reason) => ({fact, op: 'eq', value, ...(reason ? {reason} : {})});
const has = (fact, value, reason) => ({fact, op: 'gte', value, reason});
const note = (key, value, stage = 'understood') => ({type: 'knowledge', actor: 'player', key, stage, value});
const energy = (operation, extra = {}) => ({type: 'energy', actor: fors, energyId: reserve, operation, ...extra});
const body = (actorId, bodyId) => ({id: bodyId, ownerId: actorId, controllerId: actorId, form: 'human', lifeStage: 'adult', hands: 2, mobile: true});
const person = (actorId, label) => ({id: actorId, revision: 1, label, worldId, location, inventory: 'simulation', provision: false,
    body: body(actorId, `${actorId}.body`), vitals: {health: 100, max_health: 100, stamina: 100, max_stamina: 100}});
const transfer = (from, to) => ({type: 'transfer', from, to, key: bottle, count: 1});
const ready = all(is('actor.life', 'alive'), is('native.ready'), is('native.alive'), is('body.ownerId', 'player'), is('body.controllerId', 'player'));
const withFors = {targetId: fors, coLocated: true};
const witnessed = is(`knowledge.${observed}.seen`, true, 'First fix the moment at the records table in your memory.');
const held = has(`item.${bottle}`, 1, 'Have the real sealed bottle in your hands.');
const active = is(`faculty.${imageSource}.active`, true, 'The earlier image must still be here.');
const funded = has(`target.energy.${reserve}.reserve`, draw, 'Fors needs two measures of spirituality to sustain the image.');

function command(name, label, description, extra = {}) {
    return {id: id(name), revision: 1, label, description, group: 'structured_local', worldId, location,
        actorId: 'player', audience: ['$actor'], duration: 0, once: true, costs: [], effects: [], requires: ready, ...extra};
}

export const lotmHistoricalBorrowing = {
    schema: 2, id: packId, revision: 1, title: 'Lord of the Mysteries · a borrowed moment',
    description: 'At a records desk in a later period, ask Fors to sustain one image of your earlier self. The real bottle has to come back.',
    compatibility: {legacy: 'preserve-dormant', origin: 'mandatory'}, capabilities: ['native-stock', 'jobs'],
    world: {id: worldId, label: 'Lord of the Mysteries · a later records room'},
    locations: [{id: location, label: 'Records room', underRoof: true,
        description: 'An original meeting in a later period, after Fors can sustain a recorded historical summon. The clerk waits beside a shuttered lamp.'}],
    sources: [{id: imageSource, revision: 1, label: 'Borrowed view of the records table', kind: 'support', grants: []}],
    items: [{id: id('bottle'), label: 'Real sealed bottle', value: 1,
        description: 'A solid bottle Fors brought in. The clerk is waiting for this same sealed bottle.'}],
    starts: [{id: id('start'), locationId: location, body: body('player', id('klein_body')),
        description: 'Play a later Klein in one optional scene with Fors and a records clerk. She brought a real sealed bottle and enough spirituality for one supported image.',
        effects: [energy('learn'), energy('recover', {amount: startingReserve}), {type: 'item', actor: fors, key: bottle, amount: 1},
            note(id('opening'), 'Fors has a sealed bottle for the clerk. She has three measures of spirituality here. She can sustain a single image for five minutes at a cost of two.'),
            note(id('clerk_known'), 'The clerk is waiting for Fors’s bottle and a batch mark for the file.')]}],
    simulation: {
        people: [person(fors, 'Fors'), person(clerk, 'Records clerk')],
        energies: [{id: reserve, revision: 1, label: 'Fors’s spirituality', capacity: startingReserve, output: startingReserve,
            control: 1, efficiencyNumerator: 1, efficiencyDenominator: 1, strainLimit: 0, strainPerUse: 0}],
        events: [],
        commands: [
            command('witness', 'Mark the moment at the table', 'Study your hand on the table and where the low lamp lights the page. Fors will later call this exact moment.', {
                duration: 1, effects: [note(observed, 'Your own hand rested beside the ledger as the lamp lit the edge of the page. You can identify this earlier moment.', 'seen')],
            }),
            command('take_bottle', 'Take the real sealed bottle from Fors', 'Fors hands you the bottle she brought. Taking it leaves her hands empty.', {
                ...withFors, duration: 1, requires: all(ready, witnessed, has(`target.item.${bottle}`, 1, 'Fors has already handed over the bottle.')),
                effects: [transfer(fors, 'player')],
            }),
            command('borrow', 'Call the earlier image · Fors spends 2 measures', 'Fors sustains the moment you marked for five minutes. Your image holds the real bottle while you follow the old angle of the light.', {
                ...withFors, requires: all(ready, witnessed, held, funded), costs: [energy('use', {output: draw, control: 1})],
                effects: [{type: 'construct', operation: 'create', constructId: image, sourceId: imageSource, duration: holdMinutes,
                    store: [{key: bottle, count: 1}]},
                note(id('support'), 'Fors spent two measures. One remains with her. The image holds the real sealed bottle until it fades.')],
            }),
            command('read', 'Read the batch mark from the earlier angle', 'Only the angle you witnessed catches the batch mark. Read it before Fors’s image fades.', {
                requires: all(ready, active), effects: [note(id('batch_mark'), 'At the borrowed angle you read the batch mark: north tray, third bottle. You remember it after the image fades.')],
            }),
            command('wait', 'Wait for the earlier image to fade', 'Let five minutes pass. The borrowed view ends on its own clock; the real bottle comes back to your hands.', {
                duration: holdMinutes, requires: all(ready, active), effects: [note(id('return'), 'The earlier image faded and its view went with it. You have the real sealed bottle again.')],
            }),
            command('deliver', 'Give the real bottle and the batch mark to the clerk', 'The clerk can file the bottle by its batch mark once the real bottle is back in your hands.', {
                targetId: clerk, coLocated: true,
                requires: all(ready, held, is(`knowledge.${id('batch_mark')}.understood`, true, 'Read the batch mark while the earlier image remains.')),
                effects: [transfer('player', clerk), note(id('filing'), 'The clerk takes the sealed bottle and files it in the north tray you identified.')],
            }),
        ],
    },
    presentation: {people: {[fors]: {introductionKnowledgeKey: id('opening')}, [clerk]: {introductionKnowledgeKey: id('clerk_known')}}, status: [
        ['opening', 'Fors’s offer'], ['klein_at_the_table', 'Witnessed moment'], ['support', 'What Fors paid'],
        ['batch_mark', 'Batch mark'], ['return', 'Image and bottle'], ['filing', 'Clerk’s file'],
    ].map(([key, label]) => ({id: id(`${key}_status`), label, knowledgeKey: id(key)}))},
};
