// The stage's director. It takes the facts the game already holds (place, minute, weather, season, what
// you are doing, who is here, whom you fight) and plays them. It decides nothing: every blow it shows
// was already written in the fight log, and a scene it cannot place falls back to open country.
import {clamp, mix, mixColor, shade, noise, seeded, smooth} from './pixels.js';
import {paintPlace} from './places.js';
import './worlds.js';
import {dressed} from './clothes.js';
import {lifePicture, lifeLook, heroLook, dressOf, drawLife} from './lives.js';
import {drawRoomAir, drawGu, drawDeed, DEED_TIME} from './world_air.js';
import {relight, drawClouds, drawWater, drawWeather, drawFlicker, blend} from './light.js';
import {Sprite, person, beast, POSES, LOOKS, BEASTS, creatureOf, groundShadow, villagerLook} from './actors.js';

// ------------------------------------------------------------------ which picture
const at = (kind, options = {}) => ({kind, options});
const FRONTIER = {
    'Village': at('village'), 'Shack': at('room'), 'Eastern mill': at('field'), 'Eastern storehouse': at('room', {store: true}), 'Infested field': at('field'), 'Infested woods': at('forest'), 'Wild willow stand': at('willow'),
    'Nearby cave': at('cave', {wet: true}), 'Cave room': at('cave'), 'Cave depths': at('cave', {crystals: true}), 'Hidden tunnel': at('cave', {tight: true}), 'Pitch black tunnel': at('cave', {tight: true}), 'Mysterious gate': at('cave', {gate: true}), 'Writhing tunnel': at('cave', {tight: true, wet: true}), 'Mysterious depths': at('cave', {crystals: true}),
    'Forest road': at('forest', {path: true, dense: .7}), 'Forest': at('forest'), 'Deep forest': at('forest', {dense: 1.5}), 'Forest clearing': at('forest', {clearing: true}), 'Carya Canyon': at('mountain'), 'Forest den': at('cave', {tight: true}), "Bears' den": at('cave'), 'Forest lake': at('water'), 'Frogs': at('water'), 'Motherwood': at('forest', {giant: true}), 'Primeval forest': at('forest', {giant: true}), 'Bramble path': at('forest', {thorns: true, path: true}), 'Miasma meadow': at('swamp'),
    'Town outskirts': at('town', {poor: true}), 'Slums': at('town', {poor: true}), 'Town farms': at('field'), 'Gang hideout': at('room', {store: true}), 'Town square': at('town'), 'Gallows': at('town'), "Artisans' quarter": at('town'), 'Temple district': at('town'), 'Dungeon entrance': at('ruin'),
    'Mountain path': at('mountain'), 'Small flat area in mountains': at('mountain'), 'Mountain camp': at('mountain', {camp: true}), 'Gentle mountain slope': at('mountain'), 'Waterfall basin': at('water', {fall: true}), 'Swampland fields': at('swamp'), 'The swamplands': at('swamp'), 'Swampland tribe': at('swamp'), 'Longhouse': at('room'),
};
const WORDS = [
    [/sefirah|gr[ae]y fog/, at('fog')], [/\bdeck\b|\bship\b|\bboat\b|steamer|\bferry\b|aboard/, at('ship')], [/cemetery|graveyard|\bgraves?\b|burial/, at('grave')],
    [/ant nest|\bhive\b/, at('cave', {nest: true})], [/\bgate\b.*(sealed|mysterious)|mysterious gate/, at('cave', {gate: true})], [/dungeon|ruin|crypt|tomb|labyrinth|catacomb|vault/, at('ruin')], [/cave|cavern|tunnel|\bmine\b|grotto|\bden\b/, at('cave')], [/storehouse|warehouse|cellar|storeroom|hideout/, at('room', {store: true})],
    [/shack|house|home|\bflat\b|\broom|\binn\b|caf[eé]|shop|store|guild|temple|office|hall\b|class|library|dojo|tavern|kitchen|dormitory|chapel|church|company|club|study|ward\b|clinic/, at('room')],
    [/willow/, at('willow')], [/waterfall/, at('water', {fall: true})], [/swamp|marsh|\bbog\b|miasma/, at('swamp')], [/lake|river|shore|beach|stream|harbou?r|dock|pond/, at('water')], [/clearing|glade/, at('forest', {clearing: true})], [/forest|wood|grove|thicket/, at('forest')], [/mountain|slope|cliff|canyon|peak|\bridge\b|pass\b/, at('mountain')], [/farm|field|orchard|\bmill\b/, at('field')], [/slum|outskirts|shanty/, at('town', {poor: true})], [/town|square|quarter|district|market|street/, at('town')], [/village|hamlet/, at('village')], [/castle|academy|school|keep\b/, at('castle')], [/road|path|meadow|camp/, at('meadow')],
];
const WORLDS = [[/lotm|tingen|backlund/, {home: at('gaslight'), look: 'gaslight', moon: [214, 74, 70], street: /street|road|avenue|square|district|market|town|village|station|bridge|quarter|school|headquarters/}], [/\bhp\b|book\.hp/, {home: at('castle'), look: 'robe', street: /street|drive|alley|whinging|surrey|number four|station|underground|\bcar\b|courtyard/, streets: at('gaslight')}], [/\bri\b|book\.ri|reverend/, {home: at('clan'), look: 'clan', street: /village|clan|street|square/}], [/worm|legendary|omniscient|paradise/, {home: at('city'), look: 'modern', street: /street|road|square|district|market|town/}], [/labyrinth/, {home: at('ruin'), look: 'hero'}], [/mol|cyoria/, {home: at('town'), look: 'robe'}], [/mistglass/, {home: at('clan'), look: 'clan', street: /village|street|square/}]];
// Su's world id names no city, so it gets one only with other worlds in view.
const CITY = WORLDS.find(([re]) => re.test('paradise'))[1];
export const worldStyle = (worldId, own = false) => { const id = String(worldId || '').toLowerCase(); return WORLDS.find(([re]) => re.test(id))?.[1] || (own && /book\.su\b/.test(id) ? CITY : null); };
// Rooms of a world's own, tried in order: [world, words in the place or the work, picture]. Used only when the player asks for them.
const OWN = [
    [/\bhp\b/, [[/potion|dungeon|simmer|cauldron|brew/, at('dungeon')], [/librar|read up|study/, at('library')], [/common room/, at('commonroom')], [/dormitor/, at('dormitory')], [/great hall|hogwarts/, at('greathall')], [/under the stairs|cupboard/, at('cupboard')], [/kitchen/, at('suburb', {kitchen: true})], [/front door|\bhall\b/, at('suburb')]]],
    [/lotm|tingen|backlund/, [[/lodging|\bflat\b|bedroom|dormitor/, at('workroom', {lodging: true})], [/workroom|office|company|bench|supervis/, at('workroom')]]],
    [/\bri\b|book\.ri|reverend/, [[/hunt|\bboars?\b/, at('forest')], [/ceremony|spring/, at('spring')], [/gu house|annex/, at('guhouse')]]],
];
/** Pure: a world's own room for the work under way or the place, or null. */
export function ownPicture({worldId, place = '', job = ''}) {
    const rooms = OWN.find(([re]) => re.test(String(worldId || '').toLowerCase()))?.[1]; if (!rooms) return null;
    const find = words => words && rooms.find(([re]) => re.test(String(words).toLowerCase()))?.[1];
    const travelling = /^(?:take the train|return|(?:walk|fly)(?: back)?) to\b/i.test(job);
    return (!travelling && find(job)) || find(place) || null;
}
// Indoor names the word table misses. Only with a world's own rooms on, so today's pictures stay as they are.
const INDOORS = /(?:work|wash|class|bed|sick)room|corridor|lodging/;
/** Pure: the picture for a place. A name the table knows, else its own words, else the world's usual view. */
export function pictureFor({worldId = 'base.frontier', place = '', roofed = false, types = [], own = false} = {}) {
    const world = worldStyle(worldId, own), name = String(place).toLowerCase();
    if (!world && FRONTIER[place]) return FRONTIER[place]; if (own && INDOORS.test(name)) return at('room'); if (world?.street?.test(name)) return world.streets || world.home;
    const hit = WORDS.find(([re]) => re.test(name)); if (hit) return hit[1]; if (world) return world.home;
    if (roofed) return types.some(t => /narrow|dark/.test(t)) ? at('cave') : at('room'); return at('meadow');
}

