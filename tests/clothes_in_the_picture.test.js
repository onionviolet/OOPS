// "Clothes in the picture": the village hero wears what the game records as worn, and a piece with no drawing shows nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadNative} from './helpers/native_loader.mjs';
import {LOOKS, POSES, Sprite, person} from '../src/ui/stage/actors.js';
import {dressed, pieceLook} from '../src/ui/stage/clothes.js';
import {Scene, WORKS} from '../src/ui/stage/scene.js';
import {gearBy, stageState} from '../src/ui/live_stage.js';
import {FEEL_SETTINGS} from '../src/ui/feel_finish.js';

const {item_templates: items, Armor, locations} = await loadNative('export {item_templates, Armor} from "./src/items.js"; export {locations} from "./src/data/locations.js";');
const VISIBLE = ['head', 'torso', 'legs', 'arms', 'feet', 'cape', 'off-hand', 'weapon'];
// Worn, but with nothing to go on for a drawing: the text never says what they look like, or they are too small to see.
const UNDRAWN = ['Fists of Justice'];
const figure = (gear, pose = POSES.idle(1)) => { const s = new Sprite(); person(s, pose, dressed(LOOKS.hero, gear), 1); s.finish(); return s; };
const apart = (a, b) => { let n = 0; for (let i = 0; i < a.on.length; i++) if (!!a.on[i] !== !!b.on[i] || a.on[i] && [0, 1, 2].some(c => Math.abs(a.rgb[i * 3 + c] - b.rgb[i * 3 + c]) > 24)) n++; return n; };
const outline = s => [...s.on].map(v => v ? 1 : 0).join('');
const pieces = Object.values(items).filter(i => VISIBLE.includes(i.equip_slot)).map(i => ({slot: i.equip_slot, name: gearBy({x: i}).x}));
const outer = Object.values(items).filter(i => / exterior$/.test(i.component_type || '')).map(i => ({slot: {helmet: 'head', chestplate: 'torso', leg: 'legs', glove: 'arms', shoes: 'feet'}[i.component_type.split(' ')[0]], name: i.name}));

test('every hat, coat, glove, boot, cape, shield and weapon in the game changes the figure, or is listed as undrawn', () => {
    assert.ok(pieces.length > 100 && outer.length > 90); const missing = [...pieces, ...outer].filter(p => !pieceLook(p.slot, p.name)).map(p => p.name);
    assert.deepEqual([...new Set(missing)], UNDRAWN);
    const hands = {...POSES.idle(1), arm: [.1, .2], hold: 'sword', holdAngle: -.5}, plain = figure({});
    assert.ok(apart(figure({weapon: 'Black iron long blade'}, hands), figure({}, hands)) >= 4, 'a black blade is black');
    for (const {slot, name} of [...pieces, ...outer]) if (slot !== 'weapon' && !UNDRAWN.includes(name)) { const n = apart(figure({[slot]: name}), plain); assert.ok(n >= 6, `${name} moves only ${n} pixels`); }
});

test('hats keep their own outlines, so they are told apart by shape and not by colour alone', () => {
    const shapes = ['Leather hat', 'Sun hat', 'Wool hat', 'Linen bandanna', 'Wolf leather helmet armor', 'Iron chainmail helmet armor', 'Steel plate helmet armor', 'Turtleshell helmet armor', 'Gryphonfeather helmet armor'].map(head => outline(figure({head})));
    assert.equal(new Set(shapes).size, shapes.length);
});

test('a crafted armour shows its outer part, whatever is under it, and an unknown piece changes nothing', () => {
    const made = new Armor({components: {internal: 'Wool shirt', external: 'Black iron plate vest'}, quality: 100});
    assert.deepEqual(gearBy({torso: made, head: null, ring: undefined}), {torso: 'Black iron plate vest'});
    assert.deepEqual(gearBy({weapon: items['Black iron sword']}), {weapon: 'Black iron long blade'});
    assert.deepEqual(dressed(LOOKS.hero, {torso: 'Moonsilk robe', head: 'Crown of Ages', ring: 'Snake fang ring', artifact: 'Wolf trophy'}), {...LOOKS.hero, scarf: null});
});

const sky = {hour: 12, season: 'Summer', weather: 'Dry'}, outfit = {head: 'Leather hat', torso: 'Iron chainmail vest', arms: 'Leather gloves', feet: 'Leather shoes', weapon: 'Iron long blade'};
const shot = (frame, clothed, w, h, t = 5) => { const scene = new Scene(); scene.update(stageState({worldId: 'base.frontier', people: [], enemies: [], ...frame}, {...sky, clothed}), w, h, 0); return Uint8ClampedArray.from(scene.draw(t)); };
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some(c => Math.abs(a[i + c] - b[i + c]) > 16)) n++; return n; };

test('off at the start, and then the picture is the same pixel for pixel', () => {
    assert.equal(FEEL_SETTINGS.find(s => s.key === 'clothes').default, 'off');
    const doing = {gear: outfit, weapon: 'sword'}; assert.equal('gear' in stageState({worldId: 'base.frontier', doing}, sky), false);
    assert.deepEqual(shot({place: 'Village', doing}, false, 322, 120), shot({place: 'Village', doing: {weapon: 'sword'}}, false, 322, 120));
    assert.equal(dressed(LOOKS.hero, {}).scarf, null, 'no scarf is shown that is not worn'); assert.ok(dressed(LOOKS.hero, {amulet: 'Silk scarf'}).scarf);
});

test('the clothes show in every place of the home world, on the desktop and at a phone\'s size, and in every kind of work', () => {
    const home = Object.values(locations).filter(l => !l.world_id || l.world_id === 'base.frontier').slice(0, 400); assert.ok(home.length > 20, String(home.length));
    const seen = new Set();
    for (const l of home) { const place = l.name || l.id, key = place; if (seen.has(key)) continue; seen.add(key);
        for (const [w, h] of [[322, 120], [356, 84]]) { const doing = {gear: outfit, weapon: 'sword', roofed: !!l.is_under_roof}, n = changed(shot({place, doing}, true, w, h), shot({place, doing}, false, w, h)); assert.ok(n > 40, `${place} at ${w}: ${n} pixels`); } }
    for (const work of WORKS) { const doing = {gear: outfit, work}, n = changed(shot({place: 'Village', doing}, true, 322, 120), shot({place: 'Village', doing}, false, 322, 120)); assert.ok(n > 20, `${work}: ${n} pixels`); }
});

test('another world\'s hero keeps the look that world gave them, and the page passes on what is worn', () => {
    const at = {worldId: 'book.lotm.tingen', place: 'Iron Cross Street', doing: {gear: outfit}}; assert.deepEqual(shot(at, true, 200, 90), shot(at, false, 200, 90));
    assert.match(readFileSync('src/main.js', 'utf8'), /gear:gearBy\(character\.getEquipment\(\)\)/);
});
