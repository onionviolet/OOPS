/** The whole book on one line of chapters. A curve joins a sign to what it pointed to.
 *  At rest each turning point keeps one curve, its earliest sign. The rest appear when it is picked. */
import {chapterOf, el, lower, pixel, placeOf, plural} from './trail-dom.mjs';
import {visits} from './trail-guess.mjs';
import {LEFT_OUT, askedLine, knowing, knowSwitch, nameFor, rowFor} from './trail-known.mjs';
import {axisMarks, calm, chapterName, drag, drawLimit, main, openBook, pathTo, plainLink, read, shortPlace, side, svg, trouble} from './arcs-shared.mjs';
import {away, curve, curvePath, farthest, followed, longestWait, misleads, reach, room, signIds, spot} from './arcs-shape.mjs';

const query = new URLSearchParams(location.search);
const state = Object.fromEntries(['book', 'through', 'event', 'sign', 'who'].map(field => [field, query.get(field) ?? '']));
/** What is lit: {event, sign}, {question} or {chapter, sign}. `sign` is a place in the list under the line. */
let lit = {}, data = null, book = null, ceiling = 0, pending = 0, size = null, curves = [], freshly = false;
let sky, art, handle, tip, strip, caption, news;

/** Following one person leaves out what is not answered yet: being in it would already say too much. */
const knows = () => knowing(state.book), told = event => knows().told(event);
const events = () => state.who ? followed(data.events, state.who).filter(told) : data.events;
/** What to open on. Something already answered has the most to show. */
const widest = () => longestWait(events().some(told) ? events().filter(told) : events());
const openIt = (event, sign) => trail(told(event) ? {event: event.id, read: 'second', sign} : {event: event.id});
const eventById = id => data.events.find(event => event.id === id);
const personById = id => data.people.find(person => person.id === id);
const trail = fields => pathTo('/trail', {book: state.book, through: data.limit, ...fields});
const here = changes => pathTo('/arcs', {...state, through: data.limit, event: lit.event ?? '', sign: '', ...changes});

/** The signs listed under the line for whatever is lit. */
function rows() {
    if (lit.event) { const event = eventById(lit.event), ids = signIds(event.hints); return event.hints.map((hint, index) => ({hint, event, id: ids[index]})); }
    if (lit.chapter) return events().flatMap(event => { const ids = signIds(event.hints); return event.hints.map((hint, index) => ({hint, event, id: ids[index]})); })
        .filter(row => chapterOf(row.hint.at) === lit.chapter).sort((a, b) => spot(a.hint.at) - spot(b.hint.at));
    return [];
}
const lightEvent = event => event ? {event: event.id, sign: Math.max(0, event.hints.indexOf(farthest(event)))} : data.questions[0] ? {question: 0} : {};

function pick(next, {fresh = true} = {}) {
    freshly = fresh && (next.event !== lit.event || next.chapter !== lit.chapter);
    lit = next;
    draw(); write(); drawSide(); keep();
}
/** Within the same list only the light moves, so nothing under the pointer jumps. */
function pickSign(index) {
    if (index === lit.sign) return;
    lit = {...lit, sign: index}; freshly = false;
    draw(); mark(); keep();
}
function keep() {
    const row = rows()[lit.sign];
    history.replaceState(history.state, '', pathTo('/arcs', {book: state.book, through: data.limit, who: state.who, event: lit.event, sign: lit.event && row?.id}));
}

/* The line and its curves */
const x = value => value / data.chapters * (size.width - 14) + 4;
function measure() {
    const width = sky.clientWidth, height = sky.clientHeight, under = Math.round(height * .2);
    size = {width, height, base: height - under - 44, under, over: height - under - 44 - 40};
}
const bow = (hint, event) => curve(x(spot(hint.at)), x(spot(event.at)), size, misleads(hint));
/** A question not answered yet: the first half of a curve, up to where the reader stands. */
function openBow(question) {
    const edge = x(data.limit), from = Math.min(x(spot(question.at)), edge - 6), whole = curve(from, edge + edge - from, size, false);
    return {...whole, half: true};
}

