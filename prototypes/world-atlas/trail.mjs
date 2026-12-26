import {chapterName, chapterOf, el, lower, paragraphOf, placeOf} from './trail-dom.mjs';
import {eventPage, maybe, personPage, questionPage} from './trail-event.mjs';
import {guesses} from './trail-guess.mjs';
import {openTelling} from './trail-tell.mjs';

const main = document.getElementById('main'), side = document.getElementById('side');
const limitForm = document.getElementById('limit'), dialog = document.getElementById('passage');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 861px)');
const FIELDS = ['book', 'through', 'event', 'ask', 'person', 'read', 'sign', 'side', 'tell'];

const app = {state: readUrl(), books: [], data: null, link, selectSign, setRead, openPassage, jump, revealAll, showAll: false, setSide, nextSign, keepPlace, row: id => row(id),
    get guess() { return guesses(app.state.book); }, urlFor, tell, pressMoment, setSuspect, clearGuess, goSign};
let page = null, opener = null, turn = 0;

function readUrl() {
    const query = new URLSearchParams(location.search);
    const state = Object.fromEntries(FIELDS.map(field => [field, query.get(field) ?? '']));
    if (state.read !== 'second') state.read = 'first';
    if (state.side !== 'knew') state.side = 'did';
    if (!/^[1-9]\d{0,2}$/.test(state.tell)) state.tell = '';
    if (!/^[1-9]\d*$/.test(state.through)) state.through = '';
    return state;
}

function urlFor(changes = {}) {
    const next = {...app.state, ...changes}, query = new URLSearchParams();
    for (const field of FIELDS) if (next[field] && !['first', 'did'].includes(next[field])) query.set(field, next[field]);
    return '/trail' + (query.size ? '?' + query : '');
}

function link(changes, label, className) {
    return el('a', {href: urlFor(changes), class: className, text: label, onclick: event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault();
        go(changes);
    }});
}

/** Moving somewhere adds a Back step. Flipping or picking a sign only updates the address in place. */
function go(changes) {
    remember();
    history.pushState({}, '', urlFor({tell: '', ...changes}));
    app.state = readUrl();
    app.showAll = false;
    return show({top: true});
}
const remember = () => history.replaceState({...history.state, scroll: scrollY}, '', location.href);
const replaceUrl = () => history.replaceState({...history.state}, '', urlFor());

async function getJson(path) {
    const response = await fetch(path);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(body.error || 'The page could not be read.');
    return body;
}

async function show({top = false, scroll} = {}) {
    const mine = ++turn;
    const {book, through} = app.state;
    try {
        if (!book || !through || !app.books.length) app.books = (await getJson('/data/lore')).books;
        if (mine !== turn) return;
        if (!book || !through) {
            app.data = null;
            draw(book ? askLimit(book) : shelf());
        } else {
            if (app.data?.book !== book || String(app.data.limit) !== through) {
                const data = await getJson(`/data/lore/${encodeURIComponent(book)}?through=${through}`);
                if (mine !== turn) return;
                const {chapters, parts} = app.books.find(item => item.book === book);
                app.data = {...data, chapters, parts: parts.map((part, index) => ({...part, title: data.parts[index]?.title ?? ''})), questions: nameQuestions(data.questions)};
                app.state.through = String(data.limit);
                followQuestion();
            }
            // With room for both, open on the latest turning point that has a second reading.
            if (!app.state.event && !app.state.ask && !app.state.person && wide.matches) {
                const {events, questions} = app.data;
                app.state.event = (events.filter(event => event.hints.length).at(-1) ?? events.at(-1))?.id ?? '';
                if (!app.state.event) app.state.ask = questions[0]?.id ?? '';
            }
            replaceUrl();
            draw(bookPage());
        }
    } catch (error) {
        if (mine !== turn) return;
        app.data = null;
        draw(el('article', {class: 'event'}, el('h1', {text: 'Nothing to open here'}), el('p', {class: 'what', text: error.message}),
            el('p', {}, link({book: '', through: '', event: '', ask: '', person: '', sign: ''}, 'See all books'))));
    }
    if (scroll !== undefined) scrollTo(0, scroll);
    else if (app.state.sign && !top) row(app.state.sign)?.scrollIntoView({block: 'center'});
    else if (top) { scrollTo(0, 0); main.focus({preventScroll: true}); }
}

