// Matter (v.matter): what water, heat, rot, fire and force do to anything, read from what it is
// made of and how much of it there is. Four things act (heat, water, rot, force). Matter reaches
// other matter only by giving off one of them, so there are no rules for pairs of materials.
//
// THE ACTS MATTER UNDERSTANDS. Call applyEffect(rules, world, {verb, object, amount, target, by}, cause).
// verb is add or remove unless the row says otherwise. Matter answers in the same minute and then
// goes on working over the hours. Inside a pack's law, publish reachOp(...) instead; it lands a minute later.
//
//   object         unit and sensible amounts                         what it reaches
//   heat:surface   heat units. 40 lights kindling or a log pile, 250   the skin: dries the outside first, lights it if it can
//                  a heavy door, 15 cracks a glass, 30 an empty jar   burn, scorches a body, cracks brittle things
//   heat:through   heat units. 50 warms a few loaves, 80 a sack of 20, all of it evenly: boils out the water before it can burn;
//                  1500 dries that sack from damp, 3000 sets it alight never cracks anything. remove = cold; it can put a fire out
//   film           percent of the outside wet. 30 puts a flame out,   the outside. Porous things then drink it, small ones faster
//                  100 is drenched
//   humidity       percent soaked. 10 a dry sack, 25 damp, 50 sodden, all the way through. On stone, iron, clay, glass it only
//                  60 a healthy plant or body, 90 drowning            beads outside
//   force          blow. 15 cracks glass, 35 a jar, 80 dents           the whole thing; powders and heaps shrug it off;
//                  wood, 110 iron; double shatters brittle things     a body shrugs off 5 and loses half the rest
//   growth         percent toward ripe. 20 a nudge, 80 a rush         living rooted things; every point drinks from the plant
//   residue:mould  0 clean, 8 spots, 30 spoiled, 100 gone             perishable or living things
//   residue:salt   10 slows rot to a third, 20 to a fifth, both hurt what lives (any residue named in settings.residues works)
//   residue:oil    10 or more makes a porous thing shed water and light 80 degrees sooner (the target must carry it)
//   stock:water, stock:oil   units in a vessel (properties.holds is its size); verb move pours between vessels
//   temperature    degrees, whatever the size; a sudden jump can crack brittle things. Prefer heat
//   condition      percent sound: add mends, remove wears
//   property:sealed, property:contained_by, property:burning   verb transform, value: shut or open, put in or take out, snuff
//
// Lasting work: verb alter, {field: id, kind: 'matter.flow', params: {object, perHour}, until} on a thing or a place
// (a place means everything in it). Wards: verb block, {params: {verb, object}, until}; a ward on temperature, film,
// humidity, condition, growth or residue:mould also stops the slow, natural version.
// Targets: {shape: 'holder', id} one thing (or its container, by id), {shape: 'present', place} everything there.
// A place takes heat:through (400 heat warms a plain room ten degrees), temperature and humidity.
// film, humidity, growth, temperature and residues are shares, so 30 is 30 of a loaf or of a barn. Scale the
// cost or reach of such an act by weigh(holder). heat and force already meet more resistance in bigger things.
// Goods: move stock with applyEffect's move or with pourOp(from, to, good, n, place), never two bare adds, and damp, rot, salt
// and warmth go along by weight. Arms, chests and purses remember how each good was and hand it on the same.
// An act that is stopped publishes 'matter.held' {holder, material, law, act}; whyHeld(detail) says it in a sentence.
//
// Playable over real: people drink and keep warm for themselves and step back from fires; what they carry does not rot;
// natural rain never drowns a plant in open ground; ash and rotted food both feed a bed.
import {FORCE_QUANTITY} from '../force_effects.js';
import {GOODS, KINDS, PACKS, PROPERTIES as P, QUANTITIES} from './vocabulary.js';

export const MATTER = PACKS.matter;
const HOUR = 60, DAYS = 1440, M = 1_000_000; // amounts are worked in millionths, saved as whole units and a remainder
const q = (id, unit, min, max, keyed = false) => Object.freeze({id, unit, min, max, keyed});
const flag = id => Object.freeze({id, type: 'flag'}), label = id => Object.freeze({id, type: 'label'});
const level = (id, min, max) => Object.freeze({id, type: 'level', min, max});

/** Amounts only matter needs. `film` is water lying on the outside; `humidity` is water all the way through. */
export const MATTER_QUANTITIES = Object.freeze({
    film: q('film', 'percent', 0, 100),
    growth: q('growth', 'percent', 0, 100),
    heat: q('heat', 'heat unit', -1_000_000, 1_000_000, true), // heat:surface, heat:through; spent at once
    force: FORCE_QUANTITY,                                      // spent at once
});
export const MATTER_PROPERTIES = Object.freeze({
    bulk: level('bulk', 0, 1_000_000),       // weight of the thing itself, in goods units, beside any stock it holds
    brittle: level('brittle', 0, 100),       // 0 bends or dents, 90 is glass
    loose: flag('loose'),                    // powders and heaps: a blow does nothing much
    sealed: flag('sealed'),                  // shut: no air, rain or damp in or out
    holds: level('holds', 0, 1_000_000),     // most liquid a vessel takes
    burning: flag('burning'),
    burns_for: level('burns_for', 1, 1_000_000), // minutes a small dry piece lasts
    keeps: level('keeps', 1, 10_000),        // 100 rots like bread, 300 three times slower
    rooted: flag('rooted'), regrows: flag('regrows'),
    hale: level('hale', 1, 1_000_000),       // vitality at full health
    yields: label('yields'), yield_amount: level('yield_amount', 0, 1_000_000), grows_days: level('grows_days', 1, 10_000),
    spot: label('spot'),                     // things sharing a spot stand together
    open_air: flag('open_air'), dark: flag('dark'),
    airy: level('airy', 0, 1000),            // 100 is a plain room, 300 a windy loft
    room: level('room', 1, 1_000_000),       // how much air there is to warm or dampen
    rest_temperature: level('rest_temperature', -273, 10_000), rest_humidity: level('rest_humidity', 0, 100),
});
export const LOOK = 'matter.look'; // somebody is looking closely now: settle this place up to the minute (lookOp)
export const POUR = 'matter.pour'; // a request to move goods, made with pourOp
export const HELD = 'matter.held'; // an act that a law stopped

// ---------- materials ----------
// A row is only property values and a few words. `water` is what it holds when fresh.
const row = (words, props, water = 0) => Object.freeze({words: Object.freeze(words), props: Object.freeze(props), water});
const burns = (ignites_at, burns_for) => ({flammable: true, ignites_at, burns_for});
export const MATERIALS = Object.freeze({
    grain: row({name: 'grain', damp: 'sticks together', wet: 'has swollen and clings in lumps', dry: 'runs loose'},
        {porous: true, perishable: true, loose: true, keeps: 150, ...burns(280, 90)}, 10),
    flour: row({name: 'flour', damp: 'clumps', wet: 'has turned to paste', dry: 'sifts loose'},
        {porous: true, perishable: true, loose: true, keeps: 120, ...burns(300, 60)}, 10),
    bread: row({name: 'bread', damp: 'is soft', wet: 'has gone to sop', dry: 'is hard enough to knock on'},
        {porous: true, perishable: true, hardness: 5, keeps: 100, ...burns(260, 60)}, 35),
    meat: row({name: 'meat', damp: 'is moist', wet: 'drips', dry: 'has gone dark and leathery'},
        {porous: true, perishable: true, hardness: 10, keeps: 60}, 60),
    herb: row({name: 'cut herb', damp: 'is limp', wet: 'is sodden', dry: 'crumbles at a touch'},
        {porous: true, perishable: true, loose: true, keeps: 110, ...burns(220, 10)}, 45),
    straw: row({name: 'straw', damp: 'bends instead of snapping', wet: 'lies in a sodden mat', dry: 'rustles'},
        {porous: true, perishable: true, loose: true, keeps: 300, ...burns(220, 10)}, 10),
    wood: row({name: 'wood', damp: 'is dark with damp', wet: 'is swollen and heavy', dry: 'is dry and pale'},
        {porous: true, perishable: true, hardness: 60, keeps: 3000, ...burns(260, 240)}, 12),
    cloth: row({name: 'cloth', damp: 'is damp', wet: 'hangs heavy with water', dry: 'is dry and light'},
        {porous: true, perishable: true, hardness: 20, keeps: 800, ...burns(230, 20)}, 8),
    hide: row({name: 'hide', damp: 'is supple', wet: 'is slick and heavy', dry: 'is stiff as a board'},
        {porous: true, perishable: true, hardness: 40, keeps: 120, ...burns(320, 60)}, 45),
    soil: row({name: 'soil', damp: 'is dark and crumbly', wet: 'is mud', dry: 'is pale dust'}, {porous: true, loose: true}, 45),
    ash: row({name: 'ash', damp: 'cakes', wet: 'is grey slurry', dry: 'drifts'}, {porous: true, loose: true}),
    plant: row({name: 'plant', damp: 'stands firm', wet: 'stands in waterlogged ground', dry: 'droops'},
        {alive: true, rooted: true, hale: 100, hardness: 10, keeps: 150, grows_days: 12, ...burns(240, 15)}, 60),
    body: row({name: 'body', damp: 'is well', wet: 'is soaked', dry: 'is parched'}, {alive: true, hale: 100, hardness: 15}, 60),
    stone: row({name: 'stone'}, {hardness: 95, brittle: 20}),
    iron: row({name: 'iron'}, {hardness: 90}),
    clay: row({name: 'clay'}, {hardness: 30, brittle: 60}),
    glass: row({name: 'glass'}, {hardness: 15, brittle: 90}),
    water: row({name: 'water'}, {loose: true}),
    oil: row({name: 'oil'}, {loose: true, ...burns(210, 45)}),
});
// What a trace of something does: how much it slows rot, and what it costs a living thing a day.
const RESIDUES = Object.freeze({salt: {keeps: 20, harms: 100}, smoke: {keeps: 8, harms: 0}});
const EXTRA_GOODS = ['straw', 'hide', 'meat', 'oil', 'water', 'ash', 'compost'];

