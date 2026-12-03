const packId = 'book.ri_annexation';
const id = name => `${packId}.${name}`;
const worldId = id('world');
const location = id('quarry');
const actor = 'player';
const eq = (fact, value, reason) => ({fact, op: 'eq', value, ...(reason ? {reason} : {})});
const ge = (fact, value) => ({fact, op: 'gte', value});
const all = (...rules) => ({all: rules});
const stock = name => `resource.${id(name)}`;
const fact = name => `actor.${id(name)}`;
const known = name => `knowledge.${id(name)}.understood`;
const add = (name, amount) => ({type: 'resource', actor, key: id(name), amount});
const set = (name, value) => ({type: 'fact', actor, scope: 'actor', key: id(name), value});
const note = (name, value) => ({type: 'knowledge', actor, key: id(name), stage: 'understood', value});
const strength = id('strength');
const water = id('water');
const strengthAttainment = {type: 'faculty', actor, sourceId: strength, operation: 'grant',
    origin: 'trained', awakened: true, active: true};
const ownStrength = 10;
const donorStrength = 16;
const donorWater = 4;
const retainedStrength = 4;
const retainedWater = 1;
const quarryOre = 3;
const nextCalamity = 6;
const advancedCalamity = 10;
const skipCount = 2;
const annexed = eq(fact('choice'), 'annexed');
const unchosen = eq(fact('choice'), 'none');
const notLate = eq(fact('original_window_closed'), false, 'The old calamity has already reached the quarry.');
const faced = eq(stock('faced_here'), 1);
const cameDue = {fact: stock('stay')};
const surveyed = eq(known('survey'), true, 'Survey the two holdings and their marks first.');
const consent = eq(known('acknowledgment'), true, 'Get the quarry’s acknowledgment first.');
const trained = (source, reason) => eq(`faculty.${source}.active`, true, reason);
const ready = eq('actor.life', 'alive');

function command(name, label, description, requires, effects, extra = {}) {
    return {id: id(name), revision: 1, label, description, worldId, location, actorId: actor, audience: ['$actor'],
        group: 'structured_local', duration: 0, once: true, requires: all(ready, ...requires), costs: [], effects, ...extra};
}

const pull = (name, label, requires, output) => command(name, label, 'Lift a new load under the same chain and gauge.',
    requires, [add(output, {fact: stock('strength_marks')}), note('lift', 'The chain reeled in a load. The gauge records the amount you moved.')], {duration: 1});