/** A question is known by where the book raises it. */
const nameQuestions = questions => questions.map((question, index) => {
    const twin = questions.slice(0, index).filter(other => other.at === question.at).length;
    return {...question, id: question.at + (twin ? '-' + (twin + 1) : '')};
});

/** Moving the limit across a turning point keeps the reader on it: its title on one side, its question on the other. */
let followed = null;
function followQuestion() {
    const {state, data} = app;
    if (state.event && !data.events.some(event => event.id === state.event) && followed) {
        const question = data.questions.find(item => item.text === followed.text && item.at === followed.at);
        if (question) Object.assign(state, {event: '', ask: question.id});
    } else if (state.ask && !data.questions.some(item => item.id === state.ask)) {
        const event = data.events.find(item => followed ? item.teaser === followed.text && item.askedFrom === followed.at : item.askedFrom === state.ask);
        if (event) Object.assign(state, {event: event.id, ask: ''});
    }
}

function draw(node) {
    telling?.remove();
    telling = null;
    page = node;
    drawSide();
    drawLimit();
    main.replaceChildren(node);
    document.title = (node.querySelector('h1')?.textContent ?? 'How did it come to this?') + ' · World atlas';
    document.body.dataset.at = !app.data ? 'shelf' : app.state.event || app.state.ask || app.state.person ? 'reading' : 'list';
    settleRead();
    settleSide();
    page.updateGuess?.();
    evenRows();
    markSign();
    if (app.state.tell) startTelling();
}

function bookPage() {
    const {events, questions, people} = app.data, {event: eventId, ask, person: personId} = app.state;
    if (personId) {
        const person = people.find(item => item.id === personId);
        return person ? personPage(app, person) : notYet('Nobody by that name yet', 'You have not met them in the chapters you have read.');
    }
    const question = ask && questions.find(item => item.id === ask);
    if (question) return questionPage(app, question);
    if (!events.length && !questions.length) return notYet('No turning points yet', 'There is nothing to look back from in the chapters you have read.');
    if (!eventId && !ask) return el('p', {class: 'quiet pick', text: 'Pick a turning point.'});
    const event = events.find(item => item.id === eventId);
    if (!event) return notYet('Not in what you have read', 'Read a little further, or pick another turning point.');
    return eventPage(app, event);
}

const notYet = (title, text) => el('article', {class: 'event'}, el('header', {class: 'title'}, el('h1', {text: title}), el('p', {class: 'what', text})));

function shelf() {
    return el('article', {class: 'shelf'}, el('h1', {text: 'How did it come to this?'}),
        el('p', {class: 'what', text: 'Take one turning point in a book you know. Read the moments before it the way you first did, then read them again knowing how it ends.'}),
        app.books.length ? el('ul', {class: 'branch'}, app.books.map(book => el('li', {}, link({book: book.book, through: '', event: '', ask: '', person: '', sign: '', read: 'first'}, book.title, 'name'),
            el('small', {text: book.parts.length ? `${book.parts.length} books` : `${book.chapters.toLocaleString('en-US')} chapters`}))))
            : el('p', {class: 'quiet', text: 'No books have been read this way yet.'}));
}

function askLimit(key) {
    const book = app.books.find(item => item.book === key);
    if (!book) return notYet('No such book', 'It may have been moved.');
    return el('article', {class: 'shelf ask'}, el('p', {class: 'quiet', text: book.title}), el('h1', {text: 'How far have you read?'}),
        el('p', {class: 'what', text: 'Nothing past that point is shown anywhere on this page.'}),
        el('p', {}, el('button', {type: 'button', class: 'choice', onclick: () => go({through: String(book.chapters)}), text: 'All of it'})),
        limitFields(el('form', {class: 'limit'}), book, null));
}

