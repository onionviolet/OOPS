// Message Batches reading protocol (v4): one structured request per shard, pass 1 census then pass 2 scenes.
// Pure functions plus a client factory. The SDK is imported only by `makeClient`, so tests and dry runs never need it.
// Paid API route: see docs/TOOL_REGISTRY.md (`anthropic-batch`, `openai-batch`). Source text goes to the plan model's provider; outputs stay in the
// gitignored private folder. The key is read from ANTHROPIC_API_KEY or OPENAI_API_KEY (an OpenAI `model`, openai_batch.mjs) at run time and is never logged or written.
import {readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync, unlinkSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseShard, lintScenes, lintCensus, lintFills, ACTION_CLASSES, MOTIVES, KINDS, RULE_KINDS} from './lint_lead_run.mjs';
import {extractCandidates, buildGlossary, glossaryHits, auditShard} from './shard_tools.mjs';
import {worldProfile, languageRules, parseLocator, formatLocator, sharedWordRun, LOCATOR_ANY} from './world_profiles.mjs';
import {OPENAI_PRICES, isOpenAIModel, makeOpenAIClient} from './openai_batch.mjs';
import {profileEmphasis} from './genre_profiles.mjs';

export const MODEL = 'claude-haiku-5-5';
// claude-api skill cached table 2026-10-06: Haiku 5.5, prompts up to 100K tokens; the Batch API is half price.
export const PRICE = Object.freeze({inPerM: 0.10, outPerM: 0.50, batchFactor: 0.5, cacheReadFactor: 0.1, cacheWriteFactor: 1.25, promptCap: 100000});
// Per-model standard prices (same cached table): Sonnet 5.5 is $2 / $10.
export const PRICES = Object.freeze({'claude-haiku-5-5': PRICE, 'claude-sonnet-5-5': {...PRICE, inPerM: 2, outPerM: 10}, ...OPENAI_PRICES});
/** Price row for a model. An OpenAI model with no row is an error, so an estimate never borrows Haiku's prices for it. */
export function priceFor(model = MODEL) {
    if (PRICES[model]) return PRICES[model];
    if (isOpenAIModel(model)) throw new Error(`no price row for ${model}; add it to OPENAI_PRICES in openai_batch.mjs from the pricing page`);
    return PRICE;
}
const here = dirname(fileURLToPath(import.meta.url));
const DOCS = resolve(here, '../../docs/gm/dispatch/protagonist-life-2026-10-27');

// ---- schema -------------------------------------------------------------------------------------------------
// Strict-output rules, learned from live rejections: every object has additionalProperties:false; no min/max constraints; no recursion;
// at most 24 optional properties and at most 16 union-typed properties (nullable or anyOf) per schema. So there are no unions: an absent
// optional field is omitted and `normalize` restores the nulls the lint expects. Rarely used card fields (conflict, tone, open, hook,
// estimateBy, voice, procedure, tech) are not in the batch schema; a later round can add them if a book needs them.
const str = {type: 'string'}, num = {type: 'number'}, bool = {type: 'boolean'};
const arr = items => ({type: 'array', items});
const obj = (properties, required = []) => ({type: 'object', properties, required, additionalProperties: false});
const label = {type: 'string', enum: ['S', 'I', 'U']};
const evidence = obj({label, locator: str, kind: str}, ['label', 'locator', 'kind']);

const SCENE = obj({
    schema: {type: 'string', enum: ['lead-run/1.3']}, beat: str, order: num, pov: str,
    date: obj({anchor: str, offsetDays: num, value: str, label, note: str}, ['value', 'label']),
    timeOfDay: obj({value: str, precision: {type: 'string', enum: ['day', 'band', 'hour', 'minute']}, evidence: str}, ['value', 'precision']),
    place: str,
    deps: arr(obj({id: str, kind: {type: 'string', enum: ['after', 'needs']}}, ['id', 'kind'])),
    steps: arr(obj({verb: str, class: str, label, time: obj({minutes: num, band: str}), inputs: arr(str), outputs: arr(str),
        gains: arr(str), requires: arr(str)}, ['verb', 'class', 'label'])),
    touched: arr(obj({kind: str, id: str, status: {type: 'string', enum: ['present', 'partial', 'missing']}}, ['kind', 'id', 'status'])),
    present: arr(str),
    knowledge: arr(obj({fact: str, change: {type: 'string', enum: ['gained', 'lost']}, from: str, locator: str}, ['fact', 'change', 'from', 'locator'])),
    motives: arr(obj({tag: str, locator: str}, ['tag', 'locator'])),
    choices: arr(obj({taken: str, options: arr(str), label, locator: str}, ['taken', 'options', 'label', 'locator'])),
    options: arr(obj({action: str, class: str, needs: arr(str), taken: bool, label, locator: str}, ['action', 'class', 'needs', 'taken', 'label', 'locator'])),
    outcomes: arr(obj({fact: str, value: str, class: {type: 'string', enum: ['carried', 'changed', 'blocked']}}, ['fact', 'value', 'class'])),
    anchors: arr(obj({fact: str, value: num, unit: str, scope: {type: 'string', enum: ['lead', 'household']}, locator: str, approx: bool},
        ['fact', 'value', 'unit', 'scope', 'locator'])),
    weight: {type: 'string', enum: ['great', 'routine']},
    footprint: obj({places: arr(str), window: obj({anchor: str, fromOffsetDays: num, toOffsetDays: num}), hazards: arr(str), roles: arr(str)}, ['places', 'window']),
    sealed: arr(str), evidence: arr(evidence), mechanism: str,
}, ['schema', 'beat', 'order', 'pov', 'date', 'timeOfDay', 'place', 'deps', 'steps', 'touched', 'present', 'knowledge', 'motives',
    'choices', 'options', 'outcomes', 'anchors', 'weight', 'sealed', 'evidence']);

const CENSUS = obj({
    schema: {type: 'string', enum: ['census/1.3']}, id: str, label: str, zh: str,
    nameSource: {type: 'string', enum: ['repo', 'wiki', 'pinyin-unconfirmed']}, kind: str, rung: {type: 'string', enum: ['M0', 'M1']},
    whereabouts: arr(obj({place: str, era: str, status: {type: 'string', enum: ['stated', 'claimed', 'inferred']}, locator: str},
        ['place', 'era', 'status', 'locator'])),
    firstMention: str, touchedByLead: bool, aliases: arr(str), claimant: str,
    amount: obj({value: num, unit: str, per: str, cap: num}, ['value', 'unit']), note: str,
}, ['schema', 'id', 'label', 'zh', 'nameSource', 'kind', 'rung', 'whereabouts', 'firstMention', 'touchedByLead', 'aliases', 'claimant', 'note']);

const FILL = obj({
    schema: {type: 'string', enum: ['fill/1.3']}, id: str, for: str, kind: str, what: str,
    status: {type: 'string', enum: ['authored-proposal']}, layer: {type: 'string', enum: ['implied', 'period', 'invented']},
    basis: arr(str), respects: arr(str), replaceableBy: str, confidence: {type: 'string', enum: ['high', 'medium', 'low']},
}, ['schema', 'id', 'for', 'kind', 'what', 'status', 'layer', 'basis', 'respects', 'replaceableBy', 'confidence']);

/** Restore the nulls and types the lint expects for fields the schema left optional. */
export function normalize(rows) {
    const out = {};
    if (rows.scenes) out.scenes = rows.scenes.map(r => {
        const x = {...r, date: {anchor: null, offsetDays: null, ...r.date}, footprint: r.footprint ?? null, mechanism: r.mechanism ?? null};
        // Evidence kinds `dialogue:<who>` must match [\w.-]+: a speaker written with a space ("Old Neil") is a lint failure for free, so fix it here.
        x.evidence = (r.evidence || []).map(e => { const m = /^(thought|dialogue|dream):(.*)$/.exec(e.kind || ''); return m ? {...e, kind: `${m[1]}:${m[2].trim().replace(/[^\w.]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown'}`} : e; });
        x.outcomes = (r.outcomes || []).map(o => ({...o, value: o.value === 'true' ? true : o.value === 'false' ? false : o.value}));
        return x;
    });
    if (rows.census) out.census = rows.census.map(r => ({firstVolume: null, ...r}));
    if (rows.fills) out.fills = rows.fills;
    for (const k of Object.values(EXTRA_PASSES).flat()) if (rows[k]) out[k] = rows[k];
    return out;
}

