// Word: what each person believes, how it passes and what it does to them. Two kinds. A deed is who did
// what to whom, where and when, with what the teller makes of it. A store is what someone saw somebody
// holding; it always names the witness. Nobody reads the truth of another house from here: a mind holds
// only what its owner saw, was told, or took part in. No names of people or places belong in this file.
import {DAY} from './vocabulary.js';

export const clamp = (n, a, b) => n < a ? a : n > b ? b : n;
export const near0 = n => n < 0 ? Math.ceil(n) : Math.floor(n);

// What a deed is: `spice` is how readily it travels, `by`/`to` what it does to a hearer's [liking, trust] of the doer
// when the deed was done to them (`to`) or to somebody else (`by`). `ill` deeds are kept quiet by whoever did them.
export const DEEDS = Object.freeze({
    land: {spice: 4, by: [0, 0], to: [0, 0]}, slight: {spice: 7, by: [-2, -2], to: [-5, -3], ill: true}, good: {spice: 4, by: [1, 1], to: [4, 3]},       // told in their own words: `does`, and `sore` is what the grudge is called
    gave: {spice: 3, by: [1, 1], to: [3, 1]}, lent: {spice: 2, by: [1, 0], to: [2, 1]}, repaid: {spice: 1, by: [0, 1], to: [1, 3]},
    broke: {spice: 6, by: [-1, -3], to: [-3, -6], ill: true}, stole: {spice: 9, by: [-3, -5], to: [-7, -8], ill: true},
    raided: {spice: 10, by: [-4, -5], to: [-9, -9], ill: true}, means: {spice: 9, by: [-2, -3], to: [-4, -4], ill: true},
    refused: {spice: 2, by: [0, 0], to: [-1, 0]}, undercut: {spice: 5, by: [1, 0], to: [-4, -1]}, dear: {spice: 4, by: [-1, 0], to: [-1, 0]},
    short: {spice: 6, by: [-2, -4], to: [-3, -5], ill: true}, slander: {spice: 6, by: [-2, -4], to: [-6, -6], ill: true},
    warned: {spice: 3, by: [1, 1], to: [4, 3]}, stood: {spice: 5, by: [2, 2], to: [4, 3]}, helped: {spice: 3, by: [1, 1], to: [3, 2]},
    fed: {spice: 4, by: [1, 1], to: [2, 1]}, sorry: {spice: 4, by: [1, 1], to: [4, 2]}, amends: {spice: 4, by: [1, 1], to: [5, 3]},
    pooled: {spice: 3, by: [0, 0], to: [2, 1]}, missing: {spice: 7, by: [0, 0], to: [0, 0]}, hungry: {spice: 4, by: [0, 0], to: [0, 0]},
    hurt: {spice: 5, by: [0, 0], to: [0, 0]}, stalled: {spice: 5, by: [0, 0], to: [0, 0]}, late: {spice: 5, by: [0, 0], to: [0, 0]},
    poor: {spice: 5, by: [0, 0], to: [0, 0]}, gap: {spice: 5, by: [0, 0], to: [0, 0]}, done: {spice: 3, by: [1, 0], to: [2, 0]}, stored: {spice: 3, by: [0, 0], to: [0, 0]},
    mouldy: {spice: 6, by: [-1, -2], to: [-3, -3]}, robbed: {spice: 10, by: [-4, -5], to: [-8, -8], ill: true}, carrying: {spice: 5, by: [0, 0], to: [0, 0]},
    barred: {spice: 6, by: [0, 0], to: [-3, -1]}, showed: {spice: 4, by: [1, 1], to: [0, 0]}, forgave: {spice: 3, by: [1, 1], to: [4, 3]}, settled: {spice: 5, by: [2, 2], to: [3, 1]}, bolted: {spice: 3, by: [0, 0], to: [0, 0]},
    away: {spice: 7, by: [-2, -1], to: [-2, -1]}, turned: {spice: 3, by: [1, 1], to: [2, 2]},
});
const KEEP_DEEDS = 14, FORGET = 24 * DAY;      // a mind holds this many deeds, for this long (longest grudges live on in ties)

export const tieOf = (m, who) => m.ties[who] ?? {l: 0, t: 2, why: null};
export const membersOf = (T, id) => !id ? [] : T.isHouse(id) && !(T.isPerson(id) && T.houseRow(id).members.length < 2) ? T.houseRow(id).members : [id];
export const memory = (m, key) => key.startsWith('d') && m.deeds.find(d => d.id === key) || m.b[key] || null;

/** How sure a person still is. Word about a larder goes stale in days; a price or a deed keeps longer. */
export const sureNow = (row, now) => clamp(row.sure - Math.floor((now - row.at) / DAY) * 4, 5, 100);

const stir = (m, key, was, row) => { m.stir = [...m.stir, {key, was, now: row.n ?? null, from: row.from, root: row.root}].slice(-6); };

/** Learn what a house holds. Newer sight replaces older; an unsurer telling of the same moment does not. */
export function learnStore(T, m, key, row) {
    const old = m.b[key];
    if (old && (row.at < old.at || row.at === old.at && row.sure <= old.sure)) return false;
    T.mark(m.id);
    m.b[key] = {...(old?.c !== undefined ? {c: old.c} : {}), ...row};
    const was = old?.n ?? null, big = was === null || Math.abs(row.n - was) * 4 > Math.max(was, 4) || (row.n === 0) !== (was === 0);
    if (big || old?.c !== m.b[key].c) stir(m, key, was, row);
    return big;
}

/** Learn a deed. It moves what the hearer thinks of the doer, once, by how sure they are and whose side they are on. */
export function learnDeed(T, m, d) {
    const old = m.deeds.find(x => x.id === d.id);
    T.mark(m.id);
    if (old) {
        if (d.by && !old.by) { old.by = d.by; Object.assign(old, {from: d.from, root: d.root, sure: d.sure}); }
        else { old.sure = Math.max(old.sure, d.sure); return false; }
    } else m.deeds.push({...d, told: d.from && d.from !== 'eyes' ? [d.from] : []});
    m.deeds = m.deeds.filter(x => T.clock - x.at < FORGET);
    while (m.deeds.length > KEEP_DEEDS) {
        const least = m.deeds.reduce((a, x) => DEEDS[x.k].spice * 3 * DAY + x.at < DEEDS[a.k].spice * 3 * DAY + a.at ? x : a);
        m.deeds.splice(m.deeds.indexOf(least), 1);
    }
    judge(T, m, d);
    if (d.g && d.held !== undefined) learnStore(T, m, `${T.houseFor(d.by)}:${d.g}`, {n: d.held, at: d.at, from: d.from, root: d.root, sure: d.sure});
    const mine = membersOf(T, d.to).includes(m.id) || T.houseFor(d.to) === m.h;
    if (mine || DEEDS[d.k].spice >= 4) stir(m, d.id, null, d);
    return true;
}

