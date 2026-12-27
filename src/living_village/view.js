// What the player can see of the living Village: who is where and doing what, who needs them, what was said, what the barn
// holds and what came of things. Read off the people and goods as they stand (host.js). What can be done about any of it is
// in view_ways.js; view_panel.js and neighbors_ui.js draw it.
import {DAY, PACKS} from './vocabulary.js';
import {chronicle, outsideTurn, overheard, waiting, why} from './people.js';
import {DEEDS, amount, cap, dayOf, list, num, ordinal} from './word.js';
import {VILLAGE_WORLD, blocked, onProof, spotsAt, villageNow, villagePorts} from './host.js';
import {groupCalls, groupCard, groupPlace, groupStories, groupTalk} from './view_groups.js';
import {why as groupWhy} from './groups_say.js';
import {BARN, barnTellings, coins, held, heardOf, nameOf, need, newsFor, purse, they, waysWith, weather} from './view_ways.js';

export {villageAct, cardWays, held} from './view_ways.js';
const P = PACKS.people;
const HEARD_FOR = 720, LATELY = 2 * DAY, NEWS = 3 * DAY;

// ---- who is about: the one answer every list on screen uses ----

const AT = {lane: 'at the well', shop: 'in the shop', elder: 'at Hesk’s house', workshop: 'in the workshop', gate: 'at the gate', holding: 'by your barn', mill: 'at the mill', field: 'in the field', woods: 'among the trees', road: 'on the Town road'};
const TOWARD = {lane: 'the well', shop: 'the shop', elder: 'Hesk’s house', workshop: 'the workshop', gate: 'the gate', holding: 'your place', mill: 'the mill', field: 'the field', woods: 'the woods', road: 'Town'};
const bound = m => m.go ? m.go.end ?? m.go.to : null;
const emptied = (v, T) => { const m = v.marks.findLast(m => m.k === 'bought'); return m && m.left === 0 && T.clock - m.at < DAY && !T.amt('dunstan', 'bread'); };
const shelf = (v, T) => { const n = T.amt('dunstan', 'bread'); return n ? `${amount('bread', n)} on the shelf` : `${emptied(v, T) ? 'the shelf still bare from when you bought it out' : 'the shelf bare'}${T.amt('dunstan', 'flour') < T.house('dunstan').loaf ? ' and no flour to bake with' : ''}`; };

/** What anyone looking could see somebody doing, and why where it shows. Nothing here says what they mean to do. */
function doing(v, T, id) {
    const m = T.mind(id), here = T.placeOf(id), mod = T.clock % DAY, night = mod >= 1290 || mod < 360, job = m.busy?.job?.id, to = bound(m);
    if (T.asleep(m)) return m.keeps === 'night' && mod >= 360 ? 'asleep after the night watch' : 'asleep';
    const wheel = job === 'grind' && T.toolsOf(m.h).some(t => t.sound < t.stop + 15) ? ', and the wheel is knocking' : '';
    const act = to ? `${night ? 'out late, ' : ''}walking to ${TOWARD[to] ?? 'somewhere'}${T.load(id) ? ' with full arms' : ''}`
        : m.busy?.meet ? 'waiting at the well for you'
        : job === 'bake' ? `baking, ${here === 'shop' ? shelf(v, T) : 'flour to the elbows'}` : job === 'grind' ? `grinding grain${wheel}`
        : job === 'carve' ? 'putting a stool together' : job === 'fell' ? 'cutting wood' : job === 'reap' ? 'reaping'
        : m.busy?.guard ? 'sitting up in the doorway' : m.plan?.held && m.plan.door ? 'waiting at your door'
        : m.keeps === 'cart' ? T.houseHere(m.h) ? 'selling from the Town cart' : 'resting by the well'
        : m.busy ? `busy ${AT[here] ?? ''}`.trim() : id === 'dunstan' && here === 'shop' ? `minding the shop, ${shelf(v, T)}` : id === 'harl' && here === 'gate' ? 'watching the gate' : id === 'wend' && here === 'workshop' && mod >= 390 && mod < 1080 && T.amt('wend', 'wood') < 2 ? 'in the workshop, with no wood to work' : AT[here] ?? 'about';
    // The sky shows here only where it is why somebody is not at their work.
    const stopped = to || m.busy || mod < 390 || mod >= 1080 ? '' : here === 'mill' && weather(T, 'slack') ? 'at the mill, with no water to turn the wheel' : weather(T, 'blows') && here !== 'lane' ? 'indoors until the wind drops' : '';
    return (stopped || act) + (m.hurt ? ', limping' : '') + (T.looksHungry(id) ? ', looking as if supper was missed' : '');
}
function lastSeen(v, T, id) {
    const s = v.seen[id]; if (!s) return id === 'corrie' ? 'on the Town road' : `out; ${they(T, id)[0] === 'they' ? 'they live' : 'lives'} at ${TOWARD[T.house(T.who(id).h).at]}`;
    const ago = T.clock - s.at, days = dayOf(T.clock) - dayOf(s.at), when = ago < 90 ? 'a little while ago' : !days ? `${Math.round(ago / 60) === 1 ? 'an hour' : `${num(Math.round(ago / 60))} hours`} ago` : days === 1 ? 'yesterday' : `${num(days)} days ago`;   // player-text: allow a neighbour's rough hours in words, not a timer
    if (s.to && s.to === T.house(T.who(id).h).at && !AT_HOME.has(s.to)) return `out; went home to ${TOWARD[s.to]} ${when}`;
    return s.to && !AT_HOME.has(s.to) ? `out; set off for ${TOWARD[s.to]} ${when}` : `out; last seen ${AT[s.pl] ?? 'here'} ${when}`;
}
const AT_HOME = new Set(['lane', 'shop', 'elder', 'workshop', 'gate', 'holding']);

