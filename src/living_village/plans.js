// Want and means. Every way of getting something is a row in WAYS: what options a person can think of
// from what they believe, and a quote that runs the way on the world as they believe it to be. One
// `worth` weighs every quote, every request put to somebody and every change of mind, so a dislike, a
// thin purse or an empty shelf works on all of them without being written into any. The player's quote
// is the same call (quoteWay). The kernel's quote (AGC3) copies a working per step; a person here
// weighs some forty ways at a sitting, so this keeps its shape (ok, reason, odds, effects) without the copies.
import {DAY, stock} from './vocabulary.js';
import {clamp, near0, tieOf, sureNow, membersOf, memory, DEEDS} from './word.js';

// Pulls are whole numbers on one scale: 100 is a person with nothing to eat. Tables are [amount, pull], read in between.
const HUNGER = [[0, 100], [10, 58], [20, 30], [30, 13], [40, 7], [60, 3], [90, 0]];    // tenths of a day of food left
const PURSE = [[0, 58], [15, 44], [30, 32], [60, 19], [100, 11], [200, 5], [400, 1], [700, 0]];   // purse as a share of a week's coin
const FILL = [[0, 0], [25, 12], [50, 20], [75, 25], [100, 28], [150, 30]];                        // stock against what the house likes to keep
export function table(rows, x) {
    if (x <= rows[0][0]) return rows[0][1];
    for (let i = 1; i < rows.length; i++) if (x <= rows[i][0]) {
        const [a, p] = rows[i - 1], [b, q] = rows[i];
        return p + near0((q - p) * (x - a) / (b - a));
    }
    return rows.at(-1)[1];
}

/** Tenths of a day a house can eat for on what it holds. Flour and grain count only where there is an oven. */
export function foodDays(H, goods) {
    if (!H.mouths) return 999;
    const loaves10 = 10 * goods('bread') + (H.oven ? Math.floor(10 * goods('flour') / H.loaf) + Math.floor(4 * goods('grain') / H.loaf) : 0);
    return Math.floor(loaves10 * (H.ration ? 3 : 2) / 2 / H.mouths);
}

/** What a set of holdings is worth to a person, in three parts: food, coin, and the stock of their trade. */
function holdings(C, goods) {
    const {m, H} = C, kept = H.keep ?? {};
    let coin = goods('coin'), stockPull = 0;
    for (const g of ['bread', 'flour', 'grain', 'wood', 'cloth', 'stool']) {
        const n = goods(g);
        if (H.makes?.[g]) { stockPull += Math.floor(table(FILL, Math.floor(100 * n / H.makes[g])) / 4); coin += Math.floor(n * C.bid(g) / 10); }   // made to be sold: worth more gone
        else if (kept[g]) stockPull += near0(table(FILL, Math.floor(100 * n / kept[g])) * m.tr.craft * (H.sells?.[g] ? 2 : 1) / 8);   // what the house sells matters more than what it is made from
        else if (n && !(H.mouths && (g === 'bread' || H.oven && (g === 'flour' || g === 'grain')))) coin += Math.floor(n * C.bid(g) * 7 / 10);
    }
    return {food: H.mouths ? -table(HUNGER, foodDays(H, goods)) * (H.mouths > 1 ? 5 : 4) / 4 : 0,
        coin: -near0(table(PURSE, Math.floor(100 * coin / H.spend)) * m.tr.thrift / 5), stock: stockPull};
}

/** The one scale. fx: goods {g: change}, wrong, stand, hurt, owe, pride, mins, tired, to {person: size}, dream. */
export function worth(C, fx) {
    const {m} = C, terms = [], add = (k, v, x) => { v = near0(v); if (v) terms.push([k, v, ...(x !== undefined ? [x] : [])]); };
    if (fx.goods) {
        const was = holdings(C, g => C.own(g)), is = holdings(C, g => Math.max(0, C.own(g) + (fx.goods[g] ?? 0)));
        for (const k of ['food', 'coin', 'stock']) add(k, is[k] - was[k]);
    }
    const days = foodDays(C.H, g => C.own(g)), desperate = days >= 20 ? 0 : days >= 10 ? 1 : Math.min(5, 1 + (C.H.missed ?? 0));   // each night without supper makes it matter less
    add('wrong', -(fx.wrong ?? 0) * m.tr.honest * (6 - desperate) / 50);
    add('stand', (fx.stand ?? 0) * m.tr.proud * (fx.stand < 0 ? 6 - desperate : 6) / 36);     // an empty stomach cares less who is looking
    add('fear', -(fx.hurt ?? 0) * (12 - m.tr.bold + (m.hurt ? 4 : 0)) / 10);
    add('owe', -(fx.owe ?? 0) * m.tr.proud / 6);
    add('pride', (fx.pride ?? 0) * m.tr.craft / 6);
    add('dream', fx.dream ?? 0);
    add('effort', -Math.floor((fx.mins ?? 0) / 60) - (fx.tired ?? 0));
    for (const [who, size] of Object.entries(fx.to ?? {})) {
        const {l} = tieOf(m, who);
        add('tie', size * (size > 0 ? 2 * l + m.tr.warm - 3 : l > 0 ? 3 * l : l * m.tr.spite / 4) / 10, who);
    }
    terms.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return {v: terms.reduce((n, t) => n + t[1], 0), terms};
}

/** A person's reading of their world: own holdings are true, everything else is what they believe. */
export function reader(T, id) {
    const m = T.mind(id), H = T.house(m.h), now = T.clock;
    const C = {T, m, id, H, now, day: Math.floor(now / DAY), mod: now % DAY, here: T.placeOf(id),
        own: g => T.held(m.h, g),
        via: at => { const h = H.at, here = T.placeOf(id); return now + T.walk(here, h) + T.walk(h, at); },      // the way there by way of home, with something to fetch
        know: (house, g) => { const key = `${house}:${g}`, row = m.b[key]; return row ? {key, ...row, sure: sureNow(row, now)} : null; },
        bid: g => BIDS(T)[g] ?? 0,
        walk: to => T.walk(T.placeOf(id), to),
        used: key => { const x = m.xp[key]; return x ? near0(x[0] / (1 + Math.floor((now - x[1]) / (10 * DAY)))) : 0; },   // experience fades by half in ten days
        days: () => foodDays(H, g => T.amt(m.h, g) + T.inHand(m.h, g)),
        promises: () => T.record('promises').list, friends: () => T.people().filter(x => x !== id && T.who(x).h !== m.h)};
    return C;
}
// What a thing fetches: the best standing offer any house on foot makes. Everybody on a small lane knows these.
const BIDS = T => T.memo('bids', () => {
    const out = {};
    for (const h of T.houses()) for (const [g, c] of Object.entries(T.houseRow(h).buys ?? {})) out[g] = Math.max(out[g] ?? 0, c);
    return out;
});

/** Where and when to find someone: here now, minding their trade, at the well at noon, or home in the evening. */
export function meeting(C, who, after = C.now) {
    const {T} = C, x = {...T.who(who), id: who}, home = T.houseRow(x.h).at;
    if (T.placeOf(who) === C.here && !T.asleep(T.mind(who)) && after === C.now) return {at: C.here, t: C.now};
    if (T.houseRow(x.h).player) return next(C, home, 420, 1200, after);
    if (x.keeps === 'cart') return T.houseHere(x.h) ? next(C, T.placeOf(who), 600, 930, after) : null;
    const rows = T.slots(x.keeps), at = rows.findLastIndex(r => r[1] === 'home'), shut = rows[at][0] - 30, open = rows.find(r => r[1] === 'work')[0] + 30;
    const options = [next(C, home, rows[at][0] + 20, (rows[at + 1]?.[0] ?? DAY) - 30, after)];
    if (x.keeps === 'shop') options.push(next(C, home, open, shut, after));
    const noon = next(C, 'lane', ...T.noon(), after);
    if (T.atWell(x, Math.floor(noon.t / DAY))) options.push(noon);
    return options.reduce((a, b) => b.t < a.t ? b : a);
}
// The first minute from `after` inside a window of the day that leaves time to walk there.
function next(C, at, from, to, after = C.now) {
    const walk = C.walk(at), day = Math.floor(after / DAY);
    for (let d = day; ; d++) {
        const t = Math.max(d * DAY + from, after, C.now + walk);
        if (t <= d * DAY + to) return {at, t};
    }
}
const tonight = (C, at, mod) => { const t = C.day * DAY + mod + (C.mod > mod - 180 ? DAY : 0); return {at, t: Math.max(t, C.now + C.walk(at))}; };

