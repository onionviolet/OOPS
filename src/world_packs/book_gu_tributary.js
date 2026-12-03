const packId = 'book.ri_tributary';
const id = name => `${packId}.${name}`;
const worldId = id('world');
const location = id('pool');
const eq = (fact, value) => ({fact, op: 'eq', value});
const ge = (fact, value) => ({fact, op: 'gte', value});
const all = (...rules) => ({all: rules});
const actor = 'player';
const fact = name => `actor.${id(name)}`;
const stock = name => `resource.${id(name)}`;
const set = (name, value) => ({type: 'fact', actor, scope: 'actor', key: id(name), value});
const add = (name, amount) => ({type: 'resource', actor, key: id(name), amount});
const say = value => ({type: 'knowledge', actor, key: id('report'), stage: 'seen', value});
const schedule = (name, delay) => ({type: 'event', actor, eventId: id(name), delay});
const slowCost = 3;
const braceCost = 4;
const calamityAt = 6;
const openRate = 2;
const fillingRate = 1;
const fillMinutes = 2;
const repairArrival = 3;

function event(name, label, requires, effects, maxOccurrences = 1) {
    return {id: id(name), revision: 1, actorId: actor, label, mode: 'ambient', interval: 1,
        requires: all(eq('actor.world', worldId), ...requires), effects, maxOccurrences};
}

function command(name, label, description, requires, effects, options = {}) {
    return {id: id(name), revision: 1, label, description, worldId, location, actorId: actor, audience: ['$actor'],
        duration: 0, group: 'structured_local', requires: all(eq('actor.life', 'alive'), ...requires),
        effects, costs: [], ...options};
}

const choose = eq(fact('chosen'), false);
const chosen = eq(fact('chosen'), true);
const beforeCalamity = eq(fact('calamity'), false);
const elapsed = {fact: stock('rate')};
const openWatch = [set('chosen', true), schedule('c_calamity', 1), schedule('d_carpenter', repairArrival)];
const timePasses = [add('local', elapsed), add('outside', 1), add('grown', elapsed), add('essence', elapsed)];
const lossUnlessBraced = amount => ({fact: stock('brace'), scale: amount, add: -amount});
const protect = (name, label, description, requires, costs = []) => command(name, label, description,
    [beforeCalamity, eq(stock('brace'), 0), ...requires],
    [add('brace', 1), say('The stakes are in. The beds can take the pressure when the calamity comes.')], {once: true, costs});

export const guTributary = {
    schema: 2, id: packId, revision: 1, title: 'Reverend Insanity · The filling pool',
    description: 'An original immortal-aperture episode about buying time before an earthly calamity.',
    compatibility: {legacy: 'preserve-dormant', origin: 'mandatory'}, capabilities: ['native-stock', 'jobs'],
    world: {id: worldId, label: 'Reverend Insanity · The filling pool'},
    locations: [{id: location, label: 'Pool spillway', underRoof: false,
        description: 'Three beds of reeds sit downstream from a newly built year essence pool. The next earthly calamity could flatten them.'}],
    starts: [{id: id('start'), locationId: location,
        description: 'Play a Gu Immortal with a small year essence pool. Decide how much time and essence to spend protecting your first harvest.',
        body: {id: id('body'), ownerId: actor, controllerId: actor, form: 'human', lifeStage: 'adult', hands: 2, mobile: true},
        effects: [add('essence', 6), add('beds', 3), add('rate', openRate), add('local', 0),
            add('outside', 0), add('grown', 0), add('marks', 0), add('brace', 0), set('chosen', false),
            set('materials', false), set('calamity', false)]}],
    simulation: {
        commands: [
            command('open', 'Keep the tributary open', 'It carries two local turns each outside minute. The calamity arrives before borrowed stakes can go in.',
                [choose], [...openWatch, schedule('a_open_clock', 1), say('You leave the tributary open. The beds grow quickly, and the calamity draws near.')], {once: true}),
            command('fill', `Fill the year essence pool · ${slowCost} essence`,
                'The pool slows the tributary for two minutes as it fills. The carpenter brings stakes in three minutes.',
                [choose, ge(stock('essence'), slowCost)], [...openWatch, schedule('a_pool_clock', 1), add('rate', fillingRate - openRate),
                    schedule('b_restore', fillMinutes), say('The pool is filling. The outflow thins and the beds grow more slowly.')],
                {once: true, costs: [add('essence', -slowCost)]}),
            protect('buy', `Raise your own stakes · ${braceCost} essence`, 'Brace the beds before the calamity.',
                [ge(stock('essence'), braceCost), eq(fact('materials'), false)], [add('essence', -braceCost)]),
            protect('borrow', 'Raise the carpenter’s stakes', 'Brace the beds with the stakes the carpenter brought.',
                [eq(fact('materials'), true)]),
            command('watch', 'Watch the beds for one minute', 'The outside clock, the pool, and the aperture keep moving.',
                [chosen, eq(fact('calamity'), false)], [], {duration: 1}),
        ],
        events: [
            event('a_open_clock', 'Time passes at the spillway', [], timePasses, calamityAt / openRate),
            event('a_pool_clock', 'Time passes at the spillway', [], timePasses, fillMinutes + (calamityAt - fillMinutes * fillingRate) / openRate),
            event('b_restore', 'The year essence pool is full', [],
                [add('rate', openRate - fillingRate), say('The pool is full. The tributary is back to its earlier rate.')]),
            event('c_calamity', 'An earthly calamity crosses the spillway', [ge(stock('local'), calamityAt)],
                [set('calamity', true), add('beds', lossUnlessBraced(3)), add('grown', lossUnlessBraced(calamityAt)), add('marks', 1)]),
            event('d_carpenter', 'The carpenter arrives with stakes', [], [set('materials', true)]),
        ],
        controllers: [], people: [],
    },
    presentation: {people: {}, status: [{id: id('report_status'), label: 'Spillway', knowledgeKey: id('report')}]},
};

export function guTributaryStatus(state) {
    const owner = state.actors.player;
    if (owner?.worldId !== worldId) return [];
    const {resources, facts} = owner;
    const amounts = name => resources[id(name)];
    const rows = [
        {label: 'Outside watch', value: `${amounts('outside')} min · ${facts[id('materials')] ? 'carpenter arrived' : 'carpenter due in ' + (repairArrival - amounts('outside')) + ' min'}`},
        {label: 'Tributary', value: `${amounts('rate')} local turns per outside minute`},
        {label: 'Earthly calamity', value: facts[id('calamity')] ? (amounts('brace') ? 'The stakes held' : 'The beds were flattened') : `${calamityAt - amounts('local')} local turns away`},
        {label: 'Aperture', value: `${amounts('essence')} immortal essence · ${amounts('beds')} living beds · ${amounts('grown')} cuttings · ${amounts('marks')} dao marks`},
    ];
    return rows;
}

export async function registerGuTributary(register, choices) {
    const pack = await register(guTributary);
    choices.register({packId: pack.id, label: guTributary.title,
        arrival: 'Play a Gu Immortal at a newly built year essence pool just ahead of an earthly calamity.',
        means: 'Six measures of immortal essence, three reed beds and a carpenter who arrives in three minutes.'});
}
