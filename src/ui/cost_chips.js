// "Story list: Short rows": what an act takes, as one small tag per thing, so a long price wraps between tags and is never cut.
// The rows come from job_takes.js, one per thing and kept apart by what the thing is, so two things that share a name are never added up.
import {formatDuration} from '../number_format.js';
import {kitElement} from './kit.js';

// Things nobody counts, things that come in pairs, and the few plurals that do not end in s.
const MASS = /^(?:gu|merit|essence|stamina|mana|water|wax|wine|liquor|material|meat|bread|ore|bamboo|grass|housing|laminate|sand|salve|parchment|supplies|lees|glass|units|health|heat|homework)$/i, PAIR = /^(?:gloves|tongs)$/i, ODD = {tooth: 'teeth', leaf: 'leaves', loaf: 'loaves'}, ONE = {teeth: 'tooth', leaves: 'leaf', loaves: 'loaf'}, PROPER = /^History of Magic/;
/** Pure: a count and a thing in one form everywhere, number first: "1 fang", "2 stones", "2 jars of spirit lees", "1 pair of gloves". */
export function counted(count, name) {
    const at = name.search(/ (?:of|for|with) /), lead = at < 0 ? name : name.slice(0, at), rest = at < 0 ? '' : name.slice(at), words = lead.split(' '), noun = words.pop(), few = noun.toLowerCase(), front = words.map(w => w + ' ').join('');
    const full = PAIR.test(noun) ? `${count === 1 ? 'pair' : 'pairs'} of ${front}${noun}` : front + (MASS.test(noun) ? noun : count === 1 ? ONE[few] || (/(?:ch|sh|ss|x)es$/i.test(noun) ? noun.slice(0, -2) : /[^aeiou]ies$/i.test(noun) ? noun.slice(0, -3) + 'y' : /[^su]s$/i.test(noun) ? noun.slice(0, -1) : noun)
        : ODD[few] || (/s$/i.test(noun) && !/(?:ss|us)$/i.test(noun) || ONE[few] ? noun : /(?:ch|sh|ss|us|x)$/i.test(noun) ? noun + 'es' : /[^aeiou]y$/i.test(noun) ? noun.slice(0, -1) + 'ies' : noun + 's'));
    return `${count} ${(rest ? !/['’]/.test(front) && !PROPER.test(name) : /^[A-Z][a-z]+$/.test(name) && name !== 'Gu') ? full[0].toLowerCase() + full.slice(1) : full}${rest}`;
}
/** Pure: the shortest name for each thing that no other thing in the same list could also mean. Takes labels, gives label → short name. */
export function shortNames(labels) {
    const names = [...new Set(labels)], out = new Map();
    const tail = (name, n) => { const plain = name.split(/ · | \(/)[0], words = plain.split(' '); return / (?:of|for|with) /.test(plain) ? plain : words.slice(-n).join(' '); };
    for (const name of names) { let n = 1, short = tail(name, n); while (n < 8 && names.some(other => other !== name && tail(other, n).toLowerCase() === short.toLowerCase())) short = tail(name, ++n); out.set(name, names.some(other => other !== name && tail(other, n) === short) ? name : short); }
    return out;
}
const INFLECTED = ['resource', 'store'], often = m => m === 1440 ? 'a day' : m % 1440 ? `every ${formatDuration(m)}` : `every ${m / 1440} days`;
const amountOf = (t, names) => t.kind === 'wound' ? t.label : INFLECTED.includes(t.kind) ? `${t.amount} ${t.label}` : t.kind === 'energy' || t.kind === 'vital' ? `${t.amount} ${names.get(t.label) || t.label}` : counted(t.amount, t.kind === 'coins' ? 'coin' : names.get(t.label) || t.label);
// An act's own name often ends with its price ("· 5 min, 2 essence"). Pay it promises ("receive 1 stone") is not a price.
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const stem = word => word.toLowerCase().replace(/((?:ch|sh|x|ss))es$|s$/, '$1');
const said = (label, t, names) => t.amount > 0 && t.kind !== 'wound' && label.split(/ · |: /).slice(1).join(' · ').split(/,| · /).some(part => { const m = part.trim().match(/^(\S+) (.+)$/); return m && (Number(m[1]) || WORDS.indexOf(m[1])) === t.amount && m[2].split(' ').map(stem).includes(stem((names.get(t.label) || t.label).split(' ').pop())); });
const FULL = {uses: 'Uses ', gives: 'Hands over ', returns: 'Hands back ', leaves: 'You leave it there: ', borrows: 'Needed for this work, and yours again afterwards: ', each: 'While the order stands: '};
const oneOf = (t, short) => { const one = counted(1, short).slice(2); return t.kind !== 'item' || MASS.test(one.split(' ').pop()) ? short : `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}`; };
const FIRST = ['uses', 'some', 'gives', 'each', 'borrows', 'returns', 'leaves', 'may'];
/** Pure: the tags of one act, in the order a price is read. What its own name already says is left out. */
export function costTags({label = '', duration = 0, takes = []}, names = shortNames(takes.map(t => t.label))) {
    const time = duration > 0 ? formatDuration(duration) : '';
    return [...(time && !label.includes(time) && !label.includes(`${duration} min`) ? [{text: time, full: `Takes ${time}`, kind: 'time'}] : []),
        ...[...takes].sort((a, b) => FIRST.indexOf(a.use) - FIRST.indexOf(b.use)).filter(t => t.use === 'may' || t.use === 'borrows' || !said(label, t, names)).map(t => {
            const short = names.get(t.label) || t.label;
            if (t.use === 'may') return {text: `may cost ${t.more ? 'more ' : ''}${t.kind === 'wound' || t.untold ? t.label : oneOf(t, short)}`, full: `Can cost you ${t.more ? 'more ' : ''}${t.label}. How it goes is not settled yet.`, kind: 'may', id: `${t.kind}:${t.id}`};
            if (t.use === 'some') return {text: `some ${short}`, full: `Uses some ${t.label}. How much is worked out when you act.`, kind: 'uses', id: `${t.kind}:${t.id}`};
            const n = amountOf(t, names), verb = {borrows: 'needs ', returns: 'hand back ', leaves: 'leave ', gives: t.listed ? '' : 'give '}[t.use] || '';
            return {text: verb + n + (t.use === 'each' ? ` ${often(t.every)}` : ''), full: `${FULL[t.use]}${t.kind === 'wound' ? t.label : `${t.amount} ${t.label}`}${t.use === 'each' ? ` ${often(t.every)}` : ''}`, kind: t.use === 'gives' && !t.listed ? 'give' : t.use, id: `${t.kind}:${t.id}`};
        })];
}
/** Pure: one listed thing under its whole name: "2 Primeval stones", "1 Half stone (5 parts left)", "3 jin of Wolf meat". */
export function wholeCount({kind, amount, label}) {
    if (kind === 'coins') return counted(amount, 'coin'); if (kind !== 'item') return `${amount} ${label}`;
    const [name, ...rest] = label.split(' · ').filter(part => part !== 'opening lot'); // which delivery it came in is the pack's bookkeeping
    return rest[0] === 'jin' ? `${amount} jin of ${name}` : counted(amount, name) + (rest.length ? ` (${rest.join(', ')})` : '');
}
const SPENT = ['uses', 'gives', 'each'];
/** Pure: an act's whole price in words. "costs" is what you will not have afterwards, "needs" is what you must bring and keep:
 *  ["costs 2 stamina, 1 Primeval stone", "needs 1 Shelter coat", "may cost an injury"]. `whole` is for Details, which also names what
 *  the act's own label says and what is handed over or set down without being listed. */
export function priceWords(action, names, whole = false) {
    const takes = action.takes || [], listed = takes.filter(t => t.listed && t.amount != null), of = (...uses) => listed.filter(t => uses.includes(t.use)).map(wholeCount);
    const tags = costTags({label: whole ? '' : action.label, takes: takes.filter(t => !listed.includes(t) && (whole || [...SPENT, 'may'].includes(t.use)))}, names), price = t => SPENT.includes(t.kind);
    const costs = [...(listed.length ? of('uses', 'gives') : action.costs || []), ...tags.filter(price).map(t => t.text)], needs = of('borrows'), back = of('returns'), left = of('leaves');
    return [...(costs.length ? [`costs ${costs.join(', ')}`] : []), ...(needs.length ? [`needs ${needs.join(', ')}`] : []), ...(back.length ? [`hand back ${back.join(', ')}`] : []), ...(left.length ? [`leave ${left.join(', ')}`] : []), ...tags.filter(t => !price(t)).map(t => t.text)];
}
/** Pure: what finished work took as it ended, beyond its listed inputs: "It took 25 health and left an injury." A wound the story's own
 *  line (`told`) already speaks of is left to it. */
export function lateWords(rows, itemNames, label = '', told = '') {
    const named = rows.filter(r => r.kind !== 'item' || itemNames[r.id]).map(r => ({...r, use: 'uses', label: r.kind === 'item' ? itemNames[r.id] : r.label})), names = shortNames(named.map(r => r.label));
    const took = named.filter(r => r.kind !== 'wound' && !said(label, r, names)).map(r => amountOf(r, names)), left = named.filter(r => r.kind === 'wound' && !told.toLowerCase().includes(r.label.split(' ').pop().slice(0, 5))).map(r => r.label), and = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0];
    return took.length || left.length ? ` It ${[...(took.length ? [`took ${and(took)}`] : []), ...(left.length ? [`left ${and(left)}`] : [])].join(' and ')}.` : '';
}
/** Write one row's tags. Acts that share a name also keep the line that tells them apart. */
export function costChips(row, action, shared, names) {
    const tags = costTags(action, names), says = shared ? action.description || '' : '', key = JSON.stringify([says, tags]); if (row.chips === key) return; row.chips = key;
    const make = (tag, text, name) => { const n = kitElement(tag); n.textContent = text + ' '; n.className = name; return n; }; // the space keeps two tags apart when read aloud
    row.quote.replaceChildren(...(says ? [make('span', says, 'cost-says')] : []), ...tags.flatMap((t, i) => { const n = make('span', t.text, 'cost-tag'); n.title = t.full; n.dataset.cost = t.kind; if (t.id) n.dataset.takes = t.id; return ['uses', 'gives', 'each'].includes(t.kind) && i === tags.findIndex(x => ['uses', 'gives', 'each'].includes(x.kind)) ? [make('span', 'costs', 'cost-lead'), n] : [n]; }));
}
