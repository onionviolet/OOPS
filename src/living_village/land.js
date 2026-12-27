// The land (v.field): ground and weather that keep acting after the first morning. One record holder wakes three times a day,
// moves the weather on, and lets each row this place has (land_rows.js) say whether something has turned: a path under water,
// a wheel standing, a dry day at last. It acts only through amounts, paths and matter, and says what anybody could see.
// People answer with ways of their own (land_ways.js), in the manner of the place (land_manners.js). It never decides for them.
//
//   scene = withLand(createScene(...), land)     land = {sky, living, staple, water, rise, soil, short, fares, rows?, custom?}
//   createPeoplePack({land: landPort()}), createLandPack()
import {DAY, PACKS, QUANTITIES} from './vocabulary.js';
import {AIR, LOOKS, ORDER, START, nextSpell, slowly, wetSky} from './land_sky.js';
import {ROWS, goingOf, rowsFor} from './land_rows.js';
import {LAND_STEPS, LAND_WAYS, inLoft, landNow, SKIES, watered} from './land_ways.js';
import {MANNERS, MANNER_STEPS} from './land_manners.js';
import {HUNGER_STEPS, HUNGER_WAYS, USUAL} from './land_hunger.js';
import {CUSTOM_STEPS, CUSTOM_WAYS, customFor, shortOf, startCustom, useShort} from './land_custom.js';

export const LAND = PACKS.field, HOLDER = 'v.land', TURNED = 'land.turned';
const P = PACKS.people, OPEN = ['lane', 'field', 'woods', 'gate'], cap = s => s[0].toUpperCase() + s.slice(1), an = s => `${/^[aeiou]/.test(s) ? 'an' : 'a'} ${s}`;
const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
// What the wear of the land is counted in. Everything starts at nothing but the slow things.
const COUNTS = ['sky', 'damp', 'sun', 'rising', 'over', 'held', 'hands', 'snowed', 'dug', 'low', 'blows', 'roof', 'wreck', 'stones', 'slid', 'moved', 'boar', 'strayed', 'moored', 'strangers', 'ford', 'ripe', 'torn', 'sewn', 'shoal', 'slack', 'road', 'sits', 'locked'];
const TURNS = ['want', 'loft', 'rot', 'dry', 'rising', 'fell', 'held', 'over', 'down', 'snow', 'clear', 'deeper', 'low', 'mud', 'rain', 'gale', 'wreck', 'calm', 'slope', 'boar', 'more', 'strayed', 'sour', 'moored', 'runs', 'ford', 'signs', 'flat', 'torn', 'shoal', 'slack'];
const quantity = Object.freeze({id: 'land', unit: 'land', min: 0, max: 1_000_000_000, keyed: true});

