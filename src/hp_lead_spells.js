import {hpStudyBonus} from './hp_study_rules.js';
import {spellTrialObservation,testedSpellRevision,readSpellTrials} from './spell_trial_evidence.js';
import {extensionFact} from './structured_pack_extensions.js';
// Harry's levitation charm as a cast (W1b, proposal under AD32, LT2): a spell row through the shared spell seam and the shared cast lowering.
// Default, dial, reason: stamina 1 per cast (HP's local cost source; a LOTM caller pays spirituality instead), spent whether the feather rises
// or not. The chance is the first-year dial already used by the Charms class (60% at no practice, 10 points less per step; hpLeadLessons owns it).
// The charm is the power Harry learns in his first Charms lesson (HP_LEVITATION, model 'practice'). A spell row cannot name an existing power
// (ability_records derives `<prefix>.power.<key>`), so the row is lowered and the one cast command is rewritten onto HP_LEVITATION; the generated
// learn/practice commands and power are dropped because the Charms lesson and practice already own them, and the faculty-source requirement is
// dropped because a learned power is the gate here. The cast needs the learned power and being at the school.
// Gaps (unstated, not invented): the wand and the spoken words. The lead life holds no wand fact or item at his first Charms lesson (the wand
// item book.hp.lead.w4_wand belongs to a later window) and no speech fact, so neither is required; both are listed on the row's `unstated`.
// Each cast, lifted or not, adds one step of practice to the charm (Weibao, 2026-11-08), the same step a Charms class try adds.
import {definePowerGrammar} from './power_grammar.js';
import {hpPowerPrices, HP_LEVITATION_PARTS} from './power_grammar_worlds.js';
import {hpSpellAdapter} from './spell_adapter_hp.js';
import {lowerSpellCasts, spellCastFacts} from './spell_cast_lowering.js';
import {hpSpellPower} from './hp_duel_mastery.js';
import {schoolYearPosition} from './book_world_hp_school_calendar.js';
// Shared save identity, pinned against the life-data export by spell_cast_lowering tests.
const HP_LEVITATION = 'book.hp.lead.levitation';

const WORLD = 'book.hp.lead.world', PREFIX = 'book.hp.lead.sp', HALL = 'book.hp.lead.school_hall', KEY = 'levitation_charm';
const note = (key, value) => ({type: 'knowledge', key: `book.hp.lead.${key}`, stage: 'understood', value});
const alive = {fact: 'actor.life', op: 'eq', value: 'alive'};

export const hpLeadPowerLaw = {...hpPowerPrices, functions: {levitate: () => [note('spell.levitation.last', 'You made the motion and said the words, and the feather rose off the desk.')]}};

export const hpLeadSpellSet = definePowerGrammar([{
    key: KEY, label: 'Cast the levitation charm on a feather', sourceId: `${PREFIX}.charm`, origin: {kind: 'teacher'}, fn: 'support',
    formula: [{label: 'At Hogwarts', requires: {fact: 'actor.hp.lead.atSchool', op: 'eq', value: true}}],
    parts: HP_LEVITATION_PARTS,
    failureOutcome: [note('spell.levitation.last', 'You made the motion and said the words, and the feather only shivered. You noticed what you did wrong.')],
    unstated: ['wand (the lead life holds no wand fact at his first Charms lesson)', 'spoken words (no speech fact in the lead life)']}],
    hpLeadPowerLaw, hpSpellAdapter({worldId: WORLD, prefix: PREFIX}));

export const HP_FEATHER_CAST = hpLeadSpellSet.ids[KEY].command;
const castId = HP_FEATHER_CAST;
export const hpLeadChanceFact = id => `hp.lead.spell.${id.slice(PREFIX.length + 1)}.failChance`;

export const hpLeadSpellCommands = lowerSpellCasts(hpLeadSpellSet, {chanceFact: hpLeadChanceFact, practice: {powerOf: () => HP_LEVITATION, amount: 1}}).filter(c => c.id === castId).map(c => {
    const own = hpLeadSpellSet.cards[KEY];
    return {...c, powerId: HP_LEVITATION, group: 'structured_local', worldId: WORLD, location: HALL, audience: ['$actor'],
        requires: {all: [alive, ...own.conditions.map(x => structuredClone(x.requires)), {fact: `power.${HP_LEVITATION}.owned`, op: 'eq', value: true, reason: 'Learn the charm in Charms first.'}],
            reason: 'You need to be at Hogwarts and to know the charm.'}};
});

const levitationFacts = (state, set, options) => Object.fromEntries(Object.entries(spellCastFacts(state, set, options))
    .map(([key, chance]) => [key, Math.max(0, chance - hpStudyBonus(state, 'charms'))]));
const featherFacts = state => levitationFacts(state, hpLeadSpellSet, {chanceFact: hpLeadChanceFact, powerOf: () => HP_LEVITATION});
export function hpLeadFeatherPractice(state) {
    const power = state?.simulation?.powers?.player?.[HP_LEVITATION];
    if(!power?.owned) return null;
    return {tries: power.mastery ?? 0, chance: Math.round(100 * (1 - featherFacts(state)[hpLeadChanceFact(castId)]))};
}