export function createMatterPack({goods = [], residues = {}, sky = 'sky', airAt = null} = {}) {
    // `residues`: {name: {keeps, harms}} adds traces. `airAt(minute)` gives open-air warmth when a world has weather.
    const traces = Object.entries({...RESIDUES, ...residues}).map(([name, r]) => ({name: `residue:${name}`, keeps: r.keeps ?? 0, harms: r.harms ?? 0}));
    const stocks = [...new Set([...GOODS, ...EXTRA_GOODS, ...goods])].filter(g => g !== 'coin').map(g => ({good: g, name: `stock:${g}`, is: MATERIALS[g]?.props ?? {}}));
    const act = {id: MATTER, traces, stocks, sky, airAt};
    const isPlace = h => h.kind === 'place';
    const changed = ['effect.add', 'effect.remove', 'effect.move', 'effect.transform', 'effect.alter', 'effect.end', 'effect.block', 'law.lapsed', LOOK];
    return {
        id: MATTER, revision: 0,
        quantities: [QUANTITIES.temperature, QUANTITIES.humidity, QUANTITIES.condition, QUANTITIES.vitality, QUANTITIES.stock,
            QUANTITIES.residue, QUANTITIES.rain, QUANTITIES.daylight, ...Object.values(MATTER_QUANTITIES)],
        properties: [P.alive, P.material, P.flammable, P.ignites_at, P.hardness, P.porous, P.perishable, P.contained_by, ...Object.values(MATTER_PROPERTIES)],
        reads: ['rain', 'daylight'],
        writes: ['temperature', 'humidity', 'film', 'condition', 'vitality', 'growth', 'heat', 'force', 'stock', 'residue',
            'alive', 'material', 'flammable', 'porous', 'perishable', 'contained_by', 'sealed', 'burning', 'rooted'],
        publishes: [KINDS.soaked, KINDS.spoiled, KINDS.caught_fire, KINDS.smoke, KINDS.noise_made, KINDS.body_down, HELD, POUR, LOOK],
        hears: [KINDS.water_poured, KINDS.heat_released, KINDS.blow_landed],
        laws: [{
            // One law per place settles everything standing in it, so a full store costs one visit.
            id: 'settle', appliesTo: isPlace,
            horizon: (view, id) => { const raw = view.state(id); return raw === null ? Infinity : Math.max(1, (placeSlice(raw, view.clock)?.due ?? 0) - view.clock); },
            decide: (view, id) => settle(act, view, id, false),
        }],
        reactors: [{
            // Goods carry their damp, rot and warmth with them, whether moved by applyEffect or by pourOp.
            id: 'mix', on: ['effect.move'], appliesTo: isPlace,
            react: (view, id, {detail}) => /^stock:/.test(detail?.object ?? '') && detail.amount > 0 ? mingle(act, view, detail.target, detail.to, detail.object, detail.amount, true) : [],
        }, {
            id: 'pour', on: [POUR], appliesTo: isPlace,
            react: (view, id, {detail}) => pour(act, view, id, detail ?? {}),
        }, {
            // An act from outside is answered in the same minute, so a caller sees what came of it.
            id: 'answer', on: changed, appliesTo: isPlace,
            react: (view, id, {kind, detail}) => settle(act, view, id, kind === LOOK || /alter|end|transform|block/.test(kind) || detail?.kind === 'block' || urgent(view, detail)),
        }, {
            // Packs cannot call applyEffect. They publish these with {target, amount, reach} instead.
            id: 'taken', on: [KINDS.water_poured, KINDS.heat_released, KINDS.blow_landed], appliesTo: isPlace,
            react: (view, id, {kind, detail}) => {
                const {target, amount, reach} = detail ?? {};
                const name = kind === KINDS.blow_landed ? 'force' : kind === KINDS.heat_released ? `heat:${reach === 'surface' ? 'surface' : 'through'}`
                    : reach === 'through' ? 'humidity' : 'film';
                if (!Number.isSafeInteger(amount) || !amount || view.placeOf(target) !== id || !view.has(target, name)) return [];
                const now = view.state(id);
                return [{op: 'add', holder: target, quantity: name, amount}, ...(now ? [{op: 'state', holder: id, value: {...now, due: view.clock + 1}}] : [])];
            },
        }],
    };
}

// ---------- settling one place ----------

const clamp = (n, lo, hi) => n < lo ? lo : n > hi ? hi : n;
const near = (from, to, dt, tau) => from + (to - from) * dt / (dt + tau); // eases toward `to`; plain arithmetic, same everywhere
const SEEN = ['temperature', 'humidity', 'film', 'condition', 'growth', 'stock:water', 'stock:oil'];
const WATCHED = ['temperature', 'humidity', 'film', 'stock:water']; // what others may change without saying so
// Heat and force are spent as they land, and some amounts are read only when an act names them.
const urgent = (view, d) => /^(heat|force)/.test(d?.object ?? '') ? view.has(d.target, d.object) && view.amount(d.target, d.object) !== 0 : /^(property|growth|condition|residue|stock|vitality)/.test(d?.object ?? '');
const isMatter = (view, id) => view.has(id, 'temperature') && view.has(id, 'condition');

function skyOf(act, view, place) {
    const at = view.has(place, 'daylight') || view.has(place, 'rain') ? place : view.property(place, 'open_air') && view.holder(act.sky) ? act.sky : null;
    return {rain: at && view.has(at, 'rain') ? view.amount(at, 'rain') : 0, day: at && view.has(at, 'daylight') ? view.amount(at, 'daylight') : null};
}
// Everything whose change must wake the place, as one string. Equal strings mean nothing has been touched.
function signature(act, view, place, ids) {
    const s = skyOf(act, view, place);
    let out = `${view.has(place, 'temperature') ? view.amount(place, 'temperature') : ''},${view.has(place, 'humidity') ? view.amount(place, 'humidity') : ''},${s.rain},${s.day ?? ''}`;
    for (const id of ids) {
        out += `;${id}=`;
        for (const name of SEEN) out += view.has(id, name) ? `${view.amount(id, name)},` : ',';
        for (const name of ['heat:surface', 'heat:through', 'force']) if (view.has(id, name) && view.amount(id, name)) out += '!';
    }
    return out;
}

const warmth = t => t <= 0 ? 5 : t < 20 ? 5 + t * 5 - t / 4 : t < 60 ? 100 + (t - 20) * 7 : 380; // how fast water leaves, in percent of a mild day
const rotWarmth = t => t <= 0 ? 0 : t < 20 ? t * t / 400 : t < 35 ? 1 + (t - 20) / 15 : t < 55 ? 2 - (t - 35) / 10 : 0;
const rotWater = w => w <= 18 ? 0 : Math.min(2, (w - 18) / 16);
export const airWater = rh => rh <= 40 ? 5 : 5 + (rh - 40) / 2.4; // the damp a thing settles at in air: 10 in a plain room, 30 in fog
const wantsWater = w => w < 15 ? 0 : w < 40 ? (w - 15) / 25 : w <= 85 ? 1 : Math.max(0, (97 - w) / 12);

// The same check as one number, for the many looks that find nothing new. `peek` reads (id, amount name) or null.
const mix = (h, n) => Math.imul(h ^ n, 16777619) ^ h >>> 13;
const spell = id => { let h = 7; for (let i = 0; i < id.length; i++) h = mix(h, id.charCodeAt(i)); return h; };
const spelled = new Map(), codeOf = id => { let c = spelled.get(id); if (c === undefined) { if (spelled.size > 5000) spelled.clear(); spelled.set(id, c = spell(id)); } return c; };
function digest(peek, place, s, ids) {
    let h = mix(mix(mix(mix(7, peek(place, 'temperature')), peek(place, 'humidity')), s.rain), s.day ?? 9);
    for (const id of ids) { h = mix(h, codeOf(id)); for (const name of WATCHED) h = mix(h, peek(id, name)); }
    return h;
}
const glance = (act, view, place, all) => digest((id, name) => view.has(id, name) ? view.amount(id, name) : 0, place, skyOf(act, view, place), all.filter(id => isMatter(view, id)));

// A save can come back torn or from another build. What can't be read is left out, and the place settles afresh.
const isNum = x => Number.isFinite(x), dict = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
function placeSlice(raw, clock) {
    const s = dict(raw); if (!Number.isSafeInteger(s.at) || !Number.isSafeInteger(s.due) || s.at > clock) return null;
    const {flows, rest, rem, sig, ...more} = s, good = Object.entries(dict(flows)).filter(([, f]) => f && Number.isSafeInteger(f.at) && isNum(f.perHour) && typeof f.object === 'string');
    return {...more, sig: typeof sig === 'string' ? sig : '', ...(Array.isArray(rest) && rest.length === 2 && rest.every(isNum) ? {rest} : {}),
        ...(rem ? {rem: Object.fromEntries(Object.entries(dict(rem)).filter(([, n]) => isNum(n)))} : {}), ...(good.length ? {flows: Object.fromEntries(good)} : {})};
}
function thingSlice(raw) {
    const s = {...dict(raw)};
    if (s.r) s.r = Object.fromEntries(Object.entries(dict(s.r)).filter(([, n]) => Number.isSafeInteger(n) && n >= 0 && n < M));
    for (const k of ['owe', 'rate', 'size']) if (k in s && !isNum(s[k])) delete s[k];
    return s;
}