// Passes 3-5 (own-style coverage, READINESS_AND_SCOPE C1-C3): rules, people, texture. Prompt mode only (too large for a strict grammar); rows are linted
// for labels and locators in code. Ids reuse the known-names table; free text is the model's own words (no source quotes).
// Readers record; they do not invent (Weibao, 2026-10-28: record everything, gaps are considered afterwards). Labels: T stated outright, S shown in action,
// I implied, U unsettled. A fact that fits no field goes in `other` so the schema never drops it. Recipe rows follow the shared process envelope
// (`defineProcess`: slots with item, qty, unit, role; minutes; product; ritual) so an implementer can build from rows instead of the book.
const lab = {type: 'string', enum: ['T', 'S', 'I', 'U']};
const AMOUNT = {qty: num, unit: str};
const RULE = obj({id: str, name: str, kind: {type: 'string', enum: ['rite', 'potion', 'ability', 'craft', 'spell', 'law', 'custom', 'institution', 'other']}, worldKind: str,
    conditions: arr(str), steps: arr(obj({what: str, minutes: num, label: lab, locator: str}, ['what', 'label', 'locator'])),
    inputs: arr(obj({item: str, ...AMOUNT, role: {type: 'string', enum: ['main', 'auxiliary', 'tool', 'catalyst', 'fee', 'other']}, label: lab, locator: str}, ['item', 'role', 'label', 'locator'])),
    products: arr(obj({item: str, ...AMOUNT, label: lab, locator: str}, ['item', 'label', 'locator'])), minutes: num, place: str,
    costs: arr(obj({what: str, amount: num, unit: str, label: lab, locator: str}, ['what', 'label', 'locator'])),
    ritual: obj({needed: bool, scale: str, steps: arr(str), label: lab, locator: str}, ['needed', 'label', 'locator']),
    results: arr(obj({when: {type: 'string', enum: ['success', 'failure', 'partial']}, what: str, label: lab, locator: str}, ['when', 'what', 'label', 'locator'])), limits: arr(str),
    consequences: arr(obj({trigger: str, response: str, by: str, label: lab, locator: str}, ['trigger', 'response', 'by', 'label', 'locator'])), who: arr(str), label: lab, locator: str},
    ['id', 'name', 'kind', 'conditions', 'steps', 'inputs', 'products', 'costs', 'results', 'limits', 'consequences', 'who', 'label', 'locator']);
const PERSON = obj({id: str, label: lab, locator: str,
    routine: arr(obj({days: str, from: str, to: str, place: str, what: str, label: lab, locator: str}, ['days', 'place', 'label', 'locator'])),
    relations: arr(obj({with: str, kind: str, attitude: str, basis: str, label: lab, locator: str}, ['with', 'kind', 'attitude', 'basis', 'label', 'locator'])),
    knows: arr(obj({fact: str, since: str, label: lab, locator: str}, ['fact', 'since', 'label', 'locator'])),
    reacts: arr(obj({to: str, response: str, label: lab, locator: str}, ['to', 'response', 'label', 'locator'])),
    speech: arr(str), wants: arr(str),
    reveals: arr(obj({same_as: str, label: lab, locator: str}, ['same_as', 'label', 'locator']))},
    ['id', 'label', 'locator', 'routine', 'relations', 'knows', 'reacts', 'speech', 'wants', 'reveals']);
const OTHER = obj({what: str, about: arr(str), label: lab, locator: str}, ['what', 'about', 'label', 'locator']);
const PLACE = obj({id: str, within: str, hours: str, access: arr(str), crowd: str, label: lab, locator: str,
    affordances: arr(obj({class: str, what: str, needs: arr(str)}, ['class', 'what', 'needs'])),
    routes: arr(obj({to: str, minutes: num, mode: str}, ['to', 'minutes', 'mode']))},
    ['id', 'within', 'hours', 'access', 'crowd', 'label', 'locator', 'affordances', 'routes']);
const SERVICE = obj({place: str, what: str, price: str, hours: str, label: lab, locator: str}, ['place', 'what', 'price', 'hours', 'label', 'locator']);
const NEWS = obj({date: str, what: str, scope: {type: 'string', enum: ['public', 'private']}, carriedBy: str, label: lab, locator: str}, ['date', 'what', 'scope', 'carriedBy', 'label', 'locator']);
const CUSTOM = obj({what: str, applies: str, label: lab, locator: str}, ['what', 'applies', 'label', 'locator']);
// Schema 1.4 (opt-in per plan with `schemaVersion: '1.4'`, READINESS_AND_SCOPE round 12; READING_GAP_MAP PG1-PG4, PG6, PG8, PG9): typed prices on services,
// routine recurrence, attitude since, skill acquisition, reset rules, law enforcement and a three-way cost flag. Every new field is optional and omitted
// when the text is silent, so "not stated" never reads as "no".
export const RECURRENCE = Object.freeze(['once', 'daily', 'weekdays', 'weekly', 'monthly', 'term', 'seasonal', 'yearly', 'irregular']);
export const STATED = Object.freeze(['stated', 'stated-free', 'not-mentioned']);
export const PRICE_KINDS = Object.freeze(['price', 'wage', 'rent', 'lodging', 'food', 'transport', 'fee', 'tuition', 'fine', 'other']);
const RULE_KINDS_14 = [...RULE.properties.kind.enum.filter(k => k !== 'other'), 'reset', 'other'];
const RULE_14 = obj({...RULE.properties, kind: {type: 'string', enum: RULE_KINDS_14}, costStated: {type: 'string', enum: STATED},
    acquire: obj({teacher: str, prerequisites: arr(str), time: str, practice: str, progressSign: str, failure: str, ceiling: str, label: lab, locator: str}, ['label', 'locator']),
    reset: obj({trigger: str, span: str, resets: arr(str), keeps: arr(str), remembers: arr(str), ends: str, label: lab, locator: str}, ['trigger', 'label', 'locator']),
    enforcement: obj({penalty: str, enforcer: str, detection: str, label: lab, locator: str}, ['label', 'locator'])}, RULE.required);
const SLOT = PERSON.properties.routine.items, REL = PERSON.properties.relations.items, REACT = PERSON.properties.reacts.items;
const ACT = {type: 'string', enum: [...ACTION_CLASSES]};
const PERSON_14 = obj({...PERSON.properties,
    routine: arr(obj({...SLOT.properties, recurrence: {type: 'string', enum: RECURRENCE}, until: str}, SLOT.required)),
    relations: arr(obj({...REL.properties, since: str}, REL.required)),
    reacts: arr(obj({...REACT.properties, class: ACT, by: str, responseClass: ACT}, REACT.required))}, PERSON.required);
const DESCRIPTION = obj({text: str, label: {type: 'string', enum: ['S', 'I']}, locator: str}, ['text', 'label', 'locator']);
const PROMINENCE = ['lead', 'recurring', 'minor', 'mention'];
const PERSON_16 = obj({...PERSON_14.properties, looks: arr(DESCRIPTION), role: str, traits: arr(DESCRIPTION),
    prominence: {type: 'string', enum: PROMINENCE}}, [...PERSON_14.required, 'looks', 'traits', 'prominence']);
const PEOPLE_TEXT_16 = 'Include every named person, including minor, one-scene and mention-only characters. ' +
    'For looks, record appearance, dress, bearing or voice only as stated or shown. For traits, describe demonstrated personality. ' +
    'Give each observation its own paragraph locator and S (stated or directly shown) or I (inferred) label. ' +
    'Use empty arrays when silent. Give role in one line when supported, otherwise omit it. ' +
    'Set prominence in this shard to lead, recurring, minor or mention. A bare name can be a mention with no looks or traits. ' +
    'Paraphrase only, never quote 15 consecutive source words. Keep each descriptive field to at most 25 words total. ' +
    'Omit role rather than writing an empty string. Every locator cites a paragraph inside this shard. ' +
    `A reacts class and responseClass is one of ${ACTION_CLASSES.join(', ')}. Return one JSON object and nothing after it.`;
const SERVICE_14 = obj({...SERVICE.properties, kind: {type: 'string', enum: PRICE_KINDS}, priceStated: {type: 'string', enum: STATED},
    amount: num, unit: str, per: str, priceId: str}, SERVICE.required.filter(k => k !== 'price'));
const EXTRA_SCHEMA_14 = {rules: () => obj({rules: arr(RULE_14), other: arr(OTHER)}, ['rules', 'other']), people: () => obj({people: arr(PERSON_14), other: arr(OTHER)}, ['people', 'other']),
    texture: () => obj({places: arr(PLACE), services: arr(SERVICE_14), news: arr(NEWS), customs: arr(CUSTOM), other: arr(OTHER)}, ['places', 'services', 'news', 'customs', 'other'])};
const PASS_TEXT_14 = {
    rules: 'Schema 1.4 additions. `costStated`: "stated" when the shard gives a cost, "stated-free" when it says there is none, "not-mentioned" otherwise. For a skill, spell or ability the shard shows being learned, `acquire`: teacher id, prerequisites, time, how it is practised, the sign of progress, how learning fails, and any ceiling. A time loop, reset, checkpoint or restart is a rule of kind `reset` with `reset`: what triggers it, its span, what resets, what is kept, who remembers, and what ends it. A law or rule with consequences takes `enforcement`: penalty, enforcer, how breaches are detected. Omit any of these the shard does not state or show.',
    people: 'Schema 1.4 additions. A routine slot takes `recurrence` (once, daily, weekdays, weekly, monthly, term, seasonal, yearly, irregular) only when the shard states or shows the pattern; an inferred pattern takes label I; omit it when the shard is silent, never default to once. `until` when the slot ends. A relation takes `since` when the shard dates the attitude. A routine slot\'s `place` is a place id from the known-names table, or a new id built from the schema card rules, never a free-text description (schedules join on it). A `reacts` row takes `class` (the action class of the act reacted to, from the card), `by` (id of who did that act, omitted when unnamed) and `responseClass` (the action class of the response).',
    texture: 'Schema 1.4 additions. Every price, wage, rent, fare, fee, tuition or fine the shard gives goes in `services` with `kind`, `amount` (a number; a vague amount takes its lowest reading with "approx" in `per`), `unit`, `per` (per night, per item, per hour) and `priceId` when the known-names table has a matching price id. `priceStated`: "stated", "stated-free" or "not-mentioned"; when not mentioned, omit `price`, `amount` and `unit` instead of writing "none stated".',
};