function judge(T, m, d) {
    if (!d.by || d.by === m.id || T.houseFor(d.by) === m.h) return;
    const rule = DEEDS[d.k], hit = membersOf(T, d.to).includes(m.id) || (d.to && T.houseFor(d.to) === m.h);
    const side = d.to && !hit ? tieOf(m, membersOf(T, d.to)[0]).l : 0, bad = rule.to[0] < 0;
    let [l, t] = hit ? rule.to : rule.by;
    if (!hit && side >= 4) { l += near0(rule.to[0] / 2); t += near0(rule.to[1] / 3); }   // done to a friend
    if (!hit && side <= -4 && bad) l = 0;                                                  // done to someone they can't stand
    if (hit && bad && m.tr.spite >= 7) l -= 1;
    l = near0(l * d.sure / 90); t = near0(t * d.sure / 90);
    if (!l && !t) return;
    const old = tieOf(m, d.by);
    if (d.k === 'refused' && old.l <= -3) l = 0;                                          // being told no is a disappointment, not a feud
    if (!l && !t) return;
    const heavy = Math.abs(l) >= 2;
    m.ties[d.by] = {l: clamp(old.l + l, -10, 10), t: clamp(old.t + t, 0, 10), why: heavy && (l < 0) === (old.l + l < 0) ? {k: d.k, to: d.to ?? null, g: d.g ?? null, at: d.at, from: d.from, root: d.root, ...(d.sore ? {sore: d.sore} : {})} : old.why};
}

// ---- telling ----

/** What `s` would pass on to `l`, best first. Empty when there is nothing, or nothing they care to say. */
export function topics(T, s, l) {
    const out = [], now = T.clock, foodLow = T.looksHungry(l.id), sameHouse = s.h === l.h;
    for (const d of s.deeds) {
        if (d.told.includes(l.id) || d.by === l.id || d.root === l.id || d.from === l.id) continue;
        const rule = DEEDS[d.k], onListener = membersOf(T, d.to).includes(l.id) || (d.to && T.houseFor(d.to) === l.h);
        if (rule.ill && T.houseFor(d.by) === s.h && !d.lie) continue;                                   // nobody tells on their own house
        if (d.k === 'means' && (s.plan?.pledge === d.plan || s.plan?.id === d.plan)) continue;      // they are in on it
        if (rule.ill && tieOf(s, d.by).l >= 5 && !(onListener && s.tr.honest >= 7)) continue;       // covering for a friend
        const age = Math.floor((now - d.at) / DAY);
        const v = rule.spice + (onListener ? 6 : 0) + Math.floor(Math.abs(tieOf(l, d.by).l) / 3) - age - (d.sure < 40 ? 2 : 0);
        if (v >= 4 - Math.floor(s.tr.mouth / 4)) out.push({v, d});
    }
    for (const [key, row] of Object.entries(s.b)) {
        const [house, g] = key.split(':');
        if (house === l.h || row.told?.includes(l.id) || row.from === l.id || !['bread', 'flour', 'grain'].includes(g)) continue;
        if (now - row.at > 5 * DAY) continue;
        const bare = row.n <= 1 && row.c !== undefined, heap = row.n >= 60 && row.c === undefined;
        if (bare && T.houseRow(house).beyond) continue;                                               // an empty cart is no news
        if (!bare && !heap && !foodLow) continue;
        if (!sameHouse && heap && T.looksHungry(s.id)) continue;                                      // keeps it back: they may need it themselves
        if (tieOf(s, membersOf(T, house)[0]).l >= 5 && tieOf(s, l.id).l < 2) continue;                    // a friend's larder is nobody's business
        const v = (bare ? 4 : 2) + (heap ? Math.min(4, Math.floor(row.n / 60)) : 0) + (foodLow ? 3 : 0) - Math.floor((now - row.at) / DAY);
        if (v >= 5 - Math.floor(s.tr.mouth / 4)) out.push({v, key, row});
    }
    return out.sort((a, b) => b.v - a.v || ((a.d?.id ?? a.key) < (b.d?.id ?? b.key) ? -1 : 1));
}

/** One person tells another one thing. Trust sets how far it is believed; a loose mouth rounds numbers up. */
export function tell(T, s, l, topic) {
    const trust = tieOf(l, s.id).t, keep = 55 + 4 * trust;
    T.mark(s.id);
    if (topic.d) {
        const d = topic.d;
        d.told = [...d.told, l.id];
        const {told, ...row} = d;
        const fresh = learnDeed(T, l, {...row, from: s.id, sure: Math.max(10, Math.floor(d.sure * keep / 100))});
        if (fresh) T.said({s: s.id, l: l.id, d: {...row, from: d.from}, q: clamp(tieOf(s, d.by).l, -9, 9)});
        return fresh;
    }
    const {key, row} = topic, n = row.n <= 12 ? row.n : Math.round(row.n * (100 + (s.tr.mouth >= 8 ? 15 : 0)) / 500) * 5;
    row.told = [...(row.told ?? []), l.id].slice(-6);
    const fresh = learnStore(T, l, key, {n, at: row.at, from: s.id, root: row.root, sure: Math.max(10, Math.floor(sureNow(row, T.clock) * keep / 100)), ...(row.c !== undefined ? {c: row.c} : {})});
    if (fresh) T.said({s: s.id, l: l.id, key, n, at0: row.at, from: row.from, root: row.root});
    return fresh;
}

// ---- how it is said ----

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth',
    'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
export const num = n => NUM[n] ?? String(n);
export const ordinal = n => ORD[n] ?? (n % 10 === 1 && n % 100 !== 11 ? `${n}st` : n % 10 === 2 && n % 100 !== 12 ? `${n}nd` : n % 10 === 3 && n % 100 !== 13 ? `${n}rd` : `${n}th`);
/** The words used when a scene (or an older save) gives none of its own. A scene's `nouns` replaces any of them: a good is
 *  [one, several, some of it]; `say` holds whole sentences about things only some places have. What a scene already names
 *  (the meeting place, the field, the cart, a tool) is read from there. */
