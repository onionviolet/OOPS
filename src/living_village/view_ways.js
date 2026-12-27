// What the player can do about somebody in the living Village, and what comes of it. A way to act is offered only where the
// player could really take it, with what it costs. No numbers of its own: sizes and prices come from the world or the pack.
import {DAY, PACKS, stock} from './vocabulary.js';
import {applyEngineOps} from '../engine_world.js';
import {moneyText} from '../reveal_chain.js';
import {formatDuration} from '../number_format.js';
import {answer, outsideTurn, overheard, playerDoes, waiting, why} from './people.js';
import {pourOp} from './matter.js';
import {lessonFrom} from './view_hands.js';
import {HOLDER, landNow} from './land.js';
import {answerGroup, playerGroup} from './groups_play.js';
import {GROUP_TALK, groupCalls, groupCard} from './view_groups.js';
import {reader, weigh, worth} from './plans.js';
import {DEEDS, amount, cap, clamp, deedWords, learnStore, list, membersOf, num, poss, tell, tieOf, topics} from './word.js';
import {CARRIED, PORTS, VILLAGE_WORLD, amountIn, blocked, bringIn, change, douse, leaveAtDoor, mark, settle, spotsAt, stand, takeOut, villageNow, villagePorts} from './host.js';

const P = PACKS.people;
export const BARN = ['bread', 'flour', 'grain'];
const HALF_DAY_PAY = 60;   // a day's wage among them (plans.js asks the same of each other)
const RECENT = 6 * DAY;
export const coins = n => moneyText(n, VILLAGE_WORLD);
export const annals = v => v.engine.world.holders['v.annals'].state[P].list;
// ---- what the player could know ----
// The annals hold every plan in the Village. A reader for the player gets only the theft and plotting they have seen, been
// told of or been hit by; a plan to rob somebody shows once they hold word of that very plan, or saw how it came out.
const ILL_WAYS = new Set(['steal', 'raid', 'waylay', 'warn', 'dissuade']), ILL_DEEDS = new Set(['stole', 'raided', 'robbed', 'means']);
const isIll = e => ILL_WAYS.has(e.way) || e.kind === 'raid' && ['agree', 'refuse'].includes(e.k) || e.k === 'backed' || e.k === 'missing' || !!e.secret || e.way === 'sorry' && !!e.did || e.way === 'bolt' && !!e.about;
/** The annals as the player may read them. */
export function heardOf(v) {
    const mine = v.engine.world.holders.player.state[P].deeds.filter(d => d.by), ids = new Set(mine.map(d => d.id)), plots = new Set(mine.map(d => d.plan).filter(Boolean)), kinds = new Set(mine.map(d => d.k));
    const took = e => e.k === 'missing' && v.marks.some(m => m.k === 'took' && m.at < e.at && m.key === `${v.engine.world.holders['v.roster'].state[P][e.by]?.h}:${e.g}`);
    const hit = e => e.by === 'player' || [e.x, e.o?.x, e.o?.h, e.to].includes('player') && (e.k === 'done' || e.k === 'fail' && e.no !== 'nobody in');
    const direct = e => hit(e) || !!e.deed && ids.has(e.deed) || took(e);
    const all = annals(v), seen = new Set(all.filter(e => e.th && isIll(e) && direct(e)).map(e => e.th));
    const known = e => !isIll(e) || direct(e) || !!e.th && (plots.has(e.th) || e.k === 'plan' && seen.has(e.th));
    // A line about something else may still lean on a theft: what somebody said, or the grudge behind a refusal.
    const clean = e => {
        const word = e.word?.filter(r => !ILL_DEEDS.has(r.k) || ids.has(r.id)), grudge = o => o && typeof o === 'object' && ILL_DEEDS.has(o.k) && !kinds.has(o.k) ? null : o;
        return {...e, ...(word ? {word} : {}), ...(e.over ? {over: grudge(e.over)} : {}), ...(e.sore ? {sore: grudge(e.sore)} : {}), ...(e.want?.over ? {want: {...e.want, over: grudge(e.want.over)}} : {})};
    };
    const list_ = all.filter(known).map(clean), world = v.engine.world, holder = world.holders['v.annals'];
    return {list: list_, engine: {...v.engine, world: {...world, holders: {...world.holders, 'v.annals': {...holder, state: {...holder.state, [P]: {...holder.state[P], list: list_}}}}}}};
}
export const nameOf = (T, id) => id === 'player' ? 'you' : T.who(id)?.name ?? T.house(id).name;
export const they = (T, id) => T.mind(id).they;
const is = pronoun => pronoun === 'they' ? 'are' : 'is';
const deedText = (T, d) => deedWords(id => nameOf(T, id), d, {place: p => T.view.state(p)?.name ?? p});