function draw() {
    const {base, width, height} = size, shown = events(), picked = lit.event && eventById(lit.event), list = rows(), edge = x(data.limit);
    curves = [];
    const back = svg('g'), front = svg('g'), marks = svg('g');
    for (const event of shown) if (event !== picked && event.hints.length) curves.push({...bow(farthest(event), event), event, faint: true, bad: misleads(farthest(event))});
    data.questions.forEach((question, index) => { if (!state.who) curves.push({...openBow(question), question: index, faint: lit.question !== index}); });
    list.forEach((row, index) => curves.push({...bow(row.hint, row.event), row: index, bad: misleads(row.hint), maybe: row.hint.sure === 'maybe', event: row.event}));
    for (const item of curves) {
        const d = item.half ? `M${item.cx - item.rx} ${base}A${item.rx} ${item.ry} 0 0 1 ${item.cx} ${base - item.ry}` : curvePath(item);
        const names = [item.faint ? 'faint' : 'on', item.bad && 'bad', item.maybe && 'maybe', item.half && 'open', item.row !== undefined && item.row === lit.sign && 'lit'].filter(Boolean).join(' ');
        const solid = !item.bad && !item.half && !item.faint;
        (item.faint ? back : front).append(svg('path', {d, class: names + (freshly && !calm.matches ? solid ? ' grow' : item.faint ? '' : ' come' : ''), pathLength: solid ? 1 : undefined}));
    }
    const lights = new Map(list.map((row, index) => [row.hint, index]));
    for (const event of shown) for (const hint of event.hints) if (!lights.has(hint)) marks.append(svg('circle', {cx: x(spot(hint.at)), cy: base, r: 2.5, class: 'dot'}));
    (state.who ? [] : data.questions).forEach((question, index) => marks.append(svg('circle', {cx: x(spot(question.at)), cy: base, r: lit.question === index ? 6 : 3.5, class: 'dot ask' + (lit.question === index ? ' asked' : '')})));
    for (const [hint, index] of lights) marks.append(svg('circle', {cx: x(spot(hint.at)), cy: base, r: index === lit.sign ? 6 : 4, class: ['dot on', misleads(hint) && 'bad', hint.sure === 'maybe' && 'maybe'].filter(Boolean).join(' ')}));
    for (const event of shown) { const big = event === picked || (lit.chapter && list.some(row => row.event === event)), half = big ? 6 : 4; marks.append(svg('rect', {x: x(spot(event.at)) - half, y: base - half, width: half * 2, height: half * 2, class: 'turn' + (big ? ' on' : '')})); }
    art.setAttribute('viewBox', `0 0 ${width} ${height}`);
    art.replaceChildren(svg('path', {class: 'read', d: `M${x(0)} ${base}H${edge}`}), svg('path', {class: 'unread', d: `M${edge} ${base}H${x(data.chapters)}`}), back, front, marks);
    drawStrip(list, picked);
    drawHandle();
}

function drawStrip(list, picked) {
    const counts = new Map();
    for (const event of events()) for (const hint of event.hints) counts.set(chapterOf(hint.at), (counts.get(chapterOf(hint.at)) ?? 0) + 1);
    const chapters = [...counts.keys()].sort((a, b) => a - b), row = list[lit.sign], series = data.parts.length > 0;
    const label = (chapter, text, on) => ({x: x(chapter - .5), text, on, w: text.length * 7.2});
    const bright = [row && chapterOf(row.hint.at), row && chapterOf(row.event.at), !row && picked && chapterOf(picked.at), lit.chapter].filter(Boolean);
    const labels = room([...new Set(bright)].map(chapter => label(chapter, series ? shortPlace(data.parts, chapter) : String(chapter), true))
        .concat(axisMarks(data.parts, series ? data.limit : data.chapters, size.width).map(mark => series ? {x: x(mark.at) + 22, text: mark.text, w: 48} : {...label(mark.at + 1, mark.text), past: mark.at + 1 > data.limit})));
    const had = strip.contains(document.activeElement) && document.activeElement.dataset.chapter;
    const current = Number(had) || lit.chapter || (row && chapterOf(row.hint.at)) || chapters[0];
    strip.replaceChildren(...labels.map(item => el('span', {class: 'av-num' + (item.on ? ' on' : item.past ? ' past' : ''), 'aria-hidden': 'true', '--x': Math.min(size.width - item.w / 2 - 2, Math.max(item.w / 2, item.x)) + 'px', text: item.text})),
        ...chapters.map(chapter => el('button', {type: 'button', 'data-chapter': chapter, '--x': x(chapter - .5) + 'px', '--n': Math.min(6, counts.get(chapter)), tabindex: chapter === current ? 0 : -1,
            'aria-pressed': String(lit.chapter === chapter), 'aria-label': `${chapterName(data.parts, chapter)}, ${plural(counts.get(chapter), 'sign')}`, onclick: () => pick({chapter, sign: 0})})));
    if (had) strip.querySelector(`[data-chapter="${had}"]`)?.focus({preventScroll: true});
}

