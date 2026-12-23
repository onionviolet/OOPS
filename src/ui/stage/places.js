// The places the stage can paint. Each painter lays down surfaces from the farthest to the nearest;
// light.js does the rest. A place is a view of the kind of ground the hero stands on: it is not a map
// and it claims no building, person or way out that the game has not named.
import {Painting, clamp, mix, mixColor, shade, seeded, noise, fbm, smooth} from './pixels.js';

const LEAF = {
    Spring: [[36, 70, 42], [58, 102, 52], [94, 142, 66], [146, 184, 96]], Summer: [[22, 50, 36], [36, 78, 44], [62, 110, 52], [104, 148, 66]],
    Autumn: [[82, 38, 28], [134, 62, 30], [188, 100, 36], [226, 156, 60]], Winter: [[50, 50, 56], [70, 70, 72], [94, 92, 90], [126, 124, 118]],
};
const GRASS = {
    Spring: [[44, 80, 42], [66, 108, 50], [96, 138, 62], [138, 172, 84]], Summer: [[40, 68, 38], [60, 94, 44], [88, 120, 54], [126, 150, 70]],
    Autumn: [[78, 64, 36], [112, 90, 44], [146, 118, 56], [180, 150, 78]], Winter: [[74, 78, 74], [100, 102, 92], [128, 128, 112], [156, 154, 136]],
};
const FIR = [[18, 40, 38], [26, 58, 48], [40, 78, 56], [64, 102, 70]], BARK = [[40, 30, 30], [62, 46, 40], [88, 66, 52], [118, 92, 70]], ROCK = [[46, 48, 58], [70, 72, 82], [98, 100, 106], [134, 134, 134]];
const EARTH = [[58, 44, 38], [84, 64, 50], [112, 88, 66], [142, 116, 86]], tone = (tones, v) => tones[clamp(v * tones.length | 0, 0, tones.length - 1)];

// ------------------------------------------------------------------ parts
function ridge(p, {y, rise, scale, seed, near, light, dark, cap = null, capAt = 0, bottom = p.h}) {
    const line = [];
    for (let x = -1; x <= p.w; x++) line.push(y - rise * fbm(x / scale, seed * 3.7, seed, 4) * 1.6 + rise * .4);
    for (let x = 0; x < p.w; x++) {
        const top = line[x + 1], span = 5, slope = line[Math.min(p.w + 1, x + 1 + span)] - line[Math.max(0, x + 1 - span)], face = clamp(.5 - slope / (span * 1.5));
        for (let j = Math.max(0, top | 0); j < bottom; j++) {
            const grain = noise(x * .35 + j * .22, j * .5, seed), fold = noise((x + (j - top) * .55) / 9, j / 26, seed + 2), lit = clamp(.2 + face * .5 + (grain - .5) * .4 + (fold - .5) * .7 - (j - top) / 110);
            let c = mixColor(dark, light, Math.round(lit * 5) / 5); if (cap && j - top < (capAt - top) * (.3 + grain * .6 + fold * .5)) c = mixColor(cap, light, clamp(.5 - lit * .8) + (face < .4 ? .25 : 0)); p.set(x, j, c, near);
        }
    }
    return line.slice(1);
}
function ground(p, top, tones, {seed = 1, from = 150, to = 255, path = null, pathTones = EARTH} = {}) {
    for (let x = 0; x < p.w; x++) {
        const t0 = Math.round(typeof top === 'function' ? top(x) : top + noise(x / 14, seed, seed) * 2);
        for (let y = Math.max(0, t0); y < p.h; y++) {
            const d = (y - t0) / Math.max(1, p.h - t0), wide = 1 + d * 5, n = fbm(x / (5 * wide), y / (1.3 + d * 2.4), seed, 3); let c = tone(tones, clamp(n * 1.1 - .06 + (1 - d) * .12));
            if (path) { const [cx, half] = path(d), off = Math.abs(x - cx) / half + (noise(x * .5, y * .6, seed + 5) - .5) * .35; if (off < 1) c = tone(pathTones, clamp(n * .8 + .22 - off * .2)); }
            p.set(x, y, c, mix(from, to, d)); p.flat[y * p.w + x] = 1;
        }
    }
}
function tuft(p, x, y, n, tones, near, rnd) { for (let i = 0; i < n; i++) { const h = rnd.int(2, 3 + n * .6), lean = rnd.range(-1.2, 1.2), c = rnd.pick(tones); for (let j = 0; j < h; j++) p.set(x + i - n / 2 + lean * j / h * 1.5, y - j, c, near); } }
function fir(p, x, y, h, near, rnd, tones = FIR) {
    p.rect(x, y - 2, 1 + (h > 24), 3, BARK[1], near);
    for (let j = 0; j < h; j++) {
        const t = j / h, tier = (j % Math.max(3, h / 5 | 0)) / Math.max(3, h / 5 | 0), half = Math.max(0, t * h * .24 * (.55 + tier * .6));
        for (let i = -Math.round(half); i <= half; i++) p.set(x + i, y - h + j, tone(tones, clamp(.62 - i / (half * 2 + 1) * .5 - tier * .5 + rnd() * .22)), near);
    }
}
function broadleaf(p, x, y, h, near, rnd, tones, bare = false) {
    const lean = rnd.range(-.12, .12) * h, r = Math.max(1, h / 18), cx = x + lean, crown = y - h * .66;
    p.line(x, y, x + lean * .6, crown, [r, r * .7], BARK[1], near); p.line(x - r * .5, y, x + lean * .6 - r * .4, crown, [r * .4, r * .3], BARK[2], near);
    for (let i = 0; i < 4; i++) { const a = -Math.PI * (.18 + i * .21) + rnd.range(-.1, .1), l = h * rnd.range(.28, .42); p.line(x + lean * .5, crown + h * .12, x + lean * .5 + Math.cos(a) * l, crown + h * .12 + Math.sin(a) * l, [r * .5, .5], BARK[1], near);
        if (bare) for (let k = 0; k < 2; k++) { const b = a + rnd.range(-.7, .7), sx = x + lean * .5 + Math.cos(a) * l * .7, sy = crown + h * .12 + Math.sin(a) * l * .7; p.line(sx, sy, sx + Math.cos(b) * l * .5, sy + Math.sin(b) * l * .5, .4, BARK[1], near); } }
    if (bare) return;
    // A crown is several clumps, darkest behind and below, brightest on top: that is what stops it reading as a ball.
    const clumps = Array.from({length: 11}, (_, i) => { const a = i / 11 * Math.PI * 2, d = i % 3 ? 1 : .4; return [cx + Math.cos(a) * h * .27 * d + rnd.range(-.04, .04) * h, crown - h * .13 + Math.sin(a) * h * .17 * d, h * rnd.range(.1, .16)]; }).sort((a, b) => b[1] - a[1]);
    for (const [bx, by, br] of clumps) p.mass(bx, by + br * .3, br * 1.3, br * 1.05, [shade(tones[0], .8), tones[0], tones[1]], near, .6, rnd.int(1, 99));
    for (const [bx, by, br] of clumps) p.mass(bx - br * .1, by - br * .1, br * 1.1, br * .8, tones, near, .6, rnd.int(1, 99));
}
function willow(p, x, y, h, near, rnd, tones, bare) {
    p.line(x, y, x + h * .06, y - h * .62, [h / 13, h / 22], BARK[1], near); p.line(x - 1, y, x + h * .05 - 1, y - h * .6, [h / 30, .6], BARK[3], near);
    if (!bare) for (let i = 0; i < 5; i++) p.mass(x + rnd.range(-.24, .28) * h, y - h * rnd.range(.68, .86), h * .2, h * .13, tones, near, .5, i);
    for (let i = 0; i < h * 1.05; i++) {
        const u = i / (h * 1.05) * 2 - 1, sx = x + h * .04 + u * h * .47, sy = y - h * (.84 - u * u * .28) + rnd.range(-2, 2), len = h * rnd.range(.26, .6) * (1 - Math.abs(u) * .15), c = tone(bare ? BARK : tones, clamp(.62 - u * .3 + rnd.range(-.3, .3)));
        for (let j = 0; j < len; j++) if (!bare || j % 3) p.set(sx + Math.sin(j / 9 + i) * .8 + u * j * .05, sy + j, shade(c, 1.06 - j / len * .28), near);
    }
}
function rocks(p, x, y, r, near, rnd, tones = ROCK) { p.mass(x, y - r * .5, r * 1.25, r * .8, tones, near, .3, rnd.int(1, 99)); }
function fence(p, y, near, rnd, from = 0, to = p.w) { for (let x = from; x < to; x += 9) { p.rect(x, y - 7, 2, 8, BARK[1], near); p.set(x, y - 7, BARK[3], near); } for (const dy of [5, 2]) for (let x = from; x < to; x++) p.set(x, y - dy + (noise(x / 9, dy, 4) > .6 ? 1 : 0), dy === 5 ? BARK[3] : BARK[2], near); }
/** A house seen a little from the side: lit front, shaded end, thatch or tile, one window that glows at night. */
function house(p, x, y, n, near, rnd, {wall = [214, 186, 146], roof = [[96, 44, 42], [140, 62, 48], [184, 92, 60]], beam = [70, 48, 44], end = shade(wall, .7), lit = true, chimney = true, tall = 1} = {}) {
    x = Math.round(x); y = Math.round(y); const wide = Math.round(n * 2.1), deep = Math.round(n * 1.1), hi = Math.round(n * tall), peak = Math.round(n * .95), top = y - hi;
    p.rect(x, top, wide, hi, wall, near); p.rect(x + wide, top, deep, hi, end, near);
    for (let i = 0; i < wide * hi / 6; i++) p.set(x + rnd.int(0, wide - 1), top + rnd.int(0, hi - 1), shade(wall, rnd.range(.9, 1.06)), near);
    for (const bx of [0, Math.round(wide / 2), wide - 1]) p.rect(x + bx, top, 1, hi, beam, near); p.rect(x, top, wide + deep, 1, beam, near); p.rect(x, y - 1, wide + deep, 1, ROCK[1], near);
    if (n > 8) for (let i = 0; i < Math.round(wide / 2) - 1; i++) p.set(x + 1 + i, top + 1 + i * (hi - 2) / (wide / 2), beam, near);
    if (chimney) { p.rect(x + wide - n * .3, top - peak - n * .35, Math.max(2, n * .24), n * .7, ROCK[1], near); p.smoke = [...(p.smoke || []), [x + wide - n * .2, top - peak - n * .4]]; }
    for (let j = 0; j <= peak; j++) { const cut = Math.round((peak - j) * .55), row = top - peak + j; for (let i = -1; i < wide + deep + 1 - cut * .2; i++) { const sx = x + cut * .4 + i, front = i < wide - cut * .1; if (sx > x + wide + deep + 1 - (peak - j) * .9) break; p.set(sx, row, shade(roof[front ? (j % 3 === 2 ? 0 : rnd() > .5 ? 1 : 2) : 0], front ? 1 : .8), near); } }
    const wx = x + Math.round(wide * .68), wy = top + Math.round(hi * .3), ws = Math.max(2, Math.round(n * .22)); p.rect(wx - 1, wy - 1, ws + 2, ws + 2, beam, near);
    p.rect(wx, wy, ws, ws, lit ? [255, 206, 112] : [70, 86, 104], near, lit ? 100 : 0); if (ws > 2) { p.rect(wx + (ws >> 1), wy, 1, ws, beam, near); }
    const dw = Math.max(2, Math.round(n * .3)), dh = Math.max(3, Math.round(hi * .62)); p.rect(x + Math.round(wide * .2), y - dh, dw, dh, [84, 54, 44], near); p.set(x + Math.round(wide * .2) + dw - 1, y - dh / 2, [214, 170, 90], near);
    if (lit) p.light(wx + ws / 2, wy + ws / 2, n * 2.1, [255, 178, 92], {atNight: true, power: 1.05});
}
function lampPost(p, x, y, h, near, color = [255, 206, 118]) {
    x = Math.round(x); y = Math.round(y); p.rect(x, y - h, 1, h, [34, 36, 44], near); p.rect(x - 1, y - 2, 3, 2, [34, 36, 44], near); p.rect(x - 1, y - h - 4, 3, 1, [34, 36, 44], near); p.rect(x - 1, y - h - 3, 3, 3, color, near, 100); p.set(x, y - h - 5, [34, 36, 44], near); p.rect(x - 2, y - h, 5, 1, [34, 36, 44], near);
    p.light(x, y - h * .5, Math.max(36, h * 1.7), color, {atNight: true, power: 1.15}); p.light(x, y - h - 2, 11, color, {atNight: true, power: 1});
}
function pond(p, y0, y1, {left = 0, right = p.w, tint = [46, 84, 96], bank = EARTH, seed = 3} = {}) {
    for (let y = Math.round(y0); y < y1; y++) { const t = (y - y0) / Math.max(1, y1 - y0), inset = (1 - Math.sin(Math.PI * clamp(t * .8 + .18))) * 26; for (let x = Math.max(0, left + inset + noise(y / 4, 1, seed) * 6 | 0); x < Math.min(p.w, right - inset - noise(y / 4, 2, seed) * 6); x++) { p.set(x, y, mixColor(tint, shade(tint, .6), t), 235); p.water[y * p.w + x] = Math.max(1, Math.round(y0)); } }
}
function reeds(p, x, y, n, near, rnd, tones) { for (let i = 0; i < n; i++) { const h = rnd.int(8, 18), lean = rnd.range(-.18, .18), sx = x + rnd.range(-n, n) * .8, c = rnd.pick(tones); for (let j = 0; j < h; j++) p.set(sx + lean * j * j / h, y - j, c, near); if (rnd() > .55) p.rect(sx + lean * h, y - h - 2, 1, 4, [104, 66, 42], near); } }
/** Leaves, grass or stone close to the eye, almost black, so the view has a front. */
function frame(p, rnd, {left = true, right = true, tones = [[14, 26, 24], [20, 36, 30]], low = true} = {}) {
    const s = Math.min(1, p.h / 170), drape = (x0, dir) => { for (let i = 0; i < 46 * s; i++) { const x = x0 + dir * rnd.range(-2, 40 * s), len = rnd.range(4, 26) * s * (1 - Math.abs(x - x0) / (52 * s)); p.mass(x, rnd.range(-2, 5 * s), 5 * s + 1, 3 * s + 1, tones, 255, .7, i); for (let j = 0; j < len; j++) p.set(x + Math.sin(j / 4 + i) * 1.1, j, tones[i & 1], 255); } };
    if (left) drape(0, 1); if (right) drape(p.w, -1);
    if (low) for (let x = 0; x < p.w; x += 2) { const e = Math.abs(x / p.w * 2 - 1), h = (e ** 3 * 13 + noise(x / 7, 3, 8) * 4) * s; for (let j = 0; j < h; j++) p.set(x + Math.sin(x + j / 3) * .9, p.h - 1 - j, tones[(x >> 1) & 1], 255); }
}
const at = (p, f) => Math.round(p.h * f);