/** Pick it up at home first. Two arms hold so much. */
const HOLDS = {bread: 48, flour: 48, grain: 48, wood: 12, cloth: 12, stool: 5};
const load = (C, g, n) => ({do: 'load', at: C.H.at, t: C.now + C.walk(C.H.at), g, n: Math.min(n, HOLDS[g])});
const no = reason => ({ok: false, no: reason, rests: []});
const like = (C, x) => tieOf(C.m, x).l;
const broke = (C, to) => C.promises().filter(p => p.by === C.id && p.broken && (!to || p.to === to)).length;
// How likely a neighbour is to say yes, as the asker sees it: how they get on, what was refused or broken before, and what the neighbour holds.
function yes(C, x, g, n, base) {
    const row = g && C.know(C.T.who(x).h, g);
    const holds = !g ? 0 : !row ? -12 : row.n < n ? -45 : row.n < 2 * n ? -8 : 14;
    return clamp(base + 5 * like(C, x) + holds + 3 * C.used(`ask:${x}`) - 30 * broke(C, x), 3, 95);
}
// Nobody goes to a newcomer's door over food unless they have seen or been told that there is some.
const heardOf = C => ['bread', 'flour', 'grain'].some(g => C.know('player', g)?.n > 0);
const headOf = (T, h) => T.houseRow(h).members[0];
const needLoaves = (C, days) => Math.max(0, Math.ceil((days * 10 - C.days()) * C.H.mouths / 10));
const edible = C => C.H.oven ? ['bread', 'flour'] : ['bread'];
const guardWord = C => C.m.deeds.find(d => d.k === 'hurt' && C.now - d.at < 9 * DAY);
const watchman = T => T.record('scene').watch.to;