/* How far you have read */
function drawHandle() {
    const at = pending || data.limit, where = x(at), text = (pending ? 'Read on to ' : 'You have read to ') + lower(chapterName(data.parts, at));
    handle.style.setProperty('--x', where + 'px');
    handle.classList.toggle('pending', Boolean(pending));
    tip.textContent = pending ? text + '?' : text;
    tip.style.setProperty('--x', Math.max(0, Math.min(size.width - tip.offsetWidth, where - tip.offsetWidth / 2)) + 'px');
    handle.setAttribute('aria-valuemax', data.chapters);
    handle.setAttribute('aria-valuenow', at);
    handle.setAttribute('aria-valuetext', pending ? `${text}? Press Enter` : `${chapterName(data.parts, at)}. ${plural(data.events.length, 'turning point')}, ${plural(data.questions.length, 'open question')}`);
}
let wanted = 0, busy = null;
/** One request at a time. While the handle moves only the newest place it reached is asked for. */
function setLimit(next) {
    wanted = next;
    return busy ??= (async () => {
        try { while (wanted !== data.limit) await moveTo(wanted); }
        catch (error) { trouble(error); }
        finally { busy = null; }
    })();
}
async function moveTo(limit) {
    const before = data, event = lit.event && eventById(lit.event), question = data.questions[lit.question];
    data = await read(book, limit);
    if (state.who && !personById(state.who)) state.who = '';
    const landed = events().filter(item => chapterOf(item.at) > before.limit).at(-1);
    const asked = event ? data.questions.findIndex(item => item.text === event.teaser && item.at === event.askedFrom) : data.questions.findIndex(item => item.text === question?.text && item.at === question.at);
    const still = event && events().find(item => item.at === event.at && item.title === event.title);
    const next = landed ? lightEvent(landed) : still ? {event: still.id, sign: still.hints.length === event.hints.length ? lit.sign : 0} : asked >= 0 && !state.who ? {question: asked} : lightEvent(widest());
    news = landed ? `${chapterName(data.parts, chapterOf(landed.at))} ${told(landed) ? 'brings' : 'answers'}` : event && !still && asked >= 0 ? 'Not answered yet' : '';
    lit = next; freshly = Boolean(landed);
    draw(); write(); drawSide(); drawTitle(); keep();
    drawLimit(data, commit);
}
/** Going back is free. Going past where the reader said they were waits until they let go, or press Enter. */
function commit(limit) { pending = 0; ceiling = Math.max(ceiling, limit); return setLimit(limit); }
function slide(value) {
    const limit = Math.max(1, Math.min(data.chapters, Math.round(value)));
    pending = limit > ceiling ? limit : 0;
    if (!pending) setLimit(limit);
    drawHandle();
}
function slideKey(event) {
    const at = pending || wanted || data.limit, far = Math.max(5, Math.round(data.chapters / 20));
    const next = {ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageUp: at + far, PageDown: at - far, Home: 1, End: ceiling}[event.key];
    if (next !== undefined) { event.preventDefault(); slide(next); }
    else if (event.key === 'Enter' && pending) commit(pending);
    else if (event.key === 'Escape' && pending) { pending = 0; drawHandle(); }
}