export const hpLeadSpellFacts = state => ({...featherFacts(state), ...hpLeadAdditionalSpellFacts(state), ...labTrialFacts(state), [pathBlocked]: weightPathOpen(state)?0:1, ...levitationFacts(state, benchSpells, {chanceFact: benchChanceFact, powerOf: () => HP_LEVITATION}), ...jinxFacts(state)});

// A second application of the learned charm, not a second learned power. The
// lesson supplier issues one practice feather; the transfer owner conserves it.
export const HP_LEAD_FEATHER_ID = 'book.hp.lead.item.practice_feather';
export const HP_LEAD_FEATHER_KEY = JSON.stringify({id: HP_LEAD_FEATHER_ID});
export const HP_SPELL_PRACTICE = 'book.hp.lead.spell_practice';
const practiceWand = {id: HP_SPELL_PRACTICE + '.class_wand', name: 'Class wand', description: 'A wand supplied for practice after Charms.', value: 0};
const brassWeight = {id: HP_SPELL_PRACTICE + '.brass_weight', name: 'Brass weight', description: 'The little brass weight from beneath the practice board.', value: 0};
const itemKey = item => JSON.stringify({id: item.id});
export const hpLeadPowerItems = [
    {id: HP_LEAD_FEATHER_ID, name: 'Practice feather', description: 'A feather from Charms, light enough to practise on.', value: 0, tags: {feather: true}},
];
export const hpLeadSpellIssueEffects = [{type: 'item', key: HP_LEAD_FEATHER_KEY, amount: 1}];
const passingLaw = {...hpLeadPowerLaw, functions: {...hpLeadPowerLaw.functions,
    pass_feather: parts => [{type: 'transfer', from: '$actor', to: 'book.hp.lead.ron', key: HP_LEAD_FEATHER_KEY, count: parts.targets}, note('spell.passing.last', 'The feather floated over to Ron. He caught it before it reached his nose.')]}};
export const hpLeadPassingSpellSet = definePowerGrammar([{key: 'pass_feather', label: 'Float your feather over to Ron',
    sourceId: `${PREFIX}.charm`, origin: {kind: 'teacher'}, fn: 'craft',
    parts: {functions: ['levitate', 'pass_feather'], magnitude: 1, range: 1, duration: 0, targets: 1, tier: 1},
    formula: [{label: 'At Hogwarts', requires: {fact: 'actor.hp.lead.atSchool', op: 'eq', value: true}},
        {label: 'A practice feather to hand', requires: {fact: `item.${HP_LEAD_FEATHER_KEY}`, op: 'gte', value: 1, reason: 'You need your practice feather.'}}],
    failureOutcome: [note('spell.passing.last', 'The feather wobbled and fell back beside you.')],
    unstated: ['canon range band', 'canon stamina cost', 'spoken words (no speech fact in the lead life)']}], passingLaw, hpSpellAdapter({worldId: WORLD, prefix: PREFIX}));
export const hpLeadAdditionalSpellCommands = lowerSpellCasts(hpLeadPassingSpellSet, {chanceFact: hpLeadChanceFact, practice: {powerOf: () => HP_LEVITATION, amount: 1}})
    .filter(c => c.id === hpLeadPassingSpellSet.ids.pass_feather.command).map(c => ({...c, powerId: HP_LEVITATION, group: 'structured_local', worldId: WORLD, location: HALL, audience: ['$actor'], participants: ['player', 'book.hp.lead.ron'], participantsCoLocated: true,
        requires: {all: [alive, ...hpLeadPassingSpellSet.cards.pass_feather.conditions.map(x => structuredClone(x.requires)),
            {fact: `power.${HP_LEVITATION}.owned`, op: 'eq', value: true, reason: 'Learn the charm in Charms first.'}], reason: 'You need to know the charm and have a practice feather at Hogwarts.'}}));
export const hpLeadAdditionalSpellFacts = state => levitationFacts(state, hpLeadPassingSpellSet, {chanceFact: hpLeadChanceFact, powerOf: () => HP_LEVITATION});

hpLeadSpellCommands.push(...hpLeadAdditionalSpellCommands);

