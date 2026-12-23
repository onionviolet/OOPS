// Rooms that belong to one short life, and what that life has changed in them. Each reads only what the panel already
// shows the player (who is here, what is carried, which acts are done or on offer), so a room never knows more than its list does.
// Shadow Slave's workroom shows the weave on your own coat and gloves, Super Supportive's ward shows who has come to the
// bed, and the Wandering Inn's door shows the far shop for as long as the door can still reach it.
import {clamp, mix, mixColor, shade, noise, seeded, smooth} from './pixels.js';
import {blend} from './light.js';
import {addPlaces, fire, tone} from './places.js';
import {LOOKS, villagerLook} from './actors.js';
import {MORE_LIVES, MORE_LOOKS, MORE_ROOMS, drawMore, moreHero} from './lives_more.js';
import {LOCAL_LIVES, LOCAL_LOOKS, LOCAL_ROOMS, drawLocal, localHero} from './lives_local.js';
import {castRoom, nearOf, courses, floorTone, sky, jar, shelf} from './worlds.js';

const INK = [22, 18, 26], GOLD = [236, 190, 92], TAU = Math.PI * 2;
const WOOD = [[48, 32, 28], [76, 50, 38], [108, 74, 50], [142, 102, 66], [176, 134, 88]];
const THREAD = [255, 222, 140], QUIET = [132, 138, 176];

// ------------------------------------------------------------------ what the life has done
const did = (s, name) => (s.done?.[name] || 0) > 0, offers = (s, name) => !!s.offers?.includes(name);
/** Pure: how far each piece of the paired ward has come, from the acts done and the ones on offer for it. */
export function weaveOf(s) {
    // While you work on a piece Iven holds it for you, so it is out of the bag and still on the desk; a piece you wear is neither.
    const held = {bind_pair: ['coat', 'gloves'], practice_pair: ['coat', 'gloves'], rebind_coat: ['coat'], rebind_gloves: ['gloves']}[s.act] || [];
    const piece = n => ({here: (s.stock?.[n] || 0) > 0 || held.includes(n), fitted: did(s, 'fit_' + n), bound: offers(s, 'sever_' + n), awake: offers(s, 'dormant_' + n)});
    const coat = piece('coat'), gloves = piece('gloves');
    return {known: did(s, 'study'), coat, gloves, linked: [coat, gloves].every(q => q.bound && q.awake), shards: Math.min(6, s.stock?.shard || 0), donor: (s.stock?.donor || 0) > 0 || s.act === 'study'};
}
/** Pure: how much the inn's door has left, 0 to 3, from the crossings made and the mages' one reopening. */
export function doorOf(s) {
    const left = 3 - ['out_first', 'return_early', 'out_last'].filter(n => did(s, n)).length + (did(s, 'wait_for_link') ? 2 : 0) - (did(s, 'return_after_link') ? 1 : 0);
    return {left: clamp(left, 0, 3), tried: did(s, 'check_door'), sample: did(s, 'deliver_sample') ? 'table' : did(s, 'take_sample') ? 'hand' : 'shop'};
}
/** Pure: Alden's room, from the conversation so far. */
export const wardOf = s => ({console: !did(s, 'console_off'), chair: did(s, 'welcome_hannah')});

const LIVES = [
    [/^book\.hp\.lead/, [[/^/, s => /^take the train to\b/i.test(s.job || '') ? {kind: 'train', options: {}} : null]]], // eight hours on the way: neither the cupboard nor the castle
    [/^book\.ss\.apprentice/, [[/workroom/, s => ({kind: 'weaveroom', options: {weave: weaveOf(s)}})]]],
    [/^book\.sup\.lead/, [[/room$/, s => ({kind: 'ward', options: wardOf(s), sky: {hour: 15, weather: 'Rain'}})]]], // the life's own words: rain runs down the window
    [/^book\.twi\.door/, [[/stitchworks/, s => ({kind: 'stitchworks', options: doorOf(s), sky: {hour: 18.6}})], [/inn/, s => ({kind: 'inn', options: doorOf(s), sky: {hour: 18.6}})]]], // supper time, as its opening says
    ...MORE_LIVES, ...LOCAL_LIVES,
];
/** Pure: the picture a short life has of its own, with what the player has changed in it, or null. */
export function lifePicture(s) { const rooms = LIVES.find(([re]) => re.test(String(s.worldId || '')))?.[1], row = rooms?.find(([re]) => re.test(String(s.place || '').toLowerCase())); const picture = row?.[1](s); return picture ? {life: true, ...picture} : null; }

// ------------------------------------------------------------------ who they are
export const LIFE_LOOKS = {
    artisan: {skin: [222, 180, 150], hair: [44, 40, 52], top: [92, 98, 118], trim: [206, 176, 112], legs: [54, 56, 70], boots: [38, 36, 44]},
    attendant: {skin: [206, 158, 126], hair: [104, 104, 116], top: [70, 92, 96], trim: [150, 176, 170], legs: [58, 60, 70], boots: [40, 38, 44], coat: true},
    alden: {skin: [232, 190, 160], hair: [92, 62, 44], top: [178, 206, 214], trim: [132, 168, 186], legs: [178, 206, 214], boots: [232, 190, 160], scale: .8},
    nurse: {skin: [168, 118, 90], hair: [46, 34, 34], top: [92, 164, 160], trim: [226, 240, 238], legs: [84, 150, 148], boots: [236, 236, 236]},
    visitor: {skin: [226, 178, 146], hair: [150, 92, 54], top: [84, 96, 142], trim: [214, 170, 96], legs: [64, 66, 82], boots: [52, 46, 50]},
    innkeeper: {skin: [234, 192, 158], hair: [168, 116, 70], top: [226, 220, 204], trim: [92, 128, 92], legs: [104, 82, 72], boots: [78, 56, 46], coat: true},
    halfgiant: {skin: [198, 152, 118], hair: [92, 66, 48], top: [94, 112, 92], trim: [186, 160, 104], legs: [80, 72, 66], boots: [60, 48, 42], coat: true, beard: true, prop: 'staff', scale: 1.42},
    barmaid: {skin: [238, 200, 170], hair: [206, 96, 54], top: [88, 116, 164], trim: [236, 230, 214], legs: [88, 116, 164], boots: [70, 52, 46], coat: true},
    alchemist: {skin: [150, 104, 78], hair: [40, 30, 34], top: [148, 78, 92], trim: [230, 206, 150], legs: [70, 58, 68], boots: [50, 40, 42]},
};
const WHO = {iven: 'attendant', attendant: 'attendant', amanda: 'nurse', hannah: 'visitor', moore: 'halfgiant', lyonette: 'barmaid', octavia: 'alchemist'};
/** Pure: the look of someone a short life names, or null. */
export const lifeLook = id => { const name = String(id).split('.').at(-1); return LIFE_LOOKS[WHO[name]] || MORE_LOOKS[name] || LOCAL_LOOKS[name] || null; };
// School robes belong to the school; before it Harry has his cousin's old clothes, and his guardians wear what the street wears.
const HAND_ME_DOWN = {skin: [230, 188, 152], hair: [34, 30, 36], top: [126, 122, 112], trim: [98, 94, 88], legs: [84, 92, 112], boots: [96, 84, 76], scale: .84}, RED_HAIR = [204, 96, 48];
const SCHOOL = new Set(['greathall', 'dungeon', 'library', 'commonroom', 'dormitory', 'castle']);
/** Pure: what someone else in another world wears, in its own room, or null to leave the choice as it was. */
export function dressOf(worldId, kind, id) {
    const face = villagerLook(id), {skin, hair, scale} = face, as = look => ({...look, skin, hair, scale});
    if (/\bhp\b/.test(worldId)) return SCHOOL.has(kind) ? {...as(LOOKS.robe), scale: .86, ...(/\bron\b|weasley/.test(id) ? {hair: RED_HAIR} : {})} : face;
    return /\bri\b/.test(worldId) ? as(LOOKS.clan) : null;
}
// The coat and gloves are the ones on the stands: the same cloth and leather, on you instead.
const artisanIn = ({worn = []} = {}) => ({...LIFE_LOOKS.artisan, ...(worn.includes('book.ss.apprentice.coat') ? {top: [74, 84, 108], coat: true} : {}), ...(worn.includes('book.ss.apprentice.gloves') ? {gloves: [112, 84, 66]} : {})});
export const heroLook = (worldId, kind, state) => /\bhp\.lead/.test(worldId) ? SCHOOL.has(kind) ? {...LOOKS.robe, hair: HAND_ME_DOWN.hair, scale: .86} : HAND_ME_DOWN : /^book\.ss\.apprentice/.test(worldId) ? artisanIn(state) : /^book\.sup/.test(worldId) ? LIFE_LOOKS.alden : /^book\.twi/.test(worldId) ? LIFE_LOOKS.innkeeper : moreHero(worldId, kind) || localHero(worldId, state);