// WAYS: options(C) lists what comes to mind; quote(C, o) runs one on belief. `slow` ways are weighed only when a want is pressing.
export const WAYS = {
    buy: {
        // Bread or flour to eat, or the stock of a trade, from anyone known to sell it. A far seller is "elsewhere".
        options: C => sellers(C).flatMap(({h, g}) => {
            const food = edible(C).includes(g) && !C.H.sells?.[g], each = g === 'bread' ? 1 : C.H.loaf;
            const most = Math.max(food ? needLoaves(C, 3) * each : 0, C.H.keep?.[g] && !C.H.sells?.[g] ? C.H.keep[g] - C.own(g) : 0);
            const c = C.know(h, g).c, can = Math.min(most, C.know(h, g).n, Math.floor(C.own('coin') / c));
            return can > 0 ? [...new Set([can, Math.ceil(can / 2)])].map(n => ({h, g, n})) : food && most ? [{h, g, n: Math.min(most, each)}] : [];
        }),
        quote: (C, o) => {
            const row = C.know(o.h, o.g), H = C.T.houseRow(o.h), who = headOf(C.T, o.h);
            if (!row || row.c === undefined) return no('nobody sells it');
            if (H.beyond && !C.T.houseHere(o.h)) return no('the cart is not in');
            if (C.now - (C.m.xp[`shut:${o.h}`]?.[1] ?? -9 * DAY) < 4 * DAY) return no('they will not serve them there');
            if (row.n < 1) return {...no(`bare`), rests: [row.key]};
            if (row.c * o.n > C.own('coin')) return {...no('the price is past the purse'), rests: [row.key, 'coin']};
            if (row.n < o.n) return {...no('not enough of it left'), rests: [row.key]};
            const at = H.beyond ? 'lane' : H.at, when = next(C, at, H.beyond ? 600 : 420, H.beyond ? 940 : 1070);
            const off = C.m.deeds.some(d => d.k === 'mouldy' && C.T.houseFor(d.by) === o.h && C.now - d.at < 6 * DAY) ? 30 : 0;     // the last lot had grey spots on it
            return {ok: true, p: clamp(row.sure + 3 * tieOf(C.m, who).t - 6 - off, 15, 97), fx: {goods: {[o.g]: o.n, coin: -o.n * row.c}, mins: 2 * C.walk(at), to: {[who]: 2}},
                bad: {mins: 2 * C.walk(at)}, rests: [row.key], steps: [{do: 'buy', ...when}]};
        }},
    bake: {
        // Flour at home and an oven to put it in.
        options: C => C.H.oven && !C.H.sells?.bread && C.own('flour') >= C.H.loaf && C.own('bread') < 4 * C.H.mouths ? [{n: Math.min(8, Math.floor(C.own('flour') / C.H.loaf))}] : [],
        quote: (C, o) => ({ok: true, p: 96, fx: {goods: {}, mins: 120, pride: 2, dream: 3 + Math.max(0, 14 - 5 * Math.floor(C.own('bread') / C.H.mouths))}, bad: {}, rests: [],
            steps: [{do: 'bake', at: C.H.at, t: C.now + C.walk(C.H.at), mins: 120}]})},
    mill: {
        options: C => C.H.oven && !C.H.buys?.grain && C.own('grain') >= 20 && C.own('flour') < 5 * C.H.loaf ? [{h: grinder(C), n: Math.min(48, C.own('grain'))}].filter(o => o.h) : [],
        quote: (C, o) => {
            const at = C.T.houseRow(o.h).at, stopped = C.m.deeds.find(d => d.k === 'stalled' && C.now - d.at < 4 * DAY);
            if (stopped) return {...no('the wheel is stopped'), rests: [stopped.id]};
            return {ok: true, p: 88, fx: {goods: {grain: -o.n, flour: Math.floor(o.n * 4 / 5)}, mins: 60 + 2 * C.walk(at), dream: 8 + (C.own('bread') < 3 * C.H.mouths ? 12 : 0)}, bad: {mins: 60}, rests: [], steps: [load(C, 'grain', o.n), {do: 'mill', ...next(C, at, 420, 1020, C.via(at))}]};
        }},
    sell: {
        options: C => C.H.mouths ? ['stool', 'grain', 'flour', 'wood'].flatMap(g => {
            const spare = C.own(g) - (C.H.keep?.[g] && g !== 'stool' ? Math.floor(C.H.keep[g] * 6 / 10) : 0) - (C.H.oven && !C.H.sells?.flour && g !== 'wood' && g !== 'stool' ? 30 : 0);
            return spare < (g === 'stool' ? 1 : g === 'wood' ? 3 : 10) ? [] : C.T.houses().filter(h => h !== C.m.h && C.T.houseRow(h).buys?.[g] && (!C.T.houseRow(h).beyond || C.T.houseHere(h)))
                .map(h => ({h, g, n: Math.min(spare, HOLDS[g])}));
        }).concat(C.H.sells?.bread && C.own('bread') > 4 ? C.T.houses().filter(h => C.T.houseRow(h).beyond && C.T.houseHere(h)).map(h => ({h, g: 'bread', n: Math.min(48, C.own('bread') - 2 * C.H.mouths)})) : []) : [],
        quote: (C, o) => {
            const H = C.T.houseRow(o.h), c = H.buys[o.g], at = H.beyond ? 'lane' : H.at;
            // The baker can send the whole shelf to Town. It pays by the gap in price, and the people who eat from that shelf go short.
            if (o.g === 'bread') return {ok: true, p: 90, fx: {goods: {bread: -o.n, coin: o.n * c}, dream: Math.trunc((c - C.H.sells.bread) * o.n / 6), stand: -6, to: Object.fromEntries(C.friends().filter(x => { const X = C.T.mindHouse(x); return X.mouths && !X.oven; }).map(x => [x, -7]))}, bad: {}, rests: [], steps: [load(C, 'bread', o.n), {do: 'sell', ...next(C, at, 600, 945, C.via(at))}]};
            return {ok: true, p: 85, fx: {goods: {[o.g]: -o.n, coin: o.n * c}, mins: 2 * C.walk(at), dream: 5, to: {[headOf(C.T, o.h)]: 2}}, bad: {mins: 30}, rests: [], steps: [load(C, o.g, o.n), {do: 'sell', ...next(C, at, H.beyond ? 600 : 420, H.beyond ? 945 : 1050, C.via(at))}]};
        }},
    ration: {
        options: C => C.H.mouths && !C.H.ration && C.days() < 20 ? [{}] : [],
        quote: C => { const d = C.days(); return {ok: true, p: 100, fx: {tired: 9, dream: table(HUNGER, d) - table(HUNGER, Math.floor(d * 3 / 2)), stand: -1}, bad: {}, rests: [], steps: [{do: 'ration', at: C.here, t: C.now}]}; }},
    hire: {
        // A half day's work for somebody who has more of it than hands, paid in food or coin.
        slow: true, options: C => C.m.hurt ? [] : C.friends().filter(x => C.T.mindHouse(x).player ? heardOf(C) && C.T.qty('field.crop', stock('grain')) >= 12 : (C.T.mindHouse(x).works ?? []).length).flatMap(x => edible(C).slice(0, 1).concat('coin').map(g => ({x, g, n: g === 'coin' ? 60 : 2}))),
        quote: (C, o) => {
            const m = meeting(C, o.x); if (!m) return no('they are away');
            return {ok: true, p: yes(C, o.x, o.g, o.n, 44), fx: {goods: {[o.g]: o.n}, mins: 260, to: {[o.x]: 2}}, bad: {mins: 30, stand: -2}, rests: rowKeys(C, o.x, o.g), steps: [{do: 'ask', ...m}, {do: 'toil', at: null, t: null, mins: 240}]};
        }},
    borrow: {
        slow: true, options: C => credit(C).concat(C.friends().flatMap(x => edible(C).filter(g => g === 'bread' ? C.know(C.T.who(x).h, g) || like(C, x) >= 2 && !C.T.mindHouse(x).player : C.T.mindHouse(x).oven).map(g => ({x, g, n: Math.min(6, Math.max(2, needLoaves(C, 4))) * (g === 'flour' ? C.H.loaf : 1)})))),
        quote: (C, o) => {
            const m = meeting(C, o.x); if (!m) return no('they are away');
            const old = C.promises().find(p => p.by === C.id && p.to === o.x && p.kind === 'loan');
            if (old) return no('they already owe there');
            if (o.c) return {ok: true, p: yes(C, o.x, o.g, o.n, 48), fx: {goods: {[o.g]: o.n}, dream: 10, owe: 8, mins: 2 * C.walk(m.at)}, bad: {stand: -5, mins: 30}, rests: rowKeys(C, o.x, o.g), steps: [{do: 'ask', ...m}]};
            return {ok: true, p: yes(C, o.x, o.g, o.n, 52), fx: {goods: {[o.g]: o.n}, owe: 14, stand: -1, mins: 2 * C.walk(m.at)}, bad: {stand: -5, mins: 30}, rests: rowKeys(C, o.x, o.g), steps: [{do: 'ask', ...m}]};
        }},
    beg: {
        slow: true, options: C => C.friends().filter(x => like(C, x) >= 1 && (!C.T.mindHouse(x).player || heardOf(C)) || (C.know(C.T.who(x).h, 'bread')?.n ?? 0) > 20).map(x => ({x, g: 'bread', n: 2})),
        quote: (C, o) => {
            const m = meeting(C, o.x); if (!m) return no('they are away');
            return {ok: true, p: yes(C, o.x, o.g, o.n, 38), fx: {goods: {[o.g]: o.n}, stand: -9, mins: 2 * C.walk(m.at)}, bad: {stand: -12, mins: 30}, rests: rowKeys(C, o.x, o.g), steps: [{do: 'ask', ...m}]};
        }},
    pool: {
        // One brings the flour or its price, one has the oven, and they split what comes out.
        slow: true, options: C => C.H.oven ? [] : C.friends().filter(x => C.T.mindHouse(x).oven).flatMap(x => { const f = flourAt(C, x); return f ? [{x, h: f.h, g: 'bread', n: 4, c: f.c}] : []; }),
        quote: (C, o) => {
            const m = meeting(C, o.x), row = C.know(o.h, 'flour'), f = 6 * C.H.loaf, cost = f * o.c; if (!m) return no('they are away');
            if (cost > C.own('coin')) return {...no('the flour is past the purse'), rests: [row.key]};
            if (row.n < f) return {...no('there is not that much flour'), rests: [row.key]};
            return {ok: true, p: yes(C, o.x, null, 0, 62), fx: {goods: {bread: o.n, coin: -cost}, mins: 200, to: {[o.x]: 6}}, bad: {mins: 40}, rests: [row.key],
                steps: [{do: 'ask', ...m}, ...(o.h === C.T.who(o.x).h ? [] : [{do: 'fetch', at: C.T.houseRow(o.h).at, t: null}]), {do: 'poolbake', at: C.T.mindHouse(o.x).at, t: null, mins: 150}]};
        }},
    steal: {
        slow: true, options: C => larders(C).map(r => ({h: r.h, g: r.g, n: Math.min(r.n, r.g === 'bread' ? 4 : 40)})),
        quote: (C, o) => {
            const row = C.know(o.h, o.g), H = C.T.houseRow(o.h), head = headOf(C.T, o.h); if (!row) return no('they know of nothing there');
            const lame = guardWord(C), when = tonight(C, H.at, 90 + (C.T.seedOf(C.id) % 4) * 25), g = watchman(C.T);
            const waits = C.m.deeds.find(d => d.k === 'means' && d.to === o.h && C.now - d.at < 5 * DAY && d.by === C.id);
            const seen = clamp(14 + 6 * H.members.length + (g === C.id ? -6 : lame ? 2 : 14) + (waits ? 30 : 0) - 2 * C.m.tr.bold - 4 * C.used('steal'), 4, 90), shut = C.now - (C.m.xp[`bolt:${o.h}`]?.[1] ?? -99 * DAY) < 20 * DAY || C.m.deeds.some(d => d.k === 'bolted' && C.now - d.at < 20 * DAY && C.T.houseFor(d.by) === o.h) ? 4 : 1;
            return {ok: true, p: clamp((100 - seen - (100 - row.sure) / 3) / shut | 0, 3, 95), seen, fx: {goods: {[o.g]: o.n}, wrong: wrongOf(C, o.h, row, o.n, 95), hurt: 10, mins: 60 + 2 * C.walk(H.at), to: {[head]: -8}},
                bad: {wrong: Math.floor(wrongOf(C, o.h, row, o.n, 95) / 2), stand: -26, hurt: 18, to: {[head]: -4}}, rests: [row.key, ...(lame ? [lame.id] : [])], steps: [{do: 'latch', ...when}, {do: 'take', at: when.at, t: when.t + 2}]};
        }},
    raid: {
        // Not by stealth: enough people in a doorway that nobody argues. It needs company, and company can say no.
        slow: true, options: C => larders(C).filter(r => r.n >= (r.g === 'bread' ? 6 : 50)).flatMap(r => { const w = company(C, r.h); return w.length ? [{h: r.h, g: r.g, n: Math.min(r.n, (r.g === 'bread' ? 4 : 40) * (w.length + 1)), with: w}] : []; }),
        quote: (C, o) => {
            const row = C.know(o.h, o.g), H = C.T.houseRow(o.h), head = headOf(C.T, o.h); if (!row) return no('they know of nothing there');
            const lame = guardWord(C), g = watchman(C.T), sure = [C.id, ...o.with], share = Math.floor(o.n / sure.length);
            const arms = sure.reduce((n, x) => n + C.T.who(x).bold, 0), against = H.members.length * 5 + (sure.includes(g) || H.members.includes(g) ? 0 : lame ? 1 : 5);       // the watch can only be in one place
            const first = meeting(C, o.with[0]); if (!first) return no('there is nobody to go with');
            const asks = o.with.map((x, i) => ({do: 'ask', who: x, ...(i ? {at: null, t: null} : first)}));
            const night = tonight(C, C.H.at, 1290), later = Math.max(night.t, first.t + 240), t = later % DAY < 200 ? later : Math.floor(later / DAY) * DAY + 1290 + (later % DAY > 1290 ? DAY : 0);
            return {ok: true, p: clamp(46 + 5 * (arms - against) + (row.sure - 80) / 2 | 0, 5, 92), fx: {goods: {[o.g]: share}, wrong: wrongOf(C, o.h, row, o.n, 85), stand: -12, hurt: 18, mins: 240, to: {[head]: -14}},
                bad: {stand: -22, hurt: 30, mins: 240, to: {[head]: -5}}, rests: [row.key, ...(lame ? [lame.id] : [])], steps: [...asks, {do: 'muster', at: C.H.at, t}, {do: 'raid', at: H.at, t: t + 60}]};
        }},
    undercut: {
        // Sell bread at the well under the price of a baker one can't stand, while there is flour to spare.
        options: C => { const r = rival(C); return r && soured(C, headOf(C.T, r.h)) && C.H.oven && !C.H.sells?.bread && C.own('flour') >= 14 * C.H.loaf && C.now - (C.m.xp.undercut?.[1] ?? -9 * DAY) > 5 * DAY ? [{h: r.h, x: headOf(C.T, r.h), c: Math.floor(r.c * 5 / 6), ...(C.T.amt(C.m.h, 'bread') >= 8 + 2 * C.H.mouths ? {shelf: 1} : {})}] : []; },      // what was left over last time goes first
        quote: (C, o) => {
            const row = C.know(o.h, 'bread'), cost = C.H.sells?.flour ?? 5, gain = 8 * (o.c - cost * C.H.loaf), mins = o.shelf ? 40 : 150;
            return {ok: true, p: clamp(row.sure - 10, 20, 85), fx: {goods: {coin: Math.max(0, gain)}, mins, stand: 1, to: {[o.x]: -12}, pride: 3}, bad: {mins, stand: -2}, rests: [row.key], steps: [...(o.shelf ? [load(C, 'bread', 8)] : [{do: 'bakefor', at: C.H.at, t: C.now + C.walk(C.H.at), mins: 180}, {...load(C, 'bread', 8), t: null}]), {do: 'hawk', ...next(C, 'lane', C.T.noon()[0] - 10, C.T.noon()[1] - 3, o.shelf ? C.via('lane') : C.now + 200)}]};
        }},
    bar: {
        // Somebody whose trade needs what this house sells, and who is past being served. It costs a customer.
        options: C => { if (C.now - (C.m.xp.bar?.[1] ?? -9 * DAY) < 8 * DAY) return []; const g = Object.keys(C.H.sells ?? {}).find(g => C.H.makes?.[g] || C.H.works?.some(w => w.gives[g])); if (!g) return [];
            return C.T.houses().filter(h => h !== C.m.h && !C.T.houseRow(h).player && !C.T.houseRow(h).beyond && C.T.houseRow(h).works?.some(w => w.takes[g]) && !C.T.houseRow(h).works.some(w => w.gives[g]) && !(C.H.bars?.[h] > C.now) && soured(C, headOf(C.T, h))).map(h => ({h, g, x: headOf(C.T, h)})); },
        quote: (C, o) => ({ok: true, p: 92, fx: {goods: {coin: -5 * C.H.sells[o.g]}, to: {[o.x]: -13}, pride: 4, stand: -2}, bad: {}, rests: [], steps: [{do: 'bar', at: C.H.at, t: C.now + C.walk(C.H.at)}]}),
    },
    slander: {
        options: C => C.friends().filter(x => like(C, x) <= -5 && !C.m.xp[`story:${x}`] && Object.keys(C.T.mindHouse(x).sells ?? {}).length).map(x => ({x})),
        quote: (C, o) => {
            const others = C.friends().filter(x => x !== o.x && like(C, x) >= 0 && !C.T.mindHouse(x).player && C.T.who(x).keeps !== 'cart'); if (!others.length) return no('there is nobody to tell');
            const y = others.reduce((a, b) => tieOf(C.m, b).l > tieOf(C.m, a).l ? b : a), m = meeting(C, y);
            return {ok: true, p: 62, fx: {to: {[o.x]: -14}, wrong: 40, mins: 30}, bad: {stand: -16, wrong: 40}, rests: [], steps: [{do: 'slander', who: y, ...m}]};
        }},
    reprice: {
        // A seller moves the price by what is left on the shelf and what the next seller asks.
        options: C => { const g = ['bread', 'flour'].find(g => C.H.sells?.[g] && C.H.keep?.[g]); return g && C.now - (C.H.moved ?? -9 * DAY) > 5 * DAY ? [{by: 1, g}, {by: -1, g}] : []; },
        quote: (C, o) => {
            const c = C.H.sells[o.g], n = C.own(o.g), keep = C.H.keep[o.g], r = o.g === 'bread' ? rival(C) : null, to = c + o.by * Math.max(1, near0(c * 12 / 100)), late = C.m.deeds.find(d => ['late', 'stalled', 'poor'].includes(d.k) && C.now - d.at < 6 * DAY);
            const thin = clamp(Math.floor(100 * (keep / 2 - n) / keep) + (late ? 20 : 0), -60, 70), base = C.H.fair ?? c, far = Math.trunc(100 * (c - base) / base);     // the further from the usual price, the harder to push
            const pull = o.by > 0 ? thin / 3 - far / 2 - (r ? 14 : 0) - 6 : (r && r.c < c ? 16 : 0) - thin / 3 + far * 2 / 3 - 16;
            return {ok: true, p: 90, fx: {dream: near0(pull), stand: o.by > 0 ? -3 : 2}, bad: {}, rests: [...(late && o.by > 0 ? [late.id] : []), ...(r ? [`${r.h}:bread`] : [])], steps: [{do: 'reprice', at: C.H.at, t: next(C, C.H.at, 400, 1080).t, c: to}]};
        }},
    repay: {
        options: C => C.promises().filter(p => p.by === C.id && p.due - C.now < 2 * DAY).map(p => {
            // Food can be paid back as food, or as what it would cost to buy.
            const price = p.g === 'coin' ? 0 : Math.min(...sellersOf(C, p.g).map(h => C.know(h, p.g).c), 60), spare = C.own(p.g) - (p.g === 'bread' ? 2 * C.H.mouths : 0);
            return spare >= p.n || !price ? {x: p.to, g: p.g, n: Math.min(p.n, C.own(p.g)), id: p.id, all: p.n} : {x: p.to, g: 'coin', n: Math.min(p.n * price, C.own('coin')), id: p.id, all: p.n * price};
        }),
        quote: (C, o) => {
            const p = C.promises().find(p => p.id === o.id); if (!p) return no('it is settled');
            if (o.n < o.all) return {...no('there is not enough to pay it'), rests: [p.g]};
            const m = o.g === 'coin' ? meeting(C, o.x) : meeting(C, o.x, C.via(C.H.at) + 1); if (!m) return no('they are away');
            return {ok: true, p: 90, fx: {goods: {[o.g]: -o.n}, stand: 12, wrong: -22, to: {[o.x]: 5}, mins: 2 * C.walk(m.at)}, bad: {mins: 30}, rests: [], steps: [...(o.g === 'coin' ? [] : [load(C, o.g, o.n)]), {do: 'repay', ...m}]};
        }},
    give: {
        // Someone they like is going without, as far as they know.
        options: C => C.friends().filter(x => like(C, x) >= 2 || C.m.tr.warm >= 6 && like(C, x) >= 0).flatMap(x => { const r = needy(C, x); const n = [2, 1].find(n => C.own('bread') >= 2 * C.H.mouths + n && C.days() - Math.ceil(10 * n / C.H.mouths) >= 15); return r && n ? [{x, g: 'bread', n}] : []; }),      // never tomorrow's supper
        quote: (C, o) => {
            const m = meeting(C, o.x, C.via(C.H.at) + 1), r = needy(C, o.x); if (!m || !r) return no('nobody needs it');
            return {ok: true, p: 92, fx: {goods: {bread: -o.n}, to: {[o.x]: 14}, stand: 2, mins: 2 * C.walk(m.at)}, bad: {mins: 30}, rests: [r.id], steps: [load(C, o.g, o.n), {do: 'give', ...m}]};
        }},
    warn: {
        options: C => plots(C).filter(d => C.T.houseFor(d.to) !== C.m.h && C.T.houseFor(d.by) !== C.m.h).filter(d => tieOf(C.m, membersOf(C.T, d.to)[0]).l >= 1 || C.m.tr.honest >= 7).filter(d => !spoken(C, d)).map(d => ({x: headOf(C.T, C.T.houseFor(d.to)), id: d.id, by: d.by})),
        quote: (C, o) => {
            const m = meeting(C, o.x), d = memory(C.m, o.id); if (!m || !d) return no('there is nothing to warn of');
            return {ok: true, p: clamp(d.sure, 20, 95), fx: {to: {[o.x]: 14, [o.by]: -4}, wrong: -16, stand: 3, mins: C.walk(m.at)}, bad: {stand: -4}, rests: [o.id], steps: [{do: 'warn', ...m}]};
        }},
    dissuade: {
        options: C => plots(C).filter(d => tieOf(C.m, d.by).l >= 3 && !spoken(C, d)).map(d => ({x: d.by, id: d.id})),
        quote: (C, o) => {
            const m = meeting(C, o.x), d = memory(C.m, o.id); if (!m || !d) return no('it is over');
            return {ok: true, p: clamp(35 + 4 * like(C, o.x), 10, 85), fx: {to: {[o.x]: 14}, wrong: -14, mins: C.walk(m.at)}, bad: {to: {[o.x]: -2}}, rests: [o.id], steps: [{do: 'dissuade', ...m}]};
        }},
    guard: {
        // Sit up in the doorway: one's own, or a neighbour's for whoever keeps the watch.
        options: C => [...plots(C).filter(d => C.T.houseFor(d.to) === C.m.h || watchman(C.T) === C.id).map(d => ({h: C.T.houseFor(d.to), id: d.id})),
            ...C.m.deeds.filter(d => d.k === 'missing' && C.now - d.at < 2 * DAY && C.T.houseFor(d.to) === C.m.h).map(d => ({h: C.m.h, id: d.id}))],
        quote: (C, o) => {
            const d = memory(C.m, o.id), H = C.T.houseRow(o.h); if (!d) return no('there is nothing to sit up for');
            if (H.player) return no('it is the player’s own door');
            return {ok: true, p: clamp(d.sure - 15, 15, 85), fx: {to: {[headOf(C.T, o.h)]: 8}, stand: 7, hurt: C.m.hurt ? 40 : 8, wrong: -8, tired: 4, dream: o.h === C.m.h ? 12 : 2}, bad: {tired: 6}, rests: [o.id], steps: [{do: 'guard', ...tonight(C, H.at, 1270), mins: 540}]};
        }},
    sorry: {
        // Making it up: with the goods, if they were taken.
        options: C => C.friends().filter(x => C.m.xp[`did:${x}`] || like(C, x) <= -1 && like(C, x) >= -4 && C.m.tr.warm >= 5 && C.day % 6 === C.T.seedOf(C.id) % 6 && !C.m.xp[`sorry:${x}`]).map(x => ({x, ...(C.m.xp[`did:${x}`]?.[2] ?? {})})),
        quote: (C, o) => {
            const did = C.m.xp[`did:${o.x}`], back = o.g && C.days() > 45 && C.own(o.g) >= o.n + 2, m = meeting(C, o.x, back ? C.via(C.H.at) + 1 : C.now); if (!m) return no('they are away');
            if (did && C.now - did[1] < 4 * DAY) return no('it is too soon');
            return {ok: true, p: 60, back, fx: {goods: back ? {[o.g]: -o.n} : {}, to: {[o.x]: 6}, dream: did ? 2 * C.m.tr.honest : 2 * C.m.tr.warm - 6, stand: -3, mins: C.walk(m.at)}, bad: {stand: -6}, rests: [], steps: [...(back ? [load(C, o.g, o.n)] : []), {do: 'sorry', ...m}]};
        }},
    waylay: {
        // Nobody plans this over breakfast: it is weighed when a full pair of arms walks past an empty stomach (people.js, road).
        options: () => [],
        quote: (C, o) => ({ok: true, p: clamp(52 + 6 * (C.m.tr.bold - C.T.who(o.x).bold) - (C.mod > 420 && C.mod < 1200 ? 12 : 0), 5, 92), fx: {goods: {[o.g]: o.n}, wrong: soreAt(C, C.T.who(o.x).h) ? 66 : 95, stand: -14, hurt: 14, to: {[o.x]: -14}},
            bad: {stand: -18, hurt: 26, to: {[o.x]: -4}}, rests: [], steps: []})},
    present: {
        // For no reason but the person: something made or baked, carried over on a day when there is enough.
        options: C => C.days() < 35 || C.T.draw(C.id, 'fond', C.day) % 4 ? [] : C.friends().filter(x => like(C, x) >= 5 && !C.T.mindHouse(x).beyond && !C.m.xp[`gift:${x}`]).flatMap(x => {
            const g = Object.keys(C.H.makes ?? {}).find(g => C.own(g) >= 2) ?? (C.H.oven && C.own('bread') >= 3 * C.H.mouths + 1 ? 'bread' : C.own('cloth') >= 3 ? 'cloth' : null); return g ? [{x, g, n: 1}] : []; }),
        quote: (C, o) => { const m = meeting(C, o.x, C.via(C.H.at) + 1); if (!m) return no('they are away');
            return {ok: true, p: 92, fx: {goods: {[o.g]: -o.n}, to: {[o.x]: 16}, dream: 3, mins: C.walk(m.at)}, bad: {mins: 30}, rests: [], steps: [load(C, o.g, o.n), {do: 'give', ...m}]}; }},
    showpiece: {
        // Work done better than anybody asked for, and set down where people will see it. Sooner if somebody else has been showing off.
        options: C => C.H.piece && C.m.tr.craft >= 8 && !C.m.hurt && C.days() >= 20 && !C.m.xp.showpiece && Object.entries(C.H.piece.needs).every(([g, n]) => C.own(g) >= 2 * n) && (outdone(C) || C.T.draw(C.id, 'hands', C.day) % 12 === 0) ? [{does: C.H.piece.does}] : [],
        quote: (C, o) => { const by = outdone(C); return {ok: true, p: 90, fx: {goods: Object.fromEntries(Object.entries(C.H.piece.needs).map(([g, n]) => [g, -n])), pride: by ? 20 : 13, stand: 6, mins: 240}, bad: {mins: 240}, rests: by ? [by.id] : [],
            steps: [{do: 'craftwork', at: C.H.at, t: next(C, C.H.at, 390, 900).t, mins: 220}, {do: 'show', ...next(C, 'lane', C.T.noon()[0] - 5, C.T.noon()[1] - 3, C.now + 260)}]}; }},
    press: {
        // Going round to ask for what is owed.
        options: C => C.promises().filter(p => p.to === C.id && (p.broken || C.now > p.due + 360) && p.kind !== 'note' && !C.m.xp[`press:${p.id}`]).map(p => ({x: p.by, g: p.g, n: p.n, id: p.id})),
        quote: (C, o) => { const m = meeting(C, o.x); if (!m || !C.promises().some(p => p.id === o.id)) return no('it is settled');
            return {ok: true, p: clamp(45 + 3 * tieOf(C.m, o.x).t, 20, 80), fx: {goods: {[o.g]: o.n}, stand: 1, to: {[o.x]: -2}, dream: C.m.tr.thrift, mins: C.walk(m.at)}, bad: {to: {[o.x]: -2}, mins: 30}, rests: [], steps: [{do: 'press', ...m}]}; }},
    bolt: {
        // Somebody has been in a house on this lane, or means to be.
        options: C => { const d = C.m.deeds.find(d => ['stole', 'raided', 'robbed', 'missing', 'means'].includes(d.k) && d.by !== C.id && C.T.houseFor(d.by ?? 'v') !== C.m.h && C.now - d.at < 6 * DAY); return d && C.H.mouths && !(C.H.bolt > C.now) && !C.T.mates(C.id).some(x => C.T.mind(x).plan?.way === 'bolt') ? [{id: d.id}] : []; },
        quote: (C, o) => { const d = memory(C.m, o.id); if (!d) return no('it has gone quiet');
            return {ok: true, p: clamp(d.sure, 30, 95), fx: {dream: 6 + Math.floor((12 - C.m.tr.bold) / 2) + (C.T.houseFor(d.to) === C.m.h ? 12 : 0), mins: 90}, bad: {mins: 90}, rests: [o.id], steps: [{do: 'bolt', at: C.H.at, t: next(C, C.H.at, 380, 1230).t, mins: 60}]}; }},
    mediate: {
        // Two people one gets on with are not speaking, and it is bad for the lane.
        options: C => { const d = C.m.deeds.find(d => d.by && d.to && ['undercut', 'broke', 'slander', 'short', 'robbed', 'stole', 'raided', 'mouldy'].includes(d.k) && C.now - d.at < 8 * DAY && between(C, d) && !C.m.deeds.some(s => s.k === 'settled' && s.at > d.at && s.with.includes(d.by) && s.with.includes(membersOf(C.T, d.to)[0]))); if (!d || C.m.xp.mediate) return [];
            return [{x: d.by, y: membersOf(C.T, d.to)[0], id: d.id}]; },
        quote: (C, o) => { const m = meeting(C, o.x); if (!m || !meeting(C, o.y)) return no('one of them is away');
            return {ok: true, p: clamp(30 + 3 * (like(C, o.x) + like(C, o.y)) + 2 * C.m.tr.warm, 15, 80), fx: {to: {[o.x]: 9, [o.y]: 9}, stand: 7, mins: 60 + C.walk(m.at)}, bad: {stand: -3, mins: 60}, rests: [o.id], steps: [{do: 'settle', who: o.x, ...m}, {do: 'settle', who: o.y, at: null, t: null}]}; }},
    craft: {
        // Something this person knows how to do that most people don't. The craft prices itself (see spellPort); here it is one more way.
        options: C => (C.T.ports.means ?? []).flatMap(port => !C.m.arts?.[port.id] ? [] : troubles(C).flatMap(t => port.consider(worldFor(C, port), C.id, {it: t.it, want: t.want, most: 3, willing: t.to ? [t.to] : [], home: `h.${C.m.h}`}).map(a => ({port: port.id, it: t.it, want: t.want, use: t.use, act: a})))),
        quote: (C, o) => {
            const t = troubles(C).find(t => t.it === o.it && t.want === o.want), a = o.act, needs = a.needs ?? {}; if (!t) return no('there is no call for it now');
            const old = C.m.xp[`made:${a.work}`]; if (old?.[2] && !old[2].eases) return no('it did no good the last time');
            const short = !a.ready && Object.entries(needs).find(([g, n]) => C.own(g) < n); if (short) return {...no(`short of ${short[0]}`), rests: [short[0]]};
            return {ok: true, p: clamp(a.sure ?? 50, 5, 95), fx: {goods: Object.fromEntries(Object.entries(needs).map(([g, n]) => [g, -n])), dream: Math.floor(t.worth * a.gain / 100) - 3 * Math.round(a.mess ?? 0) - (a.soils ? 15 : 0), tired: Math.floor((a.breath ?? 0) / 8), mins: a.minutes ?? 0, ...(t.to ? {to: {[t.to]: 14}} : {}), ...(a.risk ? {hurt: 6} : {})},
                bad: {tired: Math.floor((a.breath ?? 0) / 8), mins: a.minutes ?? 0}, rests: [], steps: [{do: 'craft', at: C.here, t: C.now, mins: Math.max(1, a.minutes ?? 1)}]};
        }},
    mend: {
        // A tool of the house that is close to stopping, or has stopped.
        options: C => C.T.toolsOf(C.m.h).filter(t => t.sound <= t.stop + 12 && !C.T.mates(C.id).some(x => C.T.mind(x).plan?.way === 'mend')).map(t => ({id: t.id, stopped: t.sound <= t.stop})),
        quote: (C, o) => {
            const helper = best(C.friends().filter(x => !C.T.mindHouse(x).player && !C.T.mindHouse(x).beyond && like(C, x) >= 1), x => like(C, x)), m = helper && meeting(C, helper);
            return {ok: true, p: 88, who: helper, fx: {pride: 6, dream: o.stopped ? 30 : 11, mins: 240, tired: 4}, bad: {mins: 240, tired: 4}, rests: [], steps: [...(m ? [{do: 'ask', who: helper, ...m}] : []), {do: 'mend', at: C.H.at, t: null, mins: 240}]};
        }},
    tend: {
        options: C => C.friends().filter(x => { const d = C.m.deeds.find(d => d.k === 'hurt' && d.by === x && C.now - d.at < 4 * DAY); return d && !C.m.xp[`tend:${d.id}`] && !C.m.deeds.some(h => h.k === 'helped' && h.to === x && h.at >= d.at); }).map(x => ({x, id: C.m.deeds.find(d => d.k === 'hurt' && d.by === x).id})),
        quote: (C, o) => { const m = meeting(C, o.x); return m ? {ok: true, p: 85, fx: {to: {[o.x]: 14}, stand: 2, mins: 60 + C.walk(m.at)}, bad: {mins: 30}, rests: [o.id], steps: [{do: 'tend', ...m, mins: 40}]} : no('they are away'); }},
    comfort: {
        // Coin past what a week needs goes on cloth, which wears out. It is where a full purse goes.
        options: C => C.H.mouths && C.own('cloth') < 3 && C.own('coin') > C.H.spend ? sellersOf(C, 'cloth').map(h => ({h, g: 'cloth', n: 1})) : [],
        quote: (C, o) => { const row = C.know(o.h, 'cloth'), at = C.T.houseRow(o.h).beyond ? 'lane' : C.T.houseRow(o.h).at; if (row.n < 1) return no('there is none');
            return {ok: true, p: 80, fx: {goods: {coin: -row.c}, dream: 12 - 4 * C.own('cloth') + (C.own('coin') > 2 * C.H.spend ? 6 : 0), mins: C.walk(at)}, bad: {}, rests: [row.key], steps: [{do: 'buy', ...next(C, at, 600, 940)}]}; }},
    dream: {
        options: C => { const {dreams, dream} = C.m, id = dreams[(dream.i + C.T.seedOf(C.id)) % (dreams.length || 1)]; return id && C.day >= dream.rest + (dream.done ? 0 : C.T.draw(C.id, 'mood', dream.i) % 9) ? [{id, left: C.T.record('dreams')[id].days - C.m.dream.done}] : []; },
        quote: (C, o) => {
            const d = C.T.record('dreams')[o.id], short = C.m.dream.done ? null : Object.entries(d.needs).find(([g, n]) => C.own(g) < n + (g === 'bread' ? C.H.mouths * 2 : g === 'coin' ? Math.floor(C.H.spend / 2) : 0));
            const helper = d.teacher ?? (d.ask && !C.m.dream.done ? best(C.friends().filter(x => !C.T.mindHouse(x).player && !C.T.mindHouse(x).beyond && like(C, x) >= 1), x => like(C, x)) : null);
            if (short && d.share !== short[0]) return {...no(`short of ${short[0]}`), rests: [short[0]]};
            const m = helper && !C.m.dream.done ? meeting(C, helper) : null;
            return {ok: true, p: 90, who: helper, fx: {goods: C.m.dream.done || short ? {} : Object.fromEntries(Object.entries(d.needs).map(([g, n]) => [g, -n])), dream: 13 + 3 * C.m.dream.done, mins: 200, pride: 2}, bad: {mins: 100}, rests: [],
                steps: [...(m ? [{do: 'ask', who: helper, helper: 1, ...m}] : []), ...(short ? C.friends().filter(x => C.T.mindHouse(x).mouths && like(C, x) >= -2).slice(0, 4).map(x => ({do: 'ask', who: x, at: null, t: null})) : []),
                    ...(C.m.dream.done || d.at === C.H.at ? [] : Object.entries(d.needs).filter(([g]) => g !== 'coin' && C.own(g) > 0).map(([g, n]) => ({...load(C, g, n), t: m || short ? null : C.now + C.walk(C.H.at)}))),
                    {do: 'dream', at: d.at, ...(m || short ? {t: null} : next(C, d.at, d.at === 'lane' ? 1080 : 400, d.at === 'lane' ? 1200 : 1000, C.via(d.at))), mins: 200}]};
        }},
};

