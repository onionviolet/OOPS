// Uses injected record primitives so the same DOM can be checked without the atlas shell.
export const peopleEvidenceLabel = label => ({S: 'Shown', T: 'Stated', I: 'Inference', U: 'Unsettled'}[label] || 'Evidence label unstated');
export const PROMINENCE_LABEL = {lead: 'Lead', recurring: 'Recurring', minor: 'Minor', mention: 'Mention only'};
/** The largest part a person played in any reading slice. Counts beside it show how often. */
export const peakProminence = person => Object.keys(PROMINENCE_LABEL).find(key => person?.prominence?.[key]) || null;
const nameKey = ref => ref.split(/[.~]/).at(-1).split('-').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
/** First rows in place, the rest built only when opened: a lead can carry thousands of rows. */
export function limitedList(rows, {el, limit = 8, draw = content => content, noun = 'rows'}) {
    const list = values => {
        const ul = el('ul');
        for (const value of values) {const li = el('li'); li.append(...draw(value)); ul.append(li);}
        return ul;
    };
    const nodes = [list(rows.slice(0, limit))];
    if (rows.length > limit) {
        const more = el('details', null, 'reader-more');
        more.append(el('summary', `${rows.length - limit} more ${noun}`));
        let drawn = false;
        more.addEventListener('toggle', () => {if (more.open && !drawn) {drawn = true; more.append(list(rows.slice(limit)));}});
        nodes.push(more);
    }
    return nodes;
}
const statement = (row, el) => {
    const label = row.label ? row.label + ' · ' + peopleEvidenceLabel(row.label) : 'Evidence label unstated';
    const [first, ...rest] = row.locators;
    return [row.text, el('small', [label, first || 'Source reference not recorded', rest.length ? 'also ' + rest.join(', ') : null].filter(Boolean).join(' · '))];
};
/** Prominence, role, looks and traits from the 1.6 people pass. Empty for people the pass has not described. */
export function personDescriptionSections(person, {el}) {
    const peak = peakProminence(person);
    if (!peak) return [];
    const summary = el('div', null, 'reader-person-prominence');
    summary.append(el('strong', 'Prominence: ' + PROMINENCE_LABEL[peak]), el('small', 'Reading slices by part played: ' +
        Object.keys(PROMINENCE_LABEL).filter(key => person.prominence[key]).map(key => `${PROMINENCE_LABEL[key].toLowerCase()} ${person.prominence[key]}`).join(' · ')));
    const block = (title, rows, empty, limit, noun) => {
        const group = el('section'); group.append(el('h3', title + (rows.length ? ` · ${rows.length}` : '')));
        if (rows.length) group.append(...limitedList(rows, {el, limit, noun, draw: row => statement(row, el)}));
        else group.append(el('p', empty));
        return group;
    };
    return [summary,
        block('Role', person.roles || [], 'No role recorded.', 2, 'recorded roles'),
        block('Looks', person.looks || [], 'No looks recorded.', 8, 'looks'),
        block('Traits', person.traits || [], 'No traits recorded.', 8, 'traits')];
}
/** Ties gathered per other person, busiest first. */
export function personTieSection(person, {el, link, matched}) {
    const group = el('section', null, 'reader-person-ties');
    const ties = [...Map.groupBy(person.relations || [], row => row.with)].sort((a, b) => b[1].length - a[1].length);
    group.append(el('h3', 'Ties' + (ties.length ? ` · ${ties.length}` : '')));
    if (!ties.length) {group.append(el('p', 'No relationships linked yet.')); return group;}
    group.append(...limitedList(ties, {el, limit: 12, noun: 'ties', draw: ([ref, rows]) => {
        const kinds = [...new Set(rows.map(row => row.kind).filter(Boolean))];
        const evidence = el('details');
        evidence.append(el('summary', `${kinds.slice(0, 3).join(', ') || 'Tie'} · ${rows.length} sourced ${rows.length === 1 ? 'statement' : 'statements'}`));
        let drawn = false;
        evidence.addEventListener('toggle', () => {
            if (!evidence.open || drawn) return;
            drawn = true;
            evidence.append(...limitedList(rows, {el, limit: 12, noun: 'statements', draw: row => [
                [row.kind, row.attitude, row.since, row.basis ? 'Basis: ' + row.basis : null].filter(Boolean).join(' · ') || 'Tie recorded',
                el('small', [row.label ? row.label + ' · ' + peopleEvidenceLabel(row.label) : 'Evidence label unstated', row.locator || 'Source reference not recorded'].join(' · '))]}));
        });
        return [matched(ref) ? link(ref) : nameKey(ref) + ' (no linked record)', evidence];
    }}));
    return group;
}
export function personReaderDetailSections(person, {el, section, link, matched}) {
    const caption = row => el('small', [peopleEvidenceLabel(row.label), row.locator || 'Source reference not recorded'].join(' · '));
    const wants = (person.wants || []).map(row => [row.what, caption(row)]);
    const reactions = (person.reacts || []).map(row => {
        const details = [row.by ? ' · Acted by ' : null, row.by ? (matched(row.by) ? link(row.by) : `${row.by} (reference not matched)`) : null].filter(Boolean);
        return [row.to ? 'When ' + row.to : 'Condition not recorded', row.response ? ' → ' + row.response : ' · Response not recorded',
            ...details, ...[row.class ? 'Trigger: ' + row.class : null, row.responseClass ? 'Response: ' + row.responseClass : null].filter(Boolean).map(t => el('small', t)), caption(row)];
    });
    return [section('Wants and aims', wants, 'No wants recorded in the collected people rows.'),
        section('Reactions', reactions, 'No reaction conditions or outcomes recorded in the collected people rows.')];
}