// Duel jinxes as practised spells (OR1 consumer: the corridor duel, tempo_lead_fights.js through hp_duel_mastery.js). Proposals under
// AD38/AD56. Each jinx is its own 'practice' power keyed by its Hogwarts spell row (hpSpellPower); its mastery is the one number both the
// practice fizzle chance below and the duel's hit read. No carry-over from the levitation charm.
// Learning: read it up in the school library. Default, dial, reason: 30 minutes, once. A first-year may read any jinx in the open shelves
// (Locomotor Mortis is a first-year jinx, B1 p175; the body-bind is one Hermione found by reading, B1 p219), so a book teaches it; the
// library keeps term hours and asks which house you are in (the same rule as hpLibraryReason, pinned by tests).
// Practice: Ron lets you try it on him. Default, dial, reason: 1 stamina a try, instant, one practice step either way (Weibao, 2026-11-08,
// every cast teaches); a leg-lock needs legs, so a partner, not a feather. A class wand from the practice bench is the wand in hand.
// Fizzle dials: 60% at no practice for the leg-lock (the levitation charm's first-year start), 70% for the body-bind (the duel already
// lands it less often), both 10 points less per step. Gaps: Ron's own mood and the counter-curse are not modelled; the spoken words are
// unstated as for the charm.
export const HP_JINX = 'book.hp.lead.jinx';
const HP_CLASS_WAND = practiceWand.id;
const JINXES = [
    {key: 'leg_lock', row: 'leg-lock', words: 'Locomotor Mortis', name: 'the Leg-Locker Curse', failure: 0.6,
        worked: 'Ron\'s legs snapped together and he toppled onto a bench, laughing, until you undid it.', fizzled: 'The jinx went wide. Ron\'s legs stayed his own.',
        book: 'You read the Leg-Locker Curse in a library book of jinxes: the words, Locomotor Mortis, and the wand pointed at the legs.'},
    {key: 'body_bind', row: 'body-bind', words: 'Petrificus Totalus', name: 'the Full Body-Bind', failure: 0.7,
        worked: 'Ron went rigid and tipped over like a plank. You released him before anyone noticed.', fizzled: 'Ron flinched but nothing took hold.',
        book: 'You read the Full Body-Bind in a library book of jinxes: the words, Petrificus Totalus, and the wand raised then pointed.'},
];
const jinxPower = j => hpSpellPower(j.row);
const jinxNote = (j, value) => note(`jinx.${j.key}.last`, value);
const jinxLaw = {...hpLeadPowerLaw,
    prices: {...hpLeadPowerLaw.prices,
        failure: {...hpLeadPowerLaw.prices.failure, ...Object.fromEntries(JINXES.map(j => [`function.${j.key}`, j.failure]))},
        perMastery: {...hpLeadPowerLaw.prices.perMastery, ...Object.fromEntries(JINXES.map(j => [`function.${j.key}`, 0.1]))}},
    functions: {...hpLeadPowerLaw.functions, ...Object.fromEntries(JINXES.map(j => [j.key, () => [jinxNote(j, j.worked)]]))}};
const jinxSet = definePowerGrammar(JINXES.map(j => ({key: j.key, label: `Practise ${j.words} on Ron`, sourceId: `${HP_JINX}.${j.key}`, origin: {kind: 'text'}, fn: 'support',
    parts: {functions: [j.key], magnitude: 1, range: 0, duration: 0, targets: 1, tier: 1},
    formula: [{label: 'At Hogwarts', requires: {fact: 'actor.hp.lead.atSchool', op: 'eq', value: true, reason: 'You practise jinxes at school.'}}],
    failureOutcome: [jinxNote(j, j.fizzled)],
    unstated: ['spoken words (no speech fact in the lead life)', 'canon stamina cost']})), jinxLaw, hpSpellAdapter({worldId: WORLD, prefix: HP_JINX}));
const jinxChanceFact = id => `hp.lead.jinx.${id.slice(HP_JINX.length + 1)}.failChance`;
const TERM = 'hp.lead.jinx.term', SORTED = 'hp.lead.jinx.sorted';
const classWand = {fact: `item.${itemKey(practiceWand)}`, op: 'gte', value: 1, reason: 'Take a class wand from the Charms practice bench first.'};
const jinxRead = j => ({fact: `power.${jinxPower(j)}.owned`, op: 'eq', value: true, reason: `Read up ${j.words} first.`});
export const hpLeadJinxReadCommands = JINXES.map(j => ({id: `${HP_JINX}.${j.key}.read`, revision: 1, label: `Read up ${j.words} in the library · 30 min`,
    group: 'structured_local', worldId: WORLD, actorId: 'player', location: HALL, audience: ['$actor'], costs: [], once: true, duration: 30, cancellation: 'refund',
    description: `Find ${j.name} in a book of jinxes and learn the words and the wand movement. Reading teaches it; landing it takes practice.`,
    requires: {all: [alive, {fact: 'actor.hp.lead.atSchool', op: 'eq', value: true, reason: 'The school library is open once you are at Hogwarts.'},
        {fact: SORTED, op: 'eq', value: true, reason: 'You are not sorted yet; the library asks which house you belong to.'},
        {fact: TERM, op: 'eq', value: true, reason: 'The library is shut for the holidays.'}]},
    completionRequires: alive, completionCoLocated: true, completionFailure: 'refund',
    effects: [{type: 'power', powerId: jinxPower(j), operation: 'learn'}, jinxNote(j, j.book)]}));
export const hpLeadJinxCommands = lowerSpellCasts(jinxSet, {chanceFact: jinxChanceFact, practice: {powerOf: key => jinxPower(JINXES.find(j => j.key === key)), amount: 1}})
    .filter(c => JINXES.some(j => c.id === jinxSet.ids[j.key].command)).map(c => {
        const j = JINXES.find(x => c.id === jinxSet.ids[x.key].command);
        return {...c, powerId: jinxPower(j), group: 'structured_local', worldId: WORLD, location: HALL, audience: ['$actor'],
            participants: ['player', 'book.hp.lead.ron'], participantsCoLocated: true,
            description: `Ron lets you try ${j.name} on him. Each try, landed or not, adds one step of practice.`,
            // No top-level reason: the panel names the first unmet leaf (structured_action_reasons.js), so each block says its mechanism.
            requires: {all: [alive, jinxRead(j), ...jinxSet.cards[j.key].conditions.map(x => structuredClone(x.requires)), classWand]}};
    });