/** What is wrong within reach that a craft might put right: a worn tool, a damp or spotted larder, somebody hurt. */
const troubles = C => C.T.memo(`troubles ${C.id}`, () => {
    const {T, m, H, here} = C, out = [], at = `h.${m.h}`, read = (id, q) => T.view.has(id, q) ? T.view.amount(id, q) : null;
    for (const t of T.toolsOf(m.h)) if (T.placeOf(t.id) === here && t.sound <= t.stop + 25) out.push({it: t.id, want: 'whole', use: 'mend', worth: t.sound <= t.stop ? 70 : 38});
    if (H.at === here) { if ((read(at, 'residue:mould') ?? 0) >= 8) out.push({it: at, want: 'clean', use: 'larder', worth: 26}); else if ((read(at, 'humidity') ?? 0) >= 30) out.push({it: at, want: 'dry', use: 'larder', worth: 16}); }
    for (const x of T.at(here)) if (T.mind(x).hurt && (x === C.id || like(C, x) >= 1)) out.push({it: x, want: 'well', use: 'leg', worth: x === C.id ? 40 : 26, ...(x === C.id ? {} : {to: x})});
    return out;
});
/** The place as a craft's own functions expect to read a world. Only what stands here, and of people's inner life only this one's knowledge of that craft. */
export function worldFor(C, port) {
    const {T} = C, v = T.view, names = [...new Set([...(port.quantities ?? []).filter(q => !q.keyed).map(q => q.id), ...(port.reads ?? []), 'temperature', 'humidity', 'condition', 'vitality', 'film', 'residue:mould', ...['bread', 'flour', 'grain', 'wood', 'herb', 'water', 'oil'].map(stock)])];
    const holders = {}, add = id => { const h = v.holder(id); holders[id] = {id, kind: h.kind, place: h.kind === 'place' ? h.place : C.here, tags: h.tags, as: h.as ?? [], refs: {}, properties: v.properties(id), quantities: Object.fromEntries(names.filter(q => v.has(id, q) || T.sums.has(`${id}|${q}`)).map(q => [q, v.has(id, q) ? T.qty(id, q) : T.sums.get(`${id}|${q}`).n])), state: id === C.id ? {[port.slice]: C.m.arts[port.id]} : {}}; };
    add(C.here); for (const id of new Set([C.id, ...v.present(C.here)])) if (id === C.id || T.placeOf(id) === C.here) add(id);      // they may have walked in this very minute
    return {clock: C.now, seq: 0, holders, laws: v.lawFields(C.here, 'block'), chain: []};
}
/** Wrap the spells lane's own calls (createSpells()) as a craft. The quote a neighbour weighs is the one the player reads. */
export const spellPort = (S, {id = 'spells', breath = 'energy:stamina', most = 40} = {}) => ({id, slice: S.pack.id, quantities: S.pack.quantities, reads: [breath], renews: {quantity: breath, most},
    // What they have done forty times they trust more than what they have only been shown.
    consider: (world, who, ask) => S.consider(world, who, ask).map(o => { const tries = S.mindOf(world, who)?.works[o.work]?.tries ?? 0; return {...o, sure: Math.max(o.sure, tries >= 20 ? 82 : tries >= 8 ? 65 : 0), risk: o.risk && world.holders[o.risk]?.kind === 'body' ? o.risk : null, soils: [o.risk, o.other].find(x => world.holders[x]?.tags.some(t => ['v.house', 'v.tool'].includes(t))) ?? null}; }),      // somebody's larder or tool at the other end is worth thinking twice about
    perform(world, who, o) {
        const q = S.quote(world, {by: who, steps: o.steps, it: o.it, other: o.other, willing: [o.it]});     // whoever it is done to has been asked
        if (!q.ok || !q.does) return null;
        const ops = [{op: 'add', holder: who, quantity: breath, amount: -Math.min(q.breath, world.holders[who].quantities[breath] ?? 0), source: 'spell:breath'}, ...q.hands.ops()];
        // A working that has to stand and wait keeps its own record, which only its own pack may write.
        return ops.some(op => !['add', 'carry', 'publish'].includes(op.op)) ? null : {ops};
    }});