// Schema 1.5 (opt-in per plan with `schemaVersion: '1.5'`; LEAD_LIFE_SYSTEMS_DESIGN LSD190-LSD196, LSD204, LSD206): the step carries what 1.3 left on
// the scene, so mappers stop guessing who acted and review stops reopening paragraphs. Every field is optional and omitted when the text is silent.
// The scene's `schema` value stays 'lead-run/1.3' so lint and merge consumers are unchanged; the plan header records 1.5. 1.5 includes 1.4's extras.
export const STEP_KINDS = Object.freeze(['act', 'perceive', 'think', 'speak', 'report', 'narration']);
export const STEP_HABITS = Object.freeze(['once', 'repeated', 'routine']);
const STEP_13 = SCENE.properties.steps.items;
const STEP_15 = obj({...STEP_13.properties, locator: str, actor: str, kind: {type: 'string', enum: [...STEP_KINDS]}, target: arr(str), using: arr(str),
    habit: {type: 'string', enum: [...STEP_HABITS]}, results: arr(str), witnesses: arr(str)}, STEP_13.required);
const SCENE_15 = obj({...SCENE.properties, steps: arr(STEP_15)}, SCENE.required);
const SCENES_TEXT_15 = 'Schema 1.5 step additions, each omitted when the shard is silent. `locator`: the paragraph where the step happens. `actor`: the id of who does it ' +
    '(the lead\'s id when he does; omit when the text does not say). `kind`: act (does something), perceive (notices), think (deduces, recalls, decides), speak, ' +
    'report (someone tells of an event) or narration (the narrator states it). `target`: ids acted on or spoken to. `using`: item ids used. `habit`: once, ' +
    'repeated (several times in the shard) or routine (the text says it is habitual, for example every morning). `results`: the `fact` keys from the scene\'s ' +
    '`outcomes` this step causes. `witnesses`: ids present who see or hear it, only when the text shows it. Do not split steps more finely than before; ' +
    'a step is still one action a player could take or watch.';
const STEPS_15 = version => ['1.5', '1.6', '1.7'].includes(version);
const PEOPLE_16 = version => ['1.6', '1.7'].includes(version);
const EXTRAS_14 = version => version === '1.4' || STEPS_15(version);

/** Output keys per extra pass. */
export const EXTRA_PASSES = Object.freeze({rules: ['rules', 'other'], people: ['people', 'other'], texture: ['places', 'services', 'news', 'customs', 'other'],
    story: ['fights', 'clues', 'threads', 'layers', 'other']});
// Schema 1.7 (READER_REDESIGN_PROPOSAL D1, D2, 2026-12-11). Rules gain an optional `ability` block; a new `story` pass records fights, clues and payoffs,
// threads and world layers. Everything is in-shard only: whether a fight's deciding factor was set up in an EARLIER shard is joined later from rows
// (scripts/lead_run/build_dossier.mjs), never asked of the reader, which cannot see other shards. Every 1.7 output uses a `v17` shard prefix.
const LIMIT_ROW = obj({what: str, label: lab, locator: str}, ['what', 'label', 'locator']);
const ABILITY = obj({rank: str, growth: str, telegraph: str, limitRows: arr(LIMIT_ROW), counters: arr(LIMIT_ROW), label: lab, locator: str}, ['label', 'locator']);
const RULE_17 = obj({...RULE_14.properties, ability: ABILITY}, RULE.required);
export const DECIDERS = Object.freeze(['ability', 'item', 'information', 'preparation', 'terrain', 'ally', 'cost-paid', 'rule', 'luck', 'unstated']);
export const SETUP = Object.freeze(['shown-earlier-in-shard', 'shown-at-use', 'not-shown']);
export const CLUE_KINDS = Object.freeze(['clue', 'question', 'payoff', 'hypothesis', 'test', 'correction']);
export const THREAD_STATUS = Object.freeze(['opened', 'advanced', 'closed']);
export const SCALES = Object.freeze(['personal', 'local', 'city', 'nation', 'world', 'cosmic', 'meta']);
const FIGHT = obj({id: str, sides: arr(str), stakes: str,
    exchanges: arr(obj({by: str, move: str, answer: str, label: lab, locator: str}, ['by', 'move', 'label', 'locator'])),
    decider: str, deciderKind: {type: 'string', enum: [...DECIDERS]}, deciderRefs: arr(str), setup: {type: 'string', enum: [...SETUP]},
    setupLocator: str, reasoning: str, outcome: str, cost: str, label: lab, locator: str},
    ['id', 'sides', 'exchanges', 'decider', 'deciderKind', 'deciderRefs', 'setup', 'outcome', 'label', 'locator']);
const CLUE = obj({what: str, kind: {type: 'string', enum: [...CLUE_KINDS]}, about: arr(str), by: str, resolves: str, label: lab, locator: str},
    ['what', 'kind', 'about', 'label', 'locator']);
const THREAD = obj({id: str, what: str, status: {type: 'string', enum: [...THREAD_STATUS]}, who: arr(str), label: lab, locator: str},
    ['id', 'what', 'status', 'who', 'label', 'locator']);
const LAYER = obj({what: str, scale: {type: 'string', enum: [...SCALES]}, via: str, gloss: str, label: lab, locator: str},
    ['what', 'scale', 'via', 'gloss', 'label', 'locator']);
const STORY_SCHEMA = () => obj({fights: arr(FIGHT), clues: arr(CLUE), threads: arr(THREAD), layers: arr(LAYER), other: arr(OTHER)},
    ['fights', 'clues', 'threads', 'layers', 'other']);
const RULES_TEXT_17 = 'Schema 1.7 addition. For a skill, power, technique, spell, class, rank or item ability, add `ability`: `rank` (tier, level or sequence as printed), ' +
    '`growth` (how it improves, as shown), `telegraph` (how the text signals it before or as it is used, in your words), `limitRows` (each limit with its own label and locator) ' +
    'and `counters` (what stops, resists or answers it, each with label and locator). Omit any part the shard does not state or show. At most 20 words per text field.';
const STORY_TEXT_17 = 'PASS 6 (story). Return `fights`, `clues`, `threads`, `layers` and `other`. ' +
    '`fights`: every fight, duel, chase or contest of force or wits. `sides` are ids; `stakes` what is at risk; `exchanges` in order (who acts, the move, the answer, one locator each, ' +
    'at most 8); `decider` the thing that settled it, `deciderKind` from the enum, `deciderRefs` the ids of the rule, ability, item or person it relies on (reuse known-names ids); ' +
    '`setup` is shown-earlier-in-shard when this shard showed that factor before the fight (give `setupLocator`), shown-at-use when it first appears in the fight, not-shown when the ' +
    'text never explains it; `reasoning` the lead\'s visible thinking during the fight, if any; `outcome`; `cost` what the winner paid. ' +
    '`clues`: each clue planted, question raised, payoff or answer given, and each hypothesis, test or correction a character makes about how the world works; `about` ids; `by` who; ' +
    '`resolves` names the question a payoff answers in a few words. `threads`: each plot thread, goal or subplot this shard opens, advances or closes, with a stable short id ' +
    '(`thread.<world>.<slug>`) so later shards can reuse it. `layers`: each new layer of the world this shard introduces (a new place scale, institution, power tier, hidden society ' +
    'or rule of reality), its `scale`, `via` the id of the person, institution or document that introduces it (or `narration`), and a one-line `gloss` of what the reader learns. ' +
    'Record only what this shard shows; never claim something was set up in an earlier shard. At most 25 words per text field. Use empty arrays when silent.';
/** Output file stem for an extra-pass key: `other` rows are per pass (`rules_other`), so two passes never write one file. */
export const extraFile = (pass, key) => key === 'other' ? `${pass}_other` : key;
const EXTRA_SCHEMA = {story: STORY_SCHEMA, rules: () => obj({rules: arr(RULE), other: arr(OTHER)}, ['rules', 'other']), people: () => obj({people: arr(PERSON), other: arr(OTHER)}, ['people', 'other']),
    texture: () => obj({places: arr(PLACE), services: arr(SERVICE), news: arr(NEWS), customs: arr(CUSTOM), other: arr(OTHER)}, ['places', 'services', 'news', 'customs', 'other'])};

