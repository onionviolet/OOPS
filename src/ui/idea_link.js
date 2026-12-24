// Author switch: a "Where this came from" link on elements marked with an opaque
// data-idea key. Off unless ?ideas=1 on this computer. It carries no source
// data; the local Atlas resolves the key from private files.
import {kitElement} from './kit.js';
const ON = 'oops:idea-links', PORT = 'oops:idea-atlas-port';
export function ideaSwitch(location, storage) {
    const host = location.hostname;
    if (!(host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost'))) return null;
    const params = new URLSearchParams(location.search), asked = params.get('ideas');
    if (asked === '1') storage.setItem(ON, '1');
    if (asked === '0') storage.removeItem(ON);
    const port = params.get('atlas_port');
    if (/^\d{4,5}$/.test(port)) storage.setItem(PORT, port);
    return storage.getItem(ON) === '1' ? {atlas: 'http://127.0.0.1:' + (storage.getItem(PORT) || '4178')} : null;
}
export function markIdeas(root, {atlas}) {
    for (const node of root.querySelectorAll('[data-idea]')) {
        const id = node.getAttribute('data-idea');
        if (!/^idea-\d{4}$/.test(id) || node.querySelector(':scope > [data-idea-source]')) continue;
        const link = kitElement('a', '', undefined, root);
        link.setAttribute('data-idea-source', id);
        link.href = atlas + '/#idea/' + id;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = 'Where this came from';
        // Its own line, in the card's text color. The underline is the browser's.
        link.style.display = 'block';
        link.style.color = 'inherit';
        link.addEventListener('click', event => event.stopPropagation());
        node.append(link);
    }
}
if (typeof document !== 'undefined') {
    let on = null;
    try { on = ideaSwitch(window.location, window.sessionStorage); } catch { /* no storage, no author links */ }
    if (on) {
        markIdeas(document, on);
        new MutationObserver(() => markIdeas(document, on)).observe(document.body, {childList:true, subtree:true});
    }
}
