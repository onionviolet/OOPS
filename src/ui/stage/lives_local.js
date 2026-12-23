// Two lives made for this game, each with one thing in it that is a fact of that life.
// Riverward Hall: the one vessel, as the cup or the pitcher it is now, with the water really in it.
// Reedbank: Sella's basket and crate, wherever they are now, as broken or as mended as they are.
// A room reads only the acts done, the things carried and the people met, all of which the panel shows already.
import {clamp, mix, shade, noise} from './pixels.js';
import {tone, ground, treeline, tuft, broadleaf, GRASS, LEAF} from './places.js';
import {castRoom, nearOf, courses, sky} from './worlds.js';
import {backdrop, box} from './lives_more.js';

const WOOD = [[48, 32, 28], [76, 50, 38], [108, 74, 50], [142, 102, 66], [176, 134, 88]], GOLD = [236, 190, 92], INK = [22, 18, 26];
const STONE = [[74, 82, 92], [98, 108, 118], [124, 134, 142], [152, 160, 164]], THATCH = [[104, 82, 44], [150, 120, 64], [190, 158, 88], [216, 188, 116]];
const WARD = [128, 214, 255], CRUST = [[142, 84, 42], [196, 128, 62], [232, 178, 98]];
const did = (s, name) => (s.done?.[name] || 0) > 0, has = (s, name) => (s.stock?.[name] || 0) > 0;

// ------------------------------------------------------------------ what the life has done
/** Pure: the vessel's shape from 0 (a cup) to 1 (a pitcher), and the measures of water inside it. */
export function vesselOf(s) {
    const shaping = s.act === 'shape_pitcher' ? clamp(s.progress ?? 0) : 0, shape = did(s, 'reverse_shape') ? 0 : did(s, 'shape_pitcher') ? 1 : shaping;
    return {shape, water: did(s, 'empty_cup') ? 0 : did(s, 'fill_vessel') ? did(s, 'pour_measure') ? 1 : 2 : 0};
}
/** Pure: is the lamp lit, and who sits in the witness seat? */
export const hallOf = s => ({lit: did(s, 'light_senna') || did(s, 'light_elio'), seat: did(s, 'seat_replacement') ? 'elio' : did(s, 'withdraw_witness') ? null : 'senna'});
/** Pure: where one of Sella's carriers is, how far it is mended, and whether Mara's brace is in it. */
export function carrierOf(s, name) {
    const round = did(s, `deliver_${name}`) || did(s, `deliver_${name}_joint`), working = s.act === 'repair_' + name || name === 'crate' && s.act === 'joint_crate', fixed = round || has(s, name + '_fixed');
    return {at: round ? 'round' : working || fixed || has(s, name + '_worn') ? 'bench' : 'stand', mended: fixed ? 1 : working ? clamp(s.progress ?? 0) : 0, shared: name === 'crate' && (did(s, 'joint_crate') || s.act === 'joint_crate')};
}