// ------------------------------------------------------------------ what you are doing
// Each work names a pose, and what stands beside you: the stage never invents a result for it.
// `view` is where that work happens when a village or town only names it.
const WORK = {
    'fieldwork': {view: at('field'), pose: t => POSES.swing(t, 'hoe', 3.2), prop: 'crop', chips: [142, 108, 78]}, 'patrolling': {roam: 9, gait: POSES.walk, hold: 'lantern', light: true}, 'running': {roam: 34, gait: POSES.run, dust: true}, 'weightlifting': {pose: POSES.lift}, 'balancing': {pose: POSES.balance, prop: 'post', lift: 13}, 'swimming': {view: at('water'), swim: true, pose: t => ({...POSES.run(t * .5), lean: 1.1, up: -4})}, 'meditating': {pose: POSES.meditate, aura: true}, 'climbing': {pose: POSES.climb, prop: 'crag', climb: true}, 'enduring': {pose: POSES.brace, gusts: true},
    'mending': {pose: t => ({...POSES.sit(t), arm: [.75 + Math.sin(t * 2.6) * .18, 1.1], back: [.6, 1.05], head: .22}), prop: 'basket'},
    'mining': {pose: t => POSES.swing(t, 'pick'), prop: 'ore', chips: [255, 214, 130]}, 'digging': {pose: t => POSES.dig(t), prop: 'mound', chips: [150, 116, 82]}, 'woodcutting': {view: at('forest'), pose: t => POSES.swing(t, 'axe'), prop: 'trunk', chips: [214, 170, 110]}, 'herbalism': {pose: POSES.pick_low, prop: 'herbs'}, 'animal care': {pose: POSES.pick_low, prop: 'animal'}, 'harvesting': {pose: POSES.pick_low, prop: 'crop'}, 'fishing': {view: at('water'), pose: POSES.fish, fish: true},
};
export const WORKS = Object.freeze(Object.keys(WORK));
// A long shaft stands up and a blade hangs. Dressed, both are carried a little forward, clear of a hat's brim and a cape, and an axe is held head up so its edge shows.
const carry = (weapon, clothed) => { const long = weapon === 'spear' || weapon === 'staff' || clothed && (weapon === 'axe' || weapon === 'hammer'); return {...(clothed && {back: [.42, .7]}), arm: !clothed ? [.1, .2] : long ? [.62, .5] : [.3, .45], hold: weapon, holdAngle: long ? Math.PI : clothed ? .8 : -.5}; };
/** Pure: the hero's part right now, most pressing first. */
export function partFor({enemies = [], fighting = false, asleep = false, reading = false, work = null, acting = null, bench = null, talking = null} = {}) {
    if (fighting || enemies.length) return 'fight'; if (asleep) return 'sleep'; if (reading) return 'read'; if (work) return WORK[work] ? work : 'busy'; if (acting) return 'busy'; return talking ? 'talk' : bench || 'idle';
}

