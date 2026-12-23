// The stage's cast: one jointed figure for people and one for beasts, posed by angles instead of
// drawn frame by frame, so every activity and creature the game names can move. Presentation only.
import {clamp, mix, mixColor, shade, noise} from './pixels.js';
import {drawBuild, drawCape, drawCollar, drawHeadgear, drawShield} from './clothes.js';

const OUT = [18, 16, 24];
/** A small sheet the figure is drawn on in flat colour; finish() gives it light, shade and an outline. */
export class Sprite {
    constructor(w = 88, h = 64, ox = 44, oy = 54) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.rgb = new Uint8ClampedArray(w * h * 3); this.on = new Uint8Array(w * h); }
    clear() { this.on.fill(0); return this; }
    set(x, y, c, flag = 1) { x = Math.round(x + this.ox); y = Math.round(y + this.oy); if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return; const i = y * this.w + x; this.on[i] = flag; this.rgb[i * 3] = c[0]; this.rgb[i * 3 + 1] = c[1]; this.rgb[i * 3 + 2] = c[2]; }
    disc(cx, cy, rx, c, ry = rx, flag = 1) { if (rx < .7 && ry < .7) return this.set(cx, cy, c, flag); for (let y = Math.floor(cy - ry); y <= cy + ry + .5; y++) for (let x = Math.floor(cx - rx); x <= cx + rx + .5; x++) if (((x - cx) / (rx + .2)) ** 2 + ((y - cy) / (ry + .2)) ** 2 <= 1) this.set(x, y, c, flag); }
    limb(x0, y0, x1, y1, r0, c, r1 = r0, flag = 1) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6)); for (let i = 0; i <= n; i++) { const t = i / n; this.disc(mix(x0, x1, t), mix(y0, y1, t), mix(r0, r1, t), c, undefined, flag); } }
    rect(x, y, w, h, c, flag = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, flag); }
    /** Leave out the lowest `n` rows, for someone behind a counter or under a blanket. */
    below(n) { for (let i = Math.max(0, Math.round(this.oy - n)) * this.w; i < this.on.length; i++) this.on[i] = 0; return this; }
    /** flag 1 takes light and shade, 2 keeps its colour (eyes, blades), 3 shines by itself. */
    finish() {
        const {w, h, on, rgb} = this, src = rgb.slice(), empty = (x, y) => !on[y * w + x];
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const i = y * w + x; if (on[i] !== 1) continue; const k = i * 3; let m = 1;
            if (empty(x, y - 1) || empty(x - 1, y - 1)) m = 1.24; else if (empty(x, y + 1) || empty(x + 1, y + 1)) m = .68; else if (empty(x + 1, y)) m = .8;
            for (let c = 0; c < 3; c++) rgb[k + c] = src[k + c] * m + (m > 1 ? 8 : 0);
        }
        const ring = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (on[i]) continue; const n = [i - 1, i + 1, i - w, i + w].find(j => on[j] && on[j] !== 3); if (n !== undefined) ring.push([i, n, on[i + w] && on[i + w] !== 3 ? 5 : on[i + 1] && on[i + 1] !== 3 ? 6 : on[i - 1] && on[i - 1] !== 3 ? 7 : 4]); }
        // The outline remembers its side (5 top, 6 left, 7 right), so night can put a rim of light on it.
        for (const [i, n, side] of ring) { on[i] = side; for (let c = 0; c < 3; c++) rgb[i * 3 + c] = OUT[c] * .7 + src[n * 3 + c] * .16; }
        return this;
    }
    /** Put the figure on a frame, lit like the ground it stands on. */
    blit(out, still, x, y, {flip = false, flash = 0, tint = null, alpha = 1, squash = 0, glow = 0} = {}) {
        const {w, h, sun, lamp, painting, standing} = still, fog = painting.indoors ? 0 : .06, haze = painting.haze || still.sky.haze, floor = painting.indoors === 'cave' ? .72 : .56;
        x = Math.round(x); y = Math.round(y); const rim = Math.max(0, still.dark - .35) * (painting.indoors === 'room' ? .4 : .75), lit = flip ? 7 : 6;
        for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
            const s = j * this.w + i, flag = this.on[s]; if (!flag) continue; if (alpha < 1 && ((i * 7 + j * 13) % 16) / 16 >= alpha) continue;
            const px = x + (flip ? this.ox - i : i - this.ox), py = y + Math.round((j - this.oy) * (1 - squash)); if (px < 0 || py < 0 || px >= w || py >= h) continue;
            const k = (py * w + px) * 3, o = (py * w + px) * 4, a = s * 3;
            if (standing) standing[py * w + px] = 1;
            for (let c = 0; c < 3; c++) { let v = this.rgb[a + c]; if (tint) v = mix(v, tint[c], tint[3] ?? .5); v = flag === 3 ? v : v * (Math.max(floor, sun[c]) + lamp[k + c] * .9 + glow); if (rim && (flag === 5 || flag === lit)) v += (RIM[c] - v) * rim; v += (haze[c] - v) * fog; out[o + c] = flash ? mix(v, 255, flash) : v; }
        }
    }
}
const RIM = [146, 162, 206];
/** The soft dark patch that puts a figure on the ground. */
export function groundShadow(out, still, x, y, r) { const {w, h} = still; for (let j = -2; j <= 2; j++) for (let i = -r; i <= r; i++) { if ((i / r) ** 2 + (j / 2.4) ** 2 > 1) continue; const px = Math.round(x + i), py = Math.round(y + j); if (px < 0 || py < 0 || px >= w || py >= h) continue; const o = (py * w + px) * 4; for (let c = 0; c < 3; c++) out[o + c] *= .62; } }