/** What one line of a recipe book comes to when it is brewed and drunk in one go: one herb in water. Anything else is left to a real pot. */
export function brewSpec(log) {
    const herbs = {}; let n = 0, fire = 'cold', long = 0, hot = 'cold', minutes = 0;
    for (const x of log) {
        if (x.do === 'add') herbs[x.species] = (herbs[x.species] ?? 0) + x.n;
        else if (x.do === 'pour') { if (x.liquid !== 'water') return null; n += x.n; }
        else if (x.do === 'heat') fire = x.fire;
        else if (x.do === 'wait') { minutes += x.minutes; if (x.minutes > long) { long = x.minutes; hot = fire; } }
    }
    const [species, more] = Object.keys(herbs); return !species || more || !n || !minutes ? null : {species, units: herbs[species], n, fire: hot, minutes, chop: log.some(x => x.do === 'chop')};
}
/** Wrap the brews lane's brewFor as a craft. A person believes what their book says a recipe is for; whether it does it is for the
 *  pot to say. `seed` (or `table`) is the world's herbs; what is spent is real herb, water and wood standing in the same place. */
export const brewPort = ({slice, brewFor, seed = null, table = null, quantities = []}, {id = 'brews'} = {}) => {
    const spec = (world, who, it, log, home) => {
        const row = brewSpec(log); if (!row) return null;
        const mine = Object.keys(world.holders).filter(x => x === who || x === home || world.holders[x].kind === 'place' || world.holders[home] && !world.holders[x].tags.some(t => ['v.house', 'v.person', 'person'].includes(t)));
        const from = (g, n) => mine.find(x => (world.holders[x].quantities[stock(g)] ?? 0) >= n) ?? null;
        return {...row, by: who, patient: it, willing: [it], herb: from('herb', row.units), water: from('water', row.n), fuel: from('wood', Math.max(1, Math.floor(row.minutes / 20))), seed, table};
    };
    return {id, slice, quantities, reads: [],
        consider: (world, who, {it, want, home}) => Object.entries(world.holders[who].state[slice]?.book?.recipes ?? {}).filter(([, r]) => r.for === want).flatMap(([work, r]) => {
            const s = spec(world, who, it, r.log, home), tried = s && brewFor(world, s); if (!tried?.ok) return [];      // only whether it can be made: what it does is not known beforehand
            return [{work, it, home, log: r.log, ready: 1, needs: {...(tried.wood ? {wood: tried.wood} : {}), herb: s.units}, minutes: tried.minutes, breath: 0, gain: 90, sure: 75, mess: 0, risk: null}]; }),
        // Two hundred points of mending is a day off a bad leg; a night of being looked after is worth three.
        perform: (world, who, o) => { const s = spec(world, who, o.it, o.log, o.home), r = s && brewFor(world, s); return r?.ok ? {ops: r.ops, eases: Math.floor((r.effects.mend ?? 0) / 200)} : null; }};
};