function settle(act, view, place, force) {
    const all = view.present(place), saved = placeSlice(view.state(place), view.clock), clock = view.clock;
    if (!all.length && !view.has(place, 'temperature')) return [];
    const mark = glance(act, view, place, all);
    if (!force && saved && clock < saved.due && mark === saved.mark) return [];
    const ids = all.filter(id => isMatter(view, id));
    if (!ids.length && !view.has(place, 'temperature')) return [];
    const sig = signature(act, view, place, ids);

    const last = saved?.at ?? clock, dt = clock - last, ops = [];
    const was = new Map((saved?.sig ?? '').split(';').slice(1).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
    const wasAir = (saved?.sig ?? '').split(';')[0].split(',');
    const now = new Map(sig.split(';').slice(1).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
    // The hours just gone had the sky that was there then, not the one that has just come.
    const sky = saved ? {rain: Number(wasAir[2]), day: wasAir[3] === '' ? null : Number(wasAir[3])} : skyOf(act, view, place), next = skyOf(act, view, place);
    const p = view.properties(place), air = loadAir(act, view, place, p, saved, wasAir);
    const publish = (kind, detail) => ops.push({op: 'publish', kind, place, detail});

    // Things are read containers first, then by id.
    const things = new Map();
    for (const id of ids) things.set(id, load(act, view, id, was.get(id), now.get(id), dt, saved));
    // What left keeps the slow minutes it had been standing here.
    if (dt) for (const id of was.keys()) if (!things.has(id) && view.holder(id)) {
        const s = thingSlice(view.state(id));
        ops.push({op: 'state', holder: id, value: {...s, owe: (s.owe ?? 0) + dt}});
    }
    for (const t of things.values()) {
        const box = t.p.contained_by && things.get(t.p.contained_by);
        t.box = box && box !== t ? box : null;
        t.spot = t.p.contained_by ?? t.p.spot ?? '';
    }
    const depth = (t, n = 0) => t.box && n < 6 ? depth(t.box, n + 1) : n;
    const list = [...things.values()].map(t => ({t, d: depth(t)})).sort((a, b) => a.d - b.d).map(x => x.t); // stable: ids stay sorted
    const world = {act, view, place, clock, air, sky, next, list, publish, p, wet: 0, warm: 0};

    const flows = sustained(world, saved?.flows ?? {}, things);
    for (const t of list) takeActs(world, t);
    for (const t of list) if (t.dt) { heatAndWater(world, t); }
    burn(world);
    for (const t of list) { live(world, t); rot(world, t); }
    for (const t of list) tip(world, t);
    settleAir(world, dt);

    const due = schedule(world, flows);
    for (const t of list) store(world, t, ops);
    storeAir(world, ops);
    // The signature the world will have once these ops land.
    let after = `${air.had.t ? Math.floor(air.t) : ''},${air.had.rh ? Math.floor(air.rh) : ''},${next.rain},${next.day ?? ''}`;
    for (const id of ids) after += `;${id}=${SEEN.map(name => `${things.get(id).whole(name)},`).join('')}`;
    const settled = (id, name) => id !== place ? things.get(id).whole(name) || 0 : name === 'temperature' && air.had.t ? Math.floor(air.t) : name === 'humidity' && air.had.rh ? Math.floor(air.rh) : 0;
    const markAfter = digest(settled, place, next, ids);
    ops.unshift({op: 'state', holder: place, value: {at: clock, due, mark: markAfter, sig: after, rest: air.rest, ...(Object.keys(air.rem).length ? {rem: air.rem} : {}), ...(Object.keys(flows).length ? {flows} : {})}});
    return ops;
}

function loadAir(act, view, place, p, saved, was) {
    const has = {t: view.has(place, 'temperature'), rh: view.has(place, 'humidity')};
    const t0 = has.t ? view.amount(place, 'temperature') : 15, rh0 = has.rh ? view.amount(place, 'humidity') : 60;
    const rest = saved?.rest ?? [t0, rh0];
    // A room just warmed was not warm for the hours before it. They are settled on the old air, then the change lands.
    const jump = [has.t && was[0] ? t0 - Number(was[0]) : 0, has.rh && was[1] ? rh0 - Number(was[1]) : 0];
    const heat = ['heat:through', 'heat:surface'].map(n => view.has(place, n) ? view.amount(place, n) : 0);
    return {had: has, t0, rh0, t: t0 - jump[0] + (saved?.rem?.t ?? 0) / M, rh: rh0 - jump[1] + (saved?.rem?.rh ?? 0) / M,
        jump, rest, rem: {}, spent: heat, heat: heat[0] + heat[1],
        restT: p.open_air && act.airAt ? act.airAt(view.clock) : p.rest_temperature ?? rest[0], restRh: p.rest_humidity ?? rest[1],
        room: p.open_air ? 100_000 : p.room ?? 400, moving: p.airy ?? (p.open_air ? 200 : 100)};
}

function load(act, view, id, was, now, dt, saved) {
    const p = view.properties(id), s = thingSlice(view.state(id)), r = s.r ?? {}, v = {}, start = {};
    // Amounts are read when a law first asks, so a thing at rest costs little.
    const none = new Set(), has = name => {
        if (name in v) return true;
        if (none.has(name)) return false;
        if (!view.has(id, name)) { none.add(name); return false; }
        start[name] = view.amount(id, name); v[name] = start[name] + (r[name] ?? 0) / M;
        return true;
    };
    const same = was !== undefined && was === now, seen = was?.split(',');
    const slow = (was === undefined ? 0 : dt) + (s.owe ?? 0);
    return {id, p, s: {...s, owe: same ? 0 : slow}, saved: s, v, start, causes: {}, set: {}, said: {},
        dt: same ? dt : 0, slow: same ? slow : 0,         // a thing just touched starts its hours afresh and is owed the slow ones
        jump: seen && seen[0] !== '' ? view.amount(id, 'temperature') - Number(seen[0]) : 0,
        grew: seen && seen[4] && view.has(id, 'growth') ? view.amount(id, 'growth') - Number(seen[4]) : 0,
        has, get: name => has(name) ? v[name] : 0,
        prop(name, value) { this.set[name] = value; this.p[name] = value; },
        put(name, value, cause) { if (has(name) && value !== v[name]) { v[name] = value; this.causes[name] = cause; } },
        whole(name) { return has(name) ? wholeOf(v[name]) : ''; }};
}
/** What heat has to move: weight, the water soaked into it, and the water standing in it. */
export const heatLoad = (weight, humidity, water) => weight * (1 + humidity / 50) + 2 * water;
const wholeOf = x => Math.floor(Math.round(x * M) / M);
/** At the end of their strength: a person under a tenth of their health is down. They are not dead; they come round in hours. */
export const isDown = (vitality, hale = 100) => vitality < hale / 10;
/** What heat on the skin and a blow cost a person there and then, in vitality. Matter charges it, and a spell can warn of it. */
export function bodyHarm({temperature = 37, film = 0, heft}, {skin = 0, force = 0}) {
    const d = Math.max(0, skin * 100 / heft), face = temperature + d - 2 * Math.min(film, d / 2);
    return (skin > 0 ? Math.max(0, face - 60) / 8 : 0) + Math.max(0, force - 5) / 2; // a nudge does nothing but annoy
}
/** What a chill costs a person by the time they are warm again. */
export function chillHarm(temperature) {
    let c = temperature, lost = 0;
    while (c < 32) { c = near(c, 37, 15, 60); lost += Math.max(0, 32 - c) / 4; }
    return lost;
}
const alive = t => t.p.alive === true, mover = t => alive(t) && !t.p.rooted;
const massOf = (act, t) => { let m = t.p.bulk ?? 0; for (const {name} of act.stocks) m += t.get(name); return Math.max(1, m); };
const heft = (act, t) => heatLoad(massOf(act, t), t.get('humidity'), t.get('stock:water'));
const fuelOf = (act, t) => {
    let n = t.p.flammable ? (t.p.bulk ?? 0) * t.get('condition') / 100 : 0;
    for (const s of act.stocks) if (s.is.flammable) n += t.get(s.name);
    return n;
};
const soaksIn = t => t.p.porous === true && t.get('residue:oil') < 10;
const cracked = t => (t.p.brittle ?? 0) >= 30 && t.get('condition') < 50;
const shut = t => !!t.box && (t.box.p.sealed === true || t.box.get('stock:water') > 0 || t.box.shut);

// A spell or brew that keeps working is a law field {kind: 'matter.flow', params: {object, perHour}} on a thing or place.
function sustained(world, before, things) {
    const {view, clock, place} = world, fields = {};
    const add = f => { fields[f.id] = {at: clock, until: f.until ?? null, scope: f.scope, object: f.params.object, perHour: f.params.perHour}; };
    for (const f of view.lawFields(place, 'matter.flow')) add(f);
    for (const id of things.keys()) for (const f of view.lawFields(id, 'matter.flow')) if (f.scope === id) add(f);
    for (const f of Object.values(before)) {
        const minutes = Math.min(clock, f.until ?? clock) - f.at;
        if (minutes <= 0) continue;
        for (const t of things.values()) if (f.scope === t.id || f.scope === place || f.scope === 'world') {
            if (t.has(f.object)) t.put(f.object, t.v[f.object] + f.perHour * minutes / HOUR, 'spell');
            if (f.object === 'growth') t.grew += f.perHour * minutes / HOUR;
        }
    }
    return fields;
}

const held = (world, t, law, act) => { if (!t.said[law]) { t.said[law] = true; world.publish(HELD, {holder: t.id, material: t.p.material ?? null, law, act}); } };

/** Water on or in something too hot to be wet turns to steam and takes the heat with it. */
function boil(world, t) {
    if (alive(t)) return;
    const over = () => t.get('temperature') - 100;
    if (over() > 0 && t.get('film') > 0) {
        const n = Math.min(t.get('film'), over() / 2);
        t.put('film', t.get('film') - n, 'heat'); t.put('temperature', t.get('temperature') - 2 * n, 'water');
        t.chill = Math.max(t.chill ?? 0, 6 * n); // cold on hot is far harder on a pot than hot on cold
        world.wet += n / 10;
    }
    if (over() > 0 && t.get('humidity') > 0 && t.p.burning !== true) {
        const n = Math.min(t.get('humidity'), over() / 10);
        t.put('humidity', t.get('humidity') - n, 'heat'); t.put('temperature', t.get('temperature') - 10 * n, 'water');
        world.wet += n * massOf(world.act, t) / 100;
    }
    if (over() > 0 && t.get('stock:water') >= 1) {
        const h = heft(world.act, t), n = Math.min(t.get('stock:water'), over() * h / 1500);
        t.put('stock:water', t.get('stock:water') - n, 'boiled'); t.put('temperature', t.get('temperature') - n * 1500 / h, 'water');
        world.wet += n;
    }
}

const kindles = (t, extra) => (t.p.ignites_at ?? 250) - (t.get('residue:oil') >= 10 ? 80 : 0) + extra;
function light(world, t, at, asked = false) {
    const say = law => { if (asked) held(world, t, law, 'heat'); return false; };
    if (t.p.burning || fuelOf(world.act, t) < 0.01) return false;
    if (at < kindles(t, 0)) return false;
    if (at < kindles(t, t.get('humidity') * 6) || t.get('film') >= 20 || t.get('humidity') > 45) return say('water');
    if (shut(t)) return say('air');
    if (world.sky.rain && world.next.rain && world.p.open_air && !t.box) return say('water');
    t.prop('burning', true);
    stoke(world, t);
    world.publish(KINDS.caught_fire, {holder: t.id, material: t.p.material ?? null});
    world.publish(KINDS.smoke, {holder: t.id, how: 'caught'});
    return true;
}
function stoke(world, t) {
    const fuel = Math.max(0.01, fuelOf(world.act, t));
    t.s.rate = Math.max(1, Math.round(fuel * M / ((t.p.burns_for ?? 60) * (1 + fuel / 40))));
    t.s.size = Math.max(1, Math.ceil(fuel)); // a blaze stays as big as what was lit until the fuel is gone
    t.put('temperature', Math.max(600, t.get('temperature')), 'fire');
}
function quench(world, t, law) {
    t.prop('burning', false); delete t.s.rate; delete t.s.size;
    t.put('temperature', Math.min(t.get('temperature'), 90), law);
    world.publish(KINDS.smoke, {holder: t.id, how: 'out', law});
}

function strike(world, t, amount, tolerance, act) {
    const c = t.get('condition');
    if (amount >= 2 * tolerance) t.put('condition', 0, act);
    else if (amount >= tolerance) t.put('condition', Math.max(1, Math.min(c - 30, 40)), act);
    else return false;
    world.publish(KINDS.noise_made, {holder: t.id, material: t.p.material ?? null, how: t.get('condition') <= 0 ? 'broke' : 'cracked', law: act});
    return true;
}

/** What was done to a thing since the last look: heat, water, force and forced growth. */
function takeActs(world, t) {
    const {act} = world, skin = t.get('heat:surface'), deep = t.get('heat:through');
    if (!alive(t) && !t.p.porous && t.get('humidity') > 0) { // nothing soaks into iron; it runs off the outside
        t.put('film', Math.min(100, t.get('film') + t.get('humidity')), 'water'); t.put('humidity', 0, 'water');
        held(world, t, 'surface', 'water');
    }
    if (deep) { t.put('temperature', Math.max(-60, t.get('temperature') + deep * 10 / heft(act, t)), 'heat'); t.put('heat:through', 0, 'heat'); }
    let shock = !deep && !skin && !t.p.burning ? Math.abs(t.jump) : 0;
    if (skin) {
        t.put('heat:surface', 0, 'heat');
        let d = skin * 100 / heft(act, t); // only the outer tenth of it warms
        if (d > 0) {
            const scald = mover(t) ? bodyHarm({temperature: t.get('temperature'), film: t.get('film'), heft: heft(act, t)}, {skin}) : 0;
            const dried = Math.min(t.get('film'), d / 2);
            t.put('film', t.get('film') - dried, 'heat'); d -= 2 * dried; world.wet += dried / 10;
            const face = t.get('temperature') + d;
            if (scald) t.put('vitality', Math.max(0, t.get('vitality') - scald), 'heat');
            else if (!light(world, t, face, true) && t.p.porous && !alive(t) && face > 60)
                t.put('humidity', t.get('humidity') * (1 - Math.min(10, (face - 60) / 20) / 100), 'heat');
        }
        shock = Math.max(shock, Math.abs(d));
        if (!t.p.burning) t.put('temperature', Math.max(-60, t.get('temperature') + d / 10), 'heat');
    }
    if (t.p.burning && !t.s.rate) stoke(world, t);
    if (!t.p.burning && t.s.rate) { delete t.s.rate; delete t.s.size; t.put('temperature', Math.min(t.get('temperature'), 90), 'snuffed'); }
    if (t.p.burning && t.get('temperature') < 150) quench(world, t, 'cold');
    else if (t.p.burning && (t.get('film') >= 30 || t.get('humidity') > 60)) quench(world, t, 'water');
    else if (t.p.burning && shut(t)) quench(world, t, 'air');
    if (!t.p.burning) { boil(world, t); light(world, t, t.get('temperature'), !!(deep || skin || t.jump)); }
    shock = Math.max(shock, t.chill ?? 0);
    if ((t.p.brittle ?? 0) > 0 && t.get('condition') > 0) {
        const bears = 30_000 / t.p.brittle * Math.max(20, t.get('condition')) / 100;
        if (shock && !strike(world, t, shock, bears, 'heat') && (skin || t.jump)) held(world, t, 'toughness', 'heat');
    }
    const blow = t.get('force');
    if (blow) {
        t.put('force', 0, 'force');
        const strength = Math.max(1, (t.p.hardness ?? 0) * Math.max(20, t.get('condition')) / 100);
        if (alive(t)) t.put('vitality', Math.max(0, t.get('vitality') - (mover(t) ? bodyHarm({heft: 1}, {force: blow}) : blow / 2)), 'force');
        else if (t.p.loose) held(world, t, 'loose', 'force');
        else if ((t.p.brittle ?? 0) >= 30) { if (!strike(world, t, blow, strength, 'force')) held(world, t, 'toughness', 'force'); }
        else if (blow <= strength) held(world, t, 'toughness', 'force');
        else {
            t.put('condition', Math.max(0, t.get('condition') - (blow - strength) / 2), 'force');
            world.publish(KINDS.noise_made, {holder: t.id, material: t.p.material ?? null, how: t.get('condition') <= 0 ? 'broke' : 'struck', law: 'force'});
        }
    }
    if (t.grew > 0 && alive(t) && parched(world, t)) { t.put('growth', t.get('growth') - t.grew, 'growth'); held(world, t, 'barred', 'growth'); }
    else if (t.grew > 0 && alive(t)) { // growing is drinking: hurried growth takes its water at once
        const need = t.grew * 0.6, had = Math.max(0, t.get('humidity') - 5);
        t.put('humidity', t.get('humidity') - Math.min(need, had), 'growth');
        if (need > had) { t.put('vitality', Math.max(0, t.get('vitality') - (need - had) * 2), 'thirst'); held(world, t, 'thirst', 'growth'); }
    } else if (t.grew > 0) { t.put('growth', t.get('growth') - t.grew, 'growth'); held(world, t, 'life', 'growth'); }
}

/** Warmth and damp move between a thing, what holds it, and the air or rain. */
function heatAndWater(world, t) {
    const {act, air, sky} = world, dt = t.dt, box = t.box, open = !box && world.p.open_air === true, rain = open && sky.rain > 0;
    const m = massOf(act, t), about = box ? box.get('temperature') : air.t;
    if (mover(t)) { // people and animals keep warm and drink for themselves
        t.put('temperature', near(t.get('temperature'), 37, dt, 60), 'body');
        t.put('humidity', near(t.get('humidity'), 60, dt, 120), 'drank');
        t.put('film', rain ? Math.min(100, t.get('film') + dt) : Math.max(0, t.get('film') - dt / 2), 'water');
        return;
    }
    if (!t.p.burning) {
        const before = t.get('temperature'), works = !alive(t) && t.p.perishable ? activity(world, t) : 0;
        // Rot gives off heat. A small sack loses it; the middle of a great damp heap does not.
        t.put('temperature', near(before, about + Math.min(2, works) * Math.min(15, m / 20), dt, 10 + heft(act, t) * 3), 'heat');
        if (!box && before > air.t + 15) world.warm += (before - t.get('temperature')) * heft(act, t) / 10;
    }
    const steeped = box && box.get('stock:water') > 0;
    if (rain) t.put('film', Math.min(100, t.get('film') + 3 * dt), 'rain');
    if (steeped) t.put('film', 100, 'water');
    if (rain && t.has('stock:water') && t.p.holds && !t.p.sealed) t.put('stock:water', Math.max(t.get('stock:water'), Math.min(t.p.holds, t.get('stock:water') + dt / HOUR)), 'rain');
    // Dry air, warmth and wind carry water off; a lid stops them.
    const damp = airOf(world, t), wind = box ? (box.p.sealed ? 0 : 30) : air.moving;
    const pull = rain || steeped || t.p.sealed && !t.p.porous ? 0 : (100 - damp) * warmth(t.get('temperature')) * wind / 400_000; // 1 on a mild day indoors
    if (alive(t)) {
        if (rain) t.put('humidity', Math.max(t.get('humidity'), Math.min(85, t.get('humidity') + dt / 10)), 'rain');
        const drunk = 0.35 * (0.3 + pull) * (sky.day === 0 ? 0.3 : 1) * dt / HOUR;
        t.put('humidity', Math.max(0, t.get('humidity') - drunk - (box ? 0 : Math.max(0, t.get('humidity') - 85) * dt / (dt + 1440))), 'grown');
        t.put('film', Math.max(0, t.get('film') - pull * dt / 2), 'dried');
        if (box) sip(act, t, box, dt, 600, 'soil');
        return;
    }
    let left = pull * dt;
    if (soaksIn(t)) {
        const into = 20 + m * 4;
        if (rain || steeped) t.put('humidity', near(t.get('humidity'), 100, dt, into), rain ? 'rain' : 'water');
        else if (t.get('film') > 0) {
            const sunk = t.get('film') * dt / (dt + into / 4);
            t.put('film', t.get('film') - sunk, 'soaked'); t.put('humidity', Math.min(100, t.get('humidity') + sunk * 10 / (10 + m)), 'soaked');
        }
    }
    const off = Math.min(t.get('film'), left / 2);
    if (off > 0) { t.put('film', t.get('film') - off, 'dried'); left -= off * 2; world.wet += box ? 0 : off / 10; }
    if (t.p.porous && !rain && !steeped) {
        const rest = airWater(damp), w = t.get('humidity');
        if (w > rest && left > 0) {
            t.put('humidity', near(w, rest, left, 900 + m * 120), 'dried');
            if (!box) world.wet += (w - t.get('humidity')) * m / 100;
        } else if (w < rest && !(t.p.sealed && !t.p.porous)) t.put('humidity', near(w, rest, dt, 1440 + m * 60), 'air');
    }
    if (box && soaksIn(t) && box.p.porous) sip(act, t, box, dt, 40 + m * 8, 'soaked');
}
function sip(act, t, box, dt, tau, cause) { // from whatever wetter porous thing it stands in
    const gap = box.get('humidity') - t.get('humidity');
    if (gap <= 0 || !box.p.porous) return;
    const gain = Math.min(gap * dt / (dt + tau), gap), cost = gain * massOf(act, t) / massOf(act, box);
    t.put('humidity', t.get('humidity') + gain, cause);
    box.put('humidity', Math.max(0, box.get('humidity') - cost), 'drawn');
}
function airOf(world, t) { // inside a box the air is as damp as the dampest thing shut in with it
    if (!t.box) return world.air.rh;
    let most = 0;
    for (const x of world.list) if (x.box === t.box && x.p.porous) most = Math.max(most, x.get('humidity'));
    const inside = Math.min(100, 40 + most * 1.2);
    return t.box.p.sealed ? inside : (inside + world.air.rh) / 2;
}

/** Fire eats its fuel, heats what stands by it, and dies of water, want of air or want of fuel. */
function burn(world) {
    const {act, list, air} = world, fires = list.filter(t => t.p.burning);
    for (const b of fires) {
        if (!b.dt) continue;
        const fuel = fuelOf(act, b), rate = b.s.rate ?? M / 100, minutes = Math.min(b.dt, fuel * M / rate);
        const eaten = minutes * rate / M;
        for (const n of list) if (n !== b && !n.p.burning && !mover(n) && n.dt) {
            const share = exposure(act, b, n);
            if (!share) continue;
            const t = Math.min(minutes, n.dt);
            const was = n.get('temperature'), to = near(was, 15 + 800 * share, t, 5 + heft(act, n) / 4);
            if (to > was) n.put('temperature', to, 'fire');
            if (alive(n) && n.get('temperature') > 60) n.put('humidity', Math.max(0, n.get('humidity') - t / 4), 'fire');
            boil(world, n); light(world, n, n.get('temperature'));
        }
        // Smoke hangs in a small room, clings to what is kept there and slows its rot.
        if (!world.p.open_air) for (const n of list) if (n.p.perishable && !n.box && n !== b) {
            if (!n.has('residue:smoke')) n.v['residue:smoke'] = 0;
            n.put('residue:smoke', Math.min(50, n.get('residue:smoke') + eaten * 100 / air.room), 'smoke');
        }
        let left = eaten;
        for (const s of act.stocks) if (s.is.flammable && left > 0 && b.get(s.name) > 0) {
            const n = Math.min(left, b.get(s.name)); b.put(s.name, b.get(s.name) - n < 1e-6 ? 0 : b.get(s.name) - n, 'fire'); left -= n;
        }
        if (left > 0 && b.p.bulk) b.put('condition', Math.max(0, b.get('condition') - left * 100 / b.p.bulk), 'fire');
        if (!b.has('stock:ash')) b.v['stock:ash'] = 0;
        b.put('stock:ash', b.get('stock:ash') + eaten / 10, 'fire');
        world.warm += eaten * 60; b.put('temperature', Math.max(b.get('temperature'), 600), 'fire'); b.put('film', Math.max(0, b.get('film') - minutes), 'fire');
        if (b.get('film') >= 30) quench(world, b, 'water');
        else if (fuel - eaten < 0.01) {
            b.prop('burning', false); delete b.s.rate; delete b.s.size;
            if (alive(b)) b.put('vitality', 0, 'fire');
            if (b.p.flammable) {
                b.put('condition', 0, 'fire'); b.put('humidity', 0, 'fire');
                for (const [name, value] of Object.entries({material: 'ash', flammable: false, perishable: false, porous: true})) b.prop(name, value);
            }
            world.publish(KINDS.smoke, {holder: b.id, how: 'burned out', law: 'fuel'});
        }
    }
}
/** How much of a fire's heat reaches a thing, 0 to 1: more from a big fire, less into a big thing, a third across the room. */
function exposure(act, b, n) {
    const together = b.box === n || n.box === b || b.spot === n.spot;
    if (!together) {
        if (b.box && !b.box.p.flammable) return 0;    // a fire in a stone hearth stays there
        if (n.box && !n.box.p.flammable) return 0;    // and an iron chest keeps it out
    }
    const f = b.s.size ?? fuelOf(act, b), share = f / (f + massOf(act, n) / 3 + 2);
    return together ? share : share / 3;
}

const activity = (world, t) => { // how fast mould works here, 1 on damp bread on a mild day
    let guard = 1;
    for (const r of world.act.traces) if (r.keeps && t.has(r.name)) guard += t.get(r.name) * r.keeps / 100;
    return rotWater(t.get('humidity') + (t.get('film') > 0 && soaksIn(t) ? 8 : 0)) * rotWarmth(t.get('temperature')) * 100 / (t.p.keeps ?? 100) / guard;
};
function rot(world, t) {
    if (!t.has('residue:mould') || !t.slow || t.p.burning) return;
    const well = alive(t) ? t.get('vitality') >= (t.p.hale ?? 100) / 2 : false;
    if (!t.p.perishable && !alive(t)) return;
    const had = t.get('residue:mould');
    if (mover(t)) return void t.put('residue:mould', Math.max(0, had - (well ? 0.3 : 0.15) * t.slow / HOUR), 'rot'); // a body fights it off; what it costs is in live()
    let mould = had;
    if (t.get('temperature') >= 55 || well) mould = Math.max(0, had - (well ? 0.3 : 6) * t.slow / HOUR);
    else {
        let beside = 0;
        for (const x of world.list) if (x !== t && x.has('residue:mould') && x.spot === t.spot) beside = Math.max(beside, x.start['residue:mould'] ?? 0);
        if (had < 100) mould = Math.min(100, had + activity(world, t) * (0.9 + 0.5 * had * (1 - had / 110) + beside * 0.06) * t.slow / DAYS);
    }
    t.put('residue:mould', mould, 'rot');
    if (mould <= had) return;
    if (alive(t)) return void t.put('vitality', Math.max(0, t.get('vitality') - mould / 5 * t.slow / DAYS), 'rot');
    t.put('condition', Math.max(0, t.get('condition') - (mould - had)), 'rot');
    if (mould <= 20) return;
    const from = Math.max(20, had), gone = (mould - from) / (100 - from);
    for (const s of world.act.stocks) if (s.is.perishable && t.get(s.name) > 0) {
        const n = mould >= 99.9 ? t.get(s.name) : t.get(s.name) * gone;
        t.put(s.name, t.get(s.name) - n, 'rot');
        if (!t.has('stock:compost')) t.v['stock:compost'] = 0;
        t.put('stock:compost', t.get('stock:compost') + n / 4, 'rot'); // what rots still feeds a bed
    }
}

/** Living things need water and warmth within limits. Planted ones grow in the light toward a crop. */
function live(world, t) {
    if (!alive(t)) return;
    // The hours just gone count under the ward that stood then, so note it for the next look only after they are settled.
    const barred = t.s.barred === 1, bar = t.p.rooted && t.has('growth') && parched(world, t);
    if (bar && !barred) { t.s.barred = 1; if (t.get('growth') < 100) held(world, t, 'barred', 'growth'); } else if (!bar) delete t.s.barred;
    if (!t.slow) return;
    const dt = t.slow, hale = t.p.hale ?? 100, w = t.get('humidity'), c = t.get('temperature');
    let perDay = 0;
    if (t.p.rooted) perDay += w < 15 ? (15 - w) * 2 : w > 92 ? 20 : 0;
    perDay += c > 45 ? (c - 45) * 24 : t.p.rooted ? c < -4 ? 30 : 0 : c < 32 ? (32 - c) * 24 : 0;
    const cause = c > 45 ? 'heat' : c < (t.p.rooted ? -4 : 32) ? 'cold' : w < 15 ? 'thirst' : w > 92 ? 'drowned' : 'residue';
    let ails = 0; // traces and sickness: healing goes on underneath them, and wins when they are slight
    for (const r of world.act.traces) if (t.get(r.name) > 0) {
        if (r.harms) ails += t.get(r.name) * r.harms / 100;
        if (!t.p.rooted) t.put(r.name, Math.max(0, t.get(r.name) - (2 + t.get(r.name) / 2) * dt / DAYS), 'shed'); // it wears off a body in a day or two
    }
    if (!t.p.rooted) ails += t.get('residue:mould') * 1.5;
    // Somebody who is down comes round in some five hours, and in half that with somebody by them.
    const low = !t.p.rooted && isDown(t.get('vitality'), hale), near = low && world.list.some(x => x !== t && mover(x) && !isDown(x.get('vitality'), x.p.hale));
    const heals = perDay === 0 && t.p.hale && (!t.p.rooted || w >= 25) ? low ? near ? 96 : 48 : 8 : 0, net = perDay + ails - heals;
    if (net > 0) t.put('vitality', Math.max(0, t.get('vitality') - net * hale / 100 * dt / DAYS), cause);
    else if (net < 0 && t.get('vitality') < hale) t.put('vitality', Math.min(hale, t.get('vitality') - net * hale / 100 * dt / DAYS), 'healed');
    if (!t.p.rooted || !t.has('growth') || t.get('vitality') <= 0 || t.get('growth') >= 100 || barred) return;
    const light = world.p.dark ? 0 : world.sky.day === null ? 1 : world.sky.day * 2;
    const fed = food(t) + (t.box ? food(t.box) : 0), warm = c <= 4 ? 0 : c < 18 ? (c - 4) / 14 : c <= 32 ? 1 : Math.max(0, (45 - c) / 13);
    t.put('growth', Math.min(100, t.get('growth') + 100 / (t.p.grows_days ?? 12) * light * (world.p.open_air ? 1 : 0.7) * warm * wantsWater(w) *
        t.get('vitality') / hale * (1 + Math.min(1, fed / 20) / 2) * dt / DAYS), 'growth');
}
const food = t => t.get('stock:ash') + t.get('stock:compost');

/** The moments worth noticing: soaked, spoiled, broken, leaking, ripe, dead. */
function tip(world, t) {
    const {act} = world, s = t.s;
    const once = (name, on, off, say) => { if (!s[name] && on) { s[name] = 1; say(); } else if (s[name] && off) delete s[name]; };
    const w = t.get('humidity'), mould = t.get('residue:mould');
    if (t.p.porous) once('wet', w >= 50, w < 35, () => world.publish(KINDS.soaked, {holder: t.id, material: t.p.material ?? null}));
    if (!alive(t)) once('off', mould >= 30, mould < 10, () => world.publish(KINDS.spoiled, {holder: t.id, material: t.p.material ?? null, how: 'mould', law: 'rot'}));
    // Water swells when it freezes. The crack does not leak until the thaw.
    once('ice', t.get('temperature') <= -3 && t.get('stock:water') >= (t.p.holds ?? 2) / 2, t.get('temperature') > 0, () => {
        if ((t.p.brittle ?? 0) >= 30 && t.get('condition') > 0) strike(world, t, 1, 1, 'cold');
    });
    if (t.get('condition') <= 0 && !alive(t)) {
        if (t.p.sealed) t.prop('sealed', false);
        for (const x of world.list) if (x.p.contained_by === t.id) x.prop('contained_by', null);
    }
    leak(world, t);
    if (!alive(t)) return;
    if (t.p.rooted && t.p.yields && t.has('growth')) {
        const name = `stock:${t.p.yields}`;
        if (t.get('growth') >= 100 && !s.ripe && t.get('vitality') > 0) {
            if (!t.has(name)) t.v[name] = 0;
            t.put(name, t.get(name) + Math.floor((t.p.yield_amount ?? 0) * t.get('vitality') / (t.p.hale ?? 100)), 'harvest');
            for (const x of [t, t.box]) if (x) for (const f of ['stock:ash', 'stock:compost']) if (x.get(f) > 0) x.put(f, 0, 'fed'); // the crop took it up
            s.ripe = 1;
        } else if (s.ripe && t.get(name) < 1) { // cut: it comes again, or leaves its straw
            delete s.ripe; t.put('growth', t.p.regrows ? 40 : 0, 'cut');
            if (!t.p.regrows) die(world, t, 'cut');
        }
    }
    const under = alive(t) && (t.p.rooted ? t.get('vitality') <= 0 : isDown(t.get('vitality'), t.p.hale));
    if (under && !s.down) {
        s.down = 1;
        if (t.p.rooted) die(world, t, t.causes.vitality ?? 'thirst'); else world.publish(KINDS.body_down, {holder: t.id, target: t.id, law: t.causes.vitality ?? 'force'});
    } else if (s.down && !under) delete s.down;
}
function die(world, t, why) {
    for (const [name, value] of Object.entries({alive: false, rooted: false, porous: true, perishable: true, flammable: true, material: t.p.material === 'ash' ? 'ash' : 'straw'})) t.prop(name, value);
    if (why !== 'cut') world.publish(KINDS.spoiled, {holder: t.id, material: t.p.material, how: 'withered', law: why});
}
/** A cracked or porous vessel loses its liquid onto whatever stands with it. */
function leak(world, t) {
    if (t.get('temperature') <= 0 || t.p.loose) return;
    const open = t.get('condition') <= 0, seeps = open || cracked(t) || t.p.porous && !t.get('residue:oil');
    for (const [name, onto] of [['stock:water', 'film'], ['stock:oil', 'residue:oil']]) {
        const has = wholeOf(t.get(name));
        if (!seeps || has < 1 || !t.p.holds) continue;
        const out = open ? has : Math.min(has, Math.floor(Math.max(1, t.p.holds / 6) * t.dt / HOUR));
        if (!out) continue;
        t.put(name, t.get(name) - out, 'leaked');
        const under = world.list.filter(x => x !== t && !mover(x) && (t.box ? x.box === t.box || x === t.box : !x.box && x.spot === t.spot));
        for (const x of under) {
            const pts = out / under.length * 100 / (10 + massOf(world.act, x));
            if (onto === 'residue:oil') { if (!x.has(onto)) x.v[onto] = 0; x.put(onto, Math.min(100, x.get(onto) + pts), 'leaked'); }
            else if (soaksIn(x) || alive(x)) x.put('humidity', Math.min(100, x.get('humidity') + pts), 'leaked');
            else x.put('film', Math.min(100, x.get('film') + pts), 'leaked');
        }
        if (!under.length) world.wet += out;
    }
}

function settleAir(world, dt) {
    const {air, p} = world, open = p.open_air === true, slow = open ? 10 : 9000 / Math.max(10, air.moving);
    air.t = clamp(near(air.t + world.warm * 10 / air.room, air.restT, dt, slow) + air.jump[0] + air.heat * 10 / air.room, -60, 1000);
    air.rh = clamp(near(air.rh + world.wet * 100 / air.room, air.restRh, dt, slow * 4) + air.jump[1], 0, 100);
}

// ---------- when to look again ----------
function schedule(world, flows) {
    const {act, list, air, clock, next, p, view} = world;
    let step = DAYS;
    const within = n => { step = Math.min(step, n); };
    let soon = Infinity;
    if (air.had.t && Math.abs(air.t - air.restT) > 1.5) within(60);
    for (const f of Object.values(flows)) { within(60); if (f.until !== null) soon = Math.min(soon, f.until - clock); }
    if (p.open_air && act.airAt) within(360);
    for (const t of list) {
        const warm = t.get('temperature'), w = t.get('humidity');
        if (t.p.burning) {
            const left = Math.ceil(fuelOf(act, t) * M / (t.s.rate ?? M / 100));
            soon = Math.min(soon, Math.max(1, left));
            const spreads = t.get('film') > 0 || next.rain && p.open_air || list.some(n => n !== t && !n.p.burning && !mover(n) &&
                fuelOf(act, n) > 0 && 15 + 800 * exposure(act, t, n) > kindles(n, 0));
            within(spreads ? 5 : 60);
            continue;
        }
        if (mover(t)) { if (Math.abs(warm - 37) > 1 || t.get('film') > 0 || Math.abs(w - 60) > 2) within(120); if (Math.abs(warm - 37) > 5) within(15); if (t.p.hale && t.get('vitality') < t.p.hale) within(isDown(t.get('vitality'), t.p.hale) ? 60 : 720); if (t.get('residue:mould') > 0 || act.traces.some(r => t.get(r.name) > 0)) within(720); continue; }
        const gap = Math.abs(warm - (t.box ? t.box.get('temperature') : air.t));
        if (gap > 40) within(30); else if (gap > 4) within(120);
        if (alive(t)) { within(720); continue; }
        if (t.get('film') > 0 && t.p.porous && !(next.rain && p.open_air)) within(30);
        if (t.get('film') > 0 || next.rain && p.open_air && !t.box && w < 97) within(w < 70 ? 120 : 360);
        if (t.p.porous) {
            const off = w - airWater(airOf(world, t));
            if (off > 3 && !(t.box?.p.sealed)) within(off > 25 ? 120 : off > 8 ? 360 : 720);
            if (t.box?.p.porous && t.box.get('humidity') - w > 3) within(120);
        }
        if (t.p.perishable && t.get('residue:mould') < 100 && activity(world, t) > 0) within(720);
        if (t.p.holds && (t.get('stock:water') >= 1 || t.get('stock:oil') >= 1) && warm > 0 && (cracked(t) || t.p.porous)) within(60);
    }
    return Math.min(clock + soon, clock - clock % step + step);
}

// ---------- writing back ----------
const LIMITS = {temperature: [-273, 10_000], humidity: [0, 100], film: [0, 100], condition: [0, 100], growth: [0, 100]};
const sameRow = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => a[x] === b[x] || x === 'r' && b.r && sameRow(a.r, b.r)); };
const wardsOn = (view, id) => view.lawFields(id, 'block').filter(f => f.params.threshold === undefined);
const bars = (wards, verb, name) => wards.some(f => (f.params.verb === '*' || f.params.verb === verb) && [name, name.split(':')[0], '*'].includes(f.params.object));
const parched = (world, t) => bars(wardsOn(world.view, t.id), 'remove', 'humidity'); // its water may not leave it, even to feed it
function store(world, t, ops) {
    const {view} = world, r = {...t.s.r}, guards = wardsOn(view, t.id);
    for (const name of Object.keys(t.v)) {
        const [lo, hi] = LIMITS[name] ?? [name.startsWith('heat:') ? -1_000_000 : 0, 1_000_000_000];
        delete r[name];
        let micro = Math.round(clamp(t.v[name], lo, hi) * M);
        const start = t.start[name], n = Math.floor(micro / M);
        // A ward that stops an act on this amount stops the slow version of it too.
        const verb = n > (start ?? 0) ? 'add' : 'remove';
        if (n !== start && bars(guards, verb, name) && !/^(heat|force)/.test(name)) {
            t.v[name] = start ?? 0; continue;
        }
        if (start === undefined) {
            if (!micro) continue;
            ops.push({op: 'carry', holder: t.id, quantity: name});
            if (n) ops.push({op: 'add', holder: t.id, quantity: name, amount: n, source: `${MATTER}:${t.causes[name]}`});
        } else if (n !== start) ops.push({op: 'add', holder: t.id, quantity: name, amount: n - start, source: `${MATTER}:${t.causes[name] ?? 'settle'}`});
        if (micro - n * M) r[name] = micro - n * M;
    }
    for (const [property, value] of Object.entries(t.set)) ops.push({op: 'property', holder: t.id, property, value});
    const {r: old, owe, ...rest} = t.s, value = {...rest, ...(owe ? {owe} : {}), ...(Object.keys(r).length ? {r} : {})};
    if (!sameRow(value, t.saved)) ops.push({op: 'state', holder: t.id, value: Object.keys(value).length ? value : null});
}
function storeAir(world, ops) {
    const {air, place} = world;
    for (const [key, name, from] of [['t', 'temperature', air.t0], ['rh', 'humidity', air.rh0]]) {
        if (!air.had[key]) continue;
        const micro = Math.round(air[key] * M), n = Math.floor(micro / M);
        air[key] = micro / M;
        if (n !== from) ops.push({op: 'add', holder: place, quantity: name, amount: n - from, source: `${MATTER}:air`});
        if (micro - n * M) air.rem[key] = micro - n * M;
    }
    ['heat:through', 'heat:surface'].forEach((name, i) => { if (air.spent[i]) ops.push({op: 'add', holder: place, quantity: name, amount: -air.spent[i], source: `${MATTER}:heat`}); });
}

