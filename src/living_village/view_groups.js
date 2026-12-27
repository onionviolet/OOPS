// Groups as the player meets them: a box at the well, somebody at the door asking them in, a name overheard. There is no list
// of groups. What is shown is what the player is part of, has seen done or has been told; a group that hides stays out of every
// line here until something gives it away, and then only as much as was given away.
import {DAY, PACKS} from './vocabulary.js';
import {chronicle, groupsOf, known, overheard} from './groups_say.js';
import {groupWaiting, playerGroup} from './groups_play.js';
import {amount, cap, list} from './word.js';
import {formatDuration} from '../number_format.js';

// The minutes each talk here takes; view_ways.js spends the same.
export const GROUP_TALK = {gjoin: 15, gtell: 20, gpropose: 15, graise: 10};
const after = kind => formatDuration(GROUP_TALK[kind]);
const ME = 'player', HIDES = ['take', 'lean'], INSIDE = ['bread', 'flour', 'grain', 'coin'];
// Told to nobody outside unless they heard of that very thing.
const QUIET = ['took', 'turned back', 'both', 'one of them', 'dipped', 'bought', 'not bought', 'turned', 'split coin', 'merged', 'went on'];
const row = (id, label, cost = '', reason = '') => ({id, label, cost, reason});
const minds = v => v.engine.world.holders[ME].state[PACKS.people].deeds;
const namesOf = g => [g.name?.words, ...(g.names ?? []).map(n => n.words), g.slur?.name?.words].filter(Boolean);

/** What the player knows of each group: `in`, or `open` (seen or told of something done in plain sight), or a bare name. */
export function groupsKnown(v) {
    const {S} = groupsOf(v.engine); if (!S) return [];
    const heardOf = new Map(known(v.engine).map(k => [k.id, k])), said = minds(v).map(d => d.does ?? '').join('\n');
    return [...S.list, ...S.past].flatMap(g => {
        const inside = !!g.stakes?.[ME], rows = (S.heard[ME]?.[g.id] ?? []).map(r => r[0]), kinds = (g.customs ?? []).map(c => c.k ?? c), plain = g.w !== 'taking' && kinds.some(k => k !== 'rule' && !HIDES.includes(k)), open = inside || plain && (rows.length > 0 || v.named[g.id]?.open === 1);
        const named = open || Object.hasOwn(v.named, g.id) || namesOf(g).some(n => said.includes(n)); if (!named) return [];
        const live = S.list.includes(g);
        return [{id: g.id, g, live, in: inside, open, rows, name: g.name.words, text: open && live ? heardOf.get(g.id)?.text || said_(S, g) : ''}];
    });
}
/** A box seen standing somewhere, in the plainest words for it. */
const said_ = (S, g) => `${cap(g.name.words)}: a box to put in and take from, at ${S.places[g.meet.place] ?? 'the well'}.`;
const plainName = (S, words, knows) => [...S.list, ...S.past].filter(g => !knows.has(g.id)).some(g => namesOf(g).some(n => words.toLowerCase().includes(n.toLowerCase())));
/** What the player has just come across, for the host to remember: a name said within earshot, or a box standing in the open. */
export function namedNear(v, ears, since) {
    const {S, B, now} = groupsOf(v.engine), out = []; if (!S) return out;
    for (const r of B.talk) if (r.n?.words && ears.includes(r.place) && now - r.at <= since) { const g = [...S.list, ...S.past].find(g => namesOf(g).includes(r.n.words)); if (g && !Object.hasOwn(v.named, g.id)) out.push([g.id, {at: now}]); }
    for (const g of S.list) if (g.box && g.w !== 'taking' && v.named[g.id]?.open !== 1 && g.customs.some(c => c.k === 'pot') && ears.includes(v.engine.world.holders[g.box]?.place)) out.push([g.id, {at: now, open: 1}]);
    return out;
}

/** Stories of the groups the player knows, less whatever was done out of sight. */
export function groupStories(v, from, to, most) {
    const world = v.engine.world, {S, B} = groupsOf(v.engine); if (!S) return [];
    const mine = new Map(groupsKnown(v).filter(k => k.open || k.rows.length).map(k => [k.id, k])), all = new Set(groupsKnown(v).map(k => k.id)), ideas = new Map(B.list.filter(e => e.k === 'named' && e.i).map(e => [e.i, e.g]));
    const list_ = B.list.filter(e => {
        const k = mine.get(e.g ?? ideas.get(e.i)); if (!k) return false;
        if ([e.by, e.to, e.x].includes(ME)) return true;
        // How a hiding group began, and who said yes to it, is not in its name. Only a thing the player was told outright is.
        if (!k.open) return e.k !== 'named' && k.rows.includes(e.id);
        if (k.rows.includes(e.id) || e.deed && k.rows.includes(e.deed)) return true;
        return k.in ? !e.secret : k.open && !e.secret && !e.hard && !QUIET.includes(e.k) && !HIDES.includes(e.c);
    });
    const holder = world.holders['v.groups.told'], told = {...world, holders: {...world.holders, 'v.groups.told': {...holder, state: {...holder.state, [PACKS.groups]: {...B, list: list_}}}}};
    return chronicle(told, from, to, {most, knows: 'player'}).filter(r => !plainName(S, r.text, all));
}
export const groupTalk = (v, place, since) => {
    const {B, now} = groupsOf(v.engine), rows = B.talk.filter(r => r.place === place && now - r.at <= since), said = overheard(v.engine, place, {since});
    return said.map(t => { const r = rows.find(r => r.at === t.at && r.s === t.who && r.l === t.to); return {...t, key: `${r?.k} ${r?.n?.words ?? r?.x ?? ''}`, v: r?.n ? 9 : 5}; });
};