const still = {hour: null, season: 'Summer'}; // neither life gives an hour, so the light is even
export const LOCAL_LIVES = [
    [/^original\.riverward_hall/, [[/landing/, () => ({kind: 'wardlanding', options: {}, sky: still})], [/work hall/, s => ({kind: 'lamphall', options: hallOf(s), sky: still})]]],
    [/^reedbank\./, [[/stall/, () => ({kind: 'mendstall', options: {}, sky: still})], [/lane/, () => ({kind: 'breadlane', options: {}, sky: still})]]],
];
export const LOCAL_LOOKS = {
    keeper: {skin: [206, 160, 128], hair: [186, 186, 190], top: [52, 78, 104], trim: GOLD, legs: [46, 52, 68], boots: [38, 34, 40], coat: true, beard: true},
    treasurer: {skin: [176, 122, 88], hair: [44, 38, 42], top: [94, 58, 92], trim: GOLD, legs: [62, 48, 66], boots: [40, 34, 40], coat: true, },
    senna: {skin: [232, 192, 160], hair: [148, 70, 44], top: [66, 124, 112], trim: [222, 214, 190], legs: [70, 74, 86], boots: [58, 46, 42]},
    elio: {skin: [150, 102, 74], hair: [36, 30, 34], top: [186, 142, 72], trim: [110, 74, 48], legs: [66, 62, 76], boots: [48, 40, 40]},
    mara: {skin: [188, 136, 100], hair: [92, 88, 92], top: [86, 100, 136], trim: [206, 178, 126], legs: [74, 70, 70], boots: [52, 42, 38]},
    sella: {skin: [236, 194, 162], hair: [206, 156, 84], top: [232, 226, 212], trim: [190, 74, 60], legs: [116, 82, 78], boots: [74, 54, 46]},
};
const VISITOR = {skin: [224, 180, 146], hair: [84, 58, 44], top: [136, 104, 78], trim: [88, 66, 54], legs: [70, 72, 88], boots: [54, 44, 42]}, MENDER = {...VISITOR, hair: [58, 46, 42], top: [112, 132, 120], trim: [82, 98, 92]};
export const localHero = (worldId, {worn = []} = {}) => /^original\.riverward_hall/.test(worldId) ? VISITOR : /^reedbank\./.test(worldId) ? worn.includes('reedbank.coat') ? {...MENDER, top: [150, 104, 62], trim: [92, 62, 44], coat: true} : MENDER : null;