/** What the player has with them of a good, any kind of it. */
export function held(good) {
    const ports = villagePorts(), items = ports.actor().getItems();
    return CARRIED[good].reduce((n, id) => n + (items[ports.templates[id].getInventoryKey()]?.count ?? 0), 0);
}
export const purse = () => villagePorts().actor().money;
const strength = () => clamp(Math.round((villagePorts().actor().getFullStats?.().strength ?? 10) / 2), 1, 20);

// ---- what is offered ----

/** What the ground and sky are doing, as a number; 0 in a Village that has no land yet. */
export const weather = (T, what) => T.view.holder(HOLDER) ? landNow(T, what) : 0;
const wouldWork = (T, x) => { const m = T.mind(x), C = reader(T, x); return !m.hurt && !m.busy && !m.plan && !weather(T, 'blows') && !weather(T, 'snowed') && T.mindHouse(x).mouths > 0 && T.clock % DAY > 400 && T.clock % DAY < 1080 && T.qty('field.crop', stock('grain')) >= 20 && worth(C, {goods: {coin: HALF_DAY_PAY}, mins: 260, tired: 2, to: {player: 2}}).v > 0; };
const row = (id, label, cost = '', reason = '') => ({id, label, cost, reason});
/** Minutes a talk takes, said on its button before it is pressed and then lived through. */
export const TALK = {ask: 5, tell: 15, warn: 15, dissuade: 30, show: 5, ...GROUP_TALK};
const after = (kind, cost = '') => [formatDuration(TALK[kind]), cost].filter(Boolean).join(' · ');
/** There and back across the Village, and the business inside. */
const errand = (T, h, how) => 2 * T.walk(T.house('player').at, T.house(h).at) + (how === 'raid' ? 10 : 5);

/** They were part of it, or have heard it already: nothing to tell them. */
const inOnIt = (T, m, d) => d.by === m.id || T.houseFor(d.by) === m.h || (d.with ?? []).includes(m.id) || [d.root, d.from].includes(m.id) || m.deeds.some(e => e.id === d.id)
    || !!d.to && (membersOf(T, d.to).includes(m.id) || T.houseFor(d.to) === m.h) && !DEEDS[d.k].ill;

/** What this person has to say that the player has not heard, best first. */
export const newsFor = (T, m) => { const me = T.mind('player'); return topics(T, m, me).filter(t => t.d ? !me.deeds.some(d => d.id === t.d.id) : (me.b[t.key]?.at ?? -1) < t.row.at); };

/** What one piece of word might change for this person: tried on a copy of them, as they would really take it. '' when nothing would. */
function stirs(v, x, d) {
    const plain = outsideTurn(v.engine, PORTS), T = outsideTurn(v.engine, PORTS), me = T.mind('player'), m = T.mind(x), was = d.by ? {...tieOf(m, d.by)} : null;
    const pick = q => q[0] && q[0].score > 0 ? `${q[0].way}:${q[0].x ?? q[0].h ?? ''}` : '';
    if (!tell(T, me, m, {d: me.deeds.find(e => e.id === d.id)})) return '';
    const now = was && tieOf(m, d.by), by = d.by && nameOf(T, d.by), [he] = m.they, s = he === 'they' ? '' : 's';
    if (now && Math.abs(now.l - was.l) + Math.abs(now.t - was.t) >= 2) return d.by === 'player' ? '' : now.l + now.t < was.l + was.t ? `${he} may think worse of ${by}` : `${he} may think better of ${by}`;
    return pick(weigh(reader(plain, x))) !== pick(weigh(reader(T, x))) ? `it may change what ${he} mean${s} to do` : '';
}

