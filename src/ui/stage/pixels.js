// The stage's paint box: a small software canvas. A place is painted once as plain surface colour
// plus how far away each pixel is; light, haze, weather and season are worked out from those two, so
// one painting serves every hour of the year. Nothing here touches the page, so it runs in tests.
// Colours in the stage modules are paint, given as [red, green, blue]. They never dress the interface,
// which keeps its tokens in styles/ui_tokens.css.
export const clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const mixColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

/** A repeatable random stream, so a place looks the same on every visit. */
export function seeded(seed) {
    let s = typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0 : seed >>> 0;
    const next = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    next.range = (a, b) => a + next() * (b - a);
    next.int = (a, b) => Math.floor(next.range(a, b + 1));
    next.pick = list => list[Math.floor(next() * list.length)];
    return next;
}
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
    return mix(mix(hash(xi, yi, s), hash(xi + 1, yi, s), u), mix(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
}
export const fbm = (x, y, s = 0, octaves = 4) => { let sum = 0, amp = .5, all = 0; for (let i = 0; i < octaves; i++) { sum += amp * noise(x, y, s + i * 17); all += amp; amp *= .5; x *= 2.03; y *= 2.03; } return sum / all; };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
/** Snap a smooth value to steps with an ordered dither: the grain that makes a gradient read as drawn. */
export const dither = (v, x, y, steps) => Math.floor(v * steps + BAYER[(y & 3) * 4 + (x & 3)]) / steps;

/** Surface colour (rgb), nearness (0 sky, 1 farthest .. 255 closest), glow (own light) and flags. */
export class Painting {
    constructor(w, h) {
        this.w = w; this.h = h; const n = w * h;
        this.rgb = new Uint8ClampedArray(n * 3); this.near = new Uint8Array(n); this.glow = new Uint8Array(n); this.water = new Uint8Array(n); this.flat = new Uint8Array(n);
        this.lights = []; this.sway = []; this.indoors = false;
    }
    set(x, y, c, near, glow = 0) {
        x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = y * this.w + x, k = i * 3;
        this.rgb[k] = c[0]; this.rgb[k + 1] = c[1]; this.rgb[k + 2] = c[2]; this.near[i] = near; this.glow[i] = glow; this.water[i] = 0; this.flat[i] = 0;
    }
    rect(x, y, w, h, c, near, glow = 0) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, near, glow); }
    column(x, y0, y1, c, near) { for (let y = Math.max(0, y0 | 0); y < y1; y++) this.set(x, y, c, near); }
    line(x0, y0, x1, y1, r, c, near) {
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
        for (let i = 0; i <= n; i++) { const t = i / n, rr = Array.isArray(r) ? mix(r[0], r[1], t) : r; this.disc(mix(x0, x1, t), mix(y0, y1, t), rr, c, near); }
    }
    disc(cx, cy, r, c, near, glow = 0) {
        if (r < .8) { this.set(Math.round(cx), Math.round(cy), c, near, glow); return; }
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, c, near, glow);
    }
    /** A rounded mass lit from the upper left, in the tones given from dark to light. */
    mass(cx, cy, rx, ry, tones, near, grain = .35, seed = 0) {
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
            const u = (x - cx) / rx, v = (y - cy) / ry, d = u * u + v * v, edge = 1 - (hash(x, y, seed) - .5) * grain * .9;
            if (d > edge) continue;
            const lit = clamp(.5 - u * .28 - v * .5 + (hash(x >> 1, y >> 1, seed + 3) - .5) * grain);
            this.set(x, y, tones[Math.min(tones.length - 1, Math.floor(lit * tones.length))], near);
        }
    }
    light(x, y, r, color, {flicker = 0, power = 1, halo = true, atNight = false} = {}) { this.lights.push({x, y, r, color, flicker, power, halo, atNight}); }
}