/* The words */
const TAG = hint => misleads(hint) ? hint.sure === 'maybe' ? 'Perhaps meant to mislead' : 'Meant to mislead' : hint.sure === 'maybe' ? 'Could be coincidence' : '';
const wait = count => count ? `${plural(count, 'chapter')} before it` : 'In the same chapter';
function write() {
    const event = lit.event && eventById(lit.event), list = rows(), question = data.questions[lit.question];
    const shown = list.map((row, index) => ({...row, index})).filter(row => told(row.event)), hidden = list.length - shown.length;
    const head = event && !told(event) ? [el('p', {class: 'quiet', text: news || askedLine(data.parts, event)}), el('h2', {class: 'question'}, plainLink(openIt(event), pixel(nameFor(event, knows(), data.parts).label))),
            el('p', {text: `${list.length ? `${plural(list.length, 'sign')} before it. ` : ''}You haven’t read the answer yet.`}),
            el('p', {class: 'av-ways'}, plainLink(openIt(event), 'Go to the question'), el('button', {type: 'button', class: 'textlink', text: 'Show the answer here', onclick: () => { visits(state.book).see(event.at); pick(lit); drawTitle(); caption.querySelector('h2 a')?.focus({preventScroll: true}); }}))]
        : event ? [el('p', {class: 'quiet', text: news || chapterName(data.parts, chapterOf(event.at))}), el('h2', {}, plainLink(openIt(event), pixel(event.title))), el('p', {text: event.what})]
        : lit.chapter ? [el('p', {class: 'quiet', text: 'Signs in'}), el('h2', {text: chapterName(data.parts, lit.chapter)}), el('p', {text: `${plural(list.length, 'sign')}, for ${plural(new Set(list.map(row => row.event)).size, 'turning point')}.${hidden ? ` ${hidden === list.length ? 'You haven’t answered any of them yet.' : `${hidden} of them belong to questions you haven’t answered yet.`}` : ''}`})]
        : question ? [el('p', {class: 'quiet', text: news || 'Still ahead'}), el('h2', {class: 'question', text: pixel(question.text)}), el('p', {text: `Asked in ${lower(chapterName(data.parts, chapterOf(question.at)))}. Nothing you have read answers it.`})]
        : [el('h2', {text: 'No turning points yet'}), el('p', {text: 'There is nothing to look back from in the chapters you have read.'})];
    news = '';
    caption.replaceChildren(el('div', {class: 'av-to'}, head),
        shown.length ? el('ol', {class: 'av-signs', '--place': data.parts.length ? '104px' : data.chapters > 999 ? '78px' : '64px'}, shown.map(({index, ...row}) => el('li', {'data-row': index, class: [misleads(row.hint) && 'bad', row.hint.sure === 'maybe' && 'maybe'].filter(Boolean).join(' ')},
            el('a', {href: openIt(row.event, row.id), onfocus: () => pickSign(index), onpointerenter: moved => { if (moved.pointerType === 'mouse') pickSign(index); },
                onclick: clicked => { if (index !== lit.sign) { clicked.preventDefault(); pickSign(index); } }},
                el('span', {class: 'av-where', text: shortPlace(data.parts, chapterOf(row.hint.at))}), el('span', {class: 'av-was', text: row.hint.firstRead}))))) : '',
        shown.length || (hidden && lit.chapter) ? el('div', {class: 'av-means'}) : event && told(event) ? el('p', {class: 'quiet', text: 'No sign of it came before.'}) : '');
    mark();
}
function mark() {
    const list = rows(), row = list[lit.sign], box = caption.querySelector('.av-means');
    caption.querySelectorAll('.av-signs li').forEach(item => item.classList.toggle('at', Number(item.dataset.row) === lit.sign));
    if (!box || !row) return;
    if (!told(row.event)) {
        box.className = 'av-means';
        return box.replaceChildren(el('p', {class: 'quiet', text: 'A sign for a question you haven’t answered yet'}), el('p', {}, plainLink(openIt(row.event), nameFor(row.event, knows(), data.parts).label)));
    }
    const tag = TAG(row.hint);
    box.className = 'av-means' + (misleads(row.hint) ? ' bad' : '');
    box.replaceChildren(el('p', {class: 'meaning', text: row.hint.secondRead}),
        lit.chapter ? el('p', {}, el('button', {type: 'button', class: 'textlink', onclick: () => pick({event: row.event.id, sign: row.event.hints.indexOf(row.hint)}), text: row.event.title})) : '',
        el('p', {class: 'quiet', text: [tag, wait(reach(row.hint, row.event))].filter(Boolean).join('. ') + '.'}),
        el('p', {}, plainLink(openIt(row.event, row.id), 'Open it on the second read')));
}