/** Word worth carrying to this person, two at the most: warnings first, then whatever could change something. */
function wordFor(v, T, x) {
    const m = T.mind(x), me = T.mind('player'), name = nameOf(T, x), out = [];
    for (const d of me.deeds.filter(d => d.k === 'means' && d.by !== 'player' && T.clock - d.at < 4 * DAY)) {
        if (d.by === x) { if (!me.xp[`talk:${d.id}`]) out.push(row(`dissuade:${x}:${d.id}`, `Talk ${name} out of going to ${poss(nameOf(T, d.to))} for ${d.g}`, after('dissuade'))); }
        else if ((membersOf(T, d.to).includes(x) || T.houseFor(d.to) === m.h) && !d.told?.includes(x)) out.push(row(`warn:${x}:${d.id}`, `Warn ${name} that ${nameOf(T, d.by)} ${is(they(T, d.by)[0])} planning to come for ${d.g}`, after('warn', `${nameOf(T, d.by)} may hear who told`)));
    }
    const fresh = me.deeds.filter(d => d.k !== 'means' && !(d.by === 'player' && DEEDS[d.k].ill) && T.clock - d.at < RECENT && !d.told?.includes(x) && !inOnIt(T, m, d)).sort((a, b) => DEEDS[b.k].spice - DEEDS[a.k].spice).slice(0, 5);
    for (const d of fresh) {
        if (out.length >= 2) break;
        const reason = stirs(v, x, d); if (reason) out.push(row(`tell:${x}:${d.id}`, `Tell ${name} that ${deedText(T, d)}`, after('tell', reason)));
    }
    return out.slice(0, 2);
}

/** Taking from somebody's larder, where the larder is. Only what the player has seen there, and how it would go. */
function larderWays(T, h, spots) {
    const me = T.mind('player'), H = T.house(h);
    if (h === 'player' || H.beyond || !spots.includes(H.at)) return [];
    // A shop counter is in plain sight: what is not on it is not offered. Inside a house the player only has what they last saw.
    const g = ['bread', 'flour'].find(g => me.b[`${h}:${g}`]?.n > 0 && !(H.open && !T.amt(h, g))); if (!g) return [];
    const mins = formatDuration(errand(T, h, 'take'));
    const home = H.members.filter(x => T.placeOf(x) === H.at && !T.mind(x).go), up = home.filter(x => !T.asleep(T.mind(x))), n = Math.min(me.b[`${h}:${g}`].n, g === 'bread' ? 4 : 40), what = amount(g, n);
    if (!up.length) return [row(`take:${h}:${g}:${n}`, `Take ${what} ${home.length ? `while ${list(home.map(x => nameOf(T, x)))} ${home.length > 1 ? 'sleep' : 'sleeps'}` : 'while the house is empty'}`, `${mins} · they will count what is left in the morning`)];
    const against = home.reduce((k, x) => k + T.who(x).bold, 0), odds = clamp(50 + 6 * (strength() - against), 5, 95);
    return [row(`raid:${h}:${g}:${n}`, `Take ${what} in front of ${list(up.map(x => nameOf(T, x)))}`, `${formatDuration(errand(T, h, 'raid'))} · ${odds >= 70 ? 'nobody there could stop you' : odds >= 40 ? 'you might be stopped' : 'you would probably be stopped'}, and everyone will hear of it`)];
}