// Two people this one can talk to, and what lies between them.
const between = (C, d) => { const y = membersOf(C.T, d.to)[0]; return y && d.by !== C.id && y !== C.id && ![d.by, y].some(x => C.T.who(x).h === C.m.h || C.T.mindHouse(x).beyond || C.T.mindHouse(x).player) && C.T.who(d.by).h !== C.T.who(y).h && like(C, d.by) >= 0 && like(C, y) >= 0 && like(C, d.by) + like(C, y) + C.m.tr.proud >= 8; };
const outdone = C => C.m.deeds.find(d => d.k === 'showed' && d.by !== C.id && C.T.who(d.by).h !== C.m.h && C.now - d.at < 8 * DAY && Object.keys(C.T.mindHouse(d.by).keep ?? {}).some(g => C.H.keep?.[g]));
// A house that has earned it: sent the bread away, broke its word, sold short, or shut the door on somebody hungry.
const soreAt = (C, h) => C.m.deeds.some(d => C.now - d.at < 14 * DAY && d.by && C.T.houseFor(d.by) === h && (['away', 'dear', 'short', 'mouldy', 'broke', 'stole', 'raided', 'robbed'].includes(d.k) || d.k === 'refused' && (d.to === C.id || like(C, d.to) >= 4)));
const best = (xs, f) => xs.reduce((a, x) => a === null || f(x) > f(a) ? x : a, null);
const rowKeys = (C, x, g) => C.know(C.T.who(x).h, g) ? [`${C.T.who(x).h}:${g}`] : [];
const sellersOf = (C, g) => C.T.houses().filter(h => h !== C.m.h && C.know(h, g)?.c !== undefined && (!C.T.houseRow(h).beyond || C.T.houseHere(h)));
const sellers = C => ['bread', 'flour', 'grain'].flatMap(g => sellersOf(C, g).map(h => ({h, g})));
const grinder = C => C.T.houses().find(h => h !== C.m.h && C.T.houseRow(h).works?.some(w => w.tool));
const flourAt = (C, x) => { const own = C.T.who(x).h, h = sellersOf(C, 'flour').find(h => h === own) ?? sellersOf(C, 'flour')[0]; return h ? {h, c: C.know(h, 'flour').c} : null; };
const rival = C => { const r = sellersOf(C, 'bread').filter(h => !C.T.houseRow(h).beyond).map(h => ({h, c: C.know(h, 'bread').c})); return r[0] ?? null; };
// A trade with nothing to work on and no coin to buy it asks its supplier to wait for the money.
const credit = C => Object.keys(C.H.keep ?? {}).filter(g => C.own(g) < C.H.keep[g] / 4).flatMap(g => sellersOf(C, g).filter(h => !C.T.houseRow(h).beyond && C.own('coin') < 20 * C.know(h, g).c)
    .map(h => ({x: headOf(C.T, h), g, n: 40, c: C.know(h, g).c})));
