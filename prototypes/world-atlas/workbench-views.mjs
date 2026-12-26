// Workbench drafts page (G4) and the "Draft work" block for a codex row. Reads /drafts and /codex/<ledger>/draft; the only write
// is POST /drafts, which saves a server-built brief and never overwrites. Nothing here runs a lane, edits code or marks proof.
import {element as el} from '/canvas.mjs';
import {collectionRoute} from './scene-collection.mjs';
import {sceneVariantsView} from './scene-variants-view.mjs';

const get = async url => {const r = await fetch(url); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || r.statusText); return r.json();};
const STATUS = {open: 'Nothing changed', 'row-changed': 'The entry changed, check it again', 'row-gone': 'The entry is gone'};

/** The block inside a codex row detail. */
export function draftBlock(ledger, id, go) {
    const box = el('div', null, 'codex-draft'), out = el('div');
    const preview = el('button', 'Preview draft brief'), save = el('button', 'Save draft'), copy = el('button', 'Copy brief');
    for (const b of [preview, save, copy]) b.type = 'button';
    copy.hidden = true;
    let text = '';
    preview.onclick = async () => {
        out.replaceChildren(el('p', 'Building the brief…', 'codex-missing'));
        try {const d = await get(`/codex/${ledger}/draft?id=${encodeURIComponent(id)}`); text = d.text; out.replaceChildren(el('pre', text)); copy.hidden = false;}
        catch (e) {out.replaceChildren(el('p', 'Draft failed: ' + e.message, 'codex-missing'));}
    };
    save.onclick = async () => {
        save.disabled = true;
        try {
            const r = await fetch('/drafts', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ledger, id})});
            const d = await r.json();
            const msg = r.status === 201 ? `Saved to ${d.path}. A proposal only: nothing was run.` : r.status === 409 ? `A draft for this row already exists: ${d.path}. Open it in Workbench › Drafts.` : 'Save failed: ' + (d.error || r.statusText);
            out.prepend(el('p', msg, 'codex-missing'));
            if (r.status === 201 || r.status === 409) {const link = el('button', 'Open Drafts'); link.type = 'button'; link.onclick = () => go('workbench/drafts'); out.prepend(link);}
        } catch (e) {out.prepend(el('p', 'Save failed: ' + e.message, 'codex-missing'));}
        save.disabled = false;
    };
    copy.onclick = async () => {try {await navigator.clipboard.writeText(text); copy.textContent = 'Copied';} catch {copy.textContent = 'Copy blocked: select the text';}};
    const bar = el('div', null, 'codex-tools'); bar.append(preview, save, copy);
    box.append(el('p', 'Draft the next step for this row as a brief in the owner\'s shape. Saving writes a proposal file; it runs nothing.', 'codex-missing'), bar, out);
    return box;
}

/** Workbench › Drafts: saved drafts and whether their row moved since. */
export async function draftsView({main, go, data, button}) {
    const route = /^#workbench\/drafts\/variants(?:\/([a-f0-9-]{36}))?$/.exec(location.hash);
    if (route) return sceneVariantsView({main, data, button, variantId: route[1]});
    main.replaceChildren();
    const root = el('section', null, 'codex'); root.setAttribute('aria-label', 'Drafts');
    main.append(root);
    root.append(el('h1', 'Drafts'), el('p', 'Next steps you saved from the Codex. If an entry changed after you saved, look at it again first.', 'page-lead'));
    const collection = el('a', 'Your saved scenes and rewrites');
    collection.href = collectionRoute;
    root.append(collection);
    let list;
    try {list = (await get('/drafts')).drafts;} catch (e) {root.append(el('p', 'Drafts could not be read: ' + e.message)); return;}
    if (!list.length) {root.append(el('p', 'No drafts yet. Open an entry in the Codex and choose Save draft.', 'codex-missing')); return;}
    const t = el('table'), head = el('tr');
    for (const h of ['Entry', 'Next step', 'Since then', 'Was', 'Is now', 'File']) head.append(el('th', h));
    t.append(head);
    for (const d of list) {
        const tr = el('tr'), rowCell = el('td'), b = el('button', d.meta.key); b.type = 'button';
        b.onclick = () => go(`codex/${d.meta.ledger}/${encodeURIComponent(d.meta.id)}`);
        rowCell.append(b);
        tr.append(rowCell, el('td', d.meta.kind + (d.meta.gated ? ' (gated)' : '')), el('td', STATUS[d.status] || d.status), el('td', d.meta.stateAtDraft || ''), el('td', d.current?.state ?? 'gone'), el('td', d.path));
        t.append(tr);
    }
    root.append(t);
}

const BENCH = [
    ['Put a place on a walk', 'transfer', 'Choose which part of Tingen a place from the book belongs to. Then build a test copy of the game’s map and see what changed.'],
    ['Jobs for the game', 'handoffs', 'Finds from a book, passed on to be built, and what came back.'],
    ['Played in the game', 'play-evidence', 'Which actions have really been played, and in which build.'],
    ['Ideas and backlogs', 'ideas', 'Every idea for OOPS and the file that owns it.'],
    ['Drafts', 'drafts', 'Next steps you saved from the Codex, and your saved scenes and rewrites.'],
    ['Make a village site', 'site', 'Name a small place, choose what you gather there and what you make from it, and save it for the game.'],
    ['Card-world trial', 'card-trial', 'A test of playing a book world as cards.'],
];
/** Workbench, first page: what each bench is for. */
export function workbenchStart({main}) {
    main.replaceChildren();
    const page = el('section', null, 'page bench-start'), list = el('ul', null, 'bench-list');
    page.append(el('h1', 'Workbench'), el('p', 'Seven jobs for getting a place, a scene or an idea from a book into OOPS. Your saved game changes only when you import a file yourself.', 'page-lead'), list);
    for (const [title, view, text] of BENCH) {
        const li = el('li'), a = el('a', title); a.href = '#workbench/' + view; li.append(a, el('p', text)); list.append(li);
    }
    main.append(page);
}
