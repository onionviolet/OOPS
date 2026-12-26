/** One person, one moment. On the left only what the book has shown them knowing by then, on the right what was so.
 *  The lanes put everyone in the same turning point on one line of chapters, so stepping from one to the next keeps the moment. */
import {chapterOf, curl, el, lower, pixel, plainPlaces} from './trail-dom.mjs';
import {visits} from './trail-guess.mjs';
import {LEFT_OUT, askedLine, knowing, knowSwitch, nameFor} from './trail-known.mjs';
import {axisMarks, chapterName, drag, drawLimit, main, openBook, pathTo, plainLink, read, shortPlace, side, svg, trouble} from './arcs-shared.mjs';
import {misleads, room, spot} from './arcs-shape.mjs';
import {alsoOnMind, changes, deed, lens, matterAt, matters, mind, missed, momentOf, opening, order, partIn, past, readMoment, signsBy, writeMoment} from './shoes-then.mjs';

const query = new URLSearchParams(location.search);
const state = Object.fromEntries(['book', 'through', 'person', 'at', 'event'].map(field => [field, query.get(field) ?? '']));
const ROLE = {mover: 'Made it happen', helper: 'Helped', unwitting: 'Helped without knowing', blocker: 'Stood in the way', target: 'It was done to them', bystander: 'Stood by'};
let data = null, every = [], book = null, who = '', then = null, matter = null, size = null, sorted = [], scale = null, dragging = false;
let lanes, art, handle, tip, axis, names, title, head, panes, also;

const personById = id => data.people.find(person => person.id === id);
/** Who they turn out to be is an answer too. It waits until every turning point they had a part in is answered. */
const settled = person => every.every(event => data.events.includes(event) || !partIn(event, person.id));
const nameOf = person => person.nameAfter && settled(person) && past(person.after, then) ? person.nameAfter : person.name;
const place = chapter => chapterName(data.parts, chapter);
const words = text => plainPlaces(data.parts, text);
const trail = fields => pathTo('/trail', {book: state.book, through: data.limit, ...fields});
const here = changes => pathTo('/shoes', {book: state.book, through: data.limit, person: who, at: writeMoment(then), event: matter?.id, ...changes});
const keep = () => history.replaceState(history.state, '', here({}));
const at = moment => moment.paragraph === Infinity ? moment.chapter : moment.chapter - 1 + moment.paragraph / (moment.paragraph + 80);
const goTo = (moment, label) => el('button', {type: 'button', class: 'textlink', onclick: () => { move(moment); handle.focus({preventScroll: true}); }, text: label});

/** The earliest the book shows, first. Those it never dates come last. */
function lineUp(event) {
    return [...event.roles].sort((a, b) => !a.knewAt - !b.knewAt || (a.knewAt ? order(momentOf(a.knewAt), momentOf(b.knewAt)) : 0));
}

function move(moment) {
    then = {chapter: Math.max(1, Math.min(data.limit, moment.chapter)), paragraph: moment.paragraph};
    settle(matterAt(data.events, who, then, matter));
}
function wear(person) {
    if (person === who) return;
    who = person;
    settle(partIn(matter, who) ? matter : matterAt(data.events, who, then, null), true);
}
function settle(next, turned = false) {
    const changed = next !== matter;
    matter = next;
    if (changed || turned) sorted = matter ? lineUp(matter) : [];
    if (changed) drawNames();
    draw(); write(turned || changed); drawSide(); keep();
}