/** Everything the player can do with one person who is up and here. */
export function waysWith(v, T, x, own = {held, purse}) {
    const {held, purse} = own, m = T.mind(x), name = nameOf(T, x), H = T.mindHouse(x), out = [], topic = newsFor(T, m)[0];
    out.push(row(`ask:${x}`, topic ? `Hear what ${name} has to say` : `Ask ${name} how things are`, after('ask')));
    // Trade, with whoever has it to sell or coin to buy. Dunstan's is the shop counter.
    if (H.open && x !== 'dunstan' && T.placeOf(`h.${m.h}`) === T.placeOf(x)) {
        const refuses = (m.ties.player?.l ?? 0) <= -7;
        for (const [g, c] of Object.entries(H.sells)) if (BARN.includes(g)) {
            const spare = T.amt(m.h, g) - (g === 'flour' && H.mouths ? H.mouths * H.loaf * 2 : 0), most = Math.min(spare, Math.floor(purse() / c));
            for (const n of [...new Set([Math.min(g === 'bread' ? 1 : 5, spare), Math.min(g === 'bread' ? 4 : 30, most)])]) if (n > 0) out.push(row(`buy:${x}:${g}:${n}`, `Buy ${amount(g, n)}`, coins(n * c), refuses ? `${name} will not serve you.` : n * c > purse() ? 'You cannot pay for that.' : ''));
        }
        for (const [g, c] of Object.entries(H.buys)) if (BARN.includes(g) && held(g)) {
            const n = Math.min(held(g), Math.floor(T.amt(m.h, 'coin') / c));
            out.push(n > 0 ? row(`sell:${x}:${g}:${n}`, `Sell ${amount(g, n)}`, `+${coins(n * c)}`) : row(`sell:${x}:${g}:1`, `Sell ${g}`, '', `${name} has no coin to pay with.`));
        }
    }
    // A loaf is worth offering where bread is short, not to whoever just baked eight.
    if (held('bread') && H.mouths && (T.looksHungry(x) || T.amt(m.h, 'bread') < 3 * H.mouths)) out.push(row(`give:${x}`, `Give ${name} a loaf`, T.looksHungry(x) ? 'supper was missed in that house' : 'one of your loaves'));
    if (wouldWork(T, x)) out.push(row(`hire:${x}`, `Take ${name} on for half a day’s reaping`, coins(HALF_DAY_PAY), purse() < HALF_DAY_PAY ? 'You cannot pay for that.' : ''));
    out.push(...wordFor(v, T, x));
    return out;
}
/** Ways for one card, whoever is behind it: what can be done with them, and last what could be taken from their larder. */
export function cardWays(members) {
    const v = villageNow(), ports = villagePorts(), spots = spotsAt(ports.location()), T = outsideTurn(v.engine), groups = [];
    const near = members.filter(x => spots.includes(T.placeOf(x)) && !T.asleep(T.mind(x)) && !(T.mind(x).go && !spots.includes(T.mind(x).go.end ?? T.mind(x).go.to)));
    const lessons = near.map(x => lessonFrom(x)).filter(Boolean);
    for (const x of members) groups.push(groupCard(v, T, x, spots, purse));
    return {lines: [...new Set(groups.flatMap(g => g.lines))], ways: [...near.flatMap(x => waysWith(v, T, x)), ...lessons, ...groups.flatMap(g => g.ways)], dark: [...new Set(members.map(x => T.who(x).h))].flatMap(h => larderWays(T, h, spots))};
}
/** Who might be told what the barn holds: anyone here who does not know. */
export function barnTellings(T, people) {
    const g = BARN.filter(g => T.amt('player', g)).sort((a, b) => T.amt('player', b) - T.amt('player', a))[0]; if (!g) return [];
    const n = T.amt('player', g);
    return people.filter(x => { const knows = T.mind(x).b[`player:${g}`]; return !knows || Math.abs(knows.n - n) * 4 > n; }).slice(0, 2).map(x => row(`show:${x}:${g}`, `Tell ${nameOf(T, x)} about the ${g} in here`, after('show', 'word gets round')));
}