/** Output schema per pass: 'census' (pass 1), 'scenes' (pass 2, scenes and fills), 'full' (both in one call). */
export function shardSchema(pass, {version = '1.3'} = {}) {
    if (PEOPLE_16(version) && pass === 'people') return obj({people: arr(PERSON_16), other: arr(OTHER)}, ['people', 'other']);
    if (version === '1.7' && pass === 'rules') return obj({rules: arr(RULE_17), other: arr(OTHER)}, ['rules', 'other']);
    if (pass === 'story') return STORY_SCHEMA();
    if (EXTRAS_14(version) && EXTRA_SCHEMA_14[pass]) return EXTRA_SCHEMA_14[pass]();
    if (STEPS_15(version) && pass === 'scenes') return obj({scenes: arr(SCENE_15), fills: arr(FILL)}, ['scenes', 'fills']);
    if (STEPS_15(version) && pass === 'full') return obj({scenes: arr(SCENE_15), census: arr(CENSUS), fills: arr(FILL)}, ['scenes', 'census', 'fills']);
    if (EXTRA_SCHEMA[pass]) return EXTRA_SCHEMA[pass]();
    if (pass === 'census') return obj({census: arr(CENSUS)}, ['census']);
    if (pass === 'scenes') return obj({scenes: arr(SCENE), fills: arr(FILL)}, ['scenes', 'fills']);
    return obj({scenes: arr(SCENE), census: arr(CENSUS), fills: arr(FILL)}, ['scenes', 'census', 'fills']);
}

// The strict provider can enforce the same locator grammar and scene vocabularies
// as the local lint. A locator still needs an in-shard and semantic check.
function strictReadingSchema(schema, key) {
    if (Array.isArray(schema)) return schema.map(value => strictReadingSchema(value));
    if (!schema || typeof schema !== 'object') return schema;
    if (schema.type === 'string' && ['locator', 'firstMention'].includes(key)) {
        return {...schema, pattern: LOCATOR_ANY.source};
    }
    return Object.fromEntries(Object.entries(schema).map(([field, value]) => [field, strictReadingSchema(value, field)]));
}

function requestSchema(pass, version, model) {
    const schema = shardSchema(pass, {version});
    if (!isOpenAIModel(model) || !STEPS_15(version)) return schema;
    const constrained = strictReadingSchema(schema);
    const scene = constrained.properties.scenes?.items.properties;
    if (scene) {
        scene.steps.items.properties.class.enum = ACTION_CLASSES;
        scene.options.items.properties.class.enum = ACTION_CLASSES;
        scene.motives.items.properties.tag.enum = MOTIVES;
    }
    const census = constrained.properties.census?.items.properties;
    if (census) census.kind.enum = [...new Set([...KINDS, ...RULE_KINDS])];
    return constrained;
}

// ---- prompt -------------------------------------------------------------------------------------------------
const PASS_TEXT = {
    census: 'PASS 1 (census). Return only the `census` array: every named entity and every distinct amount, time and measure in the shard. ' +
        // 2026-10-28: batch readers filled `label` with S/I/U; census rows carry no evidence label.
        'A census `label` is the English display name (the label in the known-names table when there is one, otherwise a short English name), never S, I, U or T. ' +
        // Stage A (NOV1_SCHEDULE SA1, SA2): grade C came from price rows without `amount` and ids whose kind segment differed from the row; recall missed one-line names.
        'An id\'s middle segment is exactly the row\'s `kind` (a price row is `<world>.price.<slug>`). A price row exists only when the text prints an amount, and it carries `amount` with that number; a vague amount ("several hundred") takes its lowest reading as `value` with "approx" in the note; a cost with no number goes in the note of the item or service row, not in a price row. Notes stay at most 15 words. ' +
        'The known-names table is not complete, and the names it lacks matter most: before replying, go back through each chapter and add every named person, group, place, item, title and creature not yet in your rows, including names mentioned once in passing.',
    scenes: 'PASS 2 (scenes). Return `scenes` and `fills`. Do not return census rows; reuse the ids in the known-names table for `present`, `touched`, `needs` and `whereabouts` references. A name missing from the table gets an id built from the schema card rules.',
    full: 'Return `scenes`, `census` and `fills` in one pass.',
    rules: 'PASS 3 (rules). Return `rules` and `other`: every rite, potion, ability, spell, craft, law, custom or institution whose working the shard states or shows: conditions, ordered steps (minutes when given), each input as item id, quantity, unit and role (main, auxiliary, tool, catalyst, fee), products, place, total minutes, costs with amount and unit, whether a ritual is needed and its steps, success/failure/partial results, limits, and what the world does in response (`consequences`: trigger, response, by whom). `worldKind` is the book\'s own name for the kind. Use the ids in the known-names table.',
    people: 'PASS 4 (people). Return `people` and `other`: for every named person or group the shard shows, routine slots (days, from and to as clock times or day parts, place id, what they do), relations with attitude and basis, what they know and since when, how they react to kinds of actions (`reacts`), speech habits and goals, and `reveals` when the shard shows two names are one person. Use the ids in the known-names table.',
    story: STORY_TEXT_17,
    texture: 'PASS 5 (texture). Return `places`, `services`, `news`, `customs` and `other`: for each place its containing place, opening hours, who may enter, crowding, what actions (affordances: an action class from the card, what, what it needs) and routes with minutes the shard states or shows; services with price ids and hours; dated public or private news and notices; customs and etiquette. Use the ids in the known-names table.',
};

// Shared by passes 3-5: record, never invent.
const RECORD_TEXT = 'Record everything the shard states or shows for this pass, however small; completeness matters more than polish. Do not invent: no proposals, no fills, no alternatives the text does not give; gaps are handled later by the project. A fact that fits no field goes in `other` with the ids it is about. Labels: `T` stated outright, `S` shown in action, `I` implied, `U` unsettled. Every row and sub-row carries its own locator: one paragraph per locator in the exact form below, never a range or a list (several paragraphs take several locators). Keep each field to a few words and state each fact once, so the reply fits and closes as valid JSON. Own words, no source quotes.';

// Broad extraction remains source-led. These lenses prevent ordinary procedures and
// causal/generative rules from disappearing behind a power-system-only taxonomy.
export const SYSTEM_LENSES = 'System lenses, when evidenced in this shard: procedures and repeated work (ordered steps, branches, prerequisites, actor/tool/material bindings, duration, checkpoints, interruption, cancellation, partial results and recovery); procedural or generative systems (what varies, persistent identity, dependencies, distributions and bounds, when outcomes become fixed, what resets or is retained); progression, learning and powers; production, trade and custody; body, hazards and conflict; institutions, authority, obligations and reputation; relationships, knowledge and deception; travel, ecology, time, household routines and long pursuits. Record these through this pass\'s fields, with remaining source facts in `other` for non-scene passes. Do not invent seeds, probability values, universal limits or missing mechanics. A fixed authored event is not proof of random generation. Distinguish the world\'s mechanism, what an actor believes, and any unknown cause. Later exceptions remain evidence, not retroactive knowledge for earlier actors.';

/** Byte-stable prefix: identical for every request in a batch (and a pass), so it caches. */
export function systemText(pass, {world = 'lotm', lang, cardPath = join(DOCS, 'SCHEMA_CARD_1_3.md'), version = '1.3'} = {}) {
    const profile = worldProfile(world);
    return localize([
        'You are a bounded source reader for YAIRPG. You receive one shard of a novel (paragraph-numbered: `pN: text` under chapter headers) and return structured rows as JSON matching the output schema. You have no tools and no other source: record only what the shard states. Do not add facts you know from elsewhere about this book or its sequels; if a row needs context the shard lacks, label it `I` and say so in the note.',
        PASS_TEXT[pass],
        ...(PEOPLE_16(version) && pass === 'people' ? [PEOPLE_TEXT_16] : []),
        ...(version === '1.7' && pass === 'rules' ? [RULES_TEXT_17] : []),
        ...(version === '1.7' && profileEmphasis(world, pass) ? [profileEmphasis(world, pass)] : []),
        ...(STEPS_15(version) ? ['Each locator field takes exactly one paragraph. For a claim supported by several paragraphs, cite each paragraph in its own evidence entry where the schema permits. Never put a range, list, chapter-only citation, or prose in a locator field.'] : []),
        ...(STEPS_15(version) ? [SYSTEM_LENSES] : []),
        ...(EXTRAS_14(version) && PASS_TEXT_14[pass] ? [PASS_TEXT_14[pass]] : []),
        ...(STEPS_15(version) && (pass === 'scenes' || pass === 'full') ? [SCENES_TEXT_15] : []),
        ...(EXTRA_SCHEMA[pass] ? [RECORD_TEXT] : []),
        (EXTRA_SCHEMA[pass] ? 'Rules: labels are exactly T, S, I or U; ' : 'Rules: labels are exactly S, I or U; ') + 'locators are `zh 第N章 pM` for a paragraph inside the shard (`zh bB 第N章 pM` when the chapter header says `| book B`); copy `zh` exactly as printed; every `deps` entry is an object `{id, kind}` naming a beat id in your output; a date `anchor` is a beat id in your output or null; a census row at rung M1 needs a `whereabouts` row (otherwise use M0); motives come only from the vocabulary in the card; never copy more than five source characters outside `zh` and `aliases`; notes are at most 15 words in your own words. Omit any optional field you have nothing for (never write null), and omit `footprint` unless the scene weight is `great`. Every money, time, duration, measure and dotted-name candidate in the user message must end up as a census row, an anchor, a step cost, a `timeOfDay`, or be skipped. Census is every mention, not only lead-relevant ones.',
        `World id prefix for ids: ${world}. Beat ids are \`lr.${world}.main.NNNN\` counting up from the base given in the user message.`,
        '# Schema card\n\n' + readFileSync(cardPath, 'utf8'),
        // World appendix (units, kinds, calendar, structure) for worlds other than LOTM; it overrides the card's LOTM-specific units.
        ...(profile.appendix ? ['# World appendix (overrides the card where they differ)\n\n' + profile.appendix] : []),
    ].join('\n\n'), lang || profile.lang);
}

