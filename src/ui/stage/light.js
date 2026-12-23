// Light for the stage: the sky at any minute of the day, haze with distance, lamps after dark, rain,
// snow and still water. It turns a Painting (plain colour plus nearness) into finished pixels.
import {clamp, mix, mixColor, shade, smooth, dither, fbm, noise, seeded} from './pixels.js';

// hour, sky top, sky middle, sky at the horizon, light on the ground, haze
const DAY = [
    [0, [11, 16, 40], [22, 34, 70], [44, 62, 102], [.44, .52, .78], [40, 56, 96]],
    [4, [18, 26, 58], [48, 56, 100], [112, 92, 122], [.48, .52, .74], [78, 76, 114]],
    [5.6, [58, 76, 136], [172, 124, 150], [252, 182, 134], [.78, .68, .74], [220, 160, 146]],
    [7.2, [84, 138, 196], [168, 194, 206], [255, 222, 170], [1, .92, .84], [228, 208, 186]],
    [10, [58, 124, 194], [120, 180, 216], [204, 228, 226], [1.05, 1.03, .97], [180, 208, 220]],
    [15, [62, 124, 188], [130, 182, 210], [220, 228, 208], [1.07, 1.02, .92], [194, 210, 212]],
    [17.6, [76, 112, 178], [216, 168, 142], [255, 206, 136], [1.06, .88, .7], [240, 188, 148]],
    [19.4, [50, 50, 106], [184, 84, 98], [255, 148, 84], [.82, .6, .62], [204, 112, 106]],
    [21, [20, 24, 60], [54, 50, 102], [124, 76, 112], [.5, .5, .7], [70, 58, 104]],
    [24, [11, 16, 40], [22, 34, 70], [44, 62, 102], [.44, .52, .78], [40, 56, 96]],
];
/** Pure: the sky and light at an hour (0 to 24), in dry weather, rain or snow. */
export function lightAt(hour, weather = 'Dry') {
    const h = ((hour % 24) + 24) % 24; let i = 1; while (DAY[i][0] < h) i++;
    const a = DAY[i - 1], b = DAY[i], t = (h - a[0]) / (b[0] - a[0] || 1);
    let [top, middle, low, sun, haze] = [1, 2, 3, 4, 5].map(k => mixColor(a[k], b[k], t));
    if (weather !== 'Dry') {
        const lum = clamp((sun[0] + sun[1] + sun[2]) / 3), grey = weather === 'Snow' ? [176, 188, 200] : [104, 118, 130];
        const over = c => mixColor(c, shade(grey, .28 + lum * .72), .78);
        top = shade(over(top), .86); middle = over(middle); low = over(low); haze = over(haze);
        sun = mixColor(sun, [.72, .78, .84], .5).map(v => v * (weather === 'Snow' ? .98 : .86));
    }
    return {top, middle, low, sun, haze, dark: clamp((.86 - (sun[0] + sun[1] + sun[2]) / 3) / .34)};
}
/** Pure: where the sun or moon stands, as fractions of the sky. */
export function skyBody(hour) {
    const h = ((hour % 24) + 24) % 24, day = h >= 5.2 && h < 20, t = day ? (h - 5.2) / 14.8 : ((h < 5.2 ? h + 24 : h) - 20) / 9.2;
    return {day, x: mix(.1, .9, t), y: 1 - Math.sin(Math.PI * clamp(t, .03, .97)) * (day ? .82 : .74)};
}

const CLOUD_W = 256;
let cloudMap = null;
function clouds() {
    if (cloudMap) return cloudMap;
    cloudMap = new Uint8Array(CLOUD_W * 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < CLOUD_W; x++) {
        const wrap = x / CLOUD_W, a = fbm(x / 34, y / 8, 5, 5), b = fbm((x - CLOUD_W) / 34, y / 8, 5, 5), n = mix(a, b, smooth((wrap - .7) / .3));
        cloudMap[y * CLOUD_W + x] = clamp(n) * 255;
    }
    return cloudMap;
}

