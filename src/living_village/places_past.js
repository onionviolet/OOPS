// Places, part four: what happened here. Time runs forward two years at a turn from the first house. Each turn asks
// what could happen given who is alive, who owns what and who owes whom, and lets the likeliest-drawn thing happen.
// Whatever it leaves (a roof down, a debt, a silence, a custom, a rule) carries the event's id, and the living scene is
// built from nothing but these leavings. Draws are addressed by year and by who is asked about, never by order, so
// taking one event out of a history leaves every other draw alone: what changes is what that event had caused.
import {dice, LIVINGS, STAPLES} from './places_land.js';
import {idOf, namer} from './places_names.js';
import {LAWS} from './places_laws.js';

const THEY = {f: ['she', 'her', 'her'], m: ['he', 'him', 'his'], t: ['they', 'them', 'their']};
const cap = s => s[0].toUpperCase() + s.slice(1), poss = s => /’s people$/.test(s) ? s.slice(0, -7) : /s$/.test(s) ? `${s}’` : `${s}’s`;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

const HEARD = {salt: 'the sea left salt on the stones there in summer', eels: 'you could hear the eels at night', wool: 'the grass went all the way up and nobody’s sheep were on it', charcoal: 'there was more wood than anybody could burn',
    stone: 'the rock split clean', reeds: 'the reeds stood higher than a house', pots: 'the ditch sides would hold a thumbprint', glass: 'the sand was as white as flour', wax: 'the heather hummed', rope: 'hemp had seeded itself along the bank'};