// ---------- moving goods ----------
const big = n => BigInt(n), LIQUID = new Set(['stock:water', 'stock:oil']);
const read = (view, id, name) => view.has(id, name) ? view.amount(id, name) : 0;
/** Someone's arms, a chest or a purse: goods in it stay as they were and do not soak into it. */
const carries = (view, id, p) => !isMatter(view, id) || p.alive === true || p.porous !== true;

function pour(act, view, place, {from, to, good, amount}) {
    const name = /^stock:/.test(good ?? '') ? good : `stock:${good}`;
    if (!view.holder(from) || !view.holder(to) || from === to || view.placeOf(from) !== place || !Number.isSafeInteger(amount) || amount < 1) return [];
    if (bars(wardsOn(view, from), 'move', name)) return [];
    const holds = LIQUID.has(name) ? view.property(to, 'holds') : null;
    const room = holds === null ? QUANTITIES.stock.max - read(view, to, name) : holds - read(view, to, 'stock:water') - read(view, to, 'stock:oil');
    const n = Math.min(amount, read(view, from, name), room);
    if (n < 1) return [];
    return [...mingle(act, view, from, to, name, n, false), ...(view.has(to, name) ? [] : [{op: 'carry', holder: to, quantity: name}]),
        {op: 'add', holder: from, quantity: name, amount: -n, source: `moved:${to}`}, {op: 'add', holder: to, quantity: name, amount: n, source: `moved:${from}`}];
}
/** The ops that blend n units from one holder into another by weight, in whole millionths. `landed`: the goods are already across. */
function mingle(act, view, from, to, name, n, landed) {
    if (name === 'stock:coin' || !view.holder(from) || !view.holder(to) || from === to) return [];
    const p = view.properties(from), d = view.properties(to), wet = LIQUID.has(name), held = !wet && carries(view, to, d);
    if (wet && (!isMatter(view, from) || !isMatter(view, to) || d.alive)) return [];
    const mine = view.state(from) ?? {}, theirs = view.state(to) ?? {}, kept = !wet && carries(view, from, p) ? mine.had?.[name] ?? null : undefined;
    if (kept === null) return []; // nothing is known of it, so it is taken as it looks
    const names = ['residue:mould', 'residue:oil', ...act.traces.map(t => t.name), ...(wet ? [] : ['humidity', 'film', 'condition'])];
    const micro = (id, s, q) => read(view, id, q) * M + (s.r?.[q] ?? 0), comes = q => kept ? kept[q] ?? (q === 'condition' ? 100 * M : 0) : micro(from, mine, q);
    const blend = (w, a, b) => w <= 0 ? b : Number((big(w) * big(a) + big(n) * big(b) + big(w + n) / 2n) / big(w + n));
    const there = read(view, to, name) - (landed ? n : 0);
    if (held) {
        const old = there > 0 ? theirs.had?.[name] ?? {} : {}, had = {...theirs.had}, now = {};
        for (const q of names) { const v = blend(there, old[q] ?? (q === 'condition' ? 100 * M : 0), comes(q)); if (v !== (q === 'condition' ? 100 * M : 0)) now[q] = v; }
        if (Object.keys(now).length) had[name] = now; else delete had[name];
        const {had: gone, ...rest} = theirs;
        const value = {...rest, ...(Object.keys(had).length ? {had} : {})};
        return Object.keys(value).length || gone ? [{op: 'state', holder: to, value: Object.keys(value).length ? value : null}] : [];
    }
    let weight = d.bulk ?? 0;
    for (const s of act.stocks) weight += read(view, to, s.name);
    if (landed) weight -= n;
    const wards = wardsOn(view, to), r = {...theirs.r}, ops = [];
    if (!kept && !d.burning) names.push('temperature');
    for (const q of names) {
        if (q === 'condition' && !(d.perishable && (kept || p.perishable))) continue; // rot travels; a crack does not
        const had = view.has(to, q), was = had ? micro(to, theirs, q) : 0, v = blend(weight, was, comes(q)), whole = Math.floor(v / M), start = had ? read(view, to, q) : 0;
        if (v === was || whole !== start && bars(wards, whole > start ? 'add' : 'remove', q)) continue;
        if (!had) ops.push({op: 'carry', holder: to, quantity: q});
        if (whole !== start) ops.push({op: 'add', holder: to, quantity: q, amount: whole - start, source: `${MATTER}:mixed`});
        delete r[q];
        if (v - whole * M) r[q] = v - whole * M;
    }
    const {r: old, ...rest} = theirs, value = {...rest, ...(Object.keys(r).length ? {r} : {})};
    return ops.length || old || value.r ? [...ops, {op: 'state', holder: to, value: Object.keys(value).length ? value : null}] : [];
}