/** Book and chapter as printed when the file covers a series, one running number otherwise. */
function limitFields(form, {parts, chapters}, through) {
    const inBook = placeOf(parts, through ?? 1);
    let part = inBook.part ? parts[inBook.part - 1] : {from: 1, to: chapters};
    const size = () => part.to - part.from + 1;
    const total = el('span', {class: 'of', text: 'of ' + size().toLocaleString('en-US')});
    const input = el('input', {type: 'number', min: 1, max: size(), step: 1, inputmode: 'numeric', required: true, 'aria-label': 'Chapter you have read to', value: through ? inBook.chapter : ''});
    const send = event => {
        event?.preventDefault();
        const chapter = Math.min(size(), Math.max(1, Math.round(Number(input.value)) || (through ? inBook.chapter : size())));
        const next = String(part.from + chapter - 1);
        input.value = chapter;
        const current = app.data?.events.find(item => item.id === app.state.event);
        followed = current?.teaser ? {text: current.teaser, at: current.askedFrom} : app.data?.questions.find(item => item.id === app.state.ask) ?? null;
        if (next !== app.state.through) go({through: next, sign: ''}).then(() => limitForm.querySelector('input')?.focus());
    };
    form.replaceChildren();
    form.append(el('span', {text: through ? 'Read to' : 'Only to'}));
    if (inBook.part) {
        form.append(el('select', {'aria-label': 'Book you have read to', onchange: event => {
            part = parts[event.target.value];
            input.max = size(); input.value = size(); total.textContent = 'of ' + size().toLocaleString('en-US');
            if (through) send();
        }}, parts.map((item, index) => el('option', {value: index, selected: item === part, text: `Book ${index + 1}` + (item.title ? `, ${item.title}` : '')}))));
    }
    form.append(el('label', {}, 'chapter ', input), total);
    if (!through) form.append(el('button', {type: 'submit', class: 'choice', text: 'Start there'}));
    form.onsubmit = send;
    if (through) input.addEventListener('change', send);
    return form;
}

function drawLimit() {
    limitForm.hidden = !app.data;
    if (app.data) limitFields(limitForm, app.data, app.data.limit);
}

/** Some books were reread only in chosen chapters. Counted within what the reader has reached. */
function rereadLine({reread, limit, chapters}) {
    const done = reread?.chapters?.length ?? 0;
    if (!reread || done >= reread.of) return '';
    const of = reread.of.toLocaleString('en-US');
    return `Reread so far: ${done.toLocaleString('en-US')} of ${limit < chapters ? `the ${of} chapters you have read` : `${of} chapters`}. Signs elsewhere are missing.`;
}

function drawSide() {
    side.hidden = !app.data;
    if (!app.data) return;
    const {events, questions, people, title, parts} = app.data, reread = rereadLine(app.data);
    const item = (target, label, className, detail) => {
        const node = link({event: '', ask: '', person: '', sign: '', ...target}, label, className);
        if (!app.state.person && (target.event ? target.event === app.state.event : target.ask === app.state.ask)) node.setAttribute('aria-current', 'page');
        if (detail) node.prepend(el('small', {text: detail}));
        return el('li', {}, node);
    };
    side.replaceChildren(
        el('div', {class: 'book'}, link({event: '', ask: '', person: '', sign: ''}, title),
            reread ? el('p', {class: 'reread', text: reread}) : ''),
        el('h2', {text: 'Turning points'}),
        events.length ? el('ol', {class: 'turns'}, events.map(event => item({event: event.id}, event.title, 'done', chapterName(parts, chapterOf(event.at)))))
            : el('p', {class: 'quiet', text: 'None reached yet.'}),
        questions.length ? el('h2', {text: 'Still open'}) : '',
        questions.length ? el('ul', {class: 'turns'}, questions.map(question => item({ask: question.id}, question.text, 'question'))) : '',
        people.length ? el('h2', {text: 'People'}) : '',
        people.length ? el('ul', {class: 'cast'}, people.map(person => {
            const node = link({person: person.id, event: '', ask: '', sign: ''}, person.name);
            if (person.id === app.state.person) node.setAttribute('aria-current', 'page');
            return el('li', {}, node);
        })) : '',
        app.guess.any() ? el('p', {class: 'forget'}, el('button', {type: 'button', class: 'textlink', text: 'Clear my guesses in this book', onclick: () => { app.guess.clearAll(); refreshGuess(); main.focus({preventScroll: true}); }})) : '');
    const here = side.querySelector('[aria-current]');
    if (here && wide.matches) {
        const box = here.getBoundingClientRect(), frame = side.getBoundingClientRect();
        if (box.bottom > frame.bottom || box.top < frame.top + 90) side.scrollTop += box.top - frame.top - frame.height / 2;
    }
}

const row = id => main.querySelector(`[data-id="${CSS.escape(id)}"]`);

/** Hides what the first reading must not say from screen readers too. */
function settleRead() {
    const second = app.state.read === 'second';
    for (const node of main.querySelectorAll('.note, .elsewhere')) {
        if (node.closest('[data-read]')) node.inert = !second;
    }
}