const KITS = ['two shovels, a door and a pan', 'one good shovel and their hands', 'a coal scuttle and somebody’s oar', 'spades, a tray and a cradle board', 'everything in the place with a flat end', 'a plough blade on a rope', 'four spoons and a shovel', 'a barn door with a rope through it'], SPOILS = ['a chair, and a box of left shoes', 'a crate of clocks, all stopped', 'half a piano', 'forty yards of blue cloth', 'a door, with the key in it', 'a cask that turned out to be vinegar', 'a trunk with somebody’s letters in it'];
const BURNS = ['reeds', 'rope', 'wax', 'charcoal', 'wool'];
/** Puts the land into a scene: its record, the names it speaks in, and what it starts from. */
export function withLand(scene, land, {seed = 0, craft = null} = {}) {
    const at = id => scene.holders.find(h => h.id === id)?.state[P], S = at('v.scene'), nouns = S.nouns ?? {}, goods = {bread: ['loaf', 'loaves', 'bread'], flour: ['measure of flour', 'measures of flour', 'flour'], grain: ['measure of grain', 'measures of grain', 'grain'], wood: ['length of wood', 'lengths of wood', 'wood'], stool: ['stool', 'stools', 'stools'], cloth: ['bolt of cloth', 'bolts of cloth', 'cloth'], ...nouns.goods};
    const places = Object.fromEntries(scene.holders.filter(h => h.kind === 'place').map(h => [h.id, h.state[P]?.name ?? h.id])), houses = S.houses.filter(h => at(`h.${h}`).mouths), maker = houses.map(h => at(`h.${h}`)).find(h => h.makes), skill = maker?.works.find(w => w.gives?.stool)?.id ?? null, cart = S.houses.find(h => at(`h.${h}`).beyond);
    const loft = places.holding ? 'holding' : 'mill', dues = S.watch?.to ?? null, rows = land.rows ?? rowsFor(land, seed);
    const n = {spot: places.woods, shed: places.workshop, field: places.field, meet: places.lane, trader: cart ? at(`h.${cart}`).name : 'the cart', loft: places[loft].replace(/^the loft over /, ''), made: goods.stool[2], madeOne: an(goods.stool[0]), madeMany: goods.stool[1], raw: goods.wood[2], rawOne: an(goods.wood[0]), rawMany: goods.wood[1], mid: goods.flour[2], rawfoodMany: goods.grain[1], fuel: land.living === 'charcoal' ? 'charcoal' : land.soil === 'peat' || land.water === 'marsh' ? 'peat' : ['chestnut', 'acorn'].includes(land.staple) ? 'wood' : land.water === 'sea' ? 'driftwood' : 'sticks', comfortOne: an(goods.cloth[0])};
    const custom = land.custom === undefined ? customFor(land, seed) : land.custom, own = custom ? startCustom(custom, land, houses, seed) : {c: null, stock: {}}, EWES = ['four', 'five', 'six', 'seven', 'eight', 'nine', 'eleven', 'twelve', 'thirteen'];
    Object.assign(n, {lost: EWES[seed % 9], kit: KITS[(seed >>> 1) % KITS.length], thing: SPOILS[(seed >>> 3) % SPOILS.length], food: {bread: goods.bread, flour: goods.flour}});
    const facts = {salt: seed, c: own.c, living: land.living, staple: land.staple, around: land.water, sky: land.sky, skill, rows, custom, keeper: rows.includes('well') ? dues ?? at(`h.${houses[0]}`).members[0] : null, houses, burns: BURNS.includes(land.living), n, loft: {at: loft}, crew: null, gleaned: null, ...(craft ? {craft} : {})};
    const first = {kind: {wet: 'rain', dry: 'heat', cold: 'frost', windy: 'fair', mild: 'fair'}[land.sky], left: 3 + seed % 4};
    const quantities = Object.fromEntries([...COUNTS.map(k => [k, 0]), ...TURNS.flatMap(k => [[`n.${k}`, 0], [`t.${k}`, 0]]), ...houses.flatMap(h => [[`in.${h}`, 0], [`up.${h}`, 0], [`water.${h}`, 0], [`s.${h}`, 0]]), ...Object.entries(START)].map(([k, v]) => [`land:${k}`, v])); quantities['land:sky'] = ORDER.indexOf(first.kind);
    if (land.sky === 'mild') quantities['land:wet'] = 55;
    if (land.sky === 'dry') quantities['land:river'] = 24; if (land.sky === 'wet') { quantities['land:river'] = 48; quantities['land:wet'] = 48; }
    houses.forEach(h => { quantities[`land:s.${h}`] = own.stock[h] ?? 0; });
    const state = {next: LOOKS[0], spell: first, after: null, last: {}, homes: Object.fromEntries(houses.map(h => [h, {id: h, name: at(`h.${h}`).name, at: places[at(`h.${h}`).at], place: at(`h.${h}`).at, makes: !!at(`h.${h}`).makes}])), n, land: {...land, rows}, rows, salt: seed, c: own.c && {short: own.c.short, rich: own.c.rich}, ways: Object.fromEntries(scene.links.filter(l => ['woods', 'field'].includes(l.to) && l.from === 'lane').map(l => [l.to, l.id])), short: scene.links.filter(l => l.to === 'woods' && l.from !== 'lane').map(l => l.id)};
    return {...scene, holders: [...scene.holders, {id: HOLDER, kind: 'thing', place: 'lane', tags: ['v.land'], quantities, properties: {}, state: {[LAND]: state, [P]: facts}}]};
}

