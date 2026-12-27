// The player's own hands: moving heat, water and the rest from one thing to another at the courtyard (spells_book.js has the laws).
// Learned the ordinary way, by sitting and watching something dry or cool. What a spell would cost and what the player has any right to
// expect is read back before it is said, and its minutes are played on the life's own clock.
import {stock} from './vocabulary.js';
import {formatDuration} from '../number_format.js';
import {applyEffect} from '../world_effects.js';
import {GAUGES, PARTS} from './spells.js';
import {cap, list, tieOf} from './word.js';
import {outsideTurn} from './people.js';
import {blocked, lieStill, playerDown, settle, stand, villageNow, villagePorts, withWorld} from './host.js';
import {KNOWS, MAGIC_OPEN, YARD as HERE, hands} from './host_yard.js';

const ME = 'player', LOG = 'Rough wood log';
const at = v => v.engine.world, rules = v => v.engine.rules;
const thingsAt = w => Object.values(w.holders).filter(h => h.place === HERE && h.id !== ME && (h.id === 'h.player' || STANDING.includes(h.id) || h.kind === 'body') && 'temperature' in h.quantities);
const STANDING = ['y.trough', 'y.washing', 'y.stove', 'y.pot', 'y.jar'];
const known = v => hands.known(at(v), ME);
/** Whether an hour in front of it could show anything: warmer or colder than the day, wet, mouldy, salted, cracked, burning. */
function stirring(w, h) {
    const q = h.quantities, air = w.holders[HERE]?.quantities.temperature ?? 15, rooted = h.kind !== 'body' || h.properties.rooted;
    return !!h.properties.burning || (q.film ?? 0) >= 10 || h.properties.porous && q.humidity >= 25 || rooted && Math.abs(q.temperature - air) >= 8
        || ['residue:mould', 'residue:salt', 'residue:smoke'].some(n => q[n] >= 8) || (q.condition ?? 100) < 80 || (q.vitality ?? Infinity) < (h.properties.hale ?? 0);
}
export const thingName = (w, id) => id === 'h.player' ? 'your barn' : hands.called(w, id);
const STUFFS = Object.keys(hands.laws.stuffs);
/** The words for how something looks from where you stand. */
function looks(h) {
    const q = h.quantities, wet = (q.film ?? 0) >= 20 || h.properties.porous && q.humidity >= 50, damp = h.properties.porous && q.humidity >= 25, hot = q.temperature;
    return [h.properties.burning ? 'on fire' : hot >= 100 ? 'too hot to touch' : hot >= 40 ? 'hot' : hot >= 25 ? 'warm' : hot <= 0 ? 'frozen' : '', wet ? 'wet through' : damp ? 'damp' : '',
        h.properties.holds ? q['stock:water'] > 0 ? `${q['stock:water'] >= h.properties.holds * 3 / 4 ? 'full of water' : 'some water in it'}` : 'empty' : '', q['residue:mould'] >= 8 ? 'spotted with mould' : '', (q.condition ?? 100) < 50 ? 'cracked' : ''].filter(Boolean).join(', ');
}

/** What the picks on the page mean, as a sentence the laws can read, and which things it is about. `from` and `to` are things
 *  in the yard, or 'me' or 'here' (the air). One of the two has to be a thing. */
export function lower(f) {
    if (f.work) return {by: ME, work: f.work, it: f.from, ...(f.to && !BARE.includes(f.to) ? {other: f.to} : {})};
    const it = BARE.includes(f.from) ? f.to : f.from, from = BARE.includes(f.from) ? f.from : 'it', two = from === 'it' && !BARE.includes(f.to), into = BARE.includes(f.to) ? f.to : two ? 'other' : 'it';
    const much = f.much && Object.hasOwn(GAUGES, f.much) ? {stop: f.much} : ['little', 'half'].includes(f.much) ? {much: f.much} : {}, how = f.skin ? {how: 'skin'} : {};
    const steps = [{do: 'take', what: f.what, from, ...how, ...much}, {do: 'put', into}];
    const cue = f.cue && (['dawn', 'dusk', 'touched', 'comes'].includes(f.cue) ? f.cue : /^h\d+$/.test(f.cue) ? {hours: Number(f.cue.slice(1))} : {of: 'it', is: f.cue});
    return {by: ME, it, ...(two ? {other: f.to} : {}), steps: f.wrap && cue ? [{do: f.wrap, cue, then: steps}] : steps};
}
const BARE = ['me', 'here'];
/** Said back before it is said aloud: the words, the cost, and what to expect. */
export const readBack = f => hands.readBack(at(stand(villageNow(), HERE)), lower(f));