// ------------------------------------------------------------------ small drawings
// Digits are 4 wide and 6 tall, one string of rows each, so an amount reads at a glance over any ground.
const DIGITS = ['699996', '262227', '691247', 'E1611E', '359F11', 'F8E196', '68E996', 'F12444', '696996', '699716'];
const GLYPH = {...Object.fromEntries(DIGITS.map((d, i) => [i, d])), '.': '000004'};
export function drawNumber(out, w, h, text, x, y, color, alpha = 1, big = 1) {
    const wide = ch => (ch === '.' ? 3 : 5) * big, total = [...text].reduce((sum, ch) => sum + wide(ch), 0), solid = new Set(); let cx = Math.round(x - total / 2); const top = Math.round(y);
    for (const ch of text) { const rows = GLYPH[ch]; if (rows) for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) if (parseInt(rows[r], 16) & 8 >> c) for (let j = 0; j < big; j++) for (let i = 0; i < big; i++) solid.add((top + r * big + j) * 4096 + cx + c * big + i); cx += wide(ch); }
    const rim = new Set(); for (const k of solid) for (const d of [1, -1, 4096, -4096, 4097, 4095, -4095, -4097]) if (!solid.has(k + d)) rim.add(k + d);
    for (const k of rim) blend(out, w, h, k % 4096, k / 4096 | 0, [24, 16, 24], alpha * .85); for (const k of solid) blend(out, w, h, k % 4096, k / 4096 | 0, color, alpha);
}
function burst(out, w, h, x, y, age, color, seed, n = 9, force = 30) { if (age < 0 || age > .5) return; const r = seeded(seed); for (let i = 0; i < n; i++) { const a = r.range(-Math.PI, 0), v = r.range(.4, 1) * force, px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 70 * age * age; blend(out, w, h, px | 0, py | 0, color, 1 - age * 1.7); } }
const PROPS = {
    ore: s => { s.disc(0, -8, 11, [96, 98, 110], 9); s.disc(6, -4, 7, [82, 84, 96], 5); s.disc(-5, -13, 5, [112, 114, 124], 4); for (const [x, y] of [[-4, -9], [2, -13], [5, -6], [-1, -4], [-7, -5]]) { s.set(x, y, [236, 196, 110], 2); s.set(x + 1, y, [255, 228, 160], 2); s.set(x, y + 1, [196, 142, 76], 2); } },
    mound: s => { s.disc(0, -2, 9, [104, 78, 58], 4); s.disc(-2, -4, 5, [128, 98, 72], 3); for (const x of [-6, -1, 4]) s.set(x, -5, [156, 124, 92], 2); },
    trunk: s => { s.rect(-5, -53, 11, 53, [96, 70, 54]); for (let y = -52; y < 0; y += 4) { s.set(-3 + (y & 3), y, [70, 50, 42], 2); s.set(2, y + 2, [122, 92, 68], 2); s.set(2, y + 1, [122, 92, 68], 2); } s.limb(-5, -2, -10, 0, 1.4, [96, 70, 54]); s.limb(5, -2, 10, 0, 1.4, [96, 70, 54]); s.limb(-6, -13, 0, -11, 1.4, [226, 188, 134], .8, 2); },
    crop: s => { for (let i = -8; i <= 8; i += 2) { const h = 8 + (i * 7 & 3); s.limb(i, 0, i + 1, -h, .4, [150, 146, 70], .4, 2); s.disc(i + 1, -h - 1, 1, [226, 190, 96], 1.6, 2); } },
    herbs: s => { for (const [x, h, c] of [[-6, 6, [206, 120, 196]], [-2, 8, [236, 224, 150]], [3, 5, [150, 170, 236]], [7, 7, [236, 140, 110]]]) { s.limb(x, 0, x, -h, .4, [84, 132, 66], .4, 2); s.limb(x, -2, x - 2, -4, .4, [104, 152, 76], .4, 2); s.limb(x, -2, x + 2, -3, .4, [104, 152, 76], .4, 2); s.disc(x, -h, 1.2, c, 1.2, 2); } },
    post: s => { s.rect(-2, -13, 4, 13, [122, 88, 62]); s.rect(-3, -14, 6, 2, [160, 122, 86]); },
    crag: s => { for (let i = 0; i < 11; i++) s.disc(Math.sin(i * 1.7) * 2, -i * 5, 7.4, i % 2 ? [112, 112, 118] : [98, 98, 106], 4.6); for (const [x, y] of [[-6, -10], [-7, -22], [-5, -33], [-6, -44]]) s.rect(x, y, 3, 1, [160, 158, 156], 2); },
    bedroll: s => { s.rect(-15, -4, 30, 4, [122, 72, 68]); s.rect(-15, -5, 30, 1, [168, 104, 94]); s.rect(-15, -6, 7, 4, [226, 216, 196]); },
    basket: s => { s.rect(-7, -6, 14, 6, [150, 112, 70]); for (let x = -6; x < 7; x += 3) s.rect(x, -6, 1, 6, [112, 80, 50]); s.disc(-2, -7, 4, [172, 88, 78], 2); s.disc(3, -7, 3, [112, 134, 168], 2); },
    bench: s => { s.rect(-9, -9, 18, 2, [150, 112, 78]); s.rect(-8, -7, 2, 7, [104, 76, 56]); s.rect(6, -7, 2, 7, [104, 76, 56]); s.rect(-3, -12, 6, 3, [138, 146, 160], 2); },
    counter: s => { s.rect(-14, -10, 28, 2, [158, 118, 82]); s.rect(-14, -8, 28, 1, [112, 80, 58]); s.rect(-13, -7, 2, 7, [104, 76, 56]); s.rect(11, -7, 2, 7, [104, 76, 56]); s.rect(-11, -3, 22, 1, [92, 66, 50]); for (const [x, c] of [[-9, [122, 196, 168]], [-5, [214, 138, 108]], [9, [148, 150, 222]]]) { s.rect(x - 1, -14, 3, 4, c, 2); s.rect(x, -16, 1, 2, [226, 232, 236], 2); } s.rect(0, -13, 6, 3, [122, 126, 138], 2); s.rect(-1, -14, 8, 1, [168, 172, 184], 2); },
};

const VILLAGE_LOOKS = {villageElder: 'elder', 'village elder': 'elder', 'village trader': 'trader', villageTrader: 'trader'};
const lookOfPerson = p => /elder/i.test(p.id) || /elder/i.test(p.role || '') ? LOOKS.elder : /trader|merchant/i.test(`${p.id} ${p.role}`) ? LOOKS.trader : /short|child|small/i.test(p.name || '') ? LOOKS.small : /guard/i.test(`${p.id} ${p.role}`) ? LOOKS.guard : LOOKS[VILLAGE_LOOKS[p.id]] || villagerLook(p.id);