const joint = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];
const STEEL = [196, 206, 218], WOOD = [122, 84, 56], DARKWOOD = [84, 58, 44];
export const LOOKS = {
    hero: {skin: [230, 182, 142], hair: [92, 58, 42], top: [186, 176, 152], trim: [150, 48, 52], legs: [86, 72, 66], boots: [70, 48, 40], scarf: [186, 54, 52]},
    gaslight: {skin: [226, 184, 152], hair: [46, 36, 38], top: [44, 46, 60], trim: [214, 208, 196], legs: [58, 56, 66], boots: [34, 30, 34], hat: 'tophat', coat: true},
    robe: {skin: [230, 188, 152], hair: [58, 42, 40], top: [44, 44, 58], trim: [150, 48, 52], legs: [40, 40, 52], boots: [34, 30, 34], coat: true, scarf: [170, 52, 48]},
    clan: {skin: [228, 184, 142], hair: [32, 30, 36], top: [206, 202, 188], trim: [70, 112, 92], legs: [92, 100, 98], boots: [54, 48, 46], hat: 'topknot', coat: true},
    modern: {skin: [214, 168, 134], hair: [54, 40, 38], top: [66, 86, 112], trim: [46, 58, 80], legs: [58, 62, 78], boots: [206, 204, 200], hat: 'hood'},
    guard: {skin: [218, 170, 132], hair: [70, 50, 42], top: [112, 122, 138], trim: [176, 150, 78], legs: [78, 70, 68], boots: [52, 42, 40], hat: 'helmet', shield: true},
    scout: {skin: [218, 170, 132], hair: [88, 60, 40], top: [92, 106, 74], trim: [140, 104, 62], legs: [74, 66, 60], boots: [56, 44, 40], hat: 'cap'},
    thug: {skin: [206, 156, 120], hair: [48, 40, 40], top: [104, 66, 60], trim: [60, 46, 46], legs: [62, 60, 66], boots: [44, 38, 38], hat: 'hood'},
    skeleton: {skin: [214, 206, 180], hair: [204, 196, 168], top: [190, 182, 156], trim: [96, 82, 70], legs: [196, 188, 162], boots: [176, 166, 140], bones: true},
    elder: {skin: [222, 176, 142], hair: [214, 212, 208], top: [104, 92, 118], trim: [186, 168, 122], legs: [84, 76, 92], boots: [58, 48, 46], coat: true, beard: true, prop: 'staff'},
    trader: {skin: [214, 164, 126], hair: [72, 50, 40], top: [150, 108, 62], trim: [214, 180, 104], legs: [88, 70, 60], boots: [58, 44, 38], hat: 'cap', pack: true},
    small: {skin: [222, 176, 144], hair: [120, 84, 50], top: [88, 120, 112], trim: [62, 88, 84], legs: [80, 74, 70], boots: [58, 48, 44], hat: 'hood', scale: .74},
};
const TOPS = [[128, 84, 72], [84, 108, 124], [146, 122, 78], [104, 122, 84], [132, 100, 130], [94, 90, 108]], HAIRS = [[72, 48, 40], [128, 84, 50], [48, 40, 42], [168, 128, 76], [104, 60, 46]];
export function villagerLook(id, met = '') { let n = 7; for (const c of String(id)) n = Math.imul(n, 31) + c.charCodeAt(0) >>> 0; return {skin: [mix(236, 176, n % 7 / 7), mix(190, 128, n % 7 / 7), mix(154, 96, n % 7 / 7)], hair: HAIRS[n % 5], top: TOPS[(n >>> 3) % 6], trim: shade(TOPS[(n >>> 5) % 6], 1.2), legs: [82, 74, 74], boots: [58, 48, 44], coat: n % 3 === 0, hat: n % 5 === 1 ? 'cap' : undefined, scale: .94 + n % 4 * .03}; }

