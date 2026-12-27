/** Notes are typed with straight marks. On screen they are curly, and what is stored stays as it was typed. */
export const curl = value => value.replace(/(^|[\s([“‘—–/])"/g, '$1“').replaceAll('"', '”')
    .replace(/(^|[\s([“—–/])'(?!\d\ds?\b|(?:tis|twas|em|til)\b)/gi, '$1‘').replaceAll("'", '’');
/** Words to print exactly as they are. */
export const asIs = value => ({asIs: value});
const print = value => typeof value === 'string' ? curl(value) : value?.asIs ?? value;

export function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === false || value === null) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = print(value);
        else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else if (key.startsWith('--')) node.style.setProperty(key, value);
        else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false && child !== '').map(print));
    return node;
}

export const chapterOf = at => Number(/^c(\d+)/.exec(at)?.[1]);
export const paragraphOf = at => Number(/p(\d+)$/.exec(at)?.[1]);
const number = value => value.toLocaleString('en-US');

/** Running chapter number to the one printed in the book. */
export function placeOf(parts, chapter) {
    const index = (parts ?? []).findIndex(part => chapter >= part.from && chapter <= part.to);
    return index < 0 ? {chapter} : {part: index + 1, chapter: chapter - parts[index].from + 1};
}

export function chapterName(parts, chapter) {
    const place = placeOf(parts, chapter);
    return place.part ? `Book ${place.part}, chapter ${number(place.chapter)}` : `Chapter ${number(place.chapter)}`;
}

/** The pixel face has no curly mark and would borrow a wide one. */
export const pixel = value => asIs(value.replace(/[’‘]/g, "'").replace(/[“”]/g, '"'));

export const lower = value => value.charAt(0).toLowerCase() + value.slice(1);
export const plural = (count, one, many = one + 's') => `${number(count)} ${count === 1 ? one : many}`;

/** Notes sometimes carry a bare place such as c17p14. On screen it is a chapter. */
export const plainPlaces = (parts, value) => value.replace(/\bc(\d+)p\d+\b/g, (_, chapter) => lower(chapterName(parts, Number(chapter))));

export const sourceLink = (app, at, label = 'Read it in the book') =>
    el('button', {type: 'button', class: 'textlink', onclick: event => app.openPassage(at, event.currentTarget), text: label});

/** The books by kind, the way the Worlds page shelves them. The newest one says so, and nothing is counted. */
export function bookShelf(books, open) {
    if (!books.length) return el('p', {class: 'quiet', text: 'No books have been read this way yet.'});
    const shelves = new Map();
    for (const book of books) shelves.set(book.shelf, [...shelves.get(book.shelf) ?? [], book]);
    return el('div', {class: 'shelves'}, [...shelves].map(([name, row]) => el('section', {}, name ? el('h2', {text: name}) : '',
        el('ul', {class: 'branch'}, row.map(book => el('li', {}, open(book), book.newest ? el('em', {text: 'newest'}) : '',
            book.scope ? el('small', {text:book.scope}) : '',
            book.parts.length ? el('small', {text: 'The whole series as one story'}) : ''))))));
}