// ---------- making things ----------

const freeze = Object.freeze;
const DIRECT = new Set(['temperature', 'humidity', 'film', 'condition', 'vitality', 'growth', 'force']);
/** Give an existing holder a body: the amounts and properties of a material, under whatever it already has. */
export function embody(holder, material) {
    const m = MATERIALS[material];
    if (!m) throw new Error(`Matter: no material ${material}.`);
    const living = m.props.alive === true, living_or_food = living || m.props.perishable;
    return {...holder,
        quantities: {temperature: material === 'body' ? 37 : 15, humidity: m.water, film: 0, condition: 100, force: 0, 'heat:surface': 0, 'heat:through': 0,
            ...(living_or_food ? {'residue:mould': 0, 'residue:salt': 0} : {}), ...(living ? {vitality: m.props.hale} : {}), ...(m.props.rooted ? {growth: 0} : {}), ...holder.quantities},
        properties: {material, ...m.props, ...holder.properties}};
}
/** A sack, a loaf, a tool, a plant or a vessel. `amounts` takes goods by name ({flour: 20}), water and oil a
 * vessel holds, any amount matter reads ({humidity: 60}), and `bulk` for the thing's own weight.
 * `more` = {in: container id, called: 'jar' (the word people use), tags, ...properties}. */
export function lot(id, material, amounts = {}, place, more = {}) {
    const {in: box, called, tags = [], ...properties} = more, quantities = {};
    if (box) properties.contained_by = box;
    for (const [name, amount] of Object.entries(amounts)) {
        if (name === 'bulk') properties.bulk = amount;
        else quantities[DIRECT.has(name) || name.includes(':') ? name : `stock:${name}`] = amount;
    }
    if (properties.holds && !('stock:water' in quantities) && !('stock:oil' in quantities)) quantities['stock:water'] = 0;
    return embody({id, kind: MATERIALS[material]?.props.alive ? 'body' : 'thing', place, tags, refs: called ? {called} : {}, quantities, properties}, material);
}
/** A place whose air matter can warm, dampen and dry. */
export const ground = (id, {temperature = 15, humidity = 60, tags = [], quantities = {}, ...properties} = {}) =>
    ({id, kind: 'place', tags, quantities: {temperature, humidity, 'heat:surface': 0, 'heat:through': 0, ...quantities}, properties});