/** The still picture: every pixel lit for this minute. The moving parts are drawn over a copy. */
export function relight(p, {hour, weather = 'Dry', season = 'Summer', moon = [246, 238, 206]}) {
    const {w, h} = p, out = new Uint8ClampedArray(w * h * 4), lamp = new Float32Array(w * h * 3), sky = lightAt(hour ?? 12, weather);
    const indoors = p.indoors, sun = indoors ? mixColor(indoors === 'room' ? [.72, .66, .62] : [.56, .6, .72], sky.sun, indoors === 'room' ? .3 : 0) : sky.sun, dark = indoors && indoors !== 'room' ? 1 : sky.dark;
    const hazeColor = p.haze || sky.haze, hazeAmount = p.hazeAmount ?? (weather === 'Dry' ? .74 : .9);
    for (const l of p.lights) {
        const power = l.power * (l.atNight ? smooth(dark) : indoors ? 1 : .35 + .65 * dark); if (power <= .02) continue;
        for (let y = Math.max(0, l.y - l.r | 0); y < Math.min(h, l.y + l.r + 1); y++) for (let x = Math.max(0, l.x - l.r | 0); x < Math.min(w, l.x + l.r + 1); x++) {
            const d = Math.hypot(x - l.x, (y - l.y) * 1.25) / l.r; if (d >= 1) continue;
            const f = dither((1 - d) ** 1.7, x, y, 9) * power, k = (y * w + x) * 3;
            lamp[k] += l.color[0] / 255 * f; lamp[k + 1] += l.color[1] / 255 * f; lamp[k + 2] += l.color[2] / 255 * f;
        }
    }
    const horizon = p.horizon ?? h * .6, body = skyBody(hour ?? 12), bx = Math.round(body.x * w), by = Math.round(6 + body.y * (horizon - 10)), stars = seeded(41);
    const snowy = weather === 'Snow', wet = weather === 'Rain' && !indoors, starAt = new Set(); if (!body.day) for (let i = 0; i < w * horizon / 90; i++) starAt.add(stars.int(0, w) + stars.int(0, Math.max(4, horizon * .8 | 0)) * w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, k = i * 3, o = i * 4; let r, g, b;
        if (!p.near[i]) {
            const t = dither(clamp(y / Math.max(8, horizon)), x, y, 14), c = t < .55 ? mixColor(sky.top, sky.middle, t / .55) : mixColor(sky.middle, sky.low, (t - .55) / .45);
            [r, g, b] = c;
            if (weather === 'Dry' && hour !== null) { // with no hour known, the sky keeps an even light and no sun or moon
                const d = Math.hypot(x - bx, y - by), color = body.day ? mixColor([255, 238, 190], sky.low, .25) : moon, R = body.day ? 6.4 : 5.2;
                if (starAt.has(i) && d > R + 2) { const v = 130 + (i * 7 % 110); r = Math.max(r, v); g = Math.max(g, v); b = Math.max(b, v + 14); }
                const halo = dither(clamp(1 - d / (body.day ? 54 : 34)) ** 2, x, y, 8) * (body.day ? .55 : .3); r += (color[0] - r) * halo; g += (color[1] - g) * halo; b += (color[2] - b) * halo;
                if (d <= R) { const crater = !body.day && (Math.hypot(x - bx + 1.6, y - by + 1) < 1.5 || Math.hypot(x - bx - 2, y - by - 1.8) < 1.2) ? .84 : 1; [r, g, b] = body.day ? [255, 246, 214] : shade(color, crater); }
            }
        } else {
            let c0 = p.rgb[k], c1 = p.rgb[k + 1], c2 = p.rgb[k + 2]; const near = p.near[i] / 255;
            if (snowy && !indoors && y && p.near[i - w] < p.near[i] - 5 && !p.water[i]) c0 = c1 = 226, c2 = 238;
            else if (snowy && !indoors && y > 1 && p.near[i - w * 2] < p.near[i] - 5 && !p.water[i]) { c0 = mix(c0, 214, .7); c1 = mix(c1, 222, .7); c2 = mix(c2, 236, .7); }
            if (snowy && p.flat[i]) { const lie = clamp(.5 + noise(x / 9, y / 3, 6) * .9 - .12); c0 = mix(c0, 208, lie); c1 = mix(c1, 218, lie); c2 = mix(c2, 236, lie); } else if (wet && p.flat[i]) { c0 *= .8; c1 *= .82; c2 *= .88; }
            const own = p.glow[i], on = own >= 128 ? 1 : own ? smooth(dark) : 0; if (own && own < 128 && on < 1) { c0 = mix(92, c0, on); c1 = mix(110, c1, on); c2 = mix(128, c2, on); }
            r = c0 * (sun[0] + lamp[k]); g = c1 * (sun[1] + lamp[k + 1]); b = c2 * (sun[2] + lamp[k + 2]);
            const fog = clamp((1 - near) ** 1.15 * hazeAmount); r += (hazeColor[0] - r) * fog; g += (hazeColor[1] - g) * fog; b += (hazeColor[2] - b) * fog;
            if (on) { r += (c0 - r) * on; g += (c1 - g) * on; b += (c2 - b) * on; }
        }
        const halo = p.near[i] ? 10 : 20; out[o] = r + lamp[k] * halo; out[o + 1] = g + lamp[k + 1] * halo; out[o + 2] = b + lamp[k + 2] * halo; out[o + 3] = 255;
    }
    return {w, h, rgba: out, lamp, sun, sky, body: {...body, px: bx, py: by}, dark, horizon, painting: p, weather, season};
}

