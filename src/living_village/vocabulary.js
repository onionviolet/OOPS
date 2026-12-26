// The living Village's shared words. Every pack in this folder reads and writes the
// same amounts on the same holders, so a dried sack, a hungry household and a raid
// meet without code written for the pair. Coin and goods are stock, so one rule
// conserves them all. Amounts the native game owns are named in PORTED: the host
// copies them in before time moves and pays every change back out afterwards.
import {WORLD_EFFECT_KINDS, WORLD_PROPERTIES, WORLD_QUANTITIES} from '../world_quantities.js';

export const GOODS = Object.freeze(['grain', 'flour', 'bread', 'coin', 'wood', 'herb', 'cloth']);
export const stock = good => `stock:${good}`;
export const want = good => `want:${good}`;

export const QUANTITIES = Object.freeze({
    stock: WORLD_QUANTITIES.stock,
    want: WORLD_QUANTITIES.want,
    vitality: WORLD_QUANTITIES.vitality,
    condition: WORLD_QUANTITIES.condition,     // wear, rot and breakage: 100 is sound
    humidity: WORLD_QUANTITIES.humidity,       // of a place's air, or the water a thing holds
    temperature: WORLD_QUANTITIES.temperature,
    residue: WORLD_QUANTITIES.residue,
    energy: WORLD_QUANTITIES.energy,           // energy:stamina, energy:mana
    light: WORLD_QUANTITIES.light,
    noise: WORLD_QUANTITIES.noise,
    rain: WORLD_QUANTITIES.rain,
    day: WORLD_QUANTITIES.day,
    daylight: WORLD_QUANTITIES.daylight,
});

export const PROPERTIES = Object.freeze({
    alive: WORLD_PROPERTIES.alive,
    material: WORLD_PROPERTIES.material,
    aspects: WORLD_PROPERTIES.aspects,
    flammable: WORLD_PROPERTIES.flammable,
    ignites_at: WORLD_PROPERTIES.ignites_at,
    hardness: WORLD_PROPERTIES.hardness,
    senses: WORLD_PROPERTIES.senses,
    concealed: WORLD_PROPERTIES.concealed,
    marks: WORLD_PROPERTIES.marks,
    porous: Object.freeze({id: 'porous', type: 'flag'}),       // water soaks in instead of beading
    perishable: Object.freeze({id: 'perishable', type: 'flag'}),
    contained_by: Object.freeze({id: 'contained_by', type: 'label'}),
});

// Kinds the living Village adds to the shared list. `word.*` carries what someone
// saw or said, `plan.*` a change of mind, `answer.*` what the player decided.
export const KINDS = Object.freeze({
    ...Object.fromEntries(Object.entries(WORLD_EFFECT_KINDS).map(([name, row]) => [name, row.id])),
    seen: 'word.seen', told: 'word.told',
    planned: 'plan.made', dropped: 'plan.dropped', done: 'plan.done',
    waiting: 'answer.waiting', answered: 'answer.given',
    goods_moved: 'goods.moved', worked: 'spell.worked', soaked: 'water.soaked', spoiled: 'matter.spoiled', caught_fire: 'matter.burning', held: 'matter.held', handled: 'thing.handled',
});

export const PACKS = Object.freeze({matter: 'v.matter', people: 'v.people', groups: 'v.groups', field: 'v.field', spells: 'v.spells', brews: 'v.brews'});
export const DAY = 1440;
