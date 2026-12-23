// "Story list: Short rows": what an act takes, as one small tag per thing, so a long price wraps between tags and is never cut.
// The game's own wording stays in Details; here "1 Rank-one primeval essence, 1 Rank-one primeval essence" is "2 essence".
import {formatDuration} from '../number_format.js';
import {kitElement} from './kit.js';

const PLAIN = /^(\d[\d,.]*) (?:× )?(.+?)( to recipient)?$/, LENT = /^Entrust (\d[\d,.]*) × (.+) for this work$/;
// Things nobody counts, things that come in pairs, and the few plurals that do not end in s.
const MASS = /^(?:gu|merit|essence|stamina|mana|water|wax|wine|liquor|material|meat|bamboo|grass|housing|laminate|sand|salve|parchment|supplies|lees|glass|units)$/i, PAIR = /^(?:gloves|tongs)$/i, ODD = {tooth: 'teeth', leaf: 'leaves'}, ONE = {teeth: 'tooth', leaves: 'leaf'};
/** Pure: a count and a thing in one form everywhere, number first: "1 fang", "2 stones", "2 jars of spirit lees", "1 pair of gloves". */
export function counted(count, name) {
    const at = name.search(/ (?:of|for|with) /), lead = at < 0 ? name : name.slice(0, at), rest = at < 0 ? '' : name.slice(at), words = lead.split(' '), noun = words.pop(), few = noun.toLowerCase(), front = words.map(w => w + ' ').join('');
    const full = PAIR.test(noun) ? `${count === 1 ? 'pair' : 'pairs'} of ${front}${noun}` : front + (MASS.test(noun) ? noun : count === 1 ? ONE[few] || (/(?:ch|sh|ss|x)es$/i.test(noun) ? noun.slice(0, -2) : /[^aeiou]ies$/i.test(noun) ? noun.slice(0, -3) + 'y' : /[^su]s$/i.test(noun) ? noun.slice(0, -1) : noun)
        : ODD[few] || (/s$/i.test(noun) && !/(?:ss|us)$/i.test(noun) || ONE[few] ? noun : /(?:ch|sh|ss|us|x)$/i.test(noun) ? noun + 'es' : /[^aeiou]y$/i.test(noun) ? noun.slice(0, -1) + 'ies' : noun + 's'));
    return `${count} ${rest && !/['’]/.test(front) ? full[0].toLowerCase() + full.slice(1) : full}${rest}`;
}
/** Pure: one cost as the runtime words it, in parts, or the whole text when it has another shape. */
export function readCost(text) {
    const lent = String(text).match(LENT); if (lent) return {count: Number(lent[1].replace(/,/g, '')), name: lent[2], kind: 'lend'};
    const m = String(text).match(PLAIN); return m ? {count: Number(m[1].replace(/,/g, '')), name: m[2], kind: m[3] ? 'give' : 'use'} : {count: null, name: String(text), kind: 'use'};
}
/** Pure: the shortest name for each thing that no other thing in the same list could also mean. */
export function shortNames(costs) {
    const names = [...new Set(costs.map(readCost).filter(c => c.count !== null).map(c => c.name))], out = new Map();
    const tail = (name, n) => { const plain = name.split(/ · | \(/)[0], words = plain.split(' '); return / (?:of|for|with) /.test(plain) ? plain : words.slice(-n).join(' '); };
    for (const name of names) { let n = 1, short = tail(name, n); while (n < 8 && names.some(other => other !== name && tail(other, n).toLowerCase() === short.toLowerCase())) short = tail(name, ++n); out.set(name, names.some(other => other !== name && tail(other, n) === short) ? name : short); }
    return out;
}
/** Pure: the tags of one act. The same thing asked for twice is one tag with the sum. Time comes first unless the act's name already says it. */
export function costTags({label = '', duration = 0, costs = []}, names = shortNames(costs)) {
    const sum = new Map(); for (const text of costs) { const c = readCost(text), key = c.kind + c.name, had = sum.get(key); if (had && c.count !== null) had.count += c.count; else sum.set(key, {...c}); }
    const time = duration > 0 ? formatDuration(duration) : ''; return [...(time && !label.includes(time) && !label.includes(`${duration} min`) ? [{text: time, full: `Takes ${time}`, kind: 'time'}] : []),
        ...[...sum.values()].map(({count, name, kind}) => { const verb = {lend: 'lend '}[kind] || '', n = count === null ? '' : `${count} `, short = names.get(name) || name; return {text: verb + (count === null ? short : counted(count, short)), full: `${{lend: 'Lent for this work: ', give: 'Given away: '}[kind] || 'Uses '}${n}${name}`, kind}; })];
}
/** Write one row's tags. Acts that share a name also keep the line that tells them apart. */
export function costChips(row, action, shared, names) {
    const tags = costTags(action, names), says = shared ? action.description || '' : '', key = JSON.stringify([says, tags]); if (row.chips === key) return; row.chips = key;
    const make = (tag, text, name) => { const n = kitElement(tag); n.textContent = text; n.className = name; return n; };
    row.quote.replaceChildren(...(says ? [make('span', says, 'cost-says')] : []), ...tags.flatMap((t, i) => { const n = make('span', t.text, 'cost-tag'); n.title = t.full; n.dataset.cost = t.kind; return i === tags.findIndex(x => !['time', 'lend'].includes(x.kind)) ? [make('span', 'costs', 'cost-lead'), n] : [n]; }));
}