export function handsView() {
    const v = villageNow(), ports = villagePorts(); if (!MAGIC_OPEN || !v || !ports || v.away || ports.location() !== 'Village') return null;
    const w = at(v), mind = hands.mindOf(w, ME); if (!mind) return null;
    const parts = known(v), things = thingsAt(w).map(h => ({id: h.id, name: thingName(w, h.id), looks: looks(h), tied: hands.feel(w, ME, h.id).map(r => `${r.text} It is ${r.left}.`), stirring: stirring(w, h)}));
    const works = Object.entries(mind.works).filter(([, x]) => x.tries || x.from || x.name).map(([id, x]) => ({id, name: x.name ?? null, text: hands.say(x.steps), tries: x.tries, needs: hands.compose(x.steps).parts.includes('other'), nameable: !x.name && x.tries >= 3}));
    const logs = ports.actor().getItems()[ports.templates[LOG].getInventoryKey()]?.count ?? 0;
    return {blocked: blocked(), begun: parts.some(p => STUFFS.includes(p)), stuffs: parts.filter(p => STUFFS.includes(p)), parts: parts.filter(p => !STUFFS.includes(p)).map(p => PARTS[p]),
        can: Object.fromEntries(['skin', 'stop', 'other', 'when', 'until', 'all'].map(p => [p, parts.includes(p)])), stops: Object.fromEntries(STUFFS.map(s => [s, Object.entries(GAUGES).filter(([, g]) => g.stuff === s).map(([id, g]) => [id, g.say ?? id])])),
        breath: w.holders[ME].quantities['energy:stamina'] ?? 0, things, works, pages: mind.log.slice(-6).reverse().map(e => ({n: e.n, text: `${cap(e.on.it?.called ?? 'It')}: ${e.saw[0] ?? 'nothing you could see'}${e.later?.length ? ` Later: ${e.later.at(-1)}` : ''}`, look: !!e.was})),
        chores: [{id: 'hands:wet', label: 'Dip the washing in the trough', reason: (w.holders['y.trough']?.quantities[stock('water')] ?? 0) < 6 ? 'The trough is dry.' : ''},
            {id: 'hands:fill', label: 'Fill the trough from the well', cost: 'fifteen minutes', reason: (w.holders['y.trough']?.quantities[stock('water')] ?? 0) >= 50 ? 'It is full.' : ''},
            {id: 'hands:stoke', label: 'Put a log in the stove', cost: 'one rough wood log', reason: logs ? '' : 'You have no log with you.'},
            ...((w.holders[ME].quantities['residue:salt'] ?? 0) + (w.holders[ME].quantities['residue:smoke'] ?? 0) > 0 ? [{id: 'hands:wash', label: 'Wash at the trough', cost: 'five minutes', reason: ''}] : []),
            ...(parts.length ? things.filter(t => w.holders[t.id].kind === 'body').map(t => ({id: `hands:agree:${t.id}`, label: `Ask ${t.name} to let you try your hands on them`, reason: ''})) : [])]};
}