/** What somebody says of their own day when they have no news to pass on. Read off what they last did, or their own shelf. */
const QUIET = ['steal', 'raid', 'waylay', 'slander', 'undercut'];
function ownDay(v, x) {
    const T = outsideTurn(v.engine), name = nameOf(T, x), m = T.mind(x);
    const open = heardOf(v), e = open.list.findLast(e => e.by === x && !e.secret && T.clock - e.at < 2 * DAY && !QUIET.includes(e.way) && ['plan', 'done', 'fail', 'hurt', 'hungry', 'stalled'].includes(e.k)), said = e && why(open.engine, e.id);
    if (said) return `${name} tells you how things stand. ${said}`;
    const H = T.house(m.h); if (!H.mouths) return `${name} has nothing new to tell you.`;
    const days = Math.floor(T.amt(m.h, 'bread') / H.mouths);
    return `${name} says there is ${days ? `bread in the house for ${days === 1 ? 'one more day' : `${num(days)} days`}` : 'no bread in the house'}, and no news.`;
}

// ---- settling a choice ----

/** What an answer at the door takes out of the player's hands. */
export const need = (w, choice) => choice === 'leave' || choice === 'let' || choice === 'no' || choice === 'stand' || choice === 'call' ? null
    : {g: w.g, n: choice === 'feed' ? w.g === 'bread' ? 1 + w.with.length : Math.min(w.n, 10 * (1 + w.with.length)) : w.n};

const ops = (v, made) => { const engine = applyEngineOps(v.engine, made, 'player'); return change({...v, engine}, () => {}); };
const goTo = (v, x) => stand(v, v.engine.world.holders[x].place);
const jarBack = (v, plan, before) => { const left = amountIn(v, 'player', 'coin') - before; return left > 0 ? takeOut(v, plan, 'coin', left) : v; };
const lineFor = (v, id) => { const T = outsideTurn(v.engine); return {T, name: nameOf(T, id), he: they(T, id)[0], him: they(T, id)[1]}; };
const newest = (v, test) => annals(v).findLast(test);

