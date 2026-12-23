// What moves in the rooms worlds.js paints, and the acts a life has just carried out, played once each.
// An act is shown only as the game told it: deedOf() reads the result line, and a line it does not know plays nothing.
import {clamp, mix, noise, smooth} from './pixels.js';
import {blend} from './light.js';
import {worldLight, TINGEN_LIGHT} from '../../world_light.js';

const TAU = Math.PI * 2;
/** Everything in the room behind the people. `p` lists it, so an unlisted effect costs nothing. */
export function drawRoomAir(out, still, t, {weather = 'Dry', own = false, worldId = '', hour = 12} = {}) {
    const {w, h, painting: p} = still, put = (x, y, c, a) => blend(out, w, h, x | 0, y | 0, c, a);
    if (p.hallSky && weather !== 'Dry') { // the ceiling shows the weather, and it stops above the candles
        const snow = weather === 'Snow', n = w * p.hallSky / (snow ? 90 : 60) | 0; for (let i = 0; i < n; i++) { const a = (i * 7919 % 9973) / 9973, b = (i * 104729 % 9967) / 9967, y = (b * h + t * (snow ? 9 : 110)) % (p.hallSky * 1.3), x = (a * w + (snow ? Math.sin(t + i) * 4 : -y * .2)) % w, fade = clamp(1 - y / (p.hallSky * 1.3)); if (snow) put(x, y, [240, 246, 252], fade * .8); else for (let j = 0; j < 4; j++) put(x - j * .2, y + j, [178, 200, 226], fade * .34); }
    }
    for (const c of p.candles || []) {
        const y = c.y + Math.sin(t * .7 + c.phase) * (1 + c.k * .6), n = c.n; for (let j = 0; j < n * 2; j++) for (let i = 0; i < Math.max(1, n * .6); i++) put(c.x + i, y + j, j > n * 1.4 ? [196, 182, 150] : [244, 236, 210], .95);
        const lick = Math.sin(t * 9 + c.phase * 3) * .4; put(c.x + lick * .5, y - 1, [255, 214, 110], 1); if (n > 2) { put(c.x + lick, y - 2, [255, 170, 70], .9); put(c.x + 1, y - 1, [255, 240, 170], .9); }
        const r = 2 + n; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j) / r; if (d < 1) put(c.x + i, y - 1 + j, [255, 196, 104], (1 - d) ** 2 * (.3 + lick * .1)); }
    }
    for (const [n, f] of (p.fumes || []).entries()) for (let i = 0; i < 9; i++) {
        const u = (t * .2 + i / 9 + n * .3) % 1, x = f.x + Math.sin(u * 6 + i * 1.7 + n) * f.r * (.3 + u * .9), y = f.y - u * f.tall, r = f.r * (.25 + u * .6), a = Math.sin(Math.min(1, u * 4) * Math.PI / 2) * (1 - u) * .42; for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) if (k * k + j * j <= r * r) put(x + k, y + j, f.color, a);
        if (i < 3 && f.r > 3) { const b = (t * 1.3 + i * .37) % 1; put(f.x + Math.sin(i * 2.2 + n) * f.r * .8, f.y - b * 2, [240, 255, 236], .8 * (1 - b)); }
    }
    for (const g of p.gas || []) for (let j = 0; j < g.n; j++) { const u = j / g.n, half = (1 - u) * 1.6 + .3; for (let i = -half; i <= half; i++) put(g.x + i + Math.sin(t * 8 + j) * u * .7, g.y - j, u < .3 ? [150, 196, 255] : [255, 242, 188], .95 - u * .3); }
    for (const g of p.fogGlass || []) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const f = noise((x + t * 2.4) / 9, y / 5 + t * .1, 6) - .46; if (f > 0) put(g.x + x, g.y + y, [190, 184, 168], Math.floor(f * 12) / 12 * .9); }
    // The fog city's streets fill from the river after dark, by the same hours the city's own light keeps.
    if (own && !p.indoors && /lotm|tingen|backlund/.test(worldId) && worldLight(((hour / 24) % 1 + 1) % 1, TINGEN_LIGHT).fog) { const top = p.horizon * .45 | 0; for (let y = top; y < h; y++) { const rise = clamp((y - top) / (h * .3)), low = y < p.horizon ? 1 : 1 - (y - p.horizon) / (h - p.horizon) * .55; for (let x = 0; x < w; x++) { const f = noise((x + t * 5) / 34, y / 9 + t * .04, 9) * .6 + noise((x - t * 3) / 15, y / 5, 5) * .4, a = Math.floor(clamp(f * 1.7 - .28) * rise * low * 9) / 9 * .8; if (a > 0) put(x, y, [150, 142, 134], a); } } }
    if (p.pendulum) { const {x, y, n} = p.pendulum, a = Math.sin(t * 3.1) * .32; for (let i = 0; i < n; i++) put(x + Math.sin(a) * i, y + Math.cos(a) * i, [176, 134, 70], .9); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + Math.sin(a) * n + i, y + Math.cos(a) * n + j, [246, 206, 110], 1); }
    if (p.spider) { const {x, y, drop} = p.spider, d = drop * (.6 + .4 * Math.sin(t * .35)); for (let i = 0; i < d; i++) put(x, y + i, [176, 172, 168], .4); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, -1], [2, -1], [-1, 2], [2, 2]]) put(x + i, y + d + j, [26, 22, 26], 1); }
    for (const o of p.orchids || []) { const a = .75 + .25 * Math.sin(t * 1.1 + o.phase), x = o.x + Math.sin(t * .8 + o.phase) * .6, n = o.n; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [-.7, .8], [.7, .8]]) for (let k = 0; k < n; k++) put(x + i * (k + .6), o.y + j * (k + .6), k < n / 2 ? [214, 238, 255] : [120, 184, 255], a); put(x, o.y, [255, 246, 206], 1); const u = (t * .12 + o.phase / 6) % 1; if (o.phase > 3.4) put(o.x + Math.sin(u * 7 + o.phase) * 5, o.y - u * 26, [160, 212, 255], Math.sin(u * Math.PI) * .8); }
    for (let i = 0; i < (p.motes || 0); i++) { const u = (t * .05 + noise(i, 3, 1)) % 1, x = noise(i, 8, 4) * w + Math.sin(t * .5 + i) * 8; put(x, h * (.95 - u * .7), [150, 206, 255], Math.sin(u * Math.PI) * .75); }
}

