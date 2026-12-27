// The front door: the map with one life on it, and the shelf of worlds.
import {element as el} from '/canvas.mjs';
import {readingQuery} from '/reading-order.mjs';
import {drawMap, legendMarks} from '/home-map.mjs';
import {readLife, freshLife, walksFrom, wayTo, whereText, opensText, purposeText, hoursAt, nextToOpen, playFor, readingFor, stepText, minutesText, clockText, placeOf, foldedFights} from '/home-life.mjs';

const main = document.getElementById('main'), said = document.getElementById('said');
let data, scope, request = 0;
async function openHome() {
    const next = readingQuery(), turn = ++request;
    main.replaceChildren(el('p', 'Opening the atlas…'));
    try {
        const response = await fetch('/home-data' + (next ? '?' + next : ''));
        if (!response.ok) throw Error();
        const result = await response.json();
        if (turn !== request) return;
        if (next !== readingQuery()) return openHome();
        data = result;
        scope = next;
    } catch {
        if (turn !== request) return;
        const retry = el('button', 'Try again');
        retry.onclick = openHome;
        main.replaceChildren(el('p', 'The map could not open at this chapter.'), retry);
        return;
    }
    document.querySelector('[data-page="trail"]').hidden = !data.trailOpen;
    render();
}
const say = text => { said.textContent = text; };
const page = {life: null, map: null, saveName: ''};


const link = (text, href, cls) => { const a = el('a', text, cls); a.href = href; return a; };
// Names wear the pixel face, which has no curly mark.
const name = (tag, text, cls) => el(tag, String(text).replaceAll('’', "'"), cls);
const button = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = act; return b; };
const outside = a => { a.target = '_blank'; a.rel = 'noopener'; return a; };
const plural = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);
const query = params => { const text = new URLSearchParams(params).toString(); return text ? '?' + text : ''; };
const placeHref = id => '/' + query({place: id});
const litPlaces = () => new Set(data.choices.filter(c => c.place && placeOf(data.places, c.place)).map(c => c.place));

