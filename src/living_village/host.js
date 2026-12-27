// The living Village inside the real game. One engine world, advanced on the life's own clock, saved in one
// slice. This file is the only one here that touches the clock, saves and native goods (view.js reads, view_panel.js draws).
//  - Time: the `stage` hook sees every plan that is about to be written, however time passed. The next world is worked out
//    beside the committed one and swapped in after the write has succeeded, so a failed save leaves nothing half done.
//  - The engine only runs when somebody has something to do (`due`). One jump equals many steps, so a Village that lags
//    a few minutes behind the clock is the same Village.
//  - Goods: the engine owns the larders, the purses, Dunstan's bread and the player's barn. The pack and purse the player
//    carries stay native. Whatever crosses between them is booked on both sides of one plan.
import {createEngineWorld, advanceEngineWorld, applyEngineOps, serializeEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {applyEffect} from '../world_effects.js';
import {registerDomain} from '../domain_registry.js';
import {calendarMinutes} from '../world_rhythm.js';
import {hashStreamSeed} from '../hash_rng.js';
import {neighborWorld} from '../neighbors.js';
import {bindShelf} from '../regional_prices.js';
import {hireOf, onFarmFlow} from '../hired_hands.js';
import {PLOT_JOB, SELL_DIALS} from '../hired_hands_plot.js';
import {farmSupplyKeep} from '../management/farm_supply.js';
import {DAY, PACKS, stock} from './vocabulary.js';
import {createMatterPack, embody, ground, pourOp} from './matter.js';
import {answer, createPeoplePack, heardCall, outsideTurn, outsideOps} from './people.js';
import {BREWS, BREW_RESIDUES, brewRecord, createBrewPack} from './brews.js';
import {createScene} from './scene.js';
import {createGroupsPack, withGroupRecord} from './groups.js';
import {withGroups} from './groups_people.js';
import {namedNear} from './view_groups.js';
import {LANDED, calendarOf, landLine, skyOps} from './host_sky.js';
import {OPENINGS, callIn, firstMorning, openingFor, worthAsking} from './host_opening.js';
import {KNOWS, MAGIC_OPEN, MEANS, brewingIn, hands, handsDue, skilled, yardThings} from './host_yard.js';
import {learnDeed, clamp} from './word.js';

// ---- what the Village is made of ----
/** What the people are lent by the other packs: how goods move with their damp, and what the ground and weather allow. */
export const PORTS = {pour: pourOp, land: LANDED, means: MEANS};
// One line per pack: {id, make, holders?(seed) -> what it brings into the world, due?(world) -> minute}.
export const VILLAGE_PACKS = Object.freeze([
    {id: PACKS.people, make: () => withGroups(createPeoplePack(PORTS)), due: w => least(w, h => h.quantities.wake)},
    {id: PACKS.matter, make: () => createMatterPack({goods: ['stool'], residues: BREW_RESIDUES}), due: w => least(w, h => h.kind === 'place' ? h.state[PACKS.matter]?.due : undefined)},
    {id: BREWS, make: () => createBrewPack(), holders: seed => [brewRecord(seed, 'holding')], due: w => least(w, h => h.state[BREWS]?.on ? h.state[BREWS].due : undefined)},
    landLine,
    // Its two records copy in who is who, so they are made from the people already there: the same way for a new life and an old save.
    {id: PACKS.groups, make: () => createGroupsPack(), holders: (seed, holders, clock) => withGroupRecord({clock, holders}).holders.slice(-2)},
    ...(MAGIC_OPEN ? [{id: PACKS.spells, make: () => hands.pack, holders: () => yardThings(), due: w => least(w, h => handsDue(h, w.clock))}] : []),
]);
const least = (world, read) => Object.values(world.holders).reduce((n, h) => { const t = Math.max(read(h) ?? Infinity, world.clock + 1); return t < n ? t : n; }, Infinity);
let config = null;
function rules() {
    if (config) return config;
    const ownPacks = VILLAGE_PACKS.map(p => p.make());
    // The chain and ledgers are for tracing by hand; the people's own annals carry what a reader is told.
    return config = {ownPacks, packs: ownPacks.map(p => p.id), dials: {chainCap: 8, ledgerCap: 6}};
}

export const VILLAGE_WORLD = 'base.frontier';
export const FAMILY = 'living_village@1';
const P = PACKS.people;
const OPEN_AIR = new Set(['lane', 'field', 'woods', 'gate', 'road']);
// Where a native place is on the Village's own map. The first is where the player stands; the rest are a few steps away.
export const SPOTS = Object.freeze({
    Village: ['lane', 'shop', 'holding', 'elder', 'workshop', 'gate'], 'Eastern mill': ['mill'], 'Eastern storehouse': ['mill'],
    'Infested field': ['field'], Forest: ['woods'], 'Forest road': ['woods'], 'Infested woods': ['woods'], Shack: ['woods']});
export const spotsAt = place => SPOTS[place] ?? [];

// ---- the committed Village ----
// {engine, shift, stale, away, where, arrived, left, news, story, noted, due}. Never changed in place: every step makes a new one.
let live = null, kept = null, aside = null, ports = null, written = {of: null, slice: null}, calls = [], trouble = '', unsaid = '';
const proofs = [];
/** A reader of everything the screen reads; a slice has to get through all of them to be played on. */
export const onProof = fn => proofs.push(fn);
export const SET_ASIDE = 'What had passed among your neighbours could not be read back, so the Village starts over from today; the old record is kept in your save.';
export const TOO_NEW = 'Your Village was saved by a newer version of the game, so your neighbours stand still until you update.';

export function configureLivingVillage(operations) { ports = operations; }
export const villageNow = () => live;
export const villagePorts = () => ports;
export const villageTrouble = () => trouble;

const dueOf = v => Math.min(...VILLAGE_PACKS.map(p => p.due?.(v.engine.world) ?? Infinity), (Math.floor(v.engine.world.clock / DAY) + 1) * DAY, ...standing(v.engine).map(w => Math.max(v.engine.world.clock + 1, w.until - 1)));
const withEngine = (v, engine) => { const next = {...v, engine}; next.due = dueOf(next); return next; };
const opsIn = (engine, act, cause = 'player') => { const T = outsideTurn(engine, PORTS); act(T); return applyEngineOps(engine, outsideOps(T), cause); };
/** One change made from outside the Village's own laws. `act` gets a Turn; nothing is kept until the plan is saved. */
export const change = (v, act, cause) => withEngine(v, opsIn(v.engine, act, cause));
export const amountIn = (v, house, good) => v.engine.world.holders[`h.${house}`]?.quantities[stock(good)] ?? 0;
const stateOf = (v, id) => v.engine.world.holders[id]?.state[P];

/** The player has hands from the first minute, and a notebook to keep what they notice. */
const handed = engine => {
    if (!MAGIC_OPEN) return engine;
    let world = engine.world;
    for (const [id, parts] of [['player', []], ...Object.entries(KNOWS).map(([id, k]) => [id, Object.keys(k).filter(p => Object.hasOwn(hands.parts, p))])]) if (world.holders[id] && !hands.mindOf(world, id)) world = hands.begin(engine.rules, world, id, {parts}).world;
    return world === engine.world ? engine : {...engine, world};
};
/** The same Village with a world somebody's hands have just changed. */
export const withWorld = (v, world) => withEngine(v, {...v.engine, world});

/** The scene as it would stand on a later morning: every stored minute moves by whole days. */
function startOn(scene, day) {
    const by = day * DAY;
    for (const h of scene.holders) {
        const s = h.state?.[P];
        if (h.quantities?.wake < 1_000_000_000) h.quantities.wake += by;
        if (!s) continue;
        for (const row of Object.values(s.b ?? {})) row.at += by;
        if (s.dream) s.dream.rest += day;
        if (h.id === 'v.promises') for (const p of s.list) p.due += by;
        if (h.id === 'v.scene') s.cart.next += day;
    }
    return scene;
}
const embodied = h => h.kind === 'place' ? {...h, ...ground(h.id, OPEN_AIR.has(h.id) ? {open_air: true} : {}), tags: h.tags, state: h.state}
    : h.tags.includes('v.person') ? embody(h, 'body') : h.tags.includes('v.house') ? embody({...h, ...(h.id === 'h.player' ? {refs: {...h.refs, called: 'barn'}} : {}), properties: {bulk: 200, ...h.properties}}, 'wood') : h;

/** A Village met now, on the life's own day. It is given one day before this to be in the middle of things; nothing earlier is
 *  played. Its own count of days runs one ahead of the life's for that reason, and nothing shows the player that number. */
export function enrol({root = 0, scene, ...when}) {
    if (scene) return begin({root, scene, ...when});
    for (let again = 0; ; again++) {
        const v = begin({root, scene: openingFor(root >>> 0, again), ...when});
        if (again === OPENINGS.length - 1 || worthAsking(outsideTurn(v.engine))) return v;
    }
}
function begin({clock, minuteOfDay, root, scene, fresh = false, calendar = null}) {
    const shift = ((minuteOfDay - clock) % DAY + DAY) % DAY + DAY, now = clock + shift, day = Math.floor(now / DAY) - 1, at = day * DAY + 360, made = startOn(createScene(scene), day);
    const extra = VILLAGE_PACKS.flatMap(p => p.holders?.(root, made.holders, at) ?? []);
    const engine = handed(createEngineWorld({...rules(), clock: at, drawRoot: root, holders: [...skilled(made.holders.map(embodied), root), ...extra], links: made.links}));
    let v = withEngine({shift, stale: engine.world.holders['h.dunstan'].quantities[stock('bread')], away: 0, left: null, news: null, story: {regard: {}, hurt: 0, feud: 0}, noted: 0, seen: {}, marks: [], named: {}}, engine);
    v = underCalendar(v, calendar && calendarOf(calendar, Math.floor(now / DAY)));
    v = advanceTo(v, now);
    if (fresh) v = change(v, firstMorning, 'opening');
    // This morning's washing, not yesterday's: the first thing in the yard worth sitting down to watch.
    const line = fresh && v.engine.world.holders['y.washing']; if (line) v = withEngine(v, applyEngineOps(v.engine, [['film', 90 - line.quantities.film], ['humidity', 70 - line.quantities.humidity]].filter(([, n]) => n > 0).map(([quantity, amount]) => ({op: 'add', holder: 'y.washing', quantity, amount, source: 'wash day'})), 'opening'));
    return {...v, noted: Math.max(0, ...callsNow(v).map(c => numberOf(c.door)))};
}

const underCalendar = (v, cal) => { const ops = skyOps(v.engine.world, cal); return ops.length ? withEngine(v, applyEngineOps(v.engine, ops, 'calendar')) : v; };
function runTo(engine, to) {
    brewingIn(engine.draws.root);
    for (let guard = 0; engine.world.clock < to; guard++) {
        if (guard > 500) throw Error('The Village did not settle.');
        engine = advanceEngineWorld(engine, to).engine;
    }
    return engine;
}
// ---- a door left alone ----
// A call the player has been shown and does nothing about is answered by that: whoever came to take, takes, as if let;
// whoever came to ask goes home with nothing and thinks a little less of them. It is settled the minute before the caller
// would give up, inside the advance, so one jump and many steps come to the same Village.
const TAKERS = new Set(['steal', 'raid']);
const standing = engine => (engine.world.holders['v.door']?.state[P].list ?? []).filter(w => w.heard && !w.left);
export function leaveAtDoor(engine, id, now = false) {
    const w = standing(engine).find(r => r.id === id) ?? engine.world.holders['v.door'].state[P].list.find(r => r.id === id && !r.left);
    if (!w) return engine;
    if (TAKERS.has(w.kind)) return applyEngineOps(engine, answer(engine, id, 'let', {pour: pourOp}), 'player');
    return opsIn(engine, T => {
        for (const who of [w.by, ...w.with]) { const m = T.write(who), t = m.ties.player ?? {l: 0, t: 2, why: null}; m.ties.player = {l: clamp(t.l - 1, -10, 10), t: t.t, why: t.why ?? {k: 'refused', to: who, at: T.clock, from: 'eyes', root: who}}; }
        const door = T.edit('door'), row = door.list.find(r => r.id === id); row.left = 1;
        // Pressed, not waited out: they do not stand there any longer than it takes to see that nobody is coming.
        if (now) { row.until = T.clock + 1; const m = T.write(w.by); if (m.plan) m.plan.held = T.clock + 1; T.wake(w.by, T.clock + 1); }
    });
}
const leftAlone = engine => standing(engine).filter(w => engine.world.clock >= w.until - 1).reduce((e, w) => leaveAtDoor(e, w.id), engine);
/** Bring the Village to a minute. What is on the shelf at midnight is yesterday's bread by morning. */
export function advanceTo(v, to) {
    let {engine, stale} = v;
    while (engine.world.clock < to) {
        engine = leftAlone(engine);
        const midnight = (Math.floor(engine.world.clock / DAY) + 1) * DAY, stop = Math.min(to, midnight, ...standing(engine).map(w => w.until - 1).filter(t => t > engine.world.clock));
        engine = runTo(engine, stop);
        if (stop === midnight) stale = engine.world.holders['h.dunstan'].quantities[stock('bread')];
    }
    return withEngine({...v, stale}, engine);
}

// ---- who the player is to them, read from the life ----

const TELLERS = {wend: ['wend'], hesk: ['hesk'], pennicks: ['red', 'gray'], harl: ['harl'], dunstan: ['dunstan']};
/** What the Village stories have settled, as the Village needs it: how each of them takes the player, Harl's leg, the flour quarrel. */
export function readStory(neighbors, day) {
    if (!neighbors || !(day > 0)) return {regard: {}, hurt: 0, feud: 0};
    const {regard, flags} = neighborWorld(neighbors, day);
    return {regard: Object.fromEntries(Object.entries(regard).filter(([, n]) => n)), hurt: flags.harlHurt ? flags.harlTended ? 1 : 2 : 0, feud: flags.feud ? 1 : 0};
}
const sameStory = (a, b) => a.hurt === b.hurt && a.feud === b.feud && [...new Set([...Object.keys(a.regard), ...Object.keys(b.regard)])].every(k => (a.regard[k] ?? 0) === (b.regard[k] ?? 0));
function tellStory(v, now) {
    const was = v.story;
    return {...change(v, T => {
        const lean = (who, of, l, t, why) => { const m = T.write(who), old = m.ties[of] ?? {l: 0, t: 2, why: null}; m.ties[of] = {l: clamp(old.l + l, -10, 10), t: clamp(old.t + t, 0, 10), why: why ?? old.why}; };
        for (const [id, people] of Object.entries(TELLERS)) {
            const by = (now.regard[id] ?? 0) - (was.regard[id] ?? 0);
            if (by) for (const who of people) lean(who, 'player', by, Math.sign(by) * Math.ceil(Math.abs(by) / 2), by > 0 ? 'the hand they were lent' : 'the side that was taken');
        }
        if (now.feud && !was.feud) for (const [a, b] of [['red', 'dunstan'], ['gray', 'dunstan'], ['dunstan', 'red'], ['dunstan', 'gray']]) lean(a, b, -3, -1, 'the price of a sack of flour');
        if (was.feud && !now.feud) for (const [a, b] of [['red', 'dunstan'], ['gray', 'dunstan'], ['dunstan', 'red'], ['dunstan', 'gray']]) lean(a, b, 2, 1);
        if (now.hurt !== was.hurt) {
            const m = T.write('harl');
            if (now.hurt && !was.hurt) { m.hurt = 8 * DAY; T.log({k: 'hurt', by: 'harl', deed: T.deed({k: 'hurt', by: 'harl'})}, 6); }
            else if (now.hurt === 1) m.hurt = Math.max(0, m.hurt - 3 * DAY);
            else if (!now.hurt) m.hurt = 0;
            T.wake('harl', T.clock + 1);
        }
    }, 'story'), story: now};
}

// ---- while the player cannot answer ----

/** In another world nobody plans on the player's door, and nobody finds them at the well to ask (a yes there would be the engine's,
 *  not theirs). A closed game needs none of this: it moves no neighbour, and playing banked time stops at a door like any other
 *  minute. They are out of reach the way Corrie is between carts,
 *  and whoever was on the way over thinks again. Their barn is out of reach too, so nothing happens there unanswered. */
function setAway(v, on) {
    // The groups keep their own copy of who lives where. Nobody comes to an empty house for coin or an answer.
    const S = v.engine.world.holders['v.groups']?.state[PACKS.groups];
    if (S) v = withEngine(v, applyEngineOps(v.engine, [{op: 'state', holder: 'v.groups', pack: PACKS.groups, value: {...S, ...(on ? {door: []} : {}), houses: {...S.houses, player: {...S.houses.player, beyond: !!on}}}}], 'away'));
    return {...change(v, T => {
        const H = T.editHouse('player'); H.player = !on; H.beyond = !!on;
        T.edit('roster').player.keeps = on ? 'cart' : 'player';
        T.step('h.player', on ? 'road' : 'holding');
        if (!on) return;
        const about = m => m.plan && !m.plan.held && (m.plan.o?.x === 'player' || m.plan.o?.h === 'player'), dropped = new Set();
        for (const x of T.people()) if (about(T.mind(x))) { dropped.add(T.mind(x).plan.id); T.write(x).plan = null; T.wake(x, T.clock + 1); }
        for (const x of T.people()) if (dropped.has(T.mind(x).plan?.pledge)) { T.write(x).plan = null; T.wake(x, T.clock + 1); }
    }, 'away'), away: on ? 1 : 0};
}

const burning = v => Object.values(v.engine.world.holders).filter(h => h.properties.burning);
/** Fires and whoever is at the door, as short keys: what may stop time, once each. */
export function callsNow(v) {
    if (!v) return [];
    return [...stateOf(v, 'v.door').list.map(w => ({key: w.id, door: w.id, kind: w.kind})), ...burning(v).map(h => ({key: `fire.${h.id}`, fire: h.id})),
        ...(v.engine.world.holders['v.groups']?.state[PACKS.groups].door ?? []).filter(w => w.kind !== 'join').map(w => ({key: w.id, group: w.id}))];
}

// ---- time ----

function situation(plan) {
    const world = plan.state.actors.player.worldId, calendar = plan.calendar ?? ports.calendar();
    const minutes = calendarMinutes(calendar), day = calendar.day_count;
    return {calendar, clock: plan.state.clock, world, place: plan.nativeLocation || ports.location(), minuteOfDay: minutes % DAY, day,
        neighbors: plan.localLifeResult?.state.neighbors ?? ports.localLife()?.neighbors,
        runner: !!(plan.localLifeResult?.state ?? ports.localLife())?.encounter,
        root: plan.state.streams?.root ?? plan.state.rng ?? 0};
}
/** The Village as it stands at a plan's own minute. The same object comes back when nothing is due. */
export function bring(v, c) {
    if (!v) {
        if (c.world !== VILLAGE_WORLD) return null;
        v = enrol({clock: c.clock, minuteOfDay: c.minuteOfDay, root: hashStreamSeed(c.root >>> 0, 'living_village'), fresh: c.clock < DAY / 2, calendar: c.calendar});
    }
    const to = c.clock + v.shift, here = c.world === VILLAGE_WORLD, away = here ? 0 : 1;
    v = underCalendar(v, c.calendar && calendarOf(c.calendar, Math.floor(to / DAY)));
    const spots = away ? [] : spotsAt(c.place), at = v.engine.world.holders.player.place, near = spots.length ? spots.includes(at) : at === 'road';
    const story = here ? readStory(c.neighbors, c.day) : v.story;
    const came = here && c.place !== v.where, corrie = here && runnerMove(v, !!c.runner), moved = !near || came || corrie || away !== v.away || !sameStory(story, v.story);
    if (!moved && (to < v.due || away && to < v.engine.world.clock + DAY)) return v;
    v = advanceTo(v, to);
    if (away !== v.away) v = setAway(v, away);
    if (!sameStory(story, v.story)) v = tellStory(v, story);
    if (here && runnerMove(v, !!c.runner)) v = change(v, T => T.step('corrie', c.runner ? 'lane' : 'road'), 'story');
    if (!near || came && spots.length) v = change(v, T => T.step('player', spots[0] ?? 'road'), 'walk');
    if (came) v = {...v, where: c.place, arrived: to};
    if (here && spots.length) v = lookAbout(v, spots);
    // Half a day or more out of sight: what happened meanwhile is told once, on coming back.
    const inSight = here && c.place === 'Village';
    if (!inSight && v.left === null) v = {...v, left: to};
    if (inSight && v.left !== null) v = {...v, left: null, news: to - v.left >= DAY / 2 ? {from: v.left, to} : v.news};
    return v;
}

/** Corrie stopping by between carts (local_life.js) is Corrie: while she waits at the well for the player she is at the well. */
const runnerMove = (v, waits) => { const on = v.engine.world.holders, at = on.corrie?.place; return waits ? at === 'road' : at === 'lane' && on['h.cart'].place === 'road'; };

/** Where the player last saw each of them, and which way they went. Only what was in plain sight is kept. */
function lookAbout(v, spots) {
    const seen = {...v.seen}, now = v.engine.world.clock; let fresh = false;
    for (const h of Object.values(v.engine.world.holders)) if (h.tags.includes('v.person') && h.id !== 'player' && spots.includes(h.place)) {
        seen[h.id] = {at: now, pl: h.place, ...(h.state[P].go ? {to: h.state[P].go.to} : {})}; fresh = true;
    }
    // A name said at the well or over the counter is a name the player has heard.
    const names = namedNear(v, spots.includes('lane') ? ['lane', 'shop'] : spots, Math.min(720, now - (v.arrived ?? now)));
    return fresh || names.length ? {...v, seen, ...(names.length ? {named: {...v.named, ...Object.fromEntries(names)}} : {})} : v;
}
/** Something the player did that somebody may act on later. The line that tells of it can then say whose doing it was. */
export const mark = (v, row) => ({...v, marks: [...v.marks, {at: v.engine.world.clock, ...row}].slice(-12)});
/** Somebody the opening cannot do without comes over from wherever they are when asked for (main.js, comesWhenAsked). */
export const callOver = who => { if (!blocked()) settle(v => ({v: change(v, T => callIn(T, who), 'player')})); };

const numberOf = id => Number(String(id).slice(1)) || 0;
function note(v, before) {
    const seen = new Set(callsNow(before).map(c => c.key)), fresh = callsNow(v).filter(c => c.door ? numberOf(c.door) > v.noted : !seen.has(c.key));
    return {v: fresh.length ? {...v, noted: Math.max(v.noted, ...fresh.map(c => numberOf(c.door)))} : v, fresh};
}
function publish(v, fresh) {
    if (aside) { aside = null; unsaid = SET_ASIDE; }
    live = v; trouble = '';
    if (fresh.length) calls.push(...fresh);
}

/** In the Village the yard is a few steps off: a caller there now has been seen or heard. */
function hear(v, place) {
    if (v.away || !spotsAt(place).includes('holding')) return v;
    const fresh = stateOf(v, 'v.door').list.filter(w => !w.heard).map(w => w.id);
    return fresh.length ? withEngine(v, applyEngineOps(v.engine, heardCall(v.engine, fresh), 'player')) : v;
}

/** Bread that a Village story hands out comes off somebody's shelf (local_life.js names whose, and what was paid for it). */
function larderPulls(v, plan) {
    const pull = plan.localLifeResult?.native?.larder;
    if (!pull || plan.village) return v;
    if (amountIn(v, pull.from, pull.good) < pull.count) throw Error('There is none left to give.');
    return change(v, T => { T.use(pull.from, pull.good, pull.count, 'to your pack'); if (pull.coin) T.make(pull.from, 'coin', pull.coin, 'your purse'); });
}

function stage(plan) {
    if (!ports || kept || plan.replacementEnvelope) return;
    let next, fresh = [];
    try {
        const c = situation(plan);
        next = bring(plan.village ?? live, c);
        if (!next) return;
        if (aside) next = {...next, aside};
        next = larderPulls(next, plan);
        next = hear(next, c.place);
        if (next === live) return;
        ({v: next, fresh} = note(next, live));
    } catch (error) {
        // The Village may stand still; the life must not. The next minute tries again from the last good state.
        if (plan.village || plan.localLifeResult?.native?.larder) throw error;
        if (trouble !== error.message) console.error('The Village stood still:', error);
        trouble = error.message;
        return;
    }
    plan.nativePatch = {...plan.nativePatch, living_village: sliceOf(next)};
    const prior = plan.absorbPublish;
    plan.absorbPublish = () => { prior?.(); publish(next, fresh); };
}

// ---- the saved slice ----
// The engine is kept as one short string: the whole save is read and written every minute of play, and a string passes
// through that untouched. Plain LZW: each code is one character from U+0100 up, clear of quotes, controls and surrogates.
const LOW = 0x100, CODES = 0xD800 - LOW, ALPHABET = 0x2100;   // every character the Village's text uses is below U+2100
function squeeze(text) {
    const book = new Map(), out = []; let next = ALPHABET, code = -1;
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i); if (c >= ALPHABET) throw Error('The Village cannot store that character.');
        if (code < 0) { code = c; continue; }
        const key = code * 65536 + c, known = book.get(key);
        if (known !== undefined) { code = known; continue; }
        out.push(code + LOW); if (next < CODES) book.set(key, next++);
        code = c;
    }
    if (code >= 0) out.push(code + LOW);
    let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192));
    return s;
}
function unsqueeze(s) {
    const book = [], word = c => c < ALPHABET ? String.fromCharCode(c) : book[c - ALPHABET], out = []; let last = '';
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i) - LOW, w = word(c) ?? last + last[0];
        if (last && ALPHABET + book.length < CODES) book.push(last + w[0]);
        out.push(w); last = w;
    }
    return out.join('');
}
const escaped = json => json.replace(/[\u2100-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
/** Plain data to the saved string, and back (readEngine). */
export const packText = saved => squeeze(escaped(JSON.stringify(saved)));
export function packVillage(v) {
    const {engine, due, ...rest} = v;
    return {schema: 1, family: FAMILY, ...rest, engine: packText(serializeEngineWorld(engine))};
}
/** The saved engine as plain data, for tools and tests. */
export const readEngine = text => JSON.parse(unsqueeze(text));
export function unpackVillage(slice) {
    const {schema, family, engine: text, ...rest} = slice, saved = readEngine(text);
    const barn = saved.world.holders['h.player']; if (barn) barn.refs = {...barn.refs, called: 'barn'};
    const have = new Set(saved.packs), engine = restoreEngineWorld({...saved, packs: rules().packs}, rules());
    let v = {shift: 0, stale: 0, away: 0, left: null, news: null, story: {regard: {}, hurt: 0, feud: 0}, noted: 0, seen: {}, marks: [], named: {}, ...rest};
    // A pack this save has never met brings its own things in now.
    const extra = VILLAGE_PACKS.filter(p => !have.has(p.id)).flatMap(p => p.holders?.(engine.draws.root, Object.values(engine.world.holders), engine.world.clock) ?? []).filter(h => !engine.world.holders[h.id]);
    void schema; void family;
    return withEngine(v, handed(extra.length ? applyEngineOps(engine, extra.map(value => ({op: 'holder_add', value})), 'arrival') : engine));
}
const sliceOf = v => { if (written.of !== v) written = {of: v, slice: packVillage(v)}; return written.slice; };

function load(slice) {
    live = null; kept = null; aside = null; calls = []; trouble = ''; unsaid = ''; written = {of: null, slice: null};
    if (!slice) return;
    // One from a newer game stays in the save as it is, and the life goes on without a moving Village.
    if (slice.schema > 1) { kept = slice; trouble = unsaid = TOO_NEW; return; }
    // A damaged one is proved before it is trusted: a minute lived and everything on screen read. One that fails is set
    // aside in the save, not thrown away, and the Village is met afresh on the next minute.
    try {
        if (slice.schema !== 1) throw Error('Not a saved Village.');
        const v = unpackVillage(slice);
        if (!Number.isInteger(v.shift)) throw Error('The Village lost its place in time.');
        // The same road a minute of play takes, so whatever that reads is proved too.
        const later = bring(v, {world: VILLAGE_WORLD, place: 'Village', clock: v.engine.world.clock - v.shift + 1, day: 0, neighbors: null, runner: false});
        for (const prove of proofs) prove(later);
        packVillage(later);
        live = v;
    } catch (error) { aside = slice; trouble = error.message; console.error('The Village could not be read:', error); }
}

// ---- goods across the pack ----

export const CARRIED = Object.freeze({bread: ['Stale bread', 'Fresh bread'], flour: ['Flour'], grain: ['Courtyard grain']});
const OUT_AS = {bread: 'Stale bread', flour: 'Flour', grain: 'Courtyard grain'};   // bread kept in a barn is stale bread
const keyFor = id => ports.templates[id].getInventoryKey();
const canSpend = key => { try { ports.assertSpend(key); return true; } catch { return false; } };
const bag = plan => plan.gameplay.player.inventory;
export const carried = (plan, good) => CARRIED[good].map(keyFor).filter(canSpend).reduce((n, key) => n + (bag(plan)[key] ?? 0), 0);
function bagOut(plan, good, n) {
    if (carried(plan, good) < n) throw Error('You do not have that many with you.');
    for (const key of CARRIED[good].map(keyFor).filter(canSpend)) {
        const k = Math.min(n, bag(plan)[key] ?? 0); if (!k) continue;
        n -= k; if (bag(plan)[key] === k) delete bag(plan)[key]; else bag(plan)[key] -= k;
    }
}
function bagIn(plan, good, n, as = OUT_AS[good]) {
    const key = keyFor(as);
    bag(plan)[key] = (bag(plan)[key] ?? 0) + n;
    plan.acquisitions = [...(plan.acquisitions ?? []), {owner: 'player', key, count: n}];
}
/** Pack or purse to barn, and back. Both sides move in this one plan. */
export function bringIn(v, plan, good, n) {
    if (!(n > 0)) return v;
    if (good === 'coin') { if (plan.external.money < n) throw Error('Your purse does not hold that much.'); plan.external.money -= n; }
    else bagOut(plan, good, n);
    return change(v, T => T.make('player', good, n, good === 'coin' ? 'your purse' : 'your pack'));
}
export function takeOut(v, plan, good, n, as) {
    n = Math.min(n, amountIn(v, 'player', good)); if (!(n > 0)) return v;
    if (good === 'coin') plan.external.money += n; else bagIn(plan, good, n, as);
    return change(v, T => T.use('player', good, n, good === 'coin' ? 'your purse' : 'your pack'));
}

// ---- the player's own acts (view.js offers them, this settles them) ----

export const playerDown = () => MAGIC_OPEN && !!live && hands.isDown(live.engine.world, 'player');
/** Lie where they fell until they come round, an hour at a time through the life's own clock. Never further than half a day, and
 *  never anywhere near the end of a life: a body that is down here is resting, by matter's own law. Returns the minutes it took. */
export function lieStill() {
    let minutes = 0;
    while (playerDown() && minutes < 720) { const plan = ports.plan(60); ports.commit(plan); minutes += 60; }
    return minutes;
}

/** Why nothing can be done just now, in words; '' when the player is free to act. */
export function blocked() {
    if (!ports || !live) return 'The Village is not ready yet.';
    if (ports.writable?.() === false) return 'Use the writable game tab.';
    if (ports.world() !== VILLAGE_WORLD) return 'Come back to the Village first.';
    if (playerDown()) return 'You are down. Lie still; it passes in a few hours.';
    return ports.idle?.() === false ? 'Finish what you are doing first.' : ports.worldWorkBlocked?.() || '';
}
/** Settle one act: `act(v, plan)` returns {v, say, minutes?}. The plan and the Village are saved together or not at all. */
export function settle(act) {
    const why = blocked(); if (why) throw Error(why);
    let plan = ports.plan(0); const v = bring(live, situation(plan)), out = act(v, plan);
    // Something that takes minutes is done first and then lived through; it may not move goods as well, since those sit in this plan.
    if (out.minutes) plan = ports.plan(out.minutes);
    plan.village = out.v;
    ports.commit(plan);
    return out.say ?? '';
}
export const stand = (v, spot) => v.engine.world.holders.player.place === spot ? v : change(v, T => T.step('player', spot), 'walk');

export function douse(v, id) {
    const {world} = applyEffect(v.engine.rules, v.engine.world, {verb: 'add', object: 'film', amount: 60, target: {shape: 'holder', id}, by: 'player'}, 'player');
    return withEngine(v, {...v.engine, world});
}

// ---- Dunstan's shelf ----
// The bread on the trader's shelf is the bread in his larder. Prices are his own too: what he asks his neighbours, moved
// by the player's haggling and standing. Stale bread goes for half.

const SHELF = {'Stale bread': {good: 'bread', half: true}, 'Fresh bread': {good: 'bread'}, Flour: {good: 'flour', only: 'sell'}, 'Courtyard grain': {good: 'grain', only: 'sell'}};
const asks = (v, good) => stateOf(v, 'h.dunstan').sells[good];
const pays = (v, good) => stateOf(v, 'h.dunstan').buys[good] ?? stateOf(v, 'h.pennicks').buys[good];
export const dunstan = {
    owns: id => !!live && Object.hasOwn(SHELF, id),
    /** Loaves on the shelf by kind, or null for goods he only buys. */
    count: id => { const row = SHELF[id]; if (!live || row?.only !== undefined || !row) return null; const n = amountIn(live, 'dunstan', 'bread'), stale = Math.min(live.stale, n); return row.half ? stale : n - stale; },
    unit: (id, side, {haggle = 1, terms = {buy: 1, sell: 1}} = {}) => {
        const row = SHELF[id]; if (!live || !row) return null;
        const share = row.half ? .5 : 1;
        if (side === 'buy') return Math.max(1, Math.ceil(asks(live, row.good) * share * (.9 + .1 * haggle) * terms.buy - 1e-9));
        return Math.max(1, Math.floor(row.good === 'bread' ? asks(live, 'bread') * share * .7 * terms.sell : pays(live, row.good) * Math.min(1, terms.sell)));
    },
    purse: () => live ? amountIn(live, 'dunstan', 'coin') : null,
    note: id => {
        if (!live || id !== 'Fresh bread' && id !== 'Stale bread') return null;
        const H = stateOf(live, 'h.dunstan'), n = dunstan.count(id), c = H.sells.bread, usual = H.fair ?? c, flour = amountIn(live, 'dunstan', 'flour');
        const reasons = [n ? `${n} on the shelf.` : id === 'Fresh bread' ? 'None baked yet today.' : 'None left over from yesterday.'];
        if (id === 'Fresh bread') reasons.push(c > usual ? `He put bread up from ${usual} coins to ${c}.` : c < usual ? `He brought bread down from ${usual} coins to ${c}.` : '',
            flour < H.loaf ? 'He has no flour to bake with.' : '');
        return {goodId: id, mood: c > usual ? 'dear' : c < usual ? 'cheap' : 'steady', stock: n, reasons: reasons.filter(Boolean)};
    }};
bindShelf('villageTrader', dunstan);

/** A trade at Dunstan's counter, already priced by trade.js. Bread, flour and grain move in the Village, for his own coin. */
function trade(plan, quote, paid) {
    if (quote.vendorId !== 'villageTrader' || !live || !quote.village) return;
    const idOf = key => JSON.parse(key).id, rows = side => quote[side].map(r => ({id: idOf(r.item_key), n: r.count})).filter(r => SHELF[r.id]);
    const bought = rows('buy'), sold = rows('sell');
    if (!bought.length && !sold.length) return;
    let v = bring(live, situation(plan));
    for (const r of bought) if (dunstan.count(r.id) < r.n) throw Error('Dunstan no longer has that many. Look at the shelf again.');
    // A coupon comes off the whole basket; his own bread bears its share.
    const coin = quote.buyValue ? Math.floor(quote.village.buy * paid / quote.buyValue) : 0, purse = amountIn(v, 'dunstan', 'coin') + coin;
    if (quote.village.sell > purse) throw Error(`Dunstan turns out his purse. He has ${purse} coins for bread, flour and grain today.`);
    const stale = rs => rs.filter(r => SHELF[r.id].half).reduce((n, r) => n + r.n, 0);
    v = change(v, T => {
        if (coin) T.make('dunstan', 'coin', coin, 'your purse');
        for (const r of bought) T.use('dunstan', 'bread', r.n, 'your pack');
        for (const r of sold) T.make('dunstan', SHELF[r.id].good, r.n, 'your pack');
        if (quote.village.sell) T.use('dunstan', 'coin', quote.village.sell, 'your purse');
        T.wake('dunstan', T.clock + 1);
    });
    if (bought.length) v = mark(v, {k: 'bought', key: 'dunstan:bread', n: bought.reduce((n, r) => n + r.n, 0), left: amountIn(v, 'dunstan', 'bread')});
    plan.village = {...v, stale: clamp(live.stale - stale(bought) + stale(sold), 0, amountIn(v, 'dunstan', 'bread'))};
}

/** A hired hand's harvest: what is past the wage, the seed and Mira's table goes from the pack into the barn, in the hand's own save.
 *  A standing sell order keeps the grain where it can sell it. Nobody is told; quiet farming stays quiet. */
onFarmFlow((plan, flow) => {
    if (!live || kept || flow.crop !== 'grain' || !flow.cameIn || !plan.gameplay || Number.isInteger(hireOf(PLOT_JOB)?.sellAbove)) return;
    const n = Math.min(flow.cameIn, carried(plan, 'grain') - Math.max(SELL_DIALS.suggestedAbove.value, farmSupplyKeep(plan.state)));
    if (n > 0) plan.village = bringIn(plan.village ?? bring(live, situation(plan)), plan, 'grain', n);
});

/** Loaves a story may hand out: what a house holds past today's supper. */
export const spareBread = house => live ? Math.max(0, amountIn(live, house, 'bread') - stateOf(live, `h.${house}`).mouths) : null;

// ---- registration ----

/** Banked time stops for a door or a fire that was not there when it began. */
export function villageCalls() {
    return callsNow(live).filter(c => c.fire || !live.away).map(c => ({key: `village.${c.key}`, why: c.fire ? 'Something in the Village is on fire.' : 'Somebody is at your door.'}));
}
let announce = () => {};
export const onCall = fn => { announce = fn; };
/** The player is woken for a door or a fire; anything else can wait for morning. */
export const rouse = () => { if (ports?.sleeping?.()) globalThis.end_sleeping?.(); };
function tick() {
    if (unsaid) { ports?.logMessage?.(unsaid, 'notification'); unsaid = ''; }
    if (!calls.length) return;
    const now = calls; calls = [];
    announce(now);
}

registerDomain({id: 'living_village', initialState: () => null,
    save: () => kept ?? (live ? sliceOf(live) : aside ?? undefined),
    // Nothing about this slice may refuse a whole life: load() sorts a bad one out.
    validate: () => {},
    load, stage, tick,
    projection: what => what === 'larders' ? {pennicks: spareBread('pennicks'), dunstan: spareBread('dunstan')} : live,
    commands: {trade}});