/** Clouds pass in front of the sky and its sun, never in front of the land. */
export function drawClouds(out, still, t) {
    const {w, horizon, sky, painting: p, weather} = still, map = clouds(), wet = weather !== 'Dry', cover = wet ? 92 : 150, rows = Math.min(p.h, horizon | 0);
    const lit = mixColor(sky.low, [255, 255, 255], wet ? .1 : .42 * (1 - still.dark)), under = mixColor(sky.middle, sky.haze, .5), shift = t * (wet ? 1.6 : .7);
    for (let y = 0; y < rows; y++) {
        const v = y / Math.max(1, rows), row = Math.min(63, v * 58 | 0) * CLOUD_W, thin = Math.abs(v - .42) * 95, x0 = (shift * (.6 + v * .7)) | 0;
        for (let x = 0; x < w; x++) {
            const i = y * w + x; if (p.near[i]) continue;
            const d = map[row + ((x + x0) % CLOUD_W)] - cover - thin; if (d <= 0) continue;
            const above = map[Math.max(0, row - CLOUD_W) + ((x + x0) % CLOUD_W)] - cover - thin, c = above <= 6 ? lit : under, a = Math.min(.86, dither(clamp(d / 26), x, y, 4) * .9), o = i * 4;
            out[o] += (c[0] - out[o]) * a; out[o + 1] += (c[1] - out[o + 1]) * a; out[o + 2] += (c[2] - out[o + 2]) * a;
        }
    }
}

/** Water mirrors whatever is drawn above it, so a passing figure shows in it too. */
export function drawWater(out, still, t, standing = null) {
    const {w, h, painting: p, sun} = still, copy = out.slice();
    for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, m = p.water[i]; if (!m || standing?.[i]) continue;
        const depth = y - m, sway = Math.sin(y * 1.1 - t * 2.1 + Math.sin(x * .07 + t * .6)) * Math.min(3, .4 + depth * .09);
        const sy = clamp(m - depth * 1.05 + Math.sin(x * .3 + y + t * 1.7) * .6, 0, h - 1) | 0, sx = clamp(x + sway, 0, w - 1) | 0, s = (sy * w + sx) * 4, o = i * 4, k = i * 3;
        const a = clamp(.36 + depth * .006, 0, .62), glint = noise(x * .22 + t * .8, y * 1.7 - t * .5, 9) > .83 && depth > 1 ? 1.34 : 1;
        for (let c = 0; c < 3; c++) out[o + c] = mix(copy[s + c], p.rgb[k + c] * (sun[c] + still.lamp[k + c] * .8), a) * glint;
    }
}

export function drawWeather(out, still, t) {
    const {w, h, weather, painting: p, sky} = still; if (weather === 'Dry' || p.indoors) return;
    const n = w * h / (weather === 'Snow' ? 170 : 130) | 0, c = weather === 'Snow' ? [240, 246, 252] : mixColor(sky.low, [226, 238, 248], .6);
    for (let i = 0; i < n; i++) {
        const a = (i * 7919 % 9973) / 9973, b = (i * 104729 % 9967) / 9967, deep = .5 + (i % 3) * .25;
        if (weather === 'Snow') {
            const y = (b * h + t * 14 * deep) % h, x = (a * w + Math.sin(t * .9 + i) * 5 + t * 3) % w; blend(out, w, h, x | 0, y | 0, c, .5 + deep * .4);
        } else {
            const y = (b * h + t * 190 * deep) % (h + 8) - 4, x = (((a * w - y * .22 - t * 9) % w) + w) % w, len = 3 + deep * 4 | 0;
            for (let j = 0; j < len; j++) blend(out, w, h, (x - j * .22) | 0, (y + j) | 0, c, .2 + deep * .16);
        }
    }
}
export function blend(out, w, h, x, y, c, a) {
    if (x < 0 || y < 0 || x >= w || y >= h) return; const o = (y * w + x) * 4;
    out[o] += (c[0] - out[o]) * a; out[o + 1] += (c[1] - out[o + 1]) * a; out[o + 2] += (c[2] - out[o + 2]) * a;
}
/** Fires and candles breathe: a small warm pool that swells and dips. */
export function drawFlicker(out, still, t) {
    const {w, h, painting: p, dark} = still;
    p.lights.forEach((l, n) => {
        if (!l.flicker) return; const strength = (l.atNight ? dark : .4 + .6 * dark) * l.flicker * (.55 + .45 * noise(t * 5, n * 7, 3)), r = l.r * .55; if (!strength) return; // a night lamp by day adds nothing
        for (let y = l.y - r | 0; y <= l.y + r; y++) for (let x = l.x - r | 0; x <= l.x + r; x++) { const d = Math.hypot(x - l.x, y - l.y) / r; if (d < 1) blend(out, w, h, x, y, l.color, dither((1 - d) ** 2, x, y, 6) * .34 * strength); }
    });
}