/* The lanes */
const x = value => scale.x(value) * (size.width - 14) + 4;
function measure() { size = {width: art.clientWidth, height: art.clientHeight, row: parseFloat(getComputedStyle(lanes).getPropertyValue('--row')), lift: parseFloat(getComputedStyle(lanes).getPropertyValue('--lift'))}; }
function drawNames() {
    names.replaceChildren(el('li', {class: 'sv-book', text: 'The book itself'}), ...sorted.map(role => el('li', {},
        el('button', {type: 'button', 'data-who': role.who, onclick: () => wear(role.who), onkeydown: event => {
            const all = [...names.querySelectorAll('button')], to = all[all.indexOf(event.target) + {ArrowDown: 1, ArrowUp: -1}[event.key]];
            if (to) { event.preventDefault(); to.focus(); wear(to.dataset.who); }
        }, text: personById(role.who).name}))));
    const most = Math.max(1, ...matters(data.events, who).map(event => event.roles.length));
    lanes.style.setProperty('--rows', Math.max(most, sorted.length) + 1);
    lanes.style.setProperty('--here', sorted.length);
}
function draw() {
    if (!matter) return;
    measure();
    // The scale holds still under a moving handle and settles when it is let go.
    if (!dragging || !scale) scale = lens(matter, data.limit);
    const edges = [x(scale.from), x(scale.to)];
    const end = x(spot(matter.at)), now = x(at(then)), mid = index => index * size.row + size.lift, bottom = mid(sorted.length) + 12, parts = [];
    names.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.who === who)));
    const mine = sorted.findIndex(role => role.who === who) + 1;
    if (mine) parts.push(svg('path', {class: 'sv-mine', d: `M0 ${mid(mine)}H${size.width}`}));
    for (let index = 0; index <= sorted.length; index++) if (index !== mine) parts.push(svg('path', {class: 'sv-rule', d: `M${edges[0]} ${mid(index)}H${edges[1]}`}), svg('path', {class: 'sv-rule far', d: `M0 ${mid(index)}H${edges[0]}M${edges[1]} ${mid(index)}H${size.width}`}));
    for (const hint of matter.hints) parts.push(svg('circle', {class: ['sv-sign', misleads(hint) && 'bad', past(hint.at, then) && 'past'].filter(Boolean).join(' '), cx: x(spot(hint.at)), cy: mid(0), r: 4}));
    sorted.forEach((role, index) => {
        const y = mid(index + 1), own = role.who === who ? ' mine' : '';
        if (!role.knewAt) return parts.push(svg('circle', {class: 'sv-know unsaid' + own, cx: end, cy: y, r: 4}));
        const from = x(spot(role.knewAt)), seen = past(role.knewAt, then), early = from <= end;
        parts.push(svg('path', {class: early ? 'sv-held' : 'sv-late', d: `M${from} ${y}H${end}`}));
        if (early && seen) parts.push(svg('path', {class: 'sv-held past' + own, d: `M${from} ${y}H${Math.min(end, now)}`}));
        parts.push(svg('circle', {class: 'sv-know' + (seen ? ' past' : '') + own, cx: from, cy: y, r: role.who === who ? 5.5 : 4}));
    });
    parts.push(svg('path', {class: 'sv-end' + (past(matter.at, then) ? ' past' : ''), d: `M${end} ${mid(0) - 12}V${bottom}`}), svg('rect', {class: 'sv-turn' + (past(matter.at, then) ? ' past' : ''), x: end - 5, y: mid(0) - 5, width: 10, height: 10}));
    art.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
    art.replaceChildren(...parts);
    lanes.style.setProperty('--foot', bottom + 'px');
    main.querySelector('.sv-key').textContent = 'Each dot marks where the book first shows what was in that person’s mind.' + (scale.squeezed ? ' The dotted stretches are squeezed to fit.' : '');
    const partly = then.paragraph !== Infinity, text = (partly ? 'Partway through ' : 'The end of ') + lower(place(then.chapter));
    handle.style.setProperty('--x', now + 'px');
    tip.textContent = text;
    tip.style.setProperty('--x', Math.max(0, Math.min(size.width - tip.offsetWidth, now - tip.offsetWidth / 2)) + 'px');
    for (const [name, value] of [['aria-valuemax', data.limit], ['aria-valuenow', then.chapter], ['aria-valuetext', text]]) handle.setAttribute(name, value);
    const series = data.parts.length > 0, label = (chapter, on) => { const string = series ? shortPlace(data.parts, chapter) : String(chapter); return {x: x(chapter - .5), text: string, on, w: string.length * 7.2}; };
    axis.replaceChildren(...room([label(chapterOf(matter.at), true), ...(scale.squeezed ? [label(data.limit)] : []), ...axisMarks(data.parts, data.limit, scale.squeezed ? (edges[1] - edges[0]) * data.limit / (scale.to - scale.from) : size.width)
        .map(mark => series ? {x: x(mark.at) + 22, text: mark.text, w: 48, at: mark.at} : {...label(mark.at + 1), at: mark.at}).sort((a, b) => (b.at >= scale.from) - (a.at >= scale.from))])
        .map(item => el('span', {class: 'av-num' + (item.on ? ' on' : ''), '--x': Math.min(size.width - item.w / 2, Math.max(item.w / 2, item.x)) + 'px', text: item.text})));
}
function slideKey(event) {
    const far = Math.max(5, Math.round(data.limit / 20)), {chapter, paragraph} = then;
    const next = {ArrowRight: chapter + (paragraph === Infinity ? 1 : 0), ArrowUp: chapter + (paragraph === Infinity ? 1 : 0), ArrowLeft: chapter - 1, ArrowDown: chapter - 1, PageUp: chapter + far, PageDown: chapter - far, Home: 1, End: data.limit}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    move({chapter: next, paragraph: Infinity});
}
/** Chapter ends, or a place where something changes when the pointer is right on it. */
function stopAt(pixels) {
    dragging = true;
    const near = changes(data.events, who).map(moment => ({moment, gap: Math.abs(x(at(moment)) - pixels)})).sort((a, b) => a.gap - b.gap)[0];
    return near?.gap < 5 ? near.moment : {chapter: Math.round(scale.value(Math.max(0, Math.min(1, (pixels - 4) / (size.width - 14))))), paragraph: Infinity};
}
function step(way) {
    const all = changes(data.events, who), next = way > 0 ? all.find(moment => order(moment, then) > 0) : all.findLast(moment => order(moment, then) < 0);
    if (next) move(next);
}