/** A person. Angles are radians from straight down, positive toward the way they face. */
export function person(s, pose = {}, look = LOOKS.hero, t = 0) {
    const k = look.scale || 1, {lean = 0, up = 0, x = 0, near = [.12, 0], far = [-.12, 0], arm = [.15, .3], back = [-.15, .3], hold = null, holdAngle = 0, head = 0, sit = false, blink = false} = pose;
    const hip = [x, -10 * k - up], neck = [hip[0] + Math.sin(lean) * 7 * k, hip[1] - Math.cos(lean) * 7 * k], face = [neck[0] + Math.sin(lean + head) * 4 * k, neck[1] - Math.cos(lean + head) * 4 * k];
    const leg = ([a, b], c, boot) => { const kn = joint(...hip, a, 5 * k), ft = joint(...kn, a - b, 5 * k); s.limb(...hip, ...kn, 1.25 * k, c); s.limb(...kn, ...ft, 1.05 * k, c); s.limb(ft[0], ft[1] - 1, ft[0] + 1.4 * k, ft[1] - .2, .9 * k, boot); if (look.shafts) s.limb(mix(kn[0], ft[0], .35), mix(kn[1], ft[1], .35), ...ft, 1.25 * k, boot); if (look.knees) s.disc(kn[0] + .4, kn[1], 1.3 * k, look.knees); return ft; };
    const reach = ([a, b], c, hand = look.gloves || look.skin) => { const e = joint(neck[0], neck[1] + 1.4 * k, a, 4 * k), h = joint(...e, a + b, 4 * k); s.limb(neck[0], neck[1] + 1.2 * k, ...e, 1.05 * k, c); s.limb(...e, ...h, .85 * k, c); if (look.cuffs) s.limb(mix(e[0], h[0], .4), mix(e[1], h[1], .4), ...h, 1.15 * k, hand); s.disc(h[0], h[1], look.cuffs ? 1.1 : .7, hand); return [...h, a + b]; };
    if (look.scarf) for (let i = 0; i < 9; i++) { const sw = Math.sin(t * 3.2 - i * .5) * i * .16; s.disc(neck[0] - 1.4 - i * .85, neck[1] + 1 + i * .34 + sw, i < 6 ? 1 : .6, shade(look.scarf, i > 5 ? .78 : .92)); }
    if (look.pack) { s.disc(hip[0] - 3.6, hip[1] - 4, 3, [122, 90, 60], 4); s.rect(hip[0] - 6, hip[1] - 8.6, 6, 2, [170, 140, 92]); }
    if (look.cape) drawCape(s, look, neck, t, k);
    const backHand = reach(back, shade(look.sleeves || look.top, .72), shade(look.gloves || look.skin, .82));
    leg(far, shade(look.legs, .74), shade(look.boots, .8)); const foot = leg(near, look.legs, look.boots);
    for (let i = 0; i <= 8; i++) { const u = i / 8, w = mix(2.1, 2.7, u) * k; s.limb(mix(hip[0], neck[0], u) - w * .6, mix(hip[1], neck[1] + 1, u), mix(hip[0], neck[0], u) + w * .55, mix(hip[1], neck[1] + 1, u), .8 * k, look.top); }
    const tails = look.coat ? 6 : look.skirt || 0; if (tails) for (let i = 0; i < tails * k; i++) { const sw = Math.sin(t * 2.4 + i * .3) * .3 * i / 6; s.limb(hip[0] - 2.2 - i * .16 + sw, hip[1] + i, hip[0] + 1.7 + i * .1 + sw * .5, hip[1] + i, .7, look.top); }
    s.limb(hip[0] - 2 * k, hip[1], hip[0] + 2 * k, hip[1], .6, look.trim); s.set(neck[0] + 1.4, neck[1] + 2, look.trim); s.set(neck[0] + 1.6, neck[1] + 3.4, look.trim);
    if (look.build) drawBuild(s, look, hip, neck); if (look.cape) drawCollar(s, look, neck, hip);
    if (look.scarf) s.limb(neck[0] - 1.6, neck[1] + .4, neck[0] + 1.8, neck[1] + .6, .9, look.scarf);
    s.disc(face[0], face[1], 2.7 * k, look.skin); s.disc(face[0] - .9 * k, face[1] - 1 * k, 2.6 * k, look.hair, 2.2 * k); s.rect(face[0] + .4, face[1] - .6, 2.4 * k, 2.6 * k, look.skin); if (!blink) s.set(face[0] + 1.6 * k, face[1] - .1, [30, 24, 30], 2); else s.set(face[0] + 1.6 * k, face[1] + .3, shade(look.skin, .7), 2);
    if (look.bones) { for (let i = 0; i < 4; i++) { const u = .2 + i * .2, cx = mix(hip[0], neck[0], u), cy = mix(hip[1], neck[1] + 1, u); s.limb(cx - 1.8, cy, cx + 1.8, cy, .4, [58, 48, 54], .4, 2); } s.rect(face[0] + .8, face[1] - .8, 2, 2, [40, 32, 40]); s.set(face[0] + 1.6, face[1], [255, 156, 92], 3); s.rect(face[0] + .4, face[1] + 2, 2, 1, [70, 58, 60]); }
    if (look.beard) { s.disc(face[0] + 1.2, face[1] + 2.6, 1.5, look.hair, 2.2); }
    if (look.hat === 'tophat') { s.rect(face[0] - 4, face[1] - 3, 8, 1, [28, 28, 38]); s.rect(face[0] - 2.4, face[1] - 7, 5, 4, [34, 34, 46]); s.rect(face[0] - 2.4, face[1] - 4, 5, 1, [104, 40, 46]); }
    if (look.hat === 'cap') { s.disc(face[0] - .3, face[1] - 2, 2.9, shade(look.trim, .9), 1.5); s.rect(face[0] + 1, face[1] - 1.8, 3, 1, shade(look.trim, .7)); }
    if (look.hat === 'hood') { s.disc(face[0] - 1.2, face[1] - .8, 3.2, shade(look.top, .84), 3); s.rect(face[0] + .5, face[1] - .8, 2, 2.6, look.skin); s.set(face[0] + 1.7, face[1], [30, 24, 30], 2); }
    if (look.hat === 'helmet') { s.disc(face[0] - .2, face[1] - 1.4, 3.1, [150, 160, 176], 2.3); s.rect(face[0] + 1.6, face[1] - 1.4, 1, 3, [150, 160, 176]); s.set(face[0] - .4, face[1] - 4.4, look.trim); }
    if (look.headgear) drawHeadgear(s, look.headgear, face, look.skin, t);
    if (look.hat === 'topknot') s.disc(face[0] - 1.4, face[1] - 3.8, 1.2, look.hair);
    if (look.shield && look.shield !== true) drawShield(s, look, backHand); else if (look.shield) { s.disc(backHand[0] + 1.6, backHand[1], 3, [96, 108, 130], 4.2); s.disc(backHand[0] + 1.6, backHand[1], 1.1, look.trim); }
    const hand = reach(arm, look.sleeves || look.top); if (hold) tool(s, hold, hand[0], hand[1], holdAngle, t, look.metal);
    return {hand, foot, face, hip, neck};
}
export function tool(s, kind, x, y, a, t = 0, metal = STEEL) {
    const dir = (l, b = 0) => [x + Math.sin(a + b) * l, y + Math.cos(a + b) * l], pole = (l0, l1, c = WOOD, r = .5) => s.limb(...dir(l0), ...dir(l1), r, c, r, 2);
    if (kind === 'sword') { pole(-2, 1, DARKWOOD); s.limb(...dir(1.5, .9), ...dir(1.5, -.9), .5, [206, 172, 92], .5, 2); s.limb(...dir(2), ...dir(12), .8, metal, .5, 2); s.limb(...dir(3), ...dir(11), .4, metal === STEEL ? [238, 244, 250] : shade(metal, 1.24), .4, 2); }
    else if (kind === 'dagger') { pole(-1, 1, DARKWOOD); s.limb(...dir(1), ...dir(6), .6, metal, .4, 2); }
    else if (kind === 'spear') { pole(-8, 13); s.limb(...dir(13), ...dir(18), 1.1, metal, .3, 2); }
    else if (kind === 'axe') { pole(-3, 10); const [hx, hy] = dir(9); for (let i = -2; i <= 2; i++) s.limb(hx + Math.sin(a) * i, hy + Math.cos(a) * i, hx + Math.sin(a) * i * 1.5 + Math.cos(a) * -3.4, hy + Math.cos(a) * i * 1.5 + Math.sin(a) * 3.4, .5, metal, .5, 2); }
    else if (kind === 'hammer') { pole(-3, 9); const [hx, hy] = dir(9.6); s.limb(hx - Math.cos(a) * 3, hy + Math.sin(a) * 3, hx + Math.cos(a) * 3, hy - Math.sin(a) * 3, 1.5, metal === STEEL ? [138, 146, 160] : metal, 1.5, 2); }
    else if (kind === 'pick') { pole(-3, 10); const [hx, hy] = dir(10); for (let i = -6; i <= 6; i++) s.set(hx + Math.cos(a) * i - Math.sin(a) * i * i * .06, hy - Math.sin(a) * i - Math.cos(a) * i * i * .06, STEEL, 2); }
    else if (kind === 'shovel') { pole(-5, 8); const [hx, hy] = dir(10); s.disc(hx, hy, 1.8, [150, 158, 170], 2.4, 2); }
    else if (kind === 'hoe') { pole(-5, 11); const [hx, hy] = dir(11); s.limb(hx, hy, hx + Math.cos(a) * 3.4, hy - Math.sin(a) * 3.4, .7, STEEL, .7, 2); }
    else if (kind === 'staff') { pole(-9, 11, [138, 104, 68]); s.disc(...dir(-9.5), 1.1, [170, 130, 84], 1.1, 2); }
    else if (kind === 'rod') s.limb(x, y, ...dir(22), .5, [150, 112, 70], .4, 2);
    else if (kind === 'lantern') { s.limb(x, y, x, y + 2, .4, [60, 54, 54], .4, 2); s.rect(x - 1.4, y + 2, 4, 1, [60, 54, 54], 2); s.rect(x - 1.4, y + 3, 4, 3, [255, 214, 120], 3); s.rect(x - 1.4, y + 6, 4, 1, [60, 54, 54], 2); }
    else if (kind === 'book') { s.rect(x - 2, y - 3, 3, 4, [226, 216, 196], 2); s.rect(x + 1, y - 3, 3, 4, [206, 194, 172], 2); s.rect(x - 3, y + 1, 7, 1, [118, 52, 52], 2); }
    else if (kind === 'stone') { s.disc(x, y - 3, 4.6, [112, 112, 118], 3.6); }
    else if (kind === 'wand') s.limb(x, y, ...dir(7), .4, [130, 96, 66], .4, 2);
}