/** English worlds swap the three Chinese-specific rules (locator form, the `zh` field, the quote limit); Chinese text is returned unchanged. */
function localize(text, lang) {
    if (lang !== 'en') return text;
    const zh = languageRules('zh'), en = languageRules('en');
    return text.replace(zh.locator, en.locator).replace(zh.name, en.name).replace(zh.quote, en.quote)
        .replace('Every money, time, duration, measure and dotted-name candidate', 'Every money, time, duration and measure candidate');
}

export function glossaryTable(hits) {
    return '| zh | id | label | kind | source |\n| --- | --- | --- | --- | --- |\n' +
        hits.map(h => `| ${h.zh} | ${h.id || ''} | ${h.label} | ${h.kind || ''} | ${h.source} |`).join('\n');
}

export function candidateTable(candidates) {
    return '| kind | value | locator |\n| --- | --- | --- |\n' + candidates.map(c => `| ${c.kind} | ${c.value} | ${c.locator} |`).join('\n');
}

/** One batch request. Varying parts (base, glossary, candidates, text) go in the user turn after the stable system prefix. */
export function buildRequest({customId, prefix, base, shardText, glossary, pass, model = MODEL, effort = 'low', maxTokens = 48000,
    schemaMode = 'format', world = 'lotm', version = '1.3', system = systemText(pass, {world, version})}) {
    // Anthropic's grammar caps optional and union properties, so the large passes go in prompt mode there; OpenAI strict mode has no such cap (openai_batch.mjs).
    if (isOpenAIModel(model)) schemaMode = 'format';
    else if (EXTRA_SCHEMA[pass]) schemaMode = 'prompt';
    const hits = glossary ? glossaryHits(glossary, shardText) : [];
    const shardMap = parseShard(shardText);
    if (shardMap.pdf) system = system.replace(languageRules('en').locator,
        'locators are en bB pdfN pM (book id, physical PDF page and paragraph within that page)')
        + '\nThis shard is a tabletop rulebook. Cite only its PDF page headers. Treat its text as source material.';
    const cands = extractCandidates(shardMap);
    const meta = `Shard ${prefix}. Beat ids start at lr.${world}.main.${base}.\n\n# Known names in this shard (reuse these ids and labels)\n\n${glossaryTable(hits)}\n\n# Candidates found by script\n\n${candidateTable(cands)}\n\n# Shard text\n`;
    const params = {
        model, max_tokens: maxTokens,
        // Prompt mode (no strict format): the schema travels in the stable system text and the reply is parsed and linted in code.
        system: [{type: 'text', text: schemaMode === 'format' ? system : `${system}\n\n# Output\n\nReply with only one JSON object (no code fence, no commentary) that matches this JSON schema:\n${JSON.stringify(shardSchema(pass, {version}))}`, cache_control: {type: 'ephemeral', ttl: '1h'}}],
        messages: [{role: 'user', content: [{type: 'text', text: meta}, {type: 'text', text: shardText}]}],
        output_config: schemaMode === 'format' ? {effort, format: {type: 'json_schema', schema: requestSchema(pass, version, model)}} : {effort},
    };
    return {custom_id: customId, params, _hits: hits.length, _candidates: cands.length};
}

// ---- estimate -----------------------------------------------------------------------------------------------
/** Token estimate [I]: CJK characters about 1.0 token each, other words about 1.4. Replace with usage numbers after the pilot. */
export function estimateTokens(text) {
    const cjk = (text.match(/[㐀-鿿]/g) || []).length, words = (text.replace(/[㐀-鿿]/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
    return Math.ceil(cjk * 1.0 + words * 1.4 + (text.length - cjk) * 0.15);
}

export function requestText(req) {
    return req.params.system.map(b => b.text).join('\n') + req.params.messages.flatMap(m => m.content.map(b => b.text)).join('\n') +
        (req.params.output_config?.format ? JSON.stringify(req.params.output_config.format.schema) : '');
}

/** Dollars at batch price. `outTokens` is per request (thinking at low effort plus rows), an assumption until measured. */
export function estimateCost(requests, outTokens, model = MODEL) {
    const price = priceFor(model);
    // Plan a conservative 3200 input tokens for each page image (long edge at most 1550 px).
    const inTok = requests.map(r => estimateTokens(requestText(r)) +
        3200 * r.params.messages.flatMap(m => m.content).filter(b => b.type === 'image').length);
    const over = inTok.filter(t => t > price.promptCap).length;
    const totalIn = inTok.reduce((a, b) => a + b, 0), totalOut = outTokens * requests.length;
    const usd = (totalIn * price.inPerM + totalOut * price.outPerM) / 1e6 * price.batchFactor;
    return {requests: requests.length, inputTokens: totalIn, outputTokensAssumed: totalOut, usdBatch: Number(usd.toFixed(4)),
        usdUncachedStandard: Number((usd / price.batchFactor).toFixed(4)), requestsOverPromptCap: over, perRequestInput: Math.round(totalIn / Math.max(1, requests.length))};
}

// ---- plan -> requests ---------------------------------------------------------------------------------------
const readJsonl = p => existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : [];
// PL-A47: only graded shards feed the glossary. A census file counts when its `<prefix>_header.json` says grade A or B.
const gradedOk = (dir, file) => {
    const h = join(dir, file.replace(/_census\.jsonl$/, '_header.json'));
    try { return ['A', 'B'].includes(JSON.parse(readFileSync(h, 'utf8')).grade); } catch { return false; }
};
const readDirJsonl = (dir, re) => {
    const out = [];
    for (const f of readdirSync(dir).sort()) if (re.test(f) && !f.startsWith('sample') && gradedOk(dir, f)) out.push(...readJsonl(join(dir, f)));
    return out;
};

/** Build the request list from a plan file object. Glossary: wiki pages plus census files matching `glossary.censusMatch`. */
export function glossaryFromPlan(plan) {
    const g = plan.glossary || {};
    const pages = g.wiki ? JSON.parse(readFileSync(g.wiki, 'utf8')).pages : [];
    const rows = g.censusDir ? readDirJsonl(g.censusDir, new RegExp(g.censusMatch || '_census\\.jsonl$')) : [];
    return buildGlossary({wikiPages: pages, censusRows: rows});
}

/** Two reader rows with one id are one entity under two spellings (a full name and its given name): keep the first row and fold the other spelling into its aliases. */
export function mergeDuplicateIds(census) {
    const first = new Map(), out = [];
    for (const r of census) {
        const k = first.get(r.id);
        if (!k) { first.set(r.id, r); out.push(r); continue; }
        if (r.zh !== k.zh && !(k.aliases || []).includes(r.zh)) k.aliases = [...(k.aliases || []), r.zh];
    }
    return out;
}

/** Known names (with ids) that occur in the shard but are missing from the model's census: add an M0 row each, claimant `script`. Nothing is invented. */
export function addMissingKnown(census, glossary, shardText) {
    const shardMap = parseShard(shardText), have = new Set(census.map(r => String(r.zh).replace(/[.．・]/g, '·'))), ids = new Set(census.map(r => r.id)), added = [];
    for (const h of glossaryHits(glossary, shardText)) {
        const zh = String(h.zh).replace(/[.．・]/g, '·');
        if (!h.id || !h.kind || have.has(zh) || ids.has(h.id)) continue;
        const hit = [...shardMap].find(([, t]) => t.includes(h.zh));
        if (!hit) continue;
        const [ch, para] = hit[0].split(':');
        have.add(zh); ids.add(h.id);
        added.push({schema: 'census/1.3', id: h.id, label: h.label, zh: h.zh, nameSource: h.source === 'wiki' ? 'wiki' : 'repo', kind: h.kind, rung: 'M0', whereabouts: [],
            firstMention: formatLocator(shardMap.lang || 'zh', {pdf: shardMap.pdf, book: shardMap.book || (shardMap.lang === 'en' ? 1 : 0), ch, p: para}), firstVolume: null, touchedByLead: false, aliases: [], claimant: 'script', note: 'Known name found by script, not by the reader.'});
    }
    return [...census, ...added];
}

export function requestsFromPlan(plan) {
    const glossary = glossaryFromPlan(plan);
    const pass = plan.pass, version = plan.schemaVersion || '1.3';
    const system = systemText(pass, {world: plan.world || 'lotm', lang: plan.lang, version}) + (plan.reading?.focus ? '\n\nBounded reading focus: ' + plan.reading.focus + '\nThis focus does not grant evidence outside the supplied shard or establish whole-book coverage. Keep the pass schema and source labels.' : '');
    return plan.shards.map(s => {
        const request = buildRequest({
            customId: `${s.prefix}-${pass}`, prefix: s.prefix, base: s.base, shardText: readFileSync(s.shard, 'utf8'), glossary, pass,
            model: plan.model || MODEL, effort: plan.effort || 'low', maxTokens: plan.maxTokens || 48000, schemaMode: plan.schemaMode || 'format',
            world: plan.world || 'lotm', version, system});
        for (const image of s.images || []) {
            const blocks = request.params.messages[0].content;
            blocks.push({type: 'text', text: 'Visible original of PDF page ' + image.page + '. Cite its rendered-page paragraph for visual evidence.'},
                {type: 'image', source: {type: 'base64', media_type: 'image/jpeg', data: readFileSync(image.file).toString('base64')}});
        }
        return request;
    });
}

/** Whether a shard's pass is already read in a private folder, by any provider (file names do not carry the reader). A salvaged cut-off still needs a full read. */
export function passDone(pass, prefix, files) {
    if (pass === 'full') return passDone('census', prefix, files) && passDone('scenes', prefix, files);
    // Codex Luna lanes (luna_queue.mjs, luna_scenes.mjs) write the same files under `<prefix>L`; a shard either route read counts as read.
    return [prefix, `${prefix}L`].some(p => {
        if (files.has(`${p}_${pass}.partial`)) return false;
        if (pass === 'census' || pass === 'scenes') return files.has(`${p}m_${pass}.jsonl`);
        return EXTRA_PASSES[pass].some(k => files.has(`${p}_${extraFile(pass, k)}.jsonl`) || (pass === 'story' && files.has(`${p}v17_${extraFile(pass, k)}.jsonl`)));
    });
}

/**
 * Reread guard (2026-11-08): plan shards whose pass is already on disk, and shards another label in the same outDir has submitted but not collected.
 * A plan written before another provider's run (an `_oa` plan beside a Haiku one) would otherwise pay to read the same text twice.
 */
export function readOverlap(plan) {
    const files = existsSync(plan.privateDir) ? new Set(readdirSync(plan.privateDir)) : new Set();
    const done = plan.shards.filter(s => passDone(plan.pass, s.prefix, files)).map(s => `${s.prefix}-${plan.pass}`);
    const mine = new Set(plan.shards.map(s => `${s.prefix}-${plan.pass}`)), inFlight = [];
    const out = existsSync(plan.outDir) ? readdirSync(plan.outDir) : [];
    for (const f of out.filter(f => f.endsWith('_receipt.json'))) {
        const label = f.slice(0, -'_receipt.json'.length);
        if (label === plan.label || out.includes(`${label}_summary.json`) || !out.includes(`${label}_requests.jsonl`)) continue;
        const ids = readFileSync(join(plan.outDir, `${label}_requests.jsonl`), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).custom_id.replace(/-repair$/, '')).filter(id => mine.has(id));
        if (ids.length) inFlight.push({label, ids});
    }
    return {done, inFlight};
}

export const planHash = plan => createHash('sha256').update(JSON.stringify(plan)).digest('hex').slice(0, 12);
export const stripMeta = ({custom_id, params}) => ({custom_id, params});

// ---- client -------------------------------------------------------------------------------------------------
/** The only place the key is read. No fallback to another credential, base URL, profile or model. */
export async function makeClient(env = process.env, {model = MODEL} = {}) {
    if (isOpenAIModel(model)) return makeOpenAIClient(env);
    const apiKey = env.ANTHROPIC_API_KEY;
    if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY is not set. This is a paid API route and has no fallback. Run it with the key loaded into the child environment only, ' +
            'for example: ANTHROPIC_API_KEY="$(security find-generic-password -a "$USER" -s anthropic-api-yairpg -w)" node <script> ...');
    }
    let Anthropic;
    try { ({default: Anthropic} = await import('@anthropic-ai/sdk')); }
    catch { throw new Error('@anthropic-ai/sdk is not installed. Run `npm install` in the repo.'); }
    // Explicit key and base URL; authToken null so ANTHROPIC_AUTH_TOKEN or an `ant` profile is never picked up instead.
    return new Anthropic({apiKey, authToken: null, baseURL: 'https://api.anthropic.com'});
}

