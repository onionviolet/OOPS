// The link is editorial. The same name, chapter or world never creates one.
// Verify both directions against the book in hand and the actual prepared start.
import {paragraphList, resolveIdea} from './idea-map.mjs';
import {latestChapter, parseAt, compareAt} from '../../scripts/atlas/second_reading/view.mjs';

export function trialChoices(lore, seen, {map, base, pack, choices, built, ready}) {
    if (!pack || !pack.edition || pack.edition !== lore.edition || pack.key !== lore.book) return [];
    const result = [];
    for (const trip of lore.trips || []) {
        const {turn, sign, idea, place, rule, question} = trip;
        const events = seen.events.filter(e => e.at === turn);
        const hints = events.length === 1 && events[0].hints.filter(h => h.at === sign);
        if (!hints || hints.length !== 1 || hints[0].sure !== 'clear' || hints[0].kind === 'misdirection' ||
            compareAt(sign, turn) >= 0 || !pack.index.has(turn) || !pack.index.has(sign) ||
            !rule || !question || latestChapter(trip) > seen.limit) continue;
        const row = map?.ideas.find(x => x.id === idea), edition = map?.editions?.[row?.edition];
        if (!row || !edition || !lore.volume || edition.book !== lore.volume ||
            !(edition.key === lore.book || edition.key + edition.book === lore.book)) continue;
        const source = Object.entries(row.at).flatMap(([ch, ranges]) => paragraphList(ranges).map(n => 'c' + ch + 'p' + n));
        if (!source.includes(sign) || !source.includes(turn) || source.some(at => !parseAt(at) || parseAt(at).chapter > seen.limit)) continue;
        const match = resolveIdea(map, idea, base);
        if (match?.status !== 'matched' || !match.passage.every(group => group.paragraphs.every(p =>
            p.text === pack.paras[pack.index.get('c' + group.chapter + 'p' + p.n)]?.text))) continue;
        // Only the first place for an idea has a prepared life.
        const choice = choices.find(c => c.idea === idea);
        if (!place || choice?.place !== place || !built.has(idea) || !ready(idea)) continue;
        result.push({event: events[0].id, sign, idea, place, title: choice.title || match.name, rule, question});
    }
    return result;
}
