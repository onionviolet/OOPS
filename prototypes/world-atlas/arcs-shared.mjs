/** What the two deeper views share: the address, the header's chapter limit, the shelf, and asking the server. */
import {chapterName, el, placeOf} from './trail-dom.mjs';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const main = document.getElementById('main'), side = document.getElementById('side');
const limitForm = document.getElementById('limit');
export const svg = (tag, props = {}, ...children) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(props)) if (value !== undefined && value !== false) node.setAttribute(key, value);
    node.append(...children);
    return node;
};
export const shortPlace = (parts, chapter) => {
    const place = placeOf(parts, chapter);
    return place.part ? `Bk ${place.part}, ch. ${place.chapter}` : `Ch. ${place.chapter}`;
};
export const plainLink = (href, text, className) => el('a', {href, text, class: className});
export const pathTo = (path, fields) => {
    const query = new URLSearchParams(Object.entries(fields).filter(([, value]) => value));
    return path + (query.size ? '?' + query : '');
};

export async function getJson(path, signal) {
    const response = await fetch(path, {signal});
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(body.error || 'The page could not be read.');
    return body;
}
/** Only what the reader has reached comes back. An older answer is dropped, not kept. */
export async function read(book, through, signal) {
    const data = await getJson(`/data/deep/${encodeURIComponent(book.book)}?through=${through}`, signal);
    return {...data, chapters: book.chapters, parts: book.parts.map((part, index) => ({...part, title: data.parts[index]?.title ?? ''}))};
}

/** Printed book and chapter for a series, one running number otherwise. */
function limitFields(form, {parts, chapters}, through, send) {
    const at = placeOf(parts, through || 1);
    let part = at.part ? parts[at.part - 1] : {from: 1, to: chapters};
    const size = () => part.to - part.from + 1;
    const total = el('span', {text: 'of ' + size().toLocaleString('en-US')});
    const input = el('input', {type: 'number', min: 1, max: size(), inputmode: 'numeric', required: true, 'aria-label': 'Chapter you have read to', value: through ? at.chapter : ''});
    const go = event => {
        event?.preventDefault();
        const chapter = Math.min(size(), Math.max(1, Math.round(Number(input.value)) || (through ? at.chapter : size())));
        input.value = chapter;
        if (part.from + chapter - 1 !== through) send(part.from + chapter - 1);
    };
    form.replaceChildren(el('span', {text: through ? 'Read to' : 'Only to'}),
        ...(at.part ? [el('select', {'aria-label': 'Book you have read to', onchange: event => {
            part = parts[event.target.value];
            input.max = size(); input.value = size(); total.textContent = 'of ' + size();
            if (through) go();
        }}, parts.map((item, index) => el('option', {value: index, selected: item === part, text: `Book ${index + 1}` + (item.title ? `, ${item.title}` : '')})))] : []),
        el('label', {}, 'chapter ', input), total, ...(through ? [] : [el('button', {type: 'submit', class: 'choice', text: 'Start there'})]));
    form.onsubmit = go;
    if (through) input.addEventListener('change', go);
    return form;
}
export function drawLimit(data, send) {
    limitForm.hidden = !data;
    if (data && !limitForm.contains(document.activeElement)) limitFields(limitForm, data, data.limit, send);
    else if (data) limitForm.querySelector('input').value = placeOf(data.parts, data.limit).chapter;
}

/** No book yet, or no word on how far the reader has got: ask, and show nothing. Returns the book when both are known. */
export async function openBook({path, title, lead, book: key, through}) {
    const {books} = await getJson('/data/lore');
    const book = books.find(item => item.book === key);
    if (book && /^[1-9]\d*$/.test(through)) return book;
    side.hidden = true;
    drawLimit(null);
    main.replaceChildren(!book
        ? el('article', {class: 'shelf'}, el('h1', {text: title}), el('p', {class: 'what', text: lead}),
            books.length ? el('ul', {class: 'branch'}, books.map(item => el('li', {}, plainLink(pathTo(path, {book: item.book}), item.title, 'name'),
                el('small', {text: item.parts.length ? `${item.parts.length} books` : `${item.chapters.toLocaleString('en-US')} chapters`}))))
                : el('p', {class: 'quiet', text: 'No books have been read this way yet.'}))
        : el('article', {class: 'shelf ask'}, el('p', {class: 'quiet', text: book.title}), el('h1', {text: 'How far have you read?'}),
            el('p', {class: 'what', text: 'Nothing past that point is shown anywhere on this page.'}),
            el('p', {}, el('a', {class: 'choice', href: pathTo(path, {book: key, through: book.chapters}), text: 'All of it'})),
            limitFields(el('form', {class: 'limit'}), book, 0, chapter => location.assign(pathTo(path, {book: key, through: chapter})))));
    return null;
}
export function trouble(error) {
    if (error.name === 'AbortError') return;
    main.replaceChildren(el('article', {class: 'event'}, el('h1', {text: 'Nothing to open here'}), el('p', {class: 'what', text: error.message}),
        el('p', {}, plainLink(location.pathname, 'See all books'))));
}

/** Marks along the bottom of the line: books of a series, or chapter numbers as they fit. */
export function axisMarks(parts, end, width) {
    if (parts.length) return parts.filter(part => part.from <= end).map((part, index) => ({at: part.from - 1, text: `Book ${index + 1}`}));
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(size => size * width / end >= 30) ?? 1000;
    return [1, ...Array.from({length: Math.floor(end / step)}, (_, index) => (index + 1) * step)].filter((chapter, index, all) => all.indexOf(chapter) === index).map(chapter => ({at: chapter - 1, text: String(chapter)}));
}

/** A handle on a line that can be dragged or stepped. `toValue` turns pixels into a stop, `move` is told of each one. */
export function drag(handle, {frame, toValue, move, drop}) {
    handle.addEventListener('pointerdown', event => {
        if (event.button) return;
        event.preventDefault();
        handle.focus({preventScroll: true});
        handle.setPointerCapture(event.pointerId);
        const grip = event.clientX - handle.getBoundingClientRect().left - handle.offsetWidth / 2;
        const follow = next => move(toValue(next.clientX - grip - frame().left));
        const end = next => { for (const [name, fn] of [['pointermove', follow], ['pointerup', end], ['pointercancel', end]]) handle.removeEventListener(name, fn); drop?.(next.type === 'pointerup'); };
        handle.addEventListener('pointermove', follow);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
    });
}
export {chapterName};

const tools = document.querySelector('.tools');
document.addEventListener('pointerdown', event => { if (!tools.contains(event.target)) tools.open = false; });
tools.addEventListener('keydown', event => { if (event.key === 'Escape') { tools.open = false; tools.querySelector('summary').focus(); } });
tools.addEventListener('focusout', event => { if (event.relatedTarget && !tools.contains(event.relatedTarget)) tools.open = false; });
