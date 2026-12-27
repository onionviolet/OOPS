// The author's page for one choice that came from a source. Everything shown
// arrives from the local private files through /idea-source.
import {readingQuery} from './reading-order.mjs';
const verdicts = {right:'Right against the text', partly:'Partly right', wrong:'Wrong'};
export const stateLabel = built => built ? 'In the game' : 'Idea, not in the game yet';
// The list: what is in the game first, then ideas in the order they were ranked.
export async function ideaListView({main, element: el}) {
    const page = el('article', null, 'idea-source');
    page.append(el('p', 'Loading…'));
    main.replaceChildren(page);
    try {
        const scope = readingQuery();
        const response = await fetch('/idea-list' + (scope ? '?' + scope : ''), {cache:'no-store'});
        if (!response.ok) throw Error('The Atlas could not read the list.');
        const {ideas} = await response.json();
        page.replaceChildren(el('h1', 'Choices from the readings'));
        if (!ideas.length) page.append(el('p', scope ? 'No choices are available at these chapters.' : 'No list is stored on this computer.'));
        for (const built of [true, false]) {
            const rows = ideas.filter(row => row.built === built);
            if (!rows.length) continue;
            page.append(el('h2', stateLabel(built) + ' · ' + rows.length));
            for (const row of rows) {
                const box = el('section', null, 'sheet'), head = el('h3'), open = el('a', row.name, 'world-entry-link');
                open.href = '#idea/' + row.id;
                head.append(open);
                box.append(head);
                if (row.taken) box.append(el('p', row.taken));
                if (row.support) box.append(el('small', row.support));
                page.append(box);
            }
        }
    } catch (error) { page.replaceChildren(el('h1', 'No list found'), el('p', error.message)); }
}
export async function ideaView({main, element: el, id}) {
    const page = el('article', null, 'idea-source');
    page.dataset.sourceOf = id;
    page.append(el('p', 'Loading the source…'));
    main.append(page);
    let found;
    try {
        const response = await fetch('/idea-source?idea=' + encodeURIComponent(id) + '&' + readingQuery(), {cache:'no-store'});
        if (!response.ok) throw Error((await response.json()).error);
        found = await response.json();
    } catch (error) {
        page.replaceChildren(el('h1', 'No source found'), el('p', error.message || 'The Atlas could not read it.'));
        return;
    }
    const link = (text, href, fresh) => {
        const a = el('a', text, 'world-entry-link');
        a.href = href;
        if (fresh) { a.target = '_blank'; a.rel = 'noopener'; }
        return a;
    };
    const back = el('p');
    back.append(link('All choices from the readings', '#workbench/ideas/readings'));
    page.replaceChildren(back, el('h1', found.name), el('h2', stateLabel(found.built)));
    if (!found.built) page.append(el('p', 'Nobody has built this one, so there is nothing to open in the game.'));
    page.append(el('h2', 'From the book'), el('p', found.taken));
    if (found.support) page.append(el('p', found.support + (/in part/.test(found.support) ? ' “In part” means the passage shows some of this, not all of it.' : '')));
    page.append(el('h2', found.built ? 'What we changed' : 'What we added ourselves'), el('p', found.changed));
    if (found.choice) page.append(el('h2', 'The choice, in our words'), el('p', found.choice));
    if (found.examples.length) page.append(el('h2', 'How it could play, our own writing'));
    for (const [place, text] of found.examples) page.append(el('h3', place), el('p', text));
    if (found.built) {
        const play = el('p');
        play.append(link('Open the choice in a disposable game ↗', '/idea-play?idea=' + found.id, true));
        page.append(play, el('p', found.prepared ? 'The game opens on a prepared save. Your own saves are not used.'
            : 'No prepared save yet, so the game opens as a new life. Your own saves are not used.'));
    }
    page.append(el('h2', 'The passage'), el('p', found.edition));
    if (found.status === 'matched') {
        for (const part of found.passage) {
            const box = el('section', null, 'sheet');
            box.append(el('h3', 'Chapter ' + part.chapter));
            for (const p of part.paragraphs) box.append(el('p', '¶' + p.n + '  ' + p.text));
            page.append(box);
        }
    } else {
        page.append(el('p', found.status === 'changed'
            ? 'The text no longer matches what was checked, so no passage is shown. Different paragraphs: ' +
                found.differs.map(d => 'ch. ' + d.chapter + ' ¶' + d.paragraph).join(', ') + '.'
            : 'The stored edition is not available on this computer, so no passage is shown.'));
    }
    if (found.readings.length) page.append(el('h2', 'Returned readings'));
    for (const r of found.readings) {
        const box = el('section', null, 'sheet');
        box.append(el('h3', verdicts[r.verdict] || 'Not judged'));
        if (r.ok) {
            box.append(el('p', r.words), el('p', r.note));
            if (r.anchor) {
                const back = el('p');
                back.append(link('Open this reading in Canvas', '/studio#canvas?' + new URLSearchParams({book:r.key, q:r.file, anchor:r.anchor})));
                box.append(back);
            } else box.append(el('p', 'Canvas does not list this row at these paragraphs.'));
        } else box.append(el('p', 'This reading file changed since it was checked. ' + r.note));
        box.append(el('small', r.file + ' #' + r.line));
        page.append(box);
    }
}