// ------------------------------------------------------------------ the rooms
/** The far side of the magic door, small: the place itself, dimmer as the door runs down, and bare wall once it cannot reach. */
function doorway(p, x, y, w, h, {left, tried}, far, near, rnd) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const post = Math.max(2, Math.round(w * .13));
    p.rect(x - post, y - h - post, w + post * 2, h + post, WOOD[1], near); p.rect(x - post, y - h - post, w + post * 2, 1, WOOD[4], near); p.rect(x - post, y - h - post, 1, h + post, WOOD[3], near); p.rect(x - 1, y - h, 1, h, WOOD[0], near); p.rect(x + w, y - h, 1, h, WOOD[0], near);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const X = x + i, Y = y - h + j, v = j / h, u = i / w; let c, glow = 0;
        if (!left) c = tried ? courses([[62, 58, 62], [84, 80, 82], [108, 102, 100], [130, 124, 118]], i, j, 6, 4, 5, .16) : mixColor([14, 12, 20], [30, 26, 38], noise(i / 3, j / 4, 4));
        else {
            const dim = [0, .5, .8, 1][left], shelf = Math.floor(v * 7), slot = Math.floor(i / 2.4), bottle = noise(slot * 3.7, shelf * 5.1, 6), floor = v > .8;
            c = far === 'shop' ? floor ? [126, 88, 60] : (v * 7) % 1 > .82 ? [84, 56, 44] : (v * 7) % 1 > .34 && bottle > .3 ? [[104, 208, 176], [226, 120, 92], [146, 142, 232], [240, 200, 96], [214, 118, 190]][Math.floor(bottle * 37) % 5] : [70, 60, 74]
                : floor ? [150, 104, 64] : Math.abs(u - .62) < .2 && v > .46 ? v > .58 && Math.abs(u - .62) < .13 ? [255, 176, 82] : [120, 108, 104] : Math.floor(i / 3) & 1 ? [156, 110, 70] : [142, 98, 62];
            c = mixColor([24, 22, 44], c, dim); glow = 128 + Math.round(60 * dim);
        }
        p.set(X, Y, c, near + 1, glow);
    }
    // The door itself, swung back against the wall on its hinges.
    const leaf = Math.max(4, Math.round(w * .42)), hinge = x + w + post; for (let i = 0; i < leaf; i++) { const u = i / leaf, top = y - h - Math.round(u * h * .05), foot = y + Math.round(u * h * .07); p.rect(hinge + i, top, 1, foot - top, i === leaf - 1 ? [186, 112, 84] : i % 4 === 3 ? [92, 42, 40] : [134, 64, 54], near + 2); for (const v of [.16, .8]) p.rect(hinge + i, y - h + h * v, 1, 1.4, [70, 66, 72], near + 2); } p.rect(hinge + leaf - 3, y - h * .46, 1.4, 2, GOLD, near + 3);
    p.gate = {x, y: y - h, w, h}; if (left) { p.light(x + w / 2, y - h * .5, h * 1.25, far === 'shop' ? [150, 226, 206] : [255, 186, 110], {power: .32 + left * .2, flicker: .12}); p.door = {x, y: y - h, w, h, left}; }
}
function table(p, x, y, w, s, near) { p.rect(x - w / 2, y - 13 * s, w, 3 * s + 1, WOOD[3], near); p.rect(x - w / 2, y - 13 * s, w, 1, WOOD[4], near + 1); for (const d of [-.42, .38]) p.rect(x + w * d, y - 10 * s, Math.max(2, 2.4 * s), 10 * s, WOOD[1], near - 1); }
function stool(p, x, y, s, near) { p.rect(x - 4 * s, y - 8 * s, 8 * s, 2, WOOD[2], near); p.rect(x - 3 * s, y - 7 * s, 1, 7 * s, WOOD[1], near); p.rect(x + 2 * s, y - 7 * s, 1, 7 * s, WOOD[1], near); }
function bottle(p, x, y, s, near) { const r = Math.max(1.4, 2.6 * s); p.disc(x, y - r, r, [110, 226, 190], near, 200); p.rect(x - .5, y - r * 2 - 2 * s, 1, 2 * s + 1, [206, 232, 226], near); p.set(x, y - r * 2 - 2 * s - 1, [150, 104, 66], near); p.light(x, y - r, 15 * s + 5, [110, 226, 190], {power: .7, flicker: .2}); }

