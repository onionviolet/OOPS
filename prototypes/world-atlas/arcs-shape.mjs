/** Where things sit on the line of chapters, and what the whole-book view shows before anyone asks. No page, no clock. */
import {chapterOf, paragraphOf} from './trail-dom.mjs';

/** Later in a chapter is further right. The chapter's length is not known here and must not be, so the step within it only leans. */
export const spot = at => chapterOf(at) - 1 + paragraphOf(at) / (paragraphOf(at) + 80);
export const misleads = hint => hint.kind === 'misdirection';
export const reach = (hint, event) => chapterOf(event.at) - chapterOf(hint.at);

/** One curve per event at rest: the sign that waited longest. A misleading one only when there is nothing else. */
export const farthest = event => event.hints.find(hint => !misleads(hint)) ?? event.hints[0];

/** The sign ids the lore page uses: the place, with -2, -3 for more at the same place. */
export const signIds = hints => hints.map((hint, index) => {
    const twin = hints.slice(0, index).filter(other => other.at === hint.at).length;
    return hint.at + (twin ? '-' + (twin + 1) : '');
});

export const followed = (events, who) => who ? events.filter(event => event.roles.some(role => role.who === who)) : events;

/** What to open on: the turning point whose first sign came longest before it. */
export function longestWait(events) {
    let best = null;
    for (const event of events) {
        const hint = farthest(event);
        if (hint && (!best || reach(hint, event) > reach(farthest(best), best))) best = event;
    }
    return best ?? events.at(-1) ?? null;
}

/** Half an ellipse. True signs go over the line, misleading ones under it. */
export function curve(from, to, {width, base, over, under}, below) {
    const half = Math.max(1, (to - from) / 2), share = Math.pow(Math.min(1, half * 2 / width), .75);
    return {cx: from + half, rx: half, ry: Math.max(5, (below ? under : over) * share), base, below};
}
export const curvePath = ({cx, rx, ry, base, below}) => `M${(cx + rx).toFixed(1)} ${base}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 ${below ? 1 : 0} ${(cx - rx).toFixed(1)} ${base}`;

/** Roughly how many pixels a point is from a curve. Good enough to choose between neighbours. */
export function away({cx, rx, ry, base, below}, x, y) {
    const up = below ? y - base : base - y;
    if (up < -3) return Infinity;
    const a = (x - cx) / rx, b = up / ry, slope = 2 * Math.hypot(a / rx, b / ry);
    return slope ? Math.abs(a * a + b * b - 1) / slope : Infinity;
}

/** Labels that would touch are dropped, the first ones given win. */
export function room(labels, gap = 8) {
    const kept = [];
    for (const label of labels) if (kept.every(other => Math.abs(other.x - label.x) >= (other.w + label.w) / 2 + gap)) kept.push(label);
    return kept;
}