/* The words */
function write(fresh) {
    const person = personById(who), known = settled(person) && past(person.after, then) && person.lineAfter;
    main.querySelector('h1').textContent = curl(nameOf(person));
    main.querySelector('.sv-line').textContent = curl(!past(person.first, then) ? `The book brings them in later, in ${lower(place(chapterOf(person.first)))}.` : known || person.line);
    document.title = curl(`${nameOf(person)}, ${lower(place(then.chapter))} · World atlas`);
    const all = changes(data.events, who);
    head.querySelector('[data-step="-1"]').disabled = !all.some(moment => order(moment, then) < 0);
    head.querySelector('[data-step="1"]').disabled = !all.some(moment => order(moment, then) > 0);
    if (!matter) { panes.replaceChildren(el('p', {class: 'quiet', text: 'The book doesn’t show it.'})); return; }
    const role = partIn(matter, who), held = mind(role, matter, then), did = deed(role, matter, then), gap = missed(role, matter, then), out = past(matter.at, then), chapter = chapterOf(matter.at);
    title.replaceChildren(el('small', {text: place(chapter)}), plainLink(trail({event: matter.id, side: 'knew', read: 'second'}), pixel(matter.title)));

    const left = el('div', {class: 'sv-head' + (fresh ? ' fresh' : '')}, el('h3', {text: 'What they knew'}),
        held.state === 'shown' ? [el('p', {class: 'sv-text', text: words(held.text)}),
            el('p', {class: 'quiet', text: !held.since ? 'The book doesn’t show since when.' : `The book first shows this in ${lower(place(chapterOf(held.since)))}.` + (!out && chapterOf(held.since) < chapter ? ` Told here as it stood by ${lower(place(chapter))}.` : '')})]
            : [el('p', {class: 'sv-text unsaid', text: held.state === 'later' ? 'The book doesn’t show it yet.' : 'The book doesn’t show it.'}),
                held.state === 'later' ? el('p', {}, goTo(momentOf(held.from), `It does in ${lower(place(chapterOf(held.from)))}`)) : ''],
        did ? [el('h3', {class: 'small', text: 'What they did'}), el('p', {class: 'sv-did', text: words(did)})] : '',
        el('p', {class: 'quiet', text: ROLE[role.role] ?? ''}));

    const signs = signsBy(matter, then), last = signs.slice(-3).reverse(), more = signs.length - last.length;
    const toArcs = label => plainLink(pathTo('/arcs', {book: state.book, through: data.limit, event: matter.id}), label);
    const right = el('div', {class: 'sv-truth'}, el('h3', {text: 'What was so'}),
        // What this one person missed comes before what happened, as soon as their own side is showing.
        gap ? el('p', {class: 'sv-text', text: words(gap)}) : '',
        out ? [el('p', {class: gap ? '' : 'sv-text', text: matter.what}), matter.hints.length ? el('p', {}, toArcs('See what pointed to it')) : '']
            : [last.length ? el('ol', {}, last.map((hint, index) => el('li', {class: index || gap ? '' : 'sv-text'}, el('small', {text: shortPlace(data.parts, chapterOf(hint.at))}), hint.secondRead))) : gap ? '' : el('p', {class: 'sv-text unsaid', text: 'Nothing has pointed to it yet.'}),
                more ? el('p', {}, toArcs(`${more} more before that`)) : '',
                el('p', {}, goTo(momentOf(matter.at), `It comes out in ${lower(place(chapter))}`))]);
    panes.replaceChildren(left, right);

    const others = alsoOnMind(data.events, who, then, matter);
    also.hidden = !others.length;
    also.replaceChildren(el('h2', {text: 'Also on their mind'}), el('ul', {}, others.map(event => el('li', {},
        el('button', {type: 'button', onclick: () => { settle(event, true); handle.focus({preventScroll: true}); }, text: pixel(event.title)}), el('p', {text: words(partIn(event, who).knew)})))));
}
function drawSide() {
    const cast = data.people.filter(person => data.events.some(event => partIn(event, person.id)));
    const focused = side.contains(document.activeElement) && document.activeElement.dataset.who, top = side.scrollTop, first = side.hidden;
    side.hidden = false;
    side.replaceChildren(bookHead(), el('h2', {text: 'Whose shoes?'}),
        el('ul', {class: 'cast'}, cast.map(person => el('li', {}, el('a', {href: here({person: person.id, event: ''}), 'data-who': person.id, class: !past(person.first, then) && 'sv-unmet', 'aria-current': person.id === who && 'true',
            onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return; event.preventDefault(); wear(person.id); }, text: nameOf(person)})))));
    side.append(...leftOut());
    side.scrollTop = top;
    const now = side.querySelector('[aria-current]');
    if (first && now) side.scrollTop = Math.max(0, now.offsetTop - side.clientHeight + 90);
    if (focused) side.querySelector(`[data-who="${CSS.escape(focused)}"]`)?.focus({preventScroll: true});
}