const GU = [[/moonlight/i, [126, 206, 255], 'crescent'], [/little light|light gu/i, [255, 232, 140], 'orb'], [/liquor/i, [240, 214, 170], 'worm'], [/firefl|starlight/i, [190, 255, 150], 'orb'], [/moth/i, [226, 190, 255], 'moth'], [/fire/i, [255, 134, 84], 'orb']];
/** Gu you keep, one small shape each. A fed one circles you and shines; a hungry one sinks and dims. */
export function drawGu(out, still, t, kept, x, y) {
    const {w, h} = still, put = (a, b, c, k) => blend(out, w, h, a | 0, b | 0, c, k); kept.slice(0, 5).forEach((g, i) => {
        const [, c, shape] = GU.find(([re]) => re.test(g.name)) || [0, [198, 214, 190], 'orb'], weak = g.hungry, a = t * (weak ? .35 : .8) + i * TAU / Math.max(1, Math.min(5, kept.length)), gx = x + Math.cos(a) * (15 + i * 3), gy = y - (weak ? 7 : 31 + i * 2) + Math.sin(a * 2) * 2.4, lit = weak ? .42 : 1, r = weak ? 5 : 11;
        for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const d = Math.hypot(k, j) / r; if (d < 1) put(gx + k, gy + j, c, (1 - d) ** 2 * (weak ? .16 : .5)); }
        if (shape === 'crescent') { for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) if (Math.hypot(k, j) <= 4 && Math.hypot(k - 2.2, j + .8) > 3.1) put(gx + k, gy + j, k < -1 ? [232, 248, 255] : c, lit); } else if (shape === 'worm') { for (let k = -4; k <= 4; k++) for (let j = 0; j < 2; j++) put(gx + k, gy + Math.sin(k * .8 + t * 4) + j, j ? c : [255, 246, 224], lit); } else if (shape === 'moth') { const up = Math.abs(Math.sin(t * 9)) * 3; for (let k = 1; k < 5; k++) for (const d of [-1, 1]) for (let j = 0; j < 3; j++) put(gx + k * d, gy - up * k / 4 + j, c, lit); put(gx, gy, [70, 50, 80], 1); put(gx, gy + 1, [70, 50, 80], 1); } else for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (Math.hypot(k, j) < 2.5) put(gx + k, gy + j, k + j < -1 ? [255, 255, 244] : c, lit);
        if (!weak) for (let k = 1; k < 9; k++) { const b = a - k * .1; put(x + Math.cos(b) * (15 + i * 3), y - 31 - i * 2 + Math.sin(b * 2) * 2.4, c, .5 * (1 - k / 9)); } else if (Math.sin(t * 1.4 + i) > .2) for (const k of [0, 1, 2]) put(gx + 6 + (k === 1 ? 0 : k - 1), gy - 6 + k * 0 - (k === 1 ? 1 : 0), [255, 150, 110], .9);
    });
}

