// The land, part three: what people can do about it. Rows in the shape plans.js weighs (options, quote) and steps in the shape
// people.js runs. Each comes to mind only while the land is that way, so nobody anywhere else would think of it. Everything
// is priced on the one scale (food, coin, stock, wrong, standing, fear, who it is done to) and can be refused, lost or
// found out. What a step says is said only when it has really happened. `L` is the place's own record: its nouns, who has
// the loft, who has drawn water, who took what upstairs.
const DAY = 1440, HELD = 9 * DAY;
const q = (T, k) => T.view.has('v.land', `land:${k}`) ? T.qty('v.land', `land:${k}`) : 0;
const set = (T, k, n) => T.add('v.land', `land:${k}`, n - q(T, k), 'people');
const rec = T => T.record('land'), root = (C, turn) => `d.land.${turn}.${q(C.T, `n.${turn}`)}`;
// Who has a corner of the loft, who has things upstairs and who has water to work with are amounts too, so the weather can end them.
const inLoft = T => T.record('land').houses.filter(h => q(T, `in.${h}`)), tenant = (T, h, on) => set(T, `in.${h}`, on ? 1 : 0), dryUp = (T, h) => q(T, `up.${h}`) > 0;
const watered = (T, h) => q(T, `water.${h}`) > Math.floor(T.clock / DAY), draws = (T, h, days) => set(T, `water.${h}`, Math.floor(T.clock / DAY) + 1 + days);
const fresh = (C, way, row) => (C.m.xp[`${way}.${row}`]?.[1] ?? -1) < q(C.T, `t.${row}`);      // once for each time it happens
const done = (T, m, way, row) => { m.xp[`${way}.${row}`] = [0, T.clock]; };
const has = (C, row) => rec(C.T)?.rows.includes(row), able = C => !C.m.hurt && C.H.mouths > 0 && !C.H.beyond && !C.H.player;
const near = C => C.friends().filter(x => { const X = C.T.mindHouse(x); return X.mouths && !X.beyond && !X.player; });
const makes = C => (C.H.works ?? []).some(w => w.id === rec(C.T).skill), out = (C, at, mod) => { const t = C.day * DAY + mod + (C.mod > mod - 60 ? DAY : 0); return {at, t: Math.max(t, C.now + C.walk(at))}; };
const them = s => /s$/.test(s) ? 'them' : 'it';
const cap = s => s[0].toUpperCase() + s.slice(1);
/** The next way of telling something of this kind, or nothing at all once each has been used this month: the act stands either way. */
const line = (T, key, ways) => { const L = T.edit('land'), u = (L.said ??= {})[key] ?? [0, T.clock], n = T.clock - u[1] > 34 * DAY ? 0 : u[0]; L.said[key] = [n + 1, n ? u[1] : T.clock]; return ways[n] ?? null; };
const over = (H, T, m, ok, key, ways, facts = {}, w = 7) => { const say = line(T, key, ways); return H.finish(T, m, ok, say ? {...facts, say} : facts, say ? w : 0); };
const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
const name = (T, x) => T.who(x).name, others = (T, m) => T.at(T.placeOf(m.id)).filter(x => x !== m.id && !T.mindHouse(x).player && !T.mindHouse(x).beyond);
/** A kindness or a slight, in its own words. `sore` is what the grudge will be called. */
const good = (T, m, x, does, knows = []) => T.deed({k: 'good', by: m.id, to: x, does}, {knows: [x, ...knows]});
const slight = (T, m, x, does, sore, knows = [], hidden = false) => T.deed({k: 'slight', by: m.id, to: x, does, sore}, {knows: [x, ...knows], hidden});

// Work that wants several pairs of hands in one place at one hour. Each comes for their own reasons; what the land does
// next depends on how many did. The first to finish tells who was there.
const joined = (text, xs) => text && (xs.length > 1 ? text.replace('{X} and @', `{X}, ${list(xs)}`) : text).replace('@', list(xs));
function together(id, {row, turn = row, again = 0, on, at, mod, mins, count = 'hands', fx, say, alone, sore, w = 8, after}) {
    return {way: {options: C => able(C) && has(C, row) && on(C) && (again ? C.now - (C.m.xp[`${id}.${turn}`]?.[1] ?? -HELD) > DAY : fresh(C, id, turn)) && C.walk(at(C)) < 200 ? [{id: root(C, turn)}] : [],
        quote: (C, o, K) => { const to = at(C), when = mod === null ? K.next(C, to, 400, 960) : out(C, to, mod); return {ok: true, p: 80, fx: {tired: 5, mins: mins / 2, stand: 5, wrong: -8, ...fx(C)}, bad: {tired: 5}, rests: [], steps: [{do: id, ...when, mins}]}; }},
    step: (T, m, plan, s, H) => {
        done(T, m, id, turn); const L = T.edit('land'), key = `${id}.${q(T, `n.${turn}`)}${again ? `.${Math.floor(T.clock / DAY)}` : ''}`, crew = [...(L.crew?.key === key ? L.crew.who : []), m.id]; L.crew = {key, who: crew};
        T.add('v.land', `land:${count}`, 1, 'people');
        const here = others(T, m).filter(x => T.mind(x).plan?.way === id || crew.includes(x)), all = [...new Set([m.id, ...here, ...crew])];
        if (crew.length > 1) return H.finish(T, m, true, {quiet: 1}, 0);
        const absent = sore && all.length > 1 ? T.people().filter(x => !all.includes(x) && T.mindHouse(x).mouths && !T.mindHouse(x).beyond && T.who(x).h !== m.h && !T.mind(x).hurt && T.who(x).bold >= 5).sort((a, b) => H.tieOf(m, a).l - H.tieOf(m, b).l || (a < b ? -1 : 1))[0] : null;
        const noticed = absent && H.tieOf(m, absent).l < 3 && T.clock - (m.xp[`missed.${absent}`]?.[1] ?? -HELD) >= 10 * DAY; if (noticed) m.xp[`missed.${absent}`] = [0, T.clock];
        if (noticed) T.deed({k: 'slight', by: absent, to: m.id, does: sore[0], sore: sore[1]}, {knows: all, hidden: true});
        for (const x of here) good(T, m, x, `worked beside {to} ${sore?.[2] ?? 'through it'}`);
        const n = rec(T).n, text = all.length > 1 ? joined(line(T, id, say(n, '@')), all.slice(1).map(x => name(T, x))) : line(T, `${id} alone`, alone(n));
        after?.(T, m, all);
        return H.finish(T, m, true, text ? {say: text + (noticed ? ` ${name(T, absent)} was not there, and it was noticed.` : ''), with: all.slice(1)} : {}, text ? w : 0);
    }};
}
// Going to somebody about it: they are found, asked, and answer on what they think and have.
const visit = (K, C, x) => K.meeting(C, x);
const says = (T, x, m, H, plus = 0) => { const X = T.mind(x), t = H.tieOf(X, m.id); return 3 * t.l + 2 * X.tr.warm - X.tr.spite + plus + T.draw('answer', x, m.id, T.clock) % 5 + (T.ports.manners?.soft?.(T, x, m) ?? 0); };