let folk = {v: null, place: '', rows: null};
/** Everyone in the Village: whether they are where the player is, what they are seen doing, or where they were last seen.
 *  Null when there is no living Village to ask (another world, or an unreadable one); callers then show what they always did. */
export function folkNow() {
    const v = villageNow(), ports = villagePorts();
    if (!v || !ports || ports.world() !== VILLAGE_WORLD || v.away) return null;
    const place = ports.location(); if (folk.v === v && folk.place === place) return folk.rows;
    folk = {v, place, rows: folkOf(v, place)}; return folk.rows;
}
function folkOf(v, place) {
    const spots = spotsAt(place), T = outsideTurn(v.engine), rows = {}, heard = new Map();
    for (const id of T.people()) if (id !== 'player') {
        const m = T.mind(id), to = bound(m), here = spots.includes(T.placeOf(id)) && (!to || spots.includes(to)), asleep = T.asleep(m);
        rows[id] = {id, name: nameOf(T, id), they: they(T, id), here, asleep, greeting: !!m.busy?.meet, seen: !!v.seen[id], text: here ? doing(v, T, id) : lastSeen(v, T, id), eager: false};
        // Several may carry the same news; the one it matters most to is the one who looks up.
        const t = here && !asleep && newsFor(T, m)[0], key = t && (t.d?.id ?? t.key), near = t?.d && [t.d.by, t.d.to].includes(id) ? 10 : 0;
        if (t && !(heard.get(key)?.v >= t.v + near)) heard.set(key, {id, v: t.v + near});
    }
    for (const {id} of heard.values()) rows[id].eager = true;
    return rows;
}
const NATIVE = {villageElder: ['hesk'], oldCraftsman: ['wend'], villageGuard: ['harl'], villageTrader: ['dunstan'], villageMillers: ['red', 'gray']};
/** The same answer for somebody the game already knew: {here, text, reason}, or null when it has nothing to say about them. */
export function presenceOf(npc) {
    const rows = Object.hasOwn(NATIVE, npc) ? folkNow() : null; if (!rows) return null;
    const who = NATIVE[npc].map(id => rows[id]), here = who.filter(r => r.here), one = here[0] ?? who[0];
    return {here: here.length > 0, asleep: here.length > 0 && here.every(r => r.asleep), text: who.length > 1 && here.length ? here.map(r => `${r.name} ${r.text}`).join('; ') : one.text,
        reason: here.length ? '' : `${who.length > 1 ? 'They are' : `${one.name} is`} ${one.text}.`};
}

