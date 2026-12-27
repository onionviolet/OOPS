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
import {createLandPack, landPort, withLand} from './land.js';

const OPEN = ['lane', 'field', 'woods', 'gate', 'road'];
/** One generated place. `land` fixes any of the ground's draws; `without` takes events out of its history by key. */
export function createPlace(seed, {land: fix = {}, without = []} = {}) {
    const land = surveyLand(seed, fix), S = runPast(seed, land, {without}), made = settleScene(S), law = LAWS[S.law?.id] ?? null;
    const eldest = e => S.here.flatMap(f => S.grown(f)).filter(p => e.fams.some(f => p.fam === f || p.of === f) && S.age(p) - e.ago >= 8).map(p => p.id);
    return {seed, name: S.place, manner: S.manner, land, data: made.data, scene: withLand(createScene({}, made.data), land, {seed: seed >>> 0}), because: made.because,
        past: S.events.map(({id, key, kind, ago, line, hush}) => ({id, key, kind, ago, line, ...(hush ? {hush} : {})})),
        arrival: arrivalOf(S, made), sights: plainSights(S, made).map(({line, from}) => ({line, from})), habits: S.habits.map(({line, from, magic}) => ({line, from, ...(magic ? {magic} : {})})),
        // What there is to find out, and who here could tell it: people old enough to remember, from the houses it happened to.
        learn: S.events.map(e => ({from: e.id, line: e.line, knows: eldest(e), ...(e.hush ? {hush: true} : {})})),
        law: law && {id: S.law.id, from: S.law.from, truth: law.truth, rule: law.rule, habit: law.sight, spells: law.spells, matter: law.matter ?? {}}};
}

/** The spells kit for a place: the usual one, with the place's own few numbers laid over it. */
export const spellsFor = place => createSpells({laws: place.law?.spells ?? {}, names: Object.fromEntries(Object.entries(place.data.people).map(([id, p]) => [id, p.name]))});
/** The packs, set the way this place is. `only: 'people'` for a far place nobody is standing in; `weather: false` stops the land. */
export function packsFor(place, {only = null, weather = true} = {}) {
    const people = createPeoplePack(weather ? {land: landPort()} : {}), ground_ = weather ? [createLandPack()] : [];
    const ownPacks = only === 'people' ? [people, ...ground_] : [people, ...ground_, createMatterPack({goods: ['stool'], residues: {...BREW_RESIDUES, ...(place.law?.matter ?? {})}, airAt: airOf(place.land.sky)}), createBrewPack(), spellsFor(place).pack];
    return {ownPacks, packs: ownPacks.map(p => p.id)};
}
/** The scene with bodies, air and this ground's herbs in it, for the full set of packs. */
export function embodied(place) {
    const holders = place.scene.holders.map(h => h.kind === 'place' ? {...h, ...ground(h.id, OPEN.includes(h.id) ? {open_air: true} : {}), tags: h.tags, state: h.state} : h.tags.includes('v.person') ? embody(h, 'body') : h.tags.includes('v.house') ? embody({...h, properties: {bulk: 200, ...h.properties}}, 'wood') : h);
    return {...place.scene, holders: [...holders, brewRecord(place.seed >>> 0, 'lane')]};
}