function drawTitle() {
    const total = data.events.reduce((sum, event) => sum + event.hints.length, 0), who = state.who && personById(state.who);
    main.querySelector('.av-count').textContent = `${plural(data.events.length, 'turning point')}, ${plural(total, 'sign')}`;
    main.querySelector('.av-note').replaceChildren(...(who ? [`Only what ${who.name} had a part in. `, data.events.every(told) ? '' : LEFT_OUT + ' ', el('button', {type: 'button', class: 'textlink', onclick: () => follow(''), text: 'Show everyone'})]
        : ['Each curve runs from a sign to what it pointed to. The ones under the line pointed the wrong way.']));
    main.querySelector('.av-also').replaceChildren(plainLink(trail({}), 'Turning points'), plainLink(pathTo('/shoes', {book: state.book, through: data.limit, person: state.who}), 'In their shoes'));
}
function follow(who) {
    state.who = who === state.who ? '' : who;
    drawTitle();
    const shown = events(), keepIt = lit.event && shown.some(event => event.id === lit.event);
    pick(keepIt ? lit : lightEvent(widest()));
}

const choose = (changes, label, current, act, detail, className) => {
    const node = el('a', {href: here(changes), class: className, 'aria-current': current && 'true', onclick: event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault(); act();
    }}, detail && el('small', {text: detail}), label);
    return el('li', {}, node);
};
function drawSide() {
    const focus = side.contains(document.activeElement) ? [...side.querySelectorAll('a')].indexOf(document.activeElement) : -1, top = side.scrollTop;
    const parts = new Set(data.events.filter(told).flatMap(event => event.roles.map(role => role.who)));
    side.hidden = false;
    side.replaceChildren(el('div', {class: 'book'}, plainLink(trail({}), data.title), data.events.length ? knowSwitch(state.book, data.events, knowChanged) : ''),
        el('h2', {text: 'Turning points'}),
        events().length ? el('ol', {class: 'turns'}, events().map(event => { const {label, className, detail} = rowFor(event, knows(), data.parts); return choose({event: event.id}, label, lit.event === event.id, () => pick(lightEvent(event)), detail, className); }))
            : el('p', {class: 'quiet', text: 'None reached yet.'}),
        ...(data.questions.length && !state.who ? [el('h2', {text: 'Still ahead'}), el('ul', {class: 'turns'}, data.questions.map((question, index) => choose({event: ''}, question.text, lit.question === index, () => pick({question: index}), '', 'question')))] : []),
        parts.size ? el('h2', {text: 'Follow one person'}) : '',
        el('ul', {class: 'cast'}, data.people.filter(person => parts.has(person.id)).map(person => choose({who: person.id, event: ''}, person.name, state.who === person.id, () => follow(person.id)))));
    side.scrollTop = top;
    if (focus >= 0) side.querySelectorAll('a')[Math.min(focus, side.querySelectorAll('a').length - 1)]?.focus({preventScroll: true});
}

/** Every answer at once, or back to the ones this reader opened. */
function knowChanged() {
    if (state.who && !events().length) state.who = '';
    drawTitle();
    pick(lit.event && !events().some(event => event.id === lit.event) ? lightEvent(widest()) : lit);
    side.querySelector('.know button')?.focus({preventScroll: true});
}

/* Pointing at a curve */
let waiting = 0, over = null;
const samePlace = item => item && (item.row !== undefined ? 'r' + item.row : item.event ? 'e' + item.event.id : 'q' + item.question);
function nearest(event) {
    const box = art.getBoundingClientRect(), px = event.clientX - box.left, py = event.clientY - box.top;
    const square = events().find(item => Math.hypot(x(spot(item.at)) - px, size.base - py) < 9 && item.id !== lit.event);
    if (square) return {event: square, faint: true};
    let best = null, gap = event.pointerType === 'mouse' ? 12 : 22;
    for (const item of curves) {
        if (item.half && px > item.cx) continue;
        const far = away(item, px, py) + (item.faint ? 4 : 0);
        if (far < gap) { gap = far; best = item; }
    }
    return best;
}
const light = item => item.row !== undefined ? pickSign(item.row) : pick(item.event ? lightEvent(item.event) : {question: item.question});
function point(event) {
    if (event.pointerType !== 'mouse') return;
    const item = nearest(event);
    art.classList.toggle('near', Boolean(item));
    if (samePlace(item) === samePlace(over)) return;
    clearTimeout(waiting);
    over = item;
    // Passing over a faint curve on the way somewhere should not change the words below.
    if (item) waiting = setTimeout(() => { over = null; light(item); }, item.faint ? 140 : 20);
}
function press(event) {
    const item = nearest(event);
    clearTimeout(waiting);
    if (!item) return;
    const row = item.row !== undefined && rows()[item.row];
    if (row && item.row === lit.sign) location.assign(openIt(row.event, row.id));
    else light(item);
}

