// Nothing sold without a limit may be worth more at a stall than it costs. One check for every counter in the game:
// the Homes supplier, the potion ingredients, every action that takes coins and hands over goods, and every stall that buys back what it sells.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeSync} from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';
import {HOME_SUPPLIES, DOMICILE_FURNITURE, HOME_WORLD} from '../src/home_content.js';
import {DIALS, TIERS, CAUSES, FACTION_BY_REGION} from '../src/economy_standing.js';
import {INGREDIENTS} from '../src/mixture_state.js';
import {round_item_price} from '../src/misc.js';
import inventoryTemplates from '../src/data/inventory_templates.js';
import {SALVAGE} from '../src/absorb_p23/salvage/salvage.js';
import {craftMinutes} from '../src/craft_time.js';

const causes = Object.values(CAUSES), best = Math.max(...TIERS.map(t => t.sell)) * (1 + DIALS.regionRep.cap);
// Every reason a stall has to pay more, all at once.
export const PAYS = causes.reduce((n, c) => n * Math.max(1, c.sell), best);
// The widest gap one stall can have between what it pays and what it then charges. A cause moves both sides, so it counts as one.
// TALK is the most a won talk takes off (trade.js TALK_DIALS.maxCut, read from the source below).
const talk = Number(readFileSync(new URL('../src/trade.js', import.meta.url), 'utf8').match(/maxCut:\{value:([\d.]+)/)[1]);
export const GAP = causes.reduce((n, c) => n * Math.max(1, c.sell / c.buy), Math.max(...TIERS.map(t => t.sell / t.buy)) * (1 + DIALS.regionRep.cap) / (1 - DIALS.regionRep.cap)) / (1 - talk);

/** Counters with no shelf to empty: `cost` in coins for `gives` [[id, count]], with `uses` spent beside the coins.
 * `resale` is what one brings when MANY are sold in one go, since most goods fetch less with every piece. */
const MANY = 200;
export function countersThatLose(counters, value, resale = id => round_item_price((value(id) ?? 0) * PAYS)) {
    const worth = rows => rows.reduce((n, [id, count]) => n + resale(id) * count, 0);
    return counters.filter(c => worth(c.gives) > c.cost + (c.uses || []).reduce((n, [id, count]) => n + (value(id) ?? 0) * count, 0)).map(c => c.name);
}
/** Stalls that would sell a thing back for less than they just paid for it. `margin` is the lowest markup a player can reach. */
export const stallsThatLose = stalls => stalls.filter(s => s.margin < GAP).map(s => s.name);

// An action that uses up its own condition, like a guide who comes home tired, limits itself.
const limitsItself = a => {
    const needs = [], walk = v => {if (!v || typeof v !== 'object') return; if (v.fact && v.op === 'eq') needs.push(v); Object.values(v).forEach(walk);};
    walk(a.requires);
    return [a.effects || [], ...(a.outcomes || []).map(o => o.effects || [])].flat().some(e => e.type === 'fact' && needs.some(n => n.fact === `${e.scope}.${e.key}` && n.value !== e.value));
};
const idOf = key => key.startsWith('{') ? JSON.parse(key).id : key;
function actionCounters(registry) {
    const rows = [];
    for (const a of registry.actions.values()) {
        const cost = (a.costs || []).filter(c => c.key === 'money' && (!c.actor || c.actor === 'player')).reduce((n, c) => n + Math.abs(c.amount), 0);
        if (!cost || !a.repeatable || limitsItself(a)) continue;
        const gives = [...(a.costs || []).filter(c => c.type === 'transfer' && c.to === 'player').map(c => [idOf(c.key), c.count]),
            ...[a.effects || [], ...(a.outcomes || []).map(o => o.effects || [])].flat().filter(e => e.type === 'item' && e.amount > 0 && (!e.actor || e.actor === 'player')).map(e => [idOf(e.key), e.amount])];
        if (gives.length) rows.push({name: a.id, cost, gives, uses: (a.costs || []).filter(c => c.type === 'item').map(c => [idOf(c.key), Math.abs(c.amount)])});
    }
    return rows;
}

/** Follow goods from counters with no shelf to empty through every recipe that can use them, as many steps as it takes.
 * `sources` is [[id, coins]]. A row is one way to make a thing: its coins, its minutes at the bench and what it sells for,
 * so `hourly` is what an hour of that work pays. No time at all and a profit makes it Infinity: a money press. */
export function craftsFrom(sources, {recipes, templates, pieces, minutes}) {
    const have = new Map(sources.map(([id, coins]) => [id, {coins, time: 0}])), rows = new Map();
    const offer = (id, coins, time, sells, name) => {
        const hourly = sells > coins ? (sells - coins) / (time / 60) : 0;
        if (!(rows.get(name)?.hourly >= hourly)) rows.set(name, {name, id, coins, time, sells, hourly});
        const old = have.get(id); // The next step takes whichever way costs least, then whichever is quickest.
        if (!old || coins < old.coins || (coins === old.coins && time < old.time)) { have.set(id, {coins, time}); return true; }
        return false;
    };
    for (let more = true, rounds = 0; more && rounds < 12; rounds++) {
        more = false;
        for (const [category, kinds] of Object.entries(recipes)) for (const [subcategory, list] of Object.entries(kinds)) for (const [recipe_id, recipe] of Object.entries(list)) {
            const spend = m => { // a material may be one thing or any thing of a type
                const ids = m.material_id ? [m.material_id] : [...have.keys()].filter(id => templates[id]?.material_type === m.material_type);
                return ids.map(id => have.get(id)).filter(Boolean).map(h => ({coins: h.coins * m.count, time: h.time * m.count})).sort((a, b) => a.coins - b.coins)[0];
            };
            for (const piece of pieces({category, subcategory, recipe_id, recipe, have})) {
                const inputs = piece.materials.map(spend);
                if (!inputs.length || inputs.some(i => !i)) continue;
                const each = piece.count, coins = inputs.reduce((n, i) => n + i.coins, 0) / each;
                const time = (inputs.reduce((n, i) => n + i.time, 0) + minutes({subcategory, category, recipe, material: piece.shaped})) / each;
                if (offer(piece.id, coins, time, piece.sells, `${recipe_id} -> ${piece.id}`)) more = true;
            }
        }
    }
    return [...rows.values()].sort((a, b) => b.hourly - a.hourly);
}

// Waiting on Weibao, who will compare a higher price with a daily limit. Take a row out when its fix lands: the check fails if you forget.
const KNOWN = [
    ...Object.keys(DOMICILE_FURNITURE).filter(id => !DOMICILE_FURNITURE[id]?.registered).map(id => `Homes: ${id}`), // furniture holds its price, and good standing pays a little over it
    'Stall: p23.mistglass.keeper', // sells at plain value in the Village's market, where good standing pays over it
];

test('the check catches a counter and a stall that lose money, and passes fair ones', () => {
    const value = id => ({Cloth: 50, Bed: 30})[id];
    assert.deepEqual(countersThatLose([{name: 'cloth', cost: 4, gives: [['Cloth', 1]]}, {name: 'dear cloth', cost: 70, gives: [['Cloth', 1]]},
        {name: 'bed', cost: 30, gives: [['Bed', 1]]}, {name: 'sewn', cost: 20, uses: [['Cloth', 1]], gives: [['Cloth', 1]]}], value), ['cloth', 'bed']);
    assert.deepEqual(stallsThatLose([{name: 'at cost', margin: 1}, {name: 'fair', margin: 1.75}]), ['at cost']);
});

test('no counter or stall in the game lets a player buy without limit and sell for more, beyond the known ones', async t => {
    const g = await boot(null, {seed: 3}); t.after(() => g.close());
    const {item_templates, expeditionRegistry, NPCRegistry, locations} = g.internals;
    const value = id => item_templates[id]?.getBaseValue();
    const resale = id => (item_templates[id]?.getValueOfMultiple({count: MANY, region: 'Village', price_multiplier: PAYS, is_selling: true}) ?? 0) / MANY;
    const homes = Object.entries({...HOME_SUPPLIES, ...DOMICILE_FURNITURE}).filter(([, f]) => !f.registered || f.world === HOME_WORLD).map(([id, f]) => ({name: `Homes: ${id}`, cost: f.price, gives: [[id, 1]]}));
    const potions = INGREDIENTS.map(i => ({name: `Potions: ${i.id}`, cost: i.price, gives: [[i.id, 1]]}));
    assert.ok(potions.every(p => value(p.gives[0][0]) !== undefined), 'every ingredient is a real thing with a price');
    const stalls = Object.values(locations).filter(l => FACTION_BY_REGION[l.market_region]).flatMap(l => (l.npcs || []).map(id => [id, l]))
        .map(([id, l]) => [id, NPCRegistry.get(id)?.getTraderComponent?.(), l]).filter(([, trader]) => trader?.inventory_template)
        // Full haggling and full standing each halve the markup, and a ledger takes off a little more.
        .map(([id, trader]) => ({name: `Stall: ${id}`, trader, margin: 1 + (trader.profit_margin - 1) * .5 * .5 * .95}));
    // The workshop turns one hide and one log into a kit worth more than a rat pelt. That stays honest work while hides come
    // from animals: a stall that sold one cheaply, beside the Homes logs, would make it a money press.
    const hides = trader => inventoryTemplates[trader.inventory_template].flatMap(shelf => shelf.items).map(row => row.item_name)
        .filter(id => item_templates[id]?.material_type === 'pelt');
    const kits = stalls.flatMap(s => hides(s.trader).map(id => ({name: `Kit from ${s.name.slice(7)}'s ${id}`, cost: Math.floor(value(id) * s.margin / GAP) + HOME_SUPPLIES['Rough wood log'].price, gives: [[SALVAGE.tool, 1]]})));
    assert.ok(value('Rat pelt') + HOME_SUPPLIES['Rough wood log'].price < value(SALVAGE.tool), 'a kit is worth more than its rat pelt and log');
    assert.ok(kits.length, 'the search still finds hides for sale');
    assert.ok(homes.length > 10 && stalls.length > 2, 'the search still finds counters and stalls');
    const found = [...countersThatLose([...homes, ...potions, ...actionCounters(expeditionRegistry), ...kits], value, resale), ...stallsThatLose(stalls)];
    assert.deepEqual([...new Set(found)].sort(), [...KNOWN].sort());
});

// Fourteen hours of ordinary fieldwork pays 105 (06:00 to 20:00).
const FIELD = 105 / 14;
test('a loop through crafting is caught, and work that takes its time is not', () => {
    const recipes = {crafting: {equipment: {Shirt: {}}}}, templates = {};
    const pieces = () => [{id: 'Vest', count: 1, sells: 140, materials: [{material_id: 'Cloth', count: 5}], shaped: {count: 5}}];
    const pay = minutes => craftsFrom([['Cloth', 4]], {recipes, templates, pieces, minutes: () => minutes})[0].hourly;
    assert.equal(pay(0), Infinity);
    assert.equal(pay(900), 8);
});

test('goods bought without limit and then crafted pay about what the fields do', async t => {
    const g = await boot(null, {seed: 3}); t.after(() => g.close());
    const {item_templates, recipes, character} = g.internals;
    const worth = (id, quality) => item_templates[id].getBaseValue(quality ? {quality} : {});
    const pieces = best => ({category, subcategory, recipe_id, recipe, have}) => {
        if (subcategory === 'items') {
            const {result_id, count = 1} = recipe.getResult() || {};
            return item_templates[result_id] ? [{id: result_id, count: count * (best ? recipe.success_chance[1] : recipe.success_chance[0]), sells: worth(result_id), materials: recipe.materials}] : [];
        }
        const middle = tier => best ? recipe.get_quality_cap() : recipe.get_quality_range(1 - tier).reduce((a, b) => a + b) / 2;
        if (recipe.materials) return recipe.materials.map(m => ({id: m.result_id, count: 1, materials: [m], shaped: m, sells: worth(m.result_id, middle(item_templates[m.result_id].component_tier ?? 1))}));
        // Two finished parts, such as a shield's base and handle.
        const parts = recipe.components.map(type => [...have.keys()].filter(id => item_templates[id]?.component_type === type));
        return parts[0].flatMap(a => parts[1].map(b => {
            const made = recipe.getResult([a, b].map(id => ({item: item_templates[id]})), 1), quality = middle(1);
            return {id: `${a} + ${b}`, count: 1, sells: made.getBaseValue({quality}), materials: [a, b].map(id => ({material_id: id, count: 1}))};
        }));
    };
    const counters = [...Object.entries(HOME_SUPPLIES).map(([id, f]) => [id, f.price]), ...INGREDIENTS.map(i => [i.id, i.price])];
    const follow = best => craftsFrom(counters, {recipes, templates: item_templates, pieces: pieces(best), minutes: craftMinutes});
    const beginner = follow(false), master = follow(true);
    // SHOW=1 prints what an hour at each step pays.
    if (process.env.SHOW) for (const [who, rows] of [['beginner', beginner], ['master', master]]) for (const r of rows) writeSync(2, `${who} ${r.name} coins ${r.coins.toFixed(1)} minutes ${Math.round(r.time)} sells ${r.sells} an hour ${r.hourly.toFixed(1)}\n`);
    assert.ok(beginner.length > 6, 'the search still finds things to make from bought goods');
    assert.deepEqual(beginner.filter(r => r.hourly > 2 * FIELD).map(r => r.name), [], 'a beginner at the bench earns at most twice the fields');
    assert.deepEqual(master.filter(r => r.hourly > 8 * FIELD).map(r => r.name), [], 'a master earns at most eight times the fields');
});