// ------------------------------------------------------------------ outdoors
function hills(p, rnd, season, {peaks = true, seed = 2} = {}) {
    const g = p.horizon = at(p, .56), s = p.h / 186;
    if (peaks) { ridge(p, {y: g - 34 * s, rise: 52 * s, scale: 46, seed, near: 34, light: [150, 156, 168], dark: [84, 94, 116], cap: [236, 240, 244], capAt: g - 48 * s, bottom: g + 4}); ridge(p, {y: g - 14 * s, rise: 34 * s, scale: 34, seed: seed + 4, near: 70, light: [112, 128, 128], dark: [66, 84, 96], bottom: g + 4}); }
    const wood = LEAF[season]; ridge(p, {y: g - 2 * s, rise: 18 * s, scale: 40, seed: seed + 9, near: 108, light: wood[2], dark: wood[1], bottom: g + 6}); return {g, s};
}
function treeline(p, y, near, rnd, season, {h = 15, every = 4, firs = .5} = {}) { for (let x = -4; x < p.w + 4; x += every) { const hh = h * rnd.range(.6, 1.25), yy = y + noise(x / 20, 2, 6) * 4; if (rnd() < firs) fir(p, x, yy, hh, near, rnd); else p.mass(x, yy - hh * .5, hh * .36, hh * .5, LEAF[season], near, .5, x + 9); } }