// ------------------------------------------------------------------ the places
const loaf = (p, x, y, s, near) => { p.mass(x, y - 2.4 * s, 4.6 * s, 2.8 * s, CRUST, near, .1, Math.round(x)); for (const d of [-1.6, 1]) p.line(x + d * s, y - 4 * s, x + (d + 1) * s, y - 2.6 * s, .5, [250, 222, 160], near + 1); };
function thatch(p, x, y, w, drop, s, near) { for (let j = 0; j < drop; j++) for (let i = -j * .22; i < w + j * .22; i++) p.set(x + i, y + j, tone(THATCH, clamp(.36 + noise(i / 1.7, j / 9, 6) * .62 - (j % Math.max(4, Math.round(9 * s)) < 1.4 ? .34 : 0))), near); for (let i = -drop * .22; i < w + drop * .22; i++) for (let k = 0; k < 1 + noise(i * .9, 2, 4) * 6 * s; k++) p.set(x + i, y + drop + k, THATCH[k % 2 + 1], near); }
export const LOCAL_ROOMS = {
    // The landing: a great front door under seal, and the narrow stair the keeper lets you use instead.
    wardlanding(p) {
        const {W, H, s, g, F} = backdrop(p, .7, (x, y) => courses(STONE, x, y, 17, 8, 5), (u, d, x, y) => shade(Math.abs(u / 26 - Math.round(u / 26)) < .03 || Math.abs(d * 3 - Math.round(d * 3)) < .05 ? [78, 84, 94] : [118, 124, 130], .9 + noise(x / 7, y / 4, 3) * .16), STONE[0]);
        const dx = W * .27, dw = 74 * s, dh = 112 * s, foot = g + 2 * s, arch = 20 * s; for (let y = 0; y < dh + 8 * s; y++) { const cut = y < arch + 8 * s ? Math.sqrt(1 - ((arch + 8 * s - y) / (arch + 8 * s)) ** 2) : 1, half = (dw / 2 + 8 * s) * (.55 + .45 * cut); p.rect(dx - half, foot - dh - 8 * s + y, half * 2, 1, (Math.floor(y / (11 * s)) & 1) ? [176, 180, 176] : [158, 164, 164], 204); }
        for (let y = 0; y < dh; y++) { const cut = y < arch ? Math.sqrt(1 - ((arch - y) / arch) ** 2) : 1, half = dw / 2 * (.55 + .45 * cut); for (let i = -half; i <= half; i++) { const board = Math.floor((i + 200) / (9 * s)); p.set(dx + i, foot - dh + y, Math.abs(i) < .8 ? INK : (i + 200) % (9 * s) < 1 ? [42, 56, 66] : shade([58, 84, 98], .82 + noise(board * 3, y / 14, 4) * .36), 206); } }
        for (const y of [.26, .84]) p.rect(dx - dw / 2, foot - dh * y, dw, 5 * s, [44, 46, 54], 207); for (const y of [.26, .84]) for (let i = 0; i < 6; i++) p.disc(dx - dw / 2 + (7 + i * 12) * s, foot - dh * y + 2.4 * s, 1.4 * s, [140, 146, 154], 208);
        p.sealed = {x: dx, y: foot - dh * .52, r: 27 * s}; p.light(dx, foot - dh * .52, 92 * s, WARD, {power: .8, halo: false});
        // The stair climbs away behind its own low arch.
        const sx = W * .73, top = 6 * s; p.rect(sx - 5 * s, top, W * .24 + 5 * s, foot - top, [40, 46, 58], 203); const step = 9 * s, n = 9; for (let i = 0; i < n; i++) { const x = sx + i * step * 1.02, y = foot - i * step; p.rect(x, y - step, W - x, step, STONE[1], 205); p.rect(x, y - step, W - x, 2, [186, 192, 192], 206); p.rect(x, y - step, 1, step, STONE[0], 206); }
        for (let i = 0; i <= n; i += 2) p.rect(sx + i * step * 1.02, foot - i * step - 25 * s, 2, 25 * s, WOOD[1], 209); p.line(sx, foot - 25 * s, sx + n * step * 1.02, foot - n * step - 25 * s, 1.2, WOOD[3], 210); p.rect(sx - 9 * s, top, 7 * s, foot - top, STONE[3], 207);
        const lx = W * .56, ly = 40 * s; p.rect(lx - 1, ly, 2, 5 * s, INK, 208); p.rect(lx - 4 * s, ly + 5 * s, 8 * s, 11 * s, [255, 220, 148], 209, 190); p.rect(lx - 5 * s, ly + 4 * s, 10 * s, 2, INK, 210); p.rect(lx - 5 * s, ly + 16 * s, 10 * s, 2, INK, 210); p.light(lx, ly + 11 * s, 120 * s, [255, 206, 140], {power: .9}); p.placed = {keeper: [.63, -5], senna: [.37, -6]};
    },
    // The work hall: a bench made for one vessel, and the ledger table with its lamp.
    lamphall(p, rnd, season, {lit = false, seat = 'senna'} = {}) {
        const dim = lit ? 1 : .86, {W, s, g, F} = backdrop(p, .67, (x, y, G) => { const bay = x % Math.round(72 * (p.h / 186)) < 6 * p.h / 186; return y > G * .62 ? shade(WOOD[2], (.8 + noise(Math.floor(x / 7), y / 20, 3) * .3) * dim) : bay ? shade(WOOD[1], dim) : shade([190, 180, 158], (.88 + noise(x / 22, y / 14, 3) * .14) * dim); }, (u, d, x, y) => shade(Math.abs(u / 17 - Math.floor(u / 17)) < .05 ? WOOD[0] : WOOD[2], (.8 + noise(Math.floor(u / 17) * 3, y / 7, 4) * .3) * dim), shade(WOOD[1], dim)); p.rect(0, 0, W, 6 * s, WOOD[0], 206);
        const bx = W * .26, by = F - 2 * s, bw = 96 * s; p.rect(bx - bw / 2, by - 27 * s, bw, 6 * s, WOOD[3], 214); p.rect(bx - bw / 2, by - 27 * s, bw, 1, WOOD[4], 215); for (const d of [-.45, .4]) p.rect(bx + bw * d, by - 21 * s, 5 * s, 21 * s, WOOD[1], 213); p.rect(bx - bw * .42, by - 9 * s, bw * .84, 3 * s, WOOD[2], 213);
        p.mass(bx, by - 28 * s, 23 * s, 2.6 * s, [[70, 80, 92], [108, 118, 128], [146, 156, 162]], 216, .02, 1); for (const d of [-37, -31, 32]) p.rect(bx + d * s, by - (d < 0 ? 37 : 34) * s, 2.4 * s, (d < 0 ? 10 : 7) * s, [150, 158, 166], 215); p.rect(bx - bw / 2, g - 78 * s, bw, 3 * s, WOOD[3], 208);
        for (let i = 0; i < 5; i++) { const x = bx + (i - 2) * 18 * s; p.line(x, g - 75 * s, x, g - 64 * s, .5, [150, 158, 166], 207); p.disc(x, g - 60 * s, (3 + i % 3) * s, [118, 126, 134], 207); }
        const tx = W * .77, tw = 78 * s; p.rect(tx - tw / 2, F - 25 * s, tw, 5 * s, [112, 62, 50], 218); p.rect(tx - tw / 2, F - 25 * s, tw, 1, [168, 104, 78], 219); for (const d of [-.44, .38]) p.rect(tx + tw * d, F - 20 * s, 5 * s, 19 * s, [80, 44, 38], 217);
        for (let x = tx - tw * .4; x < tx + tw * .4; x++) p.rect(x, F - 20 * s, 1, 15 * s, shade([98, 54, 46], Math.floor((x - tx) / (10 * s)) & 1 ? .86 : 1), 216); // a front to the table, so whoever is behind it stands behind it
        const bookx = tx - 15 * s; for (const d of [-1, 1]) { p.rect(bookx + (d < 0 ? -13 : 0) * s, F - 29 * s, 13 * s, 4 * s, d < 0 ? [240, 232, 206] : [224, 214, 186], 220); for (let k = 1; k < 4; k++) p.rect(bookx + (d < 0 ? -11 : 2) * s, F - (29 - k) * s, 9 * s, .6, [120, 104, 96], 221); }
        const lx = tx + 21 * s, base = F - 25 * s; p.rect(lx - 7 * s, base - 3 * s, 14 * s, 3 * s, GOLD, 220); p.rect(lx - 1.6 * s, base - 13 * s, 3.4 * s, 10 * s, [196, 148, 66], 220); p.mass(lx, base - 23 * s, 9 * s, 10 * s, lit ? [[255, 206, 112], [255, 232, 164], [255, 250, 220]] : [[84, 86, 84], [104, 106, 102], [140, 140, 132]], 221, .02, 2); p.rect(lx - 5 * s, base - 35 * s, 10 * s, 3 * s, GOLD, 222); for (const d of [-9, 0, 8]) p.rect(lx + d * s, base - 32 * s, 1, 19 * s, [196, 148, 66], 222); p.rect(lx - 9 * s, base - 14 * s, 18 * s, 2 * s, GOLD, 222); if (!lit) p.rect(lx - 1, base - 19 * s, 2, 6 * s, [238, 230, 206], 222); if (lit) { p.light(lx, base - 22 * s, 170 * s, [255, 208, 128], {power: 1.35}); p.lamp = {x: lx, y: base - 21 * s, s}; }
        const cx = W * .615; p.rect(cx - 7 * s, F - 13 * s, 14 * s, 3 * s, [128, 64, 58], 211); p.rect(cx - 8 * s, F - 37 * s, 3 * s, 34 * s, WOOD[1], 210); for (const d of [-7, 5]) p.rect(cx + d * s, F - 10 * s, 2, 9 * s, WOOD[1], 210); // the witness seat
        p.light(W * .3, F - 40 * s, 190 * s, [255, 232, 200], {power: lit ? .5 : .8, halo: false}); p.light(W * .75, F - 40 * s, 150 * s, [226, 228, 236], {power: .45, halo: false});
        p.vessel = {x: bx, y: by - 29 * s, s}; p.placed = {treasurer: [.775, -14, 'stand', true, F - 26 * s], senna: [.615, -3, 'sit', false], elio: seat === 'elio' ? [.615, -3, 'sit', false] : [.93, -4]};
    },
    // The stall: Mara's bench and jig under thatch on one side, Sella's bread across from it.
    mendstall(p, rnd, season) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * .57), F = Math.round(H * .845); treeline(p, g + 4 * s, 100, rnd, season, {h: 27 * s + 3, every: 8, firs: 0}); broadleaf(p, W * .56, g + 14 * s, 74 * s, 132, rnd, LEAF[season]); ground(p, g + 6 * s, [[126, 108, 84], [150, 130, 100], [172, 152, 120], [190, 170, 138]], {from: 140}); for (let i = 0; i < W / 7; i++) { const x = rnd.range(W * .42, W * .68), y = g + rnd.range(8, 18) * s; tuft(p, x, y, rnd.int(3, 6), GRASS[season], 168, rnd); }
        const post = (x, y0, near, w = 5) => { p.rect(x, y0, w * s, F - y0 + 2 * s, WOOD[2], near); p.rect(x, y0, 1, F - y0 + 2 * s, WOOD[4], near); }, x1 = W * .43, wall = 44 * s;
        for (let y = Math.round(wall); y < F - 6 * s; y++) for (let x = 0; x < x1; x++) p.set(x, y, shade(WOOD[1], .86 + noise(x / 9, Math.floor(y / (9 * s)) * 3, 4) * .3 - ((y / (9 * s)) % 1 < .1 ? .3 : 0)), 186); thatch(p, -10, 8 * s, x1 + 14, 36 * s, s, 224); post(x1 - 3 * s, 42 * s, 222); post(2 * s, 42 * s, 222);
        for (const [u, k] of [[.05, 0], [.1, 1], [.15, 2]]) { const x = W * u, y = 62 * s; p.rect(x, y, 2 * s, 9 * s, WOOD[3], 190); if (k === 0) p.rect(x - 3 * s, y + 9 * s, 8 * s, 5 * s, [156, 164, 172], 190); else if (k === 1) for (let j = 0; j < 14 * s; j++) p.rect(x - 1, y + 9 * s + j, 5 * s * (1 - j / (22 * s)), 1, [168, 176, 184], 190); else p.line(x, y + 9 * s, x + 4 * s, y + 22 * s, 1, [168, 176, 184], 190); }
        const bx = W * .27, bw = 104 * s; p.rect(bx - bw / 2, F - 23 * s, bw, 6 * s, WOOD[3], 212); p.rect(bx - bw / 2, F - 23 * s, bw, 1, [206, 166, 112], 213); for (const d of [-.46, .41]) p.rect(bx + bw * d, F - 17 * s, 6 * s, 16 * s, WOOD[1], 211); for (let x = bx - bw * .42; x < bx + bw * .41; x++) p.rect(x, F - 17 * s, 1, 12 * s, shade(WOOD[2], Math.floor((x - bx) / (13 * s)) & 1 ? .8 : .92), 210); const jig = [98, 108, 118]; for (const d of [-26, 23]) { p.rect(bx + d * s, F - 45 * s, 3 * s, 22 * s, jig, 214); p.rect(bx + (d < 0 ? d + 3 : d - 5) * s, F - 34 * s, 5 * s, 3 * s, [156, 166, 174], 215); } p.rect(bx - 29 * s, F - 25 * s, 58 * s, 2 * s, jig, 214); // the holding jig
        const x0 = W * .67, sw = W * .33, cloth = [[196, 72, 60], [242, 232, 212]]; for (let y = Math.round(50 * s); y < F - 26 * s; y++) for (let x = Math.round(x0 + 5 * s); x < W; x++) p.set(x, y, shade([126, 92, 70], .9 + noise(x / 12, y / 5, 3) * .16), 184); for (const v of [78, 100]) { const y = v * s; p.rect(x0 + 6 * s, y, sw, 3 * s, WOOD[3], 188); for (let i = 0; i < 6; i++) if (Math.abs(i - 2.3) > .9 || v < 90) loaf(p, x0 + (15 + i * 12.5) * s, y, s, 190); }
        for (let j = 0; j < 23 * s; j++) for (let x = Math.round(x0 - 8 * s - j * .25); x < W; x++) p.set(x, 34 * s + j, shade(cloth[Math.floor((x - x0) / (9 * s) + 40) & 1], 1.04 - j / (23 * s) * .2), 224); for (let x = Math.round(x0 - 14 * s); x < W; x++) { const i = (x - x0) / (9 * s) + 40, u = i % 1; for (let k = 0; k < Math.sin(u * Math.PI) * 5 * s; k++) p.set(x, 57 * s + k, shade(cloth[Math.floor(i) & 1], .8), 224); }
        post(x0 - 5 * s, 56 * s, 220, 4); p.rect(x0 - 2 * s, F - 27 * s, sw + 9, 5 * s, WOOD[4], 216); p.rect(x0, F - 22 * s, sw + 9, 21 * s, WOOD[2], 215); for (let x = x0; x < W; x += 12 * s) p.rect(x, F - 22 * s, 1, 21 * s, WOOD[0], 216);
        for (const u of [.93, .965]) loaf(p, W * u, F - 27 * s, s * 1.1, 218); p.carriers = {s, bench: {basket: [bx - 1 * s, F - 25 * s], crate: [bx + 1 * s, F - 25 * s]}, stand: {basket: [W * .72, F + 1], crate: [W * .85, F + 2]}, round: {basket: [W * .73, F - 27 * s], crate: [W * .85, F + 2]}}; p.placed = {mara: [.2, -11, 'stand', false, F - 24 * s], sella: [.85, -14, 'stand', true, F - 28 * s]};
    },
    // The lane: roofed, quiet, with the bread round's ledge beside it. What you have given back stands there; what you still have is down beside you.
    breadlane(p) {
        const W = p.w, H = p.h, s = H / 186, room = {hw: Math.min(W * .15, H * .32), ht: H * .3, hb: H * .16, vy: H * .5}, wall = [[164, 142, 112], [190, 168, 134], [212, 192, 158], [226, 208, 176]];
        castRoom(p, room, c => { const near = nearOf(c.k), {x, y} = c; if (c.hit === 'floor') { p.set(x, y, shade(courses([[112, 100, 88], [138, 124, 108], [160, 146, 126]], c.X * 40 + 80, 90 / c.k, 8, 5, 3), .95), near + 8); return; } if (c.hit === 'roof') { const beam = c.Z * 14 % 1 < .16; p.set(x, y, beam ? WOOD[1] : tone(THATCH, noise(c.X * 22, c.Z * 60, 4) * .55), near); return; } if (c.hit === 'back') { sky(p, x, y); return; } const z = c.Z * 14, post = z % 1 < .16; p.set(x, y, post || Math.abs(c.Y + .1) < .04 ? WOOD[2] : c.Y > .5 ? courses(STONE, z * 20, c.Y * 24 + 40, 9, 5, 4) : tone(wall, .4 + noise(z * 5, c.Y * 6, 3) * .4), near); }); p.indoors = false; p.hazeAmount = .1;
        const g = p.horizon = Math.round(room.vy + room.hb * .55), F = Math.round(H * .845), cx = W / 2; for (let x = Math.round(cx - room.hw); x < cx + room.hw; x++) { const hill = g - (5 + noise(x / 11, 3, 5) * 13) * s; for (let y = Math.round(hill); y < room.vy + room.hb; y++) p.set(x, y, y < g ? tone(LEAF.Summer, noise(x / 3, y / 3, 2)) : tone(GRASS.Summer, noise(x / 4, y / 2, 6)), 70); }
        const x0 = W * .63, w = W * .32; for (let y = Math.round(F - 4 * s); y < F + 5 * s; y++) for (let x = Math.round(x0 - 3 * s); x < Math.min(W, x0 + w + 5 * s); x++) { const q = (y * W + x) * 3; for (let c = 0; c < 3; c++) p.rgb[q + c] *= .62; } p.rect(x0 + 4 * s, F - 14 * s, w - 8 * s, 14 * s, WOOD[1], 212); for (let x = x0 + 4 * s; x < x0 + w - 4 * s; x += 11 * s) p.rect(x, F - 14 * s, 1, 14 * s, WOOD[0], 213);
        p.rect(x0, F - 26 * s, w, 5 * s, WOOD[4], 214); p.rect(x0, F - 21 * s, w, 2 * s, WOOD[1], 214); for (const d of [.04, .9]) p.rect(x0 + w * d, F - 19 * s, 5 * s, 20 * s, WOOD[2], 213); for (let i = 0; i < 9; i++) { const x = x0 + i * w / 9; for (let k = 0; k < (9 + 3 * Math.sin(i * 1.9)) * s; k++) p.rect(x, F - 21 * s + k, w / 9 + 1, 1, shade(i & 1 ? [242, 232, 212] : [196, 72, 60], 1 - k * .012), 216); }
        p.carriers = {s, round: {basket: [x0 + w * .27, F - 26 * s], crate: [x0 + w * .7, F - 26 * s]}, bench: {basket: [W * .4, F + 1], crate: [W * .57, F + 2]}}; p.placed = {};
    },
};