export const NOUNS = Object.freeze({
    goods: {bread: ['loaf', 'loaves', 'bread'], flour: ['measure of flour', 'measures of flour', 'flour'], grain: ['measure of grain', 'measures of grain', 'grain'], coin: ['coin', 'coins', 'coin'],
        wood: ['length of wood', 'lengths of wood', 'wood'], cloth: ['bolt of cloth', 'bolts of cloth', 'cloth'], stool: ['stool', 'stools', 'stools']},
    meet: 'the well', field: 'the field', cart: 'the Town cart', out: 'Town', lane: 'the lane', shop: 'the shop', oven: 'oven', baked: 'baked', baking: 'baking', limb: 'leg',
    say: {hurt: '{xs} old wound opened on the watch', hurtLong: 'The old wound in {xs} leg opened on the night round, and the watch kept to the well and the gate.',
        poor: 'rats got into the field', poorLong: 'Rats got into the field and took half of what was standing.', stalled: 'the mill wheel stopped', gap: 'the old {grain} is nearly gone and the new is still green', gapLong: 'The old {grain} was nearly gone, and what stood in {field} was still green.',
        unpaid: '{X} did not pay the watch {his} {n}{had}, and {to} stopped walking past {his} door at night.'},
});
const fill = (text, words) => text.replace(/\{(\w+)\}/g, (_, k) => words[k] ?? '');
const mass = (g, W = NOUNS) => W.goods[g]?.[2] ?? g, one = s => `${/^[aeiou]/.test(s) ? 'an' : 'a'} ${s}`;
export const amount = (g, n, W = NOUNS) => n === 1 && g !== 'coin' ? one(W.goods[g]?.[0] ?? g) : `${g === 'coin' ? n : num(n)} ${(W.goods[g] ?? [g, g])[n === 1 ? 0 : 1]}`;
/** The same few helpers in the words of one place. */
export function tongue(nouns = {}) {
    const W = {...NOUNS, ...nouns, goods: {...NOUNS.goods, ...nouns.goods}, say: {...NOUNS.say, ...nouns.say}};
    return {W, amount: (g, n) => amount(g, n, W), mass: g => mass(g, W), larder: want => larder(want, W), grudge: over => grudge(over, W), coins: W.goods.coin[1]};
}
export const cap = s => s.replace(/^[^a-zA-Z]*[a-z]/, c => c.toUpperCase());
export const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
export const poss = name => name === 'you' ? 'your' : name.endsWith('s') ? `${name}’` : `${name}’s`;
export const dayOf = at => Math.floor(at / DAY) + 1;
export function whenSaid(at, now) {
    const ago = dayOf(now) - dayOf(at);
    if (ago <= 0) return 'today';
    if (ago === 1) return (at % DAY) >= 1140 || (at % DAY) < 300 ? 'last night' : 'yesterday';
    return ago < 7 ? `${num(ago)} days ago` : ago < 14 ? 'last week' : 'a while back';
}

/** A deed in plain words. `N(id)` gives a name; `me` is said as I/me for whoever is talking. */
export function deedWords(N, d, {me = null, place = p => p, nouns: W = NOUNS} = {}) {
    const by = !d.by ? 'someone' : d.by === me ? 'I' : N(d.by), to = d.to === me ? 'me' : d.to ? N(d.to) : null;
    const of = d.to === me ? 'my' : to ? poss(to) : null, what = d.g ? amount(d.g, d.n, W) : '', was = d.by === me ? 'was' : /^(the |you$)/.test(by) ? 'were' : 'was';
    const mine = does => d.by === me ? does.replace(/\b(his|her|their)\b/g, 'my') : does;      // their own roof is “my roof” when they say it
    switch (d.k) {
    case 'gave': case 'fed': return `${by} gave ${to} ${what}`;
    case 'lent': return `${by} lent ${to} ${what}`;
    case 'repaid': return `${by} paid ${to} back ${what}`;
    case 'broke': return `${by} promised ${to} ${what} and the day came and went`;
    case 'stole': return `${by} took ${what} out of ${of} larder in the night`;
    case 'raided': return `${by}${d.with?.length ? ` and ${list(d.with.map(N))}` : ''} walked in on ${to} and carried off ${what}`;
    case 'means': return `${by} ${was} asking for company to go and take ${mass(d.g, W)} from ${to}`;
    case 'refused': return `${by} said no to ${to}`;
    case 'undercut': return `${by} ${was} selling ${mass('bread', W)} under ${of} price, at ${W.meet}, in front of everyone`;
    case 'dear': return `${by} put ${mass(d.g, W)} up to ${d.n} ${W.goods.coin[1]}`;
    case 'short': return `${by} ${was} giving short weight`;
    case 'slander': return `${by} made up that story about ${to}`;
    case 'warned': return `${by} went to warn ${to}`;
    case 'stood': return `${by} stood in ${poss(to)} doorway and nothing was taken`;
    case 'helped': return `${by} did a day’s work for ${to}`;
    case 'sorry': return `${by} said sorry to ${to}`;
    case 'amends': return `${by} carried ${what} back to ${to}`;
    case 'pooled': return `${by} and ${to} baked together`;
    case 'missing': return `${what} went from ${of} larder and nobody saw who`;
    case 'hungry': return `${by} went without supper`;
    case 'hurt': return fill(W.say.hurt, {x: by, xs: poss(cap(by))});
    case 'stalled': return d.does ? `${d.does} stopped` : W.say.stalled;
    case 'late': return `${W.cart} never came`;
    case 'poor': return W.say.poor;
    case 'gap': return fill(W.say.gap, {grain: mass('grain', W), field: W.field});
    case 'done': return `${by} ${mine(d.does)}`;
    case 'barred': return `${by} will sell no more ${mass(d.g, W)} to ${to}`;
    case 'away': return `${by} sold ${amount('bread', d.n, W)} to ${W.cart} at ${d.c} ${W.goods.coin[1]} and left the shelf bare`;
    case 'stored': return `${by} put ${what} away at ${place(d.pl)}`;
    case 'mouldy': return `${by} gave ${to} ${mass(d.g, W)} with ${d.bad === 2 ? 'mould all through it' : 'grey spots on it'}`;
    case 'robbed': return `${by} took ${what} off ${to} on the open road`;
    case 'carrying': return `${by} ${was} out in the dark with ${what}`;
    case 'showed': return `${by} set ${mine(d.does)} down by ${W.meet} for everyone to see`;
    case 'forgave': return `${by} told ${to} to forget what was owed`;
    case 'settled': return `${by} got ${list(d.with.map(N))} to shake hands`;
    case 'bolted': return `${by} put a new bolt on the door`;
    case 'turned': return `${by} would not go along with it`;
    case 'land': return d.does;
    case 'slight': case 'good': return `${by} ${d.does.replace('{to}', to ?? 'them').replace('{of}', of ?? 'their')}`;
    default: return `${by} did something to ${to}`;
    }
}
/** How a person came by a belief: their own eyes, or a named teller (and who that teller had it from). */
export function sourceWords(N, row, who, now) {
    if (!row) return '';
    if (row.from === 'eyes') return `${N(who)} saw it ${N(who) === 'you' ? 'yourself ' : ''}${whenSaid(row.at, now)}`;
    const through = row.root && row.root !== row.from && row.root !== 'eyes' && row.root !== who ? `, who had it from ${N(row.root)}` : '';
    return `${N(who)} had it from ${N(row.from)}${through}`;
}

// ---- telling it afterwards: events into sentences ----
// Every clause below is read off a stored event. `S` carries N (name), P (pronoun: 0 he, 1 him, 2 his), place and dream names, and the place's own words (tongue).

