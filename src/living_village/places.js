// Places (the front door): a whole place from one seed, caused rather than decorated. The land is drawn, people come to
// it for a reason, some forty years go by, and what those years left is the morning you arrive on. Every number and
// name is plain data in the shapes the people, matter, spells and brews packs already read, so no pack knows it is
// somewhere else. Files: places_land (ground, food, trade), places_names, places_laws (a few odd rules), places_past
// (the history), places_scene (households and prices), places_words (voices, nouns, the arrival).
//
//   const place = createPlace(seed);                       // {name, scene: {clock, holders, links}, arrival, sights, past, ...}
//   createEngineWorld({...packsFor(place), drawRoot: seed, clock: 0, holders: place.scene.holders, links: place.scene.links});
//   createPlace(seed, {without: ['foreclose.18']})         // the same place, had that not happened
import {surveyLand} from './places_land.js';
import {runPast} from './places_past.js';
import {settleScene} from './places_scene.js';
import {createScene} from './scene.js';
import {LAWS, airOf} from './places_laws.js';
import {arrivalOf, plainSights} from './places_words.js';
import {createPeoplePack} from './people.js';
import {createMatterPack, embody, ground} from './matter.js';
import {createBrewPack, BREW_RESIDUES, brewRecord} from './brews.js';
import {createSpells} from './spells_book.js';
import {PARTS} from './spells.js';
import {CUSTOMS, HOLDER, createLandPack, landPort, withLand} from './land.js';
import {spellPort} from './plans.js';
import {PACKS} from './vocabulary.js';
import {composeSubstrate, createWorld} from '../world_substrate.js';

const OPEN = ['lane', 'field', 'woods', 'gate', 'road'];
/** One generated place. `land` fixes any of the ground's draws; `without` takes events out of its history by key. */
export function createPlace(seed, {land: fix = {}, without = []} = {}) {
    const land = surveyLand(seed, fix), S = runPast(seed, land, {without}), made = settleScene(S), law = LAWS[S.law?.id] ?? null;
    const eldest = e => S.here.flatMap(f => S.grown(f)).filter(p => e.fams.some(f => p.fam === f || p.of === f) && S.age(p) - e.ago >= 8).map(p => p.id);
    const scene = withLand(createScene({}, made.data), land, {seed: seed >>> 0, craft: law?.craft ?? null}), custom = CUSTOMS[scene.holders.find(h => h.id === HOLDER).state[PACKS.people].custom];
    // Somebody from the house that learned it the hard way still knows how. The oldest, if any of them is here.
    const caster = law ? S.here.filter(f => f.id === S.caster).flatMap(f => S.grown(f)).filter(p => made.data.people[p.id]).sort((a, b) => S.age(b) - S.age(a))[0]?.id ?? null : null;
    return {seed, name: S.place, manner: S.manner, land, data: made.data, scene, caster, because: made.because,
        past: S.events.map(({id, key, kind, ago, line, hush}) => ({id, key, kind, ago, line, ...(hush ? {hush} : {})})),
        arrival: arrivalOf(S, made), sights: [...plainSights(S, made).map(({line, from}) => ({line, from})), {line: custom.sight, from: 'land'}],
        // Only what bends somebody's choice: the custom this ground taught, and the rule about magic if anybody is left it could stop.
        habits: [{line: custom.line, from: 'land'}, ...S.habits.filter(h => !h.magic || caster)].map(({line, from, magic}) => ({line, from, ...(magic ? {magic} : {})})),
        // What there is to find out, and who here could tell it: people old enough to remember, from the houses it happened to.
        learn: S.events.map(e => ({from: e.id, line: e.line, knows: eldest(e), ...(e.hush ? {hush: true} : {})})),
        law: law && {id: S.law.id, from: S.law.from, truth: law.truth, rule: law.rule, habit: law.sight, spells: law.spells, matter: law.matter ?? {}}};
}

/** The spells kit for a place: the usual one, with the place's own few numbers laid over it. */
export const spellsFor = place => createSpells({laws: place.law?.spells ?? {}, names: Object.fromEntries(Object.entries(place.data.people).map(([id, p]) => [id, p.name]))});
/** The packs, set the way this place is. `only: 'people'` for a far place nobody is standing in; `weather: false` stops the land. */
export function packsFor(place, {only = null, weather = true} = {}) {
    const kit = only === 'people' ? null : spellsFor(place), people = createPeoplePack({...(weather ? {land: landPort()} : {}), ...(kit && place.caster ? {means: [spellPort(kit)]} : {})}), ground_ = weather ? [createLandPack()] : [];
    const ownPacks = only === 'people' ? [people, ...ground_] : [people, ...ground_, createMatterPack({goods: ['stool'], residues: {...BREW_RESIDUES, ...(place.law?.matter ?? {})}, airAt: airOf(place.land.sky)}), createBrewPack(), kit.pack];
    return {ownPacks, packs: ownPacks.map(p => p.id)};
}
/** The scene with bodies, air and this ground's herbs in it, for the full set of packs. */
export function embodied(place) {
    const holders = place.scene.holders.map(h => h.kind === 'place' ? {...h, ...ground(h.id, OPEN.includes(h.id) ? {open_air: true} : {}), tags: h.tags, state: h.state} : h.tags.includes('v.person') ? embody(h, 'body') : h.tags.includes('v.house') ? embody({...h, properties: {bulk: 200, ...h.properties}}, 'wood') : h);
    const by = holders.find(h => h.id === place.caster); if (by) by.state = {...by.state, [PACKS.people]: {...by.state[PACKS.people], arts: {spells: lessonFor(place)}}};
    return {...place.scene, holders: [...holders, brewRecord(place.seed >>> 0, 'lane')]};
}
/** What somebody who has cast for thirty years knows: how to draw wear, damp, mould and hurt out of a thing, and where to put them. */
const WORKS = [['wear', 'whole', 'other'], ['water', 'dry', 'here'], ['rot', 'clean', 'other'], ['rot', 'clean', 'here'], ['hurt', 'well', 'me']];
function lessonFor(place) {
    const S = spellsFor(place), rules = composeSubstrate({packs: [createMatterPack({goods: ['stool']}), S.pack]}); let w = createWorld(rules, {clock: 0, holders: [ground('p'), embody({id: 'x', kind: 'body', place: 'p', tags: []}, 'body')]});
    w = S.begin(rules, w, 'x', {parts: Object.keys(PARTS)}).world; const known = [];
    for (const [what, stop, into] of WORKS) { const r = S.learn(rules, w, 'x', {steps: [{do: 'take', what, from: 'it', stop}, {do: 'put', into}]}); if (r.ok === false || !r.work) continue; w = r.world; known.push(r.work); }
    const mind = w.holders.x.state[S.pack.id]; for (const k of known) Object.assign(mind.mind.works[k], {tries: 40, good: 38}); return mind;
}
