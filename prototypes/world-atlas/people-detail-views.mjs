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
export function personTieSection(person, {el, link, matched, limit = 12}) {
    const group = el('section', null, 'reader-person-ties');
    const ties = [...Map.groupBy(person.relations || [], row => row.with)].sort((a, b) => b[1].length - a[1].length);
    group.append(el('h3', 'Ties' + (ties.length ? ` · ${ties.length}` : '')));
    if (!ties.length) {group.append(el('p', 'No relationships linked yet.')); return group;}
    group.append(...limitedList(ties, {el, limit, noun: 'ties', draw: ([ref, rows]) => {
        // The word used most often comes first. One clear tie beats ten that turn up once.
        const kinds = [...Map.groupBy(rows.filter(row => row.kind), row => row.kind)].sort((a, b) => b[1].length - a[1].length).map(([kind]) => kind);
        const guess = rows.every(row => row.label === 'I' || row.label === 'U') ? [el('span', rows.every(row => row.label === 'U') ? 'Unsure' : 'Guess', 'guess')] : [];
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
        return [matched(ref) ? link(ref) : nameKey(ref) + ' (no page yet)', ' ', ...guess, evidence];
    }}));
    return group;
}
export function personReaderDetailSections(person, {el, section, link, matched}) {
    const caption = row => el('small', [peopleEvidenceLabel(row.label), row.locator || 'Source reference not recorded'].join(' · '));
    const wants = (person.wants || []).map(row => {
        const {text, guess, locator} = cleanWant(row);
        return [text, caption({label: guess ? 'I' : row.label, locator})];
    });
    const reactions = (person.reacts || []).map(row => {
        const details = [row.by ? ' · Acted by ' : null, row.by ? (matched(row.by) ? link(row.by) : `${row.by} (reference not matched)`) : null].filter(Boolean);
        return [row.to ? 'When ' + row.to : 'Condition not recorded', row.response ? ' → ' + row.response : ' · Response not recorded',
            ...details, ...[row.class ? 'Trigger: ' + row.class : null, row.responseClass ? 'Response: ' + row.responseClass : null].filter(Boolean).map(t => el('small', t)), caption(row)];
    });
    return [section('Wants and aims', wants, 'No wants recorded in the collected people rows.'),
        section('Reactions', reactions, 'No reaction conditions or outcomes recorded in the collected people rows.')];
}

const REFERENCE = /[(\[]?(?:[STIU],? ?)?(?:zh|en) (?:b\d+ )?(?:第\d+章|c\d+) p\d+(?:,? ?\(?[STIU]\)?)?[)\]]?/g;
/** Readers often typed the reference inside the sentence. Lift it out, and keep any "this is my guess" mark. */
export function cleanWant(row) {
    const raw = String(row.what || ''), inside = raw.match(REFERENCE) || [];
    const guess = /\(I\)|\bI,? (?:zh|en) |\(I,|p\d+,? ?\(?I\)?/.test(raw);
    const text = raw.replace(REFERENCE, '').replace(/\s*\([STIU]\)\s*/g, ' ').replace(/^[\s:;,.]+|[\s:;,—–-]+$/g, '').replace(/\s+/g, ' ').trim();
    const locator = inside.length === 1 ? inside[0].match(/(?:zh|en) (?:b\d+ )?(?:第\d+章|c\d+) p\d+/)[0] : row.locator;
    return {text: text ? text[0].toUpperCase() + text.slice(1) : raw, guess, locator};
}
/** Ties in one short line, as the notes word them: "Ron Weasley: friend · Draco Malfoy: rival". */
export function tieLine(person, nameOf, limit = 2) {
    return [...Map.groupBy((person.relations || []).filter(r => r.kind && nameOf(r.with)), r => r.with)].sort((a, b) => b[1].length - a[1].length).slice(0, limit).map(([id, rows]) => {
        const kind = [...Map.groupBy(rows, r => r.kind)].sort((a, b) => b[1].length - a[1].length)[0][0];
        return nameOf(id) + ': ' + kind;
    }).join(' · ');
}