// ------------------------------------------------------------------ what moves in them
/** One of Sella's carriers. `mended` runs from 0 (split, or leaning) to 1; a loaded one is back at work. */
function drawCarrier(put, name, x, y, k, {mended, shared, at}) {
    const S = k * 1.25, loaded = at === 'round'; if (loaded) for (let i = 0; i < (name === 'crate' ? 5 : 3); i++) { const X = x + (i - (name === 'crate' ? 2 : 1)) * 8 * S, Y = y - (name === 'crate' ? 21 : 17) * S; for (let b = -4 * S; b <= 4 * S; b++) for (let a = -5 * S; a <= 5 * S; a++) if (Math.hypot(a / 5, b / 4) < S) put(X + a, Y + b, CRUST[b < -1 * S ? 2 : b < 1.5 * S ? 1 : 0], 1); }
    if (name === 'basket') {
        const tall = 16 * S; for (let j = 0; j < tall; j++) { const u = j / tall, half = (11 + u * 5) * S, gap = (1 - mended) * u ** 1.8 * 4.2 * S; for (let i = -half; i <= half; i++) { const open = Math.abs(i - 1.5 * S); if (open < gap) continue; const weave = (Math.floor((i + 60) / (3 * S)) + Math.floor(j / (2.6 * S))) & 1, rim = u > .87; put(x + i + (i > 0 ? gap * .5 : -gap * .5), y - j, rim ? [220, 176, 104] : open < gap + 1.2 ? [70, 44, 32] : weave ? [186, 134, 74] : [142, 96, 54], 1); } }
        if (!loaded) for (let a = 0; a <= 30; a++) { const q = a / 30 * Math.PI; for (const d of [0, 1]) put(x + Math.cos(q) * 13 * S, y - tall - Math.sin(q) * (9 * S + d), [164, 116, 66], 1); } if (mended) for (let i = 0; i < 6; i++) if (i / 6 < mended) for (let a = -2.4 * S; a <= 2.4 * S; a++) put(x + 1.5 * S + a, y - (2 + i * 2.3) * S + a * .5, [226, 74, 62], 1); // your stitches
    } else {
        const tall = 20 * S, half = 19 * S, lean = (1 - mended) * .24; for (let j = 0; j < tall; j++) for (let i = -half; i <= half; i++) { const slat = j % (6.8 * S) < 4.8 * S, end = Math.abs(i) > half - 3 * S; if (slat || end) put(x + i + j * lean, y - j, end ? [116, 80, 50] : j % (6.8 * S) < 1 ? [122, 84, 52] : [186, 144, 92], 1); }
        for (let q = 0; q < 44; q++) { const u = q / 44; if (u > mended) break; for (let d = -1.8 * S; d <= 1.8 * S; d++) put(x - half + 3 * S + u * (half * 2 - 6 * S), y - u * tall + d, shared && u > .5 ? [150, 72, 52] : [240, 208, 146], 1); } // the brace, half of it Mara's when she shared the work
    }
}
export function drawLocal(p, {put, glow}, t, state) {
    if (p.sealed) { // the ward stands for as long as you know this door: no act ends it
        const {x, y, r} = p.sealed, beat = .8 + .2 * Math.sin(t * 1.7); glow(x, y, r * 1.25, WARD, .34 * beat); for (const [q, n, way] of [[1, 150, 1], [.66, 100, -1]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, dash = Math.sin(a * 12 + t * way * .8) > -.55; if (dash) for (const d of [0, 1]) put(x + Math.cos(a) * (r * q - d), y + Math.sin(a) * (r * q - d), d ? WARD : [222, 246, 255], beat); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t * .13, b = a + Math.PI * 2 / 3; for (let k = 0; k <= 30; k++) { const u = k / 30; put(x + mix(Math.cos(a), Math.cos(b), u) * r * .66, y + mix(Math.sin(a), Math.sin(b), u) * r * .66, WARD, .75 * beat); } } for (let j = -3; j <= 4; j++) for (let i = -3; i <= 3; i++) if (j < 0 ? Math.abs(Math.hypot(i, j) - 2.6) < .7 : true) put(x + i, y + j, [236, 250, 255], 1);
    }
    if (p.lamp) { const {x, y, s} = p.lamp; for (let j = 0; j < 9 * s; j++) { const u = j / (9 * s), half = Math.sin(u * Math.PI) * 2.6 * s; for (let i = -half; i <= half; i++) put(x + i + Math.sin(t * 6 + j) * .7 * u, y + 3 * s - j, [255, 150 + 70 * u, 60], .9); } }
    if (p.vessel) {
        const {x, y, s} = p.vessel, {shape: m, water} = vesselOf(state), S = s * 1.5, tall = Math.round(mix(17, 30, m) * S), width = u => mix(7 + u * 6.5, u < .55 ? 9.5 + Math.sin(u / .55 * Math.PI) * 3.5 : 9.5 - Math.sin((u - .55) / .45 * Math.PI) * 4.2 + (u - .55) * 2, m) * S, level = water / 2 * mix(.82, .56, m);
        if (water) glow(x, y - tall * level * .5, 15 * S, [96, 190, 240], .4); for (let j = 0; j < tall; j++) { const u = j / tall, half = width(u); for (let i = Math.round(-half); i <= half; i++) { const rim = Math.abs(i) > half - 1.6 || j < 2, wave = level + Math.sin(i * .5 + t * 2.2) * .014; put(x + i, y - j, rim ? [226, 238, 240] : u < wave ? u > wave - .05 ? [196, 238, 255] : shade([64, 150, 214], 1.12 - u * .3) : [150, 176, 184], rim ? 1 : u < wave ? .95 : .42); } }
        for (let a = 0; a < 26; a++) { const q = -Math.PI / 2 + a / 25 * Math.PI, h = tall * mix(.42, .56, m); for (const d of [0, 1]) put(x - width(.5) - Math.cos(q) * (5 + d + m * 2) * S, y - h + Math.sin(q) * mix(5, 9, m) * S, [226, 238, 240], 1); } // the handle
        for (let k = Math.round(-3 * S * m); k < 7 * S * m; k++) for (let d = 0; d < 3; d++) put(x + width(1) + k, y - tall + d + 3 * S * (1 - k / (7 * S)), [226, 238, 240], 1); // and, as a pitcher only, the lip
    }
    if (p.carriers) for (const name of ['basket', 'crate']) { const c = carrierOf(state, name), spot = p.carriers[c.at]?.[name]; if (spot) drawCarrier(put, name, Math.round(spot[0]), Math.round(spot[1]), p.carriers.s, c); }
}
