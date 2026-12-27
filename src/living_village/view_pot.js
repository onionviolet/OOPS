// The pot in the player's yard: what grows along the hedge, what goes in, what the fire does, and what comes out in a bottle.
// brews.js decides all of it; this offers it where it can really be done, and shows only what can be seen, smelled or tasted.
import {PACKS, stock} from './vocabulary.js';
import {applyWorldOps} from '../world_substrate.js';
import {drawAt, drawsOf} from '../engine_records.js';
import {finish, herbLot, look, start, step, tableOf, use} from './brews.js';
import {FIRES} from './brews_core.js';
import {EFFECTS, SPECIES, rawSigns, speciesName} from './brews_herbs.js';
import {bookOf, sample} from './brews_book.js';
import {blocked, settle, stand, villageNow, villagePorts, withWorld} from './host.js';
import {MAGIC_OPEN, YARD, hands} from './host_yard.js';
import {cap, dayOf, list} from './word.js';
import {down} from './view_hands.js';

const ME = 'player', POT = 'y.pot', PILE = 'y.pile', LOG = 'Rough wood log', HANDFULS = 6;
const at = v => v.engine.world, rules = v => v.engine.rules, qty = (w, id, name) => w.holders[id]?.quantities[name] ?? 0, wet = (w, id) => qty(w, id, stock('water')) + qty(w, id, stock('oil'));
const here = w => Object.values(w.holders).filter(h => h.place === YARD), baskets = w => here(w).filter(h => h.id.startsWith('y.basket.') && qty(w, h.id, stock('herb')) > 0), bottles = w => here(w).filter(h => h.id.startsWith('y.bottle.') && wet(w, h.id) > 0);
const row = (id, label, cost = '', reason = '') => ({id: `pot:${id}`, label, cost, reason});
const FIRE_SAID = {cold: 'Take it off the fire', warm: 'Let it sit by the warmth', low: 'Keep it on a low fire', simmer: 'Bring it to a simmer', boil: 'Boil it hard'}, FIRE_NOW = {warm: 'by the warmth', low: 'on a low fire', simmer: 'at a simmer', boil: 'boiling hard'};
const still = (r, world) => ({world});           // time is lived through on the life's own clock, not inside the act

export function potView() {
    const v = villageNow(), ports = villagePorts(); if (!MAGIC_OPEN || !v || !ports || v.away || ports.location() !== 'Village' || !at(v).holders[POT]) return null;
    const w = at(v), going = at(v).holders[POT].state[PACKS.brews], on = going && !going.finished, inPot = wet(w, POT), wood = qty(w, PILE, stock('wood')), believed = bookOf(w, ME).herbs, logs = ports.actor().getItems()[ports.templates[LOG].getInventoryKey()]?.count ?? 0;
    const charges = Object.values(w.holders).filter(h => h.properties.contained_by === POT && h.refs?.herb), knows = sp => Object.keys(believed[sp]?.does ?? {}).map(e => EFFECTS[e].name);
    const targets = [[ME, 'yourself'], ...here(w).filter(h => ['h.player', 'y.washing', 'y.jar', 'y.stove'].includes(h.id)).map(h => [h.id, hands.called(w, h.id)])];
    const pot = [row('pour', 'Pour in six measures of water', '', wet(w, POT) + 6 > 12 ? 'The pot is full enough.' : qty(w, 'y.trough', stock('water')) < 6 ? 'The trough is dry.' : ''),
        ...(charges.length ? [row('chop', 'Break it up small'), row('strain', 'Lift the herb out')] : []), ...(inPot ? [row('stir', 'Stir it')] : []),
        ...(inPot ? Object.keys(FIRES).filter(f => f !== (going?.fire ?? 'cold')).map(f => row(`heat:${f}`, FIRE_SAID[f], '', f !== 'cold' && !wood ? 'There is no wood by it.' : '')) : []),
        ...(inPot ? [row('wait:30', 'Sit by it', 'half an hour'), row('wait:120', 'Sit by it longer', 'two hours'), row('finish', 'Pour it off into a bottle')] : []), ...(going && (inPot || charges.length) ? [row('wash', 'Tip it out and scour the pot')] : [])];
    return {blocked: blocked(), signs: on ? look(w, POT).seen : [], state: `${inPot ? `${inPot} measures in it` : 'empty'}${going?.on && going.fire !== 'cold' ? `, ${FIRE_NOW[going.fire]}` : ''}`,
        gather: [row('pick', 'Look along the hedge for something to steep', 'an hour', v.picked === dayOf(w.clock) ? 'You have been along it today.' : ''), row('split', 'Split a log for the pot fire', 'one rough wood log', logs ? '' : 'You have no log with you.')], pot,
        baskets: baskets(w).map(h => ({name: speciesName(h.refs.herb), n: qty(w, h.id, stock('herb')), signs: rawSigns(tableOf(w), h.refs.herb), knows: knows(h.refs.herb), ways: [row(`add:${h.id}:3`, 'Put three handfuls in the pot', '', qty(w, h.id, stock('herb')) < 3 ? 'There is not that much left.' : inPot ? '' : 'There is nothing in the pot to steep it in.'), row(`try:${h.id}`, 'Chew a pinch', 'one handful')]})),
        bottles: bottles(w).map(h => ({id: h.id, n: wet(w, h.id), signs: look(w, h.id).seen, ways: [row(`try:${h.id}`, 'Try a drop on a scrap', 'one measure'), ...targets.map(([id, name]) => row(`use:${h.id}:${id}`, id === ME ? 'Drink some' : `Paint some on ${name}`, 'two measures', wet(w, h.id) < 2 ? 'There is not enough left.' : ''))]}))};
}