const jinxFacts = state => {
    const a = state?.actors?.player, opening = state?.simulation?.knowledge?.player?.['book.hp.lead.opening'];
    // The lead day as book_world_hp_facts.js counts it; schoolYearPosition owns what counts as term.
    const day = opening ? Math.floor((Math.max(0, state.clock - opening.at) + 480) / 1440) : null;
    return {[SORTED]: !!a?.facts?.['hp.lead.house'], [TERM]: a?.facts?.['hp.lead.atSchool'] === true && day != null && schoolYearPosition(day)?.phase === 'term',
        ...spellCastFacts(state, jinxSet, {chanceFact: jinxChanceFact, powerOf: key => jinxPower(JINXES.find(j => j.key === key))})};
};
/** The practised fizzle chance for each jinx, the bench's shape (one step away from the button). */
export const hpLeadJinxChances = state => Object.fromEntries(JINXES.map(j => [jinxSet.ids[j.key].command, jinxFacts(state)[jinxChanceFact(jinxSet.ids[j.key].command)]]));
/** OR6: per jinx command, its fizzle chance and the last try's note ("Ron's legs snapped together…" or "The jinx went wide…"), for the row. */
export const hpLeadJinxRows = state => {
    const facts = jinxFacts(state), known = state?.simulation?.knowledge?.player || {};
    return Object.fromEntries(JINXES.map(j => {const id = jinxSet.ids[j.key].command; return [id, {failChance: facts[jinxChanceFact(id)] ?? null, last: [j.worked, j.fizzled].includes(known[`book.hp.lead.jinx.${j.key}.last`]?.value) ? known[`book.hp.lead.jinx.${j.key}.last`].value : null}];})); // reading it up writes the same key; only a try is a last try
};
hpLeadSpellCommands.push(...hpLeadJinxReadCommands, ...hpLeadJinxCommands);

// The practice board is an authored object in the school hall. Its one saved
// support fact stays authoritative for both kinds of cast.
const BOARD = HP_SPELL_PRACTICE + '.board_aloft';
const boardNote = value => ({type: 'knowledge', key: HP_SPELL_PRACTICE + '.last', stage: 'understood', value});
const ANGLE = HP_SPELL_PRACTICE + '.board_tilted';
const angleEffect = value => ({type:'fact',scope:'world',key:ANGLE,value});
const WEIGHT_TAKEN = HP_SPELL_PRACTICE+'.weight_taken';
const STANCE = HP_SPELL_PRACTICE+'.at_rail';
const weightAvailable = {fact:'world.'+WEIGHT_TAKEN,op:'eq',value:false,reason:'The brass weight has already been taken.'};
const atRail = {fact:'actor.'+STANCE,op:'eq',value:true};
const atDesk = {fact:'actor.'+STANCE,op:'eq',value:false,reason:'Come back to the desk to reach underneath.'};
const stanceEffect = value => ({type:'fact',scope:'actor',key:STANCE,value});
const takeWeightEffects = [
    {type:'fact',scope:'world',key:WEIGHT_TAKEN,value:true},
    {type:'item',key:itemKey(brassWeight),amount:1},
];
const boardEffect = value => ({type: 'fact', scope: 'world', key: BOARD, value});
const boardAloft = {fact: `world.${BOARD}`, op: 'eq', value: true, reason: 'Raise the board before reaching underneath.'};
const school = {fact: 'actor.hp.lead.atSchool', op: 'eq', value: true};
const learned = {fact: `power.${HP_LEVITATION}.owned`, op: 'eq', value: true, reason: 'Learn the charm in Charms first.'};
const heldWand = {fact: `item.${itemKey(practiceWand)}`, op: 'gte', value: 1, reason: 'Take a class wand before trying the charm.'};
const benchLaw = {...hpLeadPowerLaw, functions: {
    support_board: () => [boardEffect(true), boardNote('The board rose. You can reach the brass weight underneath.')],
}};
const benchSpells = definePowerGrammar([{
    key: 'lift_board', label: 'Levitate the practice board', sourceId: `${HP_SPELL_PRACTICE}.charm`, origin: {kind: 'teacher'}, fn: 'support',
    parts: {...HP_LEVITATION_PARTS, functions: ['support_board']},
    formula: [
        {label: 'Class wand', requires: heldWand},
        {label: 'Wingardium Leviosa, with a swish and flick', requires: {not: boardAloft, reason: 'The board is already in the air.'}},
    ],
    failureOutcome: [boardNote('The board rattled against the desk and stayed there.')],
}], benchLaw, hpSpellAdapter({worldId: WORLD, prefix: HP_SPELL_PRACTICE}));
const benchChanceFact = id => `spell.${id}.failChance`;
const benchCast = lowerSpellCasts(benchSpells, {chanceFact: benchChanceFact, practice: {powerOf: () => HP_LEVITATION, amount: 1}})
    .find(command => command.id === benchSpells.ids.lift_board.command);
