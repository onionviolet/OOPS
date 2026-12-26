// Bounded summaries from the PEOPLE reader schema, never raw source or knowledge prose.
import {publicLifeRow as open} from './texture-life.mjs';
import {parseLocator} from '../../scripts/lead_run/world_profiles.mjs';
const list = value => Array.isArray(value) ? value : [];
const text = (value, max = 160) => {
    if (typeof value !== 'string' || /^(?:unstated|not stated|not mentioned|none stated)$/i.test(value.trim())) return null;
    const clean = value.replace(/\s+/g, ' ').trim();
    return clean ? clean.length > max ? clean.slice(0, max - 1) + '…' : clean : null;
};
const evidence = row => ({label: ['S', 'T', 'I', 'U'].includes(row?.label) ? row.label : null,
    locator: parseLocator(row?.locator) ? row.locator.trim() : null});
export const PROMINENCE = ['lead', 'recurring', 'minor', 'mention'];
const position = locator => {const at = locator && parseLocator(locator); return at ? [at.book || 1, at.ch, at.p] : [Infinity, 0, 0];};
const byPosition = (a, b) => {
    const x = position(a), y = position(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || 0;
};
// Schema 1.6 description rows. A repeated statement keeps every locator; the same words with another
// evidence label stay separate, so an inference never borrows a shown passage.
function describe(target, key, label, locator, value) {
    const found = target.described ||= {looks: new Map(), traits: new Map(), role: new Map()};
    const id = label + '|' + value.toLocaleLowerCase().replace(/[.\s]+$/, '');
    const entry = found[key].get(id) || found[key].set(id, {text: value, label, locators: new Set()}).get(id);
    if (locator) entry.locators.add(locator);
}
/** The finished description of one person, in book order. Empty for rows from the older schemas. */
export function personDescription(person) {
    const out = {};
    if (person.prominence) out.prominence = person.prominence;
    for (const [key, name] of [['role', 'roles'], ['looks', 'looks'], ['traits', 'traits']]) {
        const rows = [...person.described?.[key].values() || []].map(row => {
            const locators = [...row.locators].sort(byPosition);
            return {text: row.text, label: row.label, locators};
        });
        if (rows.length) out[name] = rows.sort((a, b) => byPosition(a.locators[0], b.locators[0]));
    }
    return out;
}
export function mergePersonReaderDetails(target, row, {blockedIds = new Set()} = {}) {
    target.wants ||= []; target.reacts ||= [];
    if (!open(row)) return target;
    if (PROMINENCE.includes(row.prominence)) {
        target.prominence ||= {};
        target.prominence[row.prominence] = (target.prominence[row.prominence] || 0) + 1;
        const role = text(row.role, 200), source = evidence(row);
        if (role) describe(target, 'role', source.label, source.locator, role);
    }
    for (const key of ['looks', 'traits']) for (const item of list(row[key])) {
        if (!open(item) || !text(item.text, 200)) continue;
        const source = evidence(item);
        describe(target, key, source.label, source.locator, text(item.text, 200));
    }
    for (const alias of [row.alias, ...list(row.aliases)]) if (text(alias, 60)) {
        target.aliases ||= [];
        if (!target.aliases.includes(text(alias, 60))) target.aliases.push(text(alias, 60));
    }
    const add = (key, value) => {if (!target[key].some(prior => JSON.stringify(prior) === JSON.stringify(value))) target[key].push(value);};
    // Wants are strings in schema 1/1.4, so their evidence comes from their enclosing person row.
    // Schema 1.6 writes each want as {text, label, locator}; its own evidence wins over the row's.
    for (const want of list(row.wants)) {
        if (typeof want === 'string') {if (text(want)) add('wants', {what: text(want), ...evidence(row)});}
        else if (want && open(want) && text(want.text || want.what)) add('wants', {what: text(want.text || want.what), ...evidence(want.label || want.locator ? want : row)});
    }
    for (const reaction of list(row.reacts)) {
        if (!open(reaction) || blockedIds.has(reaction.by)) continue;
        const to = text(reaction.to), response = text(reaction.response);
        if (!to && !response) continue;
        add('reacts', {to, response, by: text(reaction.by), class: text(reaction.class, 40), responseClass: text(reaction.responseClass, 40), ...evidence(reaction)});
    }
    return target;
}