const effect = (v, verb, object, amount, id) => withWorld(v, applyEffect(rules(v), at(v), {verb, object, amount, target: {shape: 'holder', id}, by: ME}, ME).world);
const told = r => [...r.lines, ...r.learned.map(l => l.line)].join(' ');
const water = v => at(v).holders['y.trough'].quantities[stock('water')];
export const friendly = (v, who, least = 2) => { const T = outsideTurn(v.engine), t = tieOf(T.mind(who), ME); return t.l >= least || t.l >= 0 && t.t >= 5; };
/** If that was too much, the hours on the ground come next, and who was there when they came round. */
export const down = say => { if (!playerDown()) return say; const m = lieStill(), by = Object.values(at(villageNow()).holders).filter(h => h.place === HERE && h.id !== ME && h.kind === 'body').map(h => hands.called(at(villageNow()), h.id)); return `${say} Everything goes grey. You come round about ${formatDuration(m)} later, on your back in the yard${by.length ? `, with ${list(by)} beside you` : ', on your own'}.`; };
/** What this person could show the player next, asked the way anybody would ask it. One at a time; the first needs no word for what it is. */
export function lessonFrom(who) {
    const v = villageNow(); if (!MAGIC_OPEN || !v || !KNOWS[who] || !hands.mindOf(at(v), ME)) return null;
    const mine = known(v), begun = mine.some(p => STUFFS.includes(p)), part = Object.keys(KNOWS[who]).find(p => Object.hasOwn(PARTS, p) && !mine.includes(p) && (begun || STUFFS.includes(p))); if (!part) return null;
    return {id: `hands:ask:${who}:${part}`, label: `Ask ${hands.called(at(v), who)} ${KNOWS[who][part]}`, cost: 'half an hour', reason: friendly(v, who) ? '' : 'They would want to know you better first.'};
}
const DO = {
    /** An hour on the step, then another look: what came and went in between is what the player learns to hold. */
    watch(id) {
        settle(v => { v = stand(v, HERE); return {v: withWorld(v, hands.observe(rules(v), at(v), ME, id).world), minutes: 60}; });
        return settle(v => { v = stand(v, HERE); const r = hands.observe(rules(v), at(v), ME, id); return {v: withWorld(v, r.world), say: told(r)}; });
    },
    cast: f => down(settle(v => {
        v = stand(v, HERE);
        const act = f.steps ? {...lower(f), work: undefined, steps: f.steps} : lower(f), r = hands.cast(rules(v), at(v), act); if (!r.ok) throw Error(r.why.join(' '));
        return {v: withWorld(v, r.world), minutes: r.minutes, say: [...r.seen, ...(r.did ? [] : r.why.filter(x => !r.seen.includes(x))), ...r.learned.map(l => l.line), r.better ? `Your hands are ${r.skill} at this now.` : ''].filter(Boolean).join(' ')};
    })),
    wash: () => settle(v => { v = stand(v, HERE); const r = hands.wash(rules(v), at(v), ME, 'y.trough'); if (!r.ok) throw Error(r.why.join(' ')); return {v: withWorld(v, r.world), minutes: r.minutes, say: r.line}; }),
    /** A lesson from somebody who knows. Whether they give it is a matter of what they think of the player. */
    ask: (who, part) => settle(v => {
        v = stand(v, at(v).holders[who].place); const r = hands.ask(rules(v), at(v), {from: who, to: ME, part, agreed: friendly(v, who)}); if (!r.ok) throw Error(r.why.join(' '));
        return {v: withWorld(v, r.world), minutes: r.minutes, say: r.line};
    }),
    agree: who => settle(v => { if (!friendly(v, who, 4)) throw Error(`${hands.called(at(v), who)} would rather you did not.`); const r = hands.agree(rules(v), at(v), {who, to: ME, days: 1}); return {v: withWorld(v, r.world), say: `${hands.called(at(v), who)} holds out a hand. Until this time tomorrow.`}; }),
    look: n => settle(v => { v = stand(v, HERE); const r = hands.look(rules(v), at(v), ME, Number(n)); return {v: withWorld(v, r.world), say: told(r)}; }),
    name: (work, wanted) => settle(v => { const r = hands.name(rules(v), at(v), ME, work, wanted); if (!r.ok) throw Error(r.why.join(' ')); return {v: withWorld(v, r.world), say: `You call it ${r.name}.`}; }),
    wet: () => settle(v => { const n = Math.min(6, water(v)); if (!n) throw Error('The trough is dry.'); return {v: effect(effect(v, 'remove', stock('water'), n, 'y.trough'), 'add', 'film', 100, 'y.washing'), say: 'You push the washing under and hang it up dripping.'}; }),
    fill: () => settle(v => ({v: effect(v, 'add', stock('water'), at(v).holders['y.trough'].properties.holds - water(v), 'y.trough'), minutes: 15, say: 'Six trips with the pail, and the trough is full.'})),
    stoke: () => settle((v, plan) => {
        const key = villagePorts().templates[LOG].getInventoryKey(), bag = plan.gameplay.player.inventory; if (!bag[key]) throw Error('You have no log with you.');
        if (--bag[key] <= 0) delete bag[key];
        return {v: effect(v, 'add', 'heat:through', 1500, 'y.stove'), say: 'The log catches, and the stove starts to tick with the heat.'};
    }),
};
export const handsAct = (kind, ...args) => DO[kind](...args);