export const HP_LIFT_BOARD_COMMAND = benchCast.id;
const benchAction = (command, conditions) => ({
    group: 'structured_local', revision: 1, worldId: WORLD, location: HALL, audience: ['$actor'], ...command, actorId: 'player', duration: 0,
    requires: {all: [alive, school, learned, {fact: extensionFact(HP_SPELL_PRACTICE), op: 'eq', value: true, reason: 'Open the Charms practice bench first.'}, ...conditions]},
});
export const hpLeadBenchCommands = [
    benchAction({
        id: `${HP_SPELL_PRACTICE}.take_class_wand`, label: 'Take a class wand', once: true,
        description: 'Pick up a wand for the practice board after Charms.',
        effects: [{type: 'item', key: itemKey(practiceWand), amount: 1}, boardEffect(false), stanceEffect(false), {type:'fact',scope:'world',key:WEIGHT_TAKEN,value:false}],
    }, [{not: heldWand, reason: 'You already have a class wand.'}]),
    benchAction({
        ...benchCast, powerId: HP_LEVITATION,
        description: 'Say Wingardium Leviosa with a swish and flick to raise the board.',
    }, benchSpells.cards.lift_board.conditions.map(condition => condition.requires)),
    benchAction({
        id: `${HP_SPELL_PRACTICE}.take_brass_weight`, label: 'Take the brass weight', once: true,
        description: 'Reach beneath the board while it is in the air.',
        effects: takeWeightEffects,
    }, [boardAloft,atDesk,weightAvailable]),
    benchAction({
        id: `${HP_SPELL_PRACTICE}.release_board`, label: 'Set the board down',
        description: 'End the charm and lower the board to the desk.',
        effects: [boardEffect(false), angleEffect(false), boardNote('The board settled on the desk.')],
    }, [boardAloft]),
];

// Authored practice model: mental delivery needs prior fluency. A guiding turn
// can add an angle when the caster deliberately tries to tilt this board.
const experimentKey = key => HP_SPELL_PRACTICE + '.draft.' + key;
const draftAxes = {
    delivery: {spoken:'Speak Wingardium Leviosa',mental:'Form the incantation silently'},
    stroke: {standard:'Use the swish and flick',guided:'Finish with a guiding turn'},
    aim: {raise:'Aim for a level lift',tilt:'Aim to tip the near edge'},
};
const selected = (axis,value) => ({fact:'actor.'+experimentKey(axis),op:'eq',value});
const draftEffect = (axis,value) => ({type:'fact',scope:'actor',key:experimentKey(axis),value});
const draftExists = {any:Object.keys(draftAxes.delivery).map(value=>selected('delivery',value))};
const benchEdits = Object.entries(draftAxes).flatMap(([axis,choices])=>Object.entries(choices).map(([value,label])=>benchAction({
    id:experimentKey(axis)+'.'+value,label,visibleWhen:{all:[draftExists,{not:selected(axis,value)}]},
    effects:[draftEffect(axis,value)],
},[draftExists])));

const variants = Object.keys(draftAxes.delivery).flatMap(delivery=>Object.keys(draftAxes.stroke).flatMap(stroke=>
    Object.keys(draftAxes.aim).map(aim=>({delivery,stroke,aim}))));
const fluency = 3;
const records = (key,worked,text) => [
    spellTrialObservation(HP_SPELL_PRACTICE,key,worked,text),
    boardNote(text),
    {type:'power',powerId:HP_LEVITATION,operation:'refine',amount:1},
];
const techniqueText = ({delivery,stroke,aim}) =>
    [draftAxes.delivery[delivery],draftAxes.stroke[stroke],draftAxes.aim[aim]].join('. ')+'.';