const DRIVEN = ['their landlord had let the house to somebody else with them still in it', 'the last place had burned', 'they owed money in three towns', 'the road ended there', 'nobody had told them not to'];
// Things that came with somebody. `at` is the household that has it now.
const THINGS = [
    {id: 'bell', name: 'the bell', brought: 'a bell with no clapper', sight: at => `There is a bell hung over ${poss(at)} door, with no clapper in it.`},
    {id: 'door', name: 'the green door', brought: 'a green door off some other house', sight: at => `${cap(poss(at))} front door is green, and a hand too small for its frame.`},
    {id: 'table', name: 'the long table', brought: 'a table that would seat twelve', sight: at => `Through ${poss(at)} window you can see a table for twelve, with two places laid.`},
    {id: 'clock', name: 'the clock', brought: 'a clock wrapped in a blanket', sight: at => `A clock stands in ${poss(at)} window with its face to the street. It is three hours wrong.`},
    {id: 'step', name: 'the doorstep', brought: 'their own doorstep', sight: at => `The step at ${poss(at)} door is a different stone from all the others, and worn hollow, though the house is not old.`},
    {id: 'mirror', name: 'the mirror', brought: 'a mirror taller than any of them', sight: at => `There is a tall mirror on the outside of ${poss(at)} wall, under the eaves, where it catches whoever comes up the road.`},
];
// What the land does to people, where the land can do it.
const HAZARDS = {
    flood: {suits: l => l.water !== 'spring' && l.rise !== 'steep' ? 7 : 0, why: 'the night of the flood', what: 'the flood', line: v => `The water came over the bank in the dark and stood in ${poss(v)} house for nine days.`,
        sight: 'There is a brown line on every wall, about as high as your ribs, and it runs dead level from house to house.', habit: 'Nobody here sleeps downstairs.', ruin: 'the drowned barn', build: 'a wall that would keep the water off'},
    storm: {suits: l => l.sky === 'windy' ? 8 : l.water === 'sea' ? 4 : 0, why: 'the night of the great wind', what: 'the great wind', line: (v, l) => `The wind took the roof off ${poss(v)} house and put it down, whole, in the middle of ${STAPLES[l.staple].field}.`,
        sight: 'Every roof has ropes over it, with stones the size of a head hanging off the ends.', habit: 'When the stones on the roofs begin to knock, everybody goes in.', ruin: 'the roofless barn', build: 'a roof that would stay where it was put'},
    slide: {suits: l => l.rise === 'steep' && l.soil !== 'peat' ? 7 : 0, why: 'the morning of the slide', what: 'the slide', line: v => `Half the slope came down after three days’ rain and buried everything ${v} had standing on the upper side.`,
        sight: 'A long pale scar runs down the slope above the houses, with thin young trees in it. Nobody has built underneath.', habit: 'After two days’ rain they stop talking now and then, to listen.', ruin: 'the buried barn', build: 'a wall above the houses'},
    dry: {suits: l => l.sky === 'dry' ? 8 : l.water === 'spring' ? 3 : 0, why: 'the dry year', what: 'the dry year', line: v => `It did not rain from the spring to the first frost. ${cap(v)} lost the beasts first and then the ground.`,
        sight: 'Every gutter runs into a barrel, and every barrel has a lid with somebody’s mark burned into it.', habit: 'Nobody tips water out on the ground. It is carried to a root.', ruin: 'the empty byre', build: 'a tank that would last a summer'},
    fire: {suits: l => l.facts.trees >= 5 || l.soil === 'peat' ? 6 : 0, why: 'the night of the fire', what: 'the fire', line: (v, l) => `A fire got into the ${l.soil === 'peat' ? 'turf and went along under the ground for a month before it came up, and where it came up was' : 'trees above the houses, and the first roof it found was'} ${poss(v)}.`,
        sight: 'The houses stand twice as far apart as they need to, and two of the gables are black.', habit: 'A full bucket stands at each door, and you do not step over it.', ruin: 'the burnt barn', build: 'a stone gable in place of a burnt one'},
    winter: {suits: l => l.sky === 'cold' ? 8 : 0, why: 'the eleven weeks of snow', what: 'the long winter', line: v => `Snow shut the road for eleven weeks. ${cap(v)} burned the chairs, and then the stairs.`,
        sight: 'Ropes run from door to door, higher than you can reach, for no reason you can see on a day like this.', habit: 'Nobody takes the ropes down in summer.', ruin: 'the house with no stairs', build: 'a proper woodshed, with a door'},
    fever: {suits: () => 2, why: 'the chalk on the door', what: 'the fever summer', line: v => `A fever came in with somebody off the road and went to ${poss(v)} house first. The others chalked the door.`,
        sight: 'One of the doors has a white cross on it, painted over more than once and showing through.', habit: 'You are given water outside before you are asked in.', ruin: 'the sickroom', build: 'a guest room with its own door'},
};
const QUARRELS = [
    {id: 'line', why: (l, L) => `the line at ${L.spot(l).replace(/^the /, 'the ')}`, line: (a, b, l, L) => `${cap(a)} and ${b} set white stakes across ${L.spot(l)} so there would be no more argument. In the spring the stakes had moved.`, sight: (l, L) => `A row of white stakes runs across ${L.spot(l)}. A stride to the left of it runs another row.`},
    {id: 'scale', why: () => 'the weighing', line: (a, b) => `${cap(a)} weighed what ${b} had sold them, twice, in front of people.`, sight: () => 'A second pair of scales hangs outside, across the way from the first, where whoever is weighing cannot help seeing it.'},
    {id: 'gate', why: () => 'the gate across the path', line: (a, b) => `${cap(a)} put a gate across the path ${b} had always used.`, sight: () => 'There is a gate across one of the paths, with no fence on either side of it. The grass shows where everybody walks round.'},
    {id: 'dog', why: () => 'the business with the dog', line: (a, b) => `${cap(poss(b))} dog got in among ${poss(a)} hens a third time, and did not come home.`, sight: () => 'A dog’s collar hangs from a nail on one of the gateposts, higher than any dog.'},
    {id: 'song', why: () => 'a song somebody made up', line: (a, b) => `Somebody in ${poss(a)} house made up a song about ${b}. It had a good tune.`, sight: () => 'Someone is humming as you come up. A door opens and the humming stops.'},
    {id: 'window', why: () => 'what was seen through a window', line: (a, b) => `${cap(a)} saw something through ${poss(b)} window and mentioned it.`, sight: () => 'Two houses have bricked up the windows that faced each other.'},
];
// What people had with them when they came up the road.
const CARRYING = ['a goose', 'two spoons', 'a sack of seed nobody could name', 'somebody else’s ladder', 'a baby four days old', 'a good knife and no sheath', 'a letter they could not read', 'one boot between them and the weather', 'a fiddle', 'half a cheese press', 'a coat too good for the road', 'nothing at all'];
const KINDS = [
    {why: 'the winter they shared a roof', line: (a, b) => `${cap(a)} had one good roof and ${b} had none, so that winter there were two families under it.`},
    {why: 'the cow nobody asked for back', line: (a, b) => `${cap(a)} lent ${b} a cow in milk. It was four years before anybody mentioned it, and then only to ask its name.`},
    {why: 'the harvest that got brought in anyway', line: (a, b) => `${cap(b)} were all in bed with a cough at the worst week of the year. When they got up, the work had been done, and ${a} said it must have been somebody else.`},
    {why: 'the search', line: (a, b) => `One of ${poss(b)} children was out all night. ${cap(a)} found her asleep in a ditch, and carried her in without waking her.`},
];