/** What this page leaves out, and the way to have it all. */
const leftOut = () => data.events.length < every.length ? [el('p', {class: 'left-out', text: LEFT_OUT})] : [];
const bookHead = () => el('div', {class: 'book'}, plainLink(trail({}), data.title), every.length ? knowSwitch(state.book, every, () => location.reload()) : '');

/** This page sets what was so beside what they knew, so before the answer there is nothing it can show. */
function answerFirst(event) {
    const show = event && el('button', {type: 'button', class: 'textlink', text: 'Show me anyway', onclick: () => { visits(state.book).see(event.at); location.reload(); }});
    side.hidden = false;
    side.replaceChildren(bookHead(), ...leftOut());
    main.replaceChildren(el('article', {class: 'event'}, el('header', {class: 'title'}, el('p', {class: 'quiet', text: event ? askedLine(data.parts, event) : 'In their shoes'}),
        el('h1', {text: event ? pixel(nameFor(event, knowing(state.book), data.parts).label) : 'Answer a turning point first'}),
        el('p', {class: 'what', text: 'This page sets what was so beside what each person knew, so it gives the answer away.'}),
        el('p', {class: 'av-ways'}, plainLink(trail(event ? {event: event.id} : {}), event ? 'Go to the question' : 'Pick a question'), show || ''))));
}

