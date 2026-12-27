// What a person hears from a group, answered with their own mind. This is the people side of groups: four small
// reactors that belong in people.js once its owner takes them (REQUESTS.md, "From groups"). Until then the host wraps
// the people pack in `withGroups`. Nothing here decides for a group and nothing in groups.js reads a mind: a group asks,
// the person weighs it on the same scale as everything else they do, and the answer goes back as an effect.
import {KINDS} from './vocabulary.js';
import {Turn, drop, make} from './people.js';
import {WAYS, quoteWay, reader, usefulJob, worth} from './plans.js';

export const GROUP = Object.freeze({ask: 'group.ask', answer: 'group.answer', sworn: 'group.sworn', duty: 'group.duty'});
const inside = view => ({...view, reach: from => Object.fromEntries(view.within(from, {kinds: ['path']}).map(r => [r.place, r.cost]))});
const isPerson = h => h.tags.includes('v.person');
const clamp = (n, a, b) => n < a ? a : n > b ? b : n;

const REACTORS = [{
    // Would you? Weighed on what this person has, wants and thinks of the others. `or` is what happens if they say no.
    id: 'asked', on: [GROUP.ask], appliesTo: isPerson,
    react(view, id, {detail: a}) {
        if (a.to !== id) return [];
        const T = new Turn(inside(view)), m = T.mind(id);
        if (T.asleep(m) || m.keeps === 'player') return [];
        const C = reader(T, id), is = worth(C, a.fx), not = a.or ? worth(C, a.or) : {v: 0, terms: []}, gap = new Map(is.terms.map(t => [`${t[0]} ${t[2] ?? ''}`, [...t]]));
        for (const t of not.terms) { const k = `${t[0]} ${t[2] ?? ''}`, row = gap.get(k) ?? [t[0], 0, ...t.slice(2)]; row[1] -= t[1]; gap.set(k, row); }
        const terms = [...gap.values()].filter(t => t[1]).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
        T.publish(GROUP.answer, T.placeOf(id), id, {ask: a.id, who: id, v: is.v - not.v, whole: is.v, days: C.days(), pro: terms.find(t => t[1] > 0) ?? null, con: terms.findLast(t => t[1] < 0) ?? null});
        return T.ops();
    },
}, {
    // Goods a house put in or was handed, in front of its people: they know their own count, so nothing is "missing".
    id: 'handed', on: [KINDS.goods_moved], appliesTo: h => h.tags.includes('v.house'),
    react(view, id, {detail: d}) {
        if (id !== `h.${d.h}`) return [];
        const H = view.state(id); H.count[d.g] = (H.count[d.g] ?? 0) + d.n;
        return [{op: 'state', holder: id, value: H}];
    },
}, {
    // What a member carries away from it: a feeling about somebody, with the reason, or a trade they were taught.
    id: 'sworn', on: [GROUP.sworn], appliesTo: isPerson,
    react(view, id, {detail: d}) {
        if (d.to !== id) return [];
        const T = new Turn(inside(view)), m = T.write(id);
        if (d.of && d.of !== id) { const old = m.ties[d.of] ?? {l: 0, t: 2, why: null}; m.ties[d.of] = {l: clamp(old.l + d.l, -10, 10), t: clamp(old.t + (d.t ?? 0), 0, 10), why: Math.abs(d.l) >= 2 ? d.why : old.why ?? d.why}; }
        if (d.price) { const H = T.editHouse(m.h); if (H.sells?.[d.price.g] !== undefined) { H.sells[d.price.g] = d.price.c; H.moved = T.clock; } }
        if (d.work) { const H = T.house(m.h); if (!(H.works ?? []).some(w => w.id === d.work.id)) (T.editHouse(m.h).works ??= []).push(d.work); }
        return T.ops();
    },
}, {
    // Something they said they would do: come at the hour, sit up at a door, give a neighbor a day's work, or see who would go along to a larder.
    // It is their own plan from here. Hunger, a better idea or a bad leg can still win, and then they do not turn up.
    id: 'duty', on: [GROUP.duty], appliesTo: isPerson,
    react(view, id, {detail: d}) {
        if (d.to !== id) return [];
        const T = new Turn(inside(view)), m = T.mind(id);
        // A word given outweighs an errand not yet begun, unless it matters more to them than the word does.
        const at = m.plan?.way === 'meet' && d.way !== 'meet', p = at ? null : m.plan, errand = p && p.i === 0 && p.score < 14 && !p.pledge && !p.held && !p.up && !p.loaded && !p.door;
        if (m.keeps === 'player' || p && !errand || m.go || T.asleep(m) || m.hurt && d.way !== 'meet' || m.busy && m.busy.end > d.t) return [];
        if (at) T.write(id).plan = null;                    // they are standing at the meeting that asked it of them
        if (errand) drop(T, T.write(id), {k: 'rival', way: d.way});
        if (d.way === 'raid') {
            const C = reader(T, id), top = WAYS.raid.options(C).map(o => ({way: 'raid', ...o, with: d.with.filter(x => T.who(x).h !== o.h && T.who(x).h !== m.h)})).filter(o => o.with.length && !d.not.includes(o.h)).map(o => quoteWay(C, o)).filter(q => q.ok).sort((a, b) => b.score - a.score)[0];
            if (!top || top.score < 3) return [];
            make(T, T.write(id), C, top, []);
        } else {
            const plan = `n${T.edit('annals').next++}`;
            T.write(id).plan = {id: plan, way: d.way, o: {way: d.way, ...(d.h ? {h: d.h} : {}), ...(d.x ? {x: d.x, g: 'bread', n: 0} : {})}, score: 14, rests: [], th: plan, i: 0, ...(d.way === 'meet' ? {up: 1} : {}),
                steps: [{do: d.way === 'meet' ? 'follow' : d.way, at: d.way === 'toil' ? usefulJob(reader(T, d.x))?.at ?? d.at : d.at, t: d.t, ...(d.way === 'toil' ? {mins: 200} : d.mins ? {mins: d.mins} : {})}]};
            T.publish(KINDS.planned, T.placeOf(id), id, {id: plan, way: d.way, want: 'word given', with: [], at: d.h ?? null});
        }
        T.wake(id, T.clock + 1);
        return T.ops();
    },
}];

/** The people pack with ears for groups. The pack id, laws and saves are unchanged. */
export function withGroups(people) {
    const add = (a = [], b) => [...a, ...b.filter(x => !a.includes(x))];
    return {...people, publishes: add(people.publishes, [GROUP.answer, KINDS.planned]), hears: add(people.hears, [GROUP.ask, GROUP.sworn, GROUP.duty, KINDS.goods_moved]), reactors: [...people.reactors, ...REACTORS]};
}
