// What the hero has on, as the picture draws it. It reads the names the game records for each worn piece (live_stage.js gearBy) and
// turns them into colours and cuts for the figure in actors.js. A piece with no entry here changes nothing: no guess is drawn.
import {shade} from './pixels.js';

// The material a piece's name opens with, longest first, so "Black iron" is found before "Black".
const MATERIAL = Object.entries({
    'Turtle shellplate': [138, 110, 62], 'Cheap leather': [160, 116, 74], 'Goat leather': [206, 162, 108], 'Wolf leather': [134, 138, 154], 'Boar leather': [122, 76, 56], 'Bear leather': [98, 64, 48],
    'White iron': [208, 214, 226], 'Black iron': [78, 80, 96], 'Cheap iron': [140, 128, 122], Turtleshell: [138, 110, 62], Gryphonfeather: [214, 176, 104], Alligator: [82, 108, 66], Batrachian: [84, 142, 96], Snakeskin: [140, 150, 78],
    Leather: [126, 82, 52], Wool: [216, 208, 192], Linen: [226, 214, 178], Silk: [206, 196, 226], Iron: [142, 148, 160], Steel: [172, 188, 208], White: [238, 240, 246], Black: [48, 48, 60]
}).sort((a, b) => b[0].length - a[0].length);
const PELT = {'Rat pelt cape': [128, 112, 100], 'Wolf pelt cape': [168, 166, 170], 'Boar hide cape': [122, 76, 56], 'Goat hide cape': [202, 186, 158], 'Bear hide cape': [78, 54, 44], 'Batrachian cape': [84, 142, 96], 'Gryphonfeather cape': [214, 176, 104]};
const TIMBER = {'Wooden training': [176, 138, 92], 'Cheap wooden': [150, 112, 74], 'Simple wooden': [150, 112, 74], 'Crude wooden': [150, 112, 74], Wooden: [136, 96, 62], 'Ash wood': [196, 170, 128], Hickory: [122, 78, 50], 'Alchemical wood': [96, 122, 110]};
const colourOf = name => MATERIAL.find(([m]) => name.startsWith(m + ' '))?.[1] || null;
/** How an outer piece is built. A plain garment has no build of its own. */
const buildOf = name => /chainmail/.test(name) ? 'mail' : /^Gryphonfeather/.test(name) ? 'feather' : /^(Turtle|Alligator)/.test(name) ? 'scale' : /\bplate\b/.test(name) ? 'plate' : /leather (chestplate|helmet|greaves|glove|shoe)/.test(name) ? 'hide' : null;

const SLOTS = {
    head(name) {
        const c = colourOf(name), build = buildOf(name);
        if (name === 'Sun hat') return {headgear: {kind: 'sun', c: [226, 196, 122]}};
        return c && {headgear: {kind: build || (/bandanna$/.test(name) ? 'bandanna' : /^Wool/.test(name) ? 'knit' : /hat$/.test(name) ? 'brim' : null), c}};
    },
    torso(name) {
        const c = colourOf(name), build = buildOf(name); if (!c) return null;
        // A vest leaves the shirt sleeves bare; a shirt and an armour cover the arms.
        return {top: c, trim: shade(c, build ? .55 : .6), ...(build ? {build, sleeves: shade(c, .9), skirt: 3} : /shirt$/.test(name) ? {sleeves: c, build: 'cloth', skirt: 2} : {build: 'vest', skirt: 2})};
    },
    legs(name) { const c = colourOf(name); return c && {legs: c, ...(buildOf(name) ? {knees: shade(c, c[0] > 130 ? .74 : 1.5)} : {})}; },
    arms(name) { const c = /^(Spiked m|M)etal gauntlets$/.test(name) ? [150, 158, 172] : colourOf(name); return c && {gloves: c, cuffs: true}; },
    feet(name) { const c = name === 'Work shoes' ? [146, 104, 74] : colourOf(name); return c && {boots: shade(c, .9), shafts: true}; },
    cape(name) { return PELT[name] && {cape: PELT[name], fur: /pelt|hide/.test(name)}; },
    amulet(name) { return /^(Wool|Silk) scarf$/.test(name) ? {scarf: colourOf(name)} : null; },
    'off-hand'(name) { const c = colourOf(name) || Object.entries(TIMBER).find(([m]) => name.startsWith(m + ' '))?.[1]; return c && / shield( base)?$/.test(name) && {shield: c}; },
    weapon(name) { const c = colourOf(name); return c && {metal: c}; }
};
/** Pure: what one worn piece adds to the figure, or null when there is no drawing for it. */
export const pieceLook = (slot, name) => { const look = SLOTS[slot]?.(name || ''); return look && (!look.headgear || look.headgear.kind) ? look : null; };
/** Pure: the figure with everything it has on. The red scarf belongs to the plain figure: dressed, a scarf shows when one is worn. */
export function dressed(look, gear) {
    const out = {...look, scarf: null}; for (const [slot, name] of Object.entries(gear || {})) Object.assign(out, pieceLook(slot, name)); return out;
}