const ROWS = {
    // ---- the one dry loft ----
    takeloft: {way: {options: C => able(C) && has(C, 'loft') && q(C.T, 'damp') >= 3 && spoils(C) && !inLoft(C.T).length && fresh(C, 'takeloft', 'loft') ? [{id: root(C, 'loft')}] : [],
        quote: (C, o, K) => ({ok: true, p: 90, fx: {dream: makes(C) ? 20 : 11, mins: 60, tired: 2}, bad: {mins: 60}, rests: [], steps: [{do: 'takeloft', ...K.next(C, rec(C.T).loft.at, 330, 1200)}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'takeloft', 'loft'); const n = rec(T).n;
        const by = inLoft(T); if (by.length) { const f = rec(T).first, x = f && by.includes(T.who(f).h) ? f : T.house(by[0]).members[0]; if (x === m.id || T.who(x).h === m.h) return H.finish(T, m, false, {}, 0); return over(H, T, m, false, 'late loft', [`{X} got to the loft with ${armful(T, m.h)} under each arm, and {y} was already sitting on the top step.`, `{X} was second to the loft, by as long as it takes to look for a lamp.`], {x}); }
        tenant(T, m.h, 1); T.edit('land').first = m.id; return over(H, T, m, true, 'takeloft', [`{X} had everything {he} owned up in the loft before most people were awake, with ${armful(T, m.h)} across the top step.`, `{X} got to the loft first, wet through, with {his} ${stuff(T, m.h)} dry under {his} coat.`]);
    }},
    askloft: {way: {options: C => { const by = has(C, 'loft') ? inLoft(C.T) : []; return able(C) && has(C, 'loft') && q(C.T, 'damp') >= 3 && spoils(C) && by.length && !by.includes(C.m.h) && !C.T.house(by[0]).player && fresh(C, 'askloft', 'loft') ? [{id: root(C, 'loft'), x: C.T.house(by[0]).members[0]}] : []; },
        quote: (C, o, K) => { const m = visit(K, C, o.x); return m ? {ok: true, p: 45, fx: {dream: makes(C) ? 17 : 12, owe: 5, mins: 30}, bad: {stand: -4, mins: 30}, rests: [], steps: [{do: 'askloft', who: o.x, ...m}]} : K.no('they are away'); }},
    step: (T, m, plan, s, H) => {
        const x = plan.o.x, n = rec(T).n, by = inLoft(T); if (!H.present(T, x, m)) return {again: 1}; done(T, m, 'askloft', 'loft');
        if (!by.length || by.includes(m.h) || T.who(x).h !== by[0]) return H.finish(T, m, false, {}, 0);
        if (by.length < 2 && says(T, x, m, H, -9) > 0) { tenant(T, m.h, 1); good(T, T.write(x), m.id, 'shared the loft with {to}'); return over(H, T, m, true, 'loft yes', [`{X} asked {y} for a corner of the loft. {Y} moved {yhis} ${stuff(T, T.who(x).h)} along and chalked a line down the middle of the floor.`, `{X} asked {y} for a corner of the loft, and got the end under the leak, with a bucket.`], {x}, 8); }
        T.deed({k: 'slight', by: x, to: m.id, does: 'kept the whole of the loft from {to}', sore: 'the day there was room in the loft'}, {knows: [x, m.id]});
        if (by.length > 1) return over(H, T, m, false, 'loft full', [`{X} asked {y} for a corner of the loft. There were two households in it already, with a chalk line between them, and {y} did not get up.`, `{X} asked {y} whether three could not go in the loft. {Y} asked which of them {he} thought should sleep standing.`], {x}, 9);
        return over(H, T, m, false, 'loft no', [`{X} asked {y} for a corner of the loft. {Y} said there was only room for one, from the middle of a floor with room for two.`, `{X} asked {y} for the loft, or half of it, or the stairs. {Y} went on hanging things up.`], {x}, 9);
    }},
    shiftloft: {way: {options: C => { const by = has(C, 'loft') ? inLoft(C.T) : []; return able(C) && has(C, 'loft') && q(C.T, 'damp') >= 3 && spoils(C) && by.length && !by.includes(C.m.h) && !fresh(C, 'askloft', 'loft') && fresh(C, 'shiftloft', 'loft') && !C.T.house(by[0]).player ? [{id: root(C, 'loft'), x: C.T.house(by[0]).members[0], h: by[0]}] : []; },
        quote: (C, o) => ({ok: true, p: 65, fx: {dream: makes(C) ? 28 : 18, wrong: 20, stand: -4, hurt: 6, mins: 90, to: {[o.x]: -9}}, bad: {stand: -12, hurt: 10, mins: 60}, rests: [], steps: [{do: 'shiftloft', ...out(C, rec(C.T).loft.at, 1350)}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'shiftloft', 'loft'); const L = rec(T), n = L.n, h = plan.o.h, x = plan.o.x; if (!inLoft(T).includes(h)) return H.finish(T, m, false, {}, 0);
        if (q(T, 'sits') === L.houses.indexOf(h) + 1) return over(H, T, m, false, 'loft sat', [`{X} went up to the loft at midnight. {Y} was asleep across the top step with one hand on ${armful(T, h)}. {X} stood there for a while and went home.`], {x}, 9);
        const what = stuff(T, h), lost = T.use(h, 'flour', Math.ceil(T.amt(h, 'flour') / 3), 'left out in the rain') + T.use(h, 'stool', Math.ceil(T.amt(h, 'stool') / 2), 'left out in the rain') + T.use(h, 'wood', Math.ceil(T.amt(h, 'wood') / 2), 'left out in the rain'); for (const y of inLoft(T)) tenant(T, y, 0); tenant(T, m.h, 1); T.edit('land').first = m.id; m.xp[`did:${x}`] = [0, T.clock];
        const d = slight(T, m, x, `put {of} ${what} out in the rain and took the loft`, `the ${what} left out in the rain`, T.house(h).members, true);
        return over(H, T, m, true, 'shiftloft', [`{X} went up in the night, carried {yhis} ${what} down out of the loft, left ${them(what)} in the rain, and put {his} own up there instead.${lost ? ` It rained until morning, and a good half was past using after that.` : ''}`, `{X} emptied the loft of {yhis} things in the night, by the window, which was quicker.`], {x, deed: d}, 11);
    }},
    sitloft: {way: {options: C => { return able(C) && has(C, 'loft') && q(C.T, 'damp') >= 3 && inLoft(C.T).includes(C.m.h) && C.m.deeds.some(d => d.k === 'slight' && /loft/.test(d.does) && C.now - d.at < 4 * DAY) && fresh(C, 'sitloft', 'loft') ? [{id: root(C, 'loft')}] : []; },
        quote: C => ({ok: true, p: 90, fx: {dream: 16, tired: 5}, bad: {}, rests: [], steps: [{do: 'sitloft', ...out(C, rec(C.T).loft.at, 1290), mins: 420}]})},
    step: (T, m, plan, s, H) => { done(T, m, 'sitloft', 'loft'); set(T, 'sits', rec(T).houses.indexOf(m.h) + 1); return over(H, T, m, true, 'sitloft', [`{X} took a blanket up and slept in the loft, to be sure of it.`], {}, 5); }},

    // ---- water coming in ----
    bank: together('bank', {row: 'flood', turn: 'rising', on: C => q(C.T, 'rising') && !q(C.T, 'over'), at: () => 'lane', mod: 1290, mins: 300, w: 9, fx: C => ({dream: 9 + (dryUp(C.T, C.m.h) ? 0 : 5), hurt: 4}),
        say: (n, w) => [`{X} and ${w} were on the bank all night, filling anything that would hold mud: sacks, trousers, a drawer.`, `{X} and ${w} stood in a line on the bank and passed mud from hand to hand in the dark. Somebody passed along a boot, and it went in too.`], alone: n => [`{X} was on the bank all night with a lamp and a shovel. Nobody else came.`, `{X} went up and down the bank alone all night, putting a foot on each soft place.`], sore: ['stayed in bed the night the water came up', 'the night on the bank', 'on the bank']}),
    upstairs: {way: {options: C => able(C) && has(C, 'flood') && q(C.T, 'rising') && !q(C.T, 'over') && !dryUp(C.T, C.m.h) && C.own('flour') + C.own('grain') + C.own('stool') > 5 ? [{id: root(C, 'rising')}] : [],
        quote: C => ({ok: true, p: 96, fx: {dream: 13, tired: 3}, bad: {}, rests: [], steps: [{do: 'upstairs', at: C.H.at, t: C.now + C.walk(C.H.at), mins: 90}]})},
    step: (T, m, plan, s, H) => { if (q(T, 'over')) return H.finish(T, m, false, {}, 0); set(T, `up.${m.h}`, 1); return over(H, T, m, true, 'upstairs', [`{X} got everything off the floor and up the ladder, and then sat at the top of it with the lamp.`], {}, 5); }},
    carryup: {way: {options: C => able(C) && has(C, 'flood') && q(C.T, 'rising') && !q(C.T, 'over') && dryUp(C.T, C.m.h) && fresh(C, 'carryup', 'rising') ? near(C).filter(x => !dryUp(C.T, C.T.who(x).h) && (tie(C, x) >= 2 || C.m.tr.warm >= 7 && tie(C, x) >= -2)).slice(0, 2).map(x => ({id: root(C, 'rising'), x})) : [],
        quote: (C, o) => ({ok: true, p: 90, fx: {to: {[o.x]: 14}, wrong: -10, tired: 4, stand: 3}, bad: {}, rests: [], steps: [{do: 'carryup', at: C.T.mindHouse(o.x).at, t: C.now + C.walk(C.T.mindHouse(o.x).at), mins: 80}]})},
    step: (T, m, plan, s, H) => { const x = plan.o.x, L = rec(T), h = T.who(x).h; done(T, m, 'carryup', 'rising'); if (dryUp(T, h) || q(T, 'over') || !q(T, 'rising')) return H.finish(T, m, false, {}, 0); set(T, `up.${h}`, 1); return over(H, T, m, true, 'carryup', [`{X} went round to {y} with the water already at the gate, and carried {yhis} ${L.n.mid} up the ladder on {his} back.`, `{X} got {y} and {yhis} ${L.n.mid} up the ladder, in that order, and went back for the hens.`], {x, deed: good(T, m, x, `got {of} ${L.n.mid} up the ladder before the water came`)}, 8); }},

    // ---- snow, and nothing to burn ----
    dig: together('dig', {row: 'snow', on: C => q(C.T, 'snowed'), at: () => 'lane', mod: null, mins: 220, count: 'dug', w: 8, fx: C => ({dream: 9 + Math.max(0, 6 - 2 * fuel(C.T, C.m.h)), pride: 2}), again: 1,
        say: (n, w) => [`{X} and ${w} started on the path to ${n.spot} with two shovels, a door and a pan.`, `{X} and ${w} dug toward ${n.spot} by turns, and whoever was not digging held the lamp and said it was the other way.`, `{X} and ${w} got as far as the bend before the light went, and left the shovels standing up so as to find them.`], alone: n => [`{X} dug alone at the path to ${n.spot} until {his} mittens froze to the handle.`, `{X} dug alone in the place that had been dug before, since the wind had filled it.`], sore: ['watched from the window while the path was dug', 'the digging', 'in the snow']}),
    fuelrun: {way: {options: C => able(C) && has(C, 'snow') && fuel(C.T, C.m.h) <= 3 && !q(C.T, 'snowed') && C.now - (C.m.xp.fuelrun?.[1] ?? -HELD) > DAY ? [{id: root(C, 'snow')}] : [],
        quote: (C, o, K) => ({ok: true, p: 92, fx: {dream: 22 - 4 * fuel(C.T, C.m.h), tired: 5, mins: 200}, bad: {tired: 5}, rests: [], steps: [{do: 'fuelrun', ...K.next(C, 'field', 380, 900), mins: 220}]})},
    step: (T, m, plan, s, H) => { m.xp.fuelrun = [0, T.clock]; T.add('v.land', `land:fuel.${m.h}`, 5, 'people'); const n = rec(T).n; return over(H, T, m, true, 'fuelrun', [`{X} was out all day past ${n.field} after ${n.fuel}, and came home with a load on {his} back and another on {his} mind.`, `{X} went a long way past ${n.field} for not much ${n.fuel}.`], {}, 5); }},
    burnmade: {way: {options: C => able(C) && has(C, 'snow') && cold(C) && fuel(C.T, C.m.h) < 1 && C.now - (C.m.xp.burnmade?.[1] ?? -HELD) > 3 * DAY ? [{id: root(C, 'snow')}] : [],
        quote: C => ({ok: true, p: 98, fx: {goods: rec(C.T).burns && C.own('stool') ? {stool: -1} : {}, dream: 17}, bad: {}, rests: [], steps: [{do: 'burnmade', at: C.H.at, t: C.now + C.walk(C.H.at)}]})},
    step: (T, m, plan, s, H) => { m.xp.burnmade = [0, T.clock]; const n = rec(T).n, own = rec(T).burns && T.use(m.h, 'stool', 1, 'burned to keep warm'); T.add('v.land', `land:fuel.${m.h}`, own ? 2 : 1, 'people');
        return own ? over(H, T, m, true, 'burn made', [`{X} had nothing left in the house to burn, and burned ${n.madeOne}. It burned very well.`, `{X} burned one of the ${n.madeMany}, and wrote down what it would have fetched.`], {}, 8) : over(H, T, m, true, 'burn house', ['{X} had nothing left to burn, and burned the bench, and stood up to eat.', '{X} burned the stairs from the top down, and slept where they stopped.', 'The cupboard door went on the fire at {xs} house, and then the cupboard.', '{X} burned the table. There had been some talk about whose table it was.'], {}, 7); }},
    fireside: {way: {options: C => able(C) && has(C, 'snow') && cold(C) && fuel(C.T, C.m.h) < 2 && C.now - (C.m.xp.fireside?.[1] ?? -HELD) > 3 * DAY ? near(C).filter(x => tie(C, x) >= -1 || q(C.T, 'snowed')).sort((a, b) => tie(C, b) - tie(C, a) || (a < b ? -1 : 1)).slice(0, 2).map(x => ({id: root(C, 'snow'), x})) : [],
        quote: (C, o) => ({ok: true, p: 60, fx: {dream: 17, owe: 5, to: {[o.x]: 4}}, bad: {stand: -5}, rests: [], steps: [{do: 'fireside', ...out(C, C.T.mindHouse(o.x).at, 1130)}]})},
    step: (T, m, plan, s, H) => {
        const x = plan.o.x, n = rec(T).n, h = T.who(x).h; if (!H.present(T, x, m)) return {again: 1}; m.xp.fireside = [0, T.clock];
        if (fuel(T, h) >= 1 && says(T, x, m, H, -5) > 0) { T.add('v.land', `land:fuel.${h}`, -1, 'people'); return over(H, T, m, true, 'fireside', [`{X} had nothing to burn, and went and stood in {ys} doorway until {yhe} moved over. {Y} put on more ${n.fuel}, and did not look at how much was left.`, `{X} sat out the cold at {ys} fire, and mended whatever was within reach.`, `{X} went over to {ys} fire with a blanket, and by the end of the night there were two families round it and one of them was under the table.`], {x, deed: good(T, T.write(x), m.id, 'let {to} in to the fire')}, 8); }
        T.deed({k: 'slight', by: x, to: m.id, does: 'talked to {to} through a shut door in the snow', sore: 'the door in the snow'}, {knows: [x, m.id]});
        return over(H, T, m, false, 'cold door', [`{X} had nothing to burn, and knocked at {ys}. {Y} talked to {him} through the door, quite kindly, and the door stayed shut.`, `{X} knocked at {ys} in the cold. The lamp inside went out.`], {x}, 9);
    }},
    pile: {way: {options: C => able(C) && has(C, 'snow') && cold(C) && fuel(C.T, C.m.h) < 1 && fresh(C, 'pile', 'snow') ? near(C).filter(x => tie(C, x) <= 1 && fuel(C.T, C.T.who(x).h) >= 3).slice(0, 2).map(x => ({id: root(C, 'snow'), x})) : [],
        quote: (C, o) => ({ok: true, p: 60, fx: {dream: 26, wrong: 26, hurt: 5, to: {[o.x]: -6}}, bad: {stand: -14, wrong: 10}, rests: [], steps: [{do: 'pile', ...out(C, C.T.mindHouse(o.x).at, 60 + C.T.seedOf(C.id) % 90)}]})},
    step: (T, m, plan, s, H) => {
        const x = plan.o.x, h = T.who(x).h, n = rec(T).n, k = Math.min(3, fuel(T, h)); done(T, m, 'pile', 'snow'); if (k < 1) return H.finish(T, m, false, {}, 0);
        T.add('v.land', `land:fuel.${h}`, -k, 'people'); T.add('v.land', `land:fuel.${m.h}`, k, 'people'); const tracks = q(T, 'snow') > 12; m.xp[`did:${x}`] = [0, T.clock];
        T.deed({k: 'slight', by: m.id, to: x, does: `took ${n.fuel} off {of} pile in the night`, sore: `the ${n.fuel} that went in the night`}, {knows: tracks ? T.house(h).members : [], hidden: true});
        return over(H, T, m, true, 'pile', [tracks ? `{X} took ${n.fuel} off {ys} pile in the night. There was one set of tracks in the snow between the two doors, and it stopped snowing before they were covered.` : `{X} took ${n.fuel} off {ys} pile in the night, from the back, so that it still looked the same from the window.`, `{X} went out in the night to {ys} ${n.fuel}, and came down to breakfast in {his} shirtsleeves.`], {x}, 10);
    }},

    // ---- the well ----
    farwater: {way: {options: C => able(C) && has(C, 'well') && q(C.T, 'low') && thirsty(C) && !watered(C.T, C.m.h) && C.now - (C.m.xp.farwater?.[1] ?? -HELD) > 3 * DAY ? [{id: root(C, 'low')}] : [],
        quote: (C, o, K) => ({ok: true, p: 95, fx: {dream: 17, tired: 7, mins: 200}, bad: {}, rests: [], steps: [{do: 'farwater', ...K.next(C, 'field', 330, 900), mins: 240}]})},
    step: (T, m, plan, s, H) => { m.xp.farwater = [0, T.clock]; draws(T, m.h, 2); const n = rec(T).n; return over(H, T, m, true, 'farwater', [`{X} went to the far spring and back with a yoke, twice, to have enough water to work with, and nobody at the well asked {him} how it was.`, `{X} carried water from the far spring for ${n.shed}. It was an hour each way, and half of it went on {his} boots.`], {}, 6); }},
    nightwater: {way: {options: C => able(C) && has(C, 'well') && q(C.T, 'low') === 1 && rec(C.T).keeper && rec(C.T).keeper !== C.id && C.T.who(rec(C.T).keeper).h !== C.m.h && !watered(C.T, C.m.h) && (thirsty(C) || C.H.mouths > 2) && fresh(C, 'nightwater', 'low') && !q(C.T, 'locked') ? [{id: root(C, 'low'), x: rec(C.T).keeper}] : [],
        quote: (C, o) => ({ok: true, p: 60, fx: {dream: 19 + 2 * C.H.mouths, wrong: 16, hurt: 5, to: {[o.x]: -6}}, bad: {stand: -14, wrong: 8}, rests: [], steps: [{do: 'nightwater', ...out(C, 'lane', 90 + C.T.seedOf(C.id) % 90)}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'nightwater', 'low'); const x = plan.o.x, up = others(T, m).find(y => !T.asleep(T.mind(y))), heard = !up && T.draw('chain', m.id, T.clock) % 100 < 45;
        if (up || !heard) { draws(T, m.h, 4); T.add('v.land', 'land:well', -3, 'people'); }
        const seen = up ?? (heard ? x : null); if (seen) T.deed({k: 'slight', by: m.id, to: x, does: 'drew water in the dark, out of turn', sore: 'the water drawn out of turn'}, {knows: [x, seen]});
        return heard ? over(H, T, m, false, 'chain', ['{X} went to the well in the dark with a cloth wound round the chain. The bucket knocked anyway, and {y} came out in {yhis} shirt.', '{X} let the bucket down so slowly that {y} had time to dress, and come out, and wait.'], {x}, 9)
            : seen ? over(H, T, m, true, 'well seen', ['{X} went to the well in the dark and drew four buckets. {Y} was sitting there the whole time.'], {x: seen}, 9) : over(H, T, m, true, 'well unseen', ['Somebody drew four buckets in the night. In the morning there were wet stones all the way to {xs} door.', '{X} drew water in the dark, and wiped the stones after.'], {x}, 8);
    }},
    lockwell: {way: {options: C => able(C) && has(C, 'well') && q(C.T, 'low') && rec(C.T).keeper === C.id && !q(C.T, 'locked') && C.m.deeds.some(d => d.k === 'slight' && /out of turn/.test(d.does) && C.now - d.at < 5 * DAY) ? [{id: root(C, 'low')}] : [],
        quote: C => ({ok: true, p: 95, fx: {dream: 15, stand: -4, pride: 2}, bad: {}, rests: [], steps: [{do: 'lockwell', at: C.H.at, t: C.now + C.walk(C.H.at), mins: 40}]})},
    step: (T, m, plan, s, H) => { set(T, 'locked', 1); const x = m.deeds.findLast(d => d.k === 'slight' && /out of turn/.test(d.does))?.by; for (const y of T.people()) if (y !== m.id && T.who(y).h !== m.h && T.mindHouse(y).mouths && !T.mindHouse(y).beyond) H.learnDeed(T, T.write(y), {id: `d.lock.${T.clock}.${y}`, k: 'slight', by: m.id, to: y, does: 'put a lock on the well', sore: 'the lock on the well', at: T.clock, pl: 'lane', from: 'eyes', root: y, sure: 40}); return over(H, T, m, true, 'lockwell', [`{X} put a lock on the well and wore the key round {his} neck.${x ? ` ${cap(m.they[0])} did not say it was because of ${name(T, x)}, and did not need to.` : ''}`], {x}, 10); }},
    welldig: together('welldig', {row: 'well', turn: 'low', on: C => q(C.T, 'low') === 2 || q(C.T, 'low') && q(C.T, 'locked'), at: () => 'lane', mod: null, mins: 260, w: 9, fx: () => ({dream: 12, hurt: 7}),
        say: (n, w) => [`{X} was let down the well on a rope, being the smallest who would go, and ${w} hauled up what {he} dug. For most of it there was only {his} voice.`, `{X} went down the well, and ${w} hauled, and nobody told a joke all day.`], alone: n => [`{X} went down the well alone with a trowel and a candle, and came up again when the candle went out.`, `{X} dug at the bottom of the well alone, and climbed out each time to empty the bucket.`], sore: ['would not take a turn on the well rope', 'the digging at the well', 'at the well rope']}),

    // ---- wind ----
    roof: {way: {options: C => { const h = roofless(C.T); return able(C) && has(C, 'gale') && h && !q(C.T, 'blows') && fresh(C, 'roof', 'gale') ? h === C.m.h ? [{id: root(C, 'gale'), h, own: 1}] : near(C).includes(C.T.house(h).members[0]) && tie(C, C.T.house(h).members[0]) >= 1 ? [{id: root(C, 'gale'), h, x: C.T.house(h).members[0]}] : [] : []; },
        quote: (C, o, K) => ({ok: true, p: 92, fx: o.own ? {dream: 24, tired: 5} : {to: {[o.x]: 15}, stand: 5, tired: 6, wrong: -6}, bad: {tired: 5}, rests: [], steps: [{do: 'roof', ...K.next(C, C.T.house(o.h).at, 380, 900), mins: 230}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'roof', 'gale'); const {h, own, x} = plan.o, n = rec(T).n; if (roofless(T) !== h) return H.finish(T, m, false, {}, 0); set(T, 'roof', 0);
        const by = own ? others(T, m).filter(y => T.who(y).h !== m.h && T.mind(y).plan?.way === 'roof') : [];
        return own ? over(H, T, m, true, 'roof own', by.length ? [joined('{X} and @ got the roof back on.', by.map(y => name(T, y)))] : [`{X} got the roof back on alone, a piece at a time, talking to it.`, `{X} put {his} roof back alone. It had come down on ${n.field}, so at least {he} knew where it was.`], {with: by}, 7)
            : over(H, T, m, true, 'roof', ['{X} was up {ys} ladder with a mouthful of nails before {yhe} had finished walking round to see what was gone.', '{X} put {ys} roof back on, and tied it to the tree.', '{X} sat on {ys} roof until the wind dropped, there being nothing else heavy enough.'], {x, deed: good(T, m, x, 'put {of} roof back on')}, 9);
    }},
    glean: {way: {options: C => able(C) && has(C, 'gale') && q(C.T, 'wreck') > 0 && fresh(C, 'glean', 'wreck') ? [{id: root(C, 'wreck')}] : [],
        quote: C => ({ok: true, p: 70, fx: {goods: {wood: 3, cloth: 1}, dream: 14, mins: 60}, bad: {mins: 60}, rests: [], steps: [{do: 'glean', ...out(C, 'lane', 310 + C.T.seedOf(C.id) % 50)}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'glean', 'wreck'); const n = q(T, 'wreck'), L = T.edit('land'); if (n <= 0) { const x = L.gleaned; return !x || x === m.id ? H.finish(T, m, false, {}, 0) : H.finish(T, m, false, {x, deed: slight(T, T.write(x), m.id, 'had the shore cleared before {to} was awake', 'what was washed up'), say: line(T, 'late shore', ['{X} came down to the shore when there was nothing left on it but {ys} footprints.']) ?? undefined}, 6); }
        const take = Math.min(n, 6); set(T, 'wreck', n - take); T.make(`@${m.id}`, 'wood', Math.ceil(take / 2), 'washed up'); T.make(`@${m.id}`, 'cloth', Math.floor(take / 3), 'washed up'); L.gleaned = m.id;
        return over(H, T, m, true, 'glean', [`{X} was on the shore with a lantern before it was light, and had a stack above the tide line with {his} hat on top of it.`, `{X} brought two loads up from the shore, and a chair, and a box of left shoes.`, `{X} found a door on the shore, complete, with the key in it, and carried it home.`], {}, 7);
    }},

    // ---- the slope ----
    clear: together('clear', {row: 'slope', on: C => q(C.T, 'stones') > 0, at: () => 'lane', mod: null, mins: 230, count: 'moved', w: 8, fx: () => ({dream: 11, hurt: 5}),
        say: (n, w) => [`{X} and ${w} worked at the fall from both ends with bars, and stopped talking whenever a stone moved that nobody had touched.`, `{X} and ${w} shifted one of the big stones with a door for a sledge, and it took the door with it.`], alone: n => [`{X} moved stones off the path to ${n.spot} alone all day, listening.`, `{X} worked at the fall alone, starting with the small ones.`], sore: ['would not come and move stones', 'the stones on the path', 'under the slope'], after: (T, m, all) => set(T, 'stones', Math.max(0, q(T, 'stones') - Math.max(1, all.length)))}),
    overtop: {way: {options: C => able(C) && has(C, 'slope') && q(C.T, 'stones') > 0 && C.m.tr.bold >= 6 && (C.H.works ?? []).some(w => w.at === 'woods') && fresh(C, 'overtop', 'slope') ? [{id: root(C, 'slope')}] : [],
        quote: (C, o, K) => ({ok: true, p: 65, fx: {goods: {wood: 7}, pride: 8, dream: 6, hurt: 14}, bad: {hurt: 40, stand: -4}, rests: [], steps: [{do: 'overtop', ...K.next(C, 'lane', 400, 800), mins: 250}]})},
    step: (T, m, plan, s, H) => { done(T, m, 'overtop', 'slope'); const n = rec(T).n; if (T.draw('fall', m.id, T.clock) % 100 < 35) { m.hurt = 6 * DAY; T.deed({k: 'hurt', by: m.id}); return over(H, T, m, false, 'fell', [`{X} went over the top of the fall to get to ${n.spot}, which everybody had told {him} not to, and came back down it on {his} back with one boot.`, `{X} tried the fall and was carried home on a gate.`], {}, 9); } T.make(`@${m.id}`, 'wood', 6, 'fell'); return over(H, T, m, true, 'overtop', [`{X} went over the top of the fall to ${n.spot}, which everybody had told {him} not to, and came back with six ${n.rawMany}. ${cap(m.they[0])} ${m.they[0] === 'they' ? 'were' : 'was'} not thanked.`, `{X} was over the fall and back before anybody could tell {him} not to.`], {}, 8); }},

    // ---- boar, ewes, fish, strangers, rain on the crop ----
    drive: together('drive', {row: 'boar', on: C => q(C.T, 'boar') > 0, at: () => 'field', mod: 1290, mins: 300, w: 9, fx: () => ({dream: 10, hurt: 9}),
        say: (n, w) => [`{X} and ${w} sat up at ${n.field} with fires and every pan they had. The boar stood at the edge of the light for an hour and then went somewhere else.`, `{X} and ${w} kept fires going at ${n.field} until morning, and sang to stay awake, and it may have been the singing that did it.`], alone: n => [`{X} sat up at ${n.field} alone with one pan. The boar ate round {him}.`, `{X} sat up all night at ${n.field}, in a tree, with a pan.`], sore: ['lent a pan and stayed at home', 'the night of the boar', 'in the dark, banging a pan']}),
    hunt: {way: {options: C => able(C) && has(C, 'boar') && q(C.T, 'boar') > 0 && C.m.tr.bold >= 6 && fresh(C, 'hunt', 'boar') ? [{id: root(C, 'boar')}] : [],
        quote: (C, o) => ({ok: true, p: 50, fx: {goods: {bread: 4}, pride: 8, stand: 6, hurt: 18}, bad: {hurt: 40}, rests: [], steps: [{do: 'hunt', ...out(C, 'field', 320), mins: 200}]})},
    step: (T, m, plan, s, H) => {
        done(T, m, 'hunt', 'boar'); if (T.draw('tusk', m.id, T.clock) % 100 < 45) { if (T.draw('leg', m.id, T.clock) % 2) { m.hurt = 6 * DAY; T.deed({k: 'hurt', by: m.id}); return over(H, T, m, false, 'treed', ['{X} went out after the boar with a hayfork, and had to be fetched down out of a tree.'], {}, 8); } return over(H, T, m, false, 'hayfork', ['{X} went out after the boar with a hayfork and came back without the hayfork.'], {}, 7); }
        set(T, 'boar', 0); T.make(`@${m.id}`, 'bread', 3, 'hunted'); const fed = []; for (const x of T.people()) { const h = T.who(x).h; if (h !== m.h && T.house(h).mouths && !T.house(h).beyond && !fed.some(y => T.who(y).h === h)) { T.make(h, 'bread', 2, 'hunted'); good(T, m, x, 'sent {to} a piece of the boar'); fed.push(x); } }
        return over(H, T, m, true, 'boar', ['{X} came in at dawn dragging a boar by the back legs, and there was some of it in every house by night.', '{X} got the boar, a small one, and sent it round in slices.'], {}, 10);
    }},
    seek: {way: {options: C => able(C) && has(C, 'ewes') && q(C.T, 'strayed') > 0 && fresh(C, 'seek', 'strayed') && (C.m.tr.warm >= 6 || C.m.tr.craft >= 6 || (C.H.works ?? []).some(w => w.at === 'woods')) ? [{id: root(C, 'strayed')}] : [],
        quote: C => ({ok: true, p: 70, fx: {dream: 15, stand: 6, tired: 6, hurt: 5}, bad: {tired: 6}, rests: [], steps: [{do: 'seek', ...out(C, 'field', 1240), mins: 360}]})},
    step: (T, m, plan, s, H) => { done(T, m, 'seek', 'strayed'); if (!q(T, 'strayed')) return H.finish(T, m, false, {}, 0); if (T.draw('ewes', m.id, T.clock) % 100 < 60) { set(T, 'strayed', 0); return over(H, T, m, true, 'seek', ['{X} went up with a handbell and stood still for most of the night, and toward morning the ewes came to {him}, all eleven, as if {he} had been the one lost.', '{X} found the ewes standing in a ring with their backs to it, and walked them home by the wool of the first one.', '{X} found ten of the eleven, and then the eleventh, which had a lamb.'], {}, 8); } return over(H, T, m, false, 'no ewes', ['{X} was out all night calling the ewes, and came in with no voice and no ewes.', '{X} followed a bell until dawn, and it was on somebody’s goat.'], {}, 7); }},
    shoal: {way: {options: C => able(C) && has(C, 'nets') && q(C.T, 'shoal') > 0 && fresh(C, 'shoal', 'shoal') ? [{id: root(C, 'shoal')}] : [],
        quote: C => ({ok: true, p: 92, fx: {goods: {grain: 18}, dream: 18, tired: 4}, bad: {tired: 4}, rests: [], steps: [{do: 'shoal', at: 'lane', t: C.now + C.walk('lane'), mins: 180}]})},
    step: (T, m, plan, s, H) => { done(T, m, 'shoal', 'shoal'); const n = Math.min(20, q(T, 'shoal')); if (n <= 0) return H.finish(T, m, false, {}, 0); T.add('v.land', 'land:shoal', -n, 'people'); T.make(`@${m.id}`, 'grain', n, 'the shoal'); return over(H, T, m, true, 'shoal', ['{X} left the door open and the pot on, and went in up to {his} chest with a bedsheet.', `{X} brought up ${n} ${rec(T).n.rawfoodMany} in a cradle, there being nothing else left to put them in.`, '{X} filled two boats and then a hat.'], {}, 7); }},
    mendnets: together('mendnets', {row: 'nets', turn: 'torn', on: C => q(C.T, 'torn') > 0, at: () => 'lane', mod: null, mins: 220, count: 'sewn', w: 7, fx: () => ({dream: 11, pride: 3}),
        say: (n, w) => [`{X} and ${w} sat along the wall with ${n.field} over their knees and sewed until they could not see the holes.`, `{X} and ${w} sewed at the nets until it was too dark to see, and one of them sewed in their own sleeve.`], alone: n => [`{X} sat with ${n.field} over {his} knees all day, sewing one hole and finding the next.`, `{X} sewed alone at the nets until the thread ran out.`], sore: ['walked past the nets three times', 'the mending of the nets', 'over the nets'], after: (T, m, all) => set(T, 'torn', Math.max(0, q(T, 'torn') - all.length))}),
    lodge: {way: {options: C => able(C) && has(C, 'ferry') && q(C.T, 'strangers') > 0 && C.own('bread') >= 2 * C.H.mouths + 1 && fresh(C, 'lodge', 'moored') ? [{id: root(C, 'moored')}] : [],
        quote: C => ({ok: true, p: 85, fx: {goods: {coin: 34, bread: -2}, tired: 3, dream: 6}, bad: {}, rests: [], steps: [{do: 'lodge', at: 'lane', t: C.now + C.walk('lane')}]})},
    step: (T, m, plan, s, H) => { done(T, m, 'lodge', 'moored'); const n = Math.min(2, q(T, 'strangers')); if (n <= 0) return H.finish(T, m, false, {}, 0); T.add('v.land', 'land:strangers', -n, 'people'); T.use(m.h, 'bread', n, 'eaten'); T.make(m.h, 'coin', 17 * n, 'lodging'); return over(H, T, m, true, 'lodge', [`{X} took ${n > 1 ? 'two of the strangers' : 'one of the strangers'} home for ${17 * n} coins, and listened to them through the wall.`, `{X} gave ${n > 1 ? 'two strangers' : 'a stranger'} supper and the bed, for ${17 * n} coins, and slept in the chair with the coins in {his} shoe.`, `{X} put up ${n > 1 ? 'two strangers' : 'a stranger'} for the night, and by morning knew a good deal about their sister.`], {}, 7); }},
    bringin: together('bringin', {row: 'harvest', turn: 'signs', on: C => q(C.T, 'ripe') > 0, at: () => 'field', mod: null, mins: 150, w: 8, fx: C => ({dream: 14, goods: {grain: 10}}),
        say: (n, w) => [`{X} and ${w} went along ${n.field} as fast as they could cut, with the sky going yellow behind them.`, `{X} and ${w} carried what was cut off ${n.field} under coats, sheets and one tablecloth.`], alone: n => [`{X} cut ${n.field} alone, looking over {his} shoulder.`, `{X} ran up and down ${n.field} alone, and saved an armful.`], sore: ['sat indoors with the rain coming', 'the race with the rain', 'against the rain'],
        after: (T, m, all) => { const n = Math.min(8 * all.length, T.qty('field.crop', 'stock:grain')); T.add('field.crop', 'stock:grain', -n, 'reaped'); for (const x of all) give(T, x, Math.floor(n / all.length)); const left = n - all.length * Math.floor(n / all.length); if (left) give(T, m.id, left); }}),

    // ---- customs that are something to do ----
    turnstone: {way: {options: C => able(C) && rec(C.T)?.custom === 'stone' ? C.promises().filter(p => p.to === C.id && p.broken && p.kind === 'loan' && !C.T.mind(p.by)?.keeps?.startsWith?.('player') && C.now - (C.m.xp[`stone.${p.id}`]?.[1] ?? -HELD) >= HELD).slice(0, 1).map(p => ({id: p.id, x: p.by})) : [],
        quote: (C, o) => ({ok: true, p: 96, fx: {dream: 16, stand: 2}, bad: {}, rests: [], steps: [{do: 'turnstone', at: C.H.at, t: C.now + C.walk(C.H.at)}]})},
    step: (T, m, plan, s, H) => {
        const {x, id} = plan.o, pr = T.edit('promises'), p = pr.list.find(p => p.id === id); m.xp[`stone.${id}`] = [0, T.clock]; if (!p) return H.finish(T, m, false, {}, 0);
        if (H.tieOf(m, x).l + m.tr.warm - m.tr.thrift / 2 > 1) { pr.list = pr.list.filter(r => r !== p); T.deed({k: 'forgave', by: m.id, to: x}, {knows: [x]}); return H.finish(T, m, true, {x, say: line(T, 'stone off', ['{X} never said a word to {y} about what {yhe} owed. One morning {ys} stone was gone from the top of {his} wall, and that was that.', '{X} took {ys} stone down off the wall and used it to prop a door.']) ?? undefined}, 7); }
        T.deed({k: 'slight', by: m.id, to: x, does: 'turned {of} stone face down on the wall', sore: 'the stone turned over'}, {knows: T.people().filter(y => T.mindHouse(y).mouths)});
        return H.finish(T, m, true, {x, say: line(T, 'stone over', ['{X} never said a word to {y} about what {yhe} owed. {X} only turned {ys} stone over on top of the wall, where everybody goes past.', 'A stone was turned over on {xs} wall. It was {ys}.']) ?? undefined}, 9);
    }},
    workoff: {way: {options: C => able(C) && rec(C.T)?.custom === 'days' ? C.promises().filter(p => p.by === C.id && p.kind === 'loan' && p.due - C.now < 3 * DAY && C.T.mindHouse(p.to).mouths).slice(0, 1).map(p => ({id: p.id, x: p.to})) : [],
        quote: (C, o, K) => { const at = C.T.mindHouse(o.x).at; return {ok: true, p: 92, fx: {stand: 12, wrong: -22, to: {[o.x]: 7}, tired: 6}, bad: {mins: 30}, rests: [], steps: [{do: 'workoff', ...K.next(C, at, 390, 800), mins: 300}]}; }},
    step: (T, m, plan, s, H) => {
        const {x, id} = plan.o, pr = T.edit('promises'), p = pr.list.find(p => p.id === id); if (!p) return H.finish(T, m, false, {}, 0);
        const h = T.who(x).h, n = Math.min(26, T.qty('field.crop', 'stock:grain')); T.add('field.crop', 'stock:grain', -n, 'reaped'); T.add(`h.${h}`, 'stock:grain', n, 'reaped'); T.count(h, 'grain', n); pr.list = pr.list.filter(r => r !== p); good(T, m, x, 'worked off what {of} house was owed');
        return H.finish(T, m, true, {x, say: line(T, 'workoff', ['{X} owed {y}, and paid it the way it is paid there: in work, with {y} choosing the work.', '{X} worked a day for {y} against what was owed, and {y} filled in the notch on the doorpost with wax.']) ?? undefined}, 7);
    }},
};
const give = (T, x, n) => { if (n > 0) { T.add(`h.${T.who(x).h}`, 'stock:grain', n, 'reaped'); T.count(T.who(x).h, 'grain', n); } };
const fuel = (T, h) => q(T, `fuel.${h}`), cold = C => ['frost', 'snow'].includes(sky(C));
const tie = (C, x) => C.m.ties[x]?.l ?? 0, possess = s => /s$/.test(s) ? `${s}’` : `${s}’s`;
const SKIES = ['rain', 'mist', 'fair', 'heat', 'still', 'frost', 'snow', 'gale'], sky = C => SKIES[q(C.T, 'sky')];
// What the damp would ruin: what somebody makes, or the flour they are living on. Whoever has either wants the loft.
const spoils = C => makes(C) || C.own('stool') >= 1 || C.own('flour') + C.own('grain') >= 10;
const making = (T, h) => T.amt(h, 'stool') >= 1 || (T.house(h).works ?? []).some(w => w.id === rec(T).skill), stuff = (T, h) => making(T, h) ? rec(T).n.made : rec(T).n.mid, armful = (T, h) => making(T, h) ? rec(T).n.madeOne : `a sack of ${rec(T).n.mid}`;
const thirsty = C => makes(C) || (C.H.works ?? []).some(w => w.tool);
const roofless = T => { const i = q(T, 'roof'); return i ? T.record('land').houses[i - 1] : null; };

export const LAND_WAYS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.way]));
export const LAND_STEPS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.step]));
export {q as landNow, SKIES, inLoft, watered};
