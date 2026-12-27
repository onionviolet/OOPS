// The land, part four: how a thing is asked, paid, refused or forgiven here. One custom to a place, grown out of what its
// ground did to people. A custom is a bend in a quote or an answer, never an order: it closes a way, prices it differently
// or tips somebody who would have said no. It is only told when it changed what happened.
const DAY = 1440, ASKS = ['borrow', 'beg', 'hire', 'pool'], UNKIND = ['undercut', 'slander', 'steal', 'raid', 'press', 'waylay', 'shiftloft'];
export const CUSTOMS = Object.freeze({
    truce: {suits: l => l.sky === 'windy' ? 9 : l.sky === 'cold' ? 3 : 0, line: 'No quarrel holds while the wind is up. It can be picked up again after.', sight: 'There is a nail by each door with nothing on it. “For grudges,” somebody says. “In a wind.”'},
    empty: {suits: l => l.sky === 'cold' ? 9 : l.short === 'fuel' ? 6 : 0, line: 'Nobody comes to a door empty-handed, and least of all to ask.', sight: 'There is a basket by each door with one thing in it, and the things do not match.'},
    once: {suits: l => l.sky === 'dry' ? 9 : l.short === 'water' ? 6 : l.short === 'food' ? 5 : 0, line: 'A thing is asked for once. So nobody says no quickly.', sight: 'Somebody asks somebody for something, and then neither of them speaks for so long that you look away.'},
    stone: {suits: l => l.sky === 'wet' || l.water === 'marsh' ? 9 : 0, line: 'What is owed is never spoken of. The lender puts a stone on the wall.', sight: 'There are stones along the tops of the walls, set down one at a time, and some of them have been turned over.'},
    days: {suits: l => l.short === 'coin' ? 10 : 2, line: 'What is owed is paid in days of work, and the lender picks the work.', sight: 'By each door there are notches cut in the post, in twos and threes, and some of them have been filled with wax.'},
});
const q = (T, k) => T.view.has('v.land', `land:${k}`) ? T.qty('v.land', `land:${k}`) : 0;
/** The land is against everybody at once. */
export const trouble = T => q(T, 'blows') || q(T, 'over') || q(T, 'snowed') || q(T, 'damp') >= 4 || q(T, 'low') > 1;
const custom = T => T.view.holder?.('v.land') ? T.record('land')?.custom : null;
const no = reason => ({ok: false, no: reason, rests: []});
// Each kind of telling is used twice a month at most, however often the custom is kept.
const tell = (T, by, row, say, x = null) => { const L = T.edit('land'), u = (L.told ??= {})[row] ?? []; if (u.length && T.clock - u.at(-1) < 9 * DAY || u.length > 1 && T.clock - u[0] < 34 * DAY) return; L.told[row] = [...u, T.clock].slice(-2); T.log({k: 'land', by, x, say}, 7); };

/** The rule about magic, on somebody who knows how and is about to. What they leave undone because of it is there to be told. */
function ruled(C, o, was) {
    const {T, m} = C; if (!T.view.holder?.('v.land')) return was; const rule = T.record('land').craft ?? {}, lately = C.now - (m.xp.craft?.[1] ?? -9 * DAY) < 5 * DAY;
    const by = T.at(C.here).filter(x => x !== C.id && x !== o.it && !T.asleep(T.mind(x))), me = T.who(C.id).name, it = o.use === 'leg' ? o.it === C.id ? `${m.they[2]} own hurt` : `what was wrong with ${T.who(o.it).name}` : o.use === 'mend' ? 'the wear' : 'the damp';
    if (rule.never === o.use) { tell(T, C.id, 'rule', `${me} could have drawn ${it} out with two hands and a breath, and left it alone, because that is not done there.`); return no('it is not done here'); }
    if (rule.seen && !by.length) { tell(T, C.id, 'rule', `${me} knew how to draw ${it} out and there was nobody by to hear it said, so ${me} waited.`); return no('nobody was there to see it done'); }
    if (rule.alone && by.length) { tell(T, C.id, 'rule', `${me} knew how to draw ${it} out, and would not begin while ${T.who(by[0]).name} was in the room.`); return no('there was somebody there who might speak'); }
    return o.use !== 'larder' ? was : lately ? no('it had only just been done') : q(T, 'damp') >= 2 ? {...was, fx: {...was.fx, dream: (was.fx.dream ?? 0) + 10}} : was;      // it is food, and it is going
}