const GRUDGE = {broke: 'a promise that was never kept', stole: 'what went missing in the night', raided: 'the night they came through the door', refused: 'being turned away',
    undercut: W => `the ${mass('bread', W)} sold under ${poss(W.shop)} price`, dear: W => `the price of ${mass('bread', W)}`, short: 'the short weight', slander: 'a story that was not true', away: W => `the shelf going off to ${W.out}`, means: 'what was being planned',
    barred: 'being told there was nothing for sale', settled: 'a handshake that had not held', robbed: 'what was taken on the open road', mouldy: (W, over) => over.g ? `the ${mass(over.g, W)} that turned out mouldy` : 'what turned out mouldy'};
export const grudge = (over, W = NOUNS) => { const g = over && (typeof over === 'string' ? over : over.sore ?? GRUDGE[over.k]); return typeof g === 'function' ? g(W, over) : g || 'something neither will name'; };
const larder = (want, W = NOUNS) => want.days < 5 ? 'had nothing left to eat' : want.days < 10 ? `was down to the last half ${W.goods.bread[0]}` : want.days < 15 ? `had ${mass('bread', W)} for one more day` : want.days < 25 ? `had ${mass('bread', W)} for two more days` : null;
const was = (S, id) => /^(they|you)$/.test(S.P(id, 0)) ? 'were' : 'was';

/** The belief a choice rested on, and whose word it was. */
export function wordClause(S, by, rows) {
    const r = rows?.find(r => r.k) ?? rows?.[0]; if (!r) return null;
    const who = S.name(by), told = r.from === 'eyes' || r.from === by ? null : r.from;
    let fact;
    if (r.k) fact = S.deed(r);
    else {
        const [h, g] = r.key.split(':'), at = S.house(h);
        fact = r.c !== undefined ? (r.n ? `there ${r.n === 1 ? 'was' : 'were'} ${S.amount(g, r.n)} left at ${S.homeName(h)}` : `there was no ${S.mass(g)} left at ${S.homeName(h)}`) : `${at} had ${S.amount(g, r.n)} put by`;
    }
    if (!told) return r.k ? null : `${who} had seen that ${fact}`;
    const via = r.root && ![r.from, by, 'eyes'].includes(r.root) ? `, who had it from ${S.N(r.root)}` : '';
    return `${S.N(told)}${via}${via ? ',' : ''} had told ${who === S.N(by) ? who : S.P(by, 1)} that ${fact}`;
}
// Why a way was ruled out (plans.js), told afterwards.
const RULED_OUT = {'they are away': 'nobody was in', 'the flour is past the purse': 'the flour cost too much', 'the price is past the purse': 'it cost too much', 'they know of nothing there': 'there was nothing there to go for', 'they already owe there': 'there was something owing there already',
    'they will not serve them there': 'that door was shut', 'they had already said no': 'the answer had already been no', 'not enough of it left': 'there was not enough left', 'nobody sells it': 'nobody was selling any', 'the wheel is stopped': 'the wheel had stopped'};
export const ruledOut = no => RULED_OUT[no] ?? no.replace(/\bis\b/, 'was').replace(/\bare\b/, 'were');
const self = (S, id) => ({he: 'himself', she: 'herself', they: 'themself', you: 'yourself'})[S.P(id, 0)];

const INTENT = {
    borrow: (S, e) => `went to ask ${S.N(e.o.x)} for the loan of ${S.amount(e.o.g, e.o.n)}`,
    beg: (S, e) => `went to ask ${S.N(e.o.x)} for ${S.mass('bread')}, with nothing to offer for it`,
    hire: (S, e) => `offered ${S.N(e.o.x)} half a day’s work for ${S.amount(e.o.g, e.o.n)}`,
    pool: (S, e) => `asked to use ${poss(S.N(e.o.x))} ${S.W.oven} and share out what came of it`,
    steal: (S, e) => `made up ${S.P(e.by, 2)} mind to go to ${S.homeName(e.o.h)} in the night`,
    raid: (S, e) => `asked ${list(e.o.with.map(S.N))} to come along and take ${S.mass(e.o.g)} from ${S.house(e.o.h)}`,
    undercut: (S, e) => `${e.o.shelf ? 'took what was on the shelf' : `${S.W.baked} a batch`} to sell at ${S.W.meet} for ${e.o.c} ${S.coins} ${one(S.W.goods.bread[0])}, under ${poss(S.N(e.o.x))} price`,
    bar: (S, e) => `had sold ${S.N(e.o.x)} the last ${S.mass(e.o.g)} ${S.P(e.o.x, 0)} would get`,
    slander: (S, e) => `went looking for someone to tell a story about ${S.N(e.o.x)} to`,
    give: (S, e) => `put ${S.amount(e.o.g, e.o.n)} aside for ${S.N(e.o.x)}`,
    warn: (S, e) => `went to tell ${S.N(e.o.x)}`, dissuade: (S, e) => `went to talk ${S.N(e.o.x)} out of it`,
    guard: (S, e) => `sat up all night at ${S.homeName(e.o.h)}`, sorry: (S, e) => `went to make it up with ${S.N(e.o.x)}`,
    ration: (S, e) => `cut ${S.P(e.by, 2)} ${S.mass('bread')} in half`, mend: (S, e) => `set about ${S.tool(e.o.id)}`, tend: (S, e) => `went to see to ${poss(S.N(e.o.x))} ${S.W.limb}`,
    craft: (S, e) => e.o.use === 'mend' ? `set about ${S.tool(e.o.it)} in a way of ${S.P(e.by, 2)} own` : e.o.use === 'leg' && e.o.act?.ready ? `went through ${S.P(e.by, 2)} recipes for something that might help` : e.o.use === 'leg' ? `had something for ${e.o.it === e.by ? `${S.P(e.by, 2)} own` : poss(S.N(e.o.it))} ${S.W.limb} that most people here don’t know` : `set about the ${e.o.want === 'clean' ? 'mould' : 'damp'} in the larder in a way of ${S.P(e.by, 2)} own`,
    present: (S, e) => `thought ${S.N(e.o.x)} might like ${S.amount(e.o.g, e.o.n)}`, showpiece: (S, e) => `set out to make ${e.o.does}, for the look on some faces`,
    press: (S, e) => `went to ask ${S.N(e.o.x)} for the ${S.amount(e.o.g, e.o.n).replace(/^an? /, '')} that ${S.P(e.o.x, 0)} owed`, bolt: () => 'went to see about a bolt for the door', mediate: (S, e) => `went to get ${S.N(e.o.x)} and ${S.N(e.o.y)} speaking again`, repay: () => 'went to pay back what was owed',
    buy: (S, e) => `set out to buy ${S.amount(e.o.g, e.o.n)}`, dream: (S, e) => `made a start on ${S.dream(e.o.id)}`, reprice: () => 'thought about the price', comfort: () => 'thought about cloth', bake: () => 'meant to bake', mill: () => 'meant to go to the mill', sell: () => 'meant to sell'};