export const guAnnexation = {
    schema: 2, id: packId, revision: 1, title: 'Reverend Insanity · A mixed quarry',
    description: 'An original strength-path Gu Immortal weighs annexation against the next earthly calamity.',
    compatibility: {legacy: 'preserve-dormant', origin: 'mandatory'}, capabilities: ['native-stock', 'jobs'],
    world: {id: worldId, label: 'Reverend Insanity · The mixed quarry'},
    locations: [{id: location, label: 'Quarry survey shelter', underRoof: true,
        description: 'An unclaimed quarry has a strength-path bed and water-path seams. Its sluice lies below the chain gauge.'}],
    sources: [
        {id: strength, revision: 1, label: 'Trained strength-path attainment', kind: 'support', grants: []},
        {id: water, revision: 1, label: 'Trained water-path attainment', kind: 'support', grants: []},
    ],
    starts: [{id: id('start'), locationId: location, description: 'Play a strength-path Gu Immortal inspecting two holdings before the next calamity.',
        body: {id: id('body'), ownerId: actor, controllerId: actor, form: 'human', lifeStage: 'adult', hands: 2, mobile: true},
        effects: [
            strengthAttainment, add('strength_marks', ownStrength), add('water_marks', 0),
            add('quarry_strength', donorStrength), add('quarry_water', donorWater), add('quarry_ore', quarryOre), add('ore', 0),
            add('next', nextCalamity), add('passed', 6), add('skipped', 0), set('choice', 'none'), set('original_window_closed', false),
            add('stay', 1), add('faced_here', 0),
            {type: 'event', actor, eventId: id('a_original_due'), delay: nextCalamity},
            add('initial_lift', 0), add('later_lift', 0), add('sluice_before', 0), add('sluice_after', 0), add('fuel', 2),
            note('calendar', 'The next earthly calamity is six turns away.'),
            note('training', 'You brought strength-path attainment to the quarry. You can use a little water Gu for rinsing, but you have no water-path attainment.'),
        ]}],
    simulation: {
        events: [{id: id('a_original_due'), revision: 1, label: 'The original calamity comes due', mode: 'ambient',
            interval: 1, maxOccurrences: 1,
            effects: [set('original_window_closed', true), add('faced_here', cameDue), add('passed', cameDue),
                add('strength_marks', {...cameDue, scale: 6}), add('next', {...cameDue, scale: advancedCalamity - nextCalamity})]}],
        commands: [
            command('survey', 'Survey the quarry and the spring', 'Compare the mixed quarry with the neighboring water-path spring.',
                [unchosen], [note('survey', 'The quarry has sixteen strength and four water marks. Strength is the dominant path. The neighboring spring needs water-path attainment.')]),
            command('acknowledge', 'Fulfill the quarry spirit’s request', 'Put the fallen marker upright so the spirit can see its old boundary.',
                [surveyed, unchosen, notLate, trained(strength, 'You need strength-path attainment to lift this marker safely.')],
                [note('acknowledgment', 'The marker is upright again. The quarry spirit acknowledges your claim.')], {duration: 1}),
            command('water_annex', 'Test the spring’s annexation terms', 'The spring’s water-path competence requirement is separate from the quarry’s acknowledgment.',
                [surveyed, unchosen, trained(water, 'The spring requires water-path attainment. Your water Gu gives output but supplies no attainment.')], []),
            pull('lift_before', 'Use the strength Gu at the chain gauge', [unchosen, notLate, trained(strength)], 'initial_lift'),
            command('annex', 'Annex the mixed quarry', 'Take over the working quarry, keep part of its marks and pass over two scheduled trials. You give up the chance to gain marks in those trials.',
                [surveyed, consent, unchosen, notLate, trained(strength, 'The quarry requires strength-path attainment.'), ge(stock('quarry_strength'), donorStrength)],
                [set('choice', 'annexed'), add('quarry_strength', -donorStrength), add('quarry_water', -donorWater), add('quarry_ore', -quarryOre),
                    add('strength_marks', retainedStrength), add('water_marks', retainedWater), add('ore', quarryOre),
                    add('stay', -1), add('skipped', skipCount), add('next', advancedCalamity - nextCalamity),
                    note('result', 'The working quarry and its ore arrived together. Four strength marks and one water mark took hold. The two earlier trials fell off your calendar.')]),
            command('face', 'Keep the next calamity and face it', 'Wait for the scheduled trial. If you hold through it, it can leave more strength marks than the quarry would.',
                [surveyed, unchosen, notLate], [], {duration: nextCalamity, durationSinceKnowledge: id('calendar')}),
            pull('lift_after', 'Measure your next strength Gu lift', [{any: [annexed, faced]}, trained(strength)], 'later_lift'),
            command('water_before', 'Test the water Gu at the sluice', 'Use one measure of essence and read the water’s actual flow.',
                [unchosen, notLate, ge(stock('fuel'), 1)], [add('sluice_before', {fact: stock('strength_marks'), scale: -0.5, add: 20, min: 0})],
                {duration: 1, costs: [add('fuel', -1)]}),
            command('sluice', 'Run the quarry sluice with the same water Gu', 'Use one measure of essence. The surviving strength marks damp the flow.',
                [annexed, ge(stock('ore'), 1), ge(stock('fuel'), 1)],
                [add('sluice_after', {fact: stock('strength_marks'), scale: -0.5, add: 20, min: 0})],
                {duration: 1, costs: [add('fuel', -1)]}),
        ],
    },
    presentation: {people: {}, status: [
        ['training', 'Your attainment'], ['survey', 'Survey'], ['acknowledgment', 'Quarry claim'], ['result', 'Choice'], ['lift', 'Chain gauge'],
    ].map(([name, label]) => ({id: id(`${name}_status`), label, knowledgeKey: id(name)}))},
};

export function guAnnexationStatus(state) {
    const owner = state.actors.player;
    if (owner?.worldId !== worldId) return [];
    const read = name => owner.resources[id(name)];
    const knowledge = state.simulation.knowledge.player;
    const anchor = knowledge[id('result')]?.at ?? (knowledge[id('calendar')].at + (read('faced_here') ? nextCalamity : 0));
    const remaining = Math.max(0, anchor + read('next') - state.clock);
    return [
        {label: 'Your aperture', value: `${read('strength_marks')} strength marks · ${read('water_marks')} water marks · ${read('ore')} ore`},
        {label: 'Calamity calendar', value: `${read('passed')} faced · ${read('skipped')} skipped · ${remaining} turns until the next trial`},
        ...(read('faced_here') ? [{label: 'Trial result', value: 'Six strength marks gained. The quarry remains beyond your aperture.'}] : []),
        {label: 'Chain and sluice', value: `${read('initial_lift')} first lift · ${read('later_lift')} later lift · ${read('sluice_before')} initial and ${read('sluice_after')} later sluice measures`},
    ];
}

export async function registerGuAnnexation(register, choices) {
    const pack = await register(guAnnexation);
    choices.register({packId: pack.id, label: guAnnexation.title,
        arrival: 'Play a strength-path Gu Immortal considering a quarry before the next earthly calamity.',
        means: 'Strength-path attainment, ten strength marks and two holdings to survey. The old calamity is still on your calendar.'});
}