/** Run the years. `without` lists event keys (kind.yearsAgo) that never happened. */
export function runPast(seed, land, {without = []} = {}) {
    const d = dice(seed), names = namer(seed, land), L = LIVINGS[land.living], ST = STAPLES[land.staple], began = 40 + 2 * d.n(5, 'past', 'years');
    const S = {seed, land, L, ST, names, place: names.place, manner: names.manner, now: 0, fams: [], people: [], bonds: [], debts: [], events: [], ruins: [], habits: [], sights: [], owns: {}, notes: [], dues: null, tithe: null, law: null, thing: null, route: null, bags: [], lofts: 0, count: {}};
    const tool = ST.tool(land), spot = L.spot(land), shop = land.feeds < 88 || d.n(100, 'past', 'shop') < 45;
    const most = 5 + d.n(3, 'past', 'size') - (land.days >= 5 ? 1 : 0);
    const roles = ['made', 'tool', ...(shop ? ['shop'] : []), ...(land.fares ? ['ferry'] : []), 'raw', 'made2', 'field', 'raw2'];

    // ---- who there is ----
    const age = p => p.born - S.now, alive = p => !p.gone && !p.dead, of = f => S.people.filter(p => p.fam === f.id && alive(p)), grown = f => of(f).filter(p => age(p) >= 16);
    const head = f => grown(f).sort((a, b) => (b.id === f.head) - (a.id === f.head) || b.born - a.born)[0] ?? null;
    const here = () => S.fams.filter(f => !f.gone && grown(f).length), fam = id => S.fams.find(f => f.id === id);
    const someone = (f, g, born, k, more = {}) => {
        const name = names.person(g, 'person', f.id, k), p = {id: idOf(name), name, g, they: THEY[g], fam: f.id, born, dies: 58 + d.n(28, 'past', 'dies', f.id, k), ...more};
        Object.assign(p, {They: cap(p.they[0]), were: g === 't' ? 'were' : 'was'}); S.people.push(p); return p;
    };
    const household = (key, role, came, {sur = names.sur('fam', key), side = ''} = {}) => {
        const f = {id: `f${key}`, sur, role, came, wealth: 3 + d.n(3, 'past', 'purse', key), owns: [], side}; if (sur && !side) names.keep(sur); S.fams.push(f); return f;
    };
    const label = (f, first) => { f.label = f.side ? (f.sur ? names.house(f, first).replace(/^the /, `the ${f.side} `) : `${first}’s people`) : names.house(f, first); };
    const couple = (key, role, more) => {
        const f = household(key, role, S.now, more), g = d.pick(['f', 'm', 'f', 'm', 'f', 'm', 't'], 'past', 'who', key), a = someone(f, g, S.now + 22 + d.n(12, 'past', 'age', key), 1);
        f.head = a.id; label(f, a.name);
        if (d.n(100, 'past', 'pair', key) < 78) { const b = someone(f, g === 'f' ? 'm' : 'f', S.now + 20 + d.n(12, 'past', 'age2', key), 2); a.spouse = b.id; b.spouse = a.id; }
        return f;
    };
    // ---- what an event leaves ----
    let id = null;
    const tell = (kind, line, fams = [], more = {}) => { const e = {id: `y${S.events.length + 1}`, key: `${kind}.${S.now}`, kind, ago: S.now, line, fams: fams.map(f => f.id), ...more}; S.events.push(e); S.count[kind] = (S.count[kind] ?? 0) + 1; return id = e.id; };
    const bond = (a, b, l, t, why, only = null) => S.bonds.push({a: a.id, b: b.id, l, t, why, from: id, ago: S.now, ...(only ? {only} : {})});
    const both = (a, b, l, t, why) => { bond(a, b, l, t, why); bond(b, a, l, t, why); };
    const feel = (a, b) => S.bonds.filter(x => x.a === a.id && x.b === b.id).reduce((n, x) => n + x.l, 0);
    const give = (what, f) => { const was = S.owns[what]; S.owns[what] = {to: f.id, from: id, was: was?.to ?? null}; };
    const owner = what => S.owns[what] && here().find(f => f.id === S.owns[what].to);
    // The row that wins is the one with the best draw for its weight, so removing a row never reshuffles the rest.
    const lean = (rows, weight, ...at) => rows.map(r => ({r, v: weight(r) * (10 + d.n(100, 'past', ...at, r.id ?? r))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v)[0]?.r ?? null;
    const others = (f, ...no) => here().filter(x => x !== f && !no.includes(x));
    const scar = line => { S.sights = S.sights.filter(s => s.line !== line); S.sights.push({line, from: id}); };
    const free = () => roles.find(r => !here().some(f => f.role === r) && !(r === 'shop' && S.fams.some(f => f.role === 'shop')));
    const ASSET = {made: 'ground', tool: 'tool', shop: 'shop', ferry: 'ferry'}, CALLED = {ground: spot, tool, shop: 'the store', ferry: 'the ferry', water: 'the new well'};

    const TURN = {
        arrive: {w: () => here().length < most && free() ? 9 - here().length : 0, run: y => {
            const role = free(), f = couple(y, role), h = head(f), host = lean(others(f), x => 3 + x.wealth, 'host', y);
            const how = S.lofts ? 1 + d.n(3, 'past', 'how', y) : d.n(4, 'past', 'how', y), mate = h.spouse && S.people.find(p => p.id === h.spouse), them = mate ? 'them' : h.they[1], bag = lean(CARRYING.filter(x => !S.bags.includes(x) && !(mate ? 0 : /baby|between them/.test(x))), () => 1, 'bag', y).replace('they could', mate ? 'they could' : `${h.they[0]} could`);
            const work = {tool: `built ${tool}`, shop: 'started keeping things other people had run out of', ferry: 'put a rope across the water, and a boat on the rope', raw: `went to work at ${spot}`, raw2: `went to work at ${spot}`, made2: `set up as ${/^[aeiou]/.test(L.trade) ? 'an' : 'a'} ${L.trade} too`, field: `broke new ground at the far end of ${ST.field}`, made: `took up ${spot}`}[role];
            S.bags.push(bag); if (how === 0) S.lofts = 1;
            tell('arrive', `${h.name}${f.sur ? ` ${f.sur}` : ''} came${mate ? ` with ${mate.name} and ${bag}` : `, with ${bag}`}, and ${work}.${how === 0 ? ` ${cap(host.label)} let ${them} sleep in the loft until there was a roof.` : how === 1 ? ` The first winter was spent under a cart.` : how === 2 && role === 'made2' ? ` ${cap(host.label)} said nothing about it, for a while.` : ''}`, [f, host]);
            f.cause = id; if (ASSET[role] && !owner(ASSET[role])) give(ASSET[role], f);
            if (how === 0) { bond(f, host, 4, 3, 'the first winter, in the loft'); bond(host, f, 2, 2, 'the first winter, in the loft'); }
            const old = role === 'made2' && here().find(x => x.role === 'made'); if (old) { bond(old, f, -3, -1, `another ${L.trade} setting up`); bond(f, old, -1, 0, `the welcome a second ${L.trade} got`); }
        }},
        hazard: {w: () => here().length > 2 && (S.count.hazard ?? 0) < 2 ? 6 : 0, run: y => {
            const k = lean(Object.keys(HAZARDS).filter(k => !S.events.some(e => e.what === k)), k => HAZARDS[k].suits(land), 'hazard', y); if (!k) return;
            const H = HAZARDS[k], v = lean(here(), f => 12 - f.wealth, 'struck', y), o = lean(others(v), f => 5 + f.wealth, 'asked', y), came = feel(o, v) > 2 || feel(o, v) > -3 && d.n(100, 'past', 'came', y) < 48;
            const lost = grown(v).length > 1 && d.n(100, 'past', 'lost', y) < 50 ? lean(of(v).filter(p => p.id !== v.head), p => age(p) < 16 ? 2 : 4, 'who', y) : null;
            if (lost) lost.dead = S.now;
            const line = H.line(v.label, land);
            tell('hazard', `${line}${lost ? ` ${lost.name} died of it, at ${age(lost)}.` : ''} ${came ? `${cap(o.label)} took in what was left of them until the spring.` : `They knocked at ${poss(o.label)} door and nobody opened it.`}`, [v, o], {what: k});
            v.wealth = Math.max(0, v.wealth - 3); scar(H.sight); S.habits.push({line: H.habit, from: id}); S.ruins.push({name: H.ruin, fam: v.id, from: id, what: H.what, build: H.build, lost: lost?.id ?? null});
            if (came) { bond(v, o, 5, 4, H.why); bond(o, v, 3, 2, H.why); } else { bond(v, o, -6, -3, H.why); bond(o, v, -2, 0, `what ${v.label} have said ever since`); }
        }},
        well: {w: () => land.facts.fresh <= 6 && !S.owns.water && here().length > 2 ? 5 : 0, run: y => {
            const f = lean(here(), x => 2 + x.wealth, 'digs', y), h = head(f), pays = d.n(100, 'past', 'pays', y) < 70 && !S.dues;
            tell('well', `The old well ${land.water === 'sea' ? 'turned salt' : land.sky === 'dry' || land.water === 'spring' ? 'went to mud' : 'went bad'}. ${h.name} dug behind the house for five weeks, with people laughing over the wall, and found water. ${pays ? 'Everybody drinks from it, and everybody pays.' : `${h.They} never asked anybody for a thing.`}`, [f]);
            give('water', f); scar(`The well in the middle has a lid on it, and a stone on the lid. The path goes straight past to ${poss(f.label)} yard.`);
            if (pays) S.dues = {to: f.id, name: 'the water money', from: id, short: 'water'};
            for (const x of others(f)) bond(x, f, pays ? -2 : 2, pays ? 0 : 2, pays ? 'the price on the water' : 'the water');
        }},
        debt: {w: () => here().length > 2 && S.debts.length < 3 ? 4 : 0, run: y => {
            const rows = here().filter(f => !S.debts.some(q => q.by === f.id)), a = lean(rows, f => 9 - f.wealth, 'short', y), b = a && lean(others(a).filter(f => !S.debts.some(q => q.by === f.id && q.to === a.id)), f => 1 + f.wealth, 'lends', y); if (!a || !b) return;
            const n = 40 + 20 * d.n(6, 'past', 'sum', y), pledge = S.thing?.at === a.id;
            tell('debt', `A thin year. ${cap(a.label)} borrowed ${n} coins from ${b.label}, ${pledge ? `and left ${S.thing.name} with them against it` : 'and shook hands on it'}.`, [a, b]);
            if (pledge) S.thing = {...S.thing, at: b.id, from: id, was: a.id};
            S.debts.push({by: a.id, to: b.id, n, since: S.now, from: id}); a.wealth += 1; bond(a, b, -1, 1, 'the money'); bond(b, a, 0, -1, 'the money');
        }},
        foreclose: {w: () => S.debts.some(q => q.since - S.now >= 4 && Object.values(S.owns).some(o => o.to === q.by) && here().some(f => f.id === q.by) && here().some(f => f.id === q.to)) ? 7 : 0, run: y => {
            const q = S.debts.find(q => q.since - S.now >= 4 && Object.values(S.owns).some(o => o.to === q.by) && here().some(f => f.id === q.by) && here().some(f => f.id === q.to)), a = fam(q.by), b = fam(q.to), what = Object.keys(S.owns).find(k => S.owns[k].to === a.id && k !== 'water') ?? 'water';
            tell('foreclose', `The day came for the ${q.n} coins, and went, and ${b.label} took ${CALLED[what]} for it. ${what === 'tool' || what === 'ground' ? `${cap(a.label)} still know more about it than anybody. They are not asked.` : ''}`.trim(), [a, b], {what});
            give(what, b); S.debts = S.debts.filter(x => x !== q); a.wealth = Math.max(0, a.wealth - 2); b.wealth += 2; if (what === 'water' && S.dues) S.dues = {...S.dues, to: b.id, from: id};
            bond(a, b, -7, -4, `the year ${CALLED[what]} changed hands`); bond(b, a, -2, 0, `what was said the year ${CALLED[what]} changed hands`);
scar({ground: `At ${spot} the name on the marker post has been planed off, and a new one burned in over the place.`, ferry: 'A name has been painted out along the side of the ferry. The paint is nearly the right colour.', water: 'The bucket at the new well has a mark cut into it, scored through, and a different mark underneath.'}[what] ?? `Over the door of ${CALLED[what]} a name has been planed off and nothing put in its place.`);
        }},
        quarrel: {w: () => here().length > 2 && (S.count.quarrel ?? 0) < 2 ? 4 : 0, run: y => {
            const Q = lean(QUARRELS.filter(q => !S.events.some(e => e.what === q.id)), () => 1, 'over', y), a = lean(here(), f => 2 + (f.owns.length ? 2 : 0) + f.wealth, 'starts', y), b = lean(others(a), f => 6 - Math.min(5, feel(a, f)), 'with', y), n = 3 + d.n(3, 'past', 'sore', y);
            tell('quarrel', Q.line(a.label, b.label, land, L), [a, b], {what: Q.id}); scar(Q.sight(land, L)); bond(b, a, -n - 1, -2, Q.why(land, L)); bond(a, b, -n, -1, Q.why(land, L));
        }},
        wed: {w: () => pairs().length ? 5 : 0, run: y => {
            const [p, q] = lean(pairs().map(r => Object.assign(r, {id: r.map(x => x.id).join()})), r => 6 + Math.max(-4, feel(fam(r[0].fam), fam(r[1].fam))), 'wed', y), a = fam(p.fam), b = fam(q.fam), cross = feel(a, b) < -2 || feel(b, a) < -2;
            tell('wed', `${p.name}, of ${a.label}, married ${q.name}, of ${b.label}${cross ? ', and neither house came to the wedding' : ''}. ${p.They} moved ${['twenty steps', 'three doors down', 'across the way'][d.n(3, 'past', 'steps', y)]} to do it.`, [a, b]);
            p.fam = b.id; p.spouse = q.id; q.spouse = p.id; p.wedAt = q.wedAt = id; p.of = a.id; both(a, b, cross ? 2 : 4, 3, `${poss(p.name)} wedding`);
        }},
        jilt: {w: () => pairs().length && !S.count.jilt ? 2 : 0, run: y => {
            const [p, q] = lean(pairs().map(r => Object.assign(r, {id: r.map(x => x.id).join()})), () => 1, 'jilt', y), a = fam(p.fam), b = fam(q.fam);
            tell('jilt', `${p.name}, of ${a.label}, was to marry ${q.name}, of ${b.label}. The food was cooked. ${p.name} went up to ${spot} instead and stayed there till dark.`, [a, b]);
            bond(b, a, -4, -3, 'the wedding that was not held'); bond(a, b, -1, 0, 'the wedding that was not held'); p.shy = q.shy = 1; scar('Two long benches stand outside one of the houses, facing nothing, gone grey. Nobody sits on them.');
        }},
        split: {w: () => here().length < most + 1 && splitting() ? 5 : 0, run: y => {
            const f = splitting(), [a, b] = sharers(f), kind = d.n(100, 'past', 'fair', y) < 40, g = household(y, free() ?? 'field', S.now, {sur: f.sur, side: d.pick(['upper', 'lower', 'far'], 'past', 'side', y)});
            b.fam = g.id; g.head = b.id; label(g, b.name);
            tell('split', `When the old people were gone nobody could find a paper saying who had what. ${a.name} kept the house. ${b.name} ${kind ? `said that was fair, and built at the other end` : 'took the door off its hinges on the way out, and built at the other end'}.`, [f, g]);
            g.cause = id; if (kind) both(f, g, 5, 4, 'growing up in one house'); else { bond(g, f, -5, -2, 'who got the house'); bond(f, g, -3, -1, 'who got the house'); }
        }},
        magic: {w: () => !S.law && here().length > 2 ? S.now < began - 16 ? 40 : 3 : 0, run: y => {
            const k = lean(Object.keys(LAWS), k => LAWS[k].suits(land), 'law', y), W = LAWS[k], v = lean(here(), () => 1, 'magic v', y), o = lean(others(v), () => 1, 'magic o', y), p = head(v), q = head(o);
            tell('magic', W.story(p, q), [v, o], {what: k}); S.law = {id: k, from: id}; bond(v, o, -4, -3, W.why); bond(o, v, -1, 1, W.why); S.habits.push({line: W.rule, from: id, magic: 1}); scar(W.sight);
        }},
        rent: {w: () => !S.notes.length && S.ruins.length ? 4 : 0, run: y => {
            const what = lean(Object.keys(S.owns).filter(k => k !== 'water' && owner(k)), () => 1, 'rent', y), f = what && owner(what); if (!f) return;
            tell('rent', `Town paid to put ${CALLED[what]} right after ${S.ruins.at(-1).what}, and has sent somebody for the rent ever since.`, [f]); S.notes.push({by: f.id, n: 45 + 15 * d.n(4, 'past', 'rent sum', y), from: id});
        }},
        bin: {w: () => !S.tithe && land.feeds < 85 && here().length > 3 ? 3 : 0, run: y => {
            const f = lean(here(), x => 2 + here().reduce((n, z) => n + Math.max(0, feel(z, x)), 0), 'key', y), h = head(f);
            tell('bin', `After the hungry spring they agreed that one part in ten of the ${ST.raw[2]} goes into a common bin, and that ${h.name} keeps the key.`, [f]); S.tithe = {to: f.id, from: id}; scar('A stone bin with two locks stands under its own small roof. The lid is worn pale where hands go.');
            for (const x of others(f)) bond(x, f, 1, 2, 'the common bin');
        }},
        thieves: {w: () => !S.dues && here().length > 3 ? 2 : 0, run: y => {
            const f = lean(here(), x => x.role === 'shop' ? 1 : 4, 'walks', y), h = head(f);
            tell('thieves', `Things went missing all one winter, and nobody ever found out who. Since then ${h.name} walks round at night, and is paid for it.`, [f]); S.dues = {to: f.id, name: 'the watch money', from: id, night: 1, short: 'watch'};
            for (const x of others(f)) bond(x, f, 2, 2, 'walking round at night');
        }},
        larder: {w: () => !S.count.larder && here().length > 3 ? 3 : 0, run: y => {
            const a = lean(here(), f => 9 - f.wealth, 'takes', y), b = lean(others(a), f => 2 + f.wealth, 'from', y), p = lean(grown(a), () => 1, 'thief', y), quiet = d.n(100, 'past', 'quiet', y) < 45;
            tell('larder', `${p.name} was caught in ${poss(b.label)} larder in a thin spring, with ${NUM[2 + d.n(4, 'past', 'took', y)]} ${ST.food[1]}. ${quiet ? `${cap(b.label)} put another in ${p.they[2]} hands and never spoke of it.` : `By noon everybody had been told, by ${b.label}.`}`, [a, b], quiet ? {hush: b.id} : {});
            if (quiet) { bond(a, b, 5, 4, 'something that was never mentioned'); bond(b, a, 1, -2, 'something that was never mentioned'); } else { bond(a, b, -4, -1, 'being talked about'); bond(b, a, -3, -5, 'what was taken from the larder'); }
        }},
        kindness: {w: () => here().length > 2 && (S.count.kindness ?? 0) < 2 ? 3 : 0, run: y => {
            const b = lean(here(), f => 9 - f.wealth, 'helped', y), a = lean(others(b), f => 5 + Math.max(-4, feel(f, b)), 'helper', y), K = lean(KINDS.map((k, i) => ({...k, id: i + 1})).filter(k => !S.bonds.some(x => x.why === k.why)), () => 1, 'kind', y); if (!K) return;
            tell('kindness', K.line(a.label, b.label), [a, b]); bond(b, a, 6, 4, K.why); bond(a, b, 3, 2, K.why);
        }},
        leave: {w: () => here().length > 4 && S.now < 24 && !S.count.leave ? 5 : 0, run: y => {
            const f = lean(here().filter(x => ['raw', 'raw2', 'field', 'made2'].includes(x.role) && x.id !== S.dues?.to && x.id !== S.tithe?.to), x => 8 - here().reduce((n, z) => n + Math.max(-1, Math.min(1, feel(x, z))), 0), 'leaves', y); if (!f) return;
            const foe = lean(others(f), x => Math.max(0, -feel(f, x)), 'foe', y);
            tell('leave', `${cap(f.label)} went. They left the bed made and the ${ST.raw[2]} in the ground${foe ? `, and walked out past ${poss(foe.label)} door so as to be seen` : ''}.`.replace('milk in the ground', 'milk standing in the pails').replace('whiting in the ground', 'whiting on the hooks').replace(/(chestnuts|acorns) in the ground/, '$1 on the ground'), [f]);
            const last = head(f)?.name ?? f.label; for (const p of of(f)) p.gone = S.now; f.gone = S.now; S.empty = {fam: f.id, label: f.label, name: last, from: id, foe: foe?.id ?? null}; S.debts = S.debts.filter(q => q.by !== f.id && q.to !== f.id);
            for (const [k, o] of Object.entries(S.owns)) if (o.to === f.id) give(k, lean(here(), x => 1 + x.wealth, 'after', k));
        }},
        route: {w: () => !S.route && S.now < began - 8 ? 30 : 0, run: y => {
            const g = d.pick(['f', 'm', 't'], 'past', 'trader'), name = names.person(g, 'trader'), by = land.water === 'spring' || land.rise === 'steep' && land.water !== 'sea' ? 'mules' : land.water === 'lake' || land.rise === 'rolling' ? 'cart' : 'boat', f = lean(here(), () => 1, 'boards', y);
            tell('route', `${name} started coming, with ${({mules: 'four mules', cart: 'a cart and a sick horse', boat: 'a flat boat'})[by]}, and bought ${L.made[2]}. ${cap(f.label)} give ${THEY[g][1]} a bed.`, [f]);
            S.route = {name, id: idOf(name), g, they: THEY[g], by, from: id, bed: f.id};
        }},
    };
    const pairs = () => { const ready = S.people.filter(p => alive(p) && fam(p.fam) && !fam(p.fam).gone && age(p) >= 18 && age(p) <= 42 && !p.spouse && !p.shy), out = []; for (const p of ready) for (const q of ready) if (p.fam !== q.fam && p.g !== q.g && Math.abs(p.born - q.born) < 14 && (p.of ?? p.fam) !== (q.of ?? q.fam) && (p.id !== fam(p.fam).head) && !(fam(p.fam).sur && fam(p.fam).sur === fam(q.fam).sur)) out.push([p, q]); return out; };
    const sharers = f => grown(f).filter(p => p.born < f.came && !p.of && (!p.spouse || p.id === f.head)).sort((a, b) => (b.id === f.head) - (a.id === f.head));
    const splitting = () => here().find(f => !S.fams.some(x => x.side && x.sur === f.sur && x.sur) && !f.side && sharers(f).length > 1 && !grown(f).some(p => p.born >= f.came));

    // Some places are unluckier, or touchier, or kinder than others, and stay so.
    const TURNS = new Set(['arrive', 'magic', 'route']), bent = Object.fromEntries(Object.keys(TURN).map(k => [k, d.pick([.3, .6, 1, 1.8], 'past', 'bent', k)]));
    // The first house, then the years.
    S.now = began;
    const first = couple('a', 'made'), T = lean(THINGS, () => 1, 'thing'), h = head(first);
    tell('settle', `${h.name}${h.spouse ? ` and ${S.people.find(p => p.id === h.spouse).name}` : ''}${first.sur ? ` ${first.sur}` : ''} came with ${T.brought}, because ${d.pick(DRIVEN, 'past', 'driven')} and somebody had said ${HEARD[land.living]}. There was nobody here.`, [first]);
    first.cause = id; first.wealth += 1; give('ground', first); S.thing = {...T, at: first.id, from: id, was: null};
    for (S.now = began - 2; S.now >= 2; S.now -= 2) {
        const y = S.now;
        for (const p of S.people) if (alive(p) && age(p) >= p.dies) p.dead = y;
        for (const f of here()) {
            const kids = of(f).filter(p => p.born < f.came).length, mother = of(f).find(p => p.spouse && p.g !== 'm' && age(p) < 41 && alive(S.people.find(q => q.id === p.spouse)));
            if (mother && kids < 4 && d.n(100, 'past', 'born', f.id, y) < 38) someone(f, d.pick(['f', 'm'], 'past', 'child', f.id, y), y, `c${y}`);
            // A house holds so many grown people. The next one to turn twenty goes to Town.
            const spare = grown(f).filter(p => p.id !== f.head && !p.spouse && age(p) >= 20).sort((a, b) => b.born - a.born); if (grown(f).length > 3 && spare.length) spare.at(-1).gone = y;
            const now = head(f); if (now) f.head = now.id;
        }
        for (const f of S.fams) if (!f.gone && !grown(f).length) {      // nobody left to keep the door open
            const next = lean(here(), x => 3 + Math.max(0, feel(x, f)) + x.wealth, 'heirs', f.id); f.gone = y; for (const p of of(f)) p.fam = next?.id ?? p.fam;
            if (!next) continue; tell('ended', `The last grown person in ${poss(f.label)} house died, and ${next.label} took on what there was.`, [f, next]); S.empty ??= {fam: f.id, label: f.label, name: S.people.find(p => p.id === f.head)?.name, from: id};
            for (const [k, o] of Object.entries(S.owns)) if (o.to === f.id) give(k, next); if (S.dues?.to === f.id) S.dues = {...S.dues, to: next.id, from: id}; if (S.tithe?.to === f.id) S.tithe = {to: next.id, from: id}; if (S.thing.at === f.id) S.thing = {...S.thing, at: next.id, was: f.id, from: id};
            S.debts = S.debts.filter(q => q.by !== f.id && q.to !== f.id); S.notes = S.notes.map(q => q.by === f.id ? {...q, by: next.id} : q);
        }
        const kind = lean(Object.keys(TURN).filter(k => TURN[k].w() > 0).concat('nothing'), k => k === 'nothing' ? 2 : TURN[k].w() * (TURNS.has(k) ? 1 : bent[k]), 'turn', y);
        if (kind !== 'nothing' && !without.includes(`${kind}.${y}`)) TURN[kind].run(y);
    }
    S.now = 0;
    // Somebody has to work the tool and make the goods, or there would be nobody here to visit.
    const need = (what, role) => { if (owner(what)) return; const f = here().find(x => x.role === role) ?? lean(here(), x => 1 + x.wealth, 'keeps', what); tell('keeps', `${cap(f.label)} keep ${CALLED[what]} now, because nobody else would.`, [f]); give(what, f); };
    need('ground', 'made'); need('tool', 'tool');
    if (!S.route) TURN.route.run(0);
    for (const x of S.bonds) x.live = here().some(f => f.id === x.a) && here().some(f => f.id === x.b);
    return Object.assign(S, {began, tool, spot, here: here(), head, grown, of, age, fam, owner, CALLED});
}
export {cap, poss, NUM, THEY};