const NO = {
    food: (S, e) => `${S.P(e.by, 0)} had ${e.days < 20 ? 'barely enough' : e.days < 45 ? `only a few days’ ${S.mass('bread')}` : 'to think of the house'} ${e.days < 45 ? S.P(e.by, 0) === 'you' ? 'yourself' : self(S, e.by) : 'first'}`,
    none: (S, e) => e.o?.g ? `there was no ${S.mass(e.o.g)} in the house` : `there was none in the house`, broken: (S, e) => e.who && e.who !== e.by ? `${S.N(e.who)} was still waiting for what ${S.P(e.to, 0)} had promised` : `the last promise had not been kept`,
    tie: (S, e) => e.who && e.who !== e.to ? e.l > 0 ? `it was ${S.N(e.who)}, and ${S.P(e.by, 0)} would not do that to ${S.P(e.who, 1)}` : `${S.P(e.by, 0)} could not see past ${S.grudge(e.over)}` : `${S.P(e.by, 0)} had not got over ${S.grudge(e.over)}`,
    wrong: (S, e) => `${S.P(e.by, 0)} would not take from a neighbour`, fear: (S, e) => `somebody was going to get hurt`, need: (S, e) => `${S.P(e.by, 0)} was not hungry`, stand: (S, e) => `people would hear of it`,
    coin: (S, e) => `${S.P(e.by, 0)} could not spare the coin`, stock: (S, e) => `it was wanted for the work`, effort: (S, e) => `${S.P(e.by, 0)} had enough to do`, owe: () => 'it would have been one more thing owed', dream: () => 'there was nothing that wanted doing'};
const noWhy = (S, e) => (NO[e.why] ?? (() => null))(S, e);

const BECAUSE = (S, e) => {
    const b = e.because, who = S.name(e.by);
    if (b.k === 'rival') return null;
    if (b.k === 'alone') return `nobody else would go`;
    if (b.k === 'thin') return `with only ${list(b.with.map(S.N))} beside ${S.P(e.by, 1)} it looked a lot less likely`;
    if (b.k === 'fed') return `there was ${S.mass('bread')} in the house again`;
    if (b.k === 'talked') return `${S.N(b.x)} had talked ${S.P(e.by, 1)} out of it`;
    if (b.key && !b.key.includes(':')) return b.from && b.from !== 'eyes' ? `${S.N(b.from)} had told ${S.P(e.by, 1)} something that changed it` : null;
    if (!b.key?.includes(':')) return null;
    const [h, g] = b.key.split(':'), left = b.n ? `only ${S.amount(g, b.n)} left` : `no ${S.mass(g)} left`;
    return b.from === 'eyes' ? `${who} got to ${S.homeName(h)} and found ${left}` : `${S.N(b.from)} said there was ${left} at ${S.homeName(h)}`;
};

/** The next way of saying a thing: turn about, so two of a kind never sound alike in one telling. */
export const turn = (S, key, ways) => { const u = S.used ??= {}, n = u[key] = (u[key] ?? -1) + 1; return ways[n % ways.length]; };

const what = (S, e) => !e.d?.to ? 'what was being planned' : `the ${S.mass(e.d.g ?? 'bread')} at ${S.homeName(S.houseOf(e.d.to))}`;
// What is different now that it is finished: only what the finishing really changed.
const after = (S, e) => { const g = e.gives ?? {}; return g.tool ? ` ${cap(g.tool)} has run easier since.` : g.like ? ` ${cap(S.N(g.like))} has thought the better of ${S.P(e.by, 1)} for it.` : g.trust ? ` People have trusted ${S.P(e.by, 1)} more for it.` : g.skill ? ` It is work ${S.P(e.by, 0)} can do alone now.` : g.all ? ` Everybody liked ${S.P(e.by, 1)} a little better the next day.` : ''; };
/** Somebody going from door to door for bread, told once: what they had left, what was said at the doors, and how it came out. */
export function searchLine(S, b, sub) {
    const id = b.who, he = S.P(id, 0), him = S.P(id, 1), his = S.P(id, 2), plan = b.es.find(e => e.k === 'plan'), end = b.es.findLast(e => e.relief || e.k === 'done' && e.way !== 'ration'), nos = [...new Map(b.es.filter(e => e.k === 'refuse' && e.by !== end?.x).map(e => [e.by, e])).values()], went = b.es.filter(e => e.k === 'hungry').at(-1), cut = b.es.some(e => e.way === 'ration');
    const need = plan && S.larder(plan.want) ? S.larder(plan.want) + (plan.want.coin < 40 ? ` and ${plan.want.coin ? S.amount('coin', plan.want.coin) : 'no coin'}` : '') : 'was running short';
    const by = {spare: [], work: [], sore: [], broken: [], heard: [], kept: []};
    for (const r of nos) (r.why === 'broken' ? r.who && r.who !== r.by ? by.heard : by.broken : r.why === 'tie' && r.l < 0 ? by.sore : ['dream', 'effort', 'coin', 'stock'].includes(r.why) ? by.work : r.why === 'food' && (r.days >= 25 || r.days > (plan?.want.days ?? 0) + 6) ? by.kept : by.spare).push(r);
    const who = rs => list(rs.map(r => S.N(r.by))), said = [];
    if (by.spare.length) said.push(by.spare.length > 2 ? turn(S, 'spare3', [`${who(by.spare)} were no better off`, `${who(by.spare)} had none to spare`, `there was nothing to be had from ${who(by.spare)}`]) : `${who(by.spare)} ${turn(S, 'spare', ['had none to spare', by.spare.length > 1 ? 'were short themselves' : 'was short as well', 'could only show ' + him + ' an empty shelf'])}`);
    if (by.kept.length) said.push(`${who(by.kept)} had some put by and ${turn(S, 'kept', ['would not part with it', 'was not sharing it', 'said it had to last'].map(t => by.kept.length > 1 ? t.replace('was', 'were') : t))}`);
    if (by.work.length) said.push(`${who(by.work)} had no use for another pair of hands`);
    for (const r of by.sore) said.push(`${S.N(r.by)} had not got over ${S.grudge(r.over)}`);
    if (by.broken.length) said.push(`${who(by.broken)} ${by.broken.length > 1 ? 'were' : 'was'} still waiting to be paid back from the last time`);
    if (by.heard.length) said.push(`${who(by.heard)} had heard how long ${S.N(by.heard[0].who)} had been waiting for what ${he} promised`);
    let how = null;
    if (end) {
        const x = end.x ? S.N(end.x) : null, what = end.n ? S.amount(end.g ?? end.o?.g ?? 'bread', end.n) : null;
        how = end.way === 'borrow' ? end.free ? `${x} gave ${him} ${what} and would not hear of being paid back` : turn(S, 'lent', [`${x} lent ${him} ${what}`, `it was ${x} who lent ${him} ${what}`])
            : end.way === 'beg' ? `${x} gave ${him} ${what} for nothing` : end.way === 'hire' ? !end.n ? `${he} worked half a day for ${x}, who then had nothing to pay ${him} with` : turn(S, 'hired', [`${he} worked half a day for ${x} and was paid in ${S.mass(end.g === 'coin' ? 'coin' : 'bread')}`, `${x} had work going, and ${he} came home with ${what}`, `half a day’s work for ${x} got ${him} ${what}`])
            : end.way === 'pool' ? `${he} ${S.W.baked} at ${poss(x)} ${S.W.oven} and they split the batch` : end.way === 'buy' ? turn(S, 'bought', [`${he} found ${what} for sale at ${end.c} ${S.coins}`, `${he} paid ${end.c} ${S.coins} apiece for ${what}`, `in the end there was ${what} to be bought, at ${end.c} ${S.coins}`])
            : end.way === 'sell' ? `${x} took ${his} ${S.mass(end.g)} for ${S.amount('bread', end.swap)}` : null;
    }
    if (how?.startsWith(`${he} `) && nos.length) how = S.N(id) + how.slice(he.length);
    const lead = said.length ? S.N(id) : he, tail = went?.n > 1 ? ` That was after ${num(went.n)} nights without supper.` : went && !how ? ` ${cap(cut ? he : lead)} went to bed without any.` : '', halves = cut && !how ? `${lead} cut ${his} ${S.mass('bread')} in half and waited` : null, res = how ?? halves;
    if (!said.length && !res) return went ? `${cap(sub)} went ${went.n > 1 ? `${num(went.n)} nights` : 'to bed'} without supper.` : '';
    const middle = said.length ? `${cap(said.join('; '))}` : null;
    return `${cap(sub)} ${need}${middle ? `. ${middle}` : ''}${res ? middle ? turn(S, 'but', [`. ${cap(res)}`, `, but ${res}`, `. Then ${res}`]) : `, so ${res}` : ''}.${tail}`;
}