/** One look at the land. `G` is what a row may ask and do. */
function look(view, id) {
    const s = view.state(id), clock = view.clock, day = Math.floor(clock / DAY), mod = clock % DAY, at = mod < LOOKS[0] ? LOOKS.length - 1 : LOOKS.findLastIndex(t => t <= mod), ops = [], now = {}, before = k => view.has(id, `land:${k}`) ? view.amount(id, `land:${k}`) : 0, said = [];
    const get = k => now[k] ?? before(k), set = (k, n) => { now[k] = Math.max(0, n); };
    let turning = false; if (--s.spell.left < 0) { s.spell = s.after ?? nextSpell(s.land.sky, s.spell.kind, k => view.draw(['spell', clock, k])); s.after = null; }
    if (s.spell.left === 0) { s.after = nextSpell(s.land.sky, s.spell.kind, k => view.draw(['spell', clock, k])); turning = true; }
    const kind = s.spell.kind; set('sky', ORDER.indexOf(kind));
    for (const [k, n] of Object.entries(slowly(kind, Object.fromEntries(Object.keys(START).map(k => [k, before(k)]))))) set(k, n);
    const links = view.links(), way = (link, shut) => { const l = links.find(l => l.id === link); if (l && (l.state === 'closed') !== shut) ops.push({op: 'link_set', id: link, state: shut ? 'closed' : 'open'}); };
    const G = {view, kind, next: s.after?.kind ?? kind, turning, look: at, day, salt: s.salt ?? 0, land: s.land, n: s.n, q: get, was: before, set, cap, houses: Object.values(s.homes), last: k => s.last[k] ?? null, keep: (k, v) => { s.last[k] = v; }, since: k => clock - (s.last[`@${k}`] ?? clock), draw: (...k) => view.draw([...k, clock]),
        home: h => h.name.startsWith('the ') ? `${h.name.replace(/^the /, 'the ')}${/s$/.test(h.name) ? '’' : '’s'} house` : /’s people$/.test(h.name) ? `${h.name.slice(0, -7)} house` : `${h.name}${/s$/.test(h.name) ? '’' : '’s'} house`, names: hs => list(hs.map(h => h.name)),
        dryIn: h => get(`in.${h}`) > 0, upstairs: h => get(`up.${h}`) > 0, everyone: (k, n) => { for (const h of Object.keys(s.homes)) set(`${k}.${h}`, n); },
        shut: (to, on) => { way(s.ways[to], on); if (to === 'woods') for (const l of s.short) way(l, on); },
        chill: (h, on) => { const p = s.homes[h].place; if (view.has(p, 'temperature')) ops.push({op: 'set', holder: p, quantity: 'temperature', amount: on ? 1 : 14, source: on ? 'no fire' : 'a fire'}); },
        takes: take => ops.push({op: 'publish', kind: TURNED, place: 'lane', detail: {id: null, take: take.filter(t => t.percent)}}),
        // What cannot be told, because it has only just been, moves its amounts and is not news: nobody sets out over it a second time.
        turned: (key, say, short, {w = 6, take = [], stir = 1, again = say, or = say} = {}) => {
            const told = s.last[`~${key}`] ?? [], old = told.length && clock - told[0] > 34 * DAY, fresh = !told.length || old || told.length < 2 && clock - told.at(-1) > 8 * DAY;
            if (!fresh) { said.push({op: 'publish', kind: TURNED, place: 'lane', detail: {id: null, take}}); return false; }
            const n = before(`n.${key}`) + 1; set(`n.${key}`, n); set(`t.${key}`, clock); s.last[`@${key}`] = clock; if (key === 'signs') s.last['@ripe'] = clock; s.last[`~${key}`] = old ? [clock] : [...told, clock];
            said.push({op: 'publish', kind: TURNED, place: 'lane', detail: {id: `d.land.${key}.${n}`, say: told.length && !old ? again : ((s.salt ?? 0) >>> key.length) % 2 ? or : say, short, w, take, ...(stir ? {stir} : {})}}); return true;
        }};
    set('damp', wetSky(kind) || get('wet') > 80 ? before('damp') + 1 : 0);
    for (const r of s.rows) ROWS[r].look(G);
    useShort(G, s.c);
    // Matter gets the same weather: air out of doors, and rain on what stands in it.
    const [warm, damp] = AIR[kind];
    for (const p of OPEN) if (view.has(p, 'temperature')) for (const [quantity, amount, near] of [['temperature', warm, 6], ['humidity', damp, 12]]) { const gap = view.amount(p, quantity) - amount; if (gap > near || gap < -near) ops.push({op: 'set', holder: p, quantity, amount, source: 'the weather'}); }
    // And indoors: what stands in a house takes up the wet, slowly, unless it is somewhere dry, and matter's own laws do the rest.
    for (const h of G.houses) if (view.has(`h.${h.id}`, 'humidity')) {
        const was = view.amount(`h.${h.id}`, 'humidity'), open = s.land.rows.includes('gale') && get('roof') === G.houses.indexOf(h) + 1 && wetSky(kind), under = get('over') && !G.upstairs(h.id);
        const to = under ? Math.max(was, 56) : open ? Math.min(60, was + 14) : get('damp') >= 2 ? G.dryIn(h.id) ? was : Math.min(46, was + 5) : was > 14 ? Math.max(14, was - (kind === 'heat' || get('sun') ? 9 : 3)) : was;
        if (to !== was) ops.push({op: 'set', holder: `h.${h.id}`, quantity: 'humidity', amount: to, source: 'the weather'});
    }
    for (const [k, n] of Object.entries(now)) if (n !== before(k)) ops.push({op: 'set', holder: id, quantity: `land:${k}`, amount: n, source: 'the weather'});
    const later = LOOKS.find(t => t > mod); s.next = later === undefined ? (day + 1) * DAY + LOOKS[0] : day * DAY + later;
    return [{op: 'state', holder: id, value: s}, ...ops, ...said];
}

