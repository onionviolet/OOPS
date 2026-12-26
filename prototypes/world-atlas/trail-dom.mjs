export function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === false || value === null) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else if (key.startsWith('--')) node.style.setProperty(key, value);
        else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false && child !== ''));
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

export const lower = value => value.charAt(0).toLowerCase() + value.slice(1);
export const plural = (count, one, many = one + 's') => `${number(count)} ${count === 1 ? one : many}`;

/** Notes sometimes carry a bare place such as c17p14. On screen it is a chapter. */
export const plainPlaces = (parts, value) => value.replace(/\bc(\d+)p\d+\b/g, (_, chapter) => lower(chapterName(parts, Number(chapter))));

export const sourceLink = (app, at, label = 'Read it in the book') =>
    el('button', {type: 'button', class: 'textlink', onclick: event => app.openPassage(at, event.currentTarget), text: label});