function build() {
    art = svg('svg', {class: 'av-art', 'aria-hidden': 'true'});
    art.addEventListener('pointermove', point);
    art.addEventListener('pointerleave', () => { clearTimeout(waiting); over = null; });
    art.addEventListener('click', press);
    strip = el('div', {class: 'av-strip', role: 'group', 'aria-label': 'Chapters with signs in them. Arrow keys move between them.', onclick: event => {
        if (event.target !== strip) return;
        const at = event.clientX - strip.getBoundingClientRect().left, all = [...strip.querySelectorAll('button')];
        all.sort((a, b) => Math.abs(parseFloat(a.style.getPropertyValue('--x')) - at) - Math.abs(parseFloat(b.style.getPropertyValue('--x')) - at))[0]?.click();
    }, onkeydown: event => {
        const all = [...strip.querySelectorAll('button')], from = all.indexOf(event.target), to = {ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: all.length - 1}[event.key];
        if (to === undefined) return;
        event.preventDefault();
        if (all[to]) { all[to].focus(); pick({chapter: Number(all[to].dataset.chapter), sign: 0}); }
    }});
    handle = el('div', {class: 'av-handle', role: 'slider', tabindex: 0, 'aria-label': 'How far you have read', 'aria-valuemin': 1, onkeydown: slideKey, onblur: () => { if (pending) { pending = 0; drawHandle(); } }});
    tip = el('p', {class: 'av-tip', 'aria-hidden': 'true'});
    drag(handle, {frame: () => sky.getBoundingClientRect(), toValue: at => (at - 4) / (size.width - 14) * data.chapters, move: slide, drop: kept => { if (pending && kept) commit(pending); else { pending = 0; drawHandle(); } }});
    sky = el('div', {class: 'av-sky'}, art, tip, strip, handle);
    caption = el('section', {class: 'av-caption', 'aria-live': 'polite', 'aria-label': 'What is lit'});
    main.replaceChildren(el('article', {class: 'event av-page'}, el('header', {class: 'title'}, el('div', {class: 'above'}, el('p', {class: 'quiet av-count'}), el('nav', {class: 'av-also', 'aria-label': 'Other views of this book'})),
        el('h1', {text: data.parts.length ? 'The whole story' : 'The whole book'}), el('p', {class: 'what av-note'})), sky, caption));
    measure();
    drawTitle();
}

try {
    book = await openBook({path: '/arcs', title: 'The whole book on one line', lead: 'See how long each sign waited for the thing it pointed to.', book: state.book, through: state.through});
    if (book) {
        ceiling = Math.min(Number(state.through), book.chapters);
        data = await read(book, ceiling);
        wanted = data.limit;
        if (state.who && !personById(state.who)) state.who = '';
        // Someone followed whose turning points are all unanswered would leave an empty page.
        if (state.who && !events().length) state.who = '';
        drawSide();
        build();
        drawLimit(data, commit);
        const asked = events().find(event => event.id === state.event), at = asked ? signIds(asked.hints).indexOf(state.sign) : -1;
        pick(asked ? (at >= 0 ? {event: asked.id, sign: at} : lightEvent(asked)) : lightEvent(widest()));
        let width = sky.clientWidth, height = sky.clientHeight;
        new ResizeObserver(() => { if (sky.clientWidth === width && sky.clientHeight === height) return; width = sky.clientWidth; height = sky.clientHeight; measure(); freshly = false; draw(); }).observe(sky);
    }
} catch (error) { trouble(error); }