/** Every pose is a function of time, so nothing is stored and a paused stage is a still frame of it. */
export const POSES = {
    idle: t => ({up: Math.sin(t * 1.8) * .35 - .3, near: [.12, .04], far: [-.12, .02], arm: [.06 + Math.sin(t * 1.8) * .05, .22], back: [-.1 - Math.sin(t * 1.8) * .05, .24], head: Math.sin(t * .43) > .86 ? -.2 : 0, blink: t % 4.3 < .16}),
    walk: (t, speed = 7.5) => { const a = Math.sin(t * speed), b = Math.cos(t * speed); return {lean: .08, up: Math.abs(b) * 1.1 - .5, near: [a * .58, Math.max(0, -b) * .9], far: [-a * .58, Math.max(0, b) * .9], arm: [-a * .55, .4], back: [a * .55, .4]}; },
    run: t => { const a = Math.sin(t * 12), b = Math.cos(t * 12); return {lean: .3, up: Math.abs(b) * 2 - .4, near: [a * .95 + .15, Math.max(0, -b) * 1.5 + .2], far: [-a * .95 + .15, Math.max(0, b) * 1.5 + .2], arm: [-a * .9, 1.4], back: [a * .9, 1.4]}; },
    lift: t => { const u = clamp(.5 + Math.sin(t * 1.9) * .8), k = 1 - u; return {up: -k * 3.4, lean: k * .12, near: [.5 * k + .14, k * 1.1], far: [-.2 - .3 * k, k * .6], arm: [mix(1.1, 2.95, u), mix(1.7, .1, u)], back: [mix(1.1, 2.95, u), mix(1.7, .1, u)], hold: 'stone', holdAngle: 0}; },
    balance: t => { const w = Math.sin(t * 2.1) * .13 + Math.sin(t * 5.3) * .05; return {lean: w, up: 0, near: [w * .4, 0], far: [.5 - w, 1.7], arm: [1.5 + w * 2.4, .1], back: [-1.5 + w * 2.4, -.1]}; },
    brace: t => ({lean: .24 + Math.sin(t * 9) * .012, up: -1.2, near: [.62, .3], far: [-.5, .1], arm: [.8, 1.6], back: [.6, 1.5], blink: true}),
    swing: (t, hold, speed = 4.2) => { const c = (t * speed / Math.PI / 2) % 1, u = c < .55 ? c / .55 : c < .68 ? 1 - (c - .55) / .13 : 0, e = u * u; return {lean: mix(.36, -.14, e), up: -.8, near: [.42, .2], far: [-.4, .06], arm: [mix(.95, 2.75, e), mix(.25, .6, e)], back: [mix(.85, 2.5, e), mix(.35, .7, e)], hold, holdAngle: mix(1.25, 3.7, e), strike: c >= .64 && c < .76}; },
    dig: (t, hold = 'shovel') => { const u = .5 + .5 * Math.sin(t * 2.8); return {lean: .3 + u * .22, up: -1.4, near: [.5, .4], far: [-.3, .1], arm: [mix(.5, 1.2, u), .5], back: [mix(.2, .9, u), .5], hold, holdAngle: mix(.5, 1.1, u), strike: u < .04}; },
    pick_low: t => { const u = .5 + .5 * Math.sin(t * 2.2); return {lean: .85, up: -4.2, near: [1.15, 2], far: [.2, 1.5], arm: [mix(.35, .9, u), .2], back: [.2, .3], head: -.3}; },
    sit: t => ({up: -7, near: [1.45, 1.5], far: [1.25, 1.7], arm: [.5, .9], back: [.3, .9], lean: -.04 + Math.sin(t * 1.4) * .02, sit: true}),
    meditate: t => ({up: -7.2 + Math.sin(t * 1.1) * .6, near: [1.5, 2.6], far: [1.2, 2.9], arm: [.42, 1.05], back: [.2, 1.05], lean: 0, blink: true, sit: true}),
    fish: t => ({up: -6.6, near: [1.4, 1.1], far: [1.2, 1.3], arm: [.95, .4], back: [.7, .7], lean: -.05, hold: 'rod', holdAngle: 1.95 + Math.sin(t * .9) * .03, sit: true}),
    read: t => ({...POSES.sit(t), arm: [.7, 1.1], back: [.7, 1.05], hold: 'book', head: .22}),
    climb: t => { const a = Math.sin(t * 3.2); return {lean: .1, up: 0, near: [.7 + a * .4, 1.3 + a * .5], far: [.7 - a * .4, 1.3 - a * .5], arm: [2.6 + a * .4, .2], back: [2.6 - a * .4, .2]}; },
    guard: (t, hold = null) => ({lean: .1, up: -1 + Math.sin(t * 3.4) * .5, near: [.42, .28], far: [-.42, .12], arm: hold ? [.7, .9] : [.9, 1.5], back: [.55, 1.6], hold, holdAngle: hold === 'spear' ? 1.75 : 2.2}),
    strike: (u, hold = null) => { const back = u < .3 ? u / .3 : 0, go = u < .3 ? 0 : clamp((u - .3) / .22), ease = 1 - (1 - go) ** 2; return {lean: mix(-.16, .42, ease), up: -1.2, near: [mix(.2, .85, ease), .3], far: [mix(-.3, -.75, ease), .05], arm: hold ? [mix(2.7, .85, ease), mix(.6, .1, ease)] : [mix(.2, 1.5, ease), mix(1.7, .05, ease)], back: [.3, 1.4], hold, holdAngle: hold === 'spear' ? 1.6 : mix(3.7, 1.1, ease)}; },
    hurt: u => ({lean: -.4 * (1 - u), up: -.6, near: [.1, .4], far: [-.45, 0], arm: [-.4, .7], back: [-.7, .6], head: -.3, blink: true}),
};