/** Room for a second reading is kept beside every moment alike, so the gaps in the first reading give nothing away. */
function evenRows() {
    const lines = main.querySelector('.moments');
    if (!lines) return;
    const tallest = Math.max(0, ...[...lines.querySelectorAll('.meaning')].map(note => note.offsetHeight));
    // Never less than a line and the reader's own note under it.
    lines.style.setProperty('--room', wide.matches && page.dataset.read ? Math.max(54, Math.min(tallest, 108)) + 'px' : '0px');
}

function setSide(value) {
    app.state.side = value;
    for (const node of main.querySelectorAll('.balance')) node.dataset.side = value;
    settleSide();
    replaceUrl();
}
const settleSide = () => {
    for (const node of main.querySelectorAll('.balance .did')) node.inert = app.state.side === 'knew';
    for (const node of main.querySelectorAll('.balance .knew')) node.inert = app.state.side !== 'knew';
};

/** Runs a change that alters the height of the page and leaves the line being read where it was. */
function keepPlace(change) {
    const bar = main.querySelector('.bar').getBoundingClientRect().bottom;
    const anchor = [...main.querySelectorAll('.moment.sign')].find(item => item.getBoundingClientRect().bottom > bar + 4);
    const before = anchor?.getBoundingClientRect().top;
    change();
    if (anchor && before < innerHeight) scrollBy(0, anchor.getBoundingClientRect().top - before);
}

/** On to the next sign, from the one in focus, else from the top of what is in view. */
function nextSign(step) {
    const signs = [...main.querySelectorAll('.moment.sign')];
    if (!signs.length) return;
    if (app.state.read !== 'second') return;
    const bar = main.querySelector('.bar').getBoundingClientRect().bottom;
    const from = signs.findIndex(item => item.classList.contains('at'));
    const seen = from >= 0 && signs[from].getBoundingClientRect().bottom > bar && signs[from].getBoundingClientRect().top < innerHeight;
    let next = seen ? from + step : signs.findIndex(item => item.getBoundingClientRect().top > bar);
    if (!seen && step < 0) next -= 1;
    next = Math.max(0, Math.min(signs.length - 1, next < 0 && step > 0 ? 0 : next));
    for (const item of signs) item.classList.toggle('at', item === signs[next]);
    signs[next].scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'});
    signs[next].querySelector('.passage').focus({preventScroll: true});
}

function setRead(value) {
    if (value === app.state.read || !page) return;
    app.state.read = value;
    const rows = [...main.querySelectorAll('.moment')];
    const fold = innerHeight, bar = main.querySelector('.bar').getBoundingClientRect().bottom;
    const folded = page.classList.contains('folded');
    const anchor = rows.find(item => (!folded || item.matches('.sign')) && item.getBoundingClientRect().bottom > bar + 4);
    const before = anchor?.getBoundingClientRect().top;
    // Knowing the end runs backwards: what is nearest the event lights first.
    for (const item of [...rows, main.querySelector('.arrival')].filter(Boolean)) {
        const top = item.getBoundingClientRect().top;
        const seen = top < fold && top > -200;
        item.style.setProperty('--late', seen && value === 'second' && !calm.matches ? Math.round((1 - top / fold) * 620) + 'ms' : '0ms');
    }
    page.dataset.read = value;
    settleRead();
    markSign();
    if (anchor && before > bar - 200 && before < fold) scrollBy(0, anchor.getBoundingClientRect().top - before);
    page.updateSummary();
    replaceUrl();
}

function revealAll() {
    const known = new Set([...main.querySelectorAll('.moment')].map(item => item.dataset.id)), top = scrollY;
    app.showAll = true;
    draw(bookPage());
    scrollTo(0, top);
    [...main.querySelectorAll('.moment')].find(item => !known.has(item.dataset.id))?.querySelector('.passage').focus();
}

/** In the first reading a press marks a moment. In the second it opens what the moment meant. */
function pressMoment(moment) {
    if (page.dataset.read === 'second') return selectSign(moment.id);
    app.guess.toggle(page.guessKey, moment.at);
    refreshGuess();
}
function setSuspect(id) { app.guess.suspect(page.guessKey, id); refreshGuess(); }
function clearGuess() {
    app.guess.clear(page.guessKey);
    refreshGuess();
    main.querySelector('.guess select, .passage')?.focus({preventScroll: true});
}
function refreshGuess() {
    page.updateGuess?.();
    markSign();
    const top = side.scrollTop;
    drawSide();
    side.scrollTop = top;
}
function goSign(id) {
    app.state.sign = id;
    markSign();
    replaceUrl();
    row(id).scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'});
    row(id).querySelector('.passage').focus({preventScroll: true});
}