const STEP = 1.1; // seconds to pass through the magic door
export class Scene {
    constructor() { this.sprite = new Sprite(); this.state = null; this.events = []; this.foes = new Map(); this.fallen = []; this.heroX = null; this.arrived = -9; this.part = 'idle'; this.partAt = 0; this.shake = -9; this.moments = []; this.stand = null; this.deeds = []; }
    /** Hand over the newest facts. Repainting happens only when the view, its light or its size really changed. */
    update(state, w, h, now) {
        const life = state.own ? lifePicture(state) : null; if (life?.sky && state.timeless) state = {...state, hour: life.sky.hour, weather: life.sky.weather || 'Dry', season: life.sky.season || state.season};
        const old = this.state, from = this.painting, asleep = partFor(state) === 'sleep', job = WORK[state.work]?.view, mine = life || (state.own ? ownPicture(state) : null), here = mine || pictureFor(state), base = job && ['village', 'town', 'meadow'].includes(here.kind) ? job : here, picture = asleep && !mine && !['mountain', 'cave', 'ruin', 'swamp'].includes(base.kind) ? at('room') : base;
        const view = JSON.stringify([picture, state.season, w, h]), light = JSON.stringify([view, Math.floor(state.hour * 6), state.weather, state.worldId]);
        if (view !== this.view) { this.view = view; this.last = this.still?.rgba; this.painting = paintPlace({...picture, season: state.season, w, h}); this.light = null; }
        if (light !== this.light) { this.light = light; this.still = relight(this.painting, {hour: state.timeless && !life ? null : state.hour, weather: state.weather, season: state.season, moon: worldStyle(state.worldId, state.own)?.moon}); this.still.standing = new Uint8Array(w * h); this.frame = new Uint8ClampedArray(this.still.rgba.length); }
        if (old && (old.place !== state.place || old.worldId !== state.worldId)) { this.through = from?.door && this.painting.gate && this.frame && this.last?.length === this.frame.length ? {was: this.last, a: from.door, at: now} : null; this.arrived = now; this.foes.clear(); this.fallen = []; this.events = []; }
        const part = partFor(state); if (part !== this.part) { this.part = part; this.partAt = now; }
        this.picture = picture; this.away = base !== here; if (state.talking && state.reply && state.reply !== old?.reply) this.saidAt = now; this.state = state; const ids = new Set();
        (state.enemies || []).forEach((e, i) => {
            const id = e.id || `slot-${i}`; ids.add(id); const known = this.foes.get(id);
            const look = creatureOf(e.name, state.own); if (!known || known.name !== e.name) this.foes.set(id, {...e, id, born: now + i * .07, slot: i, look}); else { if (e.health > 0 && known.health <= 0) { known.born = now; } Object.assign(known, e, {id, slot: i, look}); }
        });
        for (const [id, foe] of this.foes) if (!ids.has(id)) { if (!foe.down) this.fallen.push({...foe, down: now}); this.foes.delete(id); }
        this.fallen = this.fallen.filter(f => now - f.down < 1.1);
    }
    /** A still picture has no arrival to play: everyone is already where they stand. */
    settle() { this.arrived = -9; this.through = null; }
    /** One line of the fight log: {outcome, by, target, amount, critical}; 'you' is the hero. */
    event(e, now) { const lag = this.events.filter(x => x.by === e.by && x.at > now - .1).length; this.events.push({...e, at: now + lag * .16, seed: this.events.length + 1}); if (e.critical || (e.outcome === 'hit' && e.target === 'you' && e.heavy)) this.shake = now; if (this.events.length > 24) this.events.splice(0, this.events.length - 24); }
    /** Something you just gained: {kind: 'raise', amount} for a level, {kind: 'loot'} for a find. */
    moment(m, now) { this.moments = this.moments.filter(x => now - x.at < 2 && x.kind !== m.kind); this.moments.push({...m, at: now, seed: Math.floor(now * 10)}); }
    /** An act a life has just carried out (world_air.js deedOf), played once where the hero stands. */
    deed(d, now) { if (d) this.deeds = [...this.deeds.filter(x => now - x.at < DEED_TIME && x.kind !== d.kind).slice(-1), {...d, at: now}]; }
    gains(out, w, h, t) {
        const {x, y} = this.stand || {x: this.heroSpot(), y: this.painting.floor};
        for (const m of this.moments) {
            const age = t - m.at; if (age < 0 || age > 1.9) continue; const fade = age < .25 ? age / .25 : 1 - smooth(clamp((age - 1.1) / .8));
            if (m.kind === 'raise') {
                for (let i = -9; i <= 9; i++) { const ray = noise(i * .7, t * 3, m.seed), tall = 26 + ray * 30; for (let k = 0; k < tall; k++) blend(out, w, h, x + i | 0, y - k | 0, [255, 232, 150], fade * .85 * (1 - Math.abs(i) / 10) * (1 - k / tall)); }
                const r = 4 + age * 22; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; blend(out, w, h, x + Math.cos(a) * r | 0, y - 1 + Math.sin(a) * r * .26 | 0, [255, 240, 184], fade * .8 * Math.max(0, 1 - age)); }
                for (let i = 0; i < 12; i++) { const u = (age * .7 + i / 12) % 1; blend(out, w, h, x + Math.sin(i * 2.6 + t * 2) * 10 | 0, y - u * 44 | 0, [255, 244, 196], fade * (1 - u)); }
                const top = y - 43 - age * 5; for (let k = 0; k < 4; k++) for (const s of [-1, 1]) for (const g of [0, 3]) blend(out, w, h, x + s * k | 0, top + k + g | 0, [255, 214, 92], fade); if (m.amount) drawNumber(out, w, h, String(m.amount), x, top - 15, [255, 232, 140], fade, 2);
            } else if (m.kind === 'made') { // a result coming off the counter
                for (let i = 0; i < 16; i++) { const u = clamp(age / 1.1), a = i * 2.4 + m.seed, d = (4 + (i % 5) * 3) * smooth(u); blend(out, w, h, x + Math.cos(a) * d | 0, y - 6 - Math.abs(Math.sin(a)) * d - u * 8 | 0, i % 3 ? [255, 226, 138] : [190, 232, 255], fade * (1 - u)); }
            } else {
                const u = clamp(age / .6), from = this.part === 'fight' ? w * .62 : x + 20, bx = mix(from, x + 3, u), by = y - 5 - Math.sin(u * Math.PI) * 20 - u * 8, a = age < .75 ? 1 : Math.max(0, 1 - (age - .75) * 3); if (a <= 0) continue;
                for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = Math.hypot(i, j * .95); if (d > 3.3) continue; blend(out, w, h, bx + i | 0, by + j | 0, d > 2.5 ? [70, 46, 36] : i + j < -1 ? [222, 172, 104] : [178, 126, 74], a); } for (const i of [-1, 0, 1]) blend(out, w, h, bx + i | 0, by - 4 | 0, [240, 206, 120], a);
                for (let i = 0; i < 5; i++) { const s = (age * 1.8 + i / 5) % 1; blend(out, w, h, bx + Math.cos(i * 2.5) * (3 + s * 7) | 0, by + Math.sin(i * 2.5) * (3 + s * 7) | 0, [255, 240, 176], a * (1 - s)); }
            }
        }
    }
    bubble(x, y, age, t) {
        const {w, h} = this.still, out = this.frame, a = Math.min(1, age / .18, (2.6 - age) / .4), rise = Math.round((1 - Math.min(1, age / .18)) * 3), top = Math.round(y - 9 + rise), left = Math.round(x - 9);
        for (let j = 0; j < 9; j++) for (let i = 0; i < 18; i++) { const corner = (i === 0 || i === 17) && (j === 0 || j === 8); if (corner) continue; const edge = i === 0 || i === 17 || j === 0 || j === 8; blend(out, w, h, left + i, top + j, edge ? [40, 34, 46] : [246, 242, 230], a); }
        for (let k = 0; k < 3; k++) blend(out, w, h, left + 6 + k, top + 8 + k, [246, 242, 230], a); for (let i = 0; i < 3; i++) { const up = Math.sin(t * 7 - i * .9) > .4 ? 1 : 0; for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) blend(out, w, h, left + 4 + i * 4 + k, top + 4 - up + j, [70, 60, 78], a); }
    }
    foeSpot(i, n) { const {w, h} = this.still, big = Math.min(1, w / 230), cols = Math.max(1, Math.ceil(n / 2)), two = n > 3, col = two ? Math.floor(i / 2) : i, row = two ? i % 2 : 0; return {x: w * .6 + col * Math.min(34, w * .36 / Math.max(1, (two ? cols : n) - .4)) * big + row * 9, y: this.painting.floor + (row ? -9 : 2) + (two ? 0 : (i % 2) * -5)}; }
    /** Paint one frame at `t` seconds. A still stage calls it once per change. */
    draw(t) {
        const {still, painting: p, state} = this, out = this.frame, {w, h} = still; out.set(still.rgba); still.standing.fill(0);
        const floor = p.floor, night = still.dark > .5, dry = state.weather === 'Dry';
        if (!p.indoors || p.window) drawClouds(out, still, t);
        if (!p.indoors && !night && dry) this.birds(out, w, h, t);
        if (p.smoke && !p.indoors) for (const [i, [sx, sy]] of p.smoke.entries()) for (let k = 0; k < 7; k++) { const u = ((t * .16 + k / 7 + i * .37) % 1), x = sx + Math.sin(u * 5 + i) * 2 + u * u * 16, y = sy - u * 26; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (Math.abs(a) + Math.abs(b) < 1 + u * 2) blend(out, w, h, x + a | 0, y + b | 0, [206, 206, 212], .34 * (1 - u)); }
        if (p.shafts && !night && dry && w > 60) for (let s = 0; s < 4; s++) { const x0 = w * (.18 + s * .22) + Math.sin(t * .2 + s) * 4, a = (.07 + .05 * Math.sin(t * .5 + s * 2)) * (1 - still.dark); for (let y = 0; y < floor; y++) for (let x = 0; x < 9 + y * .06; x++) blend(out, w, h, x0 + x - y * .36 | 0, y, [255, 238, 176], a * (1 - y / floor * .6)); }
        if (p.fall) for (let y = p.fall.y0 | 0; y < p.fall.y1; y++) for (let x = -p.fall.half | 0; x < p.fall.half; x++) if (noise(x * .9, y * .12 - t * 6, 4) > .58) blend(out, w, h, p.fall.x + x | 0, y, [244, 250, 252], .5);
        for (const f of p.fires || []) this.flame(out, w, h, f, t);
        drawRoomAir(out, still, t, state); if (this.picture.life) drawLife(out, still, t, state); const cast = []; this.neighbours(cast, t); this.hero(cast, t); this.opponents(cast, t); cast.sort((a, b) => a.y - b.y); for (const c of cast) c.draw();
        drawWater(out, still, t, still.standing); for (const c of cast) c.after?.();
        this.air(out, w, h, t); drawFlicker(out, still, t); drawWeather(out, still, t); const spot = this.stand || {x: this.heroSpot(), y: floor}; if (state.gu?.length) drawGu(out, still, t, state.gu, spot.x, spot.y); for (const d of this.deeds) if (t >= d.at && t - d.at < DEED_TIME) drawDeed(out, still, d, t - d.at, t, spot.x, spot.y); this.gains(out, w, h, t); this.numbers(out, w, h, t); this.stepThrough(out, w, h, t);
        const hit = t - this.shake; if (hit >= 0 && hit < .22) { const d = Math.round(Math.sin(hit * 70) * 1.6 * (1 - hit / .22)); if (d) this.shove(out, w, h, d); }
        return out;
    }
    /** Through the magic door: the room you left swings past its frame, and the far room, small in the doorway until now, becomes the one you stand in. */
    stepThrough(out, w, h, t) {
        const go = this.through; if (!go) return; const age = (t - go.at) / STEP; if (age < 0 || age >= 1) { this.through = null; return; }
        const e = smooth(age) ** 1.4, {a, was} = go, x0 = mix(a.x, 0, e), y0 = mix(a.y, 0, e), rw = mix(a.w, w, e), rh = mix(a.h, h, e), next = this.beyond?.length === out.length ? this.beyond : this.beyond = new Uint8ClampedArray(out.length); next.set(out);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const u = (x - x0) / rw, v = (y - y0) / rh, inside = u >= 0 && u < 1 && v >= 0 && v < 1, k = (y * w + x) * 4, far = inside ? smooth(clamp(age * 4)) : 0;
            const ox = clamp(Math.floor(a.x + u * a.w), 0, w - 1), oy = clamp(Math.floor(a.y + v * a.h), 0, h - 1), i = (oy * w + ox) * 4, j = inside ? (Math.floor(v * h) * w + Math.floor(u * w)) * 4 : 0;
            for (let c = 0; c < 3; c++) out[k + c] = far ? mix(was[i + c], next[j + c], far) : was[i + c];
        }
    }
    shove(out, w, h, d) { for (let y = 0; y < h; y++) { const a = y * w * 4; if (d > 0) out.copyWithin(a + d * 4, a, a + (w - d) * 4); else out.copyWithin(a, a - d * 4, a + w * 4); } }
    birds(out, w, h, t) { for (let i = 0; i < 4; i++) { const u = (t * .018 + i * .021) % 1.3 - .15, x = u * w, y = h * .16 + Math.sin(t * .7 + i * 2) * 3 + i * 3, up = Math.sin(t * 7 + i * 1.6) > 0; for (const [a, b] of up ? [[-2, -1], [-1, 0], [1, 0], [2, -1]] : [[-2, 1], [-1, 0], [1, 0], [2, 1]]) if (!this.painting.near[(y + b | 0) * w + (x + a | 0)]) blend(out, w, h, x + a | 0, y + b | 0, [44, 48, 64], .8); } }
    flame(out, w, h, f, t) { const n = 10 * f.size; for (let i = 0; i < 34 * f.size; i++) { const u = ((t * 1.7 + i * .137) % 1), x = f.x + Math.sin(i * 2.4 + t * 3) * (1 - u) * 3.6 * f.size + Math.sin(t * 9 + i) * .6, y = f.y - u * n, c = u < .3 ? [255, 244, 178] : u < .62 ? [255, 176, 66] : [226, 88, 46]; blend(out, w, h, x | 0, y | 0, c, 1 - u * .6); if (u < .5) blend(out, w, h, x + 1 | 0, y | 0, c, .8); } }
    air(out, w, h, t) {
        const p = this.painting, {season, weather} = this.state, dark = this.still.dark, floor = p.floor;
        if (p.fireflies && dark > .4 && season !== 'Winter') for (let i = 0; i < 16; i++) { const a = Math.max(0, Math.sin(t * 1.3 + i * 2.1)), x = (noise(i, 1, 2) * w + Math.sin(t * .4 + i) * 9), y = floor - 6 - noise(i, 5, 2) * h * .42 + Math.sin(t * .7 + i * 1.7) * 5; blend(out, w, h, x | 0, y | 0, [226, 255, 146], a * dark); blend(out, w, h, x + 1 | 0, y | 0, [180, 226, 110], a * dark * .4); blend(out, w, h, x - 1 | 0, y | 0, [180, 226, 110], a * dark * .4); }
        if (season === 'Autumn' && !p.indoors) for (let i = 0; i < w / 14; i++) { const u = (t * .07 + noise(i, 3, 1)) % 1, x = noise(i, 8, 4) * w + Math.sin(t + i) * 8 + u * 14, y = u * h; blend(out, w, h, x | 0, y | 0, i % 2 ? [226, 142, 58] : [190, 84, 40], .9); }
        if (season === 'Spring' && !p.indoors && weather === 'Dry') for (let i = 0; i < w / 20; i++) { const u = (t * .05 + noise(i, 2, 7)) % 1; blend(out, w, h, noise(i, 6, 3) * w + u * 24 + Math.sin(t * .9 + i) * 6 | 0, u * h | 0, [246, 206, 218], .85); }
        const mist = (p.mist || 0) + (weather === 'Rain' && !p.indoors ? .35 : 0); if (mist) for (let y = floor - h * .34 | 0; y < Math.min(h, floor + h * .1); y++) { const band = Math.max(0, 1 - Math.abs((y - floor + h * .1) / (h * .22))); for (let x = 0; x < w; x++) { const n = noise(x / 30 + t * .1, y / 7, 6) * .7 + noise(x / 13 - t * .07, y / 5, 9) * .3 - .4; if (n > 0) blend(out, w, h, x, y, this.painting.haze || this.still.sky.haze, Math.min(.5, Math.floor(n * band * mist * 14) / 14 * 1.5)); } }
        if (p.indoors === 'room') for (let i = 0; i < w / 12; i++) { const x = (noise(i, 1, 3) * w + t * 1.6) % w, y = noise(i, 9, 3) * floor + Math.sin(t * .5 + i) * 4; blend(out, w, h, x | 0, y | 0, [255, 226, 176], .16 + .14 * Math.sin(t + i)); }
        if (p.wind) for (let i = 0; i < 5; i++) { const u = (t * .34 + i * .21) % 1, y = h * (.3 + i * .1), x = u * (w + 40) - 20; for (let k = 0; k < 14; k++) blend(out, w, h, x - k | 0, y + Math.sin((x - k) / 12) * 2 | 0, [232, 240, 246], .2 * (1 - k / 14)); }
    }
    figure(x, y, make, o = {}, shadow = 6) { const s = this.sprite.clear(); make(s); s.finish(); if (shadow) groundShadow(this.frame, this.still, x, o.ground ?? y, shadow); s.blit(this.frame, this.still, x, y, o); }
    look() { const s = this.state, own = s.own && heroLook(s.worldId, this.picture.kind, s); if (own) return own; const world = worldStyle(s.worldId, s.own); const look = LOOKS[world?.look || 'hero'] || LOOKS.hero; return s.gear && look === LOOKS.hero ? dressed(look, s.gear) : look; }
    heroSpot() { const w = this.still.w; return this.part === 'fight' ? w * .33 : this.part === 'talk' ? w * .5 - 15 : w * .48; }
    hero(cast, t) {
        const {w, h} = this.still, p = this.painting, look = this.look(), part = this.part, job = WORK[part], since = t - this.arrived; let x = this.heroSpot(), y = p.floor; this.stand = {x, y};
        const out = this.frame, push = (yy, draw, after) => cast.push({y: yy, draw, after}), night = this.still.dark > .3 || p.indoors === 'cave';
        if (since >= 0 && since < 1.5 && part !== 'sleep') { const u = since / 1.5, start = this.picture.life && p.gate ? p.gate.x + p.gate.w / 2 : -12, back = start > x; x = mix(start, x, u); push(y, () => this.figure(x, y, s => person(s, this.state.gear && this.state.weapon ? {...POSES.walk(t), ...carry(this.state.weapon, true)} : POSES.walk(t), look, t), {flip: back})); return; }
        if (part === 'fight') return this.heroFights(push, x, y, look, t);
        if (p.ride && this.picture.life) { const {seat} = p.ride, jolt = Math.sin(t * 7) > .93 ? 1 : 0; this.stand = seat; return push(seat.y + 1, () => this.figure(seat.x, seat.y + 10 - jolt, s => person(s, {...POSES.sit(t), up: 0, near: [1.45, 1.45], far: [1.3, 1.3], head: Math.sin(t * .3) > 0 ? .12 : -.12}, look, t), {}, 0)); }
        if (p.seat && this.picture.life) return this.abed(push, look, t);
        if (part === 'sleep') {
            const bed = p.bed, bx = bed ? bed.x + 8 : x, by = bed ? bed.y + 1 : y; if (!bed) push(y - 1, () => this.figure(x, y, PROPS.bedroll, {}, 16));
            push(bed ? y - 20 : y, () => { const s = this.sprite.clear(), r = Math.sin(t * 1.5) * .5; s.disc(-9, -3, 2.8, look.skin); s.disc(-10.4, -3.6, 2.8, look.hair, 2.6); s.set(-8, -2.6, shade(look.skin, .6), 2); for (let i = 0; i < 24; i++) s.limb(-5 + i, -3.4 - r * Math.sin(i / 24 * Math.PI), -5 + i, 0, .8, i % 6 === 5 ? [148, 82, 80] : [128, 66, 68]); s.finish().blit(out, this.still, bx + 4, by + (bed ? 0 : -3)); });
            push(h + 1, () => { for (let i = 0; i < 3; i++) { const u = (t * .22 + i / 3) % 1, zx = bx + 2 + u * 12 + Math.sin(u * 6) * 2 | 0, zy = by - 9 - u * 22 | 0, a = Math.sin(u * Math.PI) * .9, n = u > .45 ? 4 : 3; for (let k = 0; k < n; k++) { blend(out, w, h, zx + k, zy, [226, 232, 250], a); blend(out, w, h, zx + k, zy + n - 1, [226, 232, 250], a); blend(out, w, h, zx + n - 1 - k, zy + k, [226, 232, 250], a); } } }); return;
        }
        if (job?.roam) {
            const span = w * .72, d = (t * job.roam) % (span * 2), back = d > span, px = w * .14 + (back ? span * 2 - d : d), pose = job.gait(t); this.stand = {x: px, y};
            push(y, () => { this.figure(px, y, s => person(s, job.hold ? {...pose, arm: [.95, .5], hold: job.hold} : pose, look, t), {flip: back}); if (job.dust) for (let i = 0; i < 4; i++) { const u = (t * 2 + i / 4) % 1; blend(out, w, h, px - (back ? -1 : 1) * (6 + u * 9) | 0, y - u * 4 | 0, [186, 170, 140], .6 * (1 - u)); } });
            if (job.light && night) push(h, () => { for (let j = -22; j <= 14; j++) for (let i = -24; i <= 24; i++) { const e = Math.hypot(i, j * 1.2) / 24; if (e < 1) blend(out, w, h, px + (back ? -5 : 5) + i | 0, y - 9 + j, [255, 190, 104], (1 - e) ** 2 * .34); } }); return;
        }
        if (job?.swim) { let row = 0; for (let yy = 0; yy < h; yy++) if (p.water[yy * w + (x | 0)]) { row = row || yy; } if (row) { const d = Math.sin(t * .3) * w * .2, wx = x + d, wy = row + (p.floor - row) * .45, back = Math.cos(t * .3) < 0; cast.push({y: 0, draw() {}, after: () => { const s = this.sprite.clear(); person(s, {...POSES.swing(t, null, 5), lean: .9, up: -7}, look, t); s.finish(); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (j > s.oy - 7) s.on[j * s.w + i] = 0; s.blit(out, this.still, wx, wy + 7, {flip: back}); for (let k = 0; k < 3; k++) { const r = (t * 5 + k * 5) % 15; for (let a = 0; a < 26; a++) blend(out, w, h, wx + Math.cos(a / 26 * 6.28) * (r + 5) | 0, wy + 1 + Math.sin(a / 26 * 6.28) * r * .28 | 0, [220, 240, 246], .5 * (1 - r / 15)); } }}); return; } }
        if (job?.fish) { let row = 0; for (let yy = p.floor; yy > 0; yy--) if (p.water[yy * w + (x + 26 | 0)]) { row = yy; break; } const fy = row ? row + 5 : y, bob = Math.sin(t * 2.3) * .8; push(fy, () => this.figure(x, fy, s => person(s, POSES.fish(t), look, t))); cast.push({y: fy, draw() {}, after: () => { const x0 = x + 27, y0 = fy - 17, x1 = x + 34, y1 = (row || fy) - 5 + bob; for (let i = 0; i <= 14; i++) { const u = i / 14; blend(out, w, h, mix(x0, x1, u) | 0, mix(y0, y1, u) + Math.sin(u * Math.PI) * 2 | 0, [226, 232, 238], .6); } blend(out, w, h, x1 | 0, y1 | 0, [226, 70, 60], 1); blend(out, w, h, x1 | 0, y1 - 1 | 0, [250, 244, 236], 1); }}); return; }
        if (job) {
            const side = 15, rise = job.climb ? 14 + (Math.sin(t * .8) * .5 + .5) * 24 : job.lift || 0, prop = job.prop && job.prop !== 'animal' ? PROPS[job.prop] : null, px = job.prop === 'post' ? x : job.climb ? x + 10 : x + side + (job.prop === 'ore' || job.prop === 'trunk' ? 5 : 0);
            if (prop) push(job.climb || job.prop === 'post' ? y - 1 : y - .5, () => this.figure(px, y, prop, {}, 9));
            if (job.prop === 'animal') push(y - .5, () => this.figure(x + 19, y, s => beast(s, BEASTS.goat, {t, bite: Math.max(0, Math.sin(t * .8)) * .1}), {flip: true}, 8));
            const pose = job.pose(t); push(y, () => { if (job.aura) for (let i = 0; i < 14; i++) { const u = (t * .24 + i / 14) % 1, a = i * 2.4 + t * .5; blend(out, w, h, x + Math.cos(a) * (15 - u * 6) | 0, y - 5 - u * 28 | 0, [176, 220, 255], Math.sin(u * Math.PI) * .9); } this.figure(x, y - rise, s => person(s, pose, look, t), {ground: rise && !job.climb ? y : y, flip: false}, job.climb || job.prop === 'post' ? 0 : 6); });
            if (job.chips) push(h, () => { const speed = part === 'fieldwork' ? 3.2 : part === 'digging' ? 2.8 : 4.2, cycle = Math.PI * 2 / speed, phase = part === 'digging' ? .5 : .68, since2 = ((t / cycle % 1) - phase + 1) % 1 * cycle; burst(out, w, h, x + 14, y - (part === 'woodcutting' ? 12 : part === 'mining' ? 9 : 2), since2, job.chips, Math.floor(t / cycle - phase) + 5, 8, 26); });
            if (job.gusts) push(h, () => { for (let i = 0; i < 9; i++) { const u = (t * 1.3 + i * .17) % 1, gy = y - 2 - i * 3.4, gx = x + 44 - u * 90; for (let k = 0; k < 9; k++) blend(out, w, h, gx + k | 0, gy + Math.sin((gx + k) / 8) | 0, [230, 238, 246], .42 * (1 - Math.abs(u * 2 - 1))); } }); return;
        }
        if (part === 'read') return push(y, () => this.figure(x, y, s => person(s, POSES.read(t), look, t)));
        if (part === 'mixing') { // at the counter: the hands only work when a result has just come off it
            const made = this.moments.filter(m => m.kind === 'made' && t >= m.at && t < m.at + 1.2).at(-1);
            push(y - .5, () => this.figure(x + 17, y, PROPS.counter, {}, 13)); this.stand = {x: x + 19, y: y - 8};
            const rest = {...POSES.idle(t), lean: .1, arm: [.72 + Math.sin(t * 1.1) * .05, .5], back: [.5, .7], head: .12};
            push(y, () => this.figure(x, y, s => person(s, made ? POSES.swing(t, null, 9) : rest, look, t)));
            push(h, () => { for (let i = 0; i < 5; i++) { const u = (t * .3 + i / 5) % 1; blend(out, w, h, x + 20 + Math.sin(u * 7 + i) * 2.4 | 0, y - 15 - u * 20 | 0, [214, 226, 232], Math.sin(u * Math.PI) * .5); } }); return;
        }
        if (part === 'busy') { push(y - .5, () => this.figure(x + 12, y, PROPS.bench, {}, 9)); return push(y, () => this.figure(x, y, s => person(s, POSES.swing(t, 'hammer', 5), look, t))); }
        if (p.fallen) return push(y, () => this.figure(x, y, s => this.lying(s, look), {}, 13));
        push(y, () => this.figure(x, y, s => person(s, p.holds ? {...POSES.idle(t), arm: [.7, .5], hold: p.holds, holdAngle: Math.PI} : this.state.weapon ? {...POSES.idle(t), ...carry(this.state.weapon, !!this.state.gear)} : POSES.idle(t), look, t)));
    }
    /** Sitting up in bed: the figure above the blanket, and the console in both hands while it is still on. */
    abed(push, look, t) {
        const {seat} = this.painting, x = seat.x, y = seat.y, lit = seat.lit; this.stand = {x, y};
        push(y, () => { const s = this.sprite.clear(); person(s, {...POSES.idle(t), arm: [.7, .9], back: [.6, .9], head: lit ? .2 : 0}, look, t); s.finish(); const cut = s.oy - (y - seat.blanket); for (let j = Math.max(0, cut | 0); j < s.h; j++) for (let i = 0; i < s.w; i++) s.on[j * s.w + i] = 0; s.blit(this.frame, this.still, x, y); if (lit) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) blend(this.frame, this.still.w, this.still.h, x + 5 + i | 0, seat.blanket - 5 + j | 0, i % 5 && j % 3 ? [150, 236, 200] : [58, 62, 80], i % 5 && j % 3 ? .75 + .25 * Math.sin(t * 6) : 1); });
    }
    lying(s, look) { s.limb(-9, -2, 5, -2, 2, look.top); s.limb(5, -2, 13, -1, 1.2, look.legs); s.disc(-12, -2.4, 2.6, look.skin); s.disc(-13, -3, 2.6, look.hair); }
    heroFights(push, x, y, look, t) {
        const hold = this.state.weapon || null, mine = this.events.filter(e => e.by === 'you' && t >= e.at - .12 && t < e.at + .3).at(-1), hurt = this.events.filter(e => e.target === 'you' && e.outcome === 'hit' && t >= e.at && t < e.at + .28).at(-1), dodge = this.events.filter(e => e.target === 'you' && e.outcome !== 'hit' && t >= e.at - .05 && t < e.at + .28).at(-1);
        let pose = POSES.guard(t, hold), dx = 0, o = {}; if (mine) { const u = clamp((t - mine.at + .12) / .42); pose = POSES.strike(u, hold); dx = Math.sin(u * Math.PI) * 9; } else if (hurt) { const u = clamp((t - hurt.at) / .28); pose = {...POSES.hurt(u), hold, holdAngle: 2.4}; dx = -Math.sin(u * Math.PI) * 5; o = {flash: u < .25 ? .75 : 0, tint: [226, 60, 60, .35 * (1 - u)]}; } else if (dodge) { const u = clamp((t - dodge.at + .05) / .33); pose = {...pose, lean: -.34 * Math.sin(u * Math.PI)}; dx = -Math.sin(u * Math.PI) * 6; }
        if (this.state.heroDown) return push(y, () => this.figure(x, y, s => this.lying(s, look), {}, 13));
        push(y, () => this.figure(x + dx, y, s => person(s, pose, look, t), o));
        if (mine?.outcome === 'hit') push(this.still.h, () => { const u = (t - mine.at) / .16; if (u >= 0 && u < 1) for (let i = 0; i < 30; i++) { const a = -1.5 + i / 30 * 2.3, r = 15 + Math.sin(i / 30 * Math.PI) * 2.6; if (i / 30 < u * 1.5) blend(this.frame, this.still.w, this.still.h, x + dx + Math.cos(a) * r | 0, y - 13 + Math.sin(a) * r * .85 | 0, mine.critical ? [255, 220, 120] : [244, 248, 255], (1 - u) * .9); } });
    }
    drawFoe(foe, x, y, t, o = {}) {
        const {look} = foe; this.figure(x, y, s => { if (look.person) person(s, o.pose || POSES.guard(t + foe.slot, look.weapon), LOOKS[look.person], t); else beast(s, {...BEASTS[look.beast], ...(look.starving ? {thick: BEASTS[look.beast].thick * .72} : {}), ...(look.size !== 1 && BEASTS[look.beast].len ? {len: BEASTS[look.beast].len * look.size, tall: BEASTS[look.beast].tall * look.size, thick: BEASTS[look.beast].thick * look.size * (look.starving ? .72 : 1), head: BEASTS[look.beast].head * look.size} : {})}, {t: t + foe.slot * .7, gait: o.gait || 0, bite: o.bite || 0}); }, {flip: true, ...o}, look.person ? 6 : Math.max(6, (BEASTS[look.beast].len || 10) * look.size * .6 | 0));
    }
    opponents(cast, t) {
        const list = [...this.foes.values()], n = list.length, {w, h} = this.still;
        for (const foe of list) {
            const spot = this.foeSpot(foe.slot, n), age = t - foe.born, comes = age < .7 ? (1 - smooth(clamp(age / .7))) * (w * .5) : 0; foe.x = spot.x; foe.y = spot.y; if (foe.health <= 0) continue;
            const e = this.events.filter(v => (v.by === foe.id || v.target === foe.id) && t >= v.at - .1 && t < v.at + .32).at(-1); let dx = comes, o = {gait: comes > 1 ? t * 12 : 0};
            if (e?.by === foe.id) { const u = clamp((t - e.at + .1) / .42), go = Math.sin(u * Math.PI); dx -= go * Math.min(26, (spot.x - w * .33) * .42); o.bite = go; if (foe.look.person) o.pose = POSES.strike(u, foe.look.weapon); }
            else if (e?.target === foe.id && t >= e.at) { const u = clamp((t - e.at) / .32); if (e.outcome === 'hit') { dx += Math.sin(u * Math.PI) * 7; o.flash = u < .28 ? .85 : 0; if (foe.look.person) o.pose = POSES.hurt(u); } else dx += Math.sin(u * Math.PI) * 6; }
            cast.push({y: spot.y, draw: () => this.drawFoe(foe, spot.x + dx, spot.y, t, o)}); if (e?.target === foe.id && e.outcome === 'hit') cast.push({y: h, draw: () => burst(this.frame, w, h, spot.x - 4, spot.y - 7, t - e.at, e.critical ? [255, 226, 130] : [255, 240, 214], e.seed, e.critical ? 16 : 8, e.critical ? 46 : 30)});
        }
        for (const foe of this.fallen) { const u = clamp((t - foe.down) / 1.05); if (foe.x) cast.push({y: foe.y - .5, draw: () => this.drawFoe(foe, foe.x + u * 6, foe.y + Math.min(1, u * 3), t * .2, {alpha: 1 - u, squash: Math.min(.55, u * 1.8), tint: [90, 60, 60, .5]})}); }
    }
    /** A short life's own people, each at the place its room keeps for them. */
    company(cast, t, placed) {
        const {painting: p, still} = this, width = still.w, met = this.state.people || [], people = p.keeper && !met.some(q => String(q.id).endsWith(`.${p.keeper}`)) ? [...met, {id: p.keeper}] : met;
        for (const [i, who] of people.entries()) {
            const spot = placed[String(who.id).split('.').at(-1)], look = lifeLook(who.id); if (!spot || !look) continue; const x = Math.round(width * spot[0]), y = p.floor + spot[1], sit = spot[2] === 'sit', pose = {...POSES.idle(t + i * 1.7), ...(sit ? {near: [1.4, 1.4], far: [1.25, 1.3], up: -2, sit: true} : {}), ...(look.prop ? {arm: [.7, .5], hold: look.prop, holdAngle: Math.PI} : {})};
            const cut = spot[4] ? Math.round(y - spot[4]) : 0;
            cast.push({y, draw: () => this.figure(x, y, q => { person(q, pose, look, t + i); if (cut) q.below(cut); }, {flip: spot[3] ?? x > width * .48}, cut ? 0 : 6)});
        }
    }
    neighbours(cast, t) {
        const s = this.state; if (this.part === 'fight' || this.part === 'sleep' || this.away || !s.people?.length && !this.painting.keeper || this.still.w < 110 && !s.talking) return; const w = this.still.w, floor = this.painting.floor, spots = [[.72, -5], [.27, -7], [.86, -3], [.14, -4]];
        const placed = this.picture.life && this.painting.placed; if (placed) return this.company(cast, t, placed);
        const partner = this.part === 'talk' && s.people.find(p => p.id === s.talking);
        if (partner) { // face to face, a step apart; a new reply lifts a speech bubble over them for a moment
            const x = Math.round(w * .5 + 15), look = (s.own && dressOf(s.worldId, this.picture.kind, partner.id)) || lookOfPerson(partner), age = t - (this.saidAt ?? -9), speaking = age >= 0 && age < 2.6, base = POSES.idle(t + 1), pose = {...base, ...(look.prop ? {arm: [.7, .5], hold: look.prop, holdAngle: Math.PI} : speaking ? {arm: [.8 + Math.sin(t * 5) * .22, 1]} : {})};
            cast.push({y: floor, draw: () => this.figure(x, floor, q => person(q, pose, look, t), {flip: true}), after: speaking ? () => this.bubble(x + 3, floor - 38, age, t) : null});
        }
        s.people.filter(p => p !== partner).slice(0, w < 170 ? 2 : 4).forEach((p, i) => { const [fx0, dy] = spots[i], fx = partner && fx0 > .6 && fx0 < .8 ? .8 : fx0, x = Math.round(w * fx + Math.sin(t * .12 + i * 2) * 5), y = floor + dy, look = (s.own && dressOf(s.worldId, this.picture.kind, p.id)) || lookOfPerson(p), going = Math.cos(t * .12 + i * 2), pose = {...POSES.idle(t + i * 1.7), ...(look.prop ? {arm: [.7, .5], hold: look.prop, holdAngle: Math.PI} : {})}; cast.push({y, draw: () => this.figure(x, y, q => person(q, pose, look, t + i), {flip: fx > .48 || going < -.96})}); });
    }
    numbers(out, w, h, t) {
        if (this.state.numbers === false) return; const heroX = this.heroSpot(), floor = this.painting.floor, seen = new Map();
        for (const e of this.events) { const age = t - e.at; if (age < 0 || age > 1.1) continue; const foe = this.foes.get(e.target) || this.fallen.find(f => f.id === e.target), x = e.target === 'you' ? heroX : foe?.x, y = e.target === 'you' ? floor - 30 : (foe?.y ?? floor) - 26; if (x == null) continue; const stack = seen.get(e.target) || 0; seen.set(e.target, stack + 1); const a = age > .7 ? 1 - (age - .7) / .4 : 1, rise = 12 * (1 - (1 - Math.min(1, age / .7)) ** 2), big = e.critical ? 2 : 1;
            if (e.outcome === 'hit' && e.amount != null) drawNumber(out, w, h, String(e.amount), x + (stack % 3 - 1) * 7 * Math.min(1, stack), y - rise, e.target === 'you' ? [255, 122, 110] : e.critical ? [255, 220, 110] : [250, 246, 232], a, big); }
    }
}