const PLACES = {
    village(p, rnd, season) {
        const {g, s} = hills(p, rnd, season), W = p.w; treeline(p, g + 3, 122, rnd, season, {h: 13 * s + 3});
        ground(p, g + 2, GRASS[season], {from: 132, path: d => [W * (.5 + .1 * Math.sin(d * 3.4)), 3 + d * W * .16]});
        const far = [[.06, 6, 7], [.2, 3, 8], [.4, 2, 7], [.6, 3, 8], [.76, 5, 7], [.9, 3, 8]]; for (const [x, dy, n] of far) house(p, W * x, g + dy + 5 * s, n * (.6 + .4 * s), 150, rnd, {chimney: false, roof: rnd() > .5 ? undefined : [[92, 76, 52], [128, 106, 68], [160, 136, 88]]});
        for (let i = 0; i < W / 34; i++) broadleaf(p, rnd.range(0, W), g + rnd.range(9, 14) * s + 2, rnd.range(16, 24) * s + 4, 168, rnd, LEAF[season], season === 'Winter');
        house(p, W * .02, g + 30 * s, 19 * s + 3, 205, rnd, {tall: 1}); house(p, W * .7, g + 26 * s, 17 * s + 3, 198, rnd, {roof: [[92, 76, 52], [128, 106, 68], [164, 140, 92]]});
        const wx = W * .56, wy = g + 26 * s; if (s > .5) { p.rect(wx, wy - 6, 13, 6, ROCK[2], 200); for (let i = 0; i < 13; i += 3) p.rect(wx + i, wy - 6 + (i % 2) * 3, 2, 2, ROCK[1], 200); p.rect(wx + 1, wy - 17, 1, 12, BARK[1], 200); p.rect(wx + 11, wy - 17, 1, 12, BARK[1], 200); for (let j = 0; j < 5; j++) p.rect(wx + 5 - j * 1.6, wy - 22 + j, 3 + j * 3.2, 1, tone([[96, 44, 42], [140, 62, 48], [184, 92, 60]], .9 - j * .2), 200); }
        fence(p, g + 38 * s, 214, rnd, 0, Math.round(W * .3)); fence(p, g + 38 * s, 214, rnd, Math.round(W * .78), W); lampPost(p, W * .35, g + 36 * s, 17 * s + 4, 212);
        broadleaf(p, W * .93, g + 44 * s, 62 * s, 226, rnd, LEAF[season], season === 'Winter'); for (let i = 0; i < W / 5; i++) tuft(p, rnd.range(0, W), rnd.range(g + 34 * s, p.h), rnd.int(3, 6), GRASS[season], 236, rnd); frame(p, rnd, {right: false});
    },
    field(p, rnd, season) {
        const {g, s} = hills(p, rnd, season, {seed: 5}), W = p.w; treeline(p, g + 3, 124, rnd, season, {h: 11 * s + 3, firs: .25});
        ground(p, g + 2, GRASS[season], {from: 136, seed: 6}); house(p, W * .74, g + 12 * s, 12 * s + 3, 158, rnd, {wall: [150, 74, 58], roof: [[66, 56, 56], [92, 78, 74], [118, 102, 92]], chimney: false, lit: false, tall: 1.2});
        const crop = {Spring: [[70, 116, 56], [104, 150, 66]], Summer: [[150, 138, 58], [196, 172, 76]], Autumn: [[176, 128, 50], [224, 176, 84]], Winter: [[96, 84, 72], [122, 108, 92]]}[season], top = g + 14 * s, vx = W * .46;
        for (let y = top | 0; y < g + 46 * s; y++) { const d = (y - top) / (32 * s), near = mix(172, 214, d); for (let x = 0; x < W; x++) { const lane = (x - vx) / (4 + d * 9), f = lane - Math.floor(lane); p.set(x, y, f < .3 ? tone(EARTH, .3 + noise(x, y, 2) * .5) : f < .62 ? crop[1] : crop[0], near); } }
        for (let x = 0; x < W; x += 2) { const h = 5 + noise(x / 3, 1, 5) * 7; if (noise(x / 26, 4, 7) > .36) for (let j = 0; j < h; j++) p.set(x + (j > h - 3 ? 1 : 0), g + 47 * s - j, j > h - 4 ? crop[1] : crop[0], 218); }
        const sx = Math.round(W * .2), sy = Math.round(g + 44 * s); if (s > .45) { p.rect(sx, sy - 26, 2, 26, BARK[2], 220); p.rect(sx - 8, sy - 20, 18, 2, BARK[2], 220); p.rect(sx - 3, sy - 20, 8, 11, [116, 74, 66], 220); p.rect(sx - 3, sy - 14, 8, 1, [82, 52, 48], 220); p.disc(sx + 1, sy - 24, 3, [206, 178, 122], 220); p.rect(sx - 4, sy - 28, 11, 1, [120, 92, 54], 220); p.rect(sx - 1, sy - 31, 5, 3, [146, 114, 68], 220); }
        fence(p, g + 54 * s, 226, rnd); for (let i = 0; i < W / 4; i++) tuft(p, rnd.range(0, W), rnd.range(g + 58 * s, p.h), rnd.int(3, 7), GRASS[season], 240, rnd); frame(p, rnd, {left: false, right: false});
    },
    willow(p, rnd, season) {
        const {g, s} = hills(p, rnd, season, {seed: 8}), W = p.w, bare = season === 'Winter'; treeline(p, g + 4, 122, rnd, season, {h: 18 * s + 3, firs: .2, every: 5}); ground(p, g + 2, GRASS[season], {from: 136, seed: 4});
        for (const [x, h, dy, near] of [[.12, 44, 8, 156], [.42, 36, 6, 150], [.68, 48, 9, 160], [.96, 40, 7, 154]]) willow(p, W * x, g + dy * s, h * s + 6, near, rnd, LEAF[season], bare);
        pond(p, g + 13 * s, g + 34 * s, {left: W * .08, right: W * .97}); willow(p, W * .84, g + 38 * s, 88 * s, 212, rnd, LEAF[season], bare); willow(p, W * .06, g + 34 * s, 72 * s, 206, rnd, LEAF[season], bare);
        reeds(p, W * .3, g + 37 * s, 12, 220, rnd, GRASS[season]); reeds(p, W * .62, g + 37 * s, 9, 220, rnd, GRASS[season]); for (let i = 0; i < W / 4; i++) tuft(p, rnd.range(0, W), rnd.range(g + 42 * s, p.h), rnd.int(3, 7), GRASS[season], 238, rnd); rocks(p, W * .47, g + 41 * s, 5 * s + 1, 226, rnd); frame(p, rnd);
    },
    forest(p, rnd, season, {dense = 1, path = false, giant = false, thorns = false, clearing = false} = {}) {
        const W = p.w, g = p.horizon = at(p, .56), s = p.h / 186, leaf = LEAF[season], bare = season === 'Winter'; p.hazeAmount = .82;
        treeline(p, g - 8 * s, 60, rnd, season, {h: 44 * s, every: 4, firs: .6}); treeline(p, g - 1, 96, rnd, season, {h: 38 * s, every: 6, firs: .5});
        ground(p, g, clearing ? GRASS[season] : [mixColor(leaf[0], EARTH[0], .4), mixColor(leaf[1], EARTH[1], .5), mixColor(leaf[2], EARTH[2], .6), leaf[2]], {from: 118, seed: 12, path: path ? d => [W * (.5 + .14 * Math.sin(d * 4)), 4 + d * W * .17] : null});
        const trunk = (x, y, r, near) => { x = Math.round(x); for (let i = -r | 0; i <= r; i++) for (let j = 0; j < y; j++) { const bend = Math.sin(j / 40 + x) * 2, v = clamp(.78 - (i + r) / (2 * r + .1) * .75 + (noise((x + i) * .9, j / 9, 3) - .5) * .7); p.set(x + i + bend, j, tone(BARK, v), near); } for (const d of [-1, 1]) p.line(x + d * r * .7, y - 4 * s, x + d * (r * 1.9 + 2), y + 1, [r * .5, .5], BARK[1], near); if (!bare && r > 3) p.mass(x + rnd.range(-r, r), rnd.range(.2, .5) * y, r * .8, r * .4, [[52, 78, 48], [76, 104, 56]], near, .6, 4); };
        const layers = giant ? [[7, 5, 130, 6], [4, 13, 178, 14]] : [[W / 15 * dense, 1.6, 122, 5], [W / 26 * dense, 2.8, 158, 11], [W / 56 * dense, 5.2, 204, 26]];
        for (const [n, r, near, dy] of layers) for (let i = 0; i < n; i++) { const x = (i + rnd.range(.1, .9)) / n * W; if ((clearing || near > 200) && Math.abs(x / W - .5) < (clearing ? .34 : .24)) continue; trunk(x, g + dy * s, r * (.5 + .5 * s) * rnd.range(.8, 1.2), near); }
        if (!bare) { for (let i = 0; i < W / 5; i++) { const x = rnd.range(-6, W + 6), e = Math.abs(x / W * 2 - 1); if (clearing && e < .5) continue; p.mass(x, rnd.range(-4, (16 + e * 26) * s), rnd.range(7, 15) * s + 1, rnd.range(5, 10) * s + 1, leaf, 178, .6, i); } }
        for (let i = 0; i < W / 9; i++) { const x = rnd.range(0, W), y = rnd.range(g + 12 * s, g + 34 * s); if (Math.abs(x / W - .5) < .2) continue; p.mass(x, y - 3, rnd.range(4, 8), rnd.range(3, 5), bare ? BARK : leaf, 196, .7, i); }
        if (thorns) for (let i = 0; i < W / 10; i++) { const x = rnd.range(0, W), y = rnd.range(g + 10 * s, p.h - 8 * s), r = rnd.range(8, 20) * s; if (Math.abs(x / W - .5) < .16) continue; for (let a = Math.PI; a < Math.PI * 2; a += .05) { const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .8; p.set(px, py, [92, 62, 60], 214); if ((a * 20 | 0) % 5 === 0) p.set(px + 1, py - 1, [176, 128, 112], 214); } }
        for (let i = 0; i < W / 6; i++) tuft(p, rnd.range(0, W), rnd.range(g + 30 * s, p.h), rnd.int(2, 5), clearing ? GRASS[season] : leaf, 236, rnd);
        for (let i = 0; i < 7; i++) { const x = rnd.range(0, W), y = rnd.range(g + 26 * s, p.h - 5), c = rnd() > .5 ? [196, 76, 62] : [214, 176, 118]; p.rect(x, y - 2, 1, 3, [226, 214, 190], 238); p.rect(x - 1, y - 3, 3, 1, c, 238); }
        frame(p, rnd); p.shafts = !clearing; p.fireflies = true;
    },
    water(p, rnd, season, {fall = false, wide = true} = {}) {
        const {g, s} = hills(p, rnd, season, {seed: 14}), W = p.w; treeline(p, g + 3, 124, rnd, season, {h: 17 * s + 3}); ground(p, g + 2, GRASS[season], {from: 138, seed: 9});
        if (fall) {
            for (let x = 0; x < W; x++) { const e = Math.abs(x / W - .5), top = g - (74 - e * 34 + noise(x / 9, 1, 3) * 12) * s; for (let y = Math.max(0, top | 0); y < g + 12 * s; y++) p.set(x, y, tone(ROCK, clamp(.62 - fbm(x / 8, y / 14, 2) * .8 + (y - top < 3 ? .4 : 0))), 150); }
            const fx = W * .5; for (let y = Math.max(0, g - 70 * s | 0); y < g + 14 * s; y++) for (let x = -11 * s | 0; x < 11 * s; x++) p.set(fx + x + noise(y / 6, 1, 3) * 3, y, noise(x * .8, y / 11, 5) > .48 ? [226, 240, 246] : [142, 186, 206], 170); p.fall = {x: fx, y0: Math.max(0, g - 70 * s), y1: g + 13 * s, half: 11 * s};
            p.mass(fx, g + 13 * s, 26 * s, 5 * s, [[176, 206, 216], [214, 232, 238]], 176, .9, 2);
        }
        pond(p, g + (fall ? 13 : 9) * s, g + (wide ? 44 : 34) * s, {left: -30, right: W + 30, tint: [38, 88, 104]}); for (const [x, r] of [[.12, 7], [.27, 4], [.78, 8], [.9, 5]]) rocks(p, W * x, g + 45 * s, r * s + 1, 224, rnd);
        reeds(p, W * .2, g + 47 * s, 11, 226, rnd, GRASS[season]); reeds(p, W * .88, g + 47 * s, 14, 226, rnd, GRASS[season]); for (let i = 0; i < W / 5; i++) tuft(p, rnd.range(0, W), rnd.range(g + 50 * s, p.h), rnd.int(3, 6), GRASS[season], 240, rnd); broadleaf(p, W * .97, g + 48 * s, 76 * s, 218, rnd, LEAF[season], season === 'Winter'); frame(p, rnd, {right: false});
    },
    swamp(p, rnd, season) {
        const W = p.w, g = p.horizon = at(p, .54), s = p.h / 186, mud = [[44, 48, 40], [60, 66, 48], [84, 88, 58], [108, 112, 72]]; p.hazeAmount = .95; ridge(p, {y: g - 2, rise: 14 * s, scale: 30, seed: 3, near: 78, light: [84, 98, 82], dark: [56, 72, 70], bottom: g + 5}); treeline(p, g + 2, 104, rnd, season, {h: 16 * s, every: 7, firs: .1}); ground(p, g, mud, {from: 120, seed: 21});
        pond(p, g + 8 * s, g + 24 * s, {left: -30, right: W * .6, tint: [58, 74, 54]}); pond(p, g + 28 * s, g + 48 * s, {left: W * .34, right: W + 30, tint: [54, 70, 52]});
        for (const [x, h, dy, near] of [[.1, 60, 26, 186], [.3, 38, 10, 146], [.58, 46, 12, 150], [.82, 78, 30, 196]]) { broadleaf(p, W * x, g + dy * s, h * s, near, rnd, BARK, true); for (let i = 0; i < 9; i++) { const mx = W * x + rnd.range(-.3, .3) * h * s, my = g + dy * s - h * s * rnd.range(.5, .95); for (let j = 0; j < rnd.range(3, 11); j++) p.set(mx, my + j, [92, 108, 74], near); } }
        reeds(p, W * .24, g + 29 * s, 16, 214, rnd, mud); reeds(p, W * .72, g + 51 * s, 18, 230, rnd, mud); for (let i = 0; i < W / 5; i++) tuft(p, rnd.range(0, W), rnd.range(g + 50 * s, p.h), rnd.int(3, 6), mud, 240, rnd); frame(p, rnd); p.mist = 1; p.fireflies = true;
    },
    mountain(p, rnd, season, {camp = false} = {}) {
        const W = p.w, s = p.h / 186, g = p.horizon = at(p, .58); ridge(p, {y: g - 58 * s, rise: 76 * s, scale: 52, seed: 21, near: 30, light: [164, 170, 184], dark: [92, 102, 128], cap: [240, 244, 248], capAt: g - 56 * s, bottom: g + 4}); ridge(p, {y: g - 26 * s, rise: 58 * s, scale: 40, seed: 25, near: 78, light: [134, 140, 146], dark: [74, 84, 100], cap: [230, 236, 242], capAt: g - 46 * s, bottom: g + 4});
        ridge(p, {y: g + 2, rise: 26 * s, scale: 30, seed: 29, near: 124, light: [120, 124, 116], dark: [72, 80, 80], bottom: g + 12}); treeline(p, g + 8 * s, 132, rnd, season, {h: 13 * s, every: 11, firs: 1});
        const stone = [[76, 78, 76], [102, 102, 94], [130, 128, 112], [158, 154, 132]]; ground(p, x => g + 10 * s + Math.sin(x / W * 5) * 5 * s, stone.map((c, i) => mixColor(c, GRASS[season][i], .4)), {from: 150, seed: 31, path: d => [W * (.46 + .16 * Math.sin(d * 5)), 3 + d * W * .12]});
        for (let i = 0; i < W / 16; i++) { const y = rnd.range(g + 16 * s, p.h - 4), d = (y - g) / (p.h - g); if (Math.abs(rnd() - .5) < .1) continue; rocks(p, rnd.range(0, W), y, rnd.range(2, 6) * (.5 + d) * s + 1, mix(168, 240, d), rnd); }
        fir(p, W * .08, g + 38 * s, 58 * s, 214, rnd); fir(p, W * .16, g + 32 * s, 40 * s, 204, rnd); fir(p, W * .93, g + 42 * s, 66 * s, 220, rnd); rocks(p, W * .82, g + 46 * s, 13 * s, 224, rnd);
        if (camp) { const x = W * .68, y = g + 40 * s; for (let j = 0; j < 20 * s; j++) for (let i = -j * .8; i <= j * .8; i++) p.set(x + i, y - 20 * s + j, i < 0 ? [196, 172, 130] : [146, 122, 92], 216); fire(p, W * .56, y + 6 * s, 226); } p.wind = 1; frame(p, rnd, {left: false, right: false});
    },
    town(p, rnd, season, {poor = false} = {}) {
        const {g, s} = hills(p, rnd, season, {seed: 33}), W = p.w; if (!poor) for (let x = 0; x < W; x++) for (let y = g - 13 * s | 0; y < g + 8; y++) p.set(x, y + (x % 10 < 5 ? 0 : 3), tone(ROCK, .35 + noise(x / 4, y / 2, 3) * .6), 118);
        ground(p, g + 6 * s, poor ? EARTH : [[84, 80, 82], [106, 102, 100], [132, 126, 120], [158, 150, 138]], {from: 142, seed: 41}); if (!poor) for (let y = g + 10 * s | 0; y < p.h; y += Math.max(3, (y - g) / 7 | 0)) for (let x = (y * 7) % 9; x < W; x += Math.max(6, (y - g) / 4 | 0)) p.set(x, y, [82, 76, 78], 220);
        const walls = poor ? [[128, 108, 88], [110, 96, 84], [140, 116, 90]] : [[222, 198, 160], [196, 160, 130], [206, 192, 172], [178, 148, 132]], roofs = poor ? [[[68, 58, 52], [92, 78, 66], [116, 98, 78]]] : [[[84, 50, 58], [122, 70, 72], [162, 100, 88]], [[56, 66, 86], [80, 94, 116], [112, 126, 144]], [[96, 44, 42], [144, 66, 50], [190, 98, 64]]];
        for (let i = 0, x = -6; x < W; i++) { const n = rnd.range(9, 13) * (.4 + .6 * s); house(p, x, g + 12 * s, n, 160, rnd, {wall: rnd.pick(walls), roof: rnd.pick(roofs), tall: poor ? .9 : rnd.range(1.3, 2.1), chimney: rnd() > .5}); x += n * rnd.range(2.5, 3.1); }
        house(p, -W * .05, g + 32 * s, 25 * s + 2, 208, rnd, {wall: walls[0], roof: roofs[0], tall: poor ? 1 : 1.5}); house(p, W * .76, g + 30 * s, 24 * s + 2, 204, rnd, {wall: walls[1], roof: rnd.pick(roofs), tall: poor ? .9 : 1.6});
        if (poor) { const y = g - 6 * s; for (let x = W * .3 | 0; x < W * .74; x++) p.set(x, y + Math.sin((x / W - .3) / .44 * Math.PI) * 5 * s, [60, 52, 50], 206); for (let i = 0; i < 5; i++) p.rect(W * (.36 + i * .075), y + 4 * s, 6 * s + 1, rnd.int(6, 11) * s + 1, rnd.pick([[156, 84, 74], [110, 126, 140], [186, 174, 150], [96, 110, 88]]), 206); fire(p, W * .6, g + 34 * s, 216); }
        else { lampPost(p, W * .3, g + 38 * s, 26 * s, 218); lampPost(p, W * .7, g + 38 * s, 26 * s, 218); for (const [x, c] of [[.4, [176, 62, 60]], [.56, [62, 104, 128]]]) { const sx = Math.round(W * x), sy = Math.round(g + 26 * s), n = Math.round(20 * s); p.rect(sx, sy - 5 * s, n, 5 * s, BARK[2], 190); for (let i = 0; i < n + 2; i++) p.rect(sx - 1 + i, sy - 15 * s, 1, 4 * s, i % 4 < 2 ? c : [226, 214, 190], 190); p.rect(sx, sy - 12 * s, 1, 12 * s, BARK[1], 190); p.rect(sx + n - 1, sy - 12 * s, 1, 12 * s, BARK[1], 190); for (let i = 1; i < n - 1; i += 2) p.set(sx + i, sy - 5 * s - 1, rnd.pick([[206, 86, 62], [224, 176, 74], [126, 160, 78]]), 190); } }
    },
    // ------------------------------------------------------------------ under a roof or under the ground
    cave(p, rnd, season, {tight = false, crystals = false, gate = false, nest = false, wet = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = at(p, .6); p.indoors = 'cave'; p.haze = nest ? [84, 48, 32] : crystals ? [40, 78, 104] : gate ? [62, 42, 96] : [52, 62, 84]; p.hazeAmount = .92;
        const wall = nest ? [[56, 34, 26], [86, 54, 36], [118, 78, 48], [152, 108, 66]] : [[62, 60, 72], [92, 88, 98], [126, 118, 122], [164, 152, 146]];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, tone(wall, clamp(fbm(x / 16, y / 12, 3) * 1.05 - .1)), 26);
        // Three openings, one inside the next: each nearer wall hides more of the one behind it.
        for (const [near, open, seed, lift] of [[84, tight ? .3 : .4, 11, .06], [150, tight ? .42 : .52, 23, .02], [216, tight ? .56 : .68, 37, -.03]]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const u = (x / W - .5) / open * 1.02, v = (y / H - .52 - lift) / (open * (tight ? .86 : .94)), rough = (fbm(x / 13, y / 11, seed) - .5) * .7, d = Math.pow(Math.abs(u), 2.2) + Math.pow(Math.abs(v), 2.2) + rough; if (d < 1) continue;
            const strata = nest ? noise(x / 7, y / 5, seed) : noise(x / 22, y / 3.2, seed); p.set(x, y, tone(wall, clamp((d < 1.12 ? .82 : .5) - (v > 0 ? 0 : .14) + (strata - .5) * .75)), near);
        }
        ground(p, x => H * .72 + Math.sin(x / W * 7) * 3 * s + noise(x / 10, 3, 3) * 4, wall, {from: 200, seed: 13}); for (let i = 0; i < W / 11; i++) rocks(p, rnd.range(0, W), rnd.range(H * .76, H), rnd.range(1.5, 4) * s + 1, 236, rnd, wall);
        if (!nest) for (let i = 0; i < W / 9; i++) { const x = rnd.range(0, W), e = Math.abs(x / W * 2 - 1), y = H * (.03 + .2 * e * e) + rnd.range(0, 4), len = rnd.range(5, 22) * s * (.5 + e); for (let j = 0; j < len; j++) { const half = (1 - j / len) * 2.4 * s; for (let k = -half; k <= half; k++) p.set(x + k, y + j, tone(wall, k < 0 ? .8 : .3), 220); } }
        if (nest) { for (let i = 0; i < W / 9; i++) { const x = rnd.range(0, W), y = rnd.range(H * .22, H * .94), r = rnd.range(2, 4.5) * s + .6; if (Math.abs(x / W - .5) < .22) continue; p.mass(x, y, r, r * 1.35, [[168, 120, 66], [214, 170, 104], [246, 220, 160]], 228, .2, i); } p.light(W * .16, H * .7, 60 * s, [255, 176, 92], {power: .9, flicker: .3}); p.light(W * .86, H * .66, 54 * s, [255, 160, 80], {power: .8, flicker: .3}); }
        if (crystals) for (const [x, y, n] of [[.13, .78, 7], [.87, .77, 9], [.7, .24, 4], [.34, .7, 3]]) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rnd.range(-.8, .8), l = rnd.range(8, 20) * s, X = W * x + rnd.range(-7, 7), Y = H * y; p.line(X, Y, X + Math.cos(a) * l, Y + Math.sin(a) * l, [2.2 * s, .5], rnd.pick([[96, 190, 220], [140, 220, 236], [70, 140, 196]]), 232); } p.light(W * x, H * y - 6 * s, 48 * s, [96, 190, 236], {power: 1}); }
        if (gate) { const X = W * .5, Y = H * .73, h = 66 * s, half = 20 * s; for (let y = Y - h | 0; y < Y; y++) for (let x = X - half | 0; x <= X + half; x++) { const e = Math.abs(x - X) / half, arch = (Y - h + 12 * s - y) / (12 * s); if (arch > 0 && e * e + arch * arch > 1) continue; const rim = e > .78 || arch > .4; p.set(x, y, rim ? tone(ROCK, .5 + noise(x / 3, y / 4, 2) * .5) : Math.abs(x - X) < 1 ? [18, 14, 26] : tone([[36, 30, 50], [48, 40, 66], [62, 52, 84]], noise(x / 5, y / 7, 6)), 178); } for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; p.rect(X + Math.cos(a) * 9 * s, Y - h * .52 + Math.sin(a) * 9 * s, 2, 2, [190, 140, 255], 182, 200); } p.disc(X, Y - h * .52, 2.4 * s, [226, 196, 255], 184, 220); p.light(X, Y - h * .52, 62 * s, [168, 116, 255], {power: 1.2, flicker: .5}); }
        if (wet) pond(p, H * .8, H * .9, {left: W * .2, right: W * .86, tint: [34, 56, 70]});
        if (!nest && !crystals && !gate) { fire(p, W * .16, H * .78, 236, .8); p.light(W * .84, H * .2, 90 * s, [120, 156, 206], {power: .8}); p.light(W * .5, H * .5, 70 * s, [110, 130, 170], {power: .45, halo: false}); }
        p.lantern = true;
    },
    room(p, rnd, season, {store = false, fine = false} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = at(p, .66); p.indoors = 'room'; p.hazeAmount = .12; const plank = fine ? [[78, 62, 74], [96, 78, 88], [112, 92, 100]] : [[92, 68, 52], [114, 86, 64], [134, 102, 74]];
        for (let y = 0; y < g; y++) for (let x = 0; x < W; x++) p.set(x, y, tone(plank, clamp(noise(Math.floor(x / 13) * 3.1, y / 26, 3) * .8 + noise(x / 2, y / 9, 5) * .3 - (x % 13 === 0 ? .5 : 0))), 210);
        for (const x of [0, .32, .68, .985]) p.rect(W * x, 0, 4, g, BARK[1], 216); p.rect(0, 0, W, 5 * s + 1, BARK[1], 218); p.rect(0, 5 * s + 1, W, 1, BARK[0], 218);
        for (let y = g; y < H; y++) for (let x = 0; x < W; x++) { const d = (y - g) / (H - g), lane = (x - W / 2) / (10 + d * 16); p.set(x, y, tone(BARK, clamp(.62 + noise(Math.floor(lane), y / 30, 7) * .5 - (lane - Math.floor(lane) < .08 ? .55 : 0) - .2)), 236); }
        const X = Math.round(W * .43), ww = Math.round(30 * s + 6), wh = Math.round(30 * s + 4), Y = Math.round(g - 58 * s); p.rect(X - 2, Y - 2, ww + 4, wh + 4, BARK[0], 222); for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) { const i = (Y + y) * W + X + x; if (Y + y >= 0) p.near[i] = 0; } p.rect(X + (ww >> 1), Y, 1, wh, BARK[0], 222); p.rect(X, Y + (wh >> 1), ww, 1, BARK[0], 222); p.window = {x: X, y: Y, w: ww, h: wh}; p.horizon = Y + wh;
        if (store) { for (let i = 0; i < W / 17; i++) { const n = rnd.range(9, 15) * s + 2, x = rnd.range(-4, W), y = g + rnd.range(2, 16) * s; if (Math.abs(x / W - .5) < .2) continue; if (rnd() > .5) { p.rect(x, y - n, n, n, [138, 104, 70], 228); p.rect(x, y - n, n, 1, [178, 140, 96], 228); p.rect(x, y - 1, n, 1, BARK[0], 228); p.line(x + 1, y - n + 1, x + n - 2, y - 2, .4, [104, 76, 54], 228); } else { p.mass(x, y - n * .5, n * .42, n * .56, [[96, 66, 48], [126, 90, 62], [160, 118, 80]], 228, .1, i); p.rect(x - n * .4, y - n * .7, n * .8, 1, [70, 72, 80], 228); p.rect(x - n * .4, y - n * .25, n * .8, 1, [70, 72, 80], 228); } } lantern(p, W * .5, 5 * s, 20 * s); }
        else { const hx = Math.round(W * .8), hw = Math.round(34 * s + 4), hy = Math.round(g + 4); p.rect(hx - hw / 2, hy - 44 * s, hw, 44 * s, ROCK[1], 224); for (let i = 0; i < 40; i++) p.rect(hx - hw / 2 + rnd.int(0, hw - 4), hy - rnd.range(2, 44) * s, 3, 2, rnd.pick(ROCK), 224); p.rect(hx - hw / 2 - 2, hy - 46 * s, hw + 4, 3, BARK[2], 226); p.rect(hx - 9 * s, hy - 20 * s, 18 * s, 20 * s, [20, 14, 16], 225); fire(p, hx, hy - 1, 230, 1.1);
            const bx = Math.round(W * .1), by = Math.round(g + 16 * s); p.rect(bx, by - 13 * s, 50 * s, 8 * s, [118, 62, 66], 230); p.rect(bx, by - 13 * s, 50 * s, 1, [168, 96, 92], 230); p.rect(bx, by - 15 * s, 13 * s, 5 * s, [226, 216, 196], 231); p.rect(bx - 2, by - 22 * s, 2, 22 * s, BARK[2], 231); p.rect(bx + 50 * s, by - 15 * s, 2, 15 * s, BARK[2], 231); p.rect(bx, by - 5 * s, 50 * s, 2, BARK[1], 230); p.rect(bx, by - 3 * s, 50 * s, 3 * s, [30, 22, 26], 229); p.bed = {x: bx + 6 * s, y: by - 13 * s};
            p.mass(W * .5, g + 26 * s, 44 * s, 6 * s, [[104, 48, 54], [134, 66, 62]], 238, .1, 3); }
    },
    // ------------------------------------------------------------------ other lives
    gaslight(p, rnd) {
        const W = p.w, s = p.h / 186, g = p.horizon = at(p, .6); p.hazeAmount = .98; p.mist = .8;
        for (let i = 0, x = -4; x < W; i++) { const w = rnd.range(8, 20) * s + 3, h = rnd.range(34, 74) * s; p.rect(x, g - h, w, h + 6, [78, 76, 88], 44); if (rnd() > .6) p.rect(x + w * .4, g - h - 12 * s, 3 * s + 1, 14 * s, [78, 76, 88], 44); if (rnd() > .75) for (let j = 0; j < 18 * s; j++) p.rect(x + w / 2 - j * .22, g - h - 18 * s + j, j * .44 + 1, 1, [78, 76, 88], 44); x += w; }
        const cx = Math.round(W * .64), ch = Math.round(104 * s), cw = Math.round(15 * s + 2); p.rect(cx, g - ch, cw, ch + 8, [98, 88, 92], 92); for (let j = 0; j < 22 * s; j++) p.rect(cx + j * cw / (44 * s), g - ch - 22 * s + (22 * s - j) * 0 + j - 0, 0, 0, [0, 0, 0], 92); for (let j = 0; j < 24 * s; j++) { const half = j / (24 * s) * cw / 2; p.rect(cx + cw / 2 - half, g - ch - 24 * s + j, half * 2 + 1, 1, [66, 70, 86], 92); } p.disc(cx + cw / 2, g - ch + 10 * s, 5 * s, [255, 226, 160], 94, 110); p.line(cx + cw / 2, g - ch + 10 * s, cx + cw / 2, g - ch + 6.5 * s, .4, [50, 40, 46], 95); p.line(cx + cw / 2, g - ch + 10 * s, cx + cw / 2 + 2.6 * s, g - ch + 11 * s, .4, [50, 40, 46], 95); p.light(cx + cw / 2, g - ch + 10 * s, 26 * s, [255, 210, 130], {atNight: true});
        const terrace = (x0, x1, y, h, near, brick, unit) => { for (let x = x0; x < x1; x += unit) { const b = shade(brick, rnd.range(.86, 1.12)), top = y - h - rnd.range(0, 5) * s; for (let yy = top | 0; yy < y; yy++) for (let i = 0; i < unit; i++) p.set(x + i, yy, shade(b, (yy % 3 === 0 ? .86 : 1) * (.94 + noise((x + i) / 2, yy / 2, 4) * .14)), near); p.rect(x, top - 1, unit, 2, shade(b, 1.3), near); for (let j = 0; j < 9 * s; j++) p.rect(x + j * .5, top - 1 - j, unit - j, 1, tone([[44, 48, 62], [60, 64, 80], [80, 84, 98]], rnd()), near); for (const c of [.2, .78]) { p.rect(x + unit * c, top - 15 * s, 4 * s + 1, 8 * s, shade(b, .8), near); p.smoke = [...(p.smoke || []), [x + unit * c + 2, top - 16 * s]]; }
            const ww = Math.max(3, unit * .16 | 0), wh = Math.max(4, h * .17 | 0); for (let r = 0; r < 2; r++) for (const c of [.14, .43, .72]) { const wx = x + unit * c | 0, wy = top + h * (.1 + r * .31) | 0, on = rnd() > .38; p.rect(wx - 1, wy - 1, ww + 2, wh + 2, [214, 204, 186], near); p.rect(wx, wy, ww, wh, on ? [255, 204, 116] : [58, 64, 82], near, on ? 100 : 0); p.rect(wx + (ww >> 1), wy, 1, wh, [74, 62, 62], near); p.rect(wx, wy + (wh >> 1), ww, 1, [74, 62, 62], near); if (on) p.light(wx + ww / 2, wy + wh / 2, 17 * s, [255, 186, 100], {atNight: true, power: .7}); }
            const dx = x + unit * .42 | 0, dh = h * .27 | 0; p.rect(dx - 1, y - dh - 2, unit * .2 + 2, dh + 2, [206, 196, 178], near); p.rect(dx, y - dh, unit * .2, dh, rnd.pick([[36, 58, 70], [92, 34, 38], [40, 60, 46], [46, 40, 56]]), near); p.rect(x + 2, y - 5 * s, unit * .32, 1, [30, 30, 38], near); for (let i = 2; i < unit * .34; i += 2) p.rect(x + i, y - 5 * s, 1, 5 * s, [30, 30, 38], near); } };
        terrace(-6, W + 4, g + 7 * s | 0, 52 * s, 150, [136, 82, 70], Math.round(38 * s + 5));
        for (let y = g + 7 * s | 0; y < p.h; y++) { const d = (y - g) / (p.h - g), rowH = 2 + d * 4 | 0, row = y / rowH | 0; for (let x = 0; x < W; x++) { const cw2 = 4 + d * 8, j = (x + (row & 1) * cw2 / 2) % cw2 < 1 || y % rowH === 0; p.set(x, y, shade([94, 92, 104], j ? .66 : .84 + noise(Math.floor((x + (row & 1) * cw2 / 2) / cw2) * 3.3, row * 5.1, 6) * .42), mix(168, 250, d)); } }
        p.rect(0, g + 7 * s, W, 3 * s, [148, 144, 146], 178); p.rect(0, g + 10 * s, W, 1, [70, 68, 78], 178);
        for (let y = g + 30 * s | 0; y < g + 40 * s; y++) for (let x = W * .1 | 0; x < W * .94; x++) if (fbm(x / 26, y / 5, 9, 3) > .54) { p.set(x, y, [52, 56, 72], 226); p.water[y * W + x] = g + 12 * s | 0; }
        for (const x of [.14, .5, .87]) lampPost(p, W * x, g + 16 * s, 34 * s, 200, [255, 200, 108]);
    },
    castle(p, rnd, season) {
        const {g, s} = hills(p, rnd, season, {seed: 44}), W = p.w, stone = [[74, 74, 88], [100, 98, 108], [130, 126, 130], [160, 152, 148]], X = W * .52; for (let x = 0; x < W; x++) { const e = Math.abs(x - X) / (W * .4), top = g - (1 - e * e) * 26 * s - noise(x / 6, 2, 3) * 5 * s; if (e < 1) for (let y = top | 0; y < g + 8; y++) p.set(x, y, tone(ROCK, clamp(.6 - fbm(x / 7, y / 9, 4) * .7 + (y - top < 2 ? .3 : 0))), 104); }
        const tower = (x, w, h, roof) => { x = Math.round(x); w = Math.round(w); const y1 = g - 16 * s, y0 = y1 - h; for (let y = y0 | 0; y < y1 + 6; y++) for (let i = 0; i < w; i++) p.set(x + i, y, tone(stone, clamp(.86 - i / w * .7 + (noise(i / 2 + x, y / 2, 4) - .5) * .4)), 122); if (roof) for (let j = 0; j < w * 1.5; j++) p.rect(x + w / 2 - j / 3, y0 - w * 1.5 + j, j / 1.5 + 1, 1, tone([[42, 52, 74], [58, 70, 96], [84, 98, 122]], .9 - (j % 3) * .3), 122); else for (let i = 0; i < w; i += 3) p.rect(x + i, y0 - 2, 2, 2, stone[2], 122); for (let i = 0; i < h / (11 * s); i++) if (rnd() > .25) { const wx = x + rnd.int(1, Math.max(1, w - 3)), wy = y0 + 4 + i * 10 * s; p.rect(wx, wy, 1, 3, [255, 206, 116], 124, 100); p.light(wx, wy + 1, 10 * s, [255, 190, 104], {atNight: true, power: .6}); } };
        tower(X - 44 * s, 88 * s, 20 * s, false); tower(X - 52 * s, 13 * s, 46 * s, true); tower(X - 24 * s, 17 * s, 66 * s, true); tower(X + 2 * s, 26 * s, 36 * s, false); tower(X + 10 * s, 11 * s, 82 * s, true); tower(X + 34 * s, 15 * s, 48 * s, true);
        ground(p, g + 5 * s, GRASS[season], {from: 140, seed: 45}); pond(p, g + 9 * s, g + 32 * s, {left: -30, right: W + 30, tint: [34, 56, 78]}); treeline(p, g + 38 * s, 206, rnd, season, {h: 14 * s, every: W * .9 | 0, firs: 1}); for (const [x, h] of [[.04, 84], [.12, 62], [.92, 92], [.99, 70]]) fir(p, W * x, g + 40 * s, h * s, 216, rnd); for (let i = 0; i < W / 4; i++) tuft(p, rnd.range(0, W), rnd.range(g + 38 * s, p.h), rnd.int(3, 6), GRASS[season], 240, rnd); frame(p, rnd, {left: false, right: false});
    },
    clan(p, rnd, season) {
        const {g, s} = hills(p, rnd, season, {seed: 52}), W = p.w, cane = [[46, 84, 46], [74, 122, 58], [116, 160, 78], [166, 196, 112]]; for (let i = 0; i < W / 3; i++) { const x = rnd.range(0, W), h = rnd.range(24, 48) * s; p.line(x, g + 5, x + rnd.range(-4, 4), g + 5 - h, .4, cane[1], 122); p.mass(x, g + 5 - h, 4 * s + 1, 3 * s + 1, cane, 122, .8, i); }
        ground(p, g + 3, GRASS[season], {from: 136, seed: 53, path: d => [W * (.52 + .08 * Math.sin(d * 4)), 3 + d * W * .12]});
        const hall = (x, y, n, near) => { x = Math.round(x); y = Math.round(y); const w = Math.round(n * 2.6); for (let i = 0; i <= w; i += Math.max(4, w / 4 | 0)) p.rect(x + i, y - n * .5, 2, n * .5, BARK[0], near); p.rect(x - 1, y - n * .56, w + 4, 2, BARK[2], near); p.rect(x, y - n * 1.25, w + 1, n * .72, [146, 116, 78], near); for (let i = 0; i < w; i += 3) p.rect(x + i, y - n * 1.25, 1, n * .7, [116, 88, 62], near); p.rect(x + w * .2, y - n * 1.05, n * .5, n * .36, [255, 210, 126], near, 100); p.rect(x + w * .62, y - n * 1.05, n * .5, n * .36, [255, 210, 126], near, 100); p.light(x + w / 2, y - n * .9, n * 2.2, [255, 180, 96], {atNight: true}); for (let j = 0; j < n * .85; j++) { const t = j / (n * .85), half = w * .3 + t * t * w * .36; p.rect(x + w / 2 - half, y - n * 2.05 + j, half * 2, 1, tone([[42, 60, 56], [60, 84, 74], [88, 116, 96]], j % 3 / 3), near); } p.set(x - w * .17, y - n * 1.25 - 1, [88, 116, 96], near); p.set(x + w * 1.17, y - n * 1.25 - 1, [88, 116, 96], near); };
        for (const [x, dy, n] of [[.16, 9, 9], [.4, 7, 8], [.66, 8, 9], [.86, 10, 9]]) hall(W * x, g + dy * s, n * s + 2, 158); hall(W * .64, g + 32 * s, 21 * s + 2, 204); for (const x of [.03, .08, .13, .18, .95, .99]) { const h = rnd.range(90, 130) * s, X = W * x; for (let j = 0; j < h; j++) { const bx = X + Math.sin(j / 60) * 3; p.rect(bx, g + 44 * s - j, 3 * s + 1, 1, j % 13 === 0 ? cane[3] : cane[1], 220); p.set(bx, g + 44 * s - j, cane[2], 220); } for (let i = 0; i < 9; i++) p.mass(X + rnd.range(-12, 12) * s, g + 44 * s - h * rnd.range(.6, 1), 8 * s, 2.6 * s + .6, cane, 222, .7, i); } for (let i = 0; i < W / 5; i++) tuft(p, rnd.range(0, W), rnd.range(g + 40 * s, p.h), rnd.int(3, 6), GRASS[season], 240, rnd);
        for (const x of [.36, .56]) { p.rect(W * x, g + 14 * s, 1, 24 * s, BARK[1], 212); p.mass(W * x + 1, g + 16 * s, 2.6 * s + .6, 3.2 * s + .6, [[196, 58, 46], [236, 96, 60]], 213, .1, 2); p.light(W * x, g + 17 * s, 24 * s, [255, 120, 74], {atNight: true}); }
    },
    city(p, rnd) {
        const W = p.w, s = p.h / 186, g = p.horizon = at(p, .58); for (const [near, lo, hi, base] of [[40, 40, 96, [104, 112, 128]], [96, 24, 70, [92, 96, 110]], [142, 14, 46, [110, 98, 98]]]) for (let x = -3; x < W;) { const w = rnd.range(9, 22) * s + 3 | 0, h = rnd.range(lo, hi) * s | 0, c = shade(base, rnd.range(.8, 1.15)); p.rect(x, g - h, w, h + 8, c, near); p.rect(x, g - h, 1, h, shade(c, 1.25), near); if (rnd() > .7) p.rect(x + w / 2, g - h - 9 * s, 1, 9 * s, shade(c, .8), near); for (let yy = g - h + 3; yy < g; yy += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) { const on = rnd() > .52; p.rect(xx, yy, 1, 2, on ? rnd.pick([[255, 222, 150], [206, 226, 240], [255, 196, 110]]) : shade(c, .6), near, on ? 100 : 0); } x += w + rnd.int(0, 3); }
        for (let y = g + 5 | 0; y < p.h; y++) for (let x = 0; x < W; x++) { const d = (y - g) / (p.h - g); p.set(x, y, shade([82, 84, 92], .8 + noise(x / 2, y, 3) * .3 + (y < g + 12 * s ? .5 : 0)), mix(160, 250, d)); } for (let x = 0; x < W; x += 26) p.rect(x, g + 30 * s, 13, 2, [206, 196, 150], 226); for (const x of [.2, .6, .94]) { p.rect(W * x, g - 30 * s, 1, 42 * s, [48, 50, 58], 206); p.rect(W * x, g - 30 * s, 8 * s, 1, [48, 50, 58], 206); p.rect(W * x + 6 * s, g - 29 * s, 3, 1, [255, 226, 170], 206, 100); p.light(W * x + 7 * s, g - 26 * s, 44 * s, [255, 206, 140], {atNight: true, power: 1.1}); } p.mist = .3;
    },
    ruin(p, rnd, season) {
        PLACES.cave(p, rnd, season, {tight: false}); const W = p.w, H = p.h, s = H / 186; for (let y = 0; y < H * .72; y++) for (let x = 0; x < W; x++) if (p.near[y * W + x] < 100) { const row = y / 9 | 0, j = y % 9 === 0 || (x + (row & 1) * 9) % 18 === 0; p.set(x, y, shade(tone(ROCK, .2 + noise(((x + (row & 1) * 9) / 18 | 0) * 3.7, row * 2.9, 8) * .7), j ? .6 : 1), 90); }
        for (const x of [.14, .34, .66, .86]) { const X = Math.round(W * x), w = Math.round(9 * s + 2); for (let y = 0; y < H * .76; y++) for (let i = 0; i < w; i++) p.set(X + i, y, tone(ROCK, clamp(.9 - i / w * .8 + (noise(i + X, y / 5, 3) - .5) * .4)), 196); p.rect(X - 2, H * .74, w + 4, 4, ROCK[2], 200); p.rect(X + w / 2 - 1, H * .38, 2, 5, BARK[2], 204); p.rect(X + w / 2 - 1, H * .38 - 3, 2, 3, [255, 190, 96], 206, 220); p.light(X + w / 2, H * .37, 50 * s, [255, 158, 78], {power: .9, flicker: .8}); }
    },
};
PLACES.meadow = (p, rnd, season) => { const {g, s} = hills(p, rnd, season, {seed: 17}), W = p.w; treeline(p, g + 3, 124, rnd, season, {h: 15 * s + 3}); ground(p, g + 2, GRASS[season], {from: 136, seed: 18}); broadleaf(p, W * .84, g + 34 * s, 82 * s, 212, rnd, LEAF[season], season === 'Winter'); broadleaf(p, W * .1, g + 16 * s, 40 * s, 172, rnd, LEAF[season], season === 'Winter'); rocks(p, W * .24, g + 38 * s, 9 * s, 220, rnd); for (let i = 0; i < W / 2.4; i++) tuft(p, rnd.range(0, W), rnd.range(g + 26 * s, p.h), rnd.int(3, 7), GRASS[season], 236, rnd); if (season !== 'Winter') for (let i = 0; i < W / 5; i++) p.rect(rnd.range(0, W), rnd.range(g + 24 * s, p.h), 1 + (rnd() > .7), 1, rnd.pick([[236, 226, 196], [226, 168, 90], [196, 128, 176]]), 238); frame(p, rnd, {right: false});};
function fire(p, x, y, near, size = 1) { x = Math.round(x); y = Math.round(y); p.rect(x - 4, y, 9, 1, BARK[1], near); p.rect(x - 3, y - 1, 7, 1, BARK[2], near); p.fires = [...(p.fires || []), {x, y: y - 2, size}]; p.light(x, y - 5, 62 * size * Math.max(.55, p.h / 186), [255, 150, 72], {power: 1.25, flicker: 1}); }
function lantern(p, x, y, drop) { x = Math.round(x); p.rect(x, y, 1, drop, [40, 34, 36], 224); p.rect(x - 2, y + drop, 5, 1, [40, 34, 36], 224); p.rect(x - 1, y + drop + 1, 3, 4, [255, 214, 130], 224, 230); p.rect(x - 2, y + drop + 5, 5, 1, [40, 34, 36], 224); p.light(x, y + drop + 3, 80, [255, 186, 106], {power: 1.1, flicker: .4}); }

