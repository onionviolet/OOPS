// Places, part five: from what happened to who is here this morning. Households, larders, purses, prices, tempers,
// debts and grudges are worked out from the land and the history, and come out as the same data the Village's SCENE is:
// the people, matter, spells and brews packs run it unchanged. Each tie and promise keeps the id of the event it came
// from in `because`, so nothing stands in the opening scene without a cause.
import {dice} from './places_land.js';
import {NUM, cap, poss} from './places_past.js';
import {nounsOf, voicesFor} from './places_words.js';

const lid = (n, a, b) => n < a ? a : n > b ? b : n, down = Math.floor, up = Math.ceil;
// A year in eight small weeks for whatever is gathered, in hundredths. Fish come in lumps; nuts all at once.
const SEASONS = {barley: [105, 95, 70, 80, 95, 115, 125, 115], oats: [110, 100, 85, 75, 80, 105, 130, 115], chestnut: [150, 135, 115, 90, 75, 70, 75, 90], milk: [115, 120, 115, 105, 95, 85, 80, 85], rush: [100, 105, 95, 100, 105, 95, 100, 100], acorn: [135, 145, 120, 95, 80, 70, 70, 85], fish: [130, 70, 125, 60, 140, 75, 120, 80]};
const MEET = {sea: 'the hard', marsh: 'the plank bridge', river: 'the landing', lake: 'the jetty', spring: 'the old trough'};
const UNDO = {line: ['the second row of stakes', 'pulled up the second row of stakes one night and kept them for kindling'], scale: ['the second pair of scales', 'took down the second pair of scales and said nothing about it'], gate: ['the gate with no fence', 'took the gate off its hinges and leaned it on the wall'],
    dog: ['a puppy nobody asked for', 'left a puppy in a basket on the right doorstep'], song: ['another verse for the song', 'made up another verse for the song, and is the fool in it'], window: ['a bricked-up window', 'knocked the bricks out of a window']};
const OBJECT = {bell: ['a clapper for the bell', 'hung a clapper in the bell and rang it, once, and everybody came out', {all: 1}], door: ['the green door', 'planed the green door until it fitted', {}], table: ['the long table', 'filled all twelve places at the long table', {all: 2}],
    clock: ['the clock', 'put the clock right, and had two complaints about it', {}], step: ['the old doorstep', 'told the children whose feet had worn the doorstep', {all: 1}], mirror: ['the mirror', 'turned the mirror so that it shows the sky', {}]};

// The shape of the day, where the land or the work bends it. Kilns and pans are worked through the night; eels are waited for
// at the weirs; where it is hot people go home at midday and meet in the evening.
const DAY_ROWS = [[0, 'sleep'], [360, 'home'], [390, 'work'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1290, 'sleep']], NIGHT_ROWS = [[0, 'watch'], [360, 'sleep'], [690, 'home'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1260, 'watch']];
const HOT = [[0, 'sleep'], [300, 'home'], [320, 'work'], [630, 'home'], [890, 'work'], [1125, 'lane'], [1180, 'home'], [1320, 'sleep']];
function hoursOf(S, L) {
    const hot = S.land.sky === 'dry', tends = L.night && !S.dues?.night, day = hot ? HOT : DAY_ROWS, meets = hot ? 1125 : 705;
    if (!hot && !tends) return null;
    const night = !tends || S.land.living === 'eels' ? hot ? [[0, 'watch'], [330, 'sleep'], [660, 'home'], [890, 'work'], [1125, 'lane'], [1180, 'home'], [1290, 'watch']] : NIGHT_ROWS
        : [[0, 'work'], [270, 'sleep'], [600, 'home'], ...(hot ? [[890, 'work'], [1125, 'lane'], [1180, 'home']] : [[705, 'lane'], [770, 'work'], [1080, 'home']]), [1260, 'work']];
    return {slots: {day, night}, noon: [meets + 15, meets + 50], ...(tends && S.land.living === 'eels' ? {round: [[0, 'woods'], [250, 'lane'], [1260, 'woods']]} : {})};
}