export function createLandPack() {
    const mine = h => h.id === HOLDER;
    return {id: LAND, revision: 0, quantities: [quantity, QUANTITIES.stock, QUANTITIES.temperature, QUANTITIES.humidity], reads: ['land', 'stock', 'temperature', 'humidity'], writes: ['land', 'temperature', 'humidity'], publishes: [TURNED],
        laws: [{id: 'weather', appliesTo: mine, horizon: (view, id) => Math.max(1, view.state(id).next - view.clock), decide: (view, id) => view.clock >= view.state(id).next ? look(view, id) : []}]};
}

/** What the people pack is lent, so that neither pack imports the other. */
export const landPort = () => ({ways: {...LAND_WAYS, ...CUSTOM_WAYS, ...HUNGER_WAYS}, steps: {...LAND_STEPS, ...CUSTOM_STEPS, ...HUNGER_STEPS, ...MANNER_STEPS}, manners: MANNERS,
    // Where a custom says how food is asked for, the everyday ways of getting it do not come to mind.
    instead: T => T.view.holder(HOLDER) && T.record('land').c ? USUAL : null,
    going(T, m, w) {
        if (!T.view.holder(HOLDER)) return w; const L = T.record('land'), all = goingOf(L, k => landNow(T, k), w, m.h, {loft: L.rows.includes('loft') && inLoft(T).includes(m.h), water: watered(T, m.h)}), half = shortOf(T, m.h) && (w.id === L.skill || w.tool) ? 50 : 100;
        const part = Math.floor(all * half / 100); return part >= 100 && part < 200 ? w : part <= 0 ? null : {...w, part, ...(w.most ? {most: Math.max(1, Math.floor(w.most * part / 100))} : {})};
    },
    shut: T => T.view.holder(HOLDER) ? landNow(T, 'road') > 0 : false});
export {CUSTOMS, SHORTS} from './land_custom.js';
export {SKIES, landNow, LOOKS};
/** The same scene with the weather taken out again. */
export const withoutLand = scene => ({...scene, holders: scene.holders.filter(h => h.id !== HOLDER)});