function build() {
    art = svg('svg', {class: 'sv-art', 'aria-hidden': 'true'});
    handle = el('div', {class: 'av-handle sv-handle', role: 'slider', tabindex: 0, 'aria-label': 'The moment', 'aria-valuemin': 1, onkeydown: slideKey});
    tip = el('p', {class: 'av-tip', 'aria-hidden': 'true'});
    axis = el('div', {class: 'sv-axis', 'aria-hidden': 'true'});
    names = el('ol', {class: 'sv-names', 'aria-label': 'Everyone in this turning point. Pick one to see the same moment from there.'});
    const track = el('div', {class: 'sv-track'}, art, tip, axis, handle);
    drag(handle, {frame: () => track.getBoundingClientRect(), toValue: stopAt, move, drop: () => { dragging = false; draw(); }});
    art.addEventListener('click', event => {
        const index = Math.round((event.offsetY - size.lift) / size.row) - 1;
        if (sorted[index]) wear(sorted[index].who);
    });
    lanes = el('div', {class: 'sv-lanes'}, names, track);
    title = el('h2');
    head = el('div', {class: 'sv-top'}, title, el('div', {class: 'sv-steps'},
        el('button', {type: 'button', class: 'textlink', 'data-step': '-1', onclick: () => step(-1), text: 'Earlier change'}), el('button', {type: 'button', class: 'textlink', 'data-step': '1', onclick: () => step(1), text: 'Next change'})));
    panes = el('section', {class: 'sv-panes', 'aria-live': 'polite', 'aria-label': 'This person at this moment'});
    also = el('section', {class: 'sv-also'});
    main.replaceChildren(el('article', {class: 'event person sv-page'}, el('header', {class: 'title'},
        el('div', {class: 'above'}, el('p', {class: 'quiet', text: 'In their shoes'}), el('nav', {class: 'av-also', 'aria-label': 'Other views of this book'}, plainLink(trail({}), 'Turning points'), plainLink(pathTo('/arcs', {book: state.book, through: data.limit}), data.parts.length ? 'The whole story' : 'The whole book'))),
        el('h1'), el('p', {class: 'what sv-line'})), head, lanes, el('p', {class: 'quiet sv-key'}), panes, also));
}

try {
    book = await openBook({path: '/shoes', title: 'In their shoes', lead: 'Pick a person and a moment. See only what they knew then, beside what was so.', book: state.book, through: state.through});
    if (book) {
        data = await read(book, state.through);
        every = data.events;
        data.events = every.filter(knowing(state.book).told);
        const wanted = every.find(event => event.id === state.event), start = opening(data.events);
        drawLimit(data, limit => location.assign(pathTo('/shoes', {book: state.book, through: limit, person: who || state.person, at: then ? writeMoment(then) : state.at, event: who ? '' : state.event})));
        if (every.length && (!start || (wanted && !data.events.includes(wanted)))) answerFirst(wanted);
        else if (!start) main.replaceChildren(el('article', {class: 'event'}, el('h1', {text: 'Nobody to follow yet'}), el('p', {class: 'what', text: 'No turning point yet in the chapters you’ve read.'}), el('p', {}, plainLink(trail({}), 'Turning points'))));
        else {
            const asked = data.events.find(event => event.id === state.event);
            who = matters(data.events, state.person).length ? state.person : asked?.roles[0]?.who ?? start.who;
            const moment = readMoment(state.at);
            then = moment ? {...moment, chapter: Math.min(moment.chapter, data.limit)} : asked && partIn(asked, who) ? {...momentOf(asked.at), paragraph: Infinity} : who === start.who ? start.then : {...momentOf(matters(data.events, who)[0].at), paragraph: Infinity};
            build();
            const first = asked && partIn(asked, who) ? asked : !moment && who === start.who ? start.event : matterAt(data.events, who, then, null);
            drawSide();
            settle(first, true);
            let width = art.clientWidth;
            new ResizeObserver(() => { if (art.clientWidth !== width) { width = art.clientWidth; draw(); } }).observe(lanes);
        }
    }
} catch (error) { trouble(error); }