export const MANNERS = Object.freeze({
    quote(C, o, was) {
        const {T, m} = C, kind = custom(T);
        if (o.way === 'craft') return ruled(C, o, was);
        if (!kind) return was;
        if (kind === 'truce' && UNKIND.includes(o.way) && trouble(T)) return no('nothing is held against anybody while it blows');
        if (kind === 'stone' && o.way === 'press') return no('it is not spoken of');
        if (kind === 'days' && o.way === 'repay' && T.record('promises').list.find(p => p.id === o.id)?.kind === 'loan') return no('it is paid in days');
        if (!ASKS.includes(o.way) || !o.x || T.mindHouse(o.x).player) return was;
        if (kind === 'once' && Object.entries(m.xp).some(([k, r]) => k === `ask:${o.x}` && r[2] && C.now - r[1] < 12 * DAY)) return no('it had been asked for once already');
        if (kind === 'empty') {
            const g = ['wood', 'stool', 'cloth'].find(g => C.own(g) >= 1); if (!g) return no('there was nothing to take along');
            return {...was, fx: {...was.fx, goods: {...was.fx.goods, [g]: (was.fx.goods?.[g] ?? 0) - 1}}, steps: was.steps.flatMap((s, i) => i ? [s] : [{do: 'bring', who: o.x, g, at: s.at, t: s.t}, s])};
        }
        return was;
    },
    /** One more reason, [name, weight], for somebody who has been asked. `w` is where they stood without it. */
    answer(C, ask, w) {
        const {T, m} = C, kind = custom(T); if (!kind || !ASKS.includes(ask.kind)) return null;
        const tie = m.ties[ask.by]?.l ?? 0, holds = !ask.g || T.amt(m.h, ask.g) >= ask.n, him = T.mind(ask.by).they, them = T.who(ask.by).name, me = T.who(C.id).name, flips = n => holds && w.v <= 0 && w.v + n > 0;
        if (kind === 'once') { if (flips(16)) tell(T, C.id, 'once', `${them} asked ${me} for something ${m.they[0]} could not spare. A thing is only asked for once there, so ${me} thought about it for as long as it took to sweep the floor, and gave it.`, ask.by); return ['custom', 16]; }
        if (kind === 'empty') { if (flips(9)) tell(T, C.id, 'empty', `${me} had been going to say no, and then saw what ${them} had carried through the snow to ask with.`.replace('through the snow ', q(T, 'snowed') ? 'through the snow ' : ''), ask.by); return ['custom', 9]; }
        if (kind === 'truce' && tie < 0 && trouble(T)) { const n = -3 * tie + 6; if (flips(n)) tell(T, C.id, 'truce', `${me} and ${them} had not had a civil word in a long time. But nothing is held against anybody while it blows, so ${me} let ${him[1]} in, and gave ${him[1]} what ${him[0]} came for.`, ask.by); return ['custom', n]; }
        return null;
    },
    /** The same for the land's own favours, where only a yes or a no is wanted. */
    soft(T, x, m) { const kind = custom(T), l = T.mind(x).ties[m.id]?.l ?? 0; return kind === 'once' ? 7 : kind === 'truce' && l < 0 && trouble(T) ? 6 - 4 * l : 0; },
});
export const MANNER_STEPS = Object.freeze({
    bring(T, m, plan, s, H) {
        const x = s.who, L = T.record('land'); if (!H.present(T, x, m)) return {again: 1};
        if (T.move(m.h, T.who(x).h, s.g, 1, 'brought along')) tell(T, m.id, 'bring', `${T.who(m.id).name} took ${s.g === 'wood' ? L.n.rawOne : s.g === 'stool' ? L.n.madeOne : L.n.comfortOne} along when ${m.they[0]} went to ask ${T.who(x).name}, since nobody goes to a door there with empty hands.`, x);
        return 'next';
    },
});
/** The custom this ground would have taught people. */
export const customFor = (land, draw) => Object.entries(CUSTOMS).map(([id, c]) => ({id, v: c.suits(land)})).filter(c => c.v > 0).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1))[0]?.id ?? Object.keys(CUSTOMS)[draw % 5];