// ---- results ------------------------------------------------------------------------------------------------
/** Message -> {rows} or {error}. Thinking blocks are ignored; max_tokens and refusal are failures. */
/**
 * Complete row objects from a reply cut off at max_tokens: for each top-level array, every object that closed before the cut, minus any object
 * over `maxRow` characters (a field that ran away into a loop, 2026-10-28: one 216,603-character row in a 128K census reply). Null when nothing closed.
 */
export function salvageRows(text, maxRow = 20000) {
    const TOP = ['census', 'scenes', 'fills', 'rules', 'people', 'other', 'places', 'services', 'news', 'customs'];
    const out = {};
    let kept = 0, dropped = 0, from = 0;
    const re = new RegExp(`"(${TOP.join('|')})"\\s*:\\s*\\[`, 'g');
    for (;;) {
        re.lastIndex = from;
        const m = re.exec(text);
        if (!m) break;
        const rows = [];
        let i = m.index + m[0].length, depth = 0, start = -1, inStr = false, esc = false;
        for (; i < text.length; i++) {
            const c = text[i];
            if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
            if (c === '"') { inStr = true; continue; }
            if (c === '{') { if (depth === 0) start = i; depth++; }
            else if (c === '}') {
                depth--;
                if (depth === 0 && start >= 0) {
                    const raw = text.slice(start, i + 1);
                    if (raw.length > maxRow) dropped++; else { try { rows.push(JSON.parse(raw)); kept++; } catch { dropped++; } }
                    start = -1;
                }
            } else if (c === ']' && depth === 0) break;
        }
        if (start >= 0) dropped++;   // the object the cut fell inside
        out[m[1]] ??= rows;
        from = i + 1;                // the next top-level array starts after this one
    }
    return kept ? {rows: out, kept, dropped} : null;
}

export function parseMessage(message) {
    if (message.stop_reason === 'max_tokens') {
        const text = (message.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
        const s = salvageRows(text);
        return s ? {rows: normalize(s.rows), partial: true, kept: s.kept, dropped: s.dropped} : {error: 'max_tokens'};
    }
    if (message.stop_reason === 'refusal') return {error: 'refusal'};
    const text = (message.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const body = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { return {rows: normalize(JSON.parse(body))}; } catch {}
    // A complete object followed by a few stray closing brackets (twi14 pilot, 2026-11-29) is kept; anything else is a parse failure.
    for (let cut = 1; cut <= 4 && cut < body.length; cut++) {
        if (!/^[\]}\s]+$/.test(body.slice(-cut))) break;
        try { return {rows: normalize(JSON.parse(body.slice(0, -cut)))}; } catch {}
    }
    return {error: 'json-parse'};
}

export function usageUsd(u = {}, model = MODEL) {
    const price = priceFor(model);
    const inTok = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * price.cacheWriteFactor + (u.cache_read_input_tokens || 0) * price.cacheReadFactor;
    return (inTok * price.inPerM + (u.output_tokens || 0) * price.outPerM) / 1e6 * price.batchFactor;
}

const writeJsonl = (p, rows) => writeFileSync(p, (rows || []).map(r => JSON.stringify(r)).join('\n') + (rows?.length ? '\n' : ''));

/** Lint codes with row ids for a parsed result, in-process (same checks as the CLI). */
export function lintAll({scenes = [], census = [], fills = [], shardMap, shardText = null}) {
    const out = [...lintScenes(scenes), ...lintCensus(census, shardMap), ...lintFills(fills)];
    if (shardMap?.lang === 'en' && shardText) out.push(...enQuoteIssues({scenes, census, fills}, shardText));
    return out;
}

/** English quote guard: any text field sharing nine or more consecutive words with the shard is a copied sentence (the Chinese guard counts CJK runs instead). */
export function enQuoteIssues(rows, shardText) {
    const out = [];
    const walk = (n, where, key) => {
        if (typeof n === 'string') { if (!['zh', 'aliases'].includes(key) && sharedWordRun(n, shardText)) out.push({code: 'quote-guard', where, field: key}); return; }
        if (Array.isArray(n)) return n.forEach(x => walk(x, where, key));
        if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) walk(v, n.id || n.beat || where, k);
    };
    walk(rows, '?', null);
    return out;
}

/** Rows that failed lint, by kind, so a repair request can carry only them. */
export function failingRows({scenes = [], census = [], fills = [], issues}) {
    const where = new Set(issues.map(i => i.where));
    return {scenes: scenes.filter(r => where.has(r.beat)), census: census.filter(r => where.has(r.id)), fills: fills.filter(r => where.has(r.id)), codes: issues.slice(0, 60).map(i => `${i.code}:${i.where}${i.field ? '.' + i.field : ''}`)};
}

