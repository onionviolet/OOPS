// Three more short lives with places of their own, each with one moving thing that is a fact of that life.
// A Regressor's Tale: the internal Qi you hold turns about you, as many lights as there is Qi, and the mark you cut in the bark.
// SSS-Class Revival Hunter: the interview on the old television with your comment under it, and the skill cards you came back with.
// Wish Upon the Stars: the wishes you still have today, and the bargain hanging between you and Benny.
// Like lives.js, a room reads only the acts done, the things carried and the people met, all of which the panel shows already.
import {clamp, mix, mixColor, shade, noise} from './pixels.js';
import {tone, broadleaf, fir, ground, hills, treeline, tuft, BARK, EARTH, GRASS, LEAF} from './places.js';
import {castRoom, nearOf, courses, floorTone, sky} from './worlds.js';

const TAU = Math.PI * 2, GOLD = [236, 190, 92], INK = [22, 18, 26], QI = [150, 236, 214];
const WOOD = [[48, 32, 28], [76, 50, 38], [108, 74, 50], [142, 102, 66], [176, 134, 88]];
const did = (s, name) => (s.done?.[name] || 0) > 0, has = (s, name) => (s.stock?.[name] || 0) > 0;

// ------------------------------------------------------------------ what the life has done
/** Pure: the internal Qi held now, the Qi an act under way is building, and whether the form is being made. */
export function qiOf(s) {
    const id = String(s.worldId || ''), here = String(s.place || '').toLowerCase(), act = s.act || '', far = clamp(s.progress ?? 0);
    const root = did(s, 'circulate_root') ? 2 : 0, spent = did(s, 'returned_form') || did(s, 'full_form') ? 2 : 0;
    const held = /\.prior\./.test(id) ? 2 - spent : /\.returned\./.test(id) || /forest/.test(here) ? Math.max(0, root - spent) : did(s, 'prior_practice') ? did(s, 'prior_form') ? 2 : 4 : 0;
    const building = act === 'circulate_root' ? 2 : act === 'prior_practice' ? 4 : 0;
    return {held, building, far, form: /^(?:prior|returned|full)_form$/.test(act)};
}
/** Pure: is your comment still under the interview, and which skills have you carried back from a death? */
export const returnsOf = s => ({comment: did(s, 'post_comment') && !did(s, 'witness'), cards: [...(did(s, 'witness') ? ['clock'] : []), ...(did(s, 'approach_doll') ? ['fire'] : [])], safe: did(s, 'return_trial')});
/** Pure: wishes left today, whether a bargain is agreed but not yet kept, and what became of the dinner. */
export const wishOf = s => ({left: did(s, 'grant_dinner') ? 2 : 3, agreed: did(s, 'discuss_dinner') && !did(s, 'grant_dinner'), games: did(s, 'grant_dinner'), dinner: did(s, 'grant_dinner') && !did(s, 'taste_dinner')});

const still = {hour: null, season: 'Summer'}; // no hour is ever given, so the light is even and there is no sun or moon
const branch = s => has(s, 'branch') ? 'staff' : null;
export const MORE_LIVES = [
    [/^book\.rt\./, [
        [/^forest shelter/, s => ({kind: 'firstforest', options: {shelter: true, holds: branch(s), branch: !has(s, 'branch')}, sky: still})],
        [/^forest/, s => ({kind: 'firstforest', options: {mark: did(s, 'mark_tree') && !did(s, 'later_years'), holds: branch(s), branch: s.offers?.includes('gather_branch') || s.act === 'gather_branch'}, sky: {hour: 6.6, season: 'Summer'}})], // the first morning
        [/court/, s => ({kind: 'practicecourt', options: {holds: has(s, 'court_staff') ? 'staff' : branch(s), teacher: /regression/.test(s.worldId)}, sky: still})],
        [/sickroom/, s => ({kind: 'sickroom', options: {staff: has(s, 'court_staff')}, sky: {hour: null, season: 'Winter'}})],
    ]],
    [/^book\.sss\.revival/, [
        [/studio/, () => ({kind: 'studio', options: {}, sky: still})],
        [/alley/, () => ({kind: 'alley', options: {}, sky: {hour: 20.2, season: 'Summer'}})], // "the next evening in the city"
        [/hotel/, () => ({kind: 'hotelroom', options: {}, sky: still})],
        [/mansion/, s => ({kind: 'dollmansion', options: {memory: did(s, 'approach_doll') && !did(s, 'return_trial')}, sky: still})],
    ]],
    [/^book\.wus\./, [[/park/, s => ({kind: 'wishpark', options: {dinner: wishOf(s).dinner}, sky: still})]]],
];
export const MORE_LOOKS = {
    young_hoon: {skin: [226, 182, 146], hair: [58, 50, 52], top: [74, 92, 112], trim: [196, 180, 136], legs: [58, 66, 82], boots: [44, 40, 44], hat: 'topknot', coat: true, prop: 'staff'},
    jeon: {skin: [228, 184, 150], hair: [40, 34, 36], top: [198, 200, 206], trim: [92, 40, 46], legs: [54, 58, 72], boots: [38, 34, 38]},
    benny: {skin: [206, 158, 122], hair: [82, 56, 40], top: [122, 142, 92], trim: [74, 92, 62], legs: [76, 84, 104], boots: [196, 192, 186]},
};
const SEO = {skin: [230, 186, 150], hair: [42, 36, 38], top: [206, 208, 212], trim: [68, 82, 116], legs: [56, 60, 74], boots: [40, 36, 40]}, ROBED = {...SEO, hair: [92, 88, 92], top: [150, 138, 116], trim: [96, 74, 56], legs: [84, 76, 72], boots: [54, 46, 44], coat: true, hat: 'topknot'};
const HERO = [[/^book\.rt\./, kind => kind === 'sickroom' ? {...ROBED, hair: [206, 204, 206], skin: [232, 190, 158], top: [176, 132, 96]} : kind === 'practicecourt' ? ROBED : SEO],
    [/^book\.sss\.revival/, () => ({skin: [226, 180, 146], hair: [30, 28, 36], top: [58, 62, 78], trim: [104, 108, 126], legs: [46, 48, 62], boots: [34, 32, 40], hat: 'hood'})],
    [/^book\.wus\./, () => ({skin: [232, 190, 156], hair: [150, 104, 62], top: [86, 112, 160], trim: [214, 208, 190], legs: [92, 84, 78], boots: [70, 58, 52]})]];
export const moreHero = (worldId, kind) => HERO.find(([re]) => re.test(worldId))?.[1](kind) || null;