/** Somebody waiting on the player's word. `urgent` ones came to the door for something; an asking-in can wait. */
export const groupCalls = v => groupWaiting(v.engine).map(w => ({...w, urgent: w.kind !== 'join', need: w.kind === 'levy' ? {g: 'coin', n: w.n, on: 'pay'} : w.kind === 'claim' ? {g: w.good, n: w.n, on: 'yes'} : null}));

/** Whoever the player has reason to think is in it. */
const membersKnown = (v, k) => {
    const {S, B} = groupsOf(v.engine); if (k.in) return Object.keys(k.g.stakes).filter(p => p !== ME);
    // Of a group that hides, only whoever was seen or said to have named it. What else they did is not tied to the name: the player
    // may know Harl was in Hesk's larder and have heard the name, and nobody has put the two together for them.
    if (!k.open) return [...new Set(minds(v).filter(d => namesOf(k.g).some(n => (d.does ?? '').includes(n))).map(d => d.by))].filter(p => p && k.g.stakes?.[p] && p !== ME);
    const from = B.list.filter(e => k.rows.includes(e.id) || k.rows.includes(e.deed) || e.k === 'named' && e.g === k.id).flatMap(e => [e.by, ...(e.k === 'named' ? e.ps : [])]), seen = k.rows.map(id => S.seen[id]?.by);
    return [...new Set([...from, ...seen])].filter(p => p && k.g.stakes?.[p] && p !== ME);
};
/** What belongs on one person's card: a line for each group the player knows them in, and what can be done about it there. */
export function groupCard(v, T, x, spots, purse) {
    const lines = [], ways = [], name = T.who(x).name, {S, B} = groupsOf(v.engine); if (!S) return {lines, ways};
    const mod = T.clock % DAY, up = p => spots.includes(T.placeOf(p)) && !T.mind(p).go && !T.asleep(T.mind(p)), here = up(x);
    for (const k of groupsKnown(v).filter(k => k.live)) {
        const with_ = membersKnown(v, k), inIt = with_.includes(x);
        // Said once, on the card of whoever speaks for it: who minds the box, who they look to, who began it, or whoever is here.
        const speaks = [k.g.keeper, k.g.lead, k.g.by, ...with_].filter(p => with_.includes(p)), voice = speaks.find(up) ?? speaks[0];
        if (voice === x) lines.push(k.text || `${name} was the one who called something ${k.name}.`);
        if (!here) continue;
        if (voice === x && k.open && !k.in && !k.g.barred?.includes(ME) && !S.door.some(w => w.g === k.id)) ways.push(row(`gjoin:${k.id}:${x}`, `Ask ${name} to let you into ${k.name}`, `${after('gjoin')} · the others may have a view`));
        if (inIt && !k.in && k.rows.some(id => B.list.some(e => (e.id === id || e.deed === id) && (e.hard || HIDES.includes(e.c) || e.k === 'took'))) ) ways.push(row(`goffer:${k.id}:${x}:20`, `Offer ${name} 20 coins to have nothing more to do with ${k.name}`, '20 coins', purse() + T.amt(ME, 'coin') < 20 ? 'You have not got that much.' : ''));
        if (k.in && k.g.customs.some(c => c.k === 'watch') && T.placeOf(x) === T.house(T.who(x).h).at && mod >= 1200 && !B.list.some(e => e.k === 'sat' && e.by === ME && T.clock - e.at < DAY / 2)) ways.push(row(`gsit:${k.id}:${T.who(x).h}`, `Sit up at ${name}’s door`, 'two hours'));
        // Something they did, to somebody outside it who has not heard.
        if (!k.g.stakes[x] && T.who(x).h !== undefined) {
            const e = B.list.findLast(e => e.g === k.id && !e.secret && ['paid', 'custom', 'found out', 'took', 'unpaid'].includes(e.k) && (e.hard || HIDES.includes(e.c) || e.k === 'took' || e.k === 'found out') && (k.in || k.rows.includes(e.id) || k.rows.includes(e.deed)) && ![e.by, e.to].includes(x) && !(S.heard[x]?.[k.id] ?? []).some(r => r[0] === e.id));
            if (e) ways.push(row(`gtell:${k.id}:${x}:${e.id}`, `Tell ${name} what ${k.name} have been doing`, `${after('gtell')} · they may hear it came from you`));
        }
    }
    return {lines: [...new Set(lines)], ways};
}
const PROPOSE = {supper: 'eating together once there is enough', watch: 'sitting up in turns at one another’s doors', pot: 'a box to put in and take from', take: 'going and taking it from somebody'};
const COULD = {food: ['supper', 'pot'], safety: ['watch', 'supper'], redress: ['watch'], luck: ['supper'], taking: []};
const UNSAID = {food: ['Bread keeps going round', 'You and some of the others keep feeding each other, and nobody has said so.'], safety: ['Nobody is sleeping well', 'Several of you are lying awake over the same thing, each in your own house.'],
    redress: ['You are not the only one', 'Others here have been done wrong by the same person.'], luck: ['It has worked twice', 'You have all seen the same thing follow the same thing.']};