// ---- addresses. The save lives only in this page, so moving about never reloads it.
function go(href, {replace = false} = {}) {
    history[replace ? 'replaceState' : 'pushState'](null, '', href);
    render();
}
addEventListener('popstate', render);
document.addEventListener('click', event => {
    const a = event.target.closest('a[href]');
    if (!a || a.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(a.href);
    if (url.origin !== location.origin || url.hash || !['/', '/worlds'].includes(url.pathname)) return;
    event.preventDefault();
    go(url.pathname + url.search);
});
const tools = document.querySelector('.tools');
document.addEventListener('pointerdown', event => { if (!tools.contains(event.target)) tools.open = false; });
tools.addEventListener('keydown', event => { if (event.key === 'Escape') { tools.open = false; tools.querySelector('summary').focus(); } });
tools.addEventListener('focusout', event => { if (event.relatedTarget && !tools.contains(event.relatedTarget)) tools.open = false; });

function render() {
    if (!data || scope !== readingQuery()) return;
    const worlds = location.pathname === '/worlds';
    for (const a of document.querySelectorAll('header nav > a')) {
        if (a.dataset.page === (worlds ? 'worlds' : 'map')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    document.title = (worlds ? 'Worlds' : 'Map') + ' · World atlas';
    if (worlds) { page.map = null; return showWorlds(); }
    showMap();
}

// ---- the map
// Lit up only if this life can walk there today, not merely because nothing bars the door.
const openNow = () => new Set(walksFrom(data.places, page.life ? page.life.here || '' : data.start, (page.life || freshLife(data.places)).open).keys());
function showMap() {
    const params = new URLSearchParams(location.search), chosen = placeOf(data.places, params.get('place'));
    if (!page.map || !document.querySelector('.home-map')) {
        const root = el('div', null, 'home-map'), stage = el('section', null, 'stage'), host = el('div', null, 'map-host');
        const zoom = el('div', null, 'zoom');
        zoom.append(button('−', () => page.map.zoom(.8)), button('+', () => page.map.zoom(1.25)), button('Whole map', () => page.map.whole()));
        zoom.children[0].setAttribute('aria-label', 'Zoom out');
        zoom.children[1].setAttribute('aria-label', 'Zoom in');
        const field = el('div', null, 'field');
        field.append(host, zoom);
        if (page.life && !page.life.here) {
            const box = el('div', null, 'off-map');
            box.append(el('small', 'You are here, off this map'), name('strong', page.elsewhere?.[0] || page.life.at));
            field.append(box);
        }
        stage.append(field, legend());
        const side = el('aside', null, 'side');
        side.setAttribute('aria-label', 'About this place');
        root.append(stage, side);
        main.replaceChildren(root);
        page.map = drawMap(host, {places: data.places, start: data.start, here: page.life?.here, away: !!page.life && !page.life.here, open: openNow(), lit: litPlaces(),
            choose: id => go(placeHref(id))});
        if (chosen) page.map.show(chosen.id, false);
    }
    const side = document.querySelector('.side');
    side.scrollTop = 0;
    side.replaceChildren(...(chosen ? placePanel(chosen, params.get('person')) : page.life ? lifePanel() : welcomePanel()));
    const from = page.life ? page.life.here : data.start;
    let way = [];
    if (chosen && from) {
        const live = walksFrom(data.places, from, page.life?.open);
        way = wayTo(live.has(chosen.id) ? live : walksFrom(data.places, from), chosen.id);
    }
    page.map.mark(chosen?.id || null, way);
    if (chosen) say(chosen.name);
}
function legend() {
    const box = el('div', null, 'legend');
    const key = (cls, text) => { const item = el('span'); item.append(el('i', null, 'key ' + cls), text); return item; };
    box.append(key('key-here', page.life ? 'You' : 'Start'), key('key-lit', 'A choice from a book'), key('key-shut', 'Not open yet'));
    const marks = el('span', null, 'legend-marks');
    for (const mark of legendMarks) {
        const item = el('span'), icon = el('span', mark.icon, 'material-icons');
        icon.setAttribute('aria-hidden', 'true');
        item.append(icon, mark.label);
        marks.append(item);
    }
    const fight = el('span');
    fight.append(el('b', '▲1'), 'Fight, higher is harder');
    marks.append(fight);
    box.append(marks);
    return box;
}
function saveLine() {
    const box = el('section', null, 'save'), input = el('input');
    input.type = 'file';
    input.accept = '.txt,.json,text/plain,application/json';
    input.hidden = true;
    input.onchange = () => { if (input.files[0]) openSave(input.files[0]); };
    if (page.life) {
        box.append(el('p', 'Showing ' + page.saveName + '. It stays in this page and is never changed or sent anywhere.'), button('Forget this save', forget, 'text-button'));
    } else {
        box.append(el('h3', 'Already playing?'), button('Choose your save', () => input.click(), 'text-button'),
            el('p', 'Or drop the file anywhere. The map then starts where you are. It is only read, never changed or sent anywhere.'), input);
    }
    return box;
}
function doorway(title, text, href) {
    const a = link('', href, 'door');
    a.append(name('strong', title), el('span', text));
    return a;
}
function welcomePanel() {
    const lit = data.places.find(p => litPlaces().has(p.id) && p.id !== data.start), doors = el('nav', null, 'doors');
    doors.setAttribute('aria-label', 'Ways in');
    const read = data.worlds.filter(w => !w.tags.includes('reference') && !w.tags.includes('oops')).length;
    doors.append(doorway('Walk the map', 'Click any box. See the way there, what opens it and what it’s for.', placeHref((lit || data.places[1]).id)),
        doorway('Open a world', read + ' worlds from books, with their people, places and scenes.', '/worlds'));
    if (data.trailOpen) doors.append(doorway('Go back over a book', 'Pick a turning point and see what led to it.', '/trail'));
    return [el('h1', 'A new life starts here', 'here-title'), el('p', 'In the Village, the green box on the map. Everything else opens from there.', 'lead'), doors, saveLine()];
}
function lifePanel() {
    const life = page.life, here = placeOf(data.places, life.here), out = [el('p', 'You are here', 'eyebrow')];
    const when = [life.name, life.day ? 'day ' + life.day : '', Number.isInteger(life.hour) ? clockText(life.hour * 60 + life.minute) : ''].filter(Boolean).join(', ');
    if (!here) {
        out.push(name('h1', page.elsewhere?.[0] || life.at, 'here-title'), el('p', when, 'lead'));
        const world = data.worlds.find(w => w.id === page.elsewhere?.[1]);
        const p = el('p', 'This map only covers the Village region, and you’re outside it. ');
        if (world) p.append(link('Open ' + world.title, '/worlds' + query({world: world.id})));
        return [...out, p, saveLine()];
    }
    out.push(name('h1', here.name, 'here-title'), el('p', when, 'lead'));
    if (life.journey) out.push(el('p', 'On the way to ' + (placeOf(data.places, life.journey.to)?.name || life.journey.to) + ', ' + minutesText(life.journey.minutes) + ' to go.'));
    const fights = foldedFights(data.places), walks = [...walksFrom(data.places, here.id, life.open)].filter(([id]) => id !== here.id && !fights.has(id)).sort((a, b) => a[1].minutes - b[1].minutes);
    out.push(el('h2', walks.length ? 'You can reach ' + plural(walks.length, 'place') : 'Nowhere else is open yet'), walkList(walks.map(([id, w]) => ({id, minutes: w.minutes}))));
    const next = nextToOpen(data.places, life).slice(0, 3);
    if (next.length) {
        const list = el('ul', null, 'next');
        for (const {place, step} of next) {
            const item = el('li');
            item.append(link(place.name, placeHref(place.id)), el('span', stepText(step, data.places)));
            list.append(item);
        }
        out.push(el('h2', 'Next to open'), list);
    }
    out.push(saveLine());
    return out;
}
// Long lists fold after six.
function walkList(rows) {
    const list = el('ul', null, 'walks'), lit = litPlaces();
    rows.forEach(({id, minutes}, n) => {
        const item = el('li'), a = link(placeOf(data.places, id).name, placeHref(id), lit.has(id) ? 'is-lit' : '');
        item.append(a, el('span', minutesText(minutes)));
        item.hidden = n >= 6;
        list.append(item);
    });
    if (rows.length <= 6) return list;
    const box = el('div');
    box.append(list, button('Show all ' + rows.length, event => {
        for (const item of list.children) item.hidden = false;
        list.children[6].querySelector('a').focus();
        event.target.remove();
    }, 'text-button'));
    return box;
}
function choiceRow(choice) {
    const row = el('div', null, 'choice');
    row.append(name('strong', choice.title));
    if (choice.line) row.append(el('p', choice.line));
    const from = el('p', null, 'small');
    if (choice.from) {
        from.append('Grew from ');
        from.append(data.worlds.some(w => w.id === choice.fromWorld) ? link(choice.from, '/worlds' + query({world: choice.fromWorld})) : choice.from);
    }
    const acts = el('p', null, 'acts');
    const play = playFor(choice, data.choices, data.places);
    acts.append(outside(link(play.text, play.href)));
    if (choice.source) acts.append(link('See the passage', '/classic#idea/' + choice.idea));
    // The book itself, when someone has gone back over that very volume.
    const reading = data.trailOpen && readingFor(choice, data.worlds);
    if (reading) from.append('. ', link('See its turning points', '/trail' + query({book: reading.book})));
    row.append(acts, ...(choice.from ? [from] : []));
    return row;
}
function placePanel(place, person) {
    const context = {places: data.places, life: page.life, start: data.start}, out = [];
    out.push(link(page.life ? '‹ Your life' : '‹ Start', '/', 'back'), name('h1', place.name));
    if (place.about) out.push(el('p', place.about, 'about'));
    const answers = el('dl', null, 'answers');
    for (const [question, answer] of [['Where it is', whereText(place, context)], ['What opens it', opensText(place, context)], ['What it’s for', purposeText(place, data.places)]])
        answers.append(el('dt', question), el('dd', answer));
    out.push(answers);
    const choices = data.choices.filter(c => c.place === place.id);
    if (choices.length) {
        const box = el('section', null, 'lit');
        box.append(el('h2', choices.length === 1 ? 'A choice from a book' : choices.length + ' choices from books'), ...choices.map(choiceRow));
        out.push(box);
    }
    const fights = [...foldedFights(data.places)].filter(([, at]) => at === place.id).map(([id]) => placeOf(data.places, id));
    if (fights.length) {
        const list = el('ul', null, 'next');
        for (const fight of fights) {
            const item = el('li');
            item.append(link(fight.name.replace(/!$/, ''), placeHref(fight.id)), el('span', opensText(fight, context)));
            list.append(item);
        }
        out.push(el('h2', 'One-off fights here'), list);
    }
    if (place.people.length) {
        const list = el('ul', null, 'people');
        for (const who of place.people) {
            const item = el('li');
            if (who.id === person) item.className = 'is-asked';
            item.append(el('strong', who.name), el('span', [who.role, who.trader ? 'keeps a shop' : ''].filter(Boolean).join(', ')),
                el('small', who.met ? 'At any hour' : 'You meet them later'));
            list.append(item);
        }
        out.push(el('h2', 'Who is there'), list);
    }
    const hours = hoursAt(place, data.hours, page.life);
    if (hours.length) {
        const list = el('ul', null, 'people');
        for (const row of hours) {
            const item = el('li', null, row.now ? 'is-now' : '');
            item.append(el('strong', row.what), el('span', row.who), el('small', row.when + (row.now ? ' · now' : '')));
            list.append(item);
        }
        out.push(el('h2', 'When things happen'), list);
    }
    const oops = el('p', null, 'in-oops');
    oops.append(el('b', 'In OOPS '), choices.length ? 'You can walk here, and ' + plural(choices.length, 'choice') + ' from a book ' + (choices.length === 1 ? 'is' : 'are') + ' played here.'
        : 'None of the book choices happen here yet.');
    out.push(oops);
    if (place.routes.length) out.push(el('h2', 'Walks from here'), walkList(place.routes.filter(r => !fights.some(f => f.id === r.id)).sort((a, b) => a.minutes - b.minutes)));
    return out;
}

// ---- a save, read in this page and nowhere else
async function openSave(file) {
    if (!data) return;
    say('Reading your save');
    try {
        if (file.size > 24e6) throw Error('That file is too big to be a save.');
        const text = (await file.text()).trim(), reader = await import('/home-save.js');
        const save = text.startsWith('{') ? reader.validateSaveEnvelope(JSON.parse(text), reader.game_version) : reader.decodeSaveFile(text, reader.game_version);
        const life = readLife(save, data.places);
        // The whole list comes down, so the server never learns which place was asked about.
        page.elsewhere = life.here ? null : (await (await fetch('/home-elsewhere')).json())[life.at] || null;
        page.life = life;
        page.saveName = file.name;
        page.map = null;
        go('/');
        document.querySelector('.here-title')?.setAttribute('tabindex', '-1');
        document.querySelector('.here-title')?.focus({preventScroll: true});
        say('You are at ' + (page.elsewhere?.[0] || life.here || life.at));
    } catch (error) {
        const box = document.querySelector('.save') || document.querySelector('.side') || main;
        box.querySelector('.fault')?.remove();
        const why = error instanceof SyntaxError ? 'The file isn’t a save.' : error.message;
        const fault = el('p', 'That save couldn’t be opened. ' + why, 'fault');
        fault.setAttribute('role', 'alert');
        box.append(fault);
    }
}
function forget() {
    Object.assign(page, {life: null, elsewhere: null, saveName: '', map: null});
    go('/', {replace: true});
    say('The save is forgotten.');
}
const note = document.querySelector('.drop-note');
const holdsFile = event => [...event.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', event => { if (holdsFile(event)) { event.preventDefault(); note.hidden = false; } });
addEventListener('dragleave', event => { if (!event.relatedTarget) note.hidden = true; });
addEventListener('drop', event => {
    if (!holdsFile(event)) return;
    event.preventDefault();
    note.hidden = true;
    if (event.dataTransfer.files[0]) openSave(event.dataTransfer.files[0]);
});

// ---- the shelf of worlds
const groupsOf = () => [['all', 'All worlds', () => true], ['', 'Genre & theme'], ...data.genres.map(([id, label]) => [id, label, w => w.tags.includes(id)]),
    ['', 'In this Atlas'], ['play', 'Playable in OOPS', w => !!w.game], ['trails', 'Has turning points', w => w.trails.length > 0], ['reference', 'Other games', w => w.tags.includes('reference')]];
function showWorlds() {
    const params = new URLSearchParams(location.search), asked = data.worlds.find(w => w.id === params.get('world'));
    const groups = groupsOf().map(([id, label, test]) => ({id, label, rows: test ? data.worlds.filter(test) : null})).filter(g => !g.rows || g.rows.length);
    const group = groups.find(g => g.rows && g.id === params.get('group')) || groups.find(g => g.rows && g.id !== 'all' && (asked ? g.rows.includes(asked) : g.id === 'scheme')) || groups[0];
    const rows = [...group.rows].sort((a, b) => (b.trails.length > 0) - (a.trails.length > 0) || !!b.game - !!a.game || a.title.localeCompare(b.title));
    const world = asked && rows.includes(asked) ? asked : rows[0];
    const before = document.querySelector('.worlds'), keep = before && {shelf: before.querySelector('.shelf').scrollTop, titles: before.dataset.group === group.id ? before.querySelector('.titles').scrollTop : 0,
        focus: before.contains(document.activeElement) ? document.activeElement.getAttribute('href') : ''};
    const root = el('div', null, 'worlds'), shelf = el('nav', null, 'shelf'), titles = el('nav', null, 'titles'), side = el('aside', null, 'side');
    root.dataset.group = group.id;
    shelf.setAttribute('aria-label', 'Kinds of world');
    titles.setAttribute('aria-label', group.label);
    side.setAttribute('aria-label', world.title);
    for (const g of groups) {
        if (!g.rows) { shelf.append(el('h2', g.label)); continue; }
        const a = link(g.label, '/worlds' + query({group: g.id}));
        a.append(el('small', String(g.rows.length)));
        if (g === group) a.setAttribute('aria-current', 'true');
        shelf.append(a);
    }
    titles.append(el('h1', group.label));
    for (const w of rows) {
        const a = link('', '/worlds' + query({group: group.id, world: w.id}), 'title-row');
        a.append(name('strong', w.title), el('small', [w.trails.length ? 'Turning points' : '', w.game ? 'Playable' : '', w.scenes ? plural(w.scenes, 'scene') : ''].filter(Boolean).join(' · ') || (w.tags.includes('reference') || w.tags.includes('oops') ? 'Map only' : 'Not read closely yet')));
        if (w === world) a.setAttribute('aria-current', 'true');
        titles.append(a);
    }
    side.append(...worldPanel(world));
    root.append(shelf, titles, side);
    main.replaceChildren(root);
    if (keep) {
        shelf.scrollLeft = 0;
        shelf.scrollTop = keep.shelf;
        titles.scrollTop = keep.titles;
        if (keep.focus) [...root.querySelectorAll('a')].find(a => a.getAttribute('href') === keep.focus)?.focus({preventScroll: true});
    }
    const row = titles.querySelector('[aria-current]');
    if (row.offsetTop < titles.scrollTop || row.offsetTop + row.offsetHeight > titles.scrollTop + titles.clientHeight) titles.scrollTop = row.offsetTop - titles.clientHeight / 3;
    if (asked && innerWidth < 860) side.scrollIntoView({block: 'start'});
    document.title = world.title + ' · World atlas';
}
function worldPanel(world) {
    const out = [name('h1', world.title)], old = view => '/classic#world/' + world.id + '/' + view;
    if (world.id === 'village') return [...out, el('p', 'The region every ordinary OOPS life starts in.', 'about'), link('Open the map', '/', 'main-link')];
    if (world.trails.length) {
        const box = el('section');
        box.append(el('h2', 'Turning points'));
        for (const t of world.trails) box.append(link(t.title.replaceAll('’', "'"), '/trail' + query({book: t.book}), 'main-link'));
        out.push(box);
    }
    if (world.opens) {
        const box = el('section'), people = el('div', null, 'cast');
        box.append(el('h2', 'Where chapter one opens'), name('p', world.opens.place, 'opening'));
        for (const [id, name] of world.opens.people) people.append(link(name, old('things') + '/' + encodeURIComponent(id)));
        box.append(people);
        out.push(box);
    }
    const counts = el('nav', null, 'counts');
    counts.setAttribute('aria-label', 'Inside ' + world.title);
    for (const [view, label, count] of [['people', 'People', world.people], ['places', 'Places', world.places], ['reader-scenes', 'Scenes', world.scenes]]) {
        if ((!count && !world.limited) || !world.views.includes(view)) continue;
        const a = link(label, old(view));
        if (!world.limited) a.append(el('small', count.toLocaleString('en-US')));
        counts.append(a);
    }
    if (counts.childElementCount) out.push(el('h2', world.limited ? 'Up to your chapter' : 'Look inside'), counts);
    else if (world.views.length) out.push(el('p', world.note || 'Nobody has read this one closely yet.', 'about'), link('Open its older page', old(world.views[0]), 'main-link'));
    const here = data.choices.filter(c => world.id === 'lotm' && c.world === 'book.lotm.tingen'), grown = data.choices.filter(c => c.fromWorld === world.id && !here.includes(c));
    const game = el('section', null, 'in-oops');
    game.append(el('h2', 'In OOPS'));
    if (world.game) game.append(el('p', world.game.line), el('p', world.game.how, 'small'));
    if (here.length) game.append(folded(plural(here.length, 'choice') + ' from books ' + (here.length === 1 ? 'is' : 'are') + ' played here', here.map(choiceRow)));
    for (const c of grown) {
        const p = el('p');
        const play = playFor(c, data.choices, data.places);
        p.append(play.own ? outside(link(c.title, play.href)) : c.title, ' grew from this book');
        if (placeOf(data.places, c.place)) p.append('. It’s played at ', link(placeOf(data.places, c.place).name, placeHref(c.place)));
        p.append('.');
        if (!play.own) p.append(' ', outside(link(play.text, play.href)));
        game.append(p);
    }
    if (!world.limited && !world.game && !here.length && !grown.length) game.append(el('p', 'Nothing from it is in the game yet.'));
    out.push(game);
    return out;
}
function folded(label, nodes) {
    const box = el('details', null, 'fold');
    box.append(el('summary', label), ...nodes);
    return box;
}

// ---- one search box
const form = document.querySelector('.find'), input = form.querySelector('input'), found = document.getElementById('found');
let asked = 0, active = -1, waiting;
const options = () => [...found.querySelectorAll('a')];
function close() { found.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; }
function pick(n) {
    const rows = options();
    if (!rows.length) return;
    active = (n + rows.length) % rows.length;
    rows.forEach((row, i) => row.setAttribute('aria-selected', String(i === active)));
    rows[active].scrollIntoView({block: 'nearest'});
    input.setAttribute('aria-activedescendant', rows[active].id);
}
async function look() {
    const q = input.value.trim(), turn = ++asked;
    if (!q) return close();
    let rows = [], failed = false;
    try { rows = (await (await fetch('/home-find' + query({q}) + '&' + readingQuery())).json()).rows; } catch { failed = true; }
    if (turn !== asked) return;
    active = -1;
    input.removeAttribute('aria-activedescendant');
    found.replaceChildren();
    if (!rows.length) found.append(el('p', failed ? 'The search didn’t answer.' : 'Nothing here by that name.'));
    for (const row of [...rows, {kind: '', label: 'Search every record for ' + q, note: 'Slower', href: '/classic#find' + query({q})}]) {
        const a = link('', row.href);
        a.id = 'found-' + found.childElementCount;
        a.setAttribute('role', 'option');
        a.setAttribute('aria-selected', 'false');
        a.tabIndex = -1;
        a.append(name('strong', row.label), el('small', [row.kind, row.note].filter(Boolean).join(' · ')));
        found.append(a);
    }
    found.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    say(plural(rows.length, 'result'));
}
input.addEventListener('input', () => { clearTimeout(waiting); waiting = setTimeout(look, 90); });
input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); if (found.hidden) look(); else pick(active + 1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); pick(active < 0 ? -1 : active - 1); }
    if (event.key === 'Escape') close();
});
form.addEventListener('submit', async event => {
    event.preventDefault();
    clearTimeout(waiting);
    if (active < 0) await look();
    const row = options()[Math.max(0, active)];
    if (!row) return;
    row.click();
    close();
});
found.addEventListener('click', () => setTimeout(close));
form.addEventListener('focusout', event => { if (!form.contains(event.relatedTarget)) setTimeout(close, 120); });
addEventListener('keydown', event => {
    if (event.key === '/' && !/^(?:INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { event.preventDefault(); input.focus(); }
});

await openHome();
// Restoring the page after a rewind must keep the loaded life in memory
// while dropping any stale search suggestions, prices and place labels.
async function refreshScope() {
    if (scope === readingQuery()) return;
    ++asked;
    clearTimeout(waiting);
    close();
    found.replaceChildren();
    page.map = null;
    await openHome();
}
addEventListener('pageshow', e => { if (e.persisted) refreshScope(); });
addEventListener('storage', refreshScope);