// ------------------------------------------------------------------ the places
/** One plain wall seen straight on, with its floor: `paper` and `boards` give each their colour. */
function backdrop(p, share, paper, boards, skirting) {
    const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * share); p.indoors = 'hall'; p.hazeAmount = .04;
    for (let y = 0; y < g; y++) for (let x = 0; x < W; x++) p.set(x, y, paper(x, y, g), 200);
    for (let y = g; y < H; y++) for (let x = 0; x < W; x++) { const d = (y - g) / (H - g); p.set(x, y, boards((x - W / 2) / (1 + d * 1.4), d, x, y), 226); } p.rect(0, g - 4 * s, W, 4 * s, skirting, 202); return {W, H, s, g, F: Math.round(H * .845)};
}
const box = (p, x, y, w, h, c, near, top = shade(c, 1.35)) => { p.rect(x, y, w, h, c, near); p.rect(x, y, w, 1, top, near); p.rect(x + w - 1, y, 1, h, shade(c, .7), near); };
export const MORE_ROOMS = {
    // The clearing where everyone woke. The big tree is the one you can mark; it stands here again, whole, every time.
    firstforest(p, rnd, season, {mark = false, shelter = false, branch: lies = false, holds = null} = {}) {
        const {g, s} = hills(p, rnd, season, {seed: 7}), W = p.w, H = p.h, F = Math.round(H * .845);
        treeline(p, g + 2, 104, rnd, season, {h: 40 * s + 4, every: 5, firs: .75}); treeline(p, g + 9 * s, 136, rnd, season, {h: 58 * s + 4, every: 13, firs: .5});
        ground(p, g + 8 * s, GRASS[season], {from: 140, path: d => [W * (.52 + .05 * Math.sin(d * 3)), 4 + d * W * .2]}); for (const [u, tall] of [[.03, 96], [.66, 78], [.97, 104]]) fir(p, W * u, g + 26 * s, tall * s, 176, rnd);
        // The tree you woke beside.
        const x = Math.round(W * .23), r = 11 * s + 2, base = F + 2; for (let y = 0; y < base; y++) { const flare = Math.max(0, 1 - (base - y) / (22 * s)) ** 2 * 13 * s, half = r * (1.05 - .1 * Math.sin(y / H * 3)) + flare; for (let i = -half | 0; i <= half; i++) { const u = i / half, groove = noise(i / 2.2 + Math.sin(y / 17) * 1.4, y / 12, 5); p.set(x + i, y, tone(BARK, clamp(.62 - u * .42 + (groove - .5) * .55)), 218); } }
        for (const [d, y, l] of [[-1, .2, 46], [1, .13, 54], [1, .3, 30]]) p.line(x + d * r * .7, H * y, x + d * l * s, H * y - 16 * s, [3.4 * s, 1], BARK[1], 214); const leaf = LEAF[season]; for (let i = 0; i < 26; i++) p.mass(x + rnd.range(-74, 78) * s, rnd.range(-6, 20) * s, rnd.range(12, 20) * s, rnd.range(6, 11) * s, leaf, 220, .7, i);
        if (mark) { const y = F - 44 * s, n = Math.round(9 * s) + 1; for (const d of [-1, 1]) for (let k = -n; k <= n; k++) { const X = x - 1 + d * k * .62; for (const [o, c] of [[-2, [120, 84, 58]], [-1, [240, 210, 158]], [0, [250, 232, 188]], [1, [92, 56, 40]]]) p.set(X + o, y + k, c, 221); } }
        for (let i = 0; i < 7; i++) { const bx = Math.round(W * .84 + (i - 3) * 8 * s + rnd.range(-1.5, 1.5)), tall = rnd.range(60, 118) * s, lean = rnd.range(-.07, .1), foot = F - (3 + i % 3 * 3) * s, girth = Math.max(1, Math.round(2 * s)), cut = Math.round(rnd.range(10, 14) * s) + 1; for (let k = 0; k < tall; k++) { const x0 = Math.round(bx + k * lean * (k / tall)); p.rect(x0, foot - k, girth + 1, 1, k % cut === 0 ? [128, 96, 42] : [198, 162, 68], 208 + i % 3); if (k % cut) p.set(x0, foot - k, [246, 220, 126], 208 + i % 3); } for (let k = 0; k < 16; k++) { const at = tall * rnd.range(.5, 1.04), side = rnd() > .5 ? 1 : -1, X = bx + at * lean * (at / tall), long = rnd.range(6, 12) * s; p.line(X, foot - at, X + side * long, foot - at + long * .45, .5, rnd.pick([[112, 134, 56], [150, 164, 72], [186, 186, 88]]), 212); } }
        if (shelter) { const hx = W * .67, hy = F - 7 * s, tall = 62 * s; for (let k = 0; k < tall; k++) { const half = k * .66; p.rect(hx - half, hy - tall + k, half * 2 + 1, 1, tone([[78, 62, 40], [112, 90, 56], [146, 122, 78]], noise(k / 2, 3, 4) * .5 + (k % Math.max(3, Math.round(6 * s)) < 1 ? .45 : .1)), 200); } for (let k = 0; k < 34 * s; k++) p.rect(hx - k * .36, hy - 34 * s + k, k * .72 + 1, 1, [30, 26, 28], 201); for (const d of [-1, 1]) p.line(hx - d * 4 * s, hy - tall - 6 * s, hx + d * tall * .66, hy, 1, BARK[2], 202); }
        if (lies) { p.line(W * .6, F + 5 * s, W * .6 + 31 * s, F + 1 * s, [1.3, .7], [148, 112, 74], 236); p.line(W * .6 + 19 * s, F + 2.6 * s, W * .6 + 27 * s, F - 5 * s, .5, [148, 112, 74], 236); }
        for (let i = 0; i < W / 7; i++) tuft(p, rnd.range(0, W), rnd.range(g + 30 * s, H), rnd.int(3, 6), GRASS[season], 238, rnd); p.holds = holds; p.breath = {s}; p.placed = {jeon: [.68, -4]};
    },
    // The court of the later years: raked ground, a tiled wall, a straw post to cut at, and the mountain the form is named for.
    practicecourt(p, rnd, season, {holds = null, teacher = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * .6), F = Math.round(H * .845); p.hazeAmount = .5;
        for (let x = 0; x < W; x++) { const u = (x - W * .6) / (W * .3), peak = g - Math.max(0, 1 - Math.abs(u)) ** 1.25 * 92 * s - noise(x / 9, 2, 4) * 8 * s, low = g - (16 + noise(x / 30, 5, 2) * 26) * s; for (let y = Math.max(0, peak | 0); y < g; y++) p.set(x, y, u < -.02 + noise(x / 4, y / 5, 7) * .16 ? [138, 150, 164] : [96, 110, 132], 60); for (let y = low | 0; y < g; y++) p.set(x, y, [92, 116, 112], 92); }
        treeline(p, g - 8 * s, 120, rnd, season, {h: 22 * s + 3, every: 6, firs: .8}); const top = g - 25 * s; for (let y = Math.round(top); y < g + 5 * s; y++) for (let x = 0; x < W; x++) p.set(x, y, shade([214, 206, 188], .9 + noise(x / 14, y / 7, 3) * .14 - (y > g ? .2 : 0)), 168); for (let x = 0; x < W; x++) { const tile = x % Math.max(3, Math.round(6 * s)); for (let k = 0; k < 7 * s; k++) p.set(x, top - k, tone([[42, 54, 62], [60, 76, 84], [86, 104, 110]], k < 2 ? .1 : tile === 0 ? .2 : .75 - tile / 9), 170); }
        const lay = Math.round(g + 5 * s); for (let y = lay; y < H; y++) for (let x = 0; x < W; x++) { const d = (y - lay) / (H - lay), rake = Math.sin(((x - W / 2) / (1 + d * 1.6)) / (2.2 * s) + noise(x / 60, y / 20, 2) * 5); p.set(x, y, shade([198, 182, 148], .88 + rake * .035 + noise(x / 3, y / 2, 6) * .08), mix(180, 250, d)); p.flat[y * W + x] = 1; }
        // The gate roof on one side, and the rack where staffs stand.
        const gx = W * .14; for (const d of [-24, 24]) p.rect(gx + d * s - 2 * s, top - 26 * s, 5 * s, lay + 3 * s - top + 26 * s, [126, 52, 44], 196); p.rect(gx - 21 * s, top - 24 * s, 43 * s, lay + 2 * s - top + 24 * s, [52, 34, 30], 194); for (const d of [-1, 1]) { p.rect(gx + (d < 0 ? -20 : 1) * s, top - 20 * s, 20 * s, lay + 2 * s - top + 20 * s, [92, 58, 44], 195); p.rect(gx + d * 4 * s, top + 2 * s, 2 * s, 3 * s, GOLD, 196); } for (let k = 0; k < 13 * s; k++) p.rect(gx - (28 + k * 1.1) * s, top - 40 * s + k, (56 + k * 2.2) * s, 1, tone([[42, 54, 62], [60, 76, 84], [86, 104, 110]], k < 2 ? .9 : .2 + noise(k, 1, 3) * .4), 198); p.rect(gx - 24 * s, top - 26 * s, 50 * s, 3 * s, [156, 74, 56], 197);
        const rx = W * .34, ry = lay + 5 * s; for (const y of [24, 10]) p.rect(rx - 14 * s, ry - y * s, 28 * s, 2, WOOD[2], 190); for (const d of [-13, 13]) p.rect(rx + d * s, ry - 30 * s, 2, 30 * s, WOOD[1], 190); for (const d of [-7, 0, 7]) p.rect(rx + d * s, ry - 40 * s, 1.4, 40 * s, WOOD[4], 191);
        const tx = W * (teacher ? .86 : .72), ty = F - 2 * s; p.rect(tx - 2 * s, ty - 60 * s, 4 * s, 60 * s, WOOD[1], 214); for (let j = 0; j < 42 * s; j++) { const half = (6.4 + Math.abs(Math.sin(j / (42 * s) * TAU * 1.5)) * 1.8) * s; for (let i = -half; i <= half; i++) p.set(tx + i, ty - 56 * s + j, shade(noise(i * 1.4, j / 5, 8) > .6 ? [170, 140, 80] : [214, 186, 114], 1.08 - Math.abs(i) / half * .3), 216); } for (const y of [50, 36, 20]) p.rect(tx - 8 * s, ty - y * s, 16 * s, 2, [146, 64, 52], 217); p.line(tx - 7 * s, ty - 45 * s, tx + 5 * s, ty - 38 * s, .6, [104, 80, 50], 218); p.line(tx - 6 * s, ty - 31 * s, tx + 6 * s, ty - 27 * s, .6, [104, 80, 50], 218);
        p.holds = holds; p.breath = {s}; p.placed = {young_hoon: [.69, -4]};
    },
    // The last winter: a paper screen, a brazier, the bed, and the staff leaned where it can be seen from it.
    sickroom(p, rnd, season, {staff = false} = {}) {
        const {W, s, g, F} = backdrop(p, .66, (x, y, G) => { const bay = x % Math.round(60 * (p.h / 186) + 6) < 3; return bay ? WOOD[1] : shade([206, 194, 170], .8 + noise(x / 20, y / 16, 3) * .12 - y / G * .06); }, (u, d, x, y) => { const mat = Math.floor(u / (46 * (p.h / 186) + 4)); return Math.abs(u / (46 * (p.h / 186) + 4) - mat) < .02 ? [136, 128, 90] : shade([178, 168, 118], .84 + noise(x / 9, y, 4) * .12); }, WOOD[1]);
        const sw = Math.round(96 * s + 6), sh = Math.round(76 * s), sx = Math.round(W * .52 - sw / 2), sy = Math.round(g - 14 * s - sh); p.rect(sx - 3, sy - 3, sw + 6, sh + 6, WOOD[0], 203); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) p.set(sx + x, sy + y, shade([226, 228, 226], .94 + noise(x / 12, y / 12, 6) * .08), 204, 150);
        // Bare branches behind the paper: it is winter, and that is all the room knows of outside.
        const twig = (x, y, a, l, n) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; for (let k = 0; k <= l * 1.4; k++) { const u = k / (l * 1.4), px = mix(x, X, u), py = mix(y, Y, u); if (px > sx && px < sx + sw && py > sy && py < sy + sh) p.set(px, py, [150, 156, 162], 204, 150); } if (n) for (const d of [-.5, .4]) twig(X, Y, a + d, l * .66, n - 1); }; twig(sx + sw * .1, sy + sh, -1.05, 30 * s, 4); twig(sx + sw * .16, sy + sh * .8, -.5, 26 * s, 3);
        for (let i = 1; i < 6; i++) p.rect(sx + sw * i / 6, sy, 1, sh, WOOD[1], 205); for (let i = 1; i < 4; i++) p.rect(sx, sy + sh * i / 4, sw, 1, WOOD[1], 205); p.rect(sx + sw / 2 - 1, sy, 3, sh, WOOD[1], 206); p.light(sx + sw / 2, sy + sh / 2, 130 * s, [206, 218, 232], {power: .6, halo: false});
        const bx = Math.round(W * .2), bw = Math.round(100 * s + 12), by = F - 8 * s; p.rect(bx - 3 * s, by - 2 * s, bw + 6 * s, 8 * s, WOOD[2], 212); p.rect(bx - 3 * s, by - 2 * s, bw + 6 * s, 1, WOOD[4], 212); p.rect(bx, by - 8 * s, bw, 7 * s, [232, 226, 208], 214); p.rect(bx + 1, by - 14 * s, 15 * s, 7 * s, [246, 240, 226], 215); p.rect(bx + 26 * s, by - 11 * s, bw - 27 * s, 12 * s, [96, 88, 116], 217); p.rect(bx + 26 * s, by - 11 * s, bw - 27 * s, 1, [146, 136, 166], 217); p.rect(bx + 26 * s, by - 11 * s, 6 * s, 12 * s, [222, 214, 196], 218); for (let x = bx + 40 * s; x < bx + bw - 3; x += 13 * s) p.rect(x, by - 6 * s, 3 * s, 3 * s, [124, 114, 146], 218);
        const cx = W * .73, cy = F - 1; p.rect(cx - 13 * s, cy - 14 * s, 26 * s, 9 * s, [70, 62, 66], 218); p.rect(cx - 15 * s, cy - 15 * s, 30 * s, 2, [116, 104, 100], 219); for (const d of [-10, 8]) p.rect(cx + d * s, cy - 5 * s, 3 * s, 5 * s, [50, 44, 50], 217); for (let i = 0; i < 9; i++) p.rect(cx - 11 * s + i * 2.5 * s, cy - 16.5 * s, 2 * s, 2, i % 3 ? [214, 96, 48] : [255, 178, 88], 220, 190); p.light(cx, cy - 18 * s, 74 * s, [255, 150, 84], {power: 1.05, flicker: .5});
        const mx = W * .87; p.rect(mx - 15 * s, F - 23 * s, 30 * s, 2, WOOD[3], 214); for (const d of [-13, 11]) p.rect(mx + d * s, F - 21 * s, 2, 20 * s, WOOD[1], 213); p.rect(mx - 8 * s, F - 29 * s, 7 * s, 6 * s, [196, 204, 196], 215); p.rect(mx - 8 * s, F - 29 * s, 7 * s, 1, [98, 70, 48], 216); if (staff) { p.line(mx - 25 * s, F - 1, mx - 19 * s, F - 71 * s, 1.6, WOOD[4], 216); p.disc(mx - 19 * s, F - 71 * s, 1.6, WOOD[4], 216); }
        p.seat = {x: bx + 20 * s, y: by - 2 * s, blanket: by - 11 * s, lit: false}; p.breath = {s, x: bx + 20 * s, y: by - 12 * s}; p.placed = {};
    },
    // Gong-Ja's studio: one bulb, cuttings on every wall, and the old set tuned to news of the Tower.
    studio(p, rnd) {
        const {W, s, g, F} = backdrop(p, .68, (x, y) => shade([96, 100, 104], .84 + noise(x / 26, y / 20, 3) * .24), (u, d, x, y) => shade(Math.floor(u / 15) & 1 ? [92, 78, 66] : [102, 86, 72], .84 + noise(x / 5, y, 4) * .2), [66, 62, 64]);
        for (let i = 0; i < W / 9; i++) { const w = rnd.range(11, 24) * s + 2, h = rnd.range(12, 26) * s + 2, x = rnd.range(-4, W), y = rnd.range(3, g - 34 * s), paper = shade([214, 206, 182], rnd.range(.78, 1.02)); if (Math.abs(x + w / 2 - W * .7) < 30 * s && y > g - 74 * s) continue; p.rect(x + 1, y + 1, w, h, [58, 58, 64], 201); p.rect(x, y, w, h, paper, 202); p.rect(x + 1, y + 1, w - 2, 2, [54, 48, 50], 203); const photo = h * .45; p.rect(x + 1, y + 4, w * .55, photo, rnd.pick([[112, 104, 98], [132, 96, 74], [92, 100, 116]]), 203); p.disc(x + 1 + w * .27, y + 4 + photo * .45, photo * .22, [196, 170, 146], 203); for (let k = 5; k < h - 1; k += 2) p.rect(k < photo + 4 ? x + w * .62 : x + 1, y + k, k < photo + 4 ? w * .32 : (w - 2) * rnd.range(.6, 1), 1, shade(paper, .7), 203); if (rnd() > .7) p.disc(x + w * .5, y, 1, [206, 70, 60], 204); }
        const bx = W * .06, by = F - 4 * s; p.rect(bx, by - 9 * s, 78 * s, 9 * s, [126, 132, 146], 214); p.rect(bx, by - 9 * s, 78 * s, 1, [176, 182, 192], 214); p.rect(bx + 2, by - 13 * s, 17 * s, 6 * s, [206, 204, 198], 215); p.mass(bx + 52 * s, by - 9 * s, 27 * s, 6 * s, [[70, 78, 104], [92, 102, 132], [112, 124, 154]], 216, .2, 4); box(p, W * .34, F - 7 * s, 17 * s, 4 * s, [150, 116, 76], 216); p.rect(W * .34 + 5 * s, F - 13 * s, 6 * s, 6 * s, [206, 84, 64], 217); p.rect(W * .34 + 5 * s, F - 13 * s, 6 * s, 1, [246, 236, 214], 217);
        // The set, on two crates.
        const tw = 50 * s, th = 38 * s, tx = W * .7 - tw / 2, ty = F - 22 * s - th; box(p, tx - 2 * s, F - 22 * s, tw + 4 * s, 20 * s, [124, 92, 60], 214); p.rect(tx + tw / 2, F - 22 * s, 1, 20 * s, [72, 52, 40], 215); for (const y of [15, 8]) p.rect(tx - 2 * s, F - y * s, tw + 4 * s, 1, [84, 62, 46], 215); box(p, tx, ty, tw, th, [74, 66, 62], 217); p.rect(tx + 3 * s, ty + 3 * s, tw - 14 * s, th - 7 * s, [30, 34, 44], 218, 200); for (const y of [8, 15]) p.disc(tx + tw - 6 * s, ty + y * s, 1.8 * s, [168, 158, 140], 219); for (let k = 0; k < 4; k++) p.rect(tx + tw - 9 * s, ty + (22 + k * 3) * s, 6 * s, 1, INK, 219); p.line(tx + tw * .45, ty, tx + tw * .2, ty - 20 * s, .5, [170, 172, 180], 216); p.line(tx + tw * .5, ty, tx + tw * .82, ty - 17 * s, .5, [170, 172, 180], 216);
        p.tv = {x: Math.round(tx + 3 * s), y: Math.round(ty + 3 * s), w: Math.round(tw - 14 * s), h: Math.round(th - 7 * s)}; p.light(tx + tw * .4, ty + th * .5, 92 * s, [150, 186, 236], {power: .85, flicker: .7, halo: false});
        p.rect(W * .44, 0, 1, 20 * s, INK, 210); p.disc(W * .44, 22 * s, 3 * s, [255, 236, 180], 211, 230); p.light(W * .44, 24 * s, 150 * s, [255, 220, 164], {power: .85, halo: false}); p.placed = {};
    },
    // Evening in the city. The voices are round the corner, so the corner is all there is to see.
    alley(p, rnd) {
        const W = p.w, H = p.h, s = H / 186, brick = [[52, 38, 46], [80, 52, 54], [106, 68, 64], [132, 88, 78]], slab = [[42, 44, 58], [56, 58, 72], [72, 74, 88]], room = {hw: Math.min(W * .22, H * .5), ht: H * .52, hb: H * .16, vy: H * .56};
        castRoom(p, room, c => {
            const near = nearOf(c.k), {x, y} = c; if (c.hit === 'roof') return sky(p, x, y); if (c.hit === 'floor') { p.set(x, y, noise(c.X * 3, 6 / c.k * 2, 5) > .7 ? [84, 92, 120] : tone(slab, clamp(noise(c.X * 9, 20 / c.k, 3))), near + 8); return; }
            if (c.hit === 'back') { if (c.X > .28) { const k = clamp((c.X - .28) / .72); if (c.Y < -.9) return sky(p, x, y); p.set(x, y, k < .06 ? brick[3] : mixColor(courses(brick, c.X * 26 + 60, c.Y * 26 + 60, 5, 3, 9), [255, 190, 104], .3 + k * .42), near, 70 + k * 90); return; } if (c.Y < -.86) return sky(p, x, y); p.set(x, y, courses(brick, c.X * 40 + 60, c.Y * 26 + 60, 8, 3, 4), near); return; }
            const depth = c.Z * 60, tall = c.Y * 22 + 60, bay = Math.floor(depth / 9), lit = noise(bay * 3.7, Math.floor((tall - 34) / 9), c.X > 0 ? 5 : 8) > .55, window = depth % 9 > 3 && depth % 9 < 6.6 && (tall - 34) % 9 > 2 && (tall - 34) % 9 < 6.6 && c.Y < -.15; p.set(x, y, window ? lit ? [250, 206, 128] : [40, 46, 66] : courses(brick, depth * 2, tall * 1.3, 7, 3, c.X > 0 ? 2 : 6), near, window && lit ? 110 : 0);
        }); p.indoors = false; p.horizon = Math.round(room.vy); p.hazeAmount = .2;
        const F = Math.round(H * .845), cx = W / 2 + room.hw * .62, cy = room.vy; p.light(cx, cy - 4 * s, 96 * s, [255, 176, 96], {atNight: true, power: 1.15, flicker: .15}); p.corner = {x: cx, y: cy - 6 * s, s};
        for (let k = 0; k < 4; k++) { const y = 12 * s + k * 25 * s, x0 = W * .12, x1 = W * .27; p.rect(x0, y, x1 - x0, 2, [36, 36, 48], 196); for (let x = x0; x < x1; x += 5 * s) p.rect(x, y - 9 * s, 1, 9 * s, [36, 36, 48], 196); p.rect(x0, y - 9 * s, x1 - x0, 1, [60, 60, 76], 196); if (k) p.line(k & 1 ? x0 : x1, y, k & 1 ? x1 : x0, y - 25 * s, .5, [36, 36, 48], 196); }
        box(p, W * .15, F - 27 * s, 42 * s, 25 * s, [52, 82, 76], 216); p.rect(W * .15 - 2, F - 31 * s, 42 * s + 4, 4 * s, [70, 106, 98], 217); for (let y = Math.round(room.vy + room.hb); y < H; y++) { const d = (y - room.vy - room.hb) / (H - room.vy - room.hb), mid = cx - d * W * .16, half = room.hw * .3 * (1 + d * 2.2); for (let x = Math.max(0, mid - half | 0); x < Math.min(W, mid + half); x++) { const k = (1 - Math.abs(x - mid) / half) * (1 - d) * .55, q = (y * W + x) * 3; for (let c = 0; c < 3; c++) p.rgb[q + c] = mix(p.rgb[q + c], [255, 190, 110][c], k); } } p.placed = {};
    },
    // A plain hotel room, tidy as it was the day before: the curtains are drawn because no hour is given.
    hotelroom(p) {
        const {W, H, s, g, F} = backdrop(p, .67, (x, y) => shade(Math.floor(x / (7 * (p.h / 186) + 1)) & 1 ? [156, 130, 112] : [166, 140, 120], .94 + noise(x / 30, y / 20, 2) * .08), (u, d, x, y) => shade(Math.floor(u / 18 + d * 3) + Math.floor(u / 18 - d * 3) & 1 ? [98, 44, 54] : [112, 52, 60], .9 + noise(x, y, 4) * .1), [104, 74, 60]);
        const cw = 76 * s, cx = W * .29; p.rect(cx - cw / 2 - 5 * s, 8 * s, cw + 10 * s, 3 * s, GOLD, 206); for (let i = 0; i < cw; i++) { const fold = Math.sin(i / (3.1 * s)), edge = Math.abs(i - cw / 2) < 1; p.rect(cx - cw / 2 + i, 11 * s, 1, g - 14 * s - 11 * s, shade([72, 92, 112], edge ? .5 : .92 + fold * .16), 205); }
        const bx = W * .57, bw = W * .33, by = F - 4 * s; p.rect(bx + bw, by - 46 * s, 5 * s, 46 * s, [108, 70, 50], 212); p.rect(bx + bw, by - 46 * s, 5 * s, 2, [160, 112, 78], 212); p.rect(bx, by - 15 * s, bw, 15 * s, [232, 230, 226], 214); p.rect(bx, by - 21 * s, bw, 8 * s, [246, 244, 240], 215); p.rect(bx + 6 * s, by - 22 * s, bw * .26, 21 * s, [146, 56, 66], 216); p.rect(bx + 6 * s, by - 22 * s, bw * .26, 1, [196, 96, 100], 216); for (const o of [20, 0]) { const X = bx + bw - (23 + o * .7) * s, Y = by - (29 - o * .12) * s; p.rect(X, Y + 1, 21 * s, 8 * s - 2, [240, 238, 234], 217); p.rect(X + 1, Y, 21 * s - 2, 8 * s, [250, 248, 244], 217); p.rect(X + 1, Y + 8 * s - 1, 21 * s - 2, 1, [196, 194, 200], 217); }
        const lx = bx - 13 * s; box(p, lx - 9 * s, F - 26 * s, 18 * s, 23 * s, [118, 78, 54], 212); p.rect(lx - 1, F - 37 * s, 2, 11 * s, GOLD, 213); for (let k = 0; k < 11 * s; k++) p.rect(lx - (5 + k * .32) * s, F - 48 * s + k, (10 + k * .64) * s, 1, [255, 232, 180], 214, 210); p.light(lx, F - 42 * s, 128 * s, [255, 206, 140], {power: 1.05}); p.rect(W * .7, 15 * s, 40 * s, 27 * s, GOLD, 206); p.rect(W * .7 + 2, 15 * s + 2, 40 * s - 4, 27 * s - 4, [112, 142, 156], 207); p.rect(W * .7 + 2, 32 * s, 40 * s - 4, 42 * s - 32 * s - 2, [84, 112, 92], 208); p.mass(W * .7 + 26 * s, 31 * s, 8 * s, 4 * s, [[70, 92, 88], [92, 118, 102]], 208, .1, 3);
        box(p, W * .1, F - 30 * s, 34 * s, 27 * s, [104, 70, 52], 212); p.rect(W * .1 + 4 * s, F - 21 * s, 26 * s, 1, [60, 40, 34], 213); p.rect(W * .1 + 14 * s, F - 26 * s, 5 * s, 1, GOLD, 213); p.rect(W * .1 + 8 * s, F - 38 * s, 4 * s, 8 * s, [150, 196, 206], 213); p.light(W * .2, H * .1, 130 * s, [255, 226, 190], {power: .5, halo: false}); p.placed = {};
    },
    // The tenth floor: a fine hall with the dolls sat along it, and fire coming in from both sides.
    dollmansion(p, rnd, season, {memory = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, room = {hw: Math.min(W * .32, H * .82), ht: H * .36, hb: H * .2, vy: H * .46}, paper = [[56, 24, 40], [78, 32, 48], [100, 42, 56], [128, 60, 66]], floor = [[44, 32, 38], [74, 52, 50], [104, 76, 62]];
        castRoom(p, room, c => { const near = nearOf(c.k), {x, y} = c; if (c.hit === 'floor') { const cell = Math.floor(c.X * 5) + Math.floor(12 / c.k * 1.2) & 1; p.set(x, y, Math.abs(c.X) < .3 ? tone([[104, 28, 38], [132, 38, 46]], cell * .7) : tone(floor, cell ? .7 : .25), near + 8); return; } if (c.hit === 'roof') { p.set(x, y, tone(paper, .1 + (Math.abs((c.X * 4 + 8) % 1 - .5) < .06 ? .3 : 0)), near); return; } const a = c.hit === 'side' ? c.Z * 9 : c.X * 5 + 5, post = a % 1 < .1, dado = c.Y > .42; p.set(x, y, Math.abs(c.Y - .42) < .035 || c.Y < -.93 ? GOLD.map(v => v * .72) : post ? paper[3] : dado ? tone(WOOD, .22 + noise(a * 3, c.Y * 4, 2) * .2) : tone(paper, clamp(.34 + ((Math.floor(a * 6) + Math.floor(c.Y * 9 + 9)) % 3 === 0 ? .3 : 0))), near); }); p.indoors = 'hall';
        const g = Math.round(room.vy + room.hb), F = Math.round(H * .845); p.rect(W / 2 - 1, 0, 1, 18 * s, GOLD, 128); p.rect(W / 2 - 21 * s, 18 * s, 42 * s, 2, GOLD, 129); for (let i = 0; i < 6; i++) { const x = W / 2 + (i - 2.5) * 8 * s; p.rect(x, 13 * s, 1.5, 5 * s, [240, 230, 206], 130); p.set(x, 12 * s, [255, 226, 150], 131, 230); } p.light(W / 2, 18 * s, 90 * s, [255, 190, 120], {power: .7});
        // The dolls: china faces, best clothes, hands in their laps. None of them is marked as the one you want.
        const bench = g + 3 * s; p.rect(W / 2 - 74 * s, bench - 7 * s, 148 * s, 3 * s, WOOD[3], 150); p.rect(W / 2 - 74 * s, bench - 4 * s, 148 * s, 6 * s, WOOD[1], 149); const cloth = [[176, 82, 108], [96, 122, 176], [206, 176, 104], [118, 154, 122], [156, 110, 172], [214, 206, 214], [186, 96, 72]];
        for (let i = 0; i < 7; i++) { const x = W / 2 + (i - 3) * 20.5 * s, y = bench - 7 * s, c = cloth[i], hair = [[72, 46, 38], [218, 184, 112], [40, 34, 44], [160, 84, 54]][i % 4]; for (let k = 0; k < 13 * s; k++) p.rect(x - (2.4 + k * .34) * s, y - 13 * s + k, (4.8 + k * .68) * s, 1, shade(c, 1.1 - k / (13 * s) * .35), 152); for (const d of [-2.6, 1]) { p.rect(x + d * s, y, 1.7 * s, 6 * s, [236, 226, 214], 153); p.rect(x + d * s, y + 5 * s, 2 * s, 1.6 * s, INK, 153); } p.disc(x, y - 17 * s, 4.7 * s, hair, 153); p.disc(x, y - 16.4 * s, 3.5 * s, [246, 232, 220], 154); for (const d of [-1.4, 1.2]) p.set(x + d * s, y - 16.6 * s, INK, 155); p.set(x, y - 14.6 * s, [196, 70, 74], 155); p.rect(x - 2 * s, y - 12.6 * s, 4 * s, 1, [250, 244, 236], 155); }
        for (const u of [.07, .93]) p.light(W * u, F - 16 * s, 116 * s, [255, 128, 56], {power: 1.25}); p.light(W / 2, bench - 8 * s, 84 * s, [255, 214, 170], {power: .9, halo: false}); p.fallen = memory; p.blaze = {F, s}; p.placed = {};
    },
    // Benny's spot: his usual tree, a bench to eat at, and nobody near enough to hear.
    wishpark(p, rnd, season, {dinner = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = Math.round(H * .54), F = Math.round(H * .845);
        treeline(p, g + 3 * s, 96, rnd, season, {h: 30 * s + 4, every: 8, firs: .05}); treeline(p, g + 9 * s, 122, rnd, season, {h: 17 * s + 3, every: 9, firs: 0}); ground(p, g + 7 * s, GRASS[season], {from: 140, path: d => [W * (.6 + .24 * (1 - d) - .1 * d), 3 + d * W * .13], pathTones: [[150, 132, 104], [176, 158, 124], [200, 182, 146]]});
        broadleaf(p, W * .95, g + 32 * s, 84 * s, 188, rnd, LEAF[season]);
        const tx = W * .2; broadleaf(p, tx, F - 3 * s, 166 * s, 210, rnd, LEAF[season]); for (let y = 0; y < 74 * s; y++) { const flare = Math.max(0, 1 - y / (16 * s)) ** 2 * 10 * s, half = 7.5 * s + flare; for (let i = -half | 0; i <= half; i++) p.set(tx + i + y * .02, F - 3 * s - y, tone(BARK, clamp(.66 - i / half * .4 + (noise(i / 2, y / 9, 5) - .5) * .5)), 211); }
        const bx = W * .76, by = F - 2 * s, bw = 76 * s, iron = [58, 62, 66]; for (const d of [-.4, .36]) { p.rect(bx + bw * d, by - 33 * s, 2.4 * s, 20 * s, iron, 213); p.rect(bx + bw * d - 2 * s, by - 10 * s, 2.4 * s, 10 * s, iron, 216); p.rect(bx + bw * d + 5 * s, by - 10 * s, 2.4 * s, 7 * s, iron, 213); } for (const y of [33, 26]) { p.rect(bx - bw / 2, by - y * s, bw, 4.4 * s, WOOD[3], 214); p.rect(bx - bw / 2, by - y * s, bw, 1, WOOD[4], 215); } for (const [y, k] of [[17, 1], [13.4, 1.16]]) { p.rect(bx - bw / 2 - 2, by - y * s, bw + 4, 3 * s, shade(WOOD[4], k), 218); p.rect(bx - bw / 2 - 2, by - (y - 3) * s, bw + 4, 1, WOOD[1], 218); }
        if (dinner) { const y = by - 14 * s; p.mass(bx, y, 13 * s, 2.6 * s, [[206, 208, 214], [240, 242, 244]], 220, .02, 1); p.mass(bx - 3 * s, y - 2.6 * s, 6.6 * s, 3 * s, [[84, 42, 32], [126, 66, 44], [160, 92, 58]], 222, .1, 2); p.mass(bx + 6 * s, y - 2.4 * s, 3.4 * s, 2.4 * s, [[206, 160, 78], [240, 204, 112]], 222, .1, 3); p.disc(bx + 9.4 * s, y - 1.6 * s, 1.4 * s, [98, 154, 70], 223); p.dinner = {x: bx, y: y - 5 * s, s}; }
        for (let i = 0; i < W / 6; i++) { const x = rnd.range(0, W), y = rnd.range(g + 26 * s, H); if (Math.abs(x - bx) < bw * .56 && y < by) continue; tuft(p, x, y, rnd.int(3, 5), GRASS[season], 236, rnd); if (rnd() > .7) p.disc(x, y - 3, .9, rnd.pick([[246, 232, 170], [236, 180, 196], [244, 244, 240]]), 237); } p.wish = {s, F}; p.placed = {benny: [.3, -5, 'stand', false]};
    },
};

// ------------------------------------------------------------------ what moves in them
function drawBreath(p, {put, glow}, t, state, w) {
    const {s} = p.breath, {held, building, far, form} = qiOf(state), x = p.breath.x ?? w * .48, y = p.breath.y ?? p.floor - 15, ring = 17 + 5 * s, slow = 1 + .1 * Math.sin(t * .9);
    const mote = (a, k, r = ring) => { for (let q = 0; q < 16; q++) { const b = a - q * .07, X = x + Math.cos(b) * r * slow, Y = y + Math.sin(b) * r * .42 * slow; put(X, Y, QI, k * (1 - q / 16)); put(X, Y + 1, [58, 170, 150], k * (1 - q / 16) * .8); } const X = x + Math.cos(a) * r * slow, Y = y + Math.sin(a) * r * .42 * slow; glow(X, Y, 8, QI, k); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) put(X + a, Y + b, [236, 255, 250], k); };
    for (let i = 0; i < held; i++) mote(t * .8 + i / held * TAU, form ? .5 : 1);
    if (building) { const ready = far * building; for (let i = 0; i < building; i++) { const k = clamp(ready - i); if (k >= 1) mote(t * .8 + i / building * TAU, 1); else if (k > 0 || i === Math.floor(ready)) for (let q = 0; q < 10; q++) { const u = (t * .45 + q / 10) % 1; put(x + Math.sin(q * 2.7) * (1 - u) * 22, p.floor + 2 - u * (p.floor - y), QI, Math.sin(u * Math.PI) * .75); } } }
    if (form) { const u = t % 1.5 / .5; if (u < 1.6) for (let i = 0; i <= 44; i++) { const a = -2.5 + i / 44 * 2.7; if (i / 44 > u) break; for (const [r, k] of [[27, 1], [25, .6], [23, .3]]) put(x + Math.cos(a) * r, p.floor - 15 + Math.sin(a) * r * .95, [232, 255, 248], k * clamp(1.6 - u)); } }
}
const STAR = []; for (let q = -8; q <= 8; q++) for (let n = -8; n <= 8; n++) { const a = Math.abs(q), b = Math.abs(n), far = Math.min(a, b) * 2.6 + Math.max(a, b); if (far <= 8) STAR.push([q, n, far < 4 ? [255, 254, 236] : [255, 226, 122]]); }
const CARD = {clock: [[246, 204, 96], [150, 104, 36]], fire: [[240, 116, 72], [128, 38, 40]]};
function drawCards(cards, {put, glow}, t, x, y) {
    for (const [i, name] of cards.entries()) { // a card turns on its long edge, face and back
        const [face, edge] = CARD[name], X = x + (i - (cards.length - 1) / 2) * 20, Y = y - 50 + Math.sin(t * 1.3 + i * 2) * 1.6, turn = Math.cos(t * .9 + i), half = Math.max(.6, Math.abs(turn) * 5); glow(X, Y, 19, face, .7); for (let q = 0; q < 6; q++) { const u = (t * .4 + q / 6) % 1; put(X + Math.sin(q * 2.4) * 9, Y + 9 - u * 22, [255, 244, 206], Math.sin(u * Math.PI) * .9); }
        for (let j = -8; j <= 8; j++) for (let k = -Math.round(half); k <= half; k++) { const rim = Math.abs(j) === 8 || Math.abs(k) >= half - .7; put(X + k, Y + j, rim ? edge : turn > 0 ? face : shade(face, .72), 1); }
        if (half > 2.4) { if (name === 'clock') { for (let q = 0; q < 10; q++) put(X + Math.cos(q / 10 * TAU) * 2.2 * Math.abs(turn), Y + Math.sin(q / 10 * TAU) * 2.4, edge, 1); put(X, Y, edge, 1); put(X, Y - 1, edge, 1); } else for (const [k, j] of [[0, -3], [0, -2], [-1, -1], [0, -1], [1, 0], [-1, 0], [0, 0], [-1, 1], [1, 1], [0, 2]]) put(X + k, Y + j, [255, 226, 150], 1); }
    }
}
/** The moving part of these rooms, drawn behind the people. */
export function drawMore(p, tools, t, state) {
    const {put, glow, w, h} = tools, x = w * .48, y = p.floor;
    if (p.breath) drawBreath(p, tools, t, state, w);
    if (p.tv) {
        const {x: X, y: Y, w: a, h: b} = p.tv, {comment} = returnsOf(state); // two people at a desk, the guest in red; the comment runs under them only while it exists
        const talk = Math.sin(t * 5) > 0 ? 1 : 0, guest = t % 7 < 4.4; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { let c = mixColor([74, 98, 146], [44, 54, 92], j / b); const head = (u, v, r) => Math.hypot(i - a * u, j - b * v) < b * r, body = (u, v) => j > b * v && Math.abs(i - a * u) < a * .13 + (j - b * v) * .3; if (body(.3, .5)) c = [104, 112, 128]; if (head(.3, .36, .13)) c = [226, 186, 154]; if (body(.69, .46)) c = [186, 48, 40]; if (head(.69, .31, .15)) c = j < b * .27 ? [206, 70, 44] : [230, 188, 154]; if (j > b * .8) c = [226, 226, 230]; if ((j + Math.floor(t * 9)) % 7 === 0) c = shade(c, .84); put(X + i, Y + j, c, 1); }
        const m = guest ? .69 : .3; if (talk) put(X + a * m, Y + b * (guest ? .39 : .43), [96, 40, 40], 1); if (t % 1.6 < 1) { put(X + 1, Y + 1, [255, 64, 58], 1); put(X + 2, Y + 1, [255, 64, 58], 1); }
        if (comment) for (let i = 0; i < a; i++) { const at = Math.floor(i + t * 9) % (a + 14); if (at < a * .8) { const word = noise(Math.floor(at / 3), 2, 4) > .24; for (const j of [0, 1]) put(X + i, Y + b * .84 + j, word && at % 3 < 2 ? [40, 48, 86] : [226, 226, 230], 1); put(X + i, Y + b * .8 - 1, [255, 214, 92], 1); } }
    }
    if (p.corner) for (const [n, dx, dy] of [[0, 0, 0], [1, 13, -13]]) { // voices from round the corner, one answering the other, and nobody in sight
        const age = (t + n * 1.7) % 3.4, k = clamp(Math.min(age / .2, (2.1 - age) / .3)); if (k <= 0) continue; const X = Math.round(p.corner.x - 10 + dx), Y = Math.round(p.corner.y - 6 + dy);
        for (let j = 0; j < 9; j++) for (let i = 0; i < 17; i++) { if ((i === 0 || i === 16) && (j === 0 || j === 8)) continue; put(X + i, Y + j, i === 0 || i === 16 || j === 0 || j === 8 ? [40, 34, 46] : [246, 242, 230], k); } for (let i = 0; i < 3; i++) { put(X + 13 + i, Y + 8 + i, [246, 242, 230], k); const up = Math.sin(t * 7 - i * .9) > .4 ? 1 : 0; for (const a of [0, 1]) for (const b of [0, 1]) put(X + 3 + i * 4 + a, Y + 4 - up + b, [70, 60, 78], k); } }
    if (p.blaze) {
        const {F, s} = p.blaze, {safe} = returnsOf(state), foot = F + 8 * s; for (let i = 0; i < w; i += 2) { const edge = Math.abs(i - w / 2) / (w / 2), near = Math.abs(i - x) / w; let tall = Math.max(0, edge - (safe ? .36 : .42)) * 118 * s * (.55 + noise(i / 5, t * 2.4, 3) * .9); if (safe) tall *= clamp((near - .14) * 6); if (tall < 2) continue; const low = foot + noise(i / 4, 1, 2) * 3; for (let j = 0; j < tall; j += 2) { const u = j / tall; if (u > .15 && noise(i / 3.2, j / 6 + t * 7, 6) < u * .75) continue; const c = u < .28 ? [255, 236, 158] : u < .6 ? [255, 164, 62] : [214, 70, 44], k = .92 - u * .4, X = i + Math.sin(j / 5 + t * 5) * 1.4; put(X, low - j, c, k); put(X + 1, low - j, c, k); put(X, low - j - 1, c, k); put(X + 1, low - j - 1, c, k); } }
        for (let i = 0; i < 16; i++) { const u = (t * .3 + noise(i, 1, 5)) % 1; put(noise(i, 6, 2) * w + Math.sin(t + i) * 5, F - u * F, [255, 190, 96], Math.sin(u * Math.PI) * .9); }
        if (safe) for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, r = 22 + Math.sin(t * 2 + a * 3); put(x + Math.cos(a) * r, y - 14 + Math.sin(a) * r * 1.05, [255, 176, 110], .5 + .4 * Math.sin(a * 2 + t * 3)); }
    }
    if (p.wish) {
        const {s} = p.wish, v = wishOf(state), bx = w * .3; for (let i = 0; i < v.left; i++) { const a = (i - (v.left - 1) / 2) * .72, X = x + Math.sin(a) * 33, Y = y - 26 - Math.cos(a) * 26 + Math.sin(t * 1.5 + i * 1.8) * 1.6, k = .85 + .15 * Math.sin(t * 3 + i); glow(X, Y, 12, [255, 214, 96], .9 * k); for (const [q, n, c] of STAR) put(X + q, Y + n, c, k); } // one star for each wish left today
        const PAD = ['..#######..', '.#########.', '##o####o###', '#ooo##o#o##', '##o####o###', '####...####', '##.......##'], game = (X, Y, k) => { glow(X, Y, 11, [176, 146, 240], .5 * k); PAD.forEach((row, b) => [...row].forEach((c, a) => { if (c !== '.') put(X - 5 + a, Y - 3 + b, c === 'o' ? [250, 244, 255] : [126, 92, 206], k); })); };
        if (v.agreed) { for (let i = 0; i <= 40; i++) { const u = i / 40; put(mix(bx + 6, x - 6, u), y - 24 - Math.sin(u * Math.PI) * 7, [230, 220, 250], (i + Math.floor(t * 6)) % 4 < 2 ? .75 : .15); } game(bx, y - 46 + Math.sin(t * 2), 1); } // agreed, and neither side has moved yet
        if (v.games) game(x + 20, y - 15 + Math.sin(t * 2), 1);
        if (p.dinner) for (let i = 0; i < 8; i++) { const u = (t * .35 + i / 8) % 1; for (const q of [0, 1]) put(p.dinner.x + (i % 4 - 1.5) * 5 * s + Math.sin(u * 6 + i) * 2 + q, p.dinner.y - u * 18 * s, [246, 246, 246], Math.sin(u * Math.PI) * .55); }
    }
    if (/^book\.sss\.revival/.test(String(state.worldId))) drawCards(returnsOf(state).cards, tools, t, x, y);
}