// A grudge needs something to set it off: a wrong they have heard of lately, a dislike past talking to, or one of those days.
const soured = (C, x) => like(C, x) <= -6 || like(C, x) <= -4 && C.T.draw(C.id, 'cross', C.day) % 8 === 0 || C.m.deeds.some(d => d.by === x && (DEEDS[d.k].to[0] < 0 || DEEDS[d.k].by[0] < 0) && C.now - d.at < 12 * DAY);
const needy = (C, x) => C.m.deeds.find(d => d.k === 'hungry' && d.by === x && C.now - d.at < 2 * DAY && !(C.m.xp[`fed:${x}`]?.[1] > d.at));
// Said once about one person and one door is enough for a few days.
export const plotKey = (m, id) => { const d = m.deeds.find(d => d.id === id); return d ? `${d.by}:${d.to}` : id; };
const spoken = (C, d) => C.now - (C.m.xp[`warn:${d.by}:${d.to}`]?.[1] ?? -9 * DAY) < 5 * DAY;
const plots = C => C.m.deeds.filter(d => d.k === 'means' && !(d.guess) && d.by !== C.id && C.now - d.at < 4 * DAY && C.m.plan?.pledge !== d.plan);
// Taking is wrong by how much it hurts: less from a heap than from a shelf, and less from a house that has done the lane a wrong.
const wrongOf = (C, h, row, n, base) => {
    return Math.floor(base * (row.n >= 5 * n ? 7 : 10) * (soreAt(C, h) ? 6 : 10) / 100);
};
// Larders worth going to at night: places this person believes hold food they could use or sell, by what they were told or saw.
const larders = C => C.H.mouths && C.days() < 25 ? Object.keys(C.m.b).flatMap(key => {
    const [h, g] = key.split(':'), r = C.know(h, g);
    return ['bread', 'flour', 'grain'].includes(g) && h !== C.m.h && !C.T.houseRow(h).beyond && r.n >= (g === 'bread' ? 2 : 15) && (edible(C).includes(g) || C.bid(g)) ? [{h, g, n: r.n}] : [];
}) : [];
// Who might come: people they get on with, who are not of that house, not friends of it, and not known for refusing.
const company = (C, h) => C.friends().filter(x => { const X = C.T.mindHouse(x); return !X.player && !X.beyond && C.T.who(x).h !== h && like(C, x) >= 1 && !C.used(`join:${x}`); })
    .sort((a, b) => like(C, b) - like(C, a) || (a < b ? -1 : 1)).slice(0, 2);