/** How much of a thing there is, in goods units: its own bulk and what it holds. */
export const weigh = holder => Math.max(1, Object.entries(holder.quantities).reduce((n, [name, amount]) => /^stock:(?!coin$)/.test(name) ? n + amount : n, holder.properties.bulk ?? 0));
/** What a heat act meets in a thing: `heat:through` n warms it n * 10 / heavy(holder) degrees. */
export const heavy = holder => heatLoad(weigh(holder), holder.quantities.humidity ?? 0, holder.quantities['stock:water'] ?? 0);
export const lookOp = place => ({op: 'publish', kind: LOOK, place, detail: {}});
/** Move n units of a good between two holders, taking its damp, rot and warmth along. Publish it from a law, or pass it
 * to applyWorldOps. `place` is where `from` stands. It moves what there is and what fits, so read the stock afterwards. */
export const pourOp = (from, to, good, n, place) => ({op: 'publish', kind: POUR, place, detail: {from, to, good, amount: n}});
/** An op that heats, wets or strikes from inside another pack's law: {kind, target, amount, reach}. */
export const reachOp = (kind, place, target, amount, reach = 'through') => ({op: 'publish', kind, place, detail: {target, amount, reach}});

// ---------- saying what happened ----------

const HELD_LINES = freeze({
    water: n => `The water in the ${n} takes the heat first, and it only steams.`,
    air: n => `The ${n} chars at the edge and goes out for want of air.`,
    surface: n => `The water runs off the ${n} and stays on the outside.`,
    toughness: n => `The ${n} takes it and holds.`,
    loose: n => `The ${n} shifts under the blow and settles again.`,
    thirst: n => `The ${n} shoots up, finds too little water, and sags.`,
    barred: n => `The ${n} cannot draw on its own water, and it stops growing.`,
    life: n => `The ${n} has no life in it to grow.`,
});
/** Why an act did not do what was asked, from a `matter.held` effect's detail ({material, law}); `called` is the word people use for it. */
export const whyHeld = (detail, called) => HELD_LINES[detail?.law]?.(called ?? MATERIALS[detail.material]?.words.name ?? 'thing') ?? null;