const labTrials = variants.map(({delivery,stroke,aim})=>{
    const key=[delivery,stroke,aim].join('.');
    const parameters=[selected('delivery',delivery),selected('stroke',stroke),selected('aim',aim)];
    const angle=stroke==='guided'&&aim==='tilt';
    const success=aim==='raise'||angle;
    const worked=angle?'The board held at an angle. You can see the mark cut into the near edge.':'The board rose level.';
    const chanceFact=HP_SPELL_PRACTICE+'.trial.'+key+'.chance';
    const failure=delivery==='mental'?'The silent attempt faltered. The board stayed on the desk.':'The motion slipped. The board stayed on the desk.';
    const outcomes=success?[
        {id:'lifted',weight:{fact:chanceFact,scale:-1,add:1},effects:[boardEffect(true),angleEffect(angle),...records(key,true,worked)]},
        {id:'fizzled',weight:{fact:chanceFact},effects:records(key,false,failure)},
    ]:undefined;
    return benchAction({
        id:HP_SPELL_PRACTICE+'.try.'+key,label:'Try your drafted cast',powerId:HP_LEVITATION,
        description:techniqueText({delivery,stroke,aim}),
        visibleWhen:{all:parameters},costs:[{type:'vital',key:'stamina',amount:-1}],
        ...(outcomes?{outcomes}:{effects:records(key,false,'The upward flick lifted neither edge. Try a motion that guides the edge you mean to tip.')}),
    },[heldWand,{not:boardAloft,reason:'Set the board down before trying a new cast.'},...parameters]);
});
const writtenRecipes = variants.flatMap(({delivery,stroke,aim})=>{
    if(aim==='tilt'&&stroke==='standard')return [];
    const key=[delivery,stroke,aim].join('.');
    const settings={delivery,stroke,aim};
    const parameters=Object.entries(settings).map(([axis,value])=>selected(axis,value));
    const {proven,recorded,write}=testedSpellRevision(HP_SPELL_PRACTICE,key,key,techniqueText(settings));
    return [
        benchAction({
            id:HP_SPELL_PRACTICE+'.write.'+key,label:'Write up the successful draft',once:true,
            description:techniqueText(settings),visibleWhen:{all:[...parameters,proven]},
            effects:[write],
        },[...parameters,proven]),
        benchAction({
            id:HP_SPELL_PRACTICE+'.recall.'+key,
            label:'Recall '+(delivery==='spoken'?'spoken':'silent')+' '+(stroke==='guided'?'guided':'standard')+' '+(aim==='tilt'?'tilt':'lift'),
            visibleWhen:{all:[recorded,{not:{all:parameters}}]},
            effects:Object.entries(settings).map(([axis,value])=>draftEffect(axis,value)),
        },[recorded]),
    ];
});
hpLeadBenchCommands.push(
    benchAction({
        id:HP_SPELL_PRACTICE+'.start_draft',label:'Start a Levitation draft',once:true,
        description:'Change how you say the words, how you move the wand, or what you want the board to do.',
        effects:[draftEffect('delivery','spoken'),draftEffect('stroke','standard'),draftEffect('aim','raise')],
    },[heldWand]),
    ...benchEdits,
    ...labTrials,
    ...writtenRecipes,
    benchAction({
        id:HP_SPELL_PRACTICE+'.inspect_edge',label:'Read the mark on the raised edge',once:true,
        effects:[{type:'knowledge',key:HP_SPELL_PRACTICE+'.edge_mark',stage:'understood',value:'The mark identifies which edge was meant to face the reader.'}],
    },[boardAloft,{fact:'world.'+ANGLE,op:'eq',value:true,reason:'Tilt the raised board to bring its edge into view.'}]),
);

function labTrialFacts(state) {
    const mastery=state.simulation?.powers?.player?.[HP_LEVITATION]?.mastery??0;
    const base=levitationFacts(state,benchSpells,{chanceFact:benchChanceFact,powerOf:()=>HP_LEVITATION})[benchChanceFact(benchCast.id)];
    return Object.fromEntries(variants.map(({delivery,stroke,aim})=>[
        HP_SPELL_PRACTICE+'.trial.'+[delivery,stroke,aim].join('.')+'.chance',
        delivery==='mental'?(mastery<fluency?1:Math.min(1,base+0.2)):base,
    ]));
}
export function hpLeadTrialJournal(state) {
    return readSpellTrials(HP_SPELL_PRACTICE,state.simulation?.knowledge?.player).map(({method,text})=>{
        if(method==='accio.weight')return 'Accio. '+text;
        const [delivery,stroke,aim]=method.split('.');
        return techniqueText({delivery,stroke,aim})+' '+text;
    });
}

// Accio is a separate taught method. The board is a physical obstruction in
// this setup. Lifting it opens a path but does not fetch the weight by itself.
const ACCIO = HP_SPELL_PRACTICE+'.accio';
const knowsAccio = {fact:'knowledge.'+ACCIO+'.understood',op:'eq',value:true,reason:'Study the Summoning Charm first.'};
const pathBlocked = HP_SPELL_PRACTICE+'.summoning_path_blocked';
hpLeadBenchCommands.push(
    benchAction({
        id:ACCIO+'.study',label:'Study the Summoning Charm',once:true,
        description:'Read the separate charm for drawing an object toward you.',
        effects:[{type:'knowledge',key:ACCIO,stage:'understood',value:'Accio draws a chosen loose object toward the caster. For the bench exercise, keep a clear path to the weight.'}],
    },[heldWand]),
    benchAction({
        id:ACCIO+'.step_back',label:'Step back to the rail',visibleWhen:{all:[knowsAccio,atDesk]},
        description:'From the rail, the weight is too far to reach by hand.',
        effects:[stanceEffect(true)],
    },[heldWand,knowsAccio,atDesk]),
    benchAction({
        id:ACCIO+'.return_to_desk',label:'Return to the desk',visibleWhen:atRail,effects:[stanceEffect(false)],
    },[atRail]),
    benchAction({
        id:ACCIO+'.summon_weight',label:'Summon the brass weight',visibleWhen:atRail,
        description:'Say Accio and call the weight to your hand.',
        costs:[{type:'vital',key:'stamina',amount:-1}],
        outcomes:[
            {id:'arrived',weight:{fact:pathBlocked,scale:-1,add:1},effects:[...takeWeightEffects,
                spellTrialObservation(HP_SPELL_PRACTICE,'accio.weight',true,'The weight flew through the gap and into your hand.'),
                boardNote('The weight flew through the gap and into your hand.')]},
            {id:'blocked',weight:{fact:pathBlocked},effects:[
                spellTrialObservation(HP_SPELL_PRACTICE,'accio.weight',false,'The weight clicked against the board and stayed where it was.'),
                boardNote('The weight clicked against the board and stayed where it was.')]},
        ],
    },[heldWand,knowsAccio,atRail,weightAvailable]),
);