/** One event as a sentence. `sub` is what to call the person it is about: a name the first time, a pronoun after. */
export function eventLine(S, e, sub) {
    const o = e.o ?? {}, him = sub && sub !== S.P(e.by, 0) ? sub : S.P(e.by, 1), his = S.P(e.by, 2), x = e.x ? S.N(e.x) : null;
    if (e.say) return fill(e.say, {X: cap(sub ?? ''), him, his, he: S.P(e.by, 0), y: x ?? '', Y: cap(x ?? ''), yhe: e.x ? S.P(e.x, 0) : '', yhim: e.x ? S.P(e.x, 1) : '', yhis: e.x ? S.P(e.x, 2) : '', xs: sub === S.P(e.by, 0) ? his : poss(sub ?? ''), ys: x ? poss(x) : '', with: list((e.with ?? []).map(S.N))});
    switch (e.k) {
    case 'plan': {
        const need = e.again ? null : ['food'].includes(e.want.top) || e.want.days < 15 ? S.larder(e.want) : null, word = ['steal', 'raid', 'borrow', 'warn', 'dissuade', 'guard', 'buy', 'give'].includes(e.way) ? wordClause({...S, name: () => sub}, e.by, e.word) : null;
        const sore = e.sore ?? (e.want.who === undefined || e.want.who === o.x ? e.want.over : null);
        const over = ['undercut', 'slander'].includes(e.way) ? `${sub} had not forgiven ${S.N(o.x)} for ${S.grudge(sore)}, and` : null;
        const act = INTENT[e.way]?.(S, e) ?? `tried to ${e.way}`;
        if (e.way === 'waylay') return `${cap(sub)} ${S.larder(e.want) ?? 'was running short'}.`;      // what came of it says the rest
        const out = e.other && ['steal', 'raid', 'beg'].includes(e.way) && e.other.no ? ` ${cap(S.P(e.by, 0))} could not ${({buy: 'buy any', borrow: 'borrow', hire: 'find work', pool: 'bake with anyone'})[e.other.way] ?? 'do better'}: ${ruledOut(e.other.no)}.` : '';
        if (over && e.way === 'undercut') return `${cap(sub)} ${turn(S, 'cross', [`had not forgiven ${S.N(o.x)} for`, `was still sore at ${S.N(o.x)} about`, `could not let go of`])} ${S.grudge(sore)}, and ${o.shelf ? 'took what was on the shelf' : S.W.baked} to sell at ${S.W.meet} for ${o.c} ${S.coins} ${one(S.W.goods.bread[0])}, under ${poss(S.N(o.x))} price.`;
        if (over) return `${cap(over)} ${S.P(e.by, 0)} ${act}.`;
        if (need && word) return `${cap(sub)} ${need}${word.startsWith(sub) ? ` and ${word.slice(sub.length + 1)}` : `, and ${word.replace(`told ${S.N(e.by)} `, `told ${S.P(e.by, 1)} `)}`}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        if (need) return `${cap(sub)} ${need}${e.want.coin < 40 ? ` and ${e.want.coin ? S.amount('coin', e.want.coin) : 'no coin'}` : ''}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        if (word) return `${cap(word)}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        return `${cap(sub)} ${act}.`;
    }
    case 'drop': { const b = BECAUSE({...S, name: () => sub}, e); if (!b && ['raid', 'steal'].includes(e.way)) return `${cap(sub)} ${e.because.k === 'rival' ? 'found another way first and stayed home' : 'thought better of it'}.`; return b ? `${cap(b)}, so ${b.startsWith(sub) ? S.P(e.by, 0) : sub} gave that up.` : ''; }
    case 'refuse': { const w = noWhy(S, e), to = S.called === undefined || S.called === e.to ? S.P(e.to, 1) : S.N(e.to); return e.kind === 'raid' ? `${cap(S.N(e.by))} would not go${w ? `: ${w}` : ''}.` : `${cap(S.N(e.by))} told ${to} no${w ? `; ${w}` : ''}.`; }
    case 'agree': return e.kind === 'raid' ? `${cap(S.N(e.by))} said yes${e.why === 'food' ? `, being hungry ${self(S, e.by)}` : e.why === 'tie' && e.who && e.who !== e.to ? ` because of ${S.N(e.who)} and ${S.grudge(e.over)}` : ''}.` : ['hire', 'pool'].includes(e.kind) ? '' : `${cap(S.N(e.by))} said ${S.P(e.by, 0)} would come and help.`;
    case 'backed': return `On the night, ${S.N(e.by)} would not go through with it.`;
    case 'missing': return `${cap(sub)} counted the larder in the morning and came up ${S.amount(e.g, e.n)} short. ${e.who ? `${cap(S.P(e.by, 0))} thought of ${S.N(e.who)} first, ${e.why?.k === 'hungry' ? `having ${e.why.from && e.why.from !== 'eyes' ? `heard from ${S.N(e.why.from)}` : 'seen'} that ${S.P(e.who, 0)} went without supper` : e.why?.k === 'met' ? `having ${e.why.from && e.why.from !== 'eyes' ? `heard from ${S.N(e.why.from)} who was` : `met ${S.P(e.who, 1)}`} out in the dark with a load` : e.why?.k === 'before' ? 'because of the last time' : `for no better reason than ${S.grudge(e.over === undefined ? S.over(e.by, e.who) : e.over)}`}.` : `${cap(S.P(e.by, 0))} had nobody to blame for it.`}`;
    case 'broke': return e.kind === 'loan' ? `${cap(S.N(e.by))} was to give ${S.N(e.to)} back ${S.amount(e.g, e.n)}, and the day went by without a word.` : fill(S.W.say.unpaid, {X: cap(S.N(e.by)), his: S.P(e.by, 2), n: S.amount(e.g, e.n), had: e.had < e.n ? `, having ${e.had ? S.amount(e.g, e.had) : 'none'} in the house` : '', to: S.N(e.to)});
    case 'hungry': return e.n > 1 ? `${cap(sub)} had now gone ${num(e.n)} nights without supper.` : `${cap(sub)} went to bed without supper.`;
    case 'hurt': return fill(S.W.say.hurtLong, {X: cap(S.N(e.by)), x: S.N(e.by), xs: poss(S.N(e.by))});
    case 'late': return `${cap(S.W.cart)} did not come on its day.`;
    case 'poor': return S.W.say.poorLong;
    case 'gap': return fill(S.W.say.gapLong, {grain: S.mass('grain'), field: S.W.field});
    case 'stalled': return `${cap(e.name)} stopped.`;
    case 'cart': return '';
    case 'sat': return `${cap(sub)} ${S.larder(e.want) ?? 'was worried'} and stayed where ${S.P(e.by, 0)} ${was(S, e.by)}${e.no ? `: ${ruledOut(e.no)}` : ''}.`;
    case 'fail': if (e.no === 'away') return `${cap(sub)} could not find ${x ?? (o.x ? S.N(o.x) : 'anyone')} in.`;      // whatever the errand was, it never got as far as being said
        switch (e.way) {
        case 'steal': return e.no === 'awake' && x ? `${cap(S.N(e.x))} was ${e.sat ? 'sitting up' : 'there and awake'}. ${cap(S.N(e.by))} said something about a walk and went home with nothing.` : e.no === 'bolted' ? `The door had a new bolt on it. ${cap(S.N(e.by))} went home.` : e.no === 'bare' ? turn(S, 'empty', [`There was nothing there to take.`, `The shelf was bare when ${S.P(e.by, 0)} got to it.`]) : e.no === 'pity' && x && e.n ? turn(S, 'pity', [`${cap(sub)} got as far as the shelf, saw that ${S.amount(o.g, e.n)} was all there was on it, and went home without.`, `The door was no trouble. ${cap(sub)} looked at the ${S.amount(o.g, e.n).replace(/^an? /, '')} on the shelf for a while and left everything where it was.`]) : '';
        case 'raid': return e.no === 'stood' && x ? `${cap(S.N(e.x))} stood in the doorway and did not move. ${cap(sub)}${e.with?.length ? ` and ${list(e.with.map(S.N))}` : ''} went home with nothing, and everyone inside knew ${e.by === 'player' && !e.with?.length ? 'your face' : 'their faces'}.` : e.no === 'bare' ? `${cap(list([e.by, ...(e.with ?? [])].map(S.N)))} got as far as the shelf, and there was no ${S.mass(o.g)} on it to take.` : e.no === 'unanswered' ? `${cap(sub)} stood outside ${S.homeName(o.h)} until the cold got to ${him}, and left.` : '';
        case 'undercut': return `Nobody at ${S.W.meet} wanted any.`;
        case 'slander': return !e.y ? '' : `${cap(S.N(e.y))} did not believe a word of it, and thought less of ${him}.`;
        case 'dissuade': return e.no === 'unmoved' && x ? `${cap(sub)} went to find ${x} about ${what(S, e)}. ${cap(S.N(e.x))} heard ${him} out and promised nothing.` : '';
        case 'press': if (!x || !e.g) return ''; return e.no === 'cant' ? `${cap(sub)} went to ask ${x} for the ${S.amount(e.g, e.n)}. ${cap(S.P(e.x, 0))} had ${e.had ? `only ${S.amount(e.g, e.had)}` : 'nothing'}, and they parted badly.` : e.no !== 'wont' ? '' : `${cap(sub)} went to ask ${x} for the ${S.amount(e.g, e.n)}. ${cap(S.P(e.x, 0))} had it and would not hand it over.`;
        case 'mediate': return e.no !== 'stubborn' || !e.y ? '' : `${cap(S.N(o.who ?? e.by))} tried to get ${S.N(e.x)} and ${S.N(e.y)} speaking again. ${cap(S.N(e.x))} would not hear of it${e.over ? `, over ${S.grudge(e.over)}` : ''}.`;
        case 'craft': return !x || !e.work || !['weak', 'worse'].includes(e.no) ? '' : `${cap(sub)} brewed ${/^(a|an|the) /.test(e.work) ? e.work : one(e.work)} for ${e.x === e.by ? `${his} own` : poss(x)} ${S.W.limb}. ${e.no === 'worse' ? 'It stung, and the leg was no better.'.replace('leg', S.W.limb) : 'It did nothing at all.'}`;
        case 'waylay': return e.no !== 'stood' || !x ? '' : `${cap(sub)} stepped in front of ${x} on the road, wanting the ${S.mass(o.g)}. ${cap(S.N(e.x))} kept walking.`;
        case 'dream': return e.no === 'short' ? `There was not ${S.mass(e.g)} enough for it, so ${sub} put it off.` : e.no === 'refused' && x ? `${cap(S.N(e.x))} said not this week.` : '';
        default: return e.no === 'refused' && e.over && x ? `${cap(S.N(e.x))} would not serve ${him}, over ${S.grudge(e.over)}.` : e.no === 'bare' && e.way === 'buy' ? `${cap(sub)} went to ${S.homeName(o.h)} for ${S.mass(o.g)} and there was none left.` : '';
    }
    case 'eased': return `${cap(S.N(e.by))} took the other end of ${poss(S.N(e.to))} load.`;
    case 'mouldy': return `The ${S.mass(e.g)} ${S.N(e.to)} had from ${S.N(e.by)} ${e.bad === 2 ? 'was mouldy right through' : 'had grey spots on it'}, and ${S.P(e.to, 0)} noticed.`;
    case 'done': switch (e.way) {
        case 'present': return turn(S, 'gift', [`${cap(sub)} carried ${S.amount(e.g, e.n)} over to ${x}, for no reason but that ${S.P(e.by, 0)} liked ${S.P(e.x, 1)}.`, `${cap(sub)} turned up at ${poss(x)} door with ${S.amount(e.g, e.n)} and did not stay.`, `${cap(x)} had ${S.amount(e.g, e.n)} from ${S.N(e.by)}, unasked.`]);
        case 'showpiece': return `${cap(sub)} made ${e.does} and set it down by ${S.W.meet}, where ${list(e.seen.slice(0, 3).map(S.N))} could not miss it.`;
        case 'press': return e.forgave ? `${cap(sub)} went to ask ${x} for the ${S.amount(e.g, e.n)} ${S.P(e.x, 0)} owed, saw how things were, and told ${S.P(e.x, 1)} to forget it.` : `${cap(sub)} went round to ${x} about the ${S.amount(e.g, e.n)}, and ${e.late ? 'this time ' : ''}came home with it.${e.kind === 'watch' ? ` ${cap(S.N(e.by))} walks past ${S.P(e.x, 2)} door at night again.` : ''}`;
        case 'bolt': return `${cap(sub)} put a new bolt on the door${e.about ? e.about.k === 'missing' || !e.about.by ? ` after what went missing${e.about.to ? ` at ${poss(S.N(e.about.to))}` : ''}` : e.about.from && e.about.from !== 'eyes' && e.about.from !== e.by ? `, after what ${S.N(e.about.from)} said about ${S.N(e.about.by)}` : ` because of ${S.N(e.about.by)}` : ''}.`;
        case 'mediate': return `${cap(sub)} got ${S.N(e.x)} and ${S.N(e.y)} to shake hands${e.about ? ` over ${S.grudge({k: e.about.k})}` : ''}.${e.terms ? ` ${cap(S.N(e.terms.by))} paid ${S.N(e.terms.to)} ${S.amount('coin', e.terms.n)} there and then, with ${S.amount('coin', e.terms.left)} to follow in a week.` : ''}`;
        case 'craft': { const own = e.it === e.by ? `${S.P(e.by, 2)} own` : e.use === 'leg' ? poss(S.N(e.it)) : null, went = !e.into ? '' : e.into === e.by ? ` Most of it is in ${S.P(e.by, 1)} now.` : ` It went into ${e.called ?? (e.into.startsWith('h.') ? `${poss(S.house(e.into.slice(2)))} larder` : S.N(e.into))}.`;
            return e.use === 'leg' ? e.work ? `${cap(sub)} brewed ${/^(a|an|the) /.test(e.work) ? e.work : one(e.work)} for ${own} ${S.W.limb}, and it helped.` : `${cap(sub)} saw to ${own} ${S.W.limb}, in a way most people here don’t know how to.${went}`
                : `${cap(sub)} drew the ${e.use === 'mend' ? 'wear' : e.want === 'dry' ? 'damp' : 'mould'} out of ${e.use === 'mend' ? e.name : `${S.P(e.by, 2)} own larder`} with nothing but ${S.P(e.by, 2)} hands and some breath.${went}`; }
        case 'waylay': return `${cap(sub)} met ${x} on the road with ${S.P(e.x, 2)} arms full, and took ${S.amount(o.g, e.n)}.`;
        case 'bar': return `${cap(sub)} told ${x} there would be no more ${S.mass(e.g)} for ${S.P(e.x, 1)}${e.over ? `, over ${S.grudge(e.over)}` : ''}.`;
        case 'borrow': return `${cap(x)} let ${him} have ${S.amount(e.g, e.n)}${e.free ? ' and would not hear of being paid back' : ', to be paid back in a week'}.`;
        case 'beg': return `${cap(x)} gave ${him} ${S.amount(e.g, e.n)}.`;
        case 'hire': return e.n ? `${cap(sub)} worked the half day for ${x} and came home with ${S.amount(e.g, e.n)}.` : `${cap(sub)} worked the half day for ${x}, who had nothing left to pay ${him} with.`;
        case 'pool': return `They ${S.W.baked} together, and ${sub} took ${S.amount('bread', e.n)} home.`;
        case 'steal': return `${cap(sub)} came away with ${S.amount(o.g, e.n)}. ${e.seen?.length ? `${cap(list(e.seen.map(S.N)))} had heard the latch and saw who it was.` : 'Nobody woke.'}`;
        case 'raid': return `${e.with?.length ? `${cap(list([e.by, ...e.with].map(S.N)))} went through the door together` : `${cap(sub)} went in alone`}${e.past?.length ? `, past ${list(e.past.map(S.N))},` : ''} and carried off ${S.amount(o.g, e.n)}.`;
        case 'undercut': return `${cap(list(e.to.map(S.N)))} bought ${num(e.n)} between them.`.replace(/^(\S+) bought (\S+) between them/, '$1 bought $2');
        case 'slander': return `${cap(S.N(e.y))} heard that ${S.N(e.x)} gave short weight, and believed it. It was not true.`;
        case 'give': return `${cap(sub)} took ${S.amount(e.g, e.n)} round to ${x}, who had gone without.`;
        case 'warn': return `${cap(sub)} went and told ${x} that ${S.deed(e.d)}.`;
        case 'dissuade': return `${cap(sub)} went to find ${x} about ${what(S, e)} and talked ${S.P(e.x, 1)} out of it.`;
        case 'guard': return '';
        case 'sorry': return e.back ? `${cap(sub)} carried ${S.amount(e.g, e.back)} back to ${x} and said where they had been.` : e.did ? `${cap(sub)} went to ${x} and owned up to it.` : `${cap(sub)} went to ${x} and said sorry about ${S.grudge(e.over)}.`;
        case 'tend': return turn(S, 'tend', [`${cap(sub)} cleaned the wound in ${poss(x)} ${S.W.limb} and tied it properly.`, `${cap(sub)} brought clean linen for ${poss(x)} ${S.W.limb}.`]);
        case 'mend': return `${cap(sub)}${e.x ? ` and ${S.N(e.x)}` : ''} got ${e.name} ${e.stopped ? 'turning again' : 'running true'}.`;
        case 'sell': return e.swap ? `${cap(e.x ? S.N(e.x) : S.house(o.h))} had no coin to pay for ${poss(sub === S.P(e.by, 0) ? S.N(e.by) : sub)} ${S.mass(e.g)}, so ${S.P(e.by, 0)} took ${S.amount('bread', e.swap)} for it instead.` : `${cap(S.W.cart)} was paying ${e.c} ${S.coins} ${one(S.W.goods.bread[0])}${e.shop ? ` against ${e.shop} at ${S.W.shop}` : ''}. ${cap(sub)} sold it ${S.amount('bread', e.n)} and left the shelf bare.`;
        case 'reprice': return e.c > e.was ? `${cap(sub)} put ${S.mass(e.g)} up from ${e.was} ${S.coins} to ${e.c}.` : `${cap(sub)} brought ${S.mass(e.g)} down from ${e.was} ${S.coins} to ${e.c}.`;
        case 'repay': return `${cap(sub)} paid ${x} back ${S.amount(e.g, e.n)}${e.late ? ', late' : ''}.`;
        case 'dream': return e.part ? '' : `${cap(sub)} ${e.does}${e.with?.length ? `, with ${list(e.with.map(S.N))}` : ''}.${after(S, e)}`;
        case 'ration': return ''; case 'buy': return `${cap(sub)} bought ${S.amount(o.g, e.n)} at ${e.c} ${S.coins}.`;
        default: return '';
    }
    default: return '';
    }
}
export {larder};
