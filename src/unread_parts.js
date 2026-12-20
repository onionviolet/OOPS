// A load that could not read part of a save. The loader skips what it cannot read, so writing
// would drop it: nothing is written until the player has seen what, kept a copy and chosen.
const FLAG = 'oops.set-aside';
// The import check runs the same loader in a hidden frame of this tab. It must neither see
// nor clear the player's choice.
export const probing = (href = globalThis.location?.href) => { try { return new URL(href).searchParams.has('import_probe'); } catch { return false; } };
const session = (value) => {
    if (probing()) return null;
    try {
        const s = globalThis.sessionStorage;
        if (value === undefined) return s.getItem(FLAG);
        if (value === null) s.removeItem(FLAG); else s.setItem(FLAG, value);
    } catch { /* without session storage the choice cannot be carried over a reload */ }
    return null;
};
const read = () => { try { return JSON.parse(session() || 'null'); } catch { return null; } };
const id = row => `${row.kind}\u0000${row.name}`;

// The loader reports each thing it skips as a console warning. Keep them while it runs.
let heard = [], restore = null, chosen = null;
export function hearLoad(target = globalThis.console) {
    restore?.();
    heard = [];
    chosen = read();
    const warn = target.warn;
    target.warn = (...args) => { heard.push(args.join(' ')); warn.apply(target, args); };
    restore = () => { target.warn = warn; restore = null; };
}
/** The load is over, however it went: the choice applies to this one load only. */
export function doneHearing() { restore?.(); session(null); }

/** What the player chose for this load: the words shown, and exactly what to park. */
export const acceptedLoss = () => chosen?.summary || '';
export const chosenParts = () => chosen?.park || [];

/** A chosen load still stops if something that should have been parked was skipped all the same. */
export function mustHold(messages = heard) {
    if (!chosen) return true;
    const lost = new Set(chosen.lost);
    return unreadParts(messages).kept.some(row => !lost.has(id(row)));
}
/** What the screen offers now. Whatever was already tried and still skipped cannot be kept. */
export function heardParts(messages = heard) {
    const parts = unreadParts(messages), tried = new Set((chosen?.park || []).map(id));
    return {kept: parts.kept.filter(row => !tried.has(id(row))), dropped: [...parts.dropped, ...parts.kept.filter(row => tried.has(id(row)))]};
}
export function acceptLoss(parts, reload = () => globalThis.location.reload()) {
    const park = [...chosenParts(), ...parts.kept], all = [...park, ...parts.dropped];
    session(JSON.stringify({summary: inWords(all) || 'some records', park, lost: [...(chosen?.lost || []), ...parts.dropped.map(id)]}));
    reload();
}

const itemId = text => { try { return JSON.parse(text).id; } catch { return text; } };
// `kept` kinds can be parked in the save and come back; the others cannot be carried.
const RULES = [
    [/^Location "(.+?)" couldn't be found/, 'place', true],
    [/^Inventory item "(.+)" from save .*couldn't be found/, 'belonging', true, itemId],
    [/^Skipped item: [^"]*"(.+?)" could(?:n't| not) be found/, 'belonging', true],
    [/^No such inventory (?:category|owner) as "(.+?)"/, 'store of goods', true],
    [/^Skill "(.+?)" couldn't be found/, 'skill', false],
    [/^Book (\S.*?) couldn't be found/, 'book', false],
    [/quest "(.+?)"/, 'quest step', false],
    [/^(?:Textline|Could not find textline|Could not find dialogue action) "(.+?)"/, 'conversation line', false],
    [/^Could not find npc "(.+?)"/, 'person', false],
    [/^(?:Activity|Couldn't find saved activity) "(.+?)"/, 'activity', false],
    [/^Could not find recipe .*->"(.+?)"/, 'recipe', false],
    [/^Saved favourite locations included "(.+?)"/, 'favourite place', false],
    [/^Location "(.+?)" was saved as having a (?:bed|crafting)/, 'place feature', false],
    [/^Skipped item, no such item type as "(.+?)"/, 'belonging of an unknown kind', false],
];

/** Pure: what the warnings say could not be read. A correction that loses nothing is not listed. */
export function unreadParts(messages) {
    const kept = [], dropped = [];
    for (const message of messages) {
        for (const [pattern, kind, keeps, name = x => x] of RULES) {
            const found = pattern.exec(message);
            if (!found) continue;
            // One record can be reported several times (a missing place and every pointer to it).
            const list = keeps ? kept : dropped, row = {kind, name: name(found[1])};
            if (!list.some(other => id(other) === id(row))) list.push(row);
            break;
        }
    }
    return {kept, dropped};
}

const PLURAL = {person: 'people', 'store of goods': 'stores of goods'};
/** "the place “Old mill”" for one; "2 places and 1 belonging" for several. */
export function inWords(rows) {
    if (!rows.length) return '';
    if (rows.length === 1) return `the ${rows[0].kind} “${rows[0].name}”`;
    const counts = new Map();
    for (const row of rows) counts.set(row.kind, (counts.get(row.kind) || 0) + 1);
    const words = [...counts].map(([kind, n]) => `${n} ${n === 1 ? kind : PLURAL[kind] || `${kind}s`}`);
    return words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** The first part of a worn entry this build has no template for. Any other failure is not an
 *  absence, and must stay the loader's refusal. `has(id)` answers with the loader's renames. */
export function missingTemplate(entry, has) {
    let key = {};
    try { key = JSON.parse(entry.inventory_key || '{}'); } catch { /* an unreadable key names nothing */ }
    const built = [...Object.values(entry.components || {}), ...Object.values(key.components || {})];
    // An item built from parts takes its name from them, so only the parts have templates.
    return (built.length ? built : [entry.id ?? key.id]).find(id => typeof id === 'string' && !has(id)) ?? null;
}

export class UnreadPartsError extends Error {
    constructor(parts) {
        super([...parts.kept, ...parts.dropped].map(r => `${r.kind}: ${r.name}`).join('\n') || 'The loader reported a warning it did not name.');
        this.name = 'UnreadPartsError';
        this.parts = parts;
    }
}