/** Quote one way for one person on what they believe. The player's quote is this same call. */
// What a port's own ways may lean on, so that no pack has to import this one.
export const KIT = {no, like, meeting, next, headOf};
const bent = (C, o, q) => q.ok && C.T.ports.manners?.quote(C, o, q, KIT) || q;       // the custom of the place on how a thing is asked, paid or taken
export function quoteWay(C, o) {
    const said = o.x && ['hire', 'borrow', 'beg', 'pool'].includes(o.way) ? C.m.xp[`ask:${o.x}`] : null;
    const q = said?.[2] === o.way && C.now - said[1] < 2 * DAY ? no('they had already said no') : bent(C, o, (WAYS[o.way] ?? C.T.ports.ways?.[o.way]).quote(C, o, KIT));
    if (!q.ok) return {...o, ...q, score: -99, terms: []};
    const good = worth(C, q.fx), bad = worth(C, q.bad ?? {}), xp = C.used(o.way) + (o.x ? C.used(`${o.way}:${o.x}`) : 0);
    return {...o, ...q, score: near0((q.p * good.v + (100 - q.p) * bad.v) / 100) + xp, terms: good.terms, risk: bad.terms, xp};
}
export const pressing = C => { const d = C.days(), coin = Math.floor(100 * C.own('coin') / C.H.spend); return d < 20 || (d < 30 && coin < 40) ? 2 : d < 40 || coin < 30 ? 1 : 0; };

const USUAL = Object.entries(WAYS), joined = new WeakMap();       // put together once for each port, not on every thought
const allWays = more => { if (!more) return USUAL; let all = joined.get(more); if (!all) joined.set(more, all = Object.entries({...WAYS, ...more})); return all; };
/** Everything that comes to mind, quoted and ranked. A small addressed draw stands for the day's temper. */
export function weigh(C) {
    const hard = pressing(C), out = [], instead = C.T.ports.instead?.(C.T);
    for (const [way, W] of allWays(C.T.ports.ways)) {
        if (W.slow && hard < 2 || instead?.has(way)) continue;       // a place may have its own way of doing this
        for (const o of W.options(C, KIT)) out.push(quoteWay(C, {way, ...o}));
    }
    for (const q of out) if (q.ok) q.score += C.T.draw(C.id, 'temper', q.way, q.x ?? q.h ?? '', C.day) % 5 - 2;
    return out.sort((a, b) => b.score - a.score || (a.way < b.way ? -1 : 1));
}

/** What half a day at a job would change, on the goods to hand; null when there is not enough to start on. */
export function output(w, own) {
    const k = Math.min(w.most, ...Object.entries(w.takes).map(([g, n]) => Math.floor(own(g) / n)));
    if (k * 4 < w.most) return null;
    const goods = {}; for (const [g, n] of Object.entries(w.gives)) goods[g] = n * k; for (const [g, n] of Object.entries(w.takes)) goods[g] = (goods[g] ?? 0) - n * k;
    return goods;
}

/** The job in this house that another pair of hands would do most good at, with what it would bring in. */
export function usefulJob(C) {
    const jobs = [...(C.H.works ?? []), ...(C.H.keep?.grain ? [{id: 'reap', at: 'field', takes: {}, gives: {grain: 24}, most: 1}] : [])]
        .map(w => C.T.ports.going ? C.T.ports.going(C.T, C.m, w) : w).filter(Boolean).map(w => { const goods = output(w, g => C.own(g)); return {...w, goods, v: goods ? worth(C, {goods}).v : 0}; });
    return best(jobs.filter(j => j.v > 0), j => j.v);
}

/** Somebody is asked for something. The same scale answers, on what the asked person has and thinks. */
export function answerAsk(T, x, ask) {
    const C = reader(T, x), {by, kind, g, n} = ask, tie = tieOf(C.m, by);
    const broken = C.promises().find(p => p.by === by && p.to === x && p.broken) ?? C.m.deeds.find(d => d.k === 'broke' && d.by === by);
    let fx;
    if (kind === 'beg') fx = {goods: {[g]: -n}, to: {[by]: 12}, stand: 3};
    else if (kind === 'borrow') { fx = {goods: {[g]: -n}, to: {[by]: 9}, stand: 2}; }
    else if (kind === 'hire') {      // worth what a pair of hands would make here today, less the pay
        const job = usefulJob(C); fx = {goods: {...(job?.goods ?? {}), [g]: (job?.goods[g] ?? 0) - n}, to: {[by]: 5}, dream: job ? 2 : -8};
    }
    else if (kind === 'pool') fx = {goods: {bread: 2}, to: {[by]: 9}, tired: 3};
    else if (kind === 'share') fx = {goods: {[g]: -1}, to: {[by]: 7}, stand: 5};
    else if (kind === 'help' || kind === 'mend') fx = {to: {[by]: 10}, tired: 6, stand: 3};
    else if (kind === 'raid') { const q = quoteWay(C, {way: 'raid', h: ask.h, g, n: ask.all, with: [by]}); fx = q.fx && {...q.fx, to: {...q.fx.to, [by]: 6 + (T.looksHungry(by) ? 10 : 0)}};     // it is easier to say no to a neighbour than to a friend who has not eaten
        if (!fx) fx = {wrong: 120, hurt: 40}; else for (const y of C.friends()) if (y !== by && like(C, y) >= 5 && T.looksHungry(y)) fx.to[y] = (fx.to[y] ?? 0) + 6;
    }
    const w = worth(C, fx);
    // A loan comes back in a week, which is no use to anybody who will want it on the table tomorrow.
    if (kind === 'borrow') { const back = g !== 'coin' && C.H.mouths && foodDays(C.H, q => C.own(q) - (q === g ? n : 0)) < 20 ? 0 : clamp(35 + 8 * tie.t, 20, 92); w.terms = w.terms.map(t => ['food', 'coin', 'stock'].includes(t[0]) ? [t[0], near0(t[1] * (100 - back) / 100)] : t); w.v = w.terms.reduce((s, t) => s + t[1], 0); }
    if (broken && kind !== 'raid') { w.v -= 25; w.terms.push(['broken', -25, ...(broken.k ? [broken.to] : [])]); }      // who was let down, when it was somebody else
    // Behind somebody trusted, there is less to be afraid of.
    if (kind === 'raid') { w.terms = w.terms.map(t => t[0] === 'fear' ? [t[0], near0(t[1] * (12 - tie.t) / 12)] : t); w.v = w.terms.reduce((s, t) => s + t[1], 0); }
    if (kind === 'raid' && C.days() > 25 && !(tie.l >= 4 && T.looksHungry(by))) { w.v -= 25; w.terms.push(['need', -25]); }
    const custom = T.ports.manners?.answer(C, ask, w); if (custom) { w.v += custom[1]; w.terms.push(custom); }
    const against = w.terms.filter(t => t[1] < 0).sort((a, b) => a[1] - b[1])[0] ?? null, forIt = w.terms.filter(t => t[1] > 0).sort((a, b) => b[1] - a[1])[0] ?? null;
    if (g && kind !== 'raid' && kind !== 'pool' && T.amt(C.m.h, g) < (kind === 'share' ? 1 : n)) return {yes: false, why: ['none', -99], C};
    return {yes: w.v > 0, why: w.v > 0 ? forIt : against, v: w.v, C};
}
export {next as nextOpen, headOf, watchman, needy, DEEDS};