const amountsOf = x => x?.quantities ?? x ?? {}, propsOf = (x, holder) => x?.properties ?? holder?.properties ?? {};
/** One plain sentence on what an onlooker would notice, or null when there is nothing to notice.
 * `before` and `after` are holders (or their quantities); `holder` supplies properties when they are bare amounts. */
export function describe(before, after, holder = after) {
    const a = amountsOf(before), b = amountsOf(after), was = propsOf(before, holder), is = propsOf(after, holder);
    const words = MATERIALS[was.material ?? is.material]?.words ?? {name: 'thing'}, name = after?.refs?.called ?? holder?.refs?.called ?? words.name;
    const A = q => a[q] ?? 0, B = q => b[q] ?? 0, up = (q, n) => A(q) < n && B(q) >= n, down = (q, n) => A(q) >= n && B(q) < n;
    const The = `The ${name}`, lively = is.alive === true;
    const still = x => /^(is|has) /.test(x) ? x.replace(/^(is|has) /, '$1 still ') : `still ${x}`;
    if (holder?.kind === 'place') return B('temperature') >= A('temperature') + 8 ? 'It is noticeably warmer in here.' : B('temperature') <= A('temperature') - 8 ? 'The warmth has gone out of the air.'
        : B('humidity') >= A('humidity') + 10 ? 'The air has turned close and damp.' : B('humidity') <= A('humidity') - 10 ? 'The air has dried out.' : null;
    const goods = x => Object.entries(x).filter(([k]) => /^stock:/.test(k) && !/:(ash|compost|water|oil|coin)$/.test(k)).reduce((n, [, v]) => n + v, 0);

    if (!was.burning && is.burning) return `${The} catches, and the flames climb.`;
    if (was.burning && !is.burning) {
        if (B('film') > 0 || B('humidity') > 60) return `The fire dies hissing, and the ${name} is left black and wet.`;
        if (is.material === 'ash' || goods(b) === 0) return `The fire burns itself out and leaves only ash.`;
        return `The fire on the ${name} chokes and goes out.`;
    }
    if (is.burning) return goods(b) < goods(a) || B('condition') < A('condition') ? `The ${name} is burning down.` : `The ${name} is on fire.`;
    if (was.alive && !is.alive) return was.yields && A('growth') >= 100 ? 'The crop is in, and only the stubble is left.'
        : B('humidity') < 15 ? `${The} has withered dry where it stood.` : B('humidity') > 85 ? `${The} has drowned at the root and gone slack.` : `${The} is dead on its stem.`;
    if (lively && !is.rooted && up('film', 40)) return 'They are wet to the skin.';
    if (lively && !is.rooted && 'vitality' in b && isDown(B('vitality'), is.hale) !== isDown(A('vitality'), is.hale)) return isDown(B('vitality'), is.hale) ? 'They are down, and not getting up again just yet.' : 'They are awake and sitting up.';
    if (lively && B('vitality') < A('vitality') - 4) {
        if (!is.rooted) return B('temperature') > 42 || A('temperature') > 42 ? 'They are burned, and it shows.' : 'They are hurt.';
        return B('temperature') > 45 ? 'The leaves have scorched and curled.' : B('humidity') < 20 ? 'The leaves hang limp and the soil has shrunk from the stem.'
            : B('humidity') > 90 ? 'The leaves are yellowing over standing water.' : B('residue:salt') > 0 ? 'The leaf edges have browned as if burned.' : 'The plant looks poorly.';
    }
    if (up('growth', 100)) return `${The} is ripe and ready to cut.`;
    if (lively && is.rooted && B('growth') >= A('growth') + 20) return `${The} has shot up since you last looked.`;
    if (lively && is.rooted && A('humidity') < 25 && B('humidity') >= 25) return 'The leaves have lifted again.';
    if (lively && B('vitality') > A('vitality') + 9) return is.rooted ? `${The} has put out fresh leaves.` : 'They are looking better.';
    if (lively && is.rooted && B('growth') > A('growth') + 3) return `${The} has grown a little.`;
    if (lively) return null;

    if (A('condition') > 0 && B('condition') <= 0 && B('residue:mould') < 60) return (is.brittle ?? 0) >= 30 ? `${The} is in pieces.` : `${The} is past using.`;
    if ((is.brittle ?? 0) >= 30 && B('condition') < 50 && A('condition') >= 50) return A('stock:water') + A('stock:oil') <= 0 ? `A crack runs down the ${name}.`
        : B('temperature') <= 0 ? `The ${name} has split, and only the ice is holding it shut.` : `A crack runs down the ${name}, and it is starting to weep.`;
    if (A('stock:water') > 0 && B('stock:water') <= 0) return (is.brittle ?? 0) >= 30 && B('condition') < 50 ? 'It has leaked itself empty.' : B('temperature') > 60 ? 'It has boiled dry.' : 'The water is gone.';
    if (is.holds && B('stock:water') < A('stock:water') && B('condition') < 50) return 'Water is creeping out through the crack.';
    if (is.holds && B('stock:water') > A('stock:water')) return 'There is more water in it than there was.';
    if (up('residue:mould', 95)) return `There is nothing left of the ${name} but rot.`;
    if (up('residue:mould', 30)) return `Mould has taken hold all through the ${name}.`;
    if (up('residue:mould', 8)) return `There are grey spots on the ${name}, and a sour smell.`;
    if (down('residue:mould', 8)) return `The mould on the ${name} has died back.`;
    if (up('residue:oil', 10)) return `${The} is slick with oil.`;
    if (B('temperature') >= 100 && A('temperature') < 100) return `${The} is too hot to touch.`;

    if (B('residue:mould') >= 95) return null;
    const dryOut = A('film') > 10 && B('film') <= 5;
    if (is.porous) {
        const w = A('humidity'), n = B('humidity');
        if (B('film') > 40 && n < 40) return A('film') > 40 ? null : `The outside of the ${name} is wet, but it has not gone deep yet.`;
        if (n >= 50 && w < 50) return `${The} ${words.wet}.`;
        if (n >= 25 && dryOut) return n >= 50 ? `The outside is dry, but underneath the ${name} ${words.wet}.` : `The outside is dry, but the middle ${still(words.damp)}.`;
        if (n >= 25 && n < 50 && w >= 50) return `${The} has given up most of its water, but it ${still(words.damp)}.`;
        if (n >= 25 && w < 25) return `${The} ${words.damp}.`;
        if (n < 25 && w >= 25) return `${The} ${words.dry} now.`;
        if (n < 8 && w >= 8) return `${The} is dry right through.`;
    } else {
        if (up('film', 10)) return `Water stands in beads on the ${name}.`;
        if (dryOut) return `${The} has dried off, with nothing soaked in.`;
    }
    if (down('temperature', 1)) return `There is frost on the ${name}.`;
    if (B('temperature') < 40 && A('temperature') >= 60) return `${The} has cooled enough to handle.`;
    if (B('temperature') >= 40 && A('temperature') < 35) return `${The} is warm to the hand.`;
    if (B('condition') < A('condition') - 9) return `${The} is showing wear.`;
    if (B('residue:smoke') >= 5 && A('residue:smoke') < 5) return `${The} smells of smoke.`;
    return null;
}