// ---- what is told ----

/** Days are counted back from today: nobody carries a calendar of the Village's first week in their head. */
function sayDays(text, now) {
    const today = dayOf(now), names = new Map(); for (let n = 0; n < 60 && today - n > 0; n++) names.set(ordinal(today - n), n);
    const back = n => n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${cap(num(n))} days ago`;
    return text.replace(/On the (\S+) day /g, (all, o) => names.has(o) ? `${back(names.get(o))} ` : all)
        .replace(/By the (\S+) day /g, (all, o) => names.has(o) ? `${back(names.get(o))} ` : all).replace(/on the (\S+) day\b/g, (all, o) => names.has(o) ? back(names.get(o)).toLowerCase() : all)
        .replace(/From the (\S+) day (\S+) was short/g, (all, o, g) => names.has(o) ? names.get(o) ? `For ${num(names.get(o))} ${names.get(o) === 1 ? 'day' : 'days'} ${g} has been short` : `Today ${g} was short` : all);
}
/** Whose doing it was, when it goes back to something the player did: the bread they bought out, the larder they were in. */
function yours(v, es) {
    for (const m of [...v.marks].reverse()) {
        const hit = es.find(e => e.at > m.at && e.at - m.at < NEWS && e.by !== 'player' && (m.k === 'took' ? e.k === 'missing' && m.key === `${houseOf(v, e.by)}:${e.g}`
            : (e.word ?? []).some(r => r.key === m.key && r.at >= m.at && r.n <= 1) || e.because?.key === m.key && !(e.because.n > 1) || e.k === 'fail' && e.no === 'bare' && `${e.o?.h}:${e.o?.g}` === m.key || e.k === 'done' && e.way === 'reprice' && e.by === 'dunstan' && e.c > e.was));
        if (hit) return m.k === 'took' ? ' That was you.' : m.left ? ` You had bought ${amount('bread', m.n)} there.` : ' You had bought the last of that bread.';
    }
    return '';
}
const houseOf = (v, id) => v.engine.world.holders['v.roster'].state[P][id]?.h;
/** What "Why?" adds: the sentences of the reason the line has not already said. Nothing new, no fold. */
function more(text, reason) {
    const have = text.toLowerCase(), rest = (reason ?? '').split(/(?<=\.)\s+/).filter(s => s && !have.includes(s.toLowerCase().replace(/\.$/, '')));
    return rest.length ? {why: rest.join(' ')} : {};
}
function told(v, from, to, most) {
    const open = heardOf(v), all = open.list, now = v.engine.world.clock;
    const people = chronicle(open.engine, from, to, {most, knows: 'player'}).map(r => {
        const es = all.filter(e => r.events.includes(e.id)), of = es.findLast(e => e.th && e.k !== 'plan') ?? es.at(-1), text = sayDays(r.text, now) + yours(v, es);
        return {id: of?.id ?? r.events[0], events: r.events, at: r.to, text, ...more(text, of && sayDays(why(open.engine, of.id) ?? '', now))};
    });
    const groups = groupStories(v, from, to, 2).map(r => { const last = r.events.at(-1), text = sayDays(r.text, now); return {id: last, at: r.to, text, ...more(text, sayDays(groupWhy(v.engine, last) ?? '', now))}; });
    return [...groups, ...people].slice(0, most).sort((a, b) => a.at - b.at);
}

let shown = {root: null, keys: new Map()};
/** What is being said within earshot: each piece of news once, in the mouth that tells it best, and not again all day. */
function overheardNow(v, T, ears, since) {
    const v_ = v, root = v.engine.draws?.root, now = T.clock; if (shown.root !== root) shown = {root, keys: new Map()};
    const best = new Map();
    for (const p of ears) {
        const said = T.record('talk').list.filter(r => r.place === p && now - r.at <= since), texts = overheard(v.engine, p, {since});
        said.forEach((r, i) => {
            const key = r.d?.id ?? r.key, near = r.d && [r.d.by, r.d.to].includes(r.s) ? 3 : r.d?.from === 'eyes' || r.from === 'eyes' ? 1 : 0, v = (r.d ? DEEDS[r.d.k].spice : 3) * 4 + near;
            if (r.l === 'player' || r.s === 'player' || shown.keys.has(key) && now - shown.keys.get(key) > 60) return;
            if (!best.has(key) || best.get(key).v < v) best.set(key, {key, v, at: r.at, text: texts[i].text});
        });
        for (const r of groupTalk(v_, p, since)) if (r.who !== 'player' && r.to !== 'player' && !(shown.keys.has(r.key) && now - shown.keys.get(r.key) > 60) && !best.has(r.key)) best.set(r.key, {key: r.key, v: r.v * 4, at: r.at, text: r.text});
    }
    const out = [...best.values()].sort((a, b) => b.v - a.v || b.at - a.at).slice(0, 2);
    for (const r of out) if (!shown.keys.has(r.key)) shown.keys.set(r.key, now);
    for (const [k, at] of shown.keys) if (now - at > DAY) shown.keys.delete(k);
    return out.map(r => r.text);
}

// ---- the parts around the people ----

/** Fires and whoever is at the door: the few things that will not wait. */
export function callsHere() {
    const v = villageNow(), rows = folkNow(); if (!rows) return {fires: [], doors: []};
    const T = outsideTurn(v.engine), spots = spotsAt(villagePorts().location()), have = g => T.amt('player', g) + (g === 'coin' ? purse() : BARN.includes(g) ? held(g) : 0);
    const fires = Object.values(v.engine.world.holders).filter(h => h.properties.burning && spots.includes(h.place)).map(h => ({text: `${cap(h.id.startsWith('h.') ? h.id === 'h.player' ? 'your barn' : T.view.state(h.place).name : h.refs?.called ?? 'something')} is on fire.`, ways: [{id: `douse:${h.id}`, label: 'Throw water on it', cost: '', reason: ''}]}));
    const doors = spots.includes('holding') ? waiting(v.engine).map(w => {
        const takes = w.kind === 'steal' || w.kind === 'raid', them = T.who(w.by) ? they(T, w.by)[0] : 'they', many = them === 'they' || w.with.length;
        const silence = takes ? `Do nothing and ${w.with.length ? 'they' : them} ${many ? 'take' : 'takes'} it.` : `Do nothing and ${w.with.length ? 'they' : them} ${many ? 'go' : 'goes'} home, thinking a little less of you.`;
        return {id: w.id, by: w.by, who: w.who, kind: w.kind, text: `${w.text} ${silence}`, ways: [...w.ways.map(({id, label}) => {
            const n = need(w, id), short = n && have(n.g) < n.n;
            return {id: `door:${w.id}:${id}`, label, cost: '', reason: short ? `You have ${have(n.g) ? `only ${amount(n.g, have(n.g))}` : n.g === 'coin' ? 'no coin' : `no ${n.g}`}.` : ''};
        }), ...(takes || w.left ? [] : [{id: `door:${w.id}:leave`, label: 'Leave it unanswered', cost: '', reason: ''}])]};
    }) : [];
    for (const w of groupCalls(v)) if (w.urgent ? spots.includes('holding') : rows[w.by]?.here) doors.push({id: w.id, by: w.by, who: w.who, kind: w.kind, urgent: w.urgent, text: w.text, ways: w.ways.map(({id, label}) => {
        const n = w.need?.on === id ? w.need : null, short = n && have(n.g) < n.n; return {id: `gdoor:${w.id}:${id}`, label, cost: '', reason: short ? `You have ${have(n.g) ? `only ${amount(n.g, have(n.g))}` : `no ${n.g === 'coin' ? 'coin' : n.g}`}.` : ''}; })});
    return {fires, doors};
}
/** What is said, what came of things, and the player's own barn. */
export function placeNow() {
    const v = villageNow(), rows = folkNow();
    return rows ? placeOf(v, rows, villagePorts().location(), {held, blocked: blocked()}) : null;
}
function placeOf(v, rows, place, {held, blocked}) {
    const spots = spotsAt(place), home = place === 'Village', T = outsideTurn(v.engine), now = T.clock, at = T.placeOf('player'), people = Object.values(rows).filter(r => r.here && !r.asleep).map(r => r.id);
    // Heard from where the player stands, since they came: the well and the open shop door, or whatever place this is.
    const heard = overheardNow(v, T, home ? [...new Set(['lane', 'shop', at])] : spots, Math.min(HEARD_FOR, now - (v.arrived ?? now)));
    const knows = T.people().filter(x => x !== 'player' && BARN.some(g => { const b = T.mind(x).b[`player:${g}`]; return b?.n && (b.from === 'eyes' || b.from === 'player'); }));
    const stored = BARN.map(g => [g, T.amt('player', g)]).filter(([, n]) => n), jar = T.amt('player', 'coin'), way = (id, label) => ({id, label, cost: '', reason: ''});
    const barn = home ? {text: stored.length || jar ? list([...stored.map(([g, n]) => amount(g, n)), ...(jar ? [`${coins(jar)} in a jar`] : [])]) : 'empty',
        known: stored.length ? knows.length ? `${cap(list(knows.map(x => nameOf(T, x))))} ${knows.length > 1 ? 'know' : 'knows'} what is in it.` : 'Nobody has seen inside.' : '',
        ways: [...BARN.flatMap(g => { const n = held(g); return n ? [...(n > 1 ? [way(`put:${g}:1`, `Put in ${amount(g, 1)}`)] : []), way(`put:${g}:${n}`, `Put in ${n > 1 ? `all ${amount(g, n)}` : amount(g, 1)}`)] : []; }),
            ...stored.flatMap(([g, n]) => [...(n > 1 ? [way(`out:${g}:1`, `Take out ${amount(g, 1)}`)] : []), way(`out:${g}:${n}`, `Take out ${n > 1 ? `all ${amount(g, n)}` : amount(g, 1)}`)]),
            ...(jar ? [way(`out:coin:${jar}`, `Take the ${coins(jar)}`)] : []), ...barnTellings(T, people)]} : null;
    const owed = home ? T.record('promises').list.filter(p => p.to === 'player').map(p => `${nameOf(T, p.by)} owes you ${amount(p.g, p.n)}, ${p.broken || p.due < now ? 'and the day has gone by' : `due ${p.due - now < DAY ? 'today' : `in ${num(Math.ceil((p.due - now) / DAY))} days`}`}.`) : [];
    const away = home && v.news ? told(v, v.news.from, v.news.to, 5) : [], lately = away.length || !home ? [] : told(v, Math.max(v.arrived ?? now, now - LATELY), Infinity, 3);
    return {blocked, home, groups: groupPlace(v, T, spots, held), heard, barn, owed, away, lately};
}

onProof(v => {
    const none = {held: () => 0, purse: () => 0, blocked: ''};
    for (const place of ['Village', 'Eastern mill', 'Infested field', 'Forest']) {
        const rows = folkOf(v, place), T = outsideTurn(v.engine); placeOf(v, rows, place, none);
        for (const r of Object.values(rows)) if (r.here) { waysWith(v, T, r.id, none); groupCard(v, T, r.id, spotsAt(place), none.purse); }
    }
    waiting(v.engine); groupCalls(v); told(v, 0, v.engine.world.clock + 1, 5);
});

/** News for "While you were away", on the life's own clock. */
let digest = {of: null, from: 0, rows: []};
export function villageDigestRows(seenAt, clock) {
    const v = villageNow(); if (!v || !Number.isFinite(clock) || !(clock - (seenAt ?? clock) >= DAY / 2)) return [];
    if (digest.of !== v || digest.from !== seenAt) digest = {of: v, from: seenAt, rows: told(v, seenAt + v.shift, clock + v.shift + 1, 3).map(r => ({text: r.text, at: r.at - v.shift, events: r.events}))};
    return digest.rows;
}
/** Everyone the player could name at a door, for a line in Reports. */
export function callText(call) {
    const v = villageNow(), w = call.door && waiting(v.engine).find(r => r.id === call.door);
    const g = call.group && groupCalls(v).find(r => r.id === call.group); if (g) return g.text;
    return w ? w.text : call.fire ? 'Smoke over the Village. Something is burning.' : '';
}