const PAINT = {
    // A rented room in the waking world: bare panels, one cold lamp, the blind down, and the work laid out under a warm one.
    weaveroom(p, rnd, season, {weave = weaveOf({})} = {}) {
        const W = p.w, H = p.h, s = H / 186, box = {hw: Math.min(W * .34, H * .84), ht: H * .33, hb: H * .2, vy: H * .46}, wall = [[50, 54, 68], [66, 70, 86], [82, 88, 104], [100, 106, 120], [122, 128, 138]], boards = [[44, 42, 52], [60, 58, 68], [78, 74, 82], [98, 92, 96]]; p.indoors = 'hall';
        const wide = .42, top = -.8, sill = -.02;
        castRoom(p, box, c => {
            const near = nearOf(c.k), {x, y} = c; if (c.hit === 'floor') { p.set(x, y, floorTone(boards, c, 6, 4), near + 8); return; }
            if (c.hit === 'roof') { const lamp = Math.abs(c.X) < .12 && c.Z < .86 && c.Z > .5; p.set(x, y, lamp ? [226, 238, 248] : tone(wall, .16 - (Math.abs((c.X * 2 + 4) % 1) < .04 ? .1 : 0)), near, lamp ? 220 : 0); return; }
            if (c.hit === 'back' && Math.abs(c.X) < wide && c.Y > top && c.Y < sill) {
                const a = (c.X + wide) / (wide * 2), b = (c.Y - top) / (sill - top); if (Math.abs(a - .5) < .012 || b > .96) { p.set(x, y, wall[0], near); return; }
                // The life never says what hour it is, so the blind is down.
                const slat = (b * 13) % 1; p.set(x, y, tone([[96, 90, 92], [136, 126, 118], [176, 164, 146], [206, 194, 170]], slat < .16 ? 0 : .5 + slat * .4 - Math.abs(a - .5) * .16), near); return;
            }
            const frame = c.hit === 'back' && Math.abs(c.X) < wide + .03 && c.Y > top - .05 && c.Y < sill + .05, a = c.hit === 'side' ? c.Z * 5 : c.X * 2.5 + 5, seam = a % 1 < .03 || Math.abs(c.Y + .02) < .02, bolt = Math.abs(a % 1 - .1) < .03 && Math.abs(Math.abs(c.Y) - .8) < .03;
            p.set(x, y, frame ? wall[4] : seam ? wall[0] : bolt ? wall[1] : tone(wall, clamp(.46 + (noise(Math.floor(a) * 5.3, Math.floor(c.Y + 1) * 3, 5) - .5) * .16 - (c.Y > .82 ? .2 : 0))), near);
        });
        const g = Math.round(H * .845), sx = Math.round(W * .245), gx = Math.round(W * .36), deskX = Math.round(W * .7);
        p.rect(W * .04, box.vy - box.ht * .5, 1, 1, wall[4], 120); p.light(W / 2, H * .1, 150 * s + 20, [196, 218, 244], {power: .62, halo: false});
        // The coat on its stand and the gloves on theirs. A piece you are wearing is not here.
        p.rect(sx - 8 * s, g - 2, 16 * s, 3, [40, 40, 50], 216); p.rect(sx - 1, g - 52 * s, 2, 52 * s, [70, 72, 86], 214); p.rect(sx - 9 * s, g - 50 * s, 18 * s, 2, [96, 98, 112], 214);
        if (weave.coat.here) for (let j = 0; j < 42 * s; j++) { const t = j / (42 * s), half = (t < .12 ? 6 + t * 38 : 10.4 + t * 3.4) * s; for (let i = -half; i <= half; i++) { const split = Math.abs(i) < .7 && t > .3, edge = i < -half + 1.2; p.set(sx + i, g - 49 * s + j, split ? [30, 32, 44] : shade([74, 84, 108], (edge ? 1.45 : 1) * (1.05 - Math.abs(i) / half * .22 + (noise(i / 2, j / 6, 3) - .5) * .2)), 218); } } if (weave.coat.here) for (const d of [-1, 1]) for (let j = 0; j < 26 * s; j++) p.rect(sx + d * (11 + j * .1) * s - (d < 0 ? 3 * s : 0), g - 45 * s + j, 3.4 * s, 1, shade([64, 74, 98], d < 0 ? 1.25 : .82), 219);
        p.rect(gx - 9 * s, g - 24 * s, 18 * s, 2, WOOD[3], 216); p.rect(gx - 1, g - 22 * s, 2, 22 * s, WOOD[1], 215); p.rect(gx - 5 * s, g - 2, 10 * s, 2, WOOD[1], 216);
        if (weave.gloves.here) for (const d of [-7, 1.4]) { const x = gx + d * s, w = 5.6 * s; p.rect(x, g - 37 * s, w, 13 * s, [112, 84, 66], 218); p.rect(x, g - 37 * s, 1, 13 * s, [164, 128, 98], 218); p.rect(x, g - 28 * s, w, 2 * s, [178, 144, 92], 219); for (const f of [.36, .7]) p.rect(x + w * f, g - 37 * s, 1, 5 * s, [70, 52, 46], 219); p.rect(d < 0 ? x - 2 * s : x + w, g - 33 * s, 2 * s, 4 * s, [112, 84, 66], 218); }
        // A rug, and the thread and tools of the trade on the wall where the desk stands.
        p.mass(W * .52, g + 9 * s, 62 * s, 8 * s, [[92, 52, 58], [122, 72, 66]], 206, .1, 3); p.mass(W * .52, g + 9 * s, 50 * s, 5 * s, [[142, 96, 74], [158, 112, 84]], 207, .1, 3);
        const wx = deskX + 6 * s, wy = g - 74 * s; for (const [row, n] of [[0, 7], [13, 6]]) { p.rect(wx - 4 * s, wy + row * s, 58 * s, 2, WOOD[3], 202); p.rect(wx - 4 * s, wy + row * s + 2, 58 * s, 1, WOOD[0], 202); for (let i = 0; i < n; i++) { const c = [[196, 84, 78], [220, 178, 98], [104, 150, 158], [214, 206, 188], [132, 104, 160], [118, 150, 98]][(i * 5 + row) % 6], x = wx + (i * 8 - 1) * s; p.rect(x, wy + (row - 6) * s, 5 * s, 6 * s, c, 203); p.rect(x, wy + (row - 6) * s, 1, 6 * s, shade(c, 1.3), 203); p.rect(x - 1, wy + (row - 6.6) * s, 5 * s + 2, 1, WOOD[4], 204); p.rect(x - 1, wy + row * s - 1, 5 * s + 2, 1, WOOD[1], 204); } }
        const dw = 74 * s, dy = g - 20 * s; p.rect(deskX - dw / 2, dy, dw, 3 * s + 1, [104, 108, 120], 220); p.rect(deskX - dw / 2, dy, dw, 1, [156, 162, 172], 221); for (const d of [-.46, .42]) p.rect(deskX + dw * d, dy + 3 * s, 3 * s, 17 * s, [58, 60, 72], 219); p.rect(deskX + dw * .12, dy + 3 * s, dw * .3, 10 * s, [74, 78, 92], 219); p.rect(deskX + dw * .24, dy + 7 * s, 4 * s, 1, [156, 162, 172], 220);
        p.rect(deskX + dw * .4, dy - 18 * s, 1, 18 * s, [156, 162, 172], 219); p.rect(deskX + dw * .26, dy - 19 * s, dw * .15, 2, [156, 162, 172], 219); p.rect(deskX + dw * .22, dy - 18 * s, 8 * s, 3 * s, [60, 64, 78], 220); p.light(deskX + dw * .2, dy - 10 * s, 46 * s + 6, [255, 220, 160], {power: .95});
        for (let i = 0; i < weave.shards; i++) { const x = deskX - dw * .4 + i * 6 * s, tall = (9 - (i % 2) * 2.4) * s; for (let j = 0; j < tall; j++) { const half = Math.min(j * .5, 1.9 * s); p.rect(x - half, dy - tall + j, half * 2 + 1, 1, [150, 206, 236], 222, 170); } p.set(x, dy - tall * .6, [240, 252, 255], 223, 230); p.light(x, dy - 4 * s, 12 * s + 4, [140, 200, 240], {power: .6, flicker: .2}); }
        if (weave.donor) { p.disc(deskX + dw * .06, dy - 6.4 * s, 5.6 * s, [58, 52, 66], 221); p.disc(deskX + dw * .06, dy - 6.4 * s, 4.4 * s, [82, 74, 88], 222); p.rect(deskX + dw * .02, dy - 1, 6 * s, 1, [40, 38, 46], 222); }
        p.weave = {coat: {x: sx, y: g - 48 * s, w: 11.5 * s, h: 38 * s, open: true}, gloves: {x: gx, y: g - 37 * s, w: 7 * s, h: 12 * s, open: true}, donor: weave.donor ? {x: deskX + dw * .06, y: dy - 10.6 * s, w: 4.2 * s, h: 8.4 * s} : null, pattern: {x: deskX - dw * .27, y: dy - 44 * s, w: 13 * s, h: 24 * s}, s};
        p.placed = {attendant: [.58, -5], iven: [.58, -5]};
    },
    // Alden's room. The rain is on the glass, the console is lit until you switch it off, and whoever you let in comes in.
    ward(p, rnd, season, {console: lit = true, chair = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * .66), wall = [[160, 186, 184], [174, 198, 194]], F = Math.round(H * .86); p.indoors = 'room'; p.window = true; p.hazeAmount = .05;
        for (let y = 0; y < g; y++) for (let x = 0; x < W; x++) p.set(x, y, shade(wall[y > g * .56 ? 0 : 1], .96 + noise(x / 30, y / 24, 3) * .08), 196); const band = Math.round(g * .56); p.rect(0, band, W, 3 * s + 1, [236, 240, 234], 198);
        for (let i = 0, x = 6 * s; x < W; i++, x += 15 * s) { const c = [[240, 196, 104], [226, 136, 118], [122, 160, 208]][i % 3], y = band - 6 * s; p.disc(x, y, 2.4 * s, c, 197); p.rect(x - 3.4 * s, y - .5, 6.8 * s, 1, c, 197); p.rect(x - .5, y - 3.4 * s, 1, 6.8 * s, c, 197); }
        for (let y = g; y < H; y++) for (let x = 0; x < W; x++) { const u = (x - W / 2) / (1 + (y - g) / (H - g) * 1.3), z = 11 * Math.log2(1 + (y - g) / (H - g)); p.set(x, y, shade((Math.floor(u / (20 * s)) + Math.floor(z / 3)) & 1 ? [170, 178, 176] : [186, 194, 190], .94 + noise(x / 3, y, 4) * .08), 226); } p.rect(0, g - 5 * s, W, 5 * s, [120, 146, 146], 199);
        const ww = Math.round(76 * s + 8), wh = Math.round(58 * s + 4), wx = Math.round(W * .52 - ww / 2), wy = Math.round(Math.max(2, band - 72 * s)); p.rect(wx - 3, wy - 3, ww + 6, wh + 6, [234, 238, 234], 200);
        for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) { const t = x / ww * 7, high = 1 - .24 - noise(Math.floor(t) * 4.1, 2, 5) * .42; if (y / wh > high) { const on = x % 4 < 2 && y % 5 < 2 && noise(x, y, 7) > .5; p.set(wx + x, wy + y, on ? [236, 214, 160] : shade([104, 118, 132], .9 + noise(Math.floor(t), 1, 2) * .2), 46, on ? 100 : 0); } else sky(p, wx + x, wy + y); } p.rect(wx + ww / 2, wy, 2, wh, [234, 238, 234], 201); p.rect(wx - 5, wy + wh + 2, ww + 10, 2, [214, 220, 216], 201); p.pane = {x: wx, y: wy, w: ww, h: wh}; p.horizon = wy + wh;
        // The bed, head to the left, and the wombat tucked in beside whoever is in it.
        const bx = Math.round(W * .2), bw = Math.round(96 * s + 12), by = F - 14 * s; p.rect(bx - 4 * s, by - 26 * s, 4 * s, 38 * s, [196, 206, 210], 214); p.rect(bx - 4 * s, by - 26 * s, 1, 38 * s, [236, 242, 244], 214); p.rect(bx + bw, by - 10 * s, 3 * s, 22 * s, [196, 206, 210], 214); p.rect(bx, by, bw, 5 * s, [148, 160, 168], 214); for (const d of [.06, .9]) { p.rect(bx + bw * d, by + 5 * s, 2, 7 * s, [120, 130, 140], 213); p.disc(bx + bw * d, F - 1, 1.6, [70, 74, 84], 213); }
        p.rect(bx, by - 7 * s, bw, 7 * s + 1, [240, 244, 244], 215); for (let j = 0; j < 11 * s; j++) p.rect(bx + 1, by - 18 * s + j, (14 - j * .3) * s, 1, [250, 250, 248], 216); p.rect(bx + 27 * s, by - 10 * s, bw - 27 * s, 11 * s, [112, 158, 190], 217); p.rect(bx + 27 * s, by - 10 * s, bw - 27 * s, 1, [168, 204, 224], 217); for (let x = bx + 33 * s; x < bx + bw; x += 11 * s) p.rect(x, by - 9 * s, 1, 9 * s, [96, 140, 174], 217); p.rect(bx + 27 * s, by - 10 * s, 5 * s, 11 * s, [226, 236, 240], 218);
        const mx = bx + 41 * s, my = by - 10 * s, fur = [[104, 78, 62], [138, 106, 84], [168, 134, 106]]; p.mass(mx, my - 4.6 * s, 7.6 * s, 5.4 * s, fur, 224, .04, 3); p.disc(mx - 5.4 * s, my - 6.4 * s, 4.2 * s, fur[1], 225); for (const d of [-8.2, -3.4]) p.disc(mx + d * s, my - 10.4 * s, 1.5 * s, fur[0], 225); p.disc(mx - 8 * s, my - 5.4 * s, 1.9 * s, fur[2], 226); p.set(mx - 9 * s, my - 6 * s, INK, 227); p.set(mx - 6 * s, my - 7.6 * s, INK, 227); for (const d of [-3, 5]) p.rect(mx + d * s, my - 1.4 * s, 3 * s, 1.6 * s, fur[0], 225);
        const px = bx - 11 * s; p.rect(px, F - 66 * s, 1, 66 * s, [186, 196, 202], 212); p.rect(px - 4 * s, F - 66 * s, 8 * s, 1, [186, 196, 202], 212); p.rect(px - 5 * s, F - 64 * s, 4 * s, 9 * s, [206, 226, 236], 213); p.rect(px - 5 * s, F - 60 * s, 4 * s, 5 * s, [170, 206, 226], 213);
        // The chair by the bed, and the door to the corridor, where staff can be seen waiting.
        const cx = bx + bw + 19 * s; p.rect(cx - 6 * s, F - 13 * s, 14 * s, 3 * s, [206, 146, 88], 210); p.rect(cx + 6 * s, F - 29 * s, 3 * s, 19 * s, [206, 146, 88], 210); for (const d of [-5, 6]) p.rect(cx + d * s, F - 10 * s, 2, 10 * s, [120, 128, 136], 209);
        const dx = Math.round(W * .84), dw = Math.round(34 * s + 4), dh = Math.round(76 * s); p.rect(dx - dw / 2 - 3, g + 6 * s - dh - 3, dw + 6, dh + 3, [236, 240, 238], 202); p.rect(dx - dw / 2, g + 6 * s - dh, dw, dh, [214, 206, 178], 60, 190); p.rect(dx - dw / 2, g + 6 * s - dh * .3, dw, 2, [170, 164, 142], 61, 150); p.rect(dx - dw / 2, g + 6 * s - 6 * s, dw, 6 * s, [166, 162, 146], 61, 150); p.rect(dx + dw / 2, g + 6 * s - dh, 7 * s, dh + 4 * s, [150, 116, 86], 204); p.rect(dx + dw / 2 + 5 * s, g - dh * .44, 1, 3, GOLD, 205); p.light(dx, g - dh * .3, 56 * s, [255, 236, 190], {power: .5, halo: false});
        p.seat = {x: bx + 21 * s, y: by - 1 * s, blanket: by - 10 * s, lit}; for (const u of [.2, .8]) { p.rect(W * u - 15 * s, 0, 30 * s, 2, [250, 252, 246], 199, 240); p.light(W * u, 2, 190 * s, [255, 246, 226], {power: .62, halo: false}); } if (lit) p.light(bx + 28 * s, by - 13 * s, 20 * s + 4, [130, 220, 190], {power: .7, flicker: .4});
        p.placed = {amanda: [(dx - dw * .62) / W, -3], hannah: chair ? [(cx + 1 * s) / W, -1, 'sit'] : [dx / W, -6]};
    },
    // Supper at the inn: the hearth, the long windows over the grass, and a door that opens on another city.
    inn(p, rnd, season, door = doorOf({})) {
        const W = p.w, H = p.h, s = H / 186, box = {hw: Math.min(W * .36, H * .9), ht: H * .34, hb: H * .2, vy: H * .46}; p.indoors = 'room'; p.window = true;
        const wins = [-.62, -.3, .02], pane = (X, Y) => { const m = wins.find(m => Math.abs(X - m) < .125); return m !== undefined && Y > -.66 && Y < .06 ? [(X - m) / .125, (Y + .66) / .72] : null; };
        castRoom(p, box, c => {
            const near = nearOf(c.k), {x, y} = c; if (c.hit === 'floor') { p.set(x, y, floorTone(WOOD, c, 9, 7), near + 8); return; } if (c.hit === 'roof') { p.set(x, y, Math.abs((c.Z * 5) % 1 - .5) < .1 || Math.abs(c.X) < .03 ? WOOD[2] : tone(WOOD, .08 + noise(c.X * 16, c.Z * 20, 3) * .22), near); return; }
            const hit = c.hit === 'back' ? pane(c.X, c.Y) : null; if (hit) { const [a, b] = hit; if (Math.abs(a) > .88 || Math.abs(a) < .07 || b < .05 || b > .94 || Math.abs(b - .5) < .03) { p.set(x, y, WOOD[1], near); return; } const hill = .7 + Math.sin(c.X * 7) * .07; if (b > hill) p.set(x, y, tone([[70, 96, 54], [94, 122, 62], [124, 148, 76]], clamp(noise(x / 2, y / 2, 3) + (b - hill))), 60); else sky(p, x, y); return; }
            const a = c.hit === 'side' ? c.Z * 14 : c.X * 9 + 9, f = a % 1; p.set(x, y, c.Y > .88 || c.Y < -.93 ? WOOD[1] : f < .07 ? WOOD[0] : tone(WOOD, clamp(.4 + noise(Math.floor(a) * 3.1, c.Y * 2, 6) * .34 + (noise(a * 7, c.Y * 9, 4) - .5) * .18)), near);
        }); p.horizon = Math.round(box.vy + box.ht * .04);
        const g = Math.round(box.vy + box.hb), F = Math.round(H * .86), fx = W / 2 - box.hw * 1.24, sc = s * 1.22;
        p.rect(fx - 19 * sc, F - 2 - 52 * sc, 38 * sc, 52 * sc, [104, 98, 98], 200); for (let i = 0; i < 54; i++) p.rect(fx - 19 * sc + rnd.range(0, 34) * sc, F - 3 - rnd.range(2, 50) * sc, 4 * s + 1, 2, rnd.pick([[84, 80, 84], [126, 118, 114], [146, 136, 126]]), 200); p.rect(fx - 21 * sc, F - 55 * sc, 42 * sc, 3 * s + 1, WOOD[3], 202); p.rect(fx - 12 * sc, F - 2 - 25 * sc, 24 * sc, 25 * sc, [26, 16, 18], 201); fire(p, fx, F - 3, 206, 1.5 * Math.max(.7, s)); for (const [d, c] of [[-13, [204, 176, 104]], [-6, [120, 154, 170]], [9, [190, 96, 80]]]) p.rect(fx + d * sc, F - 60 * sc, 3 * s + 1, 5 * sc, c, 203);
        // The door stands by itself against the wall, away from the way outside.
        const dx = W / 2 + box.hw * .42; doorway(p, dx, g + 9 * s, 30 * s + 3, 62 * s, door, 'shop', 150, rnd);
        const bar = W / 2 + box.hw * 1.02; p.rect(bar, F - 27 * s, W - bar, 3 * s + 1, WOOD[4], 214); p.rect(bar + 2, F - 24 * s, W - bar, 24 * s, WOOD[2], 213); for (let x = bar + 3; x < W; x += 9 * s) p.rect(x, F - 23 * s, 1, 22 * s, WOOD[1], 214); for (let i = 0; i < 4; i++) { const x = bar + (8 + i * 10) * s; p.rect(x, F - 33 * s, 5 * s, 6 * s, i % 2 ? [186, 158, 110] : [150, 116, 82], 215); p.rect(x, F - 33 * s, 5 * s, 1, [240, 234, 214], 216); }
        const tx = W * .335, ty = F - 5 * s; table(p, tx, ty, 46 * s, s, 208); for (const d of [-16, 17]) stool(p, tx + d * s, ty + 4 * s, s, 212); for (const [d, c] of [[-13, [222, 214, 196]], [9, [222, 214, 196]]]) p.rect(tx + d * s, ty - 14 * s, 6 * s, 1.4, c, 210); p.rect(tx - 2 * s, ty - 18 * s, 1.4, 5 * s, [236, 228, 206], 210); p.set(tx - 2 * s, ty - 19 * s, [255, 214, 120], 211, 230); p.light(tx - 2 * s, ty - 19 * s, 40 * s + 4, [255, 196, 112], {power: .8, flicker: .5}); if (door.sample === 'table') bottle(p, tx + 4 * s, ty - 13 * s, s, 212);
        // A board of little pieces, half played, on the small table: Erin leaves one out.
        const qx = W * .69, qy = F + 11 * s; table(p, qx, qy, 26 * s, s, 232); for (let i = 0; i < 8; i++) p.rect(qx - 9 * s + i * 2.3 * s, qy - 14 * s, 2.3 * s, 1.4, i & 1 ? [232, 220, 190] : [84, 58, 46], 234); for (const [d, h, c] of [[-7, 4, [236, 226, 200]], [-2, 5, [66, 46, 42]], [3, 4, [236, 226, 200]], [7, 3, [66, 46, 42]]]) p.rect(qx + d * s, qy - (14 + h) * s, 1.6, h * s, c, 235);
        for (const a of [-.5, .1]) { const x = W / 2 + a * box.hw, y = box.vy - box.ht * .8; p.rect(x, 0, 1, y, INK, 126); p.rect(x - 7 * s, y, 14 * s, 2, WOOD[1], 128); for (const d of [-6, 0, 5]) { p.rect(x + d * s, y - 3 * s, 1.4, 3 * s, [236, 228, 206], 129); p.set(x + d * s, y - 4 * s, [255, 220, 130], 130, 230); } p.light(x, y, 74 * s, [255, 194, 112], {power: .7, flicker: .2}); }
        p.placed = {moore: [(dx - 21 * s) / W, -7], lyonette: [Math.min(.94, (bar + 20 * s) / W), -12, 'stand', true, F - 27 * s]}; p.spots = [[.2, -4], [.88, -6], [.4, -8], [.1, -4]];
    },
    // Octavia's shop in Celum: bottles to the ceiling, cloth on the roll, and the same door from its other side.
    stitchworks(p, rnd, season, door = doorOf({})) {
        const W = p.w, H = p.h, s = H / 186, box = {hw: Math.min(W * .32, H * .8), ht: H * .33, hb: H * .2, vy: H * .46}, wall = [[56, 48, 64], [74, 62, 78], [92, 78, 90], [112, 96, 102]]; p.indoors = 'hall'; p.window = true;
        castRoom(p, box, c => { const near = nearOf(c.k), {x, y} = c; if (c.hit === 'floor') { p.set(x, y, floorTone(WOOD, c, 12, 9), near + 8); return; } if (c.hit === 'roof') { p.set(x, y, Math.abs((c.Z * 6) % 1 - .5) < .1 ? WOOD[2] : WOOD[0], near); return; } const a = c.hit === 'side' ? c.Z * 16 : c.X * 10 + 10; p.set(x, y, c.Y > .5 ? a % 1 < .1 ? WOOD[0] : WOOD[2] : tone(wall, clamp(.42 + (noise(Math.floor(a) * 2.7, 3, 4) - .5) * .2 + (a % 1 < .06 ? -.2 : 0))), near); });
        const g = Math.round(box.vy + box.hb), F = Math.round(H * .845), hues = [[104, 208, 176], [226, 120, 92], [146, 142, 232], [240, 200, 96], [214, 118, 190], [120, 182, 232], [168, 214, 110]];
        const fill = (x, y, wide) => { for (let i = 0; i < wide - 3;) { const n = rnd.range(7, 12.5) * Math.max(.7, s), c = rnd.pick(hues), lit = rnd() > .7; jar(p, x + i, y, n, 121, shade(c, .9), lit ? 180 : 0); if (lit) p.light(x + i + 1, y - n / 2, 14 * s + 4, c, {power: .55}); i += n * .7 + rnd.int(1, 2); } };
        const x0 = Math.round(W / 2 - box.hw * .28), wide = Math.round(box.hw * 1.22); shelf(p, x0, box.vy - box.ht * .62, wide, 4, Math.max(8, 17 * s), 118, rnd, fill);
        const dx = W / 2 - box.hw * .86; doorway(p, dx, g + 10 * s, 30 * s + 3, 62 * s, door, 'inn', 150, rnd);
        for (let i = 0; i < 6; i++) { const x = W * .025 + i * 7 * s, tall = (34 + (i * 7 % 13)) * s, c = [[176, 70, 74], [82, 118, 154], [206, 176, 112], [112, 142, 92], [142, 96, 150], [214, 206, 190]][i]; p.rect(x, F - tall, 6 * s, tall, c, 206); p.rect(x, F - tall, 1, tall, shade(c, 1.35), 206); p.disc(x + 3 * s, F - tall, 3 * s, shade(c, .74), 207); p.set(x + 3 * s, F - tall, WOOD[3], 208); }
        const cx = W * .73, cw = 92 * s, cy = F - 23 * s; p.rect(cx - cw / 2, cy, cw, 3 * s + 1, WOOD[4], 220); p.rect(cx - cw / 2 + 2, cy + 3 * s, cw - 4, 21 * s, WOOD[2], 218); for (let i = 0; i < 5; i++) p.rect(cx - cw / 2 + (6 + i * 18) * s, cy + 6 * s, 13 * s, 13 * s, WOOD[1], 219); p.fumes = [];
        const pot = (o, r, c) => { const x = cx + o * s, y = cy; p.disc(x, y - r * s, r * s + .4, c, 222, 190); p.rect(x - .7, y - r * 2.7 * s, 1.6, r * .9 * s, [206, 224, 226], 222); p.light(x, y - r * s, 17 * s + 4, c, {power: .7}); return {x, y: y - r * 2.7 * s, r: 1.8 * s, tall: 28 * s, color: c}; }; p.fumes.push(pot(20, 4.6, [226, 120, 92])); pot(33, 3.4, [146, 142, 232]); p.rect(cx - 6 * s, cy - 2, 15 * s, 2, [230, 222, 198], 221); p.rect(cx + 10 * s, cy - 5 * s, 1, 5 * s, [186, 190, 198], 221); if (door.sample === 'shop') bottle(p, cx - 26 * s, cy, s * 1.15, 224);
        for (const a of [-.34, .5]) { const x = W / 2 + a * box.hw, y = box.vy - box.ht * .9; p.rect(x, 0, 1, y, INK, 126); p.mass(x, y + 3 * s, 4 * s + 1, 5 * s + 1, [[214, 150, 76], [255, 206, 122]], 130, .05, 2); p.light(x, y + 4 * s, 84 * s, [255, 206, 132], {power: .95, flicker: .15}); }
        // The place's own description, shown from the first visit, says she works here, so she is drawn before you are introduced.
        p.keeper = 'octavia'; p.placed = {octavia: [(cx + 2 * s) / W, -12, 'stand', true, cy - 1]}; p.spots = [[.55, -4], [.9, -4], [.3, -5], [.1, -4]];
    },
    // The compartment on the way north: two facing benches, your trunk in the rack, and a window the country goes past.
    train(p, rnd) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * .7), F = Math.round(H * .86), red = [[74, 26, 34], [112, 38, 44], [146, 54, 56], [178, 82, 74]]; p.indoors = 'room'; p.window = true; p.hazeAmount = .05;
        for (let y = 0; y < g; y++) for (let x = 0; x < W; x++) { const board = Math.floor(x / (13 * s + 3)); p.set(x, y, x % Math.round(13 * s + 3) === 0 ? WOOD[0] : tone(WOOD, clamp(.42 + (noise(board * 3.3, y / 40, 4) - .5) * .28)), 200); }
        for (let y = g; y < H; y++) for (let x = 0; x < W; x++) { const d = (y - g) / (H - g), lane = (x - W / 2) / (15 + d * 16); p.set(x, y, Math.abs(lane) < 2.1 ? tone(red, .2 + (Math.abs(lane) > 1.9 ? .5 : 0) + noise(x / 7, y / 3, 3) * .06) : tone(WOOD, clamp(.2 + noise(Math.floor(lane), y / 30, 7) * .24)), 226); }
        // The window, wide as the wall between the benches.
        const ww = Math.round(Math.min(W * .5, 250 * s)), wh = Math.round(84 * s), wx = Math.round(W / 2 - ww / 2), wy = Math.round(g - 8 * s - wh); p.rect(wx - 4, wy - 4, ww + 8, wh + 8, WOOD[4], 204); p.rect(wx - 2, wy - 2, ww + 4, wh + 4, WOOD[1], 205);
        for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) sky(p, wx + x, wy + y); p.rect(wx - 7, wy + wh + 3, ww + 14, 3 * s + 1, WOOD[3], 206); p.rect(wx, wy + wh * .2, ww, 1, GOLD, 206); p.ride = {x: wx, y: wy, w: ww, h: wh, s}; p.horizon = wy + Math.round(wh * .62);
        for (const d of [-1, 1]) for (let j = -3; j < wh + 2; j++) { const wide = (11 + Math.sin(j / wh * 3) * 3) * s; for (let i = 0; i < wide; i++) p.set(d < 0 ? wx - 2 + i : wx + ww + 1 - i, wy + j, shade(red[2], .72 + .4 * Math.sin(i * 1.1 + 1)), 208); }
        // The rack above, and the trunk up there.
        for (const y of [wy - 13 * s, wy - 10 * s]) p.rect(W * .06, y, W * .88, 1, GOLD, 207); for (let x = W * .08; x < W * .94; x += 26 * s) p.rect(x, wy - 13 * s, 1, 7 * s, GOLD, 207);
        const tx = W * .24, ty = wy - 13 * s; p.rect(tx, ty - 15 * s, 40 * s, 15 * s, [58, 78, 82], 209); p.rect(tx, ty - 15 * s, 40 * s, 1, [118, 146, 146], 210); for (const u of [.18, .76]) p.rect(tx + 40 * s * u, ty - 15 * s, 2, 15 * s, [168, 122, 76], 210); p.rect(tx + 18 * s, ty - 9 * s, 3 * s, 3 * s, GOLD, 211);
        // The benches face each other, seen from the corridor door.
        for (const d of [-1, 1]) { const back = W / 2 + d * (ww / 2 + 27 * s), x0 = d < 0 ? back : back - 12 * s; p.rect(x0, F - 62 * s, 12 * s, 58 * s, red[1], 214); p.rect(x0, F - 62 * s, 12 * s, 2, red[3], 215); p.rect(d < 0 ? x0 + 11 * s : x0, F - 62 * s, 1, 42 * s, red[3], 215); for (let j = 0; j < 3; j++) p.disc(x0 + 6 * s, F - (52 - j * 13) * s, 1, red[0], 216); const sx = d < 0 ? x0 : x0 - 24 * s; p.rect(sx, F - 20 * s, 36 * s, 9 * s, red[2], 216); p.rect(sx, F - 20 * s, 36 * s, 1, red[3], 217); p.rect(sx + 2 * s, F - 11 * s, 32 * s, 9 * s, WOOD[1], 215); p.rect(x0 - 2 * s, F - 66 * s, 16 * s, 4 * s, WOOD[4], 217); if (d < 0) p.ride.seat = {x: x0 + 21 * s, y: F - 20 * s}; }
        for (const u of [.13, .87]) { const x = W * u, y = wy + 16 * s; p.rect(x - 1, y, 2, 7 * s, GOLD, 210); p.disc(x, y - 2 * s, 4.4 * s + .6, [255, 226, 160], 211, 100); p.light(x, y, 84 * s, [255, 198, 120], {atNight: true, power: 1.2, flicker: .1}); }
        p.placed = {};
    },
};
Object.assign(PAINT, MORE_ROOMS, LOCAL_ROOMS); addPlaces(PAINT);
export const LIFE_KINDS = Object.freeze(Object.keys(PAINT));

