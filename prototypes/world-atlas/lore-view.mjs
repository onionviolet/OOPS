const byId = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const chapter = byId('chapter');
const dialog = byId('passage');
let passageOpener;

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function route({through = chapter.value, place, clue} = {}) {
    const params = new URLSearchParams({through});
    if (place) params.set('place', place);
    if (clue) params.set('clue', clue);
    return '/lore?' + params;
}

function link(label, href, className, detail) {
    const node = element('a', label, className);
    node.href = href;
    if (detail) node.append(element('small', detail));
    return node;
}

const locator = passage => 'Ch. ' + passage.chapter + ' · ¶' + passage.paragraph;

function openPassage(reading, passage, opener) {
    passageOpener = opener;
    byId('passage-title').textContent = passage.title;
    byId('passage-attribution').textContent = [passage.voice, reading.edition, locator(passage)].join(' · ');
    byId('passage-text').textContent = passage.text;
    dialog.showModal();
}
dialog.addEventListener('close', () => {
    byId('passage-text').textContent = '';
    passageOpener?.focus();
});

function renderMap(reading, selectedPlace) {
    for (const town of reading.subjects.filter(subject => subject.kind === 'Town')) {
        const row = element('div', null, 'lore-town');
        const stops = reading.subjects.filter(subject => subject.town === town.id);
        row.append(link(town.label, route({place:stops[0].id}), 'lore-town-link'));
        for (const place of stops) {
            const branch = element('div', null, 'lore-branch');
            const stop = link(place.label, route({place:place.id}), 'lore-node', place.kind);
            if (place.id === selectedPlace.id) stop.setAttribute('aria-current', 'location');
            branch.append(stop);
            for (const subject of reading.subjects.filter(subject => subject.place === place.id)) {
                branch.append(link(subject.label, route({place:place.id, clue:subject.passage}), 'lore-node', subject.kind));
            }
            row.append(branch);
        }
        byId('places').append(row);
    }

    for (const passage of reading.passages.filter(passage => !passage.place)) {
        const source = element('button', passage.title + ' · ' + locator(passage));
        source.type = 'button';
        source.onclick = () => openPassage(reading, passage, source);
        byId('unplaced-list').append(source);
        byId('unplaced').hidden = false;
    }
}

function renderEvidence(reading, place, focused) {
    byId('place-title').textContent = place.label;
    const town = reading.subjects.find(subject => subject.id === place.town);
    byId('place-context').textContent = town.label + ' · ' + place.kind;
    // An attested relationship can point here even when the source was found elsewhere.
    const passages = reading.passages.filter(passage => passage.place === place.id ||
        (passage.place && passage.subjects.includes(place.id)));
    for (const passage of passages) {
        const entry = element('article', null, 'lore-entry');
        if (passage.id === focused?.id) entry.dataset.selected = '';
        entry.append(element('small', passage.type + ' · ' + passage.voice), element('h3', passage.title));
        if (passage.assessment) entry.append(element('p', passage.assessment, 'lore-assessment'));
        entry.append(element('p', passage.text));
        const source = element('button', 'Read passage · ' + locator(passage));
        source.id = 'passage-' + passage.id;
        source.type = 'button';
        source.onclick = () => openPassage(reading, passage, source);
        entry.append(source);
        const resolves = reading.passages.find(other => other.id === passage.resolves || other.resolves === passage.id);
        if (resolves) {
            entry.append(link('Compare ' + resolves.title.toLowerCase(), route({place:resolves.place, clue:resolves.id}), 'lore-passage-link'));
        }
        const response = reading.passages.find(other => other.id === passage.respondsTo || other.respondsTo === passage.id);
        if (response) {
            entry.append(link('Compare ' + response.title.toLowerCase(),
                route({place:response.place, clue:response.id}), 'lore-passage-link'));
        }
        if (passage.playable && place.id === passage.place) {
            const trial = focused?.id === passage.id;
            entry.append(trial
                ? link('Play Edda’s loan in OOPS', route({place:place.id, clue:passage.id}).replace('/lore?', '/lore-play?'), 'lore-play')
                : link('Follow the fourth payment', route({place:place.id, clue:passage.id}), 'lore-passage-link'));
            if (trial) byId('trip').append(element('p', 'The OOPS adaptation puts you at Edda Marsh’s loan decision. Your advice applies to a disposable game.'));
        } else if (passage.playable) {
            entry.append(link('Follow the receipt to Eastbank Mutual', route({place:passage.place, clue:passage.id}), 'lore-passage-link'));
        }
        byId('evidence').append(entry);
    }
}

function renderSearch(reading) {
    const input = byId('lore-query');
    const subjects = reading.subjects.map(subject => {
        const place = subject.place || (subject.kind === 'Town'
            ? reading.subjects.find(stop => stop.town === subject.id)?.id : subject.id);
        return {label:subject.label, match:subject.label, detail:subject.kind, href:route({place, clue:subject.passage})};
    });
    const passages = reading.passages.map(passage => ({
        label:passage.title, match:[passage.title, passage.text, passage.voice].join(' '),
        detail:passage.voice + ' · ' + locator(passage),
        href:passage.place ? route({place:passage.place, clue:passage.id}) : null, passage,
    }));
    const rows = [...subjects, ...passages];
    function filter() {
        const term = input.value.trim().toLocaleLowerCase();
        const matches = rows.filter(row => row.match.toLocaleLowerCase().includes(term));
        byId('lore-count').textContent = term
            ? matches.length + (matches.length === 1 ? ' match' : ' matches')
            : reading.subjects.length + ' entries · ' + reading.passages.length + ' passages';
        byId('lore-results').replaceChildren(...(term ? matches : []).map(row => {
            const result = element('li');
            if (row.href) result.append(link(row.label, row.href, 'lore-result', row.detail));
            else {
                const source = element('button', row.label + ' · ' + row.detail);
                source.type = 'button';
                source.onclick = () => openPassage(reading, row.passage, source);
                result.append(source);
            }
            return result;
        }));
    }
    input.addEventListener('input', filter);
    filter();
}

async function show() {
    const through = query.get('through') ?? '1';
    const scope = new URLSearchParams({through});
    const response = await fetch('/lore-reading?' + scope);
    if (!response.ok) throw Error('The reading could not be opened. Use the chapter control to try again.');
    const reading = await response.json();
    chapter.value = reading.through;
    const place = reading.subjects.find(subject => subject.town && subject.id === query.get('place')) ??
        reading.subjects.find(subject => subject.town);
    const clue = reading.passages.find(passage => passage.id === query.get('clue') && passage.place === place.id);
    if ((query.has('place') && query.get('place') !== place.id) || (query.has('clue') && !clue)) {
        history.replaceState(null, '', route({place:place.id, clue:clue?.id}) + location.hash);
    }
    chapter.onchange = () => location.assign(route({place:place.id, clue:clue?.id}) + '#chapter');
    renderMap(reading, place);
    renderEvidence(reading, place, clue);
    renderSearch(reading);
    byId('lore-export').href = '/lore-export?' + scope;
    byId('lore-status').hidden = true;
    byId('lore-content').hidden = false;
    if (location.hash === '#chapter') chapter.focus();
    else if (query.has('returned')) document.querySelector('.lore-play')?.focus();
    else if (clue) byId('passage-' + clue.id)?.focus();
    else if (query.has('place')) byId('place-title').focus();
}

chapter.onchange = () => location.assign(route() + '#chapter');
show().catch(error => {
    byId('lore-status').textContent = error.message;
});