const FAILED = /only shivered|wobbled|fell back|went wrong|spoil|ruined|failed|did not|didn't|nothing happen|stayed dark|refus/i;
const DEEDS = [
    ['lift', /levitat|float your feather|wingardium/i], ['spell', /\bcast\b|\bcharm\b|\bhex\b|\bjinx\b|moonblade/i], ['brew', /simmer|brew|cauldron|draught|potion\b/i],
    ['gu-in', /^take in\b/i], ['gu-feed', /^feed\b|feed the/i], ['dose', /take the dose|drink the potion|\bdose\b/i], ['buy', /^buy\b|sell\b/i], ['essence', /gather essence|circulat/i],
];
/** Pure: how to play an act that has settled, from its own name and the line the game wrote about it. */
export function deedOf({label = '', text = ''} = {}) {
    if (!text || /^(Started|Stopped|Withdrew|Chosen)/.test(text)) return null; const hit = DEEDS.find(([, re]) => re.test(label)); return hit ? {kind: hit[0], ok: !FAILED.test(text), label} : null;
}
export const DEED_TIME = 3.4;
/** One act, `age` seconds after it settled. x, y is where the hero stands. */
export function drawDeed(out, still, d, age, t, x, y) {
    const {w, h} = still, put = (a, b, c, k) => { if (k > 0) blend(out, w, h, a | 0, b | 0, c, Math.min(1, k)); }, fade = age < .2 ? age / .2 : 1 - smooth(clamp((age - DEED_TIME + .9) / .9));
    const glow = (gx, gy, r, c, k) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const e = Math.hypot(i, j) / r; if (e < 1) put(gx + i, gy + j, c, (1 - e) ** 2 * k); } };
    if (d.kind === 'lift') {
        const up = d.ok ? smooth(clamp((age - .4) / 1.5)) : Math.max(0, Math.sin(clamp((age - .4) / .9) * Math.PI)) * .1, dx = x + 27, dy = y - 11, sway = d.ok ? Math.sin(t * 2.2) * 3 * up : age > .4 && age < 1.5 ? Math.sin(t * 34) * .9 : 0, fx = dx + sway + up * 13, fy = dy - 2 - up * 34;
        for (let i = -10; i <= 10; i++) { put(dx + i, dy, [156, 108, 70], fade); put(dx + i, dy + 1, [96, 64, 48], fade); } for (const i of [-9, 8]) for (let j = 2; j < 12; j++) put(dx + i, dy + j, [84, 56, 44], fade);
        if (d.ok) { glow(fx, fy, 19, [255, 226, 150], .85 * fade * up); for (let i = 0; i < 26; i++) { const u = (age * .9 + i / 26) % 1; put(mix(x + 8, fx, u) + Math.sin(i * 2.4 + t * 3) * 2.4, mix(y - 19, fy + 2, u) - Math.sin(u * Math.PI) * 5, i % 3 ? [255, 230, 150] : [214, 240, 255], fade * (1 - u * .5)); } } else if (age > .3 && age < 1.1) for (let i = 0; i < 6; i++) { const u = (age - .3) / .8; put(x + 9 + Math.cos(i * 1.1) * u * 7, y - 19 + Math.sin(i * 1.9) * u * 5, [172, 168, 188], 1 - u); }
        const tilt = d.ok ? Math.sin(t * 1.7) * .35 : .05; for (let i = -8; i <= 9; i++) { const a = fx + i, b = fy + i * tilt - (i * i) * .025, half = i < 5 ? 2.8 - Math.abs(i + 1) * .3 : 0; for (let j = -Math.ceil(half) - 1; j <= Math.ceil(half) + 1; j++) put(a, b + j, [38, 34, 48], fade * .7); put(a, b, [206, 200, 186], fade); for (let j = 1; j <= half + .5; j++) { put(a, b - j, [250, 248, 240], fade); put(a - 1, b + j, [222, 218, 208], fade); } }
    } else if (d.kind === 'brew') {
        const bx = x + 25, by = y - 2; for (let j = 0; j < 12; j++) { const half = 8 * Math.sqrt(1 - ((j - 5) / 7) ** 2 || 0); for (let i = -half; i <= half; i++) put(bx + i, by - 12 + j, i < -3 ? [74, 80, 96] : [38, 42, 54], fade); } const c = d.ok ? [126, 224, 140] : [96, 84, 90]; for (let i = -7; i <= 7; i++) put(bx + i, by - 12, d.ok ? c : [142, 108, 60], fade); if (d.ok) glow(bx, by - 15, 15, c, .5 * fade);
        for (let i = 0; i < 22; i++) { const u = clamp(age * (d.ok ? .5 : .75) - (i % 6) * .09); if (u <= 0 || u >= 1) continue; const px = bx + Math.sin(i * 2.3 + age) * (4 + u * (d.ok ? 6 : 15)), py = by - 13 - u * (d.ok ? 36 : 28), r = 1 + u * (d.ok ? 2 : 4); for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) if (j * j + k * k <= r * r) put(px + k, py + j, d.ok ? i % 4 ? c : [226, 255, 220] : i % 3 ? [112, 104, 108] : [156, 138, 126], (1 - u) * .7 * fade); }
    } else if (d.kind === 'gu-in' || d.kind === 'gu-feed') {
        const c = (GU.find(([re]) => re.test(d.label)) || [0, [198, 214, 190]])[1], u = smooth(clamp(age / 1.6)); if (d.kind === 'gu-in') { const gx = mix(w * .82, x, u), gy = mix(h * .42, y - 22, u) - Math.sin(u * Math.PI) * 16; glow(gx, gy, 9, c, .9 * fade); for (let i = 0; i < 16; i++) { const b = clamp(u - i * .022); put(mix(w * .82, x, b), mix(h * .42, y - 22, b) - Math.sin(b * Math.PI) * 16 + Math.sin(i * 2) * 1.4, c, (1 - i / 16) * fade * (u < 1 ? 1 : 0)); } if (age > 1.5) { const r = (age - 1.5) * 26; for (let i = 0; i < 44; i++) put(x + Math.cos(i / 44 * TAU) * r, y - 20 + Math.sin(i / 44 * TAU) * r * .7, c, fade * (1 - r / 50)); } }
        else { for (let i = 0; i < 9; i++) { const v = clamp(age * .75 - i * .08); if (v <= 0 || v >= 1) continue; const px = mix(x + 34, x, v) + Math.sin(v * 9 + i) * 4, py = mix(y - 4, y - 31, v); for (const [i2, j2] of [[0, 0], [1, 0], [0, 1]]) put(px + i2, py + j2, i % 2 ? [196, 226, 255] : [146, 196, 255], 1 - v * .4); } if (age > 1) glow(x, y - 31, 24, c, .5 * fade * Math.sin(clamp((age - 1) / 1.8) * Math.PI)); }
    } else if (d.kind === 'dose') {
        for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + t * .4, r = 17 + Math.sin(i * 3 + t * 3) * 2.4; put(x + Math.cos(a) * r * .8, y - 15 + Math.sin(a) * r * 1.15, i % 3 ? [150, 112, 226] : [226, 200, 255], .8 * fade); } glow(x, y - 16, 26, [130, 92, 216], .4 * fade); for (let i = 0; i < 12; i++) { const px = noise(i, 2, 3) * w, py = noise(i, 7, 3) * h * .6, a = Math.max(0, Math.sin(t * 1.8 + i * 1.7)) * fade; for (let k = -2; k <= 2; k++) { put(px + k, py, [226, 206, 255], a * (1 - Math.abs(k) / 3)); put(px, py + k, [226, 206, 255], a * (1 - Math.abs(k) / 3)); } }
    } else if (d.kind === 'spell') {
        const u = clamp((age - .25) / .5), len = (d.ok ? 58 : 12) * u; for (let i = 0; i < len; i++) { const a = (i / 58) * 1.1 - .5, px = x + 10 + i, py = y - 20 + Math.sin(a * 3) * 3; put(px, py, [226, 246, 255], fade * (1 - age / DEED_TIME)); put(px, py + 1, [126, 190, 255], fade * (1 - age / DEED_TIME)); } if (u > .9 && d.ok) glow(x + 68, y - 18, 15, [170, 214, 255], .8 * Math.max(0, 1 - (age - .7)));
    } else if (d.kind === 'essence') { for (let i = 0; i < 26; i++) { const u = (age * .6 + i / 26) % 1, a = i * 2.4, r = (1 - u) * 34; put(x + Math.cos(a) * r, y - 14 + Math.sin(a) * r * .7, i % 3 ? [130, 236, 206] : [230, 255, 244], fade * u); } glow(x, y - 13, 13, [120, 230, 200], .5 * fade); }
    else if (d.kind === 'buy') { const u = clamp(age / .8), px = mix(x + 40, x + 6, u), py = y - 12 - Math.sin(u * Math.PI) * 14; if (age < 1.5) { for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) put(px + i, py + j, j === -3 || i === 0 ? [214, 178, 120] : [150, 110, 72], fade * (1 - clamp((age - 1.1) / .4))); } }
}