const ACTS = {
    door(v, plan, id, choice) {
        const w = waiting(v.engine).find(r => r.id === id); if (!w) throw Error('They have gone.');
        v = stand(v, 'holding');
        if (choice === 'leave') return {v: change({...v, engine: leaveAtDoor(v.engine, id, true)}, () => {}), say: `You stay where you are and let ${lineFor(v, w.by).name} knock.`};
        const n = need(w, choice), jar = amountIn(v, 'player', 'coin');
        if (n) v = bringIn(v, plan, n.g, Math.max(0, n.n - amountIn(v, 'player', n.g)));
        v = ops(v, answer(v.engine, id, choice, {arms: strength(), pour: pourOp}));
        if (n?.g === 'coin') v = jarBack(v, plan, Math.max(0, jar - n.n));
        const e = newest(v, r => r.choice === choice && r.x === 'player') ?? {}, {name, he, him} = lineFor(v, w.by), all = list([w.by, ...w.with].map(x => lineFor(v, x).name)), what = e.n ? amount(e.g, e.n) : '';
        const reaped = e.reaped ? ` ${cap(he)} ${he === 'they' ? 'reap' : 'reaps'} ${amount('grain', e.reaped)} into your barn.` : '';
        const say = {yes: w.kind === 'borrow' ? `You lend ${name} ${what}. ${cap(he)} will bring it back within the week.` : `You take ${name} on for ${what}.${reaped}`, work: `You give ${name} ${what} for the work.${reaped}`,
            give: `You give ${name} ${what} and ask for nothing.`, no: `You say no. ${name} goes home.`, feed: `You hand out ${what} and stand talking until ${w.with.length ? 'they go' : `${he} ${he === 'they' ? 'go' : 'goes'}`} home.`,
            stand: e.no ? `You stand in the doorway. ${all} ${w.with.length ? 'look' : 'looks'} at you, then at the ground, and ${w.with.length ? 'go' : 'goes'} home with nothing.` : `You stand in the doorway and they come through anyway. They carry off ${what}.`,
            let: what ? `You let it go. ${all} ${w.with.length ? 'leave' : 'leaves'} with ${what}.` : 'You let them look. There was nothing to take.', call: `You say ${poss(name)} name out loud. ${cap(he)} ${he === 'they' ? 'stop' : 'stops'}, and you watch ${him} walk home.`}[choice];
        return {v, say};
    },
    ask(v, plan, x) {
        v = goTo(v, x);
        const before = v.engine.world.clock;
        v = change(v, T => { const m = T.write(x), me = T.write('player'); for (const t of topics(T, m, me)) if (tell(T, m, me, t)) return; });
        const said = overheard(v.engine, v.engine.world.holders[x].place, {since: 0}).findLast(r => r.who === x && r.to === 'player' && r.at === before);
        return {v, minutes: TALK.ask, say: said ? said.text.replace(/, to you:/, ':') : ownDay(v, x)};
    },
    buy(v, plan, x, g, n) {
        n = Number(n); v = goTo(v, x);
        const T = outsideTurn(v.engine), h = T.who(x).h, H = T.house(h), c = H.sells[g];
        if (c === undefined || T.amt(h, g) < n) throw Error('There is not that much left.');
        if ((T.mind(x).ties.player?.l ?? 0) <= -7) throw Error(`${nameOf(T, x)} will not serve you.`);
        v = bringIn(v, plan, 'coin', n * c);
        v = change(v, T => { T.move('player', h, 'coin', n * c, 'sold'); T.move(h, 'player', g, n, 'sold'); });
        return {v: takeOut(v, plan, g, n, g === 'bread' ? 'Fresh bread' : undefined), say: `You buy ${amount(g, n)} for ${coins(n * c)}.`};
    },
    sell(v, plan, x, g, n) {
        n = Number(n); v = goTo(v, x);
        const T = outsideTurn(v.engine), h = T.who(x).h, c = T.house(h).buys[g];
        if (c === undefined || T.amt(h, 'coin') < n * c) throw Error(`${nameOf(T, x)} cannot pay for that much.`);
        // Out of the pack and over the counter: nobody learns what is in a barn from it.
        v = bringIn(v, plan, g, n);
        v = change(v, T => { T.move('player', h, g, n, 'sold'); T.move(h, 'player', 'coin', n * c, 'sold'); T.wake(x, T.clock + 1); });
        return {v: takeOut(v, plan, 'coin', n * c), say: `You sell ${amount(g, n)} for ${coins(n * c)}.`};
    },
    give(v, plan, x) {
        v = bringIn(goTo(v, x), plan, 'bread', 1);
        v = ops(v, playerDoes(v.engine, {pour: pourOp, do: 'give', to: x, g: 'bread', n: 1}));
        const {name, he, him} = lineFor(v, x); return {v, say: `You give ${name} a loaf. It goes into ${he === 'they' ? 'their' : him === 'her' ? 'her' : 'his'} larder.`};
    },
    hire(v, plan, x) {
        v = goTo(v, x); if (!wouldWork(outsideTurn(v.engine), x)) throw Error(`${lineFor(v, x).name} has something else to do.`);
        v = bringIn(v, plan, 'coin', HALF_DAY_PAY);
        const before = amountIn(v, 'player', 'grain');
        v = ops(v, playerDoes(v.engine, {pour: pourOp, do: 'hire', to: x, g: 'coin', n: HALF_DAY_PAY}));
        return {v, say: `${lineFor(v, x).name} reaps ${amount('grain', amountIn(v, 'player', 'grain') - before)} and carries it to your barn.`};
    },
    tell(v, plan, x, deed) { v = goTo(v, x); return {v: ops(v, playerDoes(v.engine, {pour: pourOp, do: 'tell', to: x, deed})), minutes: TALK.tell, say: `${lineFor(v, x).name} hears you out.`}; },
    warn(v, plan, x, deed) { v = goTo(v, x); return {v: ops(v, playerDoes(v.engine, {pour: pourOp, do: 'warn', to: x, deed})), minutes: TALK.warn, say: `${lineFor(v, x).name} thanks you for the warning.`}; },
    dissuade(v, plan, x, deed) {
        v = goTo(v, x);
        const had = v.engine.world.holders[x].state[P].plan?.id;
        v = ops(v, playerDoes(v.engine, {pour: pourOp, do: 'dissuade', to: x})); v = change(v, T => { T.write('player').xp[`talk:${deed}`] = [0, T.clock]; });
        const {name, he} = lineFor(v, x), now = v.engine.world.holders[x].state[P].plan?.id;
        return {v, minutes: TALK.dissuade, say: had && now !== had ? `${name} listens. ${cap(he)} will let it go.` : `${name} hears you out and says neither yes nor no.`};
    },
    show(v, plan, x, g) {
        v = goTo(v, x);
        v = change(v, T => { const me = T.write('player'), key = `player:${g}`; learnStore(T, me, key, {n: T.amt('player', g), at: T.clock, from: 'eyes', root: 'player', sure: 96}); tell(T, me, T.write(x), {key, row: me.b[key]}); T.wake(x, T.clock + 1); });
        return {v, minutes: TALK.show, say: `Now ${lineFor(v, x).name} knows about the ${g}.`};
    },
    put(v, plan, g, n) {
        n = Number(n); v = stand(bringIn(v, plan, g, n), 'holding');
        const T = outsideTurn(v.engine), seenBy = T.at('holding').filter(x => x !== 'player' && !T.asleep(T.mind(x)));
        if (seenBy.length) v = ops(v, playerDoes(v.engine, {pour: pourOp, do: 'store', g, n, seenBy}));
        return {v, say: `You carry ${amount(g, n)} into the barn. ${seenBy.length ? `${list(seenBy.map(x => nameOf(T, x)))} saw you do it.` : 'Nobody was about.'}`};
    },
    out(v, plan, g, n) { n = Number(n); return {v: takeOut(stand(v, 'holding'), plan, g, n), say: g === 'coin' ? `You take the ${coins(n)}.` : `You take ${amount(g, n)} out of the barn.${g === 'bread' ? ' It has gone stale in there.' : ''}`}; },
    take: (v, plan, h, g, n) => robbed(v, 'take', h, g, Number(n)),
    raid: (v, plan, h, g, n) => robbed(v, 'raid', h, g, Number(n)),
    douse(v, plan, id) { v = douse(v, id); return {v, say: v.engine.world.holders[id].properties.burning ? 'It hisses, and it is still burning.' : 'The fire goes out.'}; },
    read: v => ({v: {...v, news: null}, say: ''}),
    // ---- groups: each is one act on a real person or a real box, and they answer in their own time ----
    gdoor(v, plan, id, choice) {
        const w = groupCalls(v).find(r => r.id === id); if (!w) throw Error('They have gone.');
        if (w.urgent) v = stand(v, 'holding');
        const n = w.need?.on === choice ? w.need : null; if (n) v = bringIn(v, plan, n.g, Math.max(0, n.n - amountIn(v, 'player', n.g)));
        v = ops(v, answerGroup(v.engine, id, choice));
        return {v, say: w.kind === 'join' ? choice === 'yes' ? `You tell ${w.who} yes.` : `You tell ${w.who} no.` : n ? `You hand over ${amount(n.g, n.n)}.` : choice === 'yes' ? `You tell ${w.who} yes.` : `You say no. ${w.who} looks at you a while, and goes.`};
    },
    gjoin(v, plan, g, x) { v = goTo(v, x); return {v: ops(v, playerGroup(v.engine, {do: 'join', id: g, to: x})), minutes: TALK.gjoin, say: `You ask ${lineFor(v, x).name}, who will have to think about it.`}; },
    gleave: (v, plan, g) => ({v: ops(v, playerGroup(v.engine, {do: 'leave', id: g})), say: 'You say you are done with it.'}),
    gput(v, plan, g, good, n) { v = atBox(v, g); n = Number(n); v = bringIn(v, plan, good, Math.max(0, n - amountIn(v, 'player', good))); return {v: ops(v, playerGroup(v.engine, {do: 'put', id: g, g: good, n})), say: `You put ${amount(good, n)} in the box.`}; },
    gtake(v, plan, g, good, n) {
        v = atBox(v, g); const had = amountIn(v, 'player', good); v = ops(v, playerGroup(v.engine, {do: 'take', id: g, g: good, n: Number(n)}));
        const got = amountIn(v, 'player', good) - had; return {v: takeOut(v, plan, good, got), say: `You take ${amount(good, got)} out of the box.`};
    },
    gpropose(v, plan, g, k) { v = atMeeting(v, g); return {v: ops(v, playerGroup(v.engine, {do: 'propose', id: g, k})), minutes: TALK.gpropose, say: 'You say it. They look at one another.'}; },
    goffer(v, plan, g, x, n) { v = goTo(v, x); n = Number(n); v = bringIn(v, plan, 'coin', Math.max(0, n - amountIn(v, 'player', 'coin'))); return {v: ops(v, playerGroup(v.engine, {do: 'offer', id: g, to: x, n})), say: `You make ${lineFor(v, x).name} the offer. The ${n} coins stay in your barn until there is an answer.`}; },
    gtell(v, plan, g, x, about) { v = goTo(v, x); return {v: ops(v, playerGroup(v.engine, {do: 'tell', id: g, to: x, about})), minutes: TALK.gtell, say: `${lineFor(v, x).name} hears you out, and asks who else knows.`}; },
    graise: (v, plan, want, x = null) => { v = stand(v, 'lane'); return {v: ops(v, playerGroup(v.engine, {do: 'raise', want, x})), minutes: TALK.graise, say: 'You say it out loud. Now it is a thing that has been said.'}; },
    gsit(v, plan, g, h) { v = stand(v, outsideTurn(v.engine).house(h).at); return {v: ops(v, playerGroup(v.engine, {do: 'sit', id: g, h})), minutes: 120, say: 'You sit in the doorway for two hours, until somebody else takes over.'}; },
};
const groupOf = (v, id) => v.engine.world.holders['v.groups'].state[PACKS.groups].list.find(g => g.id === id);
const atMeeting = (v, id) => { const g = groupOf(v, id); if (!g) throw Error('There is nothing of the kind any more.'); return stand(v, g.meet.place); };
const atBox = (v, id) => { const box = v.engine.world.holders[groupOf(v, id)?.box]; if (!box) throw Error('The box is gone.'); return stand(v, box.place); };
function robbed(v, how, h, g, n) {
    const T = outsideTurn(v.engine), H = T.house(h), minutes = errand(T, h, how), where = T.view.state(H.at).name;
    v = stand(v, H.at);
    // Nothing there is nothing taken: no theft, no raid, and the player now knows the shelf is bare.
    if (!T.amt(h, g)) return {minutes, v: change(v, T => learnStore(T, T.write('player'), `${h}:${g}`, {n: 0, at: T.clock, from: 'eyes', root: 'player', sure: 96})), say: `You get to the shelf at ${where} and there is no ${g} on it. You come away with nothing.`};
    const before = amountIn(v, 'player', g);
    v = ops(v, playerDoes(v.engine, {pour: pourOp, do: how, to: h, g, n, arms: strength()}));
    if (how === 'take' && amountIn(v, 'player', g) > before) v = mark(v, {k: 'took', key: `${h}:${g}`});
    const got = amountIn(v, 'player', g) - before;
    return {v, minutes, say: got ? how === 'take' ? `You take ${amount(g, got)} from ${where} and carry ${got === 1 ? 'it' : 'them'} to your barn. Nobody saw.` : `You carry ${amount(g, got)} out of ${where} to your barn. They all saw your face.`
        : how === 'take' ? 'Somebody was awake after all. You leave with nothing.' : `They stand in the way and you leave with nothing. It will be all over the lane by noon.`};
}

/** Carry out one offered way, by its id. Returns the line that says what came of it. */
export function villageAct(id) {
    const [kind, ...rest] = id.split(':');
    if (!Object.hasOwn(ACTS, kind)) throw Error('That is not something you can do here.');
    return settle((v, plan) => ACTS[kind](v, plan, ...rest));
}