Object.assign(PLACES, {
    ship(p, rnd, season, {steam = true} = {}) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = at(p, .5), deck = at(p, .7), wood = [[58, 44, 42], [92, 68, 56], [126, 94, 72], [158, 122, 90]], iron = [[34, 38, 48], [52, 58, 70], [78, 86, 98]];
        for (let x = 0; x < W; x++) { const top = g - (noise(x / 21, 1, 8) > .55 ? noise(x / 7, 2, 8) * 7 * s : 0); for (let y = top | 0; y <= g; y++) p.set(x, y, [84, 100, 116], 60); }
        for (let y = g; y < deck + 2; y++) for (let x = 0; x < W; x++) { const t = (y - g) / Math.max(1, deck - g); p.set(x, y, mixColor([70, 108, 128], [30, 62, 84], t), 96 + t * 90); p.water[y * W + x] = Math.max(1, g); }
        for (let y = deck; y < H; y++) { const t = (y - deck) / (H - deck), wide = 5 + t * 16; for (let x = 0; x < W; x++) { const u = (x - W / 2) / wide, seam = Math.abs(u - Math.round(u)) < .5 / wide, row = Math.floor(u + .5); p.set(x, y, seam ? wood[0] : tone(wood, .42 + noise(row, Math.floor(y / 9 + row * 3), 6) * .36 + t * .12), 214 + t * 30); p.flat[y * W + x] = 1; } }
        // Rail, with the sea showing through it, and the mast, its stays and a furled sail.
        p.rect(0, deck - 21 * s, W, 2, wood[3], 206); p.rect(0, deck - 19 * s, W, 1, wood[0], 206); for (let x = 4; x < W; x += 13) p.rect(x, deck - 19 * s, 2, 19 * s, wood[1], 205); p.rect(0, deck - 10 * s, W, 1, wood[1], 204); p.rect(0, deck - 1, W, 3, wood[0], 208);
        const mx = W * .3; p.rect(mx - 3, 0, 6, deck + 9 * s, wood[1], 220); p.rect(mx - 2, 0, 2, deck + 9 * s, wood[2], 221); const yard = H * .13; p.rect(mx - W * .24, yard, W * .5, 3, wood[0], 222);
        for (let x = mx - W * .22; x < mx + W * .24; x++) { const sag = 6 * s + Math.abs(Math.sin((x - mx) / 11)) * 7 * s; for (let y = 0; y < sag; y++) p.set(x, yard + 3 + y, mixColor([214, 206, 186], [142, 136, 130], y / sag), 223); }
        for (const [x0, y0, x1, y1] of [[mx, 0, W * .02, deck - 20 * s], [mx, 0, W * .62, deck - 20 * s], [mx, yard, W * .1, deck - 20 * s], [mx, yard, W * .52, deck - 20 * s]]) p.line(x0, y0, x1, y1, .5, [46, 40, 42], 219);
        for (let k = 1; k < 9; k++) { const t = k / 9, a = mx + (W * .02 - mx) * t, b = mx + (W * .1 - mx) * t, y = (deck - 20 * s) * t; if (y > yard) p.line(a, y, b, y, .5, [58, 50, 50], 219); }
        // The deckhouse of an old steamer: lit portholes and a funnel that smokes.
        const hx = W * .74, top = deck - 46 * s; p.rect(hx, top, W - hx + 2, deck + 6 * s - top, [148, 138, 122], 216); p.rect(hx, top, W - hx + 2, 3, [96, 72, 60], 217); p.rect(hx, deck + 3 * s, W - hx + 2, 3, iron[0], 217); for (let y = top + 4; y < deck + 3 * s; y += 7) p.rect(hx, y, W - hx + 2, 1, [122, 112, 100], 217);
        for (const u of [.36, .8]) { const x = hx + (W - hx) * u, y = top + 17 * s; p.disc(x, y, 5.5 * s, iron[1], 218); p.disc(x, y, 3.8 * s, [240, 196, 116], 219, 110); p.light(x, y, 26 * s, [255, 196, 110], {atNight: true}); }
        if (steam) { const fx = hx + (W - hx) * .5; p.rect(fx - 8 * s, top - 40 * s, 16 * s, 40 * s, iron[1], 212); p.rect(fx - 8 * s, top - 40 * s, 4 * s, 40 * s, iron[2], 213); p.rect(fx - 8 * s, top - 32 * s, 16 * s, 6 * s, [140, 62, 54], 213); p.rect(fx - 9 * s, top - 41 * s, 18 * s, 3, iron[0], 214); p.smoke = [[fx, top - 42 * s]]; }
        for (const [x, r] of [[.1, 9], [.17, 6]]) { p.mass(W * x, deck + 15 * s, r * s, r * .55 * s, [[92, 76, 54], [136, 112, 76], [176, 148, 102]], 228, .3, 4); } p.rect(W * .6, deck + 2 * s, 15 * s, 13 * s, wood[1], 226); p.rect(W * .6, deck + 2 * s, 15 * s, 2, wood[3], 227); p.rect(W * .6, deck + 8 * s, 15 * s, 1, wood[0], 227);
        lantern(p, mx + W * .13, yard + 4, 15 * s);
    },
    grave(p, rnd, season) {
        const W = p.w, H = p.h, {g, s} = hills(p, rnd, season, {peaks: false, seed: 31}); treeline(p, g + 2, 118, rnd, season, {h: 18 * s, every: 6, firs: .8}); ground(p, g, GRASS[season].map(c => mixColor(c, [84, 92, 96], .35)), {from: 132, seed: 12, path: d => [W * .5, 5 + d * 30 * s], pathTones: ROCK});
        const cx = W * .77, cy = g + 9 * s, stone = [104, 106, 114]; p.rect(cx - 15 * s, cy - 32 * s, 30 * s, 32 * s, stone, 148); for (let k = 0; k < 18 * s; k++) p.rect(cx - 18 * s + k, cy - 32 * s - k, 36 * s - k * 2, 1, [62, 64, 78], 149); p.rect(cx - 1, cy - 62 * s, 2, 14 * s, [58, 60, 72], 149); p.rect(cx - 4 * s, cy - 58 * s, 8 * s, 2, [58, 60, 72], 149); p.rect(cx - 5 * s, cy - 14 * s, 10 * s, 14 * s, [48, 42, 46], 150); p.disc(cx, cy - 22 * s, 4 * s, [226, 178, 110], 150, 110); p.light(cx, cy - 20 * s, 34 * s, [255, 190, 110], {atNight: true});
        for (let x = 0; x < W; x += 6) { p.rect(x, g + 6 * s, 1, 13 * s, [44, 46, 56], 162); p.set(x, g + 5 * s, [78, 80, 92], 162); } p.rect(0, g + 9 * s, W, 1, [44, 46, 56], 162); p.rect(0, g + 16 * s, W, 1, [44, 46, 56], 162);
        for (const [row, near, size] of [[24, 176, .8], [40, 206, 1.15], [70, 240, 1.7]]) for (let x = rnd.range(4, 16); x < W; x += rnd.range(20, 30) * size) { if (Math.abs(x - W / 2) < 17 * size * s && row < 70) continue; const y = g + row * s + rnd.range(-2, 2), w = 4 * size * s + 1, h = 12 * size * s, c = shade([134, 138, 146], rnd.range(.78, 1.05)); if (rnd() < .3) { p.rect(x - 1, y - h * 1.2, 3, h * 1.2, c, near); p.rect(x - w, y - h * .9, w * 2, 3, c, near); } else { p.disc(x, y - h + w, w, c, near); p.rect(x - w, y - h + w, w * 2, h - w, c, near); p.rect(x - w, y - h + w, 1, h - w, shade(c, 1.2), near); for (const k of [.35, .55]) p.rect(x - w * .5, y - h * (1 - k), w, 1, shade(c, .66), near); } tuft(p, x + w, y + 1, 3, GRASS[season], near, rnd); }
        broadleaf(p, W * .1, g + 34 * s, 88 * s, 200, rnd, BARK, true); p.hazeAmount = 1; frame(p, rnd, {left: false, right: false, low: true});
    },
    // The hall above the grey fog: a bronze table, high-backed chairs and crimson stars, with no hour or weather of its own.
    fog(p) {
        const W = p.w, H = p.h, s = H / 186, g = p.horizon = at(p, .6), bronze = [[62, 46, 40], [104, 78, 56], [150, 116, 78], [198, 160, 108]]; p.indoors = 'hall';
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = fbm(x / 34, y / 11, 5), low = smooth(clamp((y / H - .3) / .5)); p.set(x, y, mixColor([26, 27, 38], [138, 140, 150], clamp(low * .72 + (f - .5) * .5)), y < g ? 40 : 190); if (y > g) p.flat[y * W + x] = 1; }
        const star = seeded('crimson'); for (let i = 0; i < 22; i++) { const x = star.range(3, W - 3), y = star.range(3, H * .36); p.set(x, y, [236, 82, 82], 60, 200); if (i % 4 === 0) { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + a, y + b, [150, 50, 60], 60, 180); } }
        for (const u of [.06, .26, .74, .94]) { const x = W * u, r = (u > .1 && u < .9 ? 7 : 10) * s; for (let y = 0; y < g + 6 * s; y++) for (let k = -r | 0; k <= r; k++) { const fade = smooth(clamp((y - g * .55) / (g * .5))); p.set(x + k, y, mixColor(shade([126, 128, 140], .62 + .4 * Math.sin((k / r + 1) * 4.4)), [138, 140, 150], fade * .9), 120); } }
        const chair = (x, y, k, near) => { const c = bronze; p.rect(x - 4 * k, y - 27 * k, 8 * k, 27 * k, c[0], near); p.rect(x - 3 * k, y - 25 * k, 6 * k, 15 * k, c[1], near); p.disc(x, y - 27 * k, 3.4 * k, c[1], near); p.disc(x, y - 27 * k, 1.4 * k, [216, 74, 74], near + 1, 180); };
        for (const u of [.2, .5, .8]) p.light(W * u, g + 4 * s, 74 * s, [214, 206, 214]); const ty = g + 9 * s; for (let i = 0; i < 7; i++) chair(W * (.2 + i * .1), ty + 1, .82 * s, 196); p.rect(W * .11, ty, W * .78, 4 * s, bronze[3], 206); p.rect(W * .11, ty + 4 * s, W * .78, 6 * s, bronze[1], 206); p.rect(W * .11, ty + 9 * s, W * .78, 2, bronze[0], 206); for (const u of [.15, .5, .84]) p.rect(W * u, ty + 10 * s, 6 * s, 13 * s, bronze[0], 205);
        for (let y = ty + 13 * s | 0; y < H; y++) for (let x = 0; x < W; x++) { const f = fbm(x / 26 + 4, y / 7, 3); if (f > .42) p.set(x, y, mixColor([120, 122, 134], [176, 178, 188], clamp((f - .42) * 3)), 208); }
    },
});
/** Paint one view. `kind` names a painter, `options` its variant; the same input gives the same picture. */
export function paintPlace({kind = 'meadow', options = {}, season = 'Summer', w, h, seed = kind}) {
    const p = new Painting(w, h); (PLACES[kind] || PLACES.meadow)(p, seeded(`${seed}:${season}`), season, options);
    // No sky may show through where far ground meets near ground: such a pixel takes the one above it.
    if (!p.indoors) for (let y = Math.max(1, p.horizon - 2); y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (p.near[i]) continue; const a = p.near[i - w] ? i - w : null; if (a === null) continue; p.near[i] = p.near[a]; for (let c = 0; c < 3; c++) p.rgb[i * 3 + c] = p.rgb[a * 3 + c]; }
    p.floor = Math.round(h * (p.indoors === 'room' ? .86 : .845)); return p;
}
export const PLACE_KINDS = Object.freeze(Object.keys(PLACES));
/** Rooms another file paints (worlds.js) join the same table. */
export const addPlaces = more => { Object.assign(PLACES, more); };
export {fire, tone, BARK, ROCK, EARTH, LEAF, GRASS, FIR, fir, broadleaf, ground, hills, treeline, tuft};
