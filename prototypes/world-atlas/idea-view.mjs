// The author's page for one choice that came from a source. Everything shown
// arrives from the local private files through /idea-source.
const verdicts = {right:'Right against the text', partly:'Partly right', wrong:'Wrong'};
export async function ideaView({main, element: el, id}) {
    const page = el('article', null, 'idea-source');
    page.dataset.sourceOf = id;
    page.append(el('p', 'Loading the source…'));
    main.append(page);
    let found;
    try {
        const response = await fetch('/idea-source?idea=' + encodeURIComponent(id), {cache:'no-store'});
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
    const play = el('p');
    play.append(link('Open the choice in a disposable game ↗', '/idea-play?idea=' + found.id, true));
    page.replaceChildren(el('p', 'Became a choice in the game'), el('h1', found.name), el('h2', 'What was taken'), el('p', found.taken),
        el('h2', 'What was changed'), el('p', found.changed), play,
        el('p', found.prepared ? 'The game opens on a prepared save. Your own saves are not used.'
            : 'No prepared save yet, so the game opens as a new life. Your own saves are not used.'));
    page.append(el('h2', 'The passage'), el('p', found.edition));
    if (found.status === 'matched') {
        for (const part of found.passage) {
            const box = el('section', null, 'sheet');
            box.append(el('h3', 'Chapter ' + part.chapter + ' · Became a choice in the game'));
            for (const p of part.paragraphs) box.append(el('p', '¶' + p.n + '  ' + p.text));
            page.append(box);
        }
    } else {
        page.append(el('p', found.status === 'changed'
            ? 'The text no longer matches what was checked, so no passage is shown. Different paragraphs: ' +
                found.differs.map(d => 'ch. ' + d.chapter + ' ¶' + d.paragraph).join(', ') + '.'
            : 'The stored edition is not available on this computer, so no passage is shown.'));
    }
    page.append(el('h2', 'Returned readings'));
    for (const r of found.readings) {
        const box = el('section', null, 'sheet');
        box.append(el('h3', (verdicts[r.verdict] || 'Not judged') + ' · Became a choice in the game'));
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