/** Over the body: the links, plates, scales or studs of an outer piece, and the lacing of a vest. */
export function drawBuild(s, {build, top}, hip, neck) {
    const at = (u, side) => [hip[0] + (neck[0] - hip[0]) * u + side, hip[1] + (neck[1] + 1 - hip[1]) * u], dot = (u, side, c) => s.set(...at(u, side), c, 2), light = shade(top, 1.34), dark = shade(top, .6);
    if (build === 'mail') for (let r = 0; r < 8; r++) for (let i = -2; i <= 2; i++) { if ((r + i) % 2 === 0) dot(r / 7, i, r % 2 ? light : dark); }
    if (build === 'plate') { for (let r = 2; r < 8; r++) dot(r / 7, 1, light); for (let i = -2; i <= 2; i++) dot(.3, i, dark); s.disc(...at(.98, -.4), 2.1, light, 1.5); }
    if (build === 'scale') for (let r = 0; r < 7; r += 2) for (let i = -2; i <= 2; i++) dot(r / 7, i + (r % 4 ? .5 : 0), i % 2 ? dark : light);
    if (build === 'hide') { s.disc(...at(1, -.6), 2.2, shade(top, 1.24), 1.3); for (const u of [.2, .5, .75]) dot(u, .8, dark); for (let i = -2; i <= 2; i++) dot(.12, i, dark); }
    if (build === 'feather') for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i += 2) { dot(r / 4 + .1, i + r % 2, light); dot(r / 4, i + r % 2, dark); }
    if (build === 'vest') { for (let r = 1; r < 7; r++) dot(r / 7, 1.4, dark); for (let i = -2; i <= 2; i++) dot(.16, i, dark); }
    if (build === 'cloth') { for (const u of [.42, .6, .78]) dot(u, 1.4, dark); s.disc(...at(1, .6), 1.4, light, .8); }
}
/** Hanging from the shoulders behind the figure. */
export function drawCape(s, {cape, fur}, neck, t, k) {
    for (let i = 0; i < 14 * k; i++) { const sw = Math.sin(t * 2 - i * .35) * .35 * i / 8, x = neck[0] - 1 - i * .2 + sw; s.limb(x - .9 - i * .1, neck[1] + 1 + i, x + 1.6, neck[1] + 1 + i, .8, fur && i > 12 * k ? shade(cape, 1.3) : shade(cape, i % 5 === 4 ? .84 : 1)); }
}
export function drawCollar(s, {cape, fur}, neck, hip) {
    for (let i = 0; i < 9; i++) s.set(neck[0] - 2.8 + (hip[0] - neck[0]) * i / 8, neck[1] + 2 + i, shade(cape, .42), 2); // a dark fold, so a grey cape is not lost on grey armour
    s.limb(neck[0] - 2.2, neck[1] + .8, neck[0] + 1.4, neck[1] + 1.2, fur ? 1.2 : .8, shade(cape, fur ? 1.3 : .8));
}
/** A shield on the near side of the arm: a dark rim, its own face and a boss, so it stands clear of the coat behind it. */
export function drawShield(s, {shield}, [x, y]) {
    x += 2.8; y -= 2.6; s.disc(x, y, 3.7, shade(shield, .34), 5, 2); s.disc(x, y, 2.5, shield, 3.9, 2); s.limb(x - 1.4, y - 2.6, x - .2, y - 3, .5, shade(shield, 1.3), .5, 2); s.disc(x + .2, y, 1, shade(shield, .55), 1, 2); s.set(x, y - .4, [236, 214, 150], 2);
}
/** On the head, over the hair. Each kind has its own outline, so it can be told apart when the figure is twenty pixels tall. */
export function drawHeadgear(s, {kind, c}, [x, y], skin, t) {
    const dark = shade(c, .62), light = shade(c, 1.28), eye = () => { s.rect(x + .4, y - .8, 2, 2.6, skin); s.set(x + 1.6, y - .1, [30, 24, 30], 2); };
    if (kind === 'brim') { s.disc(x - .4, y - 3.4, 2.5, c, 1.9); s.rect(x - 4.4, y - 2.4, 9, 1, c); s.rect(x - 2.6, y - 3.2, 5, 1, dark, 2); }
    if (kind === 'sun') { s.disc(x - .4, y - 3.2, 2.4, c, 1.6); s.limb(x - 6, y - 1.6, x - 2, y - 2.4, .7, c); s.limb(x - 2, y - 2.4, x + 6, y - 1.8, .7, c); s.rect(x - 2.6, y - 3.2, 5, 1, [166, 74, 62], 2); }
    if (kind === 'knit') { s.disc(x - .4, y - 2.6, 3, c, 2.2); s.rect(x - 3.2, y - 1.8, 6.6, 1, light, 2); s.disc(x - .8, y - 5.2, 1.2, light); }
    if (kind === 'bandanna') { s.disc(x - .6, y - 2.6, 2.8, c, 1.4); s.limb(x - 3, y - 1, x - 5.4, y + .6 + Math.sin(t * 2.6) * .5, .7, dark); s.limb(x - 3, y - 1.2, x - 5.8, y - 1, .6, c); }
    if (kind === 'mail') { s.disc(x - .5, y - .4, 3.4, c, 3.4); s.limb(x - 2.4, y + 2.8, x + 1.4, y + 3.2, 1, c); for (let j = -3; j < 4; j++) for (let i = -3; i < 2; i++) if ((i + j) % 2 === 0) s.set(x + i - .4, y + j, j % 2 ? light : dark, s.on[Math.round(y + j + s.oy) * s.w + Math.round(x + i - .4 + s.ox)] ? 2 : 0); eye(); }
    if (kind === 'plate') { s.disc(x - .3, y - .8, 3.4, c, 3.2); s.rect(x + .2, y - .4, 3, 1, [26, 24, 32], 2); s.rect(x - 1, y - 4, 1, 3, light, 2); s.limb(x - 1.2, y - 4.6, x - 3.6, y - 5.4, .8, [176, 54, 52]); }
    if (kind === 'scale') { s.disc(x - .4, y - 1.8, 3.4, c, 2.6); for (let i = -2; i <= 2; i += 2) { s.set(x + i - .4, y - 3, light, 2); s.set(x + i + .4, y - 2, dark, 2); } s.rect(x - 3.4, y - .6, 2, 2.6, dark); }
    if (kind === 'hide') { s.disc(x - .5, y - 1.8, 3.2, c, 2.5); s.rect(x - 2.6, y - .4, 2, 3, c); s.limb(x - 1.6, y - 3.6, x - 2.2, y - 5.6, .8, dark, .5); s.limb(x + .8, y - 3.8, x + .8, y - 5.6, .8, dark, .5); }
    if (kind === 'feather') { s.disc(x - .5, y - 1.8, 3.1, c, 2.3); for (const [a, b] of [[-5, -4.6], [-4.2, -6.4]]) s.limb(x - 1.6, y - 2.6, x + a, y + b, .8, light, .4); }
}