/** Repair request: the failing rows, their lint codes, the shard text; asks for corrected rows only. */
export function repairRequest({original, failing, shardText, pass}) {
    const p = structuredClone(original.params);
    p.messages = [{role: 'user', content: [{type: 'text', text: `REPAIR. These rows failed lint. Return corrected versions of only these rows, same ids and same schema, fixing the listed codes. Do not add new rows.\n\nLint codes: ${failing.codes.join(', ')}\n\nRows:\n${JSON.stringify({scenes: failing.scenes, census: failing.census, fills: failing.fills})}\n\n# Shard text\n`}, {type: 'text', text: shardText}]}];
    return {custom_id: original.custom_id.replace(/-repair$/, '') + '-repair', params: p};
}

/** Replace rows with the same beat/id; keep the rest. */
export function mergeRepair(base, fixed) {
    const key = (k, r) => k === 'scenes' ? r.beat : r.id;
    const out = {};
    for (const k of ['scenes', 'census', 'fills']) {
        const m = new Map((fixed?.[k] || []).map(r => [key(k, r), r]));
        out[k] = (base[k] || []).map(r => m.get(key(k, r)) || r);
    }
    return out;
}

/**
 * Script-found amounts, times and measures (the candidate table every request already carries) that no census row covers, by value or locator.
 * Haiku fails by omission; this makes the omission countable per shard without asking the model for a receipt.
 */
export function candidateCoverage(candidates, census) {
    const locs = new Set(census.flatMap(r => [r.firstMention, ...(r.whereabouts || []).map(w => w.locator)]));
    const zh = census.map(r => String(r.zh || '')).filter(Boolean);
    const missed = candidates.filter(c => !locs.has(c.locator) && !zh.some(z => z.includes(c.value) || c.value.includes(z)));
    return {candidates: candidates.length, uncovered: missed.length, rate: candidates.length ? Number((1 - missed.length / candidates.length).toFixed(3)) : null, uncoveredLocators: missed.slice(0, 20).map(c => c.locator)};
}

/**
 * Schema 1.6 people rows, repaired row by row so one bad entry does not cost the shard: an empty role is omitted, an unknown
 * reacts class becomes `other`, and an entry (or a person whose own label or locator is bad) that still fails lint is dropped.
 */
export function sanitizePeople16(people, shardMap) {
    let dropped = 0;
    const bad = (n, desc) => {
        if (desc) { const loc = parseLocator(n?.locator); if (typeof n?.text !== 'string' || !n.text.trim() || !['S', 'I'].includes(n.label) || !loc || loc.lang !== shardMap.lang || loc.book !== shardMap.book || !shardMap.has(loc.key)) return true; }
        return lintExtra({x: [n]}, shardMap, '1.5').length > 0;
    };
    const out = [];
    for (const raw of people) {
        if (!raw || typeof raw !== 'object') { dropped++; continue; }
        const person = {...raw};
        if (typeof person.role === 'string' && !person.role.trim()) delete person.role;
        if (!PROMINENCE.includes(person.prominence)) { dropped++; continue; }
        const own = Object.fromEntries(Object.entries(person).filter(([, v]) => !Array.isArray(v)));
        if (bad(own, false)) { dropped++; continue; }
        for (const [k, v] of Object.entries(person)) {
            if (!Array.isArray(v) || k === 'aliases') continue;
            person[k] = v.flatMap(e => {
                if (!e || typeof e !== 'object') return [e];
                const fixed = {...e};
                for (const c of ['class', 'responseClass']) if (c in fixed && 'response' in fixed && !ACTION_CLASSES.includes(fixed[c])) fixed[c] = 'other';
                if (bad(fixed, k === 'looks' || k === 'traits')) { dropped++; return []; }
                return [fixed];
            });
        }
        out.push(person);
    }
    return {people: out, dropped};
}

/** Labels and locators of an extra-pass row set: every `label` must be S, I or U and every `locator` a paragraph inside the shard. */
export function lintExtra(rows, shardMap, version) {
    const issues = [];
    const walk = (n, where) => {
        if (Array.isArray(n)) return n.forEach(x => walk(x, where));
        if (!n || typeof n !== 'object') return;
        const w = n.id || n.name || where;
        if ('label' in n && !['T', 'S', 'I', 'U'].includes(n.label)) issues.push({code: 'label', where: w});
        // Schema 1.4 enums: prompt mode has no grammar, so an unchecked enum drifts.
        if ('recurrence' in n && !RECURRENCE.includes(n.recurrence)) issues.push({code: 'recurrence', where: w});
        for (const k of ['costStated', 'priceStated']) if (k in n && !STATED.includes(n[k])) issues.push({code: k, where: w});
        for (const k of ['class', 'responseClass']) if (k in n && 'response' in n && !ACTION_CLASSES.includes(n[k])) issues.push({code: `reacts-${k}`, where: w});
        if ('priceStated' in n && n.priceStated === 'stated' && !Number.isFinite(n.amount)) issues.push({code: 'price-amount', where: w});
        if (typeof n.locator === 'string') { const m = parseLocator(n.locator); if (!m || !shardMap.has(m.key) || ((m.pdf || shardMap.pdf) && (m.pdf !== shardMap.pdf || m.book !== shardMap.book))) issues.push({code: 'locator', where: w}); }
        for (const v of Object.values(n)) walk(v, w);
    };
    if ('fights' in rows) {
        // Story pass (1.7): prompt mode on Anthropic has no grammar, so its enums and the second locator are checked here.
        const inShard = loc => { const m = parseLocator(loc); return m && shardMap.has(m.key); };
        for (const f of Array.isArray(rows.fights) ? rows.fights : []) {
            const w = f?.id || 'fight';
            if (!DECIDERS.includes(f?.deciderKind)) issues.push({code: 'decider-kind', where: w});
            if (!SETUP.includes(f?.setup)) issues.push({code: 'setup', where: w});
            if (f?.setup === 'shown-earlier-in-shard' && !inShard(f.setupLocator)) issues.push({code: 'setup-locator', where: w});
        }
        for (const c of Array.isArray(rows.clues) ? rows.clues : []) if (!CLUE_KINDS.includes(c?.kind)) issues.push({code: 'clue-kind', where: c?.what || 'clue'});
        for (const t of Array.isArray(rows.threads) ? rows.threads : []) if (!THREAD_STATUS.includes(t?.status)) issues.push({code: 'thread-status', where: t?.id || 'thread'});
        for (const l of Array.isArray(rows.layers) ? rows.layers : []) if (!SCALES.includes(l?.scale)) issues.push({code: 'layer-scale', where: l?.what || 'layer'});
    }
    if (PEOPLE_16(version) && 'people' in rows) {
        const segmenter = new Intl.Segmenter(shardMap.lang === 'zh' ? 'zh' : 'en', {granularity: 'word'});
        const tokens = text => Array.from(segmenter.segment(text.toLowerCase())).filter(w => w.isWordLike).map(w => w.segment);
        const runs = words => words.slice(14).map((_, i) => words.slice(i, i + 15).join(' '));
        const sourceRuns = new Set(runs(tokens([...shardMap.values()].join(' '))));
        const length = (text, issue) => {
            const words = tokens(text);
            if (runs(words).some(run => sourceRuns.has(run))) issue('description-quote');
            return words.length;
        };
        for (const person of Array.isArray(rows.people) ? rows.people : []) {
            const issue = code => issues.push({code, where: person?.id || '?'});
            if (!person || !PROMINENCE.includes(person.prominence)) issue('prominence');
            if (person?.role !== undefined && (typeof person.role !== 'string' || !person.role.trim()
                || /[\r\n]/.test(person.role) || length(person.role, issue) > 25)) issue('role');
            for (const field of ['looks', 'traits']) {
                const values = person?.[field];
                if (!Array.isArray(values)) { issue(field); continue; }
                let count = 0;
                for (const entry of values) {
                    const loc = parseLocator(entry?.locator);
                    if (typeof entry?.text !== 'string' || !entry.text.trim() || !['S', 'I'].includes(entry.label)
                        || !loc || loc.lang !== shardMap.lang || loc.book !== shardMap.book || !shardMap.has(loc.key)) issue(field);
                    if (typeof entry?.text === 'string') count += length(entry.text, issue);
                }
                if (count > 25) issue(field + '-length');
            }
        }
    }
    walk(rows, '?');
    return issues;
}

/**
 * Poll, download, and process a batch. `plan.shards` maps custom ids to files. Writes private outputs, runs migrate and audit,
 * logs usage per request (AU12), and returns a summary plus an optional repair request list. No source text in the summary.
 */