export function hpLeadPracticeExtension(base) {
    return {
        schema: 1, id: HP_SPELL_PRACTICE, revision: 1,
        base: {id: base.id, revision: base.revision, contentHash: base.contentHash},
        label: 'Charms practice bench',
        description: 'Try the Levitation Charm on a practice board after your first lesson.',
        requires: learned, reason: 'Learn the Levitation Charm in Charms first.',
        items: [practiceWand, brassWeight].map(({name, ...item}) => ({...item, label: name})),
        commands: hpLeadBenchCommands,
    };
}

// Optional bench experiments (proposal). The issued practice commands and their
// content pin stay byte-identical. A guard checks the old controls too.
export const HP_EXPERIMENT = 'book.hp.lead.charm_experiments';
const heldKey = id => HP_EXPERIMENT + '.held.' + id;
const placeKey = id => HP_EXPERIMENT + '.place.' + id;
// Proposed apparatus. The pan pulls up the latch, and the dipper swings
// above the well on a spring. The token never leaves the practice bench.
export const benchThings = {
    board:{label:'Practice board',home:'desk',covers:'under',obstacle:'The board covers the brass weight.'},
    weight:{label:'Brass weight',home:'under',collect:'hand'},
    ron:{label:'Ron',home:'desk',kind:'body'}, player:{label:'Yourself',home:'hand',kind:'self'},
    latch:{label:'Latch',home:'shut',returns:true,vertical:true,counterpan:'pan',covers:'box',
        raised:'The full pan pulled the latch up.',obstacle:'The token knocked against the lid.',
        rebound:'The latch snapped shut.'},
    token:{label:'Token',home:'box'},
    water:{label:'Water',home:'well',falls:{air:'well',hand:'pan'},rim:{well:'hand'},
        landing:{pan:'The water fell into the pan.',well:'The water fell back into the well.'}},
    dipper:{label:'Dipper',home:'hook',returns:true,vertical:true,catches:'air',bowl:'bowl',
        rebound:'The dipper swung back to its hook.'},
};
// Proposal: long enough for a second try, short enough to wait out alone.
// Time support and restraint independently. Pinning someone in the air
// does not buy more lift. Old untimed effects on people have already ended.
export const personCharmMinutes = 5;
const person = id => id === 'player' || id === 'ron';
export function benchThing(state, id) {
    const facts = state.worlds?.[WORLD]?.facts ?? {};
    const taken = id === 'weight' && facts[WEIGHT_TAKEN] === true;
    const place = taken ? 'hand' : id === 'board' && facts[BOARD] ? 'air' : facts[placeKey(id)] ?? benchThings[id].home;
    const held = facts[heldKey(id)] === true, home = benchThings[id].home;
    if (!person(id)) return {place,held,taken,home};
    const left = key => {
        const at = facts[key+'.at'];
        return Number.isSafeInteger(at) && at<=state.clock ? Math.max(0,at+personCharmMinutes-state.clock) : 0;
    };
    const holdLeft = held ? left(heldKey(id)) : 0;
    const moveLeft = place!==home ? left(placeKey(id)) : 0;
    return {place:moveLeft ? place : home, held:holdLeft>0, taken, home, holdLeft, moveLeft};
}
export function weightPathOpen(state) {
    return benchThing(state,'board').place !== 'desk' || benchThing(state,'weight').place !== 'under';
}
export function benchChange(state, id, {place,held}) {
    const fact = (key,value) => ({type:'fact',scope:'world',key,value});
    const effects = [fact(heldKey(id),held)];
    if (person(id)) {
        const before = benchThing(state,id);
        if (held && !before.held) effects.push(fact(heldKey(id)+'.at',state.clock));
        if (place !== before.place && place !== before.home) effects.push(fact(placeKey(id)+'.at',state.clock));
    }
    if (id === 'weight' && place === 'hand') return [...effects, ...takeWeightEffects];
    if (id === 'board') {
        effects.push(boardEffect(place === 'air'));
        if (place !== 'air') effects.push(angleEffect(false));
        // Only the existing support fact records a lift, so the old release clears it.
        if (place === 'air') place = benchThings.board.home;
    }
    return [...effects,fact(placeKey(id),place)];
}
export const heldReason = 'Choose End hold in your spellbook before moving it.';
const aloftReason = 'You’re in the air. Choose Set down in your spellbook before you leave.';
export function casterHoldReason(state) {
    const {holdLeft} = benchThing(state,'player');
    if (holdLeft) return `Still held fast · ${holdLeft} min left.`;
}

// Read the registered commands after the optional hall exits are installed.
// Guard preview and execution alike without changing any saved definition.
export function benchGuards(lead) {
    const guards = {};
    const commands = [...lead.simulation.commands,...lead.extensions.flatMap(e=>e.commands)];
    for (const command of commands) {
        if (command.actorId!=='player' || command.location!==HALL) continue;
        const changes = [...(command.effects ?? []), ...(command.outcomes ?? []).flatMap(o => o.effects)];
        const leaves = changes.some(e=>e.type==='relocate' && ['player','$actor'].includes(e.actor) && e.location!==HALL);
        const moves = key => changes.some(e => e.type === 'fact' && e.key === key);
        const id = moves(BOARD) ? 'board' : moves(WEIGHT_TAKEN) ? 'weight' : null;
        // A hold stops everything he could do in the hall, reading included.
        guards[command.id] = state => {
            const reason = casterHoldReason(state);
            if (reason) return [reason];
            if (leaves && benchThing(state,'player').place === 'air') return [aloftReason];
            if (!id) return [];
            const thing = benchThing(state,id);
            if (thing.held) return [heldReason];
            if (id === 'board' && thing.place === 'hand') return ['Choose Set down in your spellbook to return the board to the desk.'];
            return [];
        };
    }
    return guards;
}