// ------------------------------------------------------------------ beasts
const Q = (o) => ({kind: 'beast', len: 13, tall: 7, thick: 3, chest: 1.1, head: 2.8, snout: 2.6, neck: .5, ears: 'point', tail: 'bush', coat: [128, 122, 124], belly: [176, 168, 160], eye: [240, 196, 90], ...o});
export const BEASTS = {
    rat: Q({len: 11, tall: 4, thick: 2.8, head: 2.3, snout: 2.4, neck: .1, ears: 'round', tail: 'rat', coat: [116, 96, 92], belly: [156, 130, 122], eye: [236, 92, 74]}),
    wolf: Q({}), direwolf: Q({len: 18, tall: 10, thick: 4.2, head: 3.6, snout: 3.6, coat: [84, 84, 98], belly: [138, 136, 146], eye: [150, 220, 255], mane: true}),
    boar: Q({len: 15, tall: 6, thick: 4.6, head: 3.4, snout: 3, neck: -.1, ears: 'point', tail: 'curl', coat: [104, 74, 58], belly: [134, 100, 78], tusk: true, mane: true, eye: [30, 24, 24]}),
    goat: Q({len: 11, tall: 8, thick: 3, head: 2.3, snout: 2, neck: .9, ears: 'down', tail: 'stub', horn: 'curl', coat: [206, 200, 188], belly: [236, 230, 218], beard: true, eye: [60, 50, 40]}),
    bear: Q({len: 17, tall: 8, thick: 5.8, head: 4.6, snout: 3, neck: .34, ears: 'round', tail: 'stub', coat: [92, 64, 50], belly: [118, 86, 66], eye: [30, 22, 22]}),
    owlbear: Q({len: 18, tall: 10, thick: 6.2, head: 5.4, snout: 1, neck: .6, ears: 'tuft', tail: 'stub', coat: [122, 98, 78], belly: [186, 162, 130], eye: [255, 206, 80], beak: true}),
    unicorn: Q({len: 17, tall: 12, thick: 3.8, head: 3, snout: 3.6, neck: 1.1, ears: 'point', tail: 'horse', horn: 'spire', coat: [232, 232, 240], belly: [248, 248, 252], mane: true, maneColor: [176, 156, 214], eye: [90, 80, 140]}),
    hare: Q({len: 9, tall: 4, thick: 3, head: 2.4, snout: 1.2, neck: .5, ears: 'long', tail: 'stub', horn: 'spire', coat: [206, 176, 122], belly: [236, 216, 176], hop: true, eye: [60, 30, 30]}),
    squirrel: Q({len: 13, tall: 6, thick: 3.8, head: 3.4, snout: 1.6, neck: .4, ears: 'tuft', tail: 'plume', coat: [148, 88, 54], belly: [214, 176, 130], eye: [30, 22, 22]}),
    cat: Q({len: 18, tall: 9, thick: 4, head: 4, snout: 1.6, neck: .4, ears: 'point', tail: 'whip', coat: [96, 76, 122], belly: [150, 126, 170], eye: [180, 255, 140], spots: true}),
    lizard: Q({len: 20, tall: 4, thick: 4, head: 3.8, snout: 3.6, neck: .2, ears: 'crest', tail: 'thick', coat: [78, 112, 82], belly: [158, 172, 110], eye: [255, 214, 70], spots: true}),
    bull: Q({len: 20, tall: 9, thick: 6.4, head: 4.2, snout: 3, neck: -.5, ears: 'down', tail: 'horse', horn: 'bull', coat: [70, 66, 78], belly: [96, 90, 102], eye: [255, 110, 90], mane: true}),
    warthog: Q({len: 16, tall: 7, thick: 5, head: 4, snout: 3.8, neck: -.1, tail: 'curl', coat: [120, 92, 80], belly: [150, 120, 104], tusk: true, mane: true, eye: [30, 24, 24]}),
    frog: {kind: 'frog', size: 5, coat: [92, 142, 74], belly: [206, 208, 138], eye: [250, 206, 90]},
    ant: {kind: 'ant', size: 1, coat: [150, 56, 42], eye: [30, 18, 18]}, antqueen: {kind: 'ant', size: 2.3, coat: [142, 44, 46], eye: [255, 200, 90], queen: true},
    dragonfly: {kind: 'fly', size: 1, coat: [58, 142, 158], eye: [230, 90, 70]}, dragonflyqueen: {kind: 'fly', size: 1.8, coat: [104, 84, 176], eye: [255, 170, 70]},
    snake: {kind: 'snake', coat: [92, 118, 66], belly: [206, 196, 130], eye: [255, 206, 70]}, turtle: {kind: 'turtle', coat: [74, 92, 58], shell: [96, 78, 54], eye: [240, 190, 70]},
    crab: {kind: 'crab', size: 1, coat: [176, 104, 72], eye: [30, 22, 22]}, wall: {kind: 'wall'}, unknown: {kind: 'unknown'},
};
export function beast(s, b, {gait = 0, bite = 0, t = 0, down = false} = {}) {
    if (b.kind === 'beast') {
        const L = b.len, T = b.tall, hop = b.hop && gait ? Math.abs(Math.sin(gait)) * 3 : 0, lunge = bite * 3, y0 = -T - b.thick * .5 - hop - Math.abs(Math.sin(gait)) * (gait ? .8 : 0) + Math.sin(t * 2.2) * .3, back = [-L / 2 + lunge * .3, y0], front = [L / 2 + lunge, y0 - .6 + bite], dark = shade(b.coat, .7);
        const leg = (x, y, ph, c) => { const a = gait ? Math.sin(gait + ph) * .65 : 0, k = joint(x, y, a + .12, (T + b.thick * .4) * .52), f = joint(...k, a * .5 - .16, -k[1] - .5 - (gait ? Math.max(0, Math.cos(gait + ph)) * 1.6 : 0)); s.limb(x, y, ...k, Math.max(.9, b.thick * .34), c); s.limb(...k, ...f, Math.max(.7, b.thick * .22), c); s.set(f[0] + 1, f[1], shade(c, .7)); };
        leg(back[0] + 1.5, back[1] + 1, 2.4, dark); leg(front[0] - .6, front[1] + 1, .6, dark);
        const tail = {rat: [10, .5, [186, 136, 128]], bush: [7, 1.4, b.coat], stub: [2, 1.2, b.coat], curl: [3, .5, b.coat], horse: [8, 1.3, b.maneColor || dark], plume: [11, 2.6, b.coat], whip: [11, .8, b.coat], thick: [12, 2, b.coat]}[b.tail], [n, r, tc] = tail;
        for (let i = 0; i < n; i++) { const u = i / n, sw = Math.sin(t * 3 + i * .45) * u * 1.6; let tx = back[0] - b.thick * .5 - i * .95, ty = back[1] + i * (b.tail === 'bush' ? .55 : b.tail === 'horse' ? .95 : .3) + sw; if (b.tail === 'plume') { tx = back[0] - b.thick * .6 - Math.sin(u * 3) * 4.4; ty = back[1] - i * 1.15 + sw * .5; } if (b.tail === 'curl') ty = back[1] - 1 - Math.sin(i) * 1.2; if (b.tail === 'whip') ty = back[1] - Math.sin(u * 2.4) * 5 + sw; if (b.tail === 'horse') tx = back[0] - b.thick * .4 - Math.sin(u * 2) * 2.4; s.disc(tx, ty, Math.max(.5, b.tail === 'plume' ? r * (.6 + u * .5) : r * (1 - u * .55)), tc); }
        s.limb(...back, ...front, b.thick * .92, b.coat, b.thick * b.chest); s.limb(back[0] + 1, back[1] + b.thick * .62, front[0] - 1, front[1] + b.thick * .7, b.thick * .34, b.belly);
        if (b.spots) for (let i = 0; i < 6; i++) s.disc(back[0] + i * L / 6, back[1] - 1.4 + (i % 2) * 2, .8, shade(b.coat, .68));
        const hx = front[0] + b.thick * .7 + b.head * .5 + Math.cos(b.neck) * 1.4 + bite * 2, hy = front[1] - Math.sin(b.neck) * b.head * 2 - (b.neck > .7 ? 2.4 : 0) + bite * 1.5;
        s.limb(front[0], front[1] - .5, hx - .6, hy, b.thick * .74, b.coat, b.head * .8); if (b.mane) for (let i = 0; i < 9; i++) s.disc(mix(back[0] + L * .35, hx - b.head * .4, i / 8), mix(back[1] - b.thick, hy - b.head, i / 8) + .2, 1, b.maneColor || shade(b.coat, .56));
        leg(back[0] + .2, back[1] + 1, 0, b.coat); leg(front[0] - 1.6, front[1] + 1, 3.1, b.coat);
        s.disc(hx, hy, b.head, b.coat, b.head * .9); if (b.beak) { s.disc(hx + b.head * .4, hy, b.head * .72, b.belly, b.head * .7); s.limb(hx + b.head * .9, hy + .4, hx + b.head * 1.25, hy + 2, 1, [226, 166, 74], .4); }
        else { s.limb(hx + b.head * .5, hy + b.head * .25 - bite * .6, hx + b.head * .5 + b.snout, hy + b.head * .4 - bite * .8, b.head * .48, mixColor(b.coat, b.belly, .35), b.head * .36); s.set(hx + b.head * .5 + b.snout + .6, hy + b.head * .2 - bite * .8, [30, 22, 26], 2); if (bite > .2) { s.limb(hx + b.head * .4, hy + b.head * .75, hx + b.head * .4 + b.snout * .8, hy + b.head * .75 + bite * 2, .7, shade(b.coat, .8), .5); s.set(hx + b.head * .5 + b.snout * .7, hy + b.head * .62, [250, 246, 236], 2); } }
        if (b.tusk) { s.limb(hx + b.snout, hy + b.head * .7, hx + b.snout + 1.6, hy - .4, .5, [240, 230, 206], .4, 2); } if (b.beard) s.limb(hx + 1.4, hy + b.head, hx + 1, hy + b.head + 2.6, .7, b.belly);
        const E = b.head; if (b.ears === 'round') { s.disc(hx - E * .6, hy - E * .9, Math.max(1, E * .42), shade(b.coat, .84)); s.disc(hx + E * .1, hy - E, Math.max(1, E * .42), b.coat); } if (b.ears === 'point' || b.ears === 'tuft') { s.limb(hx - E * .6, hy - E * .7, hx - E * .9, hy - E * 1.7, .9, shade(b.coat, .8), .4); s.limb(hx + E * .1, hy - E * .8, hx, hy - E * 1.8, .9, b.coat, .4); } if (b.ears === 'long') { s.limb(hx - 1, hy - E, hx - 2.4, hy - E * 2.8, .9, shade(b.coat, .84)); s.limb(hx, hy - E, hx - .6, hy - E * 2.9, .9, b.coat); } if (b.ears === 'down') s.limb(hx - E * .4, hy - E * .4, hx - E, hy + E * .3, .8, shade(b.coat, .76)); if (b.ears === 'crest') for (let i = 0; i < 5; i++) s.limb(hx - i * 2.2, hy - E * .7 + i * .4, hx - i * 2.2 - 1, hy - E * 1.5 + i * .5, .6, [196, 92, 66], .4);
        if (b.horn === 'spire') s.limb(hx + E * .4, hy - E * .8, hx + E * 1.3, hy - E * .8 - 6, .7, [250, 232, 180], .3, 3); if (b.horn === 'curl') for (let i = 0; i < 8; i++) s.set(hx - .4 - Math.sin(i / 2.4) * 3, hy - E - 1.6 + (1 - Math.cos(i / 2.4)) * 1.7, [126, 108, 88], 2); if (b.horn === 'bull') for (const d of [-1, 1]) s.limb(hx + d * 1.4 - 1, hy - E * .8, hx + d * 4, hy - E - 2.6, .8, [226, 216, 196], .4, 2);
        s.set(hx + E * .42, hy - E * .22, b.eye, 3); return;
    }
    if (b.kind === 'frog') { const h = gait ? Math.abs(Math.sin(gait * .5)) * 6 : 0, r = b.size; s.disc(-1, -r * .8 - h, r, b.coat, r * .76); s.disc(1.6, -r * .55 - h, r * .8, b.belly, r * .5); s.limb(-r * .8, -2 - h * .7, -r * 1.5, 0 - h * .3, 1.3, shade(b.coat, .8)); s.limb(-r * 1.5, -h * .3, -r * .4, 0, .8, shade(b.coat, .8)); s.limb(r * .4, -2 - h, r * .7 + bite * 2, 0, .9, b.coat); s.disc(r * .5, -r * 1.5 - h, 1.6, b.coat); s.set(r * .5 + .6, -r * 1.6 - h, b.eye, 3); if (bite > .2) s.limb(r, -r * .9, r + bite * 9, -r * .8, .5, [226, 96, 110], .8, 2); return; }
    if (b.kind === 'ant') { const k = b.size, n = b.queen ? 1 : 5; for (let q = 0; q < n; q++) { const ox = n > 1 ? [-9, -3, 5, 10, 0][q] : 0, oy = n > 1 ? [-1, 1, 0, -3, -5][q] : 0, w = t * 14 + q * 2; for (let i = -1; i <= 1; i++) for (const d of [0, 1]) { const st = Math.sin(w + i * 2 + d * 3) * .9 * (gait || n > 1 ? 1 : .3); s.limb(ox + i * k, oy - 2.6 * k, ox + i * 2.1 * k + st, oy - 3.4 * k + d * .4, .4 * k, shade(b.coat, .6), .4); s.limb(ox + i * 2.1 * k + st, oy - 3.4 * k, ox + i * 2.7 * k + st, oy, .4, shade(b.coat, .6), .4); } s.disc(ox - 3 * k, oy - 2.8 * k, (b.queen ? 3 : 1.9) * k, b.coat, (b.queen ? 2.2 : 1.5) * k); if (b.queen) for (let i = 0; i < 3; i++) s.limb(ox - (3.4 + i * 1.3) * k, oy - 4.6 * k, ox - (3.4 + i * 1.3) * k, oy - 1.2 * k, .5, shade(b.coat, .66)); s.disc(ox, oy - 2.8 * k, 1.2 * k, shade(b.coat, .88)); s.disc(ox + 2.4 * k + bite * 2, oy - 3 * k, 1.4 * k, b.coat); s.limb(ox + 3 * k + bite * 2, oy - 3.8 * k, ox + 4.8 * k + bite * 2, oy - 5.6 * k, .4, shade(b.coat, .7)); s.limb(ox + 3.4 * k + bite * 2, oy - 2.4 * k, ox + 4.8 * k + bite * 2, oy - 2 * k, .5 * k, shade(b.coat, .6), .3); s.set(ox + 2.9 * k + bite * 2, oy - 3.4 * k, b.eye, 3); } return; }
    if (b.kind === 'fly') { const k = b.size, y = -13 * k + Math.sin(t * 4) * 1.5 + bite * 6, w = Math.floor(t * 12) % 2 ? 1 : .35; for (const [dx, l] of [[-1, 9], [1.6, 8]]) for (const d of [1, .7]) s.limb(dx * k, y - 1, dx * k - 3 * d, y - l * k * w * d, 1.2 * k * .7, [196, 224, 236], .8, 2); for (let i = 0; i < 9 * k; i++) s.disc(-i * 1.1 - 1, y + i * .16, Math.max(.7, 1.1 * k * (1 - i / 16)), i % 3 === 2 ? shade(b.coat, .6) : b.coat); s.disc(1, y, 1.9 * k, b.coat); s.disc(3 * k, y, 1.5 * k, shade(b.coat, 1.1)); s.disc(3.6 * k, y - .4, .9 * k, b.eye, .9 * k, 3); return; }
    if (b.kind === 'snake') { const n = 34, at = i => { const u = i / n; return [-17 + u * 25 + (u > .72 ? (u - .72) * 6 : 0) + bite * u * 5, u > .72 ? -3 - (u - .72) * 38 : -2.4 - Math.sin(u * 13 + t * 2 + gait) * 1.5]; }; for (let i = 0; i <= n; i++) { const [x, y] = at(i), r = .8 + Math.sin(Math.min(1, i / n * 1.25) * Math.PI) * 2.1; s.disc(x, y, r + .4, i % 6 < 2 ? shade(b.coat, .62) : b.coat); if (i > n * .7) s.set(x + r, y + .6, b.belly, 2); } const [hx, hy] = at(n); s.limb(hx, hy, hx + 4, hy + 1 + bite * 2, 2.4, b.coat, 1.5); s.set(hx + 2, hy - 1, b.eye, 3); if (Math.sin(t * 5) > .3 || bite > .2) { s.set(hx + 7, hy + 2, [226, 70, 82], 2); s.set(hx + 8, hy + 1, [226, 70, 82], 2); s.set(hx + 8, hy + 3, [226, 70, 82], 2); } return; }
    if (b.kind === 'turtle') { const step = Math.sin(gait) * 1.4; for (const [x, d] of [[-6, 1], [5, -1]]) s.limb(x, -3, x + step * d, 0, 1.7, shade(b.coat, .84)); s.limb(-9, -3, -13, -1.4, 1, b.coat, .4); s.limb(6, -5, 10 + bite * 5, -6 + bite, 1.8, b.coat, 2.4); s.disc(11 + bite * 5, -6.4 + bite, 2.8, b.coat, 2.2); s.set(12 + bite * 5, -7 + bite, b.eye, 3); s.limb(12.6 + bite * 5, -5.4 + bite, 14.4 + bite * 5, -5 + bite, .8, [198, 176, 112], .4); s.disc(-1, -6, 9.4, b.shell, 5); for (let i = 0; i < 4; i++) { s.limb(-7 + i * 4, -9.6 + Math.abs(i - 1.5) * 1.1, -7.4 + i * 4, -4, .5, shade(b.shell, .62), .4); s.set(-6 + i * 4, -11.4 + Math.abs(i - 1.5) * 1.3, shade(b.shell, 1.5), 2); } s.limb(-10, -3, 8, -3, .8, shade(b.shell, 1.35)); return; }
    if (b.kind === 'crab') { s.disc(0, -4, 6, b.coat, 3.4); for (let i = 0; i < 6; i++) { const d = i < 3 ? -1 : 1, j = i % 3; s.limb(d * (3 + j), -3, d * (6 + j * 1.6), 0, .6, shade(b.coat, .7)); } for (const d of [-1, 1]) { s.limb(d * 5, -5, d * 8.4 + bite * 2, -8, 1, b.coat); s.disc(d * 8.8 + bite * 2, -9.4, 2, b.coat); s.set(d * 1.6, -8, b.eye, 2); } return; }
    if (b.kind === 'wall') { s.rect(-10, -30, 20, 30, [108, 106, 112]); for (let r = 0; r < 6; r++) { s.rect(-10, -30 + r * 5, 20, 1, [74, 72, 82]); for (let c = 0; c < 3; c++) s.rect(-10 + c * 8 + (r % 2) * 4, -30 + r * 5, 1, 5, [74, 72, 82]); } if (bite > .2) for (let i = 0; i < 6; i++) s.set(-10 + i * 4, -4 - i * 3, [180, 178, 184], 2); return; }
    // Something not yet recognised: a shape with eyes, and nothing it has not earned.
    const r = 7 + Math.sin(t * 1.6) * .5; for (let i = 0; i < 7; i++) s.disc(-6 + i * 2 + Math.sin(t * 2 + i) * .6, -5 - Math.sin(i / 6 * Math.PI) * r + bite, 4, [34, 30, 46]); s.set(3 + bite * 3, -9, [236, 226, 190], 3); s.set(6 + bite * 3, -9, [236, 226, 190], 3);
}
/** Pure: which figure stands for a named opponent. */
// Shapes and sizes that come with "Other worlds in view". Off, a name is drawn as it always was.
const OWN_SHAPES = [[/alligator|crocodile/, 'lizard'], [/snake|serpent|viper/, 'snake'], [/turtle|tortoise/, 'turtle']];
export function creatureOf(name = '', own = false) {
    const n = String(name).toLowerCase(), size = /elite|guardian|matriarch|grand|queen|hunter/.test(n) || own && /giant/.test(n) ? 1.22 : /starving|young/.test(n) ? .86 : 1;
    const table = [[/wolf rat|wall rat|\brat\b/, 'rat'], [/direwolf/, 'direwolf'], [/wolf|hound|dog/, 'wolf'], [/warthog/, 'warthog'], [/boar|pig/, 'boar'], [/goat|ram|sheep/, 'goat'], [/owlbear/, 'owlbear'], [/bear/, 'bear'], [/frog|toad/, 'frog'], [/ant queen|queen ant/, 'antqueen'], [/\bants?\b/, 'ant'], [/dragonfly queen/, 'dragonflyqueen'], [/dragonfly/, 'dragonfly'], [/squirrel/, 'squirrel'], [/bandersnatch|panther|lynx/, 'cat'], [/basilisk|lizard|drake/, 'lizard'], [/catoblepas|bull|ox/, 'bull'], [/unicorn|horse/, 'unicorn'], [/almiraj|hare|rabbit/, 'hare'], [/crab/, 'crab'], [/wall/, 'wall']];
    const find = rows => rows.find(([re]) => re.test(n)), hit = find(table) || own && find(OWN_SHAPES); if (hit) return {beast: hit[1], size, starving: /starving/.test(n)};
    if (own && /skeleton|skeletal/.test(n)) return {person: 'skeleton', weapon: /guard/.test(n) ? 'sword' : 'dagger', size};
    if (/guard.*(quick|scout)/.test(n)) return {person: 'scout', weapon: 'spear', size}; if (/guard|soldier|knight/.test(n)) return {person: 'guard', weapon: 'sword', size};
    if (/thug|bandit|man|woman|cultist|robber|mercenary|fighter|hunter|person/.test(n)) return {person: 'thug', weapon: 'dagger', size}; return {beast: 'unknown', size};
}
