/** What the book has shown of one person's mind by a given moment. No page, no clock, nothing guessed.
 *  A moment is a place: 'c17p27', or 'c17' for the end of that chapter.
 *  `knewAt` is where the book shows them knowing it, which is not always when they learned it, so nothing here says "found out". */
import {chapterOf, paragraphOf} from './trail-dom.mjs';

export function readMoment(value) {
    const found = /^c?([1-9]\d{0,5})(?:p(\d{1,6}))?$/.exec(value ?? '');
    return found ? {chapter: Number(found[1]), paragraph: found[2] === undefined ? Infinity : Number(found[2])} : null;
}
export const writeMoment = ({chapter, paragraph}) => 'c' + chapter + (paragraph === Infinity ? '' : 'p' + paragraph);
export const momentOf = at => ({chapter: chapterOf(at), paragraph: paragraphOf(at)});
export const order = (a, b) => a.chapter - b.chapter || (a.paragraph === b.paragraph ? 0 : a.paragraph - b.paragraph);
/** Has the book reached this place by then? */
export const past = (at, then) => order(momentOf(at), then) <= 0;

/** 'shown' (with or without a place), 'later' (the book shows it further on) or 'silent' (it never says when, and it is too early). */
export function mind(role, event, then) {
    if (!role.knew) return {state: 'silent'};
    if (role.knewAt) return past(role.knewAt, then) ? {state: 'shown', text: role.knew, since: role.knewAt} : {state: 'later', from: role.knewAt};
    return past(event.at, then) ? {state: 'shown', text: role.knew, since: ''} : {state: 'silent'};
}
/** What they did not see, once the book has shown both their side and the truth of it. Without a place of its own it waits for the end. */
export const missed = (role, event, then) => role.gap && mind(role, event, then).state === 'shown'
    && (role.gapAt?.length ? role.gapAt : [event.at]).every(at => past(at, then)) ? role.gap : '';
/** One line covers everything they did, so it waits for the last of it. */
export const deed = (role, event, then) => role.did && [...role.at, ...(role.at.length ? [] : [event.at])].every(at => past(at, then)) ? role.did : '';

export const partIn = (event, who) => event?.roles.find(role => role.who === who);
export const matters = (events, who) => events.filter(event => partIn(event, who));

/** From the first the book shows of them in it, to when it comes to a head. */
function span(event, who) {
    const role = partIn(event, who), places = [event.at, role.knewAt, ...role.at].filter(Boolean).map(momentOf).sort(order);
    return {from: places[0], to: momentOf(event.at)};
}
const under = (event, who, then) => { const {from, to} = span(event, who); return order(from, then) <= 0 && order(then, {...to, paragraph: Infinity}) <= 0; };

/** Which turning point to look at: the one already open while it lasts, else the next to come to a head, else the last one past. */
export function matterAt(events, who, then, current) {
    const mine = matters(events, who);
    if (current && mine.includes(current) && under(current, who, then)) return current;
    return mine.find(event => under(event, who, then)) ?? mine.findLast(event => past(event.at, then)) ?? mine[0] ?? null;
}
/** Other things already on their mind that have not come to a head. */
export const alsoOnMind = (events, who, then, current) => matters(events, who)
    .filter(event => event !== current && partIn(event, who).knewAt && past(partIn(event, who).knewAt, then) && !past(event.at, then));

/** What was so by then: the signs passed, read knowing the end. */
export const signsBy = (event, then) => event.hints.filter(hint => past(hint.at, then));

/** Places where this person's page changes. */
export function changes(events, who) {
    const places = new Set();
    for (const event of matters(events, who)) {
        const role = partIn(event, who);
        places.add(event.at);
        if (role.knewAt) places.add(role.knewAt);
        for (const at of role.gap ? role.gapAt ?? [] : []) places.add(at);
    }
    return [...places].map(momentOf).sort(order);
}

/** Chapters across the page. A turning point that fills only a corner of a long book gets most of the width,
 *  and the chapters before and after it are squeezed, never cut, so the moment can still go anywhere. */
export function lens(event, limit) {
    const place = at => chapterOf(at) - 1 + paragraphOf(at) / (paragraphOf(at) + 80);
    const places = [event.at, ...event.hints.map(hint => hint.at), ...event.roles.map(role => role.knewAt).filter(Boolean)].map(place);
    const low = Math.min(...places), high = Math.max(...places), air = Math.max(1, (high - low) * .06);
    const from = Math.max(0, low - air), to = Math.min(limit, high + air), rest = limit - (to - from), wide = .78;
    if ((to - from) / limit >= .6 || rest <= 0) return {squeezed: false, from: 0, to: limit, x: value => value / limit, value: x => x * limit};
    const left = (1 - wide) * from / rest, stops = [[0, 0], [from, left], [to, left + wide], [limit, 1]];
    const run = (at, a, b) => {
        const index = Math.max(1, stops.findIndex((stop, i) => i && at <= stop[a] && stop[a] > stops[i - 1][a])), [low, high] = [stops[index - 1], stops[index]];
        return at >= stops[3][a] ? stops[3][b] : low[b] + (at - low[a]) / (high[a] - low[a]) * (high[b] - low[b]);
    };
    return {squeezed: true, from, to, x: value => run(value, 0, 1), value: x => run(x, 1, 0)};
}

/** Someone who took the wrong thing for true, at the moment it came to a head. */
export function opening(events) {
    const score = event => event.roles.filter(role => role.knewAt).length + Math.min(3, event.hints.length);
    const best = [...events].filter(event => event.roles.length).sort((a, b) => score(b) - score(a))[0];
    if (!best) return null;
    const led = best.roles.filter(role => ['unwitting', 'target'].includes(role.role) && role.knewAt && past(role.knewAt, momentOf(best.at)));
    return {event: best, who: (led[0] ?? best.roles[0]).who, then: {...momentOf(best.at), paragraph: Infinity}};
}