/** What stands in the open where the player is: a box anybody can lift the lid of, and the meeting the player belongs to. */
export function groupPlace(v, T, spots, held) {
    const {S} = groupsOf(v.engine); if (!S) return [];
    const knows = new Map(groupsKnown(v).map(k => [k.id, k])), out = [], w = v.engine.world;
    for (const g of S.list) {
        const k = knows.get(g.id), box = g.box && w.holders[g.box], plain = box && spots.includes(box.place) && (k?.open || g.w !== 'taking' && g.customs.some(c => c.k === 'pot')), meets = k?.in && spots.includes(g.meet.place);
        if (!plain && !meets) continue;
        const inside = plain ? INSIDE.map(x => [x, box.quantities[`stock:${x}`] ?? 0]).filter(([, n]) => n) : [], where = T.view.state(g.meet.place).name;
        const near = T.people().filter(p => p !== ME && T.placeOf(p) === g.meet.place && !T.mind(p).go && !T.asleep(T.mind(p))), theirs = near.filter(p => g.stakes[p]), ways = [];
        if (plain) {
            for (const good of INSIDE.slice(0, 3)) if (held(good) || T.amt(ME, good)) ways.push(row(`gput:${g.id}:${good}:1`, `Put ${amount(good, 1)} in`, theirs.length ? `${list(theirs.map(p => T.who(p).name))} would see` : 'nobody would see'));
            const first = inside[0]; if (first) ways.push(row(`gtake:${g.id}:${first[0]}:1`, `Take ${amount(first[0], 1)} out`, theirs.length ? `in front of ${list(theirs.map(p => T.who(p).name))}` : 'nobody is looking; whoever minds it will be asked'));
        }
        if (meets) {
            if (theirs.length && !g.stage && Math.abs(T.clock % DAY - g.meet.mod) <= 60) for (const p of [...COULD[g.w] ?? [], ...(g.w === 'food' && g.box && !inside.length ? ['take'] : [])]) if (!g.customs.some(c => c.k === p)) ways.push(row(`gpropose:${g.id}:${p}`, `Say you could all try ${PROPOSE[p]}`, `${after('gpropose')} · ${list(theirs.map(p => T.who(p).name))} would have to want it`));
            ways.push(row(`gleave:${g.id}`, `Have no more to do with ${k.name}`));
        }
        out.push({key: g.id, title: k ? cap(k.name) : `A box at ${where}`, aside: plain ? inside.length ? list(inside.map(([x, n]) => amount(x, n))) : 'nothing in it' : 'you are in it', text: k?.text ? cap(k.text.replace(/^[^:]+: /, '')) : 'Somebody has set it down here with the lid loose.', ways});
    }
    // Something the player and a few others have been doing without a word for it. Tried on a copy: nothing is said until it is chosen.
    if (spots.includes('lane')) for (const [want, [title, text]] of Object.entries(UNSAID)) for (const x of want === 'redress' ? T.people().filter(p => p !== ME) : [null]) {
        if (S.list.some(g => g.w === want && (g.stakes[ME] || (g.x ?? null) === x)) || S.ideas.some(i => i.w === want && (i.x ?? null) === x)) continue;
        try { playerGroup(v.engine, {do: 'raise', want, x}); } catch { continue; }
        out.push({key: `raise ${want} ${x ?? ''}`, title, aside: 'nobody has said it out loud', text: x ? `Others here have been done wrong by ${T.who(x).name}, and so have you.` : text, ways: [row(`graise:${want}${x ? `:${x}` : ''}`, 'Say it out loud', after('graise'))]});
    }
    return out;
}