const answer = r => { if (!r.ok) throw Error(r.notes.join(' ')); return [...r.seen, ...r.notes].join(' '); };
/** One act at the pot, starting it if it is not going. */
const atPot = (action, minutes = 0) => settle(v => {
    v = stand(v, YARD); let w = at(v); const s = w.holders[POT].state[PACKS.brews]; if (!s || s.finished && action.do !== 'wash') w = start(rules(v), w, {pot: POT, by: ME}).world;
    const r = step(rules(v), w, POT, action, {advance: still}), say = answer(r); return {v: withWorld(v, r.world), minutes, say};
});
const DO = {
    pick: () => settle(v => {
        v = stand(v, YARD); const day = dayOf(at(v).clock); if (v.picked === day) throw Error('You have been along it today.');
        const kinds = Object.keys(SPECIES), sp = kinds[drawAt(drawsOf(v.engine.draws.root), 'host', 'hedge', day) % kinds.length], id = `y.basket.${sp}`, w = at(v);
        const next = applyWorldOps(rules(v), w, w.holders[id] ? [{op: 'add', holder: id, quantity: stock('herb'), amount: HANDFULS, source: 'hedge'}] : [{op: 'holder_add', value: herbLot(id, sp, HANDFULS, YARD)}], 'hedge');
        return {v: {...withWorld(v, next), picked: day}, minutes: 60, say: `You come back with ${HANDFULS} handfuls of ${speciesName(sp)}. ${rawSigns(tableOf(next), sp).join(' ')}`};
    }),
    split: () => settle((v, plan) => {
        const key = villagePorts().templates[LOG].getInventoryKey(), bag = plan.gameplay.player.inventory; if (!bag[key]) throw Error('You have no log with you.');
        if (--bag[key] <= 0) delete bag[key];
        return {v: withWorld(v, applyWorldOps(rules(v), at(v), [{op: 'add', holder: PILE, quantity: stock('wood'), amount: 8, source: 'your pack'}], 'woodpile')), say: 'It comes apart in clean quarters. That is a few hours of fire.'};
    }),
    pour: () => atPot({do: 'pour', from: 'y.trough', n: 6}), chop: () => atPot({do: 'chop'}), stir: () => atPot({do: 'stir'}), strain: () => atPot({do: 'strain'}), wash: () => atPot({do: 'wash'}),
    add: (id, n) => atPot({do: 'add', from: id, n: Number(n)}), heat: fire => atPot({do: 'heat', fire, fuel: PILE}),
    wait(minutes) { atPot({do: 'wait', minutes: Number(minutes)}, Number(minutes)); return look(at(villageNow()), POT).seen.join(' ') || 'Nothing much happens.'; },
    finish: () => settle(v => { v = stand(v, YARD); const r = finish(rules(v), at(v), POT, {bottle: `y.bottle.${at(v).seq}`}), say = answer(r); return {v: withWorld(v, r.world), say}; }),
    try: id => settle(v => { v = stand(v, YARD); const r = sample(rules(v), at(v), ME, id), say = answer(r); return {v: withWorld(v, r.world), say}; }),
    use: (id, target) => down(settle(v => { v = stand(v, YARD); const r = use(rules(v), at(v), id, target, target === ME ? 'drink' : 'paint', 2, {by: ME, willing: [ME]}), say = answer(r); return {v: withWorld(v, r.world), say}; })),
};
export const pressPot = id => { const [, kind, ...rest] = id.split(':'); if (!Object.hasOwn(DO, kind)) throw Error('That is not something you can do here.'); return DO[kind](...rest); };

/** The rows of the fold, with the panel's own button and fold. */
export function drawPot(v, {button, fold, press, el}) {
    const off = v.blocked, box = rows => { const b = el('div', 'village-ways'); b.append(...rows.map(r => button(r, off, press))); return b; }, line = (t, cls = '') => el('p', cls, t), out = [...v.signs.map(t => line(t)), box(v.gather)];
    if (v.pot.some(r => !r.reason)) out.push(fold('yard pot do', 'At the pot', v.state, box(v.pot)));
    for (const b of v.baskets) out.push(fold(`yard basket ${b.name}`, cap(b.name), `${b.n} handfuls`, ...b.signs.map(t => line(t)), ...(b.knows.length ? [line(`You have it down for ${list(b.knows)}.`)] : []), box(b.ways)));
    v.bottles.forEach((b, i) => out.push(fold(`yard ${b.id}`, `Bottle ${i + 1}`, `${b.n} measures`, ...b.signs.map(t => line(t)), box(b.ways))));
    return out;
}