// Each price is an ordinary stamina reservation. Only the spellbook supplies
// the selected command and live odds. Accio is book knowledge, without a power.
export const benchPrices = [1,2,4];
// Accio borrows the first-year practice curve. Count attempts across prices.
function summoningFailure(state) {
    const player = state.actors.player;
    const tries = benchPrices.reduce((sum,cost)=>sum+(player.completed[HP_EXPERIMENT+'.summoning.'+cost] ?? 0),
        player.facts[joinedPractice] ?? 0);
    return Math.max(0, 0.6 - 0.1 * tries - hpStudyBonus(state,'charms'));
}
export const benchSources = [
    {id:'levitation', label:'Lift', power:HP_LEVITATION, failure:state => featherFacts(state)[hpLeadChanceFact(castId)]},
    {id:'summoning', label:'Summon', knowledge:ACCIO, failure:summoningFailure},
    ...JINXES.map(j => ({id:j.row, label:'Bind', power:jinxPower(j),
        failure:state => jinxFacts(state)[jinxChanceFact(jinxSet.ids[j.key].command)]})),
];
export const castWorked = HP_EXPERIMENT+'.worked';
export const castChoice = HP_EXPERIMENT+'.choice';
export const castChance = HP_EXPERIMENT+'.failure';
export const joinedPractice = HP_EXPERIMENT+'.joined.summoning';
export const joinedResult = HP_EXPERIMENT+'.landed';
export const joinedWeights = ['both','first','neither'].map(key=>HP_EXPERIMENT+'.chance.'+key);
export const joinedCommand = cost=>HP_EXPERIMENT+'.joined.'+cost;
// The one-motion bench only lacked the joined commands. Its saves keep their
// charms and move to this content when they load. Its commands are instant,
// so no pending work needs converting.
// The school has two identities, with and without the private cast.
const oneMotionContent = {
    'sha256:f9cfc3e531af70cd0cab095801b536ac60d52f4bdb0369dddcdce623d4760d5d':'sha256:f04c3070f41114baaa747480e51a88f406d1dd2371f637862fc3d772c266eff2',
    'sha256:660dedbf984a5469f8f51f9dfa07d16c80dbe30977805cc3f8cf0384758cbcac':'sha256:464b4a1b6f2e729ade09d6c33abb09cd72077ac75d5a5057150025f63a05a00d',
};
export const hpExperimentPrevious = base => {
    const contentHash = oneMotionContent[base.contentHash];
    return contentHash && {revision:1,contentHash};
};
export function hpExperimentExtension(base) {
    // Fixed denominations keep the pin independent of future grammar fits.
    const commands = benchSources.flatMap(source => benchPrices.map(cost => {
        const id = HP_EXPERIMENT+'.'+source.id+'.'+cost;
        const result = value => [{type:'fact',scope:'actor',key:castWorked,value},
            ...(source.power ? [{type:'power',powerId:source.power,operation:'refine',amount:1}] : [])];
        return benchAction({
            id,label:'Try a charm from your spellbook', visibleWhen:{fact:castChoice,op:'eq',value:id},
            ...(source.power ? {powerId:source.power} : {}),
            costs:[{type:'vital',key:'stamina',amount:-cost}],
            outcomes:[{id:'cast',weight:{fact:castChance,scale:-1,add:1},effects:result(true)},
                {id:'fizzled',weight:{fact:castChance},effects:result(false)}],
        },[heldWand,{fact:extensionFact(HP_EXPERIMENT),op:'eq',value:true},...(source.knowledge ? [knowsAccio] : [])]);
    }));
    // The draw pays the whole price once. Only the spellbook knows which
    // sources were reached, so it applies their practice with the landing.
    const sums = new Set(benchPrices.flatMap(a=>benchPrices.map(b=>a+b)));
    for (const cost of sums) {
        const id = joinedCommand(cost);
        commands.push(benchAction({
            id,label:'Try a joined charm',visibleWhen:{fact:castChoice,op:'eq',value:id},
            costs:[{type:'vital',key:'stamina',amount:-cost}],
            outcomes:joinedWeights.map((fact,i)=>({id:['both','first','neither'][i],weight:{fact},
                effects:[{type:'fact',scope:'actor',key:joinedResult,value:2-i}]})),
        },[heldWand,{fact:extensionFact(HP_EXPERIMENT),op:'eq',value:true}]));
    }
    return {schema:1,id:HP_EXPERIMENT,revision:1,dependsOn:[HP_SPELL_PRACTICE],
        base:{id:base.id,revision:base.revision,contentHash:base.contentHash},
        label:'Charm experiments',description:'Open your spellbook in the Great Hall to try a familiar charm on a new target.',
        requires:heldWand,reason:'Take a class wand from the Charms practice bench first.',commands};
}