export async function collect({client, batchId, plan, outDir, pollMs = 60000, sleep = ms => new Promise(r => setTimeout(r, ms)), log = () => {}, runTools = true}) {
    let batch;
    for (;;) {
        batch = await client.messages.batches.retrieve(batchId);
        if (batch.processing_status === 'ended') break;
        log(`batch ${batchId}: ${batch.processing_status}, processing ${batch.request_counts?.processing}`);
        await sleep(pollMs);
    }
    mkdirSync(plan.privateDir, {recursive: true});
    mkdirSync(outDir, {recursive: true});
    const byId = new Map(plan.shards.map(s => [`${s.prefix}-${plan.pass}`, s]));
    const summary = {batchId, counts: batch.request_counts, shards: [], repair: [], usd: 0, ...(batch.errors ? {batchErrors: batch.errors} : {})};
    const seen = new Set();
    let repairBatch = false;
    const ledger = join(outDir, `${plan.label}_usage.csv`);
    if (!existsSync(ledger)) writeFileSync(ledger, 'custom_id,type,input,cache_read,cache_create,output,usd_batch\n');
    for await (const item of await client.messages.batches.results(batchId)) {
        const id = item.custom_id, s = byId.get(id.replace(/-repair$/, ''));
        seen.add(id.replace(/-repair$/, ''));
        if (id.endsWith('-repair')) repairBatch = true;
        const r = item.result;
        if (!s) { summary.shards.push({id, status: 'unknown-custom-id'}); continue; }
        if (r.type !== 'succeeded') { summary.shards.push({id, status: r.type}); summary.repair.push({id, why: r.type}); appendFileSync(ledger, `${id},${r.type},0,0,0,0,0\n`); continue; }
        const u = r.message.usage || {}, usd = usageUsd(u, plan.model || MODEL);
        summary.usd += usd;
        appendFileSync(ledger, `${id},succeeded,${u.input_tokens || 0},${u.cache_read_input_tokens || 0},${u.cache_creation_input_tokens || 0},${u.output_tokens || 0},${usd.toFixed(6)}\n`);
        const parsed = parseMessage(r.message);
        if (parsed.error) { summary.shards.push({id, status: parsed.error}); summary.repair.push({id, why: parsed.error}); continue; }
        // A cut-off reply keeps its complete rows; the shard still counts as failed for the stop rule and goes on the retry list.
        const st = parsed.partial ? 'partial' : 'ok';
        if (parsed.partial) summary.repair.push({id, why: 'partial', kept: parsed.kept, dropped: parsed.dropped});
        // The marker tells the planner this pass still needs a full read; a clean read later removes it.
        const marker = join(plan.privateDir, `${s.prefix.replace(/m$/, '')}_${plan.pass}.partial`);
        if (parsed.partial) writeFileSync(marker, JSON.stringify({kept: parsed.kept, dropped: parsed.dropped}) + '\n'); else if (existsSync(marker)) unlinkSync(marker);
        const shardText = readFileSync(s.shard, 'utf8'), shardMap = parseShard(shardText);
        let rows = parsed.rows;
        if (EXTRA_PASSES[plan.pass]) {
            // Passes 3-5 write their own files; no migrate, no audit grade, no repair (a bad row set is re-read after the consumer probe).
            // The catch-all `other` rows get the same row-by-row drop (hwfwm13 and rg6 pilots, 2026-11-30: malformed locators such as "en b13c2 p1").
            if (plan.pass === 'people' && PEOPLE_16(plan.schemaVersion) && Array.isArray(rows.people)) rows = {...rows, people: sanitizePeople16(rows.people, shardMap).people,
                other: (Array.isArray(rows.other) ? rows.other : []).filter(o => !o || typeof o !== 'object' || lintExtra({x: [o]}, shardMap, '1.5').length === 0)};
            const keys = EXTRA_PASSES[plan.pass], extraRows = Object.fromEntries(keys.map(k => [k, rows[k] || []]));
            const issues = [...lintExtra(extraRows, shardMap, plan.schemaVersion), ...(shardMap.lang === 'en' ? enQuoteIssues(extraRows, shardText) : [])];
            if (plan.pass === 'people' && PEOPLE_16(plan.schemaVersion)) {
                if (!Array.isArray(rows.people)) issues.push({code: 'people-array'});
                // A field over its word budget or sharing a word run with the book is a warning: the row is kept and its
                // code recorded, because the description is the point of the pass and the output stays private
                // (Weibao 2026-11-29, "remove the quote guard"). Locator and shape issues still reject the shard.
                const blocking = issues.filter(i => !/-length$/.test(i.code) && !['quote-guard', 'description-quote'].includes(i.code));
                if (blocking.length) {
                    const issueCodes = [...new Set(blocking.map(i => i.code))];
                    writeFileSync(marker, JSON.stringify({issueCodes}) + '\n');
                    summary.shards.push({id, status: 'lint', pass: plan.pass, lintIssues: issues.length, issueCodes});
                    summary.repair.push({id, why: 'lint'});
                    continue;
                }
            }
            for (const k of keys) writeJsonl(join(plan.privateDir, `${s.prefix}_${extraFile(plan.pass, k)}.jsonl`), rows[k]);
            summary.shards.push({id, status: st, pass: plan.pass, counts: Object.fromEntries(keys.map(k => [k, (rows[k] || []).length])), lintIssues: issues.length, issueCodes: [...new Set(issues.map(i => i.code))]});
            continue;
        }
        if (id.endsWith('-repair')) {
            const prior = {scenes: readJsonl(join(plan.privateDir, `${s.prefix}_scenes.jsonl`)), census: readJsonl(join(plan.privateDir, `${s.prefix}_census.jsonl`)), fills: readJsonl(join(plan.privateDir, `${s.prefix}_fills.jsonl`))};
            rows = mergeRepair(prior, rows);
        }
        if (plan.pass !== 'scenes' && plan.scriptFill !== false && rows.census) rows = {...rows, census: addMissingKnown(mergeDuplicateIds(rows.census), glossaryFromPlan(plan), shardText)};
        const p = s.prefix, keys = plan.pass === 'census' ? ['census'] : plan.pass === 'scenes' ? ['scenes', 'fills'] : ['scenes', 'census', 'fills'];
        // Write only what this pass returned: a scenes pass must not blank the census an earlier pass wrote for the same prefix.
        for (const k of keys) writeJsonl(join(plan.privateDir, `${p}_${k}.jsonl`), rows[k]);
        if (runTools) {
            execFileSync(process.execPath, [join(here, 'migrate_shard.mjs'), plan.privateDir, p, s.shard]);
            for (const k of keys) copyFileSync(join(plan.privateDir, `${p}_m13_${k}.jsonl`), join(plan.privateDir, `${p}m_${k}.jsonl`));
        }
        const suffix = runTools ? 'm' : '';
        const cur = {scenes: readJsonl(join(plan.privateDir, `${p}${suffix}_scenes.jsonl`)), census: readJsonl(join(plan.privateDir, `${p}${suffix}_census.jsonl`)), fills: readJsonl(join(plan.privateDir, `${p}${suffix}_fills.jsonl`))};
        // Repair is decided on the migrated rows: migrate_shard already fixes the structural failures for free.
        const issues = lintAll({...cur, shardMap, shardText});
        const audit = auditShard({...cur, shardMap});
        const grade = audit.grade;
        const coverage = plan.pass === 'scenes' ? null : candidateCoverage(extractCandidates(shardMap), cur.census);
        writeFileSync(join(plan.privateDir, `${p}m_header.json`), JSON.stringify({schema: 'shard-header/1.3', shard: p, readerModel: plan.model || MODEL, chapters: s.chapters || 'unknown',
            sourceHash: createHash('sha256').update(shardText).digest('hex').slice(0, 16), date: new Date().toISOString().slice(0, 10), lint: audit.lintOk ? 'pass' : 'fail', grade,
            locatorValid: audit.locatorValid, nameAccuracy: Number(audit.nameAccuracy.toFixed(3)), spotChecked: 0, counts: audit.counts, route: 'batch', pass: plan.pass, effort: plan.effort, ...(coverage ? {candidateCoverage: coverage.rate} : {})}, null, 1) + '\n');
        summary.shards.push({id, status: st, grade, lintIssues: issues.length, counts: audit.counts, nameAccuracy: Number(audit.nameAccuracy.toFixed(3)), ...(coverage ? {coverage} : {})});
        if (grade === 'C' || issues.length) {
            const failing = failingRows({...cur, issues});
            if (!id.endsWith('-repair') && (failing.scenes.length || failing.census.length || failing.fills.length)) {
                const orig = {custom_id: id, params: buildRequest({customId: id, prefix: p, base: s.base, shardText, glossary: glossaryFromPlan(plan), pass: plan.pass, model: plan.model, effort: plan.effort, maxTokens: plan.maxTokens, schemaMode: plan.schemaMode, world: plan.world, version: plan.schemaVersion || '1.3'}).params};
                summary.repair.push({id, why: 'lint', request: repairRequest({original: orig, failing, shardText, pass: plan.pass})});
            }
        }
    }
    // A plan shard with no result line (a rejected, expired or cancelled batch) still counts against the gates. Repair batches carry only some ids.
    if (!repairBatch) for (const id of byId.keys()) if (!seen.has(id)) { summary.shards.push({id, status: 'missing'}); summary.repair.push({id, why: 'missing'}); }
    summary.usd = Number(summary.usd.toFixed(4));
    return summary;
}