let telling = null;
/** Opening adds one Back step. Moving through it only changes the address in place. */
function tell(step) {
    remember();
    app.state.tell = String(step);
    history.pushState({opened: true}, '', urlFor());
    startTelling();
}
function startTelling() {
    const event = app.data?.events.find(item => item.id === app.state.event);
    if (!event || app.state.person || !(event.hints.length || event.chain.length)) { app.state.tell = ''; return replaceUrl(); }
    telling = openTelling({event, data: app.data, isMaybe: maybe, start: Number(app.state.tell) - 1,
        onStep: index => { app.state.tell = String(index + 1); replaceUrl(); },
        onLeave: () => {
            telling = null;
            if (!app.state.tell) return;
            app.state.tell = '';
            if (history.state?.opened) history.back(); else replaceUrl();
            main.querySelector('.tell')?.focus({preventScroll: true});
        }});
}

function selectSign(id) {
    app.state.sign = app.state.sign === id ? '' : id;
    markSign();
    replaceUrl();
}

function markSign() {
    for (const item of main.querySelectorAll('.moment')) {
        const second = page.dataset.read === 'second', open = second && item.dataset.id === app.state.sign, button = item.querySelector('.passage');
        item.classList.toggle('open', open);
        button.toggleAttribute('aria-expanded', second);
        button.toggleAttribute('aria-pressed', !second);
        button.setAttribute(second ? 'aria-expanded' : 'aria-pressed', String(second ? open : item.classList.contains('marked')));
    }
}

function jump(id) {
    const target = document.getElementById(id);
    target.scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth'});
    target.tabIndex = -1;
    target.focus({preventScroll: true});
}

async function openPassage(at, from) {
    opener = from;
    const text = document.getElementById('passage-text');
    document.getElementById('passage-title').textContent = `${chapterName(app.data.parts, chapterOf(at))}, paragraph ${paragraphOf(at)}`;
    text.replaceChildren(el('p', {class: 'quiet', text: 'Opening…'}));
    dialog.showModal();
    try {
        const query = new URLSearchParams({book: app.state.book, at, through: app.state.through});
        const found = await getJson('/data/passage?' + query);
        text.replaceChildren(...found.text.map(item => el('p', {class: item.paragraph === found.paragraph ? 'cited' : 'near', text: item.text})));
    } catch (error) {
        text.replaceChildren(el('p', {text: error.message}));
    }
}

document.getElementById('passage-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { document.getElementById('passage-text').replaceChildren(); opener?.focus(); });
document.getElementById('books-link').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    go({book: '', through: '', event: '', ask: '', person: '', sign: '', read: 'first'});
});
main.addEventListener('keydown', event => {
    if (!event.target.matches('.passage') || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const all = [...main.querySelectorAll('.passage')].filter(item => item.offsetParent);
    const next = all[all.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next) { event.preventDefault(); next.focus(); }
});
addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || dialog.open || telling || event.target.matches('input:not([type=radio]), select, textarea')) return;
    const step = {n: 1, p: -1}[event.key.toLowerCase()];
    if (step && app.state.read === 'second' && main.querySelector('.moment.sign')) { event.preventDefault(); nextSign(step); }
});
const tools = document.querySelector('.tools');
document.addEventListener('pointerdown', event => { if (!tools.contains(event.target)) tools.open = false; });
tools.addEventListener('keydown', event => { if (event.key === 'Escape') { tools.open = false; tools.querySelector('summary').focus(); } });
tools.addEventListener('focusout', event => { if (event.relatedTarget && !tools.contains(event.relatedTarget)) tools.open = false; });
addEventListener('popstate', event => {
    const before = urlFor({tell: ''});
    app.state = readUrl();
    // Closing or reopening the telling is not a new page: leave what is underneath alone.
    if (app.data && urlFor({tell: ''}) === before) {
        if (app.state.tell && !telling) startTelling();
        else if (!app.state.tell && telling) telling.close();
        return;
    }
    show({scroll: event.state?.scroll ?? 0});
});
addEventListener('pagehide', remember);
addEventListener('resize', evenRows);
history.scrollRestoration = 'manual';
show({scroll: history.state?.scroll});