/** S is a finished history (runPast). Returns {data, because}: data has SCENE's shape. */
export function settleScene(S) {
    const {seed, land, L, ST} = S, d = dice(seed), short = land.short, because = {ties: {}, promises: [], houses: {}, dreams: {}, dues: S.dues?.from ?? null, tithe: S.tithe?.from ?? null, notes: {}, tempers: {}};
    const owns = (f, what) => S.owns[what]?.to === f.id, keyOf = f => `of_${(f.sur ?? f.label).toLowerCase().replace(/[^a-z]/g, '')}${f.side}`;

    // ---- who is up and about: one or two from each house; the very old and the young are mouths ----
    const folk = S.here.map(f => {
        const all = S.grown(f).sort((a, b) => (b.id === f.head) - (a.id === f.head) || Math.abs(S.age(a) - 40) - Math.abs(S.age(b) - 40)), kids = S.of(f).filter(p => S.age(p) < 16);
        return {f, key: keyOf(f), all, kids, out: all.slice(0, 1)};
    });
    const cast = Math.max(folk.length, 6 + d.n(3, 'cast'));
    for (const h of [...folk].sort((a, b) => b.all.length + b.kids.length - a.all.length - a.kids.length || (a.key < b.key ? -1 : 1))) if (folk.reduce((n, x) => n + x.out.length, 0) < cast && h.all.length > 1) h.out = h.all.slice(0, 2);
    for (const h of folk) h.mouths = lid(h.out.length + up((h.all.length - h.out.length + h.kids.length) / 2), 1, 4);
    const M = folk.reduce((n, h) => n + h.mouths, 0), at = {};
    const has = role => folk.find(h => owns(h.f, role)), shop = has('shop'), mill = has('tool'), ground = has('ground');

    // ---- where everybody lives. ----
    const places = {lane: MEET[land.water], field: ST.field, woods: S.spot, workshop: L.shed, mill: S.tool, holding: S.empty ? `${poss(S.empty.label)} old house` : 'the loft over the store', road: 'the Town road'}, spare = ['gate', 'elder', 'shop', 'low', 'far', 'top'];
    if (shop && shop !== mill) { places.shop = `${poss(shop.f.label)} store`; spare.splice(2, 1); }
    for (const h of folk) {
        if (h === mill) h.at = 'mill'; else if (h === shop) h.at = 'shop'; else if (h === ground) h.at = 'workshop'; else { h.at = spare.shift(); places[h.at] = h.all.length > 1 || h.f.side ? `${poss(h.f.label)} house` : `${poss(h.out[0].name)} house`; }
        at[h.f.id] = h.at;
    }
    const wide = land.rise === 'steep' ? 3 : land.soil === 'peat' ? 2 : 1, links = Object.keys(places).filter(p => !['lane', 'road'].includes(p)).map(p => ['lane', p, p === 'woods' ? L.far + 5 * wide : p === 'field' ? 8 + 6 * wide : p === 'mill' ? 5 + 5 * wide : 3 + d.n(4 * wide, 'way', p)]);
    links.push(['lane', 'road', 240], ['field', 'woods', down(L.far * 2 / 3) + 5]);

    // ---- what it costs to eat here, and what the place sells to pay for it ----
    const feeds = land.feeds, every = 3 + land.days, loaf = 30 + down((105 - feeds) / 5) + land.days, mid = Math.max(4, Math.round(loaf / 7)), weeks = SEASONS[land.staple], turn = d.n(3, 'season');
    const year = [...weeks.slice(turn), ...weeks.slice(0, turn)], early = year.slice(0, 5).reduce((a, b) => a + b, 0) / 5, need = 5 * M, slack = {food: 114, dry: 114}[short] ?? 120, grow = up(need * feeds * slack / 100 / early), bring = up(need * (110 - feeds) / 100 * every * slack / 100 / 5) * 5;
    const makers = folk.filter(h => h === ground || ['made', 'made2'].includes(h.f.role)), fetchers = folk.filter(h => ['raw', 'raw2'].includes(h.f.role) && !makers.includes(h) && h !== shop && h !== mill);
    const rents = S.notes.reduce((n, q) => n + q.n, 0), price = lid(up((bring * (mid + 2) * 3 / 5 + rents + 25 * every) / (makers.length * every * 35 / 100)), 50, 125) - (short === 'coin' ? 10 : 0), rawPay = 9;
    // One pair of hands cannot buy bread for two, so a house with more mouths than workers has kept its own fire.
    const fuelled = (f, h) => !shop || h.mouths > h.out.length || f.role === 'field' || (short !== 'fuel' && d.n(100, 'oven', f.id) < 25 + 7 * land.facts.fuel);
    const comfort = L.town !== 'candles' && short === 'fuel' ? 'oil' : {coin: 'tea', water: 'cider', food: 'honey', dry: 'cloth', fuel: 'cloth'}[short];

    const houses = {}, tools = {}, people = {}, dreams = {}, notes = {}, promises = [], ties = [];
    for (const h of folk) {
        const {f, key, mouths} = h, seller = h === shop, grinds = h === mill, makes = makers.includes(h), fetches = fetchers.includes(h), oven = seller || grinds || fuelled(f, h), rich = 60 + 7 * f.wealth;
        const works = [], put = {bread: 2 * mouths + 1, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 1, stool: 0}, keep = {}, sells = {}, buys = {}, spend = 40 + (oven && !seller ? 80 : 180) * (mouths + 1) / 2;
        const more = short === 'fuel' ? 3 : 2;
        if (grinds) { works.push({id: 'grind', at: 'mill', takes: {grain: 1}, gives: {flour: 1}, most: short === 'dry' ? 38 : 50, tool: 'wheel', wear: short === 'water' ? 4 : 3}); Object.assign(keep, {flour: 18 * M, grain: 15 * M}); sells.flour = mid; buys.grain = mid > 4 ? 3 : 2; put.flour = 9 * M; put.grain = 9 * M; if (!shop) works.push({id: 'bake', at: 'mill', takes: {flour: 5}, gives: {bread: 1}, most: 6}); }
        if (seller) { works.push({id: 'bake', at: h.at, takes: {flour: 5}, gives: {bread: 1}, most: 9}); Object.assign(keep, {bread: up(M * 3 / 2), flour: up(M * 11 + bring / 3)}); sells.bread = loaf; sells.cloth = 85 + 3 * land.days; if (!grinds) buys.flour = mid; put.bread = up(M * 4 / 3); put.flour = 6 * M + down(bring / 4); put.cloth = 3; }
        if (makes) { works.push({id: L.skill, at: 'workshop', takes: {wood: more}, gives: {stool: 1}, most: 1}, {id: 'fell', at: 'woods', takes: {}, gives: {wood: 1}, most: h === ground ? 7 : 5}); keep.wood = 8; h.makes = {stool: 5}; if (h === ground || fetchers.length) buys.wood = rawPay; put.wood = 4 + d.n(4, 'raw', f.id); put.stool = 1 + d.n(2, 'made', f.id); }
        if (fetches) works.push({id: 'fell', at: 'woods', takes: {}, gives: {wood: 1}, most: 6});
        if (owns(f, 'ferry')) works.push({id: 'ferry', at: h.at, takes: {}, gives: {coin: 8}, most: 5});
        if (oven && !grinds && !seller) { put.flour = 5 * mouths; put.grain = 15 * mouths; if (f.role === 'field') keep.grain = 25 * mouths; works.push({id: 'bake', at: h.at, takes: {flour: 5}, gives: {bread: 1}, most: 4}); }
        // Goods a house has no use for itself are for selling. Keeping a little makes the packs see the rest as something to take to
        // a buyer, and not as money already in the purse. Too little and a full corner makes more work look pointless.
        if (!oven) keep.grain = 24; if (fetches) keep.wood = 4;
        put.coin = down(spend * rich / 100 * (short === 'coin' ? 5 : 10) / 10) + (seller ? 90 : 0) + (makes ? 30 : 0);
        for (const q of S.notes) if (q.by === f.id) { notes[key] = q.n; because.notes[key] = q.from; }
        houses[key] = {name: h.out.length > 1 || h.all.length > 1 ? f.label : h.out[0].name, at: h.at, members: h.out.map(p => p.id), mouths, ...(oven ? {oven: true} : {}), ...(seller || grinds ? {open: true} : {}), spend: down(spend), goods: put, keep, ...(h.makes ? {makes: h.makes} : {}), sells, buys, ...(S.tithe?.to === f.id ? {tithe: 10} : {}), works};
        because.houses[key] = f.cause;
        if (grinds) tools.wheel = {at: 'mill', of: key, name: ST.part, sound: S.ruins.length && !S.notes.length ? 48 : short === 'water' ? 52 : 64, stop: 20};
    }
    // The only road in. What it carries is what the land does not give.
    const T = S.route, from = 540 + 30 * d.n(5, 'cart', 'from');
    houses.cart = {name: {boat: 'the Town boat', mules: 'the mule train', cart: 'the Town cart'}[T.by], at: 'road', members: [T.id], beyond: true, open: true, spend: 100, goods: {bread: 0, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 0, stool: 0}, keep: {}, sells: {flour: mid + 2, cloth: 80, bread: loaf + 8}, buys: {stool: price, ...(feeds > 95 ? {flour: mid - 1} : {}), wood: 6, bread: loaf - 8}, works: []};
    houses.player = {name: 'you', at: 'holding', members: ['player'], player: true, spend: 100, goods: {bread: 0, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 0, stool: 0}, keep: {}, sells: {}, buys: {}, works: []};
    const cart = {first: 1 + d.n(Math.min(4, every), 'cart', 'first'), every, late: land.rise === 'steep' || land.sky === 'windy' ? 3 : land.days > 3 ? 4 : 6, load: {flour: bring, cloth: 4, bread: down(M / 2), coin: 5 * makers.length * price + 250}, from, to: Math.min(from + 390, 960),
        pays: {bread: [loaf - 14, loaf + 10], ...(feeds > 95 ? {flour: [Math.max(2, mid - 3), mid]} : {}), stool: [down(price * 7 / 10), down(price * 5 / 4)], wood: [5, 9]}, asks: {flour: [mid + 1, mid + 3], bread: [loaf + 4, loaf + 18], cloth: [65, 95]}};
    const field = {ripe: 2 * grow, most: 5 * grow, grow, weeks: year, reap: 30, poor: 100, rats: short === 'dry' ? 11 : 16};
    const payTo = S.dues && folk.find(h => h.f.id === S.dues.to), watch = {to: payTo?.out[0].id ?? null, every: 7, dues: Object.fromEntries(payTo ? folk.filter(h => h !== payTo).map(h => [h.key, (short === S.dues.short ? 40 : 25) + 5 * h.mouths + (h === shop || h === mill ? 15 : 0)]) : [])};

    // ---- tempers: a plain draw, then what the work and the years did to it ----
    const TR = ['honest', 'bold', 'proud', 'warm', 'mouth', 'thrift', 'craft', 'spite'];
    for (const h of folk) for (const p of h.out) {
        const tr = Object.fromEntries(TR.map(k => [k, 3 + d.n(5, 'temper', p.id, k)])), marks = [], bend = (k, n, from) => { tr[k] = lid(tr[k] + n, 1, 10); marks.push([k, n, from]); };
        if (h === shop) { bend('mouth', 2, h.f.cause); bend('thrift', 2, h.f.cause); } if (makers.includes(h) || h === mill) bend('craft', 3, h.f.cause);
        for (const e of S.events) {
            const [a, b] = e.fams; if (S.age(p) - e.ago < 12 || ![a, b].includes(h.f.id)) continue;      // too young to have been marked by it
            if (e.kind === 'foreclose') a === h.f.id ? (bend('spite', 2, e.id), bend('proud', 1, e.id)) : bend('thrift', 1, e.id);
            if (e.kind === 'hazard' && a === h.f.id) bend(d.n(2, 'marked', p.id, e.key) ? 'bold' : 'thrift', 2, e.id);
            if (e.kind === 'larder' && a === h.f.id) bend('proud', e.hush ? -1 : 2, e.id);
            if (e.kind === 'kindness') bend('warm', a === h.f.id ? 2 : 1, e.id);
            if (e.kind === 'leave' || e.kind === 'jilt') bend('mouth', -1, e.id);
        }
        if (S.age(p) > 60) { bend('proud', 1, h.f.cause); bend('mouth', 1, h.f.cause); } if (S.age(p) < 26) bend('bold', 2, h.f.cause);
        const nights = S.dues?.night && payTo?.out[0] === p || L.night && makers.includes(h) && h !== shop && h !== mill && h.out[0] === p;
        people[p.id] = {name: p.name, house: h.key, they: p.they, ...(nights ? {keeps: 'night'} : [shop, mill].includes(h) && h.out[0] === p && (h.out.length > 1 || houses[h.key].works.every(w => w.at === h.at)) ? {keeps: 'shop'} : {}), tr, dreams: []}; because.tempers[p.id] = marks;
    }
    people[T.id] = {name: T.name, house: 'cart', they: T.they, keeps: 'cart', tr: {honest: 4 + d.n(5, 'temper', 'trader', 1), bold: 6, proud: 4, warm: 3 + d.n(5, 'temper', 'trader', 2), mouth: 8, thrift: 5, craft: 4, spite: 3}, dreams: []};
    people.player = {name: 'you', house: 'player', they: ['you', 'you', 'your'], keeps: 'player', tr: {honest: 5, bold: 6, proud: 5, warm: 5, mouth: 0, thrift: 5, craft: 5, spite: 5}, dreams: []};

    // ---- who thinks what of whom. What was done to your house you were told about, if you were not there ----
    const tie = (a, b, l, t, why, from) => { ties.push([a, b, lid(l, -9, 9), lid(t, 0, 9), why]); because.ties[`${a}>${b}`] = from; };
    for (const h of folk) for (const p of h.out) {
        for (const q of h.out) if (q !== p) { const wed = p.spouse === q.id; tie(p.id, q.id, 7, 7, wed ? 'their own wedding' : 'being family', wed && p.wedAt || h.f.cause); }
        for (const o of folk) if (o !== h) for (const q of o.out) {
            const rows = S.bonds.filter(x => x.a === h.f.id && x.b === o.f.id).concat(p.of && p.of !== h.f.id ? S.bonds.filter(x => x.a === p.of && x.b === o.f.id) : []).map(x => { const heard = S.age(p) - x.ago < 10 || S.age(q) - x.ago < 0; return {...x, l: heard ? Math.trunc(x.l / 2) : x.l, t: heard ? Math.trunc(x.t / 2) : x.t}; });
            if (p.of === o.f.id || q.of === h.f.id) rows.push({l: 4, t: 4, why: p.of === o.f.id ? 'the house they grew up in' : `having ${q.name} back under the roof`, from: (p.of === o.f.id ? p : q).wedAt});
            if (!rows.length) continue;
            const l = rows.reduce((n, x) => n + x.l, 0), side = rows.filter(x => Math.sign(x.l) === Math.sign(l) || !l), top = (side.length ? side : rows).reduce((a, x) => Math.abs(x.l) > Math.abs(a.l) ? x : a);
            tie(p.id, q.id, l, 2 + rows.reduce((n, x) => n + x.t, 0), top.why, top.from);
        }
    }
    const bed = folk.find(h => h.f.id === T.bed) ?? folk[0]; for (const p of bed.out) { tie(T.id, p.id, 3, 3, 'a bed whenever it is wanted', T.from); tie(p.id, T.id, 3, 3, 'news from the road', T.from); }
    for (const q of S.notes) for (const p of folk.find(h => h.f.id === q.by)?.out ?? []) if (!ties.some(r => r[0] === p.id && r[1] === T.id)) tie(p.id, T.id, -2, 2, 'the rent', q.from);
    for (const q of S.debts) {
        const a = folk.find(h => h.f.id === q.by), b = folk.find(h => h.f.id === q.to); if (!a || !b) continue;
        promises.push([a.out[0].id, b.out[0].id, 'coin', q.n, (short === 'coin' ? 3 : 5) + d.n(short === 'coin' ? 6 : 12, 'due', q.from)]); because.promises.push(q.from);
    }

    // ---- what they mean to get done. Each thing is left over from something ----
    const like = (a, b) => ties.find(r => r[0] === a && r[1] === b)?.[2] ?? 0;
    for (const h of folk) for (const p of h.out) {
        const mine = [], want_ = (id, from, row) => mine.push({id: `${id}.${p.id}`, from, row}), His = p.they[2];
        for (const e of S.events) {
            const [a, b] = e.fams, us = [a, b].includes(h.f.id), them = folk.find(o => o !== h && o.f.id === (a === h.f.id ? b : a))?.out[0];
            if (e.kind === 'hazard' && a === h.f.id) { const r = S.ruins.find(r => r.from === e.id), lost = r.lost && S.people.find(x => x.id === r.lost); want_('ruin', e.id, {name: r.build, does: `finished ${r.build}, ${NUM[e.ago] ?? e.ago} years late`, needs: {coin: 40}, days: 3, at: h.at, ask: true, gives: {}}); if (lost) want_('stone', e.id, {name: `a stone for ${lost.name}`, does: `set a stone for ${lost.name} with the right year on it`, needs: {}, days: 2, at: 'field', gives: {}}); }
            if (e.kind === 'foreclose' && a === h.f.id) want_('back', e.id, {name: `getting ${S.CALLED[e.what]} back`, does: `put down the first money toward getting ${S.CALLED[e.what]} back`, needs: {coin: 220}, days: 1, at: h.at, gives: {}});
            if (e.kind === 'quarrel' && us && them && p.they && people[p.id].tr.warm >= 5) want_('undo', e.id, {name: UNDO[e.what][0], does: UNDO[e.what][1], needs: {}, days: 1, at: e.what === 'line' ? 'woods' : 'lane', gives: {like: [them.id, 3]}});
            if (e.kind === 'well' && a === h.f.id) want_('well', e.id, {name: 'a roof for the new well', does: 'put a roof on the new well, big enough to stand under while you wait', needs: {coin: 30}, days: 2, at: h.at, ask: true, gives: {all: 1}});
            if (e.kind === 'bin' && a === h.f.id) want_('bin', e.id, {name: 'the feast of the common bin', does: 'opened the common bin and fed everybody out of it', needs: {bread: 6}, share: 'bread', days: 1, at: 'lane', gives: {all: 2}});
            if (e.kind === 'larder' && a === h.f.id && them) want_('even', e.id, {name: 'a basket left on a step', does: `left a full basket on ${poss(them.name)} step and walked off before it was seen`, needs: {bread: 3}, days: 1, at: 'lane', gives: {like: [them.id, 3]}});
            if (e.kind === 'leave' || e.kind === 'ended') if (S.empty?.from === e.id && S.age(p) < 40) want_('empty', e.id, {name: `${poss(S.empty.label)} old garden`, does: `cleared ${poss(S.empty.label)} old garden and found the path was laid in shells`, needs: {}, days: 2, at: 'holding', gives: {}});
            if (e.kind === 'magic' && us && them) want_('law', e.id, {name: `what happened to ${S.people.find(x => x.name && e.line.startsWith(x.name))?.name ?? them.name}`, does: 'told the whole of it to the children, slowly, with no spells in it', needs: {}, days: 1, at: 'lane', gives: {trust: 1}});
        }
        const away = S.people.find(x => x.gone && x.fam === h.f.id && !S.fams.find(f => f.id === x.fam).gone); if (away) want_('letter', h.f.cause, {name: `a letter to ${away.name} in Town`, does: `finished a letter to ${away.name} in Town and did not ask for an answer`, needs: {}, days: 2, at: h.at, gives: {}});
        if (S.thing.at === h.f.id) want_('thing', S.thing.from, {name: OBJECT[S.thing.id][0], does: OBJECT[S.thing.id][1], needs: S.thing.id === 'table' ? {bread: 6} : {}, ...(S.thing.id === 'table' ? {share: 'bread'} : {}), days: 2, at: h.at, gives: OBJECT[S.thing.id][2]});
        else if (S.thing.was === h.f.id) want_('thing', S.thing.from, {name: `buying ${S.thing.name} back`, does: `bought ${S.thing.name} back and carried it home in the middle of the day`, needs: {coin: 150}, days: 1, at: h.at, gives: {}});
        if (p.wedAt && h.kids.length === 0 && S.age(p) < 38) want_('cradle', p.wedAt, {name: 'a cradle', does: `finished a cradle and hid it from ${His} own house`, needs: {}, days: 3, at: h.at, gives: {}});
        const master = !makers.includes(h) && makers.flatMap(m => m.out).filter(q => like(p.id, q.id) >= 0).sort((a, b) => like(p.id, b.id) - like(p.id, a.id))[0]; if (master && S.age(p) < 50) want_('learn', folk.find(o => o.out.includes(master)).f.cause, {name: `learning the work from ${master.name}`, does: `made ${/^[aeiou]/.test(L.made[0]) ? 'an' : 'a'} ${L.made[0]} that ${master.name} put in with the good ones`, needs: {}, days: 3, at: 'workshop', teacher: master.id, gives: {skill: L.skill}});
        if (makers.includes(h) || fetchers.includes(h)) want_('path', h.f.cause, {name: `a shorter way to ${S.spot}`, does: `cleared the last of a shorter way to ${S.spot}`, needs: {}, days: 2, at: 'woods', ask: true, gives: {}});
        if (h === mill) want_('tool', h.f.cause, {name: `the worst of ${ST.part}`, does: `took ${ST.part} to pieces and put it back without anything left over`.replace('racks to pieces and put it', 'racks to pieces and put them'), needs: {coin: 20}, days: 2, at: 'mill', gives: {tool: ['wheel', 60]}});
        const kept = mine.map(r => ({r, v: d.n(100, 'dream', p.id, r.id)})).sort((a, b) => b.v - a.v).slice(0, 3).map(x => x.r);
        for (const r of kept) { dreams[r.id] = r.row; because.dreams[r.id] = r.from; people[p.id].dreams.push(r.id); }
    }
    const hours = hoursOf(S, L);
    const voices = voicesFor(S, folk.flatMap(h => h.out), people, T);
    return {data: {loaf: 5, places, links, houses, field, cart, watch, notes, promises, people, ties, dreams, voices, dreamRest: 9 + d.n(4, 'rest'), tools, nouns: nounsOf(S, comfort), ...(hours ? {day: hours} : {})}, because, folk, M, comfort, shop, mill, makers, fetchers};
}