// ------------------------------------------------------------------ what moves in them
/** Threads of a weave over a piece, `share` of it laid from the hem up. An awake bond shines and breathes; a quiet one only shows its lines. */
function lattice(put, box, {share = 1, awake = false, faint = false, torn = false}, t) {
    const {x, y, w, h} = box, step = Math.max(4, Math.round(w * (box.open ? .95 : .55))); for (let j = 0; j < h; j++) {
        if (1 - j / h > share) continue; const row = Math.round(y + j), fresh = share < 1 && 1 - j / h > share - 2.4 / h; for (let i = -Math.floor(w); i <= w; i++) {
            const a = ((i + j) % step + step) % step === 0, b = ((i - j) % step + step) % step === 0; if (!a && !b || torn && noise(i * .7, j * .7, 3) < .5) continue; const wave = awake ? .74 + .26 * Math.sin(t * 2.2 - j * .32) : 1;
            put(x + i, row, a && b ? [255, 246, 214] : awake ? THREAD : faint ? QUIET : mixColor(QUIET, THREAD, .5), fresh ? 1 : (a && b ? .95 : .72) * (faint ? .55 : 1) * wave);
        }
    }
}
/** The moving part of a short life's room, drawn behind the people. */
export function drawLife(out, still, t, state) {
    const {w, h, painting: p} = still, put = (x, y, c, a) => { if (a > 0) blend(out, w, h, Math.round(x), Math.round(y), c, Math.min(1, a)); }, glow = (x, y, r, c, k) => { for (let j = -r | 0; j <= r; j++) for (let i = -r | 0; i <= r; i++) { const e = Math.hypot(i, j) / r; if (e < 1) put(x + i, y + j, c, (1 - e) ** 2 * k); } };
    if (p.weave) {
        const v = weaveOf(state), {coat, gloves, donor, pattern, s} = p.weave, far = clamp(state.progress ?? 0), act = state.act || '';
        if (donor) lattice(put, donor, {torn: !v.known && act !== 'study', faint: !v.known, share: act === 'study' ? Math.max(.12, far) : 1}, t);
        // What you have learned hangs over the desk as the pattern itself; before that there is nothing to hang.
        if (v.known || act === 'study') { const share = v.known ? 1 : far, {x, y, w: a, h: b} = pattern; for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const at = (i * 6 + k) / 36; if (at > share) continue; const u = (k / 5 - .5) * 2, q = i / 5, bob = Math.sin(t * .9 + i) * .6; put(x + u * a, y + q * b + bob, [255, 246, 214], .95); for (let n = 1; n < 7; n++) { const z = n / 7; if (k < 5 && i < 5) put(x + (u + z * .4) * a, y + (q + z / 5) * b + bob, THREAD, .5); if (k > 0 && i < 5) put(x + (u - z * .4) * a, y + (q + z / 5) * b + bob, THREAD, .5); } } }
        for (const [n, box] of [['coat', coat], ['gloves', gloves]]) { const q = v[n], now = act === 'fit_' + n; if (!q.here || !q.fitted && !now) continue; lattice(put, box, {share: now && !q.fitted ? Math.max(.05, far) : 1, awake: q.awake, faint: q.bound && !q.awake}, t); if (q.awake) glow(box.x, box.y + box.h * .5, box.h * .8, THREAD, .2 + .05 * Math.sin(t * 2.2)); }
        // An active bond is a thread from one piece to the other. Asleep or severed on either side, it is not there.
        if (v.linked && v.coat.here && v.gloves.here) { const x0 = coat.x + coat.w, y0 = coat.y + coat.h * .3, x1 = gloves.x, y1 = gloves.y, n = 26; for (let i = 0; i <= n; i++) { const u = i / n; put(mix(x0, x1, u), mix(y0, y1, u) + Math.sin(u * Math.PI) * 5 * s + Math.sin(t * 1.6 + u * 6) * .7, THREAD, .95); } for (let i = 0; i < 2; i++) { const u = (t * .35 + i / 2) % 1; glow(mix(x0, x1, u), mix(y0, y1, u) + Math.sin(u * Math.PI) * 5 * s, 3, [255, 246, 214], .9); } }
    }
    if (p.ride) { // the country going past, nearest fastest, in the light of the real hour
        const {x: X, y: Y, w: W, h: H, s} = p.ride, sun = still.sky.sun, haze = still.sky.haze, lit = (c, far) => { const k = [c[0] * sun[0], c[1] * sun[1], c[2] * sun[2]]; return mixColor(k, haze, far); }, curtain = Math.floor(8 * s);
        const near = [[44, 66, 36], [62, 88, 42], [84, 112, 54]].map(q => lit(q, 0)), roof = lit([112, 62, 52], .15), wall = lit([176, 158, 130], .15), hedge = lit([58, 84, 48], .16), stubble = lit([134, 142, 74], .14), pasture = lit([98, 128, 66], .14), ridge = lit([92, 112, 104], .42), post = lit([62, 48, 42], 0), wire = lit([46, 42, 48], 0);
        for (let i = curtain; i < W - curtain; i++) {
            const far = i + t * 5, mid = i + t * 17, by = i + t * 58, a = H * (.6 - noise(far / 34, 1, 3) * .3), b = H * (.72 - noise(mid / 26, 4, 5) * .16), c = H * (.9 - noise(by / 9, 6, 8) * .1), farm = Math.floor(mid / 74), at = mid - farm * 74, barn = noise(farm, 9, 2) > .5 && at > 30 && at < 41, tree = noise(Math.floor(mid / 9), 2, 7), crown = tree > .62 ? H * .1 * Math.sin((mid / 9 % 1) * Math.PI) : 0;
            for (let j = Math.floor(Math.min(a, b - crown, b - 8 * s)); j < H; j++) { let color = null; if (j >= c) color = tone(near, noise(by / 4, j / 3, 4)); else if (barn && j > b - 8 * s && j < b + 2) color = j < b - 5 * s ? roof : wall; else if (j >= b - crown) color = j < b + 1 ? hedge : (Math.floor(mid / 21) + Math.floor((j - b) / (6 * s))) & 1 ? stubble : pasture; else if (j >= a) color = ridge; if (color) put(X + i, Y + j, color, 1); }
            const pole = by % 96; if (pole < 2) for (let j = Math.floor(H * .16); j < H; j++) put(X + i, Y + j, post, 1); const sag = H * (.24 + Math.sin(pole / 96 * Math.PI) * .07); put(X + i, Y + sag, wire, .8);
        }
        for (let i = 0; i < 9; i++) { const u = (t * .5 + i / 9) % 1; for (let j = -3; j <= 3; j++) for (let k = -5; k <= 5; k++) { const x = W * (1.1 - u * 1.3) + k, y = H * (.1 + noise(i, 3, 1) * .08) + j; if (x > curtain && x < W - curtain && y >= 0 && Math.hypot(k / 5, j / 3) < .5 + u * .5) put(X + x, Y + y, mixColor([236, 236, 238], haze, .3), .16 * (1 - u)); } } // steam from the engine
    }
    if (p.pane) for (let i = 0; i < p.pane.w / 3; i++) { const a = noise(i * 3.7, 1, 4), x = p.pane.x + 1 + (i * 3 + a * 3) % (p.pane.w - 2), y = ((t * (7 + a * 16) + a * 97) % (p.pane.h + 12)) - 6; for (let j = 0; j < 5; j++) if (y - j >= 0 && y - j < p.pane.h) put(x + Math.sin((y - j) / 6 + i) * 1.1, p.pane.y + y - j, [222, 236, 244], .55 * (1 - j / 5)); }
    if (p.door) { const {x, y, w: a, h: b, left} = p.door; for (let j = 0; j < b; j++) for (const d of [0, a - 1]) put(x + d, y + j, [206, 240, 255], (.18 + left * .09) * (.6 + .4 * Math.sin(t * 2.4 + j * .3))); for (let i = 0; i < 4 + left * 3; i++) { const u = (t * .16 + noise(i, 2, 5)) % 1; put(x + noise(i, 7, 3) * a, y + b * (1 - u), [226, 246, 255], Math.sin(u * Math.PI) * (.3 + left * .16)); } if (left === 1) { const v = Math.floor(t * 1.3) % 5 === 0 ? .4 : 0; for (let j = 0; j < b; j++) for (let i = 1; i < a - 1; i++) put(x + i, y + j, [18, 16, 30], v * noise(i / 3, j / 2 + t * 9, 6)); } }
    drawMore(p, {put, glow, w, h}, t, state); drawLocal(p, {put, glow, w, h}, t, state);
}
