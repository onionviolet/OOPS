// What the batch readers found, drawn: Progress › Reader findings (one row per read world, one column per row
// family), a world's Things (census entities, abilities, laws, services), and its Making tree (inputs → working →
// products, from reader rules or the game's recipe book). Read-only; digests come from /readers/<world>.
import {sceneChoices, recordedOptions} from './scene-choices.mjs';
import {collectionRoute, generationOf, parseSceneReference, pinScene, readCollection, writePin} from './scene-collection.mjs';
import {boxCanvas, element as el} from '/canvas.mjs';
import {personReaderDetailSections, personDescriptionSections, personTieSection, peopleEvidenceLabel} from '/people-detail-views.mjs';
import {desk, readLocator, sceneTitle, sceneTime, settleRecord, softenSources} from '/atlas-views.mjs';
import {identities} from './person-identity.mjs';
import {inStoryOrder, limitCast, limitControl, limitName, limitReading, placed, readingQuery, limitEnd, prepareReading, readTo, setReading, storyOrder, trailBooks, trailChapter, withLead} from './reading-order.mjs';
import {worldRoster} from '/world-entry-inventory.mjs';
import {worldTitle} from '/library-views.mjs';
import {appendPlaceDetails} from './place-details-view.mjs';
import {lifePrice, publicLifeRow} from './texture-life.mjs';
import {appendCensusDetails} from './census-details-view.mjs';
import {boundedCache} from './bounded-cache.mjs';
import {appendRecordHandoffs} from './record-handoffs-view.mjs';
import {activitiesForPlace,placeSearchText,nativeActivityPlaces,nativePlaceDigest} from './place-activities.mjs';

const MAX = 72;
// Same rule as game-making.mjs ruleState (that module imports game code, so the browser keeps its own copy).
const ruleState = links => !links?.length ? 'absent' : links.some(l => l.playable) ? 'playable' : links.some(l=>l.bound)?'bound':'recorded';
const MAKING = ['craft', 'potion', 'rite', 'spell'];
const isPower = r => r.kind === 'ability' || r.kind === 'spell';
const cache = boundedCache({maxEntries:2,maxWeight:32*1024*1024});
function sourceLink(world, view, id, label) {
    const a = el('a', label);
    a.href = `#world/${world}/${view}/${encodeURIComponent(id)}`;
    return a;
}

function activityHandoffs(world, activity) {
    const panel=el('details'), content=el('div');
    content.setAttribute('aria-live','polite');
    panel.append(el('summary','Jobs that used this play test'),content);
    let loading=false;
    panel.ontoggle=async()=>{
        if(!panel.open||loading)return;
        loading=true; content.textContent='Checking the local Workbench…';
        try {
            const query=new URLSearchParams({world,activity:activity.id});
            const response=await fetch('/activity-handoffs?'+query,{cache:'no-store'});
            if(!response.ok)throw Error();
            const {entries,unreadable}=await response.json();
            content.replaceChildren();
            for(const entry of entries){
                const link=el('a',entry.origin+' · '+entry.label);
                link.href='#workbench/handoffs/'+entry.id;
                const row=el('p');row.append(link,' · ',el('small',entry.consumers.join(' · ')));content.append(row);
            }
            if(!entries.length)content.append(el('p','No job has used this play test yet.'));
            if(unreadable)content.append(el('p','Some local Workbench files could not be read.'));
        } catch {content.textContent='Workbench unavailable. Close and reopen to retry.';}
        finally {loading=false;}
    };
    return panel;
}
export async function readerDigest(world, generation) {
    const limit = readTo(world);
    const scope = limit ? readingQuery({[world]:[limit.volume,limit.chapter]}) : '';
    const args = [generation && 'generation=' + encodeURIComponent(generation), scope].filter(Boolean).join('&');
    const key = world + (args ? '?' + args : '');
    const existing = cache.get(key);if(existing)return existing;
    const pending = fetch('/readers/' + key).then(async r => {
        if(!r.ok){cache.delete(key);return null;}
        const text = await r.text(),value = JSON.parse(text);
        if (limit) {
            if (value.limited?.volume !== limit.volume || value.limited.chapter !== limit.chapter) throw Error('Mismatched chapter limit.');
            const end = limitEnd(value.reading, limit.volume, limit.chapter);
            value.open = locator => storyOrder(locator, value.reading) < end;
        }
        cache.set(key,Promise.resolve(value),text.length*2);return value;
    }).catch(()=>{cache.delete(key);return null;});
    return cache.set(key,pending);
}
function grid(items, cols, dx = 210, dy = 80, y0 = 0) {
    return items.map((it, i) => ({...it, x: (i % cols) * dx, y: y0 + Math.floor(i / cols) * dy}));
}
const tabs = (main, options, current, pick, label = 'Kinds') => {
    const nav = el('nav', null, 'canvas-index');
    nav.setAttribute('aria-label', label);
    for (const [id, label] of options) {
        const b = el('button', label); b.type = 'button'; b.onclick = () => pick(id);
        b.setAttribute('aria-pressed', String(id === current)); nav.append(b);
    }
    main.append(nav);
};

const NOT_DRAWN = 'Things opens people, routines, ties and place affordances. Reader scenes opens collected scene records. The digests omit raw source text, census notes, scene knowledge prose and sealed details.';

export function findingsView({main, data, controls}) {
    main.replaceChildren();
    const f = data.findings, bar = controls();
    if (!f) {bar.append(el('p', 'The reading results are missing from this copy of the Atlas.')); return;}
    const read = f.worlds.filter(w => w.read), waiting = f.worlds.filter(w => !w.read);
    bar.remove();
    const article = el('article', null, 'sheet findings-sheet');
    article.append(el('h2', 'What the reading found'), el('p', `${read.length} worlds read${waiting.length ? `, ${waiting.length} waiting` : ''}. Pick a number to open what was found.`, 'page-lead'));
    const table = el('table', null, 'findings-matrix'), head = el('tr');
    head.append(el('th', 'World'), el('th', 'Parts read'));
    for (const c of f.columns) head.append(el('th', c.label));
    const thead = el('thead'); thead.append(head); table.append(thead);
    const body = el('tbody');
    for (const w of [...read.sort((a, b) => b.read - a.read), ...waiting.sort((a, b) => b.planned - a.planned)]) {
        const tr = el('tr'); tr.dataset.state = w.read ? 'read' : 'none';
        const name = el('th'); name.scope = 'row';
        if (w.read) {const a = el('a', worldTitle(w.world)); a.href = '#world/' + w.world + '/things'; name.append(a);} else name.textContent = worldTitle(w.world);
        tr.append(name, el('td', w.read ? `${w.registryRead}${w.planned && w.registryRead < w.planned ? ' of ' + w.planned : ''}${w.extraSlices ? ' + ' + w.extraSlices : ''}` : `0 of ${w.planned}`));
        for (const c of f.columns) {
            const n = w.counts[c.id]?.distinct || 0, td = el('td', w.read ? String(n) : '');
            td.dataset.state = !w.read ? 'none' : !n ? 'empty' : c.id !== 'scenes' || w.sceneIndex ? 'drawn' : 'rows';
            if (c.id === 'scenes' && w.sceneIndex) {
                const a = el('a', String(n)); a.href = '#world/' + w.world + '/reader-scenes';
                a.setAttribute('aria-label', `${worldTitle(w.world)} reader scenes (${n})`);
                td.replaceChildren(a);
            }
            if (['people', 'creatures', 'places', 'abilities', 'groups'].includes(c.id) && n) {
                const a = sourceLink(w.world, 'things', c.id, String(n));
                a.setAttribute('aria-label', `${worldTitle(w.world)} ${c.id} (${n})`);
                td.replaceChildren(a);
            }
            td.title = `${c.label}: ${w.counts[c.id]?.rows || 0} rows, ${n} distinct`;
            tr.append(td);
        }
        body.append(tr);
    }
    table.append(body);
    const scroller = el('div', null, 'findings-scroll'); scroller.append(table);
    const about = el('details'); about.append(el('summary', 'What is counted'), el('p', 'Each thing is counted once, however often it was read. Underlined numbers open a page. ' + NOT_DRAWN)); article.append(scroller, about);
    main.append(article);
}

function choiceBrowser({sheet, bar, digest, data, worldId, button, archive}) {
    const places = new Map(digest.entities.filter(e => e.col === 'places').map(e => [e.id, e.label]));
    const title = archive ? 'Lord of Mysteries · Volume 1' : worldTitle(worldId);
    sheet.append(el('h2', title + ' · Choices'),
        el('p', 'Compare the path taken with alternatives recorded by readers. Inferred options may never appear in the text.'),
        sourceLink(worldId, 'reader-scenes', '', 'All reader scenes'));
    const search = el('input'), filter = el('select');
    search.type = 'search';
    search.placeholder = 'Action, place or locator';
    search.setAttribute('aria-label', 'Search choices');
    filter.setAttribute('aria-label', 'Choices to show');
    filter.append(el('option', 'With untaken options'), el('option', 'All recorded choices'));
    const generation = generationOf(data);
    let pins = new Set(), storageAvailable = true;
    try {
        const collection = readCollection(localStorage, data);
        pins = new Set(collection.pins.filter(p => p.world === worldId && p.generation === generation).map(p => p.id));
    } catch { storageAvailable = false; }
    const collected = button('Collected', () => {
        showingPins = !showingPins;
        search.disabled = filter.disabled = showingPins;
        offset = 0;
        render();
    });
    const note = el('p', null, 'note');
    let showingPins = false;
    const workbench = el('a', 'Compare in Workbench');
    workbench.href = collectionRoute;
    note.setAttribute('role', 'status');
    bar.append(search, filter, collected, workbench);
    sheet.append(note);
    const list = el('div', null, 'choice-list'), count = el('output'), nav = el('nav', null, 'reader-scenes-pager');
    const available = sceneChoices(digest.scenes, {archive});
    const size = 12;
    let offset = 0;
    const prev = button('Previous', () => {offset -= size; render();});
    const next = button('Next', () => {offset += size; render();});
    nav.setAttribute('aria-label', 'Choice pages');
    nav.append(prev, count, next);
    sheet.append(nav, list);
    function render() {
        const rows = showingPins ? available.filter(s => pins.has(s.id))
            : sceneChoices(digest.scenes, {archive, places, query: search.value, untaken: filter.selectedIndex === 0});
        const pinCount = () => available.filter(s => pins.has(s.id)).length;
        collected.textContent = showingPins ? 'Back to search' : 'Collected (' + pinCount() + ')';
        note.textContent = storageAvailable ? '' : 'Could not read or write your local collection. Check browser storage and try again.';
        prev.disabled = offset === 0;
        next.disabled = offset + size >= rows.length;
        count.textContent = rows.length ? (offset + 1) + '–' + Math.min(offset + size, rows.length) + ' of ' + rows.length + ' scenes' : 'No matching choices';
        list.replaceChildren();
        if (!rows.length) list.append(el('p', showingPins ? 'Return to search and collect a scene to compare here.'
            : 'Try a shorter search or select All recorded choices.'));
        for (const scene of rows.slice(offset, offset + size)) {
            const card = el('article'), columns = el('div', null, 'choice-columns');
            const heading = el('div', null, 'reader-scenes-heading');
            const pin = button(pins.has(scene.id) ? 'Remove' : 'Collect', () => {
                const keep = !pins.has(scene.id);
                const entry = pinScene({world: worldId, generation, scene, title, place: places.get(scene.place) || scene.place});
                try {
                    writePin(localStorage, entry, keep);
                    storageAvailable = true;
                } catch {
                    storageAvailable = false;
                    note.textContent = 'Could not save your collection. Check browser storage and try again.';
                    return;
                }
                if (keep) pins.add(scene.id);
                else pins.delete(scene.id);
                if (showingPins && rows.length === offset + 1) offset = Math.max(0, offset - size);
                if (showingPins) {
                    render();
                    collected.focus();
                } else {
                    pin.textContent = keep ? 'Remove' : 'Collect';
                    collected.textContent = 'Collected (' + pinCount() + ')';
                    note.textContent = keep ? 'Scene collected.' : 'Scene removed from collection.';
                }
            });
            heading.append(el('h3', [places.get(scene.place) || scene.place, scene.locator || scene.id].filter(Boolean).join(' · ')), pin);
            card.append(heading);
            for (const [taken, label] of [[true, 'Taken'], [false, 'Untaken'], [null, 'Decision unknown']]) {
                const options = recordedOptions(scene.detail).filter(o => (o.taken ?? null) === taken);
                if (!options.length) continue;
                const group = el('section');
                group.append(el('h4', label));
                for (const o of options) {
                    const line = el('p', o.text);
                    line.append(el('small', [SOURCE_LABEL[o.label] || 'Not marked how sure', o.locator].filter(Boolean).join(' · ')));
                    group.append(line);
                }
                columns.append(group);
            }
            const more = el('details');
            more.append(el('summary', 'Inspect scene and requirements'));
            more.addEventListener('toggle', () => {
                if (more.open && !more.querySelector('article')) more.append(sceneRecord(scene, digest, data, worldId));
            });
            card.append(columns, more);
            list.append(card);
        }
    }
    search.oninput = filter.onchange = () => {offset = 0; render();};
    render();
}

/** One world as far as this reader has read: the notes, the game's cast notes, and nothing from later. */
async function openWorld(worldId, data) {
    const raw = await readerDigest(worldId, data.snapshot?.readerGeneration), whole = prepareReading(raw), limit = whole?.reading ? readTo(worldId) : null;
    setReading(whole?.reading);
    if (!limit) return {raw, digest: whole, data, limit: null, reading: whole?.reading};
    const digest = limitReading(whole, limit), pack = data.books?.[worldId];
    return {raw, digest, limit, reading: whole.reading, data: {...data, ...(pack ? {books: {...data.books, [worldId]: limitCast(pack, digest)}} : {}), bookIndex: {}, personActions: {}, placeActions: {}, placeActivities: {}}};
}
const redraw = () => dispatchEvent(new HashChangeEvent('hashchange'));
/** What the shared page needs to show and explain the limit. */
function limitParts(worldId, {reading, limit}) {
    if (!reading?.chapters) return {note: 'Covers everything read so far, endings included.'};
    const name = limit && limitName(limit, reading), away = [];
    if (limit) {
        const more = el('button', 'Show everything'); more.type = 'button';
        more.onclick = () => {localStorage.removeItem('oops-atlas:read-to:' + worldId); redraw();};
        away.push(el('h2', 'Not by ' + name), el('p', `The notes first mention this later than ${name}, or do not say where. Read on, or lift the limit.`), more);
    }
    return {limit: limitControl({world: worldId, reading, el, change: redraw}), away: limit ? away : null,
        note: limit ? `Shows what the notes place by ${name}. Rows with no chapter are left out. Search follows the same limit.` : 'Covers everything read so far, endings included.'};
}
/** The game's own scenes, place by place, under the same limit. */
export async function castScenesView(shared, draw) {
    const {main, worldId} = shared; main.replaceChildren();
    const status = el('p', 'Opening the scenes…'); status.setAttribute('role', 'status'); main.append(status);
    const world = await openWorld(worldId, shared.data); if (!status.isConnected) return;
    const {limit, note} = limitParts(worldId, world); draw({...shared, data: world.data, limit, limitNote: world.limit ? note : null});
}
/** The drawn map of the game's places, under the same limit as the list. */
export async function boxMapView(shared, draw) {
    const {main, worldId} = shared; main.replaceChildren();
    const status = el('p', 'Opening the map…'); status.setAttribute('role', 'status'); main.append(status);
    const world = await openWorld(worldId, shared.data); if (!status.isConnected) return;
    draw({...shared, data: world.data, focus: undefined, fixed: true});
}
export async function readerScenesView({main, data, controls, worldId, button, focus}) {
    main.replaceChildren();
    const exact = focus?.startsWith('evidence:'), ref = exact ? parseSceneReference(focus) : null;
    const page = el('section', null, 'page'), loading = el('p', 'Opening the scenes…'); loading.setAttribute('role', 'status'); page.append(loading); main.append(page);
    const world = exact ? {digest: ref ? await readerDigest(worldId, ref.generation || data.snapshot?.readerGeneration) : null} : await openWorld(worldId, data), digest = world.digest;
    if (!page.isConnected) return;
    if (exact) {
        const scene = digest?.scenes.find(row => row.id === ref?.id), back = el('a', 'Back to the Workbench collection');
        back.href = collectionRoute; page.replaceChildren(back);
        if (scene) {
            const holder = el('article', null, 'reader-scenes'); page.append(holder);
            sceneRecord(holder, scene, digest, data, worldId); holder.append(el('p', 'Saved from reading copy ' + ref.generation, 'record-names')); settleRecord(holder);
        } else page.append(el('h1', 'The saved scene is not in this copy'), el('p', 'The Workbench still has what was saved with your pin or variant.', 'page-lead'));
        return;
    }
    if (!digest?.scenes) {page.replaceChildren(el('h1', 'Scenes'), el('p', 'Nobody has collected scenes for this world yet.', 'page-lead')); return;}
    if (focus === 'choices' || (worldId === 'lotm' && focus === 'volume1-choices')) {
        page.remove();
        const bar = controls(), sheet = el('section', null, 'sheet reader-scenes'); bar.classList.add('reader-scenes-controls');
        const kept = new Set(digest.scenes.map(s => s.id));
        choiceBrowser({sheet, bar, digest: world.limit ? {...world.raw, scenes: world.raw.scenes.filter(s => kept.has(s.id))} : world.raw, data, worldId, button, archive: focus === 'volume1-choices'}); main.append(sheet); return;
    }
    const names = new Map(digest.entities.map(e => [e.id, e.label]));
    for (const r of digest.rules || []) if ((isPower(r) || r.kind === 'institution') && !names.has(r.id)) names.set(r.id, r.name);
    const labels = new Map([...names].map(([id, label]) => [id, {label}])), place = s => s.place ? refName(s.place, labels) : null;
    const ordered = digest.scenes.slice().sort(inStoryOrder), byId = new Map(ordered.map((s, i) => [s.id, i]));
    const row = (s, chapters) => ({id: s.id, name: sceneTitle(s), sentence: true, scene: s, head: chapters ? capital(readLocator(s.locator) || 'No chapter noted') : null,
        line: () => [place(s), sceneTime(s), chapters ? null : readLocator(s.locator)].filter(Boolean).join(' · '),
        search: () => [s.id, place(s), ...(s.locators || [s.locator]), ...[...(s.people || []), ...(s.refs || []), ...(s.powers || []), ...(s.groups || [])].map(id => names.get(id) || id), ...(s.detail?.actions || []).map(a => a.text)]});
    const rows = ordered.map(s => row(s, true)), chosen = keep => rows.filter(r => keep(r.scene)).map(r => ({...r, head: r.head}));
    const shard = focus?.startsWith('shard:') ? focus.slice(6) : null, isScene = byId.has(focus);
    const linked = s => [s.place, ...(s.people || []), ...(s.refs || []), ...(s.powers || []), ...(s.groups || [])];
    // A link from a person or a place opens their scenes. Any other text is a search.
    const about = focus && !isScene && !shard ? chosen(s => linked(s).includes(focus)) : [];
    const special = shard ? [{id: 'shard:' + shard, label: 'One part of the reading', rows: () => chosen(s => s.shards?.includes(shard))}]
        : about.length ? [{id: 'about:' + focus, label: 'With ' + (names.get(focus) || refName(focus, labels)), count: about.length, rows: () => about}] : [];
    const choice = chosen(s => recordedOptions(s.detail).length);
    const places = [...Map.groupBy(ordered.filter(s => names.has(s.place)), s => s.place)].sort((a, b) => b[1].length - a[1].length).slice(0, 14);
    const groups = [{title: 'Scenes', items: [...special, {id: 'story', label: 'In story order'}, ...(choice.length ? [{id: 'choice', label: 'With a choice to make', count: choice.length, rows: () => choice}] : [])]},
        ...(places.length ? [{title: 'Where', items: places.map(([id, found]) => ({id: 'at:' + id, label: names.get(id), count: found.length, rows: () => chosen(s => s.place === id)}))}] : [])];
    const base = `#world/${worldId}/reader-scenes`;
    const parts = limitParts(worldId, world); data = world.data;
    page.remove();
    desk({main, limit: parts.limit, away: parts.away, key: worldId + '/scenes' + (special.length ? '/' + focus : ''), title: special[0]?.label || 'Scenes', noun: 'scenes', rows, groups, focus: isScene ? focus : null, query: focus && !isScene && !special.length ? focus : null,
        href: r => r.id ? `${base}/${encodeURIComponent(r.id)}` : special.length ? `${base}/${encodeURIComponent(focus)}` : base, placeholder: 'Find by person, place or event',
        empty: world.limit ? 'No scenes are placed this early. Read a little further.' : 'No scenes have been collected for this world yet.',
        note: [parts.note, digest.sealedScenes ? `${digest.sealedScenes} more scenes are kept closed because they hold secrets of the game.` : null].filter(Boolean).join(' '),
        extra: [{title: 'In the game', items: data.books?.[worldId]?.places.some(p => p.scenes?.length) ? [{label: 'Scenes in the game, place by place', href: `#world/${worldId}/scenes`}] : []}, {title: 'Compare', items: [...(choice.length ? [{label: 'Choices side by side', href: base + '/choices'}] : []), ...(choice.length && worldId === 'lotm' ? [{label: 'Volume 1 choices', href: base + '/volume1-choices'}] : [])]}].filter(g => g.items.length),
        open(r, record) {
            sceneRecord(record, r.scene, digest, data, worldId);
            const i = byId.get(r.id), nav = el('nav', null, 'scene-steps'); nav.setAttribute('aria-label', 'Story order');
            for (const [j, word] of [[i - 1, 'Before this'], [i + 1, 'After this']]) if (ordered[j]) {
                const a = sourceLink(worldId, 'reader-scenes', ordered[j].id, sceneTitle(ordered[j])), box = el('p'); box.append(el('small', word), a); nav.append(box);
            }
            record.append(nav);
        }});
}

const TOKEN_TEXT = /^[\w-]+(?:\.[\w-]+)+$/;
const readable = text => TOKEN_TEXT.test(text || '') ? text.split('.').at(-1).replaceAll('-', ' ') : text;
const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
function sceneRecord(side, scene, digest, data, worldId) {
    const record = el('section', null, 'reader-scene-record making-item-record');
    const names = new Map(digest.entities.map(e => [e.id, {label: e.label, col: e.col}]));
    for (const rule of digest.rules) if ((isPower(rule) || rule.kind === 'institution') && !names.has(rule.id)) names.set(rule.id, {label: rule.name});
    const linked = id => names.has(id) ? sourceLink(worldId, names.get(id).col === 'people' ? 'people' : 'things', id, names.get(id).label) : id === 'lead' ? 'the main character' : refName(id, names);
    const detail = scene.detail || {}, caption = (row, ...more) => {const text = [...more, SOURCE_LABEL[row.label], row.locator].filter(Boolean).join(' · '); return text ? [el('small', text)] : [];};
    const stepFields = {requires: 'Needs', inputs: 'Uses up', using: 'Uses', target: 'Aimed at', outputs: 'Makes', gains: 'Gains', results: 'Leads to', witnesses: 'Seen by'};
    function action(row) {
        const parts = [capital(row.text), ...(row.actor ? [' · ', linked(row.actor)] : []), ...caption(row, row.minutes != null ? `${row.minutes} min` : null)];
        const fields = Object.entries(row.means || {}).filter(([key]) => Object.hasOwn(stepFields, key));
        const meta = [row.kind, row.class !== 'other' ? row.class : null, row.habit].filter(Boolean);
        if (fields.length || meta.length) {
            const details = el('details', null, 'reader-step-details'); details.append(el('summary', 'How'));
            if (meta.length) details.append(el('p', meta.join(' · ')));
            for (const [field, values] of fields) {
                const line = el('p'); line.append(stepFields[field] + ': ');
                values.forEach((v, i) => line.append(...(i ? [', '] : []), linked(v))); details.append(line);
            }
            parts.push(details);
        }
        return parts;
    }
    const scenesById = new Map(digest.scenes.map(s => [s.id, s]));
    record.append(el('h2', sceneTitle(scene)));
    const context = el('p', null, 'record-line'), date = said(detail.date?.text), when = [date && !/^unstated/i.test(date) ? capital(date) : null, sceneTime(scene)].filter(Boolean).join(', ');
    context.append(...(scene.place ? [linked(scene.place)] : ['Place not given']), when ? ' · ' + when : ''); record.append(context);
    record.append(el('small', [SOURCE_LABEL[detail.date?.label] === 'Inferred' ? 'The date is a guess' : null, scene.locator].filter(Boolean).join(' · ')));
    const cast = data.books?.[worldId]?.places.find(p => p.scenes?.some(s => s.kind === 'beat' && s.id === scene.id)), oops = el('p', 'In OOPS · ', 'making-item-status');
    if (cast) oops.append('Part of the game at ', sourceLink(worldId, 'places', cast.id, cast.name), '. Not checked in play.'); else oops.append('Not in the game, as far as this Atlas knows.');
    record.append(oops);
    const titled = sceneTitle(scene).toLocaleLowerCase();
    record.append(sourceRecordSection('What happens', (detail.actions || []).map(action), 'No steps recorded.', 12));
    const ends = (detail.outcomes || []).filter(o => (o.fact || o.value) && withLead(o.fact || '', scene.id).toLocaleLowerCase() !== titled);
    if (ends.length) record.append(sourceRecordSection('How it ends', ends.map(o => {const fact = withLead(capital(readable(o.fact)), scene.id), value = said(readable(o.value)); return [fact || value, ...(fact && value && value !== fact ? [el('small', capital(value))] : [])];})));
    const options = (detail.options || []).map(row => [capital(row.text), ...caption(row, row.taken === true ? 'Taken' : row.taken === false ? 'Not taken' : null, row.needs?.length ? 'Needs ' + row.needs.map(id => refName(id, names)).join(', ') : null)]);
    if (detail.choices?.length) record.append(sourceRecordSection('The choice', detail.choices.map(row => {const others = row.alternatives.filter(a => a !== row.text); return [capital(row.text), ...caption(row, others.length ? 'Could have: ' + others.join('; ') : null)];})));
    if (options.length) record.append(sourceRecordSection('What was possible', options));
    const people = (scene.people || []).filter(id => id !== 'lead');
    if (people.length) record.append(lineSection('Who is there', people.map(linked)));
    const records = [...new Set([...(scene.refs || []), ...(scene.powers || []), ...(scene.groups || [])])];
    if (records.length) record.append(lineSection('Also in it', records.map(linked)));
    if (detail.anchors?.length) record.append(sourceRecordSection('Numbers', detail.anchors.map(a => [capital(a.fact) + ': ' + (a.approx ? 'about ' : '') + [a.value, a.unit].filter(v => v != null).join(' '), ...caption({locator: a.locator})])));
    const related = (detail.related || []).filter(dep => scenesById.has(dep.id));
    if (related.length) record.append(sourceRecordSection('Follows from', related.map(dep => [sourceLink(worldId, 'reader-scenes', dep.id, sceneTitle(scenesById.get(dep.id))), ...(dep.kind === 'needs' ? [el('small', 'This scene needs it')] : [])])));
    const evidence = el('details'); evidence.append(el('summary', 'Source references'), el('p', [scene.id, ...(scene.locators || [])].join(' · ')));
    record.append(evidence);
    side.append(record);
}

function rulesFor(d, kinds) {return d.rules.filter(r => kinds ? kinds.includes(r.kind) : true);}
// Item index over a set of workings: who makes it, who uses it.
function itemIndex(rules, entities = []) {
    const known = new Map(entities.map(e => [e.id, e])), items = new Map();
    const get = x => items.get(x.id) || items.set(x.id, {id: x.id, label: x.label, matched: x.matched !== false, kind: known.get(x.id)?.kind, madeBy: [], usedIn: []}).get(x.id);
    for (const r of rules) {for (const x of r.inputs) get(x).usedIn.push(r.id); for (const x of r.products) get(x).madeBy.push(r.id);}
    return items;
}
const role = it => it.madeBy.length && it.usedIn.length ? 'intermediate' : it.madeBy.length ? 'product' : 'raw';
const ROLE_GROUP = {raw: 'source', intermediate: 'partial', product: 'reached'};
const GAME_LINE = {playable: 'Playable in the game',bound:'Native binding exists; playable receipt pending', recorded: 'Recorded in a game source table, not playable yet', review: 'Possible game rows under older citations', absent: 'Not in the game'};
const GAME_TABS = [['@playable', 'Playable'],['@bound', 'Built, not tried yet'], ['@recorded', 'Written down only'], ['@review', 'Source to check'], ['@absent', 'Not in the game']];
const ruleLine = r => [r.worldKind || r.kind, r.seen > 1 ? `seen in ${r.seen} slices` : null, r.locator].filter(Boolean).join(' · ');
/** Amount, unit and what is spent. A cost with no recorded amount says so. */
export const costText = c => (c.amount == null ? [c.what, c.unit, '(amount not given)'] : [c.amount, c.unit, c.what]).filter(x => x != null && x !== '').join(' ');
const minutesText = r => [r.minutes, ...(r.otherMinutes || [])].join(' or ') + ' minutes';
const quantityText = x => [x, ...(x.also || [])].map(v => [v.qty, v.unit].filter(y => y != null && y !== '').join(' ')).filter(Boolean).join(' or ');
function ruleFacts(r, list) {
    const amt = x => (x.qty != null ? quantityText(x) + ' × ' : '') + x.label + (x.role && x.role !== 'main' ? ` (${x.role})` : '') + (x.matched === false ? ' · not in the census' : '') + (x.fill ? ` · filled from the readers' steps (${x.fill})` : '');
    return list([
        `Kind: ${r.kind}${r.worldKind ? ' · ' + r.worldKind : ''}${r.category ? ' · ' + r.category : ''}`,
        r.inputs.length ? 'Takes: ' + r.inputs.map(amt).join(', ') : 'Takes: nothing recorded',
        r.products.length ? 'Makes: ' + r.products.map(amt).join(', ') : 'Makes: nothing recorded',
        r.outcome ? 'Makes no item; outcome: ' + r.outcome : null,
        r.costs?.length ? 'Costs: ' + r.costs.map(costText).join('; ') : null,
        r.minutes ? `Takes ${minutesText(r)}` : null, r.ritual ? 'Needs a ritual' : null,
        r.steps ? `${r.steps} recorded steps` : null, r.who ? `${r.who} people seen doing it` : null,
        r.state ? {absorbed: 'In upstream YAIR and OOPS', added: 'Added by OOPS', source: 'Upstream only'}[r.state] : null,
        r.gameState ? GAME_LINE[r.gameState] + (r.game?.length ? ': ' + r.game.map(g => `${g.label} (${g.table}${g.how === 'atlas link' ? ', atlas-authored link' : ''})`).join('; ') : '') : null,
        r.line ? `src/crafting_recipes.js line ${r.line}` : r.locator ? 'First locator: ' + r.locator : null,
    ].filter(Boolean));
}

const workingFocus = id => 'working:' + id;
const workingLink = (r, worldId) => MAKING.includes(r.kind) || r.state
    ? sourceLink(worldId, 'making', workingFocus(r.id), r.name) : sourceLink(worldId, 'things', r.id, r.name);
const SOURCE_LABEL = {S: 'Shown', T: 'Stated', I: 'Inferred', U: 'Unresolved'};
const recordCaption = values => values.filter(Boolean).length ? [el('small', values.filter(Boolean).join(' · '))] : [];
const materialEvidence = item => (item.sources?.length ? item.sources : item.locator ? [{locator: item.locator}] : [])
    .flatMap(source => recordCaption([SOURCE_LABEL[source.label], source.locator]));
const ruleEvidenceRows = rule => (rule.sources?.length ? rule.sources : rule.label || rule.locator ? [{label:rule.label,locator:rule.locator}] : [])
    .map(source => [SOURCE_LABEL[source.label] || 'Evidence label not recorded', ...recordCaption([source.locator])]);
function learningRows(acquisition, entity) {
    return (acquisition || []).flatMap(row => {
        const values = row.teacher ? [['Teacher ', entity(row.teacher), ...recordCaption([SOURCE_LABEL[row.label], row.locator])]] : [];
        for (const [key, label] of [['prerequisites', 'Prerequisites'], ['time', 'Learning time'], ['practice', 'Practice'], ['progressSign', 'Progress'], ['failure', 'Failure'], ['ceiling', 'Ceiling']]) {
            const entries = Array.isArray(row[key]) ? row[key] : row[key] ? [row[key]] : [];
            for (const entry of entries) values.push([entry, ...recordCaption([label, SOURCE_LABEL[row.label], row.locator])]);
        }
        return values;
    });
}
function appendResetRecord(record, resets) {
    if (!resets?.length) return;
    const rows = resets.flatMap(row => [
        [row.trigger, ...recordCaption(['Trigger', SOURCE_LABEL[row.label], row.locator])],
        ...(row.span ? [[row.span, el('small', 'Span')]] : []),
        ...(row.resets || []).map(text => [text, el('small', 'Resets')]),
        ...(row.keeps || []).map(text => [text, el('small', 'Kept')]),
        ...(row.ends ? [[row.ends, el('small', 'Ends')]] : []),
    ]);
    const section = sourceRecordSection('Reset and return', rows); section.dataset.readerReset = '';
    record.append(section);
}
const materialText = x => [quantityText(x), x.label, x.role && x.role !== 'main' ? `(${x.role})` : null,
    x.fill ? `(${x.fill} fill)` : null].filter(value => value != null && value !== '').join(' ');

function itemRecord(side, item, {digest, rules, worldId, game, data}) {
    const entities = new Map((digest?.entities || []).map(e => [e.id, e]));
    const entity = entities.get(item.id), exactLink = id => entities.has(id) ? sourceLink(worldId, 'things', id, entities.get(id).label) : id;
    const makes = rules.filter(r => r.products.some(x => x.id === item.id));
    const uses = rules.filter(r => r.inputs.some(x => x.id === item.id));
    const workings = [...new Set([...makes, ...uses])];
    const scenes = (digest?.scenes || []).filter(s => s.refs?.includes(item.id));
    const people = [...new Set([...scenes.flatMap(s => s.people || []), ...workings.flatMap(r => r.people || [])])].filter(id => entities.get(id)?.col === 'people');
    const places = [...new Set([...(entity?.places || []), ...scenes.map(s => s.place), ...workings.map(r => r.place)])]
        .filter(id => id && !/^unstated$/i.test(id));
    const links = data.gameMaking?.worlds?.[worldId]?.byRule || {};
    const direct = workings.flatMap(r => (links[r.id] || []).filter(link => link.how === 'cited'));
    const proposed = workings.some(r => links[r.id]?.some(link => link.how === 'atlas link'));
    const gameStatus = game ? (workings.some(r => r.state === 'absorbed' || r.state === 'added') ? 'The game has this recipe. Getting hold of one has not been checked.' : 'Only in the original game.')
        : direct.some(r => r.playable) ? 'You can use a recipe with this in the game. Getting hold of one has not been checked.'
            : direct.length ? 'The game has the recipe written down. No way to use it is confirmed.'
                : proposed ? 'It may match a recipe in the game. That match is a guess.' : 'Not in the game, as far as this Atlas knows.';
    const workingRows = (rows, field, label) => rows.map(r => {
        const result = r.results?.find(row => row.when === 'success' && (row.label === 'S' || row.label === 'T'));
        return [workingLink(r, worldId), ...recordCaption([
            r[field].length ? label + ' ' + r[field].map(materialText).join(', ') : null,
            field === 'products' && result ? 'On success: ' + result.what : null, r.locator,
        ])];
    });
    const record = el('section', null, 'reader-item-record making-item-record');
    record.append(el('h2', entity?.label || item.label));
    if (entity?.aliases?.length) record.append(el('p', 'Also called ' + entity.aliases.join(', ')));
    record.append(sourceRecordSection('What it is', (entity?.facts || []).map(f => [f.what, ...recordCaption([SOURCE_LABEL[f.label], f.locator])]),
        entity ? 'No sourced description linked yet.' : 'Named in a working or recipe.'));
    record.append(sourceRecordSection('Made by', workingRows(makes, 'inputs', 'Takes'), 'No maker linked here.'),
        sourceRecordSection('Used in', workingRows(uses, 'products', 'Makes'), 'No use linked here.'));
    if (people.length) record.append(sourceRecordSection('People', people.map(id => [exactLink(id)])));
    if (places.length) record.append(sourceRecordSection('Places', places.map(id => [exactLink(id)])));
    if (scenes.length) record.append(sourceRecordSection('Linked scenes', scenes.map(s => [sourceLink(worldId, 'reader-scenes', s.id, s.locator || s.id),
        ...recordCaption([entities.get(s.place)?.label, s.time])])));
    record.append(el('p', 'In OOPS · ' + gameStatus, 'making-item-status'));
    const evidence = el('details'); evidence.append(el('summary', 'Source references'), el('p', [item.id, entity?.first].filter(Boolean).join(' · ')));
    record.append(evidence); side.append(record);
}

function openWorking(main, r, worldId, list, entities = []) {
    const article = el('article', null, 'sheet making-item-sheet');
    const record = el('section', null, 'making-item-record');
    const items = xs => xs.map(x => [sourceLink(worldId, 'making', x.id, materialText(x)), ...materialEvidence(x)]);
    const statements = xs => (xs || []).map(x => [x.what, ...recordCaption([x.when, x.minutes != null ? `${x.minutes} min` : null, SOURCE_LABEL[x.label], x.locator])]);
    record.append(el('h2', r.name), el('p', ruleLine(r)),
        sourceRecordSection('Inputs', items(r.inputs), 'No inputs recorded.'),
        sourceRecordSection('Products', items(r.products), 'No item products recorded.'));
    if (isPower(r)) record.append(sourceLink(worldId, 'things', r.id, 'Open power record'));
    if (r.conditions?.length) record.append(sourceRecordSection('Conditions', r.conditions.map(x => [x])));
    if (r.procedure?.length) record.append(sourceRecordSection('Procedure', statements(r.procedure)));
    if (r.results?.length) record.append(sourceRecordSection('Results', statements(r.results)));
    if (r.limits?.length) record.append(sourceRecordSection('Limits and qualification', r.limits.map(text => [text])));
    const names = new Map(entities.map(entity => [entity.id, entity.label]));
    const learning = learningRows(r.acquisition, id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id)) : id);
    if (learning.length) record.append(sourceRecordSection('How it’s learned', learning));
    if (ruleEvidenceRows(r).length) record.append(sourceRecordSection('Source evidence', ruleEvidenceRows(r)));
    if (r.costs?.length || r.minutes || r.outcome) record.append(sourceRecordSection('Costs and outcome', [
        ...(r.costs || []).map(c => [costText(c), ...(c.locator ? [el('small', c.locator)] : [])]), ...(r.minutes ? [[minutesText(r)]] : []), ...(r.outcome ? [[r.outcome]] : []),
    ]));
    if (r.gameState) {
        const verifiedUpkeep=r.game?.find(link=>link.row==='lotm.craft.slumber-charm-upkeep'&&link.playable&&link.verification?.proof);
        const state = verifiedUpkeep ? 'Agent-verified upkeep for Slumber charms only, on a synthetic aged-charm workshop. The earned Klein route and other charm variants remain unverified.'
            : r.game?.length && r.game.every(link => link.how === 'atlas link') ? 'It may match a recipe in the game. That match is a guess.'
            : {playable: 'You can do this in the game.',bound:'Native upkeep binding for Slumber charms only. A playable receipt is pending.', recorded: 'Written into the game’s data. Nothing you can do with it yet.', review: 'The link to the game needs another look.', absent: 'Not in the game, as far as this Atlas knows.'}[r.gameState];
        record.append(el('p', 'In OOPS · ' + state, 'making-item-status'));
        if(verifiedUpkeep){const reference=el('p');reference.append(sourceLink(worldId,'reading','tracked:RA21','How the upkeep was checked'));record.append(reference);}
    }
    else if (r.state) record.append(list([{absorbed: 'Recipe in upstream and OOPS', added: 'Recipe in OOPS', source: 'Upstream recipe'}[r.state]]));
    article.append(record); main.append(article);
}

function candidateView({main, candidates, reader, treeHash, list}) {
    const sheet = el('section', null, 'sheet making-candidates');
    sheet.append(el('h2', 'LOTM charm candidates'));
    const exact = candidates.cards.filter(card => card.cites.includes(candidates.readerId));
    const linkStatus = exact.length ? `Direct citation on ${exact.length} of ${candidates.cards.length} craft rows.`
        : 'The craft rows use older citations. Confirm the proposed reader match against the source before changing any citations.';
    sheet.append(el('p', linkStatus), el('p', reader
        ? `${reader.name} · ${reader.id}${reader.locator ? ' · ' + reader.locator : ''}`
        : `The notes for ${candidates.readerId} are missing from this copy. What the game has is below.`));
    if (treeHash) {
        const tree = el('a', 'Open the silver-sheet making tree');
        tree.href = treeHash;
        sheet.append(tree);
    }
    const first = candidates.cards[0];
    sheet.append(el('h3', first.commands ? 'Verify first' : 'Implement first'),
        el('p', first.commands ? 'Walk from inscription to use in Tingen. Check the held item, its consumption and the effect in play.' : candidates.seam));
    const grid = el('div', null, 'making-candidate-grid');
    for (const card of candidates.cards) {
        const article = el('article', null, 'making-candidate');
        article.append(el('h3', card.label), el('p', card.action), el('h4', 'What’s missing'), el('p', card.commands
            ? `${card.commands} compiled steps. Reachability and play still need a receipt.`
            : card.reasons.join(' ') || 'No compiled steps in this act projection.'));
        article.append(el('h4', 'First use to check'), el('p', card.next));
        if (card.consumer) article.append(el('p', `${card.consumer.label} · ${card.consumer.commands ? 'compiled' : 'recorded, no compiled steps'}`));
        const evidence = el('details');
        evidence.append(el('summary', 'Where this comes from'), list([
            `${card.id} · src/lotm_craft_rows.js`, ...card.cites, ...card.locators, card.consumer?.id,
            card.effects.length ? `Effects requested by the source row · ${card.effects.join(', ')}` : null,
        ].filter(Boolean)));
        article.append(evidence);
        grid.append(article);
    }
    sheet.append(grid, el('h3', 'What we can reuse'), list(candidates.reuse.map(r => `${r.file} · ${r.text}`)), el('p', candidates.boundary));
    main.append(sheet);
}

const slumberItem = (item, slumber) => !!slumber && (item.id === slumber.id || item.label?.trim().toLowerCase() === 'slumber charm');
function slumberRecord({parent, slumber, digest, worldId, books, list}) {
    const record = el('section', null, 'making-item-record');
    const entities = new Map((digest?.entities || []).map(e => [e.id, e]));
    const refs = new Set([...slumber.refs, ...[...entities.values()].filter(e => slumberItem(e, slumber)).map(e => e.id)]);
    const locators = new Set(slumber.locators);
    const citedLocator = s => (s.locators || [s.locator]).find(locator => locators.has(locator));
    const scenes = (digest?.scenes || []).filter(s => s.refs?.some(id => refs.has(id)) || citedLocator(s));
    const people = new Map(slumber.people.map(p => [p.id, p]));
    for (const s of scenes) for (const id of s.people || []) {
        const e = entities.get(id);
        if (e?.col === 'people' && !people.has(id)) people.set(id, {id, label: e.label, role: 'Present in a linked scene'});
    }
    const places = [...new Set(scenes.map(s => s.place).filter(Boolean))];
    const route = (label, view, id) => sourceLink(worldId, view, id, label);
    const group = (title, rows, makeRow) => {
        const section = el('section'); section.append(el('h3', title));
        const ul = el('ul');
        for (const row of rows) {const li = el('li'); li.append(...makeRow(row)); ul.append(li);}
        section.append(ul); return section;
    };
    const methods = el('div', null, 'making-item-methods');
    const make = el('section'), use = el('section');
    make.append(el('h3', 'How to make it'), el('p', slumber.ingredients.join(' · ')), list(slumber.make));
    use.append(el('h3', 'How to use it'), el('p', slumber.use));
    methods.append(make, use);
    const connections = el('div', null, 'making-item-connections');
    connections.append(group('People', [...people.values()], p => [entities.has(p.id) ? route(p.label, 'things', p.id) : p.label, ` · ${p.role}`]));
    const placeRecords = places.map(id => [entities.has(id) ? route(entities.get(id).label, 'things', id) : id, ' · linked scene']);
    if (slumber.workshop) {
        const known = books?.[worldId]?.places.some(p => p.id === slumber.workshop);
        placeRecords.push([known ? route('Tingen silver workshop', 'places', slumber.workshop) : 'Tingen silver workshop', ' · OOPS making route']);
    }
    const placeGroup = group('Places', placeRecords, row => row);
    if (!placeRecords.length) placeGroup.append(el('p', 'No scene here yet.'));
    connections.append(placeGroup);
    const sceneGroup = group('Scenes', scenes, s => [route(citedLocator(s) || s.locator || s.id, 'reader-scenes', s.id),
        s.place ? ` · ${entities.get(s.place)?.label || s.place}` : '']);
    if (!scenes.length) {
        const chapters = [...new Set(slumber.locators.map(locator => locator.replace(/ p\d+$/, '')))];
        sceneGroup.append(el('p', 'Source chapters · ' + chapters.join(', ')));
    }
    connections.append(sceneGroup);
    const {game} = slumber;
    const status = game.make && game.use ? (game.upkeep ? (game.upkeepPlayable?'Inscribe and throw are wired in Tingen. Slumber-only upkeep is agent-verified on a synthetic aged-charm workshop through save, reload, Export, Import and later use. The earned Klein route and other charm variants remain unverified.':'Inscribe and throw are wired in Tingen. Slumber-only upkeep has a native binding; its playable receipt is pending.') : 'Inscribe and throw are wired in Tingen. Recharge for unused charms is missing.')
        : game.make ? 'Inscription is wired. Throwing and its sleep effect are missing.' : 'The make-and-use route is missing.';
    const evidence = el('details', null, 'making-item-evidence');
    evidence.append(el('summary', 'Source references and upkeep'), el('p', slumber.upkeep), list(slumber.locators));
    if(game.upkeepVerification){const reference=el('p');reference.append(sourceLink(worldId,'reading','tracked:RA21','How the upkeep was checked'));evidence.append(reference);}
    const effect = el('section'); effect.append(el('h3', 'What it does'), el('p', slumber.effect));
    record.append(el('h2', slumber.label), effect, methods, connections, el('p', 'In OOPS · ' + status, 'making-item-status'), evidence);
    parent.append(record);
}

// A world's Making tree. Overview: raw materials, intermediates and products ranked by how many workings touch them.
// Focus an item: workings that make it (left, with their inputs) and workings that use it (right, with their products).
const BENCH_FORMS = [
    ['mix', 'Mix', 'Follow a vessel through preparation, heat, stirring and the finished dose. The classroom flask and Tingen workroom have separate routes.', [
        ['#world/hp/making/potions', 'Hogwarts classroom routes'], ['#world/lotm/making/potions', 'Tingen potion routes']]],
    ['shape', 'Shape', 'Follow the workpiece through heating, shaping and quenching. The Village gear workshop is the original example for this form.', [
        ['#world/village/making', 'OOPS recipe book']]],
    ['pattern', 'Pattern and rite', 'Follow what goes where on a carrier or in a ritual space. The Slumber record identifies inscription, use and upkeep separately.', [
        ['#world/lotm/making/lotm.item.slumber-charm', 'Slumber charm record'], ['#world/lotm/making/candidates', 'Charm candidates']]],
    ['living', 'Living', 'Follow the creature and its custody, supplies and needs. The local Gu keeper replay covers feeding and upkeep in one life.', [
        ['#workbench/play-evidence/ri-gu-keeper-launch', 'Local Gu keeper replay'], ['#codex/gu_kinds', 'Gu kinds ledger']]],
    ['design', 'Design', 'Follow the claim, material choices and trial results in a notebook. The Atlas Workbench organizes proposals for a future trial.', [
        ['#workbench/drafts', 'Atlas drafts']]],
];
function routeAnchor(hash, label) {
    const anchor = el('a', label);
    anchor.href = hash;
    return anchor;
}
function benchForms(main, world, focus) {
    const active = BENCH_FORMS.find(([id]) => id === focus) ?? BENCH_FORMS[0];
    const nav = el('nav', null, 'making-item-connections');
    nav.setAttribute('aria-label', 'Bench forms');
    for (const [id, label] of BENCH_FORMS) {
        const link = sourceLink(world, 'making', 'benches:' + id, label);
        if (active[0] === id) link.setAttribute('aria-current', 'page');
        nav.append(link);
    }
    const sheet = el('article', null, 'sheet making-item-sheet');
    const record = el('section', null, 'making-item-record');
    const links = el('div', null, 'making-item-connections');
    links.append(...active[3].map(([hash, label]) => routeAnchor(hash, label)));
    record.append(el('h2', 'Bench forms'), nav, el('h3', active[1]), el('p', active[2]), links);
    sheet.append(record);
    main.append(sheet);
}
function potionRecords(main, world, rows, digest) {
    const ledger = world + '_potions';
    const sheet = el('article', null, 'sheet making-item-sheet');
    const nav = el('div', null, 'making-item-connections');
    nav.append(routeAnchor('#codex/' + ledger, 'Browse the full potion ledger'),
        sourceLink(world, 'making', 'benches:mix', 'Mix and the other bench forms'));
    sheet.append(el('h2', 'Potions and brewing'), nav);
    for (const row of rows) {
        const record = el('section', null, 'making-item-record');
        record.append(el('h3', row.title), el('p', row.place), el('p', row.start));
        if (row.inputs) record.append(el('p', 'Inputs · ' + row.inputs.join(', ')));
        for (const variant of row.variants ?? []) {
            const details = el('details', null, 'making-item-evidence');
            const steps = el('ol');
            steps.append(...variant.steps.map(step => el('li', step)));
            details.append(el('summary', variant.label), steps, el('p', variant.result));
            record.append(details);
        }
        const links = el('div', null, 'making-item-connections');
        links.append(routeAnchor('#codex/' + ledger + '/' + encodeURIComponent(row.ledger), 'Open ' + row.title + ' in Codex'));
        for (const id of row.reader ?? []) {
            const rule = digest?.rules.find(rule => rule.id === id);
            if (rule) links.append(sourceLink(world, 'making', workingFocus(id), rule.label ?? rule.name ?? 'Reader working'));
        }
        record.append(el('p', row.outcome), links);
        const details = el('details', null, 'making-item-evidence');
        details.append(el('summary', row.receipt ? 'Played in an earlier build' : 'How the game does it'),
            el('p', row.scope ?? 'The game has this written in. No play test is attached.'),
            el('p', 'Game owner · ' + row.basis));
        if (row.receipt) details.append(el('p', row.receipt.life + ' · ' + row.receipt.action),
            el('p', 'Build · ' + row.receipt.build), el('p', row.receipt.id));
        else if (row.history) details.append(el('p', row.history));
        record.append(el('p', row.binding + (row.receipt ? ' · Played in an earlier build' : ' · No play test kept'), 'making-item-status'), details);
        sheet.append(record);
    }
    main.append(sheet);
}

export async function makingView(shared) {
    const {main, data, controls, finder, list, button, closeCanvas, worldId, game, focus, kind} = shared;
    main.replaceChildren();
    const bar = controls();
    const again = extra => makingView({...shared, ...extra});
    const gameWorld = data.gameMaking?.worlds?.[worldId], candidates = gameWorld?.candidates, slumber = gameWorld?.slumber;
    const candidateHash = '#world/' + worldId + '/making/candidates';
    const candidateTab = candidates ? [['candidates', 'Candidates · ' + candidates.cards.length]] : [];
    let rules, entities = [], title, kinds, digest;
    if (game) {
        if (!data.recipes) {bar.append(el('p', 'The recipe list is missing from this copy of the Atlas.')); return;}
        rules = data.recipes.recipes; title = game === 'yair' ? 'Upstream YAIR recipe book' : 'YAIR-format recipe book in OOPS (crafting_recipes.js)';
        if (game === 'yair') rules = rules.filter(r => r.state !== 'added');
        kinds = [...new Set(rules.map(r => r.kind))];
        bar.append(el('small', `${data.recipes.oops} OOPS recipes (component recipes count once per material) · ${data.recipes.upstream} upstream · ${data.recipes.recipes.filter(r => r.state === 'added').length} added by OOPS · read statically from ${data.recipes.source} · not drawn here: the making domain (craft_resolver, cast making), LOTM brewing and charms, HP brewing, Gu refinement, native material catalogues`));
    } else {
        const potions = gameWorld?.potions;
        if (potions?.length) bar.append(sourceLink(worldId, 'making', 'potions', 'Potions and brewing'),
            sourceLink(worldId, 'making', 'benches:mix', 'Bench forms'));
        if (potions?.length && focus?.startsWith('benches:')) {
            bar.append(sourceLink(worldId, 'making', '', 'Back to Making'));
            benchForms(main, worldId, focus.slice('benches:'.length));
            return;
        }
        const {digest: d} = await openWorld(worldId, data); digest = d;
        if (!bar.isConnected) return;
        if (potions?.length && focus === 'potions') {
            bar.append(sourceLink(worldId, 'making', '', 'Back to Making'));
            potionRecords(main, worldId, potions, digest);
            return;
        }
        const showSlumber = slumber && (focus === slumber.id || d?.entities.some(e => e.id === focus && slumberItem(e, slumber)));
        if (showSlumber || (slumber && !d?.rules.length && focus !== 'candidates')) {
            if (d?.rules.length) bar.append(button('Back to Making', () => {location.hash = `world/${worldId}/making`;}));
            const sheet = el('article', null, 'sheet making-item-sheet');
            slumberRecord({parent: sheet, slumber, digest, worldId, books: data.books, list});
            main.append(sheet); return;
        }
        if (!d?.rules.length) {
            bar.append(el('p', 'No recipes from this book yet.'));
            if (candidates) candidateView({main, candidates, list});
            return;
        }
        if (slumber) {
            const open = el('a', slumber.label); open.href = `#world/${worldId}/making/${slumber.id}`; bar.append(open);
        }
        entities = d.entities; kinds = MAKING; title = worldTitle(worldId) + ' · making';
        const links = gameWorld?.byRule || {};
        rules = rulesFor(d, MAKING).map(r => ({...r, game: links[r.id] || [],
            gameState: r.id === candidates?.readerId && !links[r.id]?.length ? 'review' : ruleState(links[r.id])}));
        const ruleIds = new Set(d.rules.map(r => r.id)), entityIds = new Set(d.entities.map(e => e.id));
        const stale = Object.keys(links).filter(id => !ruleIds.has(id) && !entityIds.has(id));
        const n = st => rules.filter(r => r.gameState === st).length;
        bar.append(el('small', `In the game: ${n('playable')} you can make, ${n('bound')} built but not tried yet, ${n('recorded')} written down only, ${n('absent')} not there` +
            (n('review') ? ` · ${n('review')} citation to review` : '') +
            (stale.length ? ` · ${stale.length} game citations are missing from this reader digest (${stale.slice(0, 4).join(', ')}${stale.length > 4 ? '…' : ''})` : '') +
            (data.gameMaking ? '' : ' · the game’s own recipes are missing from this copy')));
        bar.append(el('small', `${rules.length} crafts, potions, rites and spells from the books. ${rules.filter(r => r.inputs.length && r.products.length).length} say both what goes in and what comes out. Hatched boxes aren’t in the Atlas’s lists yet.`));
    }
    const selectedWorking = focus?.startsWith('working:') && rules.find(r => workingFocus(r.id) === focus);
    if (selectedWorking) {
        bar.append(sourceLink(worldId, 'making', '', 'Back to Making'));
        openWorking(main, selectedWorking, worldId, list, entities);
        return;
    }
    const showCandidates = !!candidates && (kind === 'candidates' || focus === 'candidates');
    tabs(main, [[null, 'All · ' + rules.length], ...candidateTab, ...kinds.map(k => [k, `${k} · ${rules.filter(r => r.kind === k).length}`]),
        ...(game ? [] : GAME_TABS.filter(([k]) => k !== '@review' || rules.some(r => r.gameState === 'review'))
            .map(([k, l]) => [k, `${l} · ${rules.filter(r => r.gameState === k.slice(1)).length}`]))],
        showCandidates ? 'candidates' : kind || null, k => {
            if (k === 'candidates') {location.hash = candidateHash; return;}
            if (focus === 'candidates') history.replaceState(null, '', '#world/' + worldId + '/making');
            again({kind: k, focus: null});
        });
    if (showCandidates) {
        const reader = rules.find(r => r.id === candidates.readerId);
        candidateView({main, candidates, reader, list, treeHash: reader?.inputs.some(x => x.id === candidates.materialId)
            ? '#world/' + worldId + '/making/' + encodeURIComponent(candidates.materialId) : null});
        return;
    }
    const shown = kind?.startsWith('@') ? rules.filter(r => r.gameState === kind.slice(1)) : kind ? rules.filter(r => r.kind === kind) : rules;
    const items = itemIndex(shown, entities), ruleById = new Map(shown.map(r => [r.id, r]));
    finder(bar, [...items.values()].map(it => ({...it, label: it.label})), it => again({focus: it.id}));
    const itemBox = (it, extra = {}) => ({id: 'i:' + it.id, label: `${it.label} · ${it.madeBy.length}↑ ${it.usedIn.length}↓`, w: 200, h: 50,
        group: it.matched ? ROLE_GROUP[role(it)] : 'unknown', marks: [], ...extra});
    const ruleBox = (r, extra = {}) => ({id: 'r:' + r.id, label: r.name, w: 200, h: 50,
        group: game ? r.state : {absent: 'law', review: 'partial'}[r.gameState] || r.gameState, marks: [], ...extra});
    const inspect = (id, side, select) => {
        if (id.startsWith('r:')) {
            const r = ruleById.get(id.slice(2));
            side.append(el('small', 'Working'), el('h2', r.name), ruleFacts(r, list));
            side.append(workingLink(r, worldId));
            if (r.id === candidates?.readerId) {
                const open = el('a', 'Review charm candidates');
                open.href = candidateHash;
                side.append(open);
            }
            for (const x of [...r.inputs, ...r.products]) side.append(button('Center on ' + x.label, () => again({focus: x.id})));
            return;
        }
        const it = items.get(id.slice(2));
        if (slumberItem(it, slumber)) {
            slumberRecord({parent: side, slumber, digest, worldId, books: data.books, list});
            return;
        }
        itemRecord(side, it, {digest, rules: digest?.rules || rules, worldId, game, data});
        if (focus !== it.id) side.append(button('Center the tree here', () => again({focus: it.id})));
        void select;
    };
    if (focus && items.has(focus)) {
        bar.append(button('All materials', () => again({focus: null})));
        const it = items.get(focus), nodes = [itemBox(it, {x: 0, y: 0, w: 240, h: 60})], edges = [], seen = new Set(['i:' + focus]);
        const add = n => {if (!seen.has(n.id)) {seen.add(n.id); nodes.push(n);}};
        const side = (ids, dir) => {
            const rs = ids.slice(0, 8).map(id => ruleById.get(id));
            let y = -((rs.length - 1) * 70) / 2;
            for (const r of rs) {
                add(ruleBox(r, {x: dir * 440, y}));
                edges.push(dir < 0 ? {from: 'r:' + r.id, to: 'i:' + focus} : {from: 'i:' + focus, to: 'r:' + r.id});
                const next = (dir < 0 ? r.inputs : r.products).filter(x => x.id !== focus).slice(0, 4);
                next.forEach((x, i) => {
                    add(itemBox(items.get(x.id), {x: dir * 880, y: y + (i - (next.length - 1) / 2) * 56, w: 190, h: 46}));
                    edges.push(dir < 0 ? {from: 'i:' + x.id, to: 'r:' + r.id} : {from: 'r:' + r.id, to: 'i:' + x.id});
                });
                y += Math.max(70, next.length * 56 + 14);
            }
            return rs.length < ids.length ? ids.length - rs.length : 0;
        };
        const moreL = side(it.madeBy, -1), moreR = side(it.usedIn, 1);
        const captions = [{label: 'What makes it, from what', x: -660, y: -60 - it.madeBy.slice(0, 8).length * 36}, {label: 'What it goes into, making what', x: 660, y: -60 - it.usedIn.slice(0, 8).length * 36}];
        if (moreL || moreR) captions.push({label: [moreL && `${moreL} more makers`, moreR && `${moreR} more uses`].filter(Boolean).join(' · ') + ' not drawn', x: 0, y: 90});
        boxCanvas({parent: main, title: it.label + ' · making tree', nodes, edges, captions, kind: 'library', initial: 'i:' + focus, close: () => again({focus: null}),
            marks: [{key: 'selected', label: 'Selected'}], select: inspect});
        return;
    }
    const all = [...items.values()];
    const rank = (r, key) => all.filter(it => role(it) === r).sort((a, b) => b[key].length - a[key].length || b.madeBy.length + b.usedIn.length - a.madeBy.length - a.usedIn.length);
    const raw = rank('raw', 'usedIn'), mid = rank('intermediate', 'usedIn'), prod = rank('product', 'madeBy');
    const per = 24, nodes = [
        ...grid(raw.slice(0, per).map(it => itemBox(it)), 6, 210, 70, 0),
        ...grid(mid.slice(0, per).map(it => itemBox(it)), 6, 210, 70, 360),
        ...grid(prod.slice(0, per).map(it => itemBox(it)), 6, 210, 70, 720)];
    const captions = [{label: `Raw materials · ${raw.length} (most used first)`, x: 0, y: -46}, {label: `Intermediates · ${mid.length}`, x: 0, y: 314}, {label: `Products · ${prod.length} (most often made first)`, x: 0, y: 674}];
    boxCanvas({parent: main, title, nodes, edges: [], captions, kind: 'library', close: closeCanvas,
        marks: [{key: 'selected', label: 'Selected'}], select: inspect});
}

// A world's Things: census entities by kind, rule families as lists, and services, customs and news.
const TAB_LABEL = {items: 'Objects', creatures: 'Creatures', groups: 'Groups', people: 'People', places: 'Places', documents: 'Letters and books',
    money: 'Prices and measures', time: 'Dates and clocks', abilities: 'Powers', order: 'Laws and customs', life: 'Daily life',
    notes: 'Loose notes', fills: 'Gaps filled by a guess'};
const TAB_NOUN = {items: 'objects', creatures: 'creatures', groups: 'groups', people: 'people', places: 'places', documents: 'letters and books', money: 'prices and measures',
    abilities: 'powers', order: 'laws and customs', notes: 'notes', fills: 'guesses'};
const TAB_FIND = {people: 'a person', items: 'an object', creatures: 'a creature', groups: 'a group', abilities: 'a power', order: 'a law or custom', life: 'a service, custom or news', documents: 'a letter or book'};
const THING_GROUPS = [
    ['Who', ['people', 'creatures', 'groups']],
    ['Where and daily life', ['places', 'life', 'money', 'time']],
    ['Things and knowledge', ['items', 'abilities', 'order', 'documents']],
    ['Notebook', ['notes', 'fills']],
];

export function readerCreatureShelf({main, data}) {
    const article = el('article', null, 'sheet');
    article.append(el('h2', 'Creatures by world'), el('p', 'Every beast, spirit and monster the books name. Pick a world.', 'page-lead'));
    const worlds = (data.findings?.worlds || []).filter(w => w.counts.creatures?.distinct)
        .sort((a, b) => worldTitle(a.world).localeCompare(worldTitle(b.world)));
    const ul = el('ul', null, 'reader-creature-worlds');
    for (const {world, counts} of worlds) {
        const li = el('li');
        const link = sourceLink(world, 'things', 'creatures', worldTitle(world));
        link.append(el('small', counts.creatures.distinct.toLocaleString()));
        li.append(link); ul.append(li);
    }
    article.append(worlds.length ? ul : el('p', 'No creatures have been collected yet.'));
    main.append(article);
}

/** Creatures open in the folding window from the game: a name bar, then branches you open one at a time. */
function inspectReaderCreature(side, creature, digest, worldId, library, names) {
    const holder = el('section', null, 'reader-creature-record'), record = el('details', null, 'creature-record');
    const entityLink = id => names.has(id) ? sourceLink(worldId, names.get(id).col === 'people' ? 'people' : 'things', id, names.get(id).label) : refName(id, names);
    const scenes = (digest.scenes || []).filter(s => s.refs?.includes(creature.id));
    const people = [...new Set(scenes.flatMap(s => s.people || []))].filter(id => names.get(id)?.col === 'people');
    const places = [...new Set([...scenes.map(s => s.place), ...(creature.sightings || []).map(s => s.place), ...(creature.places || [])])].filter(said);
    const branch = (title, rows, open) => {
        if (!rows.length) return;
        const node = el('details', null, 'creature-branch'), body = el('div', null, 'creature-branch-body');
        node.open = open; node.append(el('summary', title), body); body.append(...rowsList(rows, 6)); record.append(node);
    };
    const facts = creature.facts || [], runtime = library?.find(r => r.id === creature.id || r.id === 'kind:' + creature.id);
    record.open = true; record.dataset.keep = 'yes'; const bar = el('summary'); bar.append(el('h2', creature.label)); record.append(bar);
    holder.append(record);
    branch('What the books say', facts.map(f => [capital(f.what), el('small', [peopleEvidenceLabel(f.label), f.locator].filter(Boolean).join(' · '))]), true);
    if (!facts.length) record.append(el('p', 'Only its name was written down.', 'creature-note'));
    branch('Where it turns up', places.map(id => {
        const sightings = (creature.sightings || []).filter(s => s.place === id).map(s => [s.status, s.locator].filter(Boolean).join(' · ')).filter(Boolean);
        return [entityLink(id), ...sightings.slice(0, 2).map(t => el('small', t))];
    }), places.length < 8);
    branch('Who meets it', people.map(id => [entityLink(id)]), people.length < 8);
    branch('Scenes', scenes.slice().sort(inStoryOrder).map(s => sceneRow(s, worldId, names)), false);
    branch('Rules that mention it', digest.rules.filter(r => r.creatures?.includes(creature.id)).map(r => [r.col === 'making' ? workingLink(r, worldId) : sourceLink(worldId, 'things', r.id, r.name), ...(r.locator ? [el('small', r.locator)] : [])]), false);
    holder.append(...otherNames(creature));
    holder.append(el('p', 'In OOPS · ' + (runtime ? 'This creature is in the game. Not checked in play.' : 'Not in the game, as far as this Atlas knows.'), 'making-item-status'));
    const evidence = el('details');
    evidence.append(el('summary', 'Source references'), el('p', [creature.id, creature.first, `seen in ${creature.seen} parts of the reading`].filter(Boolean).join(' · ')));
    holder.append(evidence); side.append(holder);
}

/** The first rows, then a button that adds more in place. A lead can carry thousands. */
function rowsList(rows, first = 6, step = 20) {
    const ul = el('ul'), nodes = [ul]; let shown = 0;
    const add = n => {for (const content of rows.slice(shown, shown + n)) {const li = el('li'); li.append(...content); ul.append(li);} shown = Math.min(rows.length, shown + n);};
    add(rows.length <= first + 2 ? rows.length : first);
    if (shown < rows.length) {
        const more = el('button', null, 'inline-more'); more.type = 'button';
        const label = () => {more.textContent = `${Math.min(step, rows.length - shown)} more of ${rows.length.toLocaleString()}`;}; label();
        more.onclick = () => {const at = shown; add(step); if (shown >= rows.length) more.remove(); else label(); softenSources(ul); const next = ul.children[at]?.querySelector('a, summary'); if (next) next.focus(); else {ul.children[at].tabIndex = -1; ul.children[at].focus();}};
        nodes.push(more);
    }
    return nodes;
}
function sourceRecordSection(title, rows, empty, limit = 6) {
    const group = el('section'); group.append(el('h3', title));
    if (rows.length) group.append(...rowsList(rows, limit)); else if (empty) group.append(el('p', empty));
    return group;
}

function appendGameEvidence(record, subject, worldId, data) {
    const coverage = subject.coverage || [];
    const direct = (data.gameMaking?.worlds?.[worldId]?.byRule?.[subject.id] || []).filter(link => link.how === 'cited');
    const engine = coverage.some(row => /^(?:runs|expressed)/.test(row.state)), blocked = coverage.some(row => row.state.startsWith('blocked'));
    const status = direct.some(row => row.playable) ? 'You can do this in the game. Not checked in play.'
        : engine && blocked ? 'Partly in the game. Some of it is still missing.'
            : engine ? 'The game can do this. Whether you can reach it is not confirmed.'
                : blocked ? 'Not in the game yet. A rule it needs has not been built.'
                    : direct.length ? 'Written into the game’s data. Nothing you can do with it yet.'
                        : coverage.length ? 'Listed for the game, not built.' : 'Not in the game, as far as this Atlas knows.';
    record.append(el('p', 'In OOPS · ' + status, 'making-item-status'));
    const evidence = el('details');
    evidence.append(el('summary', 'Sources'), el('p', [subject.id, subject.locator || subject.first].filter(Boolean).join(' · ')));
    if ((subject.col === 'order' || isPower(subject)) && ruleEvidenceRows(subject).length) evidence.append(sourceRecordSection('Source evidence', ruleEvidenceRows(subject)));
    if (coverage.length) evidence.append(sourceRecordSection('Coverage ledger', coverage.map(row => [row.state, ...recordCaption([row.ledger, row.test])])));
    record.append(evidence);
}

function groupRecord(side, group, digest, worldId, data, names) {
    const record = el('section', null, 'reader-group-record making-item-record');
    const entity = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : id;
    const own = group.institution;
    const rules = digest.rules.filter(r => r.id !== group.id && r.groups?.includes(group.id));
    const scenes = (digest.scenes || []).filter(s => s.groups?.includes(group.id));
    const places = [...new Set([...(group.places || []), own?.place, ...scenes.map(s => s.place), ...rules.map(r => r.place)])].filter(id => id && id !== 'unstated');
    const people = new Map();
    const add = (id, basis) => {
        if (names.get(id)?.col !== 'people') return;
        if (!people.has(id)) people.set(id, new Set());
        people.get(id).add(basis);
    };
    for (const e of names.values()) for (const tie of e.relations || []) if (tie.with === group.id) {
        add(e.id, [tie.kind || 'Recorded tie', SOURCE_LABEL[tie.label], tie.locator].filter(Boolean).join(' · '));
    }
    for (const r of [own, ...rules]) for (const id of r?.people || []) add(id, 'Named in ' + r.name);
    for (const scene of scenes) for (const id of scene.people || []) add(id, 'Present in a linked scene');
    record.append(el('h2', group.label), el('p', {org: 'Organization', organization: 'Organization', deity: 'Deity', institution: 'Institution'}[group.kind] || 'Group'));
    record.append(...otherNames(group));
    const facts = [...new Map([...(group.facts || []), ...(own?.facts || [])].map(f => [JSON.stringify(f), f])).values()];
    record.append(sourceRecordSection('What it is', facts.map(f => [f.what, ...recordCaption([SOURCE_LABEL[f.label], f.locator])]), 'No sourced description linked here.'));
    record.append(sourceRecordSection('What it does', [...(own?.procedure || []), ...(own?.results || [])].map(r => [r.what,
        ...recordCaption([r.when, SOURCE_LABEL[r.label], r.locator])]), 'No institutional procedure linked here.'));
    if (own?.conditions?.length) record.append(sourceRecordSection('Conditions', own.conditions.map(text => [text])));
    if (people.size) record.append(sourceRecordSection('People and ties', [...people].map(([id, basis]) => [entity(id), ...recordCaption([...basis])])));
    if (places.length) record.append(lineSection('Where', places.map(entity)));
    if (rules.length) record.append(sourceRecordSection('Related rules and workings', rules.map(r => [workingLink(r, worldId), ...recordCaption([r.locator])])));
    if (scenes.length) record.append(sceneSection('Scenes', scenes.sort(inStoryOrder), worldId, names, {id: group.id}));
    appendGameEvidence(record, group, worldId, data); side.append(record);
}

function lawRecord(side, rule, worldId, data, names) {
    const record = el('section', null, 'reader-law-record making-item-record');
    const entity = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : id;
    const statement = row => [row.what, ...recordCaption([row.when, SOURCE_LABEL[row.label], row.locator])];
    record.append(el('h2', rule.name), el('p', rule.worldKind || rule.kind));
    record.append(sourceRecordSection('What it sets out', [
        ...(rule.conditions || []).map(text => [text, el('small', 'Condition')]),
        ...(rule.procedure || []).map(statement), ...(rule.results || []).map(statement),
        ...(rule.limits || []).map(text => [text, el('small', 'Limit')]),
    ], 'No rule details linked here.'));
    appendResetRecord(record, rule.resets);
    record.append(sourceRecordSection('Consequences and enforcement', [
        ...(rule.consequences || []).map(c => [c.response || c.trigger, ...(c.by ? [' · ', entity(c.by)] : []),
            ...recordCaption([c.response && c.trigger ? 'When ' + c.trigger : null, SOURCE_LABEL[c.label], c.locator])]),
        ...(rule.enforcement || []).map(e => [e.penalty || 'Enforcement', ...(e.enforcer ? [' · ', entity(e.enforcer)] : []),
            ...recordCaption([e.detection, SOURCE_LABEL[e.label], e.locator])]),
    ], 'No consequences or enforcement linked here.'));
    const linked = [...new Set([...(rule.people || []), ...(rule.groups || []), rule.place].filter(Boolean))];
    if (linked.length) record.append(sourceRecordSection('Connected records', linked.map(id => [entity(id)])));
    appendGameEvidence(record, rule, worldId, data); side.append(record);
}

function powerRecord(side, power, digest, worldId, data, names) {
    const record = el('section', null, 'reader-power-record making-item-record');
    const entity = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : id;
    const events = (digest.scenes || []).filter(s => s.powers?.includes(power.id));
    const actors = [...new Set([...(power.people || []), ...(power.creatures || [])])];
    const places = [...new Set([power.place, ...events.map(s => s.place)].filter(Boolean))];
    const noteRows = rows => (rows || []).map(r => [capital(r.what), ...recordCaption([{success: null, failure: 'When it fails'}[r.when] === undefined ? r.when : {failure: 'When it fails'}[r.when], SOURCE_LABEL[r.label], r.locator])]);
    record.append(el('h2', power.name), el('p', power.worldKind || (power.kind === 'spell' ? 'Spell' : 'Ability')));
    record.append(sourceRecordSection('What it does', noteRows(power.results), 'No outcome linked here yet.'));
    record.append(sourceRecordSection('How it’s used', [
        ...noteRows(power.procedure), ...power.inputs.map(x => [names.has(x.id) ? sourceLink(worldId, 'things', x.id, materialText(x)) : materialText(x), el('small', 'Input'), ...materialEvidence(x)]),
        ...(power.ritual ? [['Requires a ritual']] : []),
    ], 'No procedure linked here yet.'));
    if (power.conditions?.length) record.append(sourceRecordSection('Only if', power.conditions.map(text => [capital(text)])));
    const learning = learningRows(power.acquisition, entity);
    record.append(sourceRecordSection('How it’s learned', learning, 'No learning route linked here yet.'));
    const costs = (power.costs || []).map(c => [costText(c),
        ...recordCaption([SOURCE_LABEL[c.label], c.locator])]);
    if (!costs.length && power.costStated === 'stated-free') costs.push(['The source states there is no cost.']);
    if (power.minutes != null) costs.push([minutesText(power)]);
    record.append(sourceRecordSection('Costs and limits', [...costs, ...(power.limits || []).map(text => [text])], 'No costs or limits linked here yet.'));
    if (actors.length) record.append(lineSection('Who uses it', actors.map(entity)));
    if (places.length) record.append(lineSection('Where', places.map(entity)));
    if (events.length) record.append(sceneSection('Scenes', events.sort(inStoryOrder), worldId, names, {id: power.id}));
    if (power.kind === 'spell') record.append(sourceLink(worldId, 'making', workingFocus(power.id), 'Open in Making'));
    appendGameEvidence(record, power, worldId, data); side.append(record);
}

function peopleWithCast(digest, pack) {
    if (!pack?.people?.length) return digest;
    const d = digest ?? {entities: [], counts: {}, rules: [], scenes: [], shards: 0, life: [], notes: [], fills: []};
    const entities = new Map(d.entities.map(p => [p.id, p]));
    for (const p of pack.people) {
        const reader = entities.get(p.indexId) ?? entities.get(p.id);
        const id = reader?.id ?? p.indexId ?? p.id;
        entities.set(id, {...reader, id, label: reader?.label || p.name, col: 'people', kind: 'person', seen: reader?.seen ?? 0, cast: p});
    }
    const distinct = [...entities.values()].filter(e => e.col === 'people').length;
    return {...d, entities: [...entities.values()], counts: {...d.counts, people: {...d.counts.people, distinct}}};
}

const isRef = value => typeof value === 'string' && /^[a-z0-9]+\.[a-z]+\./.test(value);
const said = value => typeof value === 'string' && value.trim() && !/^(?:unstated|unknown|none|not (?:stated|applicable|shown|mentioned)|no attitude stated|not given|n\/a|[stiu])$/i.test(value.trim()) ? value.trim() : null;
const refName = (id, names) => names.get(id)?.label || (isRef(id) ? id.split('.').at(-1).replace(/^cast-[0-9a-f]+$/, 'a place in the game').replaceAll('-', ' ').replace(/^./, c => c.toUpperCase()) : String(id).replace(/ \(I\)$/, ' (a guess)').replace(/ \([STU]\)$/, '').replace(/\b[a-z0-9]+\.[a-z]+\.[a-z0-9-]+/g, ref => names.get(ref)?.label || ref.split('.').at(-1).replaceAll('-', ' ')));
/** Other names, the readable ones first. Nobody needs forty at once. */
function otherNames(entity) {
    const key = n => n.toLocaleLowerCase().replace(/^(?:the|a|an) /, '').replace(/['’]s$/, ''), label = entity.label || entity.name;
    const seen = new Set([key(label)]), names = [...(entity.aliases || []), ...(entity.names || []).flatMap(n => [n.name, n.zh])].filter(n => n && !seen.has(key(n)) && seen.add(key(n)));
    if (!names.length) return [];
    const latin = names.filter(n => /^[\p{Script=Latin}\d\s'’.,()&-]+$/u.test(n)), rest = names.filter(n => !latin.includes(n)), order = [...latin, ...rest];
    if (order.length <= 4) return [el('p', 'Also called ' + order.join(', '), 'record-names')];
    const more = el('details', null, 'record-names'); more.dataset.keep = 'yes';
    more.append(el('summary', `Also called ${order.slice(0, 3).join(', ')} and ${order.length - 3} other names`), el('p', order.slice(3).join(', ')));
    return [more];
}
const sceneRow = (scene, worldId, names, here) => [sourceLink(worldId, 'reader-scenes', scene.id, sceneTitle(scene)),
    el('small', [here ? null : refName(scene.place, names), sceneTime(scene), scene.locator].filter(Boolean).join(' · '))];
/** A few scenes in story order and the way to all of them. */
function sceneSection(title, scenes, worldId, names, {id, here, extra = [], count = 5} = {}) {
    const section = sourceRecordSection(title, [...scenes.slice(0, count).map(s => sceneRow(s, worldId, names, here)), ...extra], 'No scenes linked yet.');
    if (scenes.length > count && id) {const p = el('p'); p.append(sourceLink(worldId, 'reader-scenes', id, `All ${scenes.length.toLocaleString()} scenes`)); section.append(p);}
    return section;
}
/** Names in a sentence, a handful first. */
function linkLine(links, first = 8) {
    const line = el('p');
    const add = (from, to) => links.slice(from, to).forEach((node, i) => line.append(from + i ? ', ' : '', node));
    add(0, first);
    if (links.length > first) {
        const more = el('button', `and ${links.length - first} more`); more.type = 'button'; more.className = 'inline-more';
        more.onclick = () => {more.remove(); add(first); line.querySelectorAll('a')[first]?.focus();};
        line.append(' ', more);
    }
    return line;
}
const lineSection = (title, links) => {const section = el('section'); section.append(el('h3', title), linkLine(links)); return section;};

/** The game's own list of places, joined to what the books say about the same place. */
function placesWithCast(source, pack) {
    if (!pack?.places?.length) return source;
    const byId = new Map(source.map(e => [e.id, e])), castIds = new Map(pack.places.map(p => [p.id, p.indexId && byId.has(p.indexId) ? p.indexId : p.id]));
    for (const p of pack.places) {
        const id = castIds.get(p.id), known = byId.get(id);
        if (known?.cast) continue;
        byId.set(id, {...known, id, label: known?.label || p.name, col: 'places', kind: known?.kind || p.kind || 'place', aliases: [...new Set([...(known?.aliases || []), p.name])].filter(n => n !== (known?.label || p.name)),
            within: known?.within ?? (p.parent ? castIds.get(p.parent) : null), first: known?.first || p.locator, cast: p});
    }
    return [...byId.values()];
}

/** Who each person is, worked out once per world and only for the rows on screen. */
const headlines = new WeakMap();
function whoIs(person, digest, names) {
    let known = headlines.get(digest.scenes);
    if (!known) {
        const seen = new Map(); for (const s of digest.scenes || []) for (const id of new Set(s.people || [])) seen.set(id, (seen.get(id) || 0) + 1);
        known = {seen, rows: new Map(), proper: new Set([...names.values()].filter(e => e.col === 'places' || e.col === 'groups').map(e => String(e.label).split(' ')[0].toLocaleLowerCase()))};
        headlines.set(digest.scenes, known);
    }
    if (!known.rows.has(person.id)) {
        const own = person.roles?.length ? person.roles.slice(0, 3).map(r => ({text: r.text, label: r.label, locator: r.locators?.[0] || r.locator})) : [];
        known.rows.set(person.id, own.length ? own : identities({...person, seen: known.seen.get(person.id) || 0}, {proper: known.proper, when: l => placed(l) ? storyOrder(l) : null,
            nameOf: id => {const e = names.get(id); return e && {label: e.label, type: e.col, kind: e.kind, seen: known.seen.get(id) || 0};}}));
    }
    return known.rows.get(person.id);
}
/** Nobody wrote down a role: name the two people they turn up beside most. The notes do not always say who is whose what. */
function linkedTo(person, names) {
    const near = [...Map.groupBy((person.relations || []).filter(r => names.get(r.with)?.col === 'people'), r => r.with)].sort((a, b) => b[1].length - a[1].length).slice(0, 2).map(([id]) => names.get(id).label);
    return near.length ? 'Linked to ' + near.join(' and ') : null;
}
let trailList;
/** Their page among the turning points, when that book has one for them. */
async function turningPoints(holder, person, worldId, {limit, reading}) {
    const answer = async path => {const r = await fetch(path); if (!r.ok) throw Error('closed'); return r.json();};
    try {
        const {books} = await (trailList ||= answer('/data/lore').catch(error => {trailList = null; throw error;}));
        const key = n => String(n || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s*\(.*?\)/g, '').trim(), called = [person.label, ...(person.aliases || [])].map(key);
        const other = called.slice(1).filter(n => !called[0].includes(' ') || n.includes(' '));
        const found = (await Promise.all(trailBooks(books, worldId).map(async book => {
            const through = trailChapter(book, limit, reading); if (!through) return null;
            const lore = await answer(`/data/lore/${book.book}?through=${through}`).catch(() => null), all = new Map((lore?.people || []).map(p => [key(p.name), p]));
            const hit = all.get(called[0]) || other.map(n => all.get(n)).find(Boolean); if (!hit) return null;
            return {title: book.title, href: '/trail?' + new URLSearchParams({book: book.book, through, person: hit.id})};
        }))).filter(Boolean);
        if (!found.length || !holder.isConnected) return;
        const link = (text, href) => {const a = el('a', text); a.href = href; return a;};
        if (found.length === 1) holder.append(link('Their turning points', found[0].href), el('small', found[0].title));
        else holder.append('Their turning points ', ...found.flatMap((f, i) => [i ? ' · ' : '', link(f.title, f.href)]));
        holder.hidden = false;
    } catch {/* No turning points for this book. */}
}
function inspectReaderPerson(side, person, digest, worldId, data, names, scope = {}) {
    const cast = person.cast, ids = new Set([person.id, cast?.id, cast?.indexId].filter(Boolean));
    const packPlaces = data.books?.[worldId]?.places || [], byPlace = new Map(packPlaces.map(p => [p.id, p]));
    const link = id => names.has(id) ? sourceLink(worldId, names.get(id).col === 'people' ? 'people' : 'things', id, names.get(id).label) : refName(id, names);
    const placeName = id => byPlace.get(id)?.name || refName(id, names);
    const placeLink = id => byPlace.has(id) ? sourceLink(worldId, 'places', id, byPlace.get(id).name) : link(id);
    const scenes = (digest.scenes || []).filter(s => s.people?.some(id => ids.has(id))).sort(inStoryOrder);
    const time = value => Number.isFinite(value) ? `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}` : said(value);
    const window = slot => [time(slot.from), time(slot.to)].filter(Boolean).join(' to ');
    const note = (...parts) => {const text = parts.filter(Boolean).join(' · '); return text ? [el('small', text)] : [];};
    const actionIndex = data.personActions?.[worldId] || {};
    const actions = new Map([...ids].flatMap(id => Object.hasOwn(actionIndex, id) ? actionIndex[id] : []).map(a => [a.id, a]));
    const registered = data.library?.some(p => p.group === 'Individuals' && ids.has(p.id));

    const record = el('section', null, 'reader-person-record making-item-record');
    record.append(el('h2', person.label));
    const who = whoIs(person, digest, names), used = new Set(who.map(w => w.text));
    const line = el('p', who[0]?.text || linkedTo(person, names) || 'The notes give a name and nothing about who it is.', 'record-line');
    record.append(line);
    if (who[0]) record.append(...note(peopleEvidenceLabel(who[0].label), who[0].locator));
    record.append(...otherNames(person));
    const trail = el('p', null, 'record-trail'); trail.hidden = true; record.append(trail); turningPoints(trail, person, worldId, scope);
    const inGame = cast || registered || actions.size;
    record.append(el('p', 'In OOPS · ' + (inGame ? [cast ? 'One of the cast.' : registered ? 'A registered person.' : null,
        actions.size ? `You can ${[...actions.values()].slice(0, 3).map(a => (a.label || String(a)).replace(/^./, c => c.toLowerCase())).join(', ')}${actions.size > 3 ? ` and ${actions.size - 3} more` : ''}.` : null,
        cast?.meetings?.some(r => r.kind === 'schedule') ? 'Has a daily schedule.' : 'No one has checked when you can meet them.'].filter(Boolean).join(' ')
        : 'Not in the game, as far as this Atlas knows.'), 'making-item-status'));

    const sections = [];
    const [madeOf, ...described] = personDescriptionSections(person, {el});
    if (described.length) sections.push(...described);
    else if (who.length > 1) sections.push(sourceRecordSection('Also', who.slice(1).filter(w => !who[0].text.toLocaleLowerCase().includes(w.text.toLocaleLowerCase())).slice(0, 4).map(w => [w.text, ...note(peopleEvidenceLabel(w.label), w.locator)])));
    // What they do: habits before one-offs, then what they can do.
    const steady = r => /\b(?:daily|every|each|weekly|usual\w*|always|regular\w*|nightly|habit\w*|most (?:days|nights)|(?:mon|tues|wednes|thurs|fri|satur|sun)days|term|workdays?)\b/i.test([r.days, r.recurrence, r.what].join(' ')) ? 1 : 0;
    const did = [...new Map((person.routine || []).filter(r => r.what).map(r => [r.what.toLocaleLowerCase(), r])).values()].sort((a, b) => steady(b) - steady(a));
    const does = sourceRecordSection('What they do', did.map(r => [r.what[0].toUpperCase() + r.what.slice(1),
        ...note(said(r.recurrence) || said(r.days), window(r), r.until ? 'until ' + r.until : null, peopleEvidenceLabel(r.label), r.locator)]), 'No activities linked yet.', 5);
    sections.push(does);
    const rules = digest.rules.filter(r => r.people?.some(id => ids.has(id)));
    const powers = rules.filter(isPower), other = rules.filter(r => !isPower(r));
    if (powers.length) sections.push(lineSection('Powers and spells', powers.map(r => sourceLink(worldId, r.col === 'making' ? 'making' : 'things', r.col === 'making' ? workingFocus(r.id) : r.id, r.name))));
    // Where and when: one row per place, the places they turn up in most first.
    const found = new Map();
    const at = (id, weight, text) => {
        if (!id || /^unstated$/i.test(id)) return;
        const name = placeName(id), key = name.toLocaleLowerCase(), row = found.get(key) || {id, name, weight: 0, scenes: 0, notes: []};
        row.weight += weight; if (!text) row.scenes++; else row.notes.push(text);
        if (names.has(id) || byPlace.has(id)) row.id = id;
        found.set(key, row);
    };
    for (const s of scenes) at(s.place, 1);
    for (const r of person.routine || []) at(r.place, steady(r) ? 4 : 1, [[said(r.recurrence) || said(r.days), window(r)].filter(Boolean).join(', '), r.what, peopleEvidenceLabel(r.label), r.locator].filter(Boolean).join(' · '));
    for (const r of cast?.meetings || []) at(r.place, r.kind === 'schedule' ? 6 : 1, [r.kind === 'schedule' ? 'Game schedule' : null, r.day != null ? `Day ${r.day}` : said(r.days), said(r.recurrence), window(r), r.locator].filter(Boolean).join(' · '));
    for (const id of person.places || []) if (!found.has(placeName(id).toLocaleLowerCase())) at(id, .5, 'Named here');
    const where = [...found.values()].sort((a, b) => b.weight - a.weight).map(row => {
        const times = [...Map.groupBy(scenes.filter(s => placeName(s.place).toLocaleLowerCase() === row.name.toLocaleLowerCase()).map(sceneTime).filter(Boolean), t => t)].sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([t]) => t);
        const seen = row.scenes ? `${row.scenes === 1 ? 'One scene' : row.scenes + ' scenes'}${times.length ? ', ' + times.join(', ') : ''}` : null;
        const notes = [...new Set(row.notes)].filter(t => t !== 'Named here' || row.notes.length === 1);
        const cells = [placeLink(row.id), ...(seen ? [el('small', seen)] : []), ...notes.slice(0, seen ? 1 : 2).map(t => el('small', t))];
        if (notes.length > (seen ? 1 : 2)) {
            const more = el('details', null, 'reader-more'), rest = notes.slice(seen ? 1 : 2);
            more.append(el('summary', `${rest.length} more ${rest.length === 1 ? 'time' : 'times'} here`));
            more.addEventListener('toggle', () => {if (more.open && more.children.length === 1) more.append(...rowsList(rest.map(t => [el('small', t)]), 20));});
            cells.push(more);
        }
        return cells;
    });
    sections.push(sourceRecordSection('Where and when', where, 'No place or time linked yet.', 5));
    // Who they know, then the groups they are tied to.
    const matched = id => names.has(id), tied = person.relations || [], isPerson = r => names.get(r.with)?.col === 'people' || /\.person\./.test(r.with);
    for (const [title, rows] of [['Who they know', tied.filter(isPerson)], ['Groups and others', tied.filter(r => !isPerson(r))]]) {
        if (!rows.length && title !== 'Who they know') continue;
        const section = personTieSection({relations: rows}, {el, matched, link, limit: 8});
        section.querySelector('h3').textContent = title; sections.push(section);
    }
    const castScenes = cast ? packPlaces.flatMap(p => (p.scenes || []).filter(s => s.actor === cast.id && ['beat', 'anchor'].includes(s.kind))
        .map(s => [placeLink(p.id), ...note('Scene in the game’s cast notes', s.day != null ? `Day ${s.day}` : null, s.locator)])) : [];
    sections.push(sceneSection('Their scenes', scenes, worldId, names, {id: person.id, extra: scenes.length ? [] : castScenes.slice(0, 5)}));
    const listed = (title, rows, empty) => sourceRecordSection(title, rows, empty, 5);
    sections.push(...personReaderDetailSections(person, {el, section: listed, link, matched}));
    const facts = (person.facts || []).filter(f => !used.has(f.what));
    if (facts.length || !cast) sections.push(sourceRecordSection('More from the books', facts.map(f => [f.what, ...note(peopleEvidenceLabel(f.label), f.locator)]), cast ? null : 'No other facts linked yet.', 4));
    if (other.length) sections.push(lineSection('Rules that name them', other.map(r => r.col === 'making' ? workingLink(r, worldId) : sourceLink(worldId, 'things', r.id, r.name))));
    record.append(...sections);
    if (cast?.replay) {const p = el('p'), replay = el('a', 'Open the Tingen replay'); replay.href = cast.replay; p.append(replay); record.append(p);}
    const evidence = el('details');
    evidence.append(el('summary', 'Source references'), el('p', [person.id, person.first || cast?.locator].filter(Boolean).join(' · ')));
    if (madeOf) evidence.append(madeOf);
    if (scenes.length && castScenes.length) evidence.append(sourceRecordSection('Scenes in the game’s cast notes', castScenes, null, 8));
    record.append(evidence);
    side.append(record);
}

/** The place drawn as boxes: what holds it, what is inside it, and the ways out. Nothing is drawn that the notes do not say. */
function placeAround(place, digest, names, link) {
    const rows = [...names.values()].filter(e => e.col === 'places'), holder = said(place.within) && place.within !== place.id ? place.within : null;
    const inside = rows.filter(e => e.within === place.id && e.id !== place.id), beside = holder && isRef(holder) ? rows.filter(e => e.within === holder && e.id !== place.id) : [];
    const out = new Map();
    for (const r of place.routes || []) if (r.to !== place.id) out.set(r.to, r);
    for (const e of rows) for (const r of e.routes || []) if (r.to === place.id && e.id !== place.id && !out.has(e.id)) out.set(e.id, r);
    if (!holder && !inside.length && !out.size) return [];
    const map = el('div', null, 'around'); map.setAttribute('role', 'group'); map.setAttribute('aria-label', 'Around ' + place.label);
    const boxes = (items, title, limit) => {
        const wrap = el('div', null, 'around-boxes'); wrap.setAttribute('aria-label', title); wrap.setAttribute('role', 'group');
        const add = (from, to) => items.slice(from, to).forEach(item => wrap.append(item));
        add(0, limit);
        if (items.length > limit) {const more = el('button', `${items.length - limit} more`, 'around-more'); more.type = 'button'; more.onclick = () => {const next = items[limit]; more.remove(); add(limit); next.focus();}; wrap.append(more);}
        return wrap;
    };
    const box = (id, note) => {const a = link(id), node = a.nodeType ? a : el('span', a); node.classList.add('around-box'); if (note) node.append(el('small', note)); return node;};
    const here = el('div', null, 'around-here'); here.append(el('strong', place.label));
    if (inside.length) here.append(boxes(inside.map(e => box(e.id)), 'Inside ' + place.label, 6));
    const minutes = r => !r.minutes ? null : r.minutes < 90 ? r.minutes + ' min' : r.minutes < 2880 ? Math.round(r.minutes / 6) / 10 + ' hours' : Math.round(r.minutes / 1440) + ' days';
    if (holder) {
        const outer = el('div', null, 'around-outer'), name = el('p'); name.append(link(holder)); outer.append(name, here);
        if (beside.length) outer.append(boxes(beside.map(e => box(e.id)), 'Also in ' + refName(holder, names), 4));
        map.append(outer);
    } else map.append(here);
    if (out.size) {const ways = el('div', null, 'around-ways'); ways.append(el('p', 'Ways out'), boxes([...out].map(([id, r]) => box(id, minutes(r) || r.mode)), 'Ways out', 6)); map.append(ways);}
    return [map];
}

export function inspectReaderPlace(parent, place, digest, worldId, data, selectedCast, known) {
    const limit = readTo(worldId);
    if (digest?.scenes && !digest.reading) digest = prepareReading(digest);
    if (limit && digest?.reading && !digest.limited) {digest = limitReading(digest, limit); const seen = digest.entities.find(e => e.id === place.id); place = {...(seen || {}), id: place.id, label: place.label}; known = null;}
    const pack = data.books?.[worldId], cast = selectedCast ?? pack?.places.find(p => p.id === place.id || p.indexId === place.id);
    const ids = new Set([place.id, cast?.id, cast?.indexId, place.indexId].filter(Boolean));
    const names = known || new Map((digest?.entities || []).map(e => [e.id, e]));
    const entityLink = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : refName(id, names);
    const scenes = (digest?.scenes || []).filter(s => ids.has(s.place)).sort(inStoryOrder);
    const services = (digest?.life || []).filter(r => r.kind === 'services' && ids.has(r.at));
    const people = new Map();
    const addPerson = (id, detail, label = id) => {
        if (!people.has(id)) people.set(id, {id, label, details: new Set()});
        people.get(id).details.add(detail);
    };
    for (const e of names.values()) if (e.col === 'people') {
        for (const slot of e.routine || []) if (ids.has(slot.place)) {
            const time = [slot.days ?? slot.recurrence, [slot.from, slot.to].filter(Boolean).join('–')].filter(Boolean).join(' · ');
            addPerson(e.id, [slot.what && capital(slot.what), time].filter(Boolean).join(' · '));
        }
        if (e.places?.some(id => ids.has(id))) addPerson(e.id, 'Named here');
    }
    const present = new Map();
    for (const scene of scenes) for (const id of new Set(scene.people || [])) if (names.get(id)?.col === 'people') present.set(id, (present.get(id) || 0) + 1);
    for (const [id, n] of present) addPerson(id, n === 1 ? 'In one scene here' : `In ${n} scenes here`);
    const castPeople = new Map((pack?.people || []).map(p => [p.id, p]));
    const castIds = new Set([...castPeople.values()].flatMap(p => [p.id, p.indexId]).filter(Boolean));
    for (const entry of cast?.people || []) {
        const person = castPeople.get(entry.id);
        addPerson(person?.indexId || entry.id, `From the game’s cast: ${entry.how}`, person?.name || entry.id);
    }
    const actionIndex = data.placeActions?.[worldId] || {};
    const actions = new Map([...ids].flatMap(id => Object.hasOwn(actionIndex, id) ? actionIndex[id] : []).map(a => [a.id, a.label]));
    const native = data.others?.find(p => ids.has(p.id));
    const detailed=new Map(activitiesForPlace([...ids],worldId,data).map(action=>[action.id,action]));
    for(const action of detailed.values())actions.set(action.id,action);
    const registered = [...(native?.activities || []).map(label => [label, 'Registered activity']),
        ...(native?.stations || []).map(label => [label, 'Registered work station'])];
    const hasGame = !!(cast || native || actions.size);
    const where = cast?.district ? 'You can walk there' + (cast.provenance === 'canon-derived' ? '.' : ', at a spot that is a guess.') : cast && pack?.places.some(p => p.district) ? 'Known to the game, with no way to walk there yet.'
        : cast ? 'Known to the game.' : native ? 'A location in the game.' : '';
    const game = hasGame ? [where, actions.size ? `${actions.size} ${actions.size === 1 ? 'thing' : 'things'} to do there.`
        : registered.length ? 'It has things to do, not checked in play.' : 'What you can do there is not confirmed.'].filter(Boolean).join(' ')
        : 'Not in the game, as far as this Atlas knows.';
    const formatPrice = amount => amount?.value != null ? [amount.value, amount.unit, amount.per].filter(x => x != null && x !== '').join(' ') : null;
    const priceOf = entity => [...new Set([entity?.amount, ...(entity?.amountRecords || [])].map(formatPrice).filter(Boolean))].join(' or ') || null;
    const prices = new Map(), shownPriceIds = new Set();
    for (const s of services) {
        if (s.priceStated === 'not-mentioned') continue;
        const value = s.priceStated === 'stated-free' ? 'Free' : formatPrice(s.amount) || s.price || priceOf(names.get(s.priceId));
        if (value) {
            prices.set(`${s.what} · ${value}`, s.locator || names.get(s.priceId)?.first);
            if (s.priceId) shownPriceIds.add(s.priceId);
        }
    }
    for (const e of names.values()) if (e.kind === 'price' && e.places?.some(id => ids.has(id)) && priceOf(e)) {
        if (!shownPriceIds.has(e.id)) prices.set(`${e.label} · ${priceOf(e)}`, e.first);
    }
    const record = el('section', null, 'reader-place-record making-item-record');
    const section = sourceRecordSection;
    const citation = locator => locator ? [el('small', locator)] : [];
    record.append(el('h2', place.label ?? cast?.name ?? place.id));
    if(place.nativeBindingOnly)record.append(el('p',place.locationNote+' '+(native?'This exact location ID is registered in the adopted map.':'This exact location ID is absent from the adopted registered map.')));
    record.append(...placeAround(place, digest, names, entityLink));
    const localRows=[...actions].map(([id,row])=>{
        const label=typeof row==='string'?row:row.label,action=detailed.get(id);
        if(!action)return [label,...recordCaption([row.playStatus,row.playGap])];
        const context=action.sources.map(id=>digest?.rules.find(rule=>rule.id===id)).filter(Boolean);
        return [label,el('small',action.playStatus+' · '+(action.minutes? action.minutes+' min':'Instant attempt')),action.description,
            el('small',action.costText),el('small',action.boundary),
            ...(action.conditions?.length?[el('small','Possible blockers: '+action.conditions.join(' '))]:[]),
            ...context.map(rule=>sourceLink(worldId,'things',rule.id,'Open source context: '+rule.name)),
            el('small',action.locators.join(' · '))];
    });
    const what = section('What you can do here',[...localRows,...registered.map(([label,state])=>[label,el('small',state)])],null);
    if(detailed.size){
        const summary=detailed.values().next().value,checked=el('details');checked.append(el('summary','How this was checked'));what.append(checked);
        checked.append(el('p',summary.playGap||summary.verificationText),el('p',summary.geographyNote));
        if(summary.playReceipt){
            const {life,action,build}=summary.playReceipt;
            checked.append(el('p',life+' · '+action+' · Build '+build));
        }
        for(const link of summary.related||[]){const a=el('a',link.label);a.href=link.href;const line=el('p');line.append(a);checked.append(line);}
        const receipt=el('a',summary.verification.receiptLabel||'Read the native gameplay receipt');receipt.href=summary.verification.receiptHref;
        const line=el('p');line.append(receipt);checked.append(line);
        if(summary.verification.handoffId){const handoff=el('a',summary.verification.handoffLabel||'Open reading handoff and reports');handoff.href='#workbench/handoffs/'+summary.verification.handoffId;checked.append(handoff);}
        checked.append(activityHandoffs(worldId,summary));
        if(!digest?.rules.length)checked.append(el('p','These actions come from the game itself. No notes from the book go with them.'));
    }
    if (place.affordances?.length) {
        const bookActions = section('In the books', place.affordances.map(a => [a.what,
            ...(a.needs?.length ? [el('small', 'Needs ' + a.needs.map(id => names.get(id)?.label || id).join(', '))] : []), ...citation(a.locator)]));
        bookActions.className = 'reader-place-source-actions'; what.append(bookActions);
    } else if (!actions.size && !registered.length) what.append(el('p', 'No actions linked here yet.'));
    record.append(what);
    record.append(section('Who’s around', [...people.values()].sort((a, b) => (present.get(b.id) || 0) + b.details.size - (present.get(a.id) || 0) - a.details.size).map(p => {
        const [first, ...rest] = [...p.details].sort((a, b) => /^In \S+ scene/.test(b) - /^In \S+ scene/.test(a)).filter((d, i, all) => d !== 'Named here' || all.length === 1);
        const row = [names.has(p.id) ? sourceLink(worldId, 'people', p.id, names.get(p.id).label) : castIds.has(p.id) ? sourceLink(worldId, 'people', p.id, p.label) : p.label, el('small', first)];
        if (rest.length) {const more = el('details', null, 'reader-more'); more.append(el('summary', rest.length === 1 ? 'What they do here' : `What they do here, ${rest.length} notes`), ...rowsList(rest.map(t => [el('small', t)]), 10)); row.push(more);}
        return row;
    }), 'No people linked here yet.'));
    const hours = place.hourRecords?.length ? place.hourRecords.map(h => [h.hours, ...citation(h.locator)]) : place.hours ? [[place.hours]] : [];
    record.append(section(place.accessRecords?.length ? 'Hours' : 'Hours and access',
        [...hours, ...(place.accessRecords?.length ? [] : place.access || []).map(access => [access])],
        place.accessRecords?.length ? 'Hours are unstated here.' : 'Hours and access are unstated here.'));
    appendPlaceDetails(record, place, {el, section, entityLink});
    record.append(section('Services', services.map(s => [s.what, ...(s.hours ? [el('small', s.hours)] : []), ...citation(s.locator)]), 'No services linked here yet.'));
    record.append(section('Prices', [...prices].map(([price, locator]) => [price, ...citation(locator)]), 'No prices recorded for this place.'));
    const sceneBox = sceneSection('Scenes', scenes, worldId, names, {here: true}), scenePlaces = Map.groupBy(scenes, s => s.place);
    if (scenes.length > 5) for (const [id, rows] of scenePlaces) {
        const line = el('p'); line.append(sourceLink(worldId, 'reader-scenes', id, `All ${rows.length} scenes` + (scenePlaces.size > 1 ? ` · ${refName(id, names)}` : ''))); sceneBox.append(line);
    }
    record.append(sceneBox);
    record.append(el('p', 'In OOPS · ' + game, 'making-item-status'));
    parent.append(record);
    // The box map shows the same record in its side panel, outside the list page that tidies records.
    if (!parent.classList.contains('desk-record')) settleRecord(parent);
}

// Fill provenance stays a proposal even when its basis links to a sourced record.
function readerEvidenceRecord(row, tab, digest, worldId, names, focused, variant = false) {
    const safe = value => typeof value === 'string' && !/(?:file:\/\/|[a-z]:[\\/]|(?:^|\s)\/(?:Users|home|tmp|private|var|mnt)\/|https?:\/\/|(?:^|[\\/])private[\\/])/i.test(value) ? value : null;
    const ref = value => {
        const text = safe(value);
        if (!text) return 'Reference withheld';
        if (names.has(text)) return sourceLink(worldId, 'things', text, names.get(text).label);
        const rule = (digest.rules || []).find(r => r.id === text);
        if (rule) return workingLink(rule, worldId);
        const scene = (digest.scenes || []).find(r => r.id === text);
        if (scene) return sourceLink(worldId, 'reader-scenes', text, scene.locator || text);
        const fill = (digest.fills || []).find(r => r.id === text);
        if (fill) return sourceLink(worldId, 'things', text, safe(fill.what) || 'Authored proposal');
        return text;
    };
    const record = el('details', null, variant ? 'reader-fill-variant' : tab === 'fills' ? 'reader-fill-record' : 'reader-note-record');
    record.open = focused;
    record.append(el('summary', safe(row.what) || 'Reader record'));
    if (tab === 'notes') {
        record.append(sourceRecordSection('About', (row.about || []).filter(safe).map(id => [ref(id)]), 'No subject linked.'));
        const sources = row.sources?.length ? row.sources : [{pass: row.pass, label: row.label, locator: row.locator}];
        record.append(sourceRecordSection('Source references', sources.map(source => [
            [safe(source.pass) ? source.pass + ' pass' : null, SOURCE_LABEL[source.label], safe(source.locator), safe(source.shard)].filter(Boolean).join(' · ') || 'No source locator in this older digest.',
        ])));
    } else {
        record.append(el('p', 'A reader’s guess, made to fill a gap. It is not in the book.', 'rule-kind is-guess'));
        if (!variant && row.variants?.length > 1) {
            record.append(el('p', `${row.variants.length} versions of this guess were written. Each keeps its own sources.`));
            for (const value of row.variants) record.append(readerEvidenceRecord(value, tab, digest, worldId, names, false, true));
            return record;
        }
        record.append(el('p', [safe(row.kind), safe(row.layer), safe(row.confidence) ? row.confidence + ' confidence' : null].filter(Boolean).join(' · ')));
        const about = el('details'); about.append(el('summary', 'Record'), el('p', [row.id, safe(row.status) || 'no status kept', row.shards?.length ? 'read in ' + row.shards.filter(safe).join(', ') : null].filter(Boolean).join(' · '))); record.append(about);
        record.append(sourceRecordSection('The gap', row.for && safe(row.for) ? [[ref(row.for)]] : [], 'No target recorded.'));
        record.append(sourceRecordSection('Why this guess', (row.basis || []).filter(safe).map(value => [ref(value)]), 'No reason recorded.'));
        record.append(sourceRecordSection('What it must respect', (row.respects || []).filter(safe).map(value => [ref(value)]), 'No limits recorded.'));
        record.append(sourceRecordSection('Settled by', row.replaceableBy && safe(row.replaceableBy) ? [[ref(row.replaceableBy)]] : [], 'No ending recorded.'));
    }
    return record;
}

export async function thingsView(shared) {
    const {main, list, button, worldId, focus} = shared;
    main.replaceChildren();
    const page = el('section', null, 'page'), loading = el('p', focus ? 'Opening the page…' : 'Opening the list…');
    loading.setAttribute('role', 'status'); if (focus) loading.dataset.subjectLoading = '';
    page.append(loading); main.append(page);
    const world = await openWorld(worldId, shared.data), data = world.data, parts = limitParts(worldId, world);
    const d = nativePlaceDigest(peopleWithCast(world.digest, data.books?.[worldId]), worldId, data);
    // A different route owns main after navigation; the pending request stays detached.
    if (!page.isConnected) return;
    if (!d) {
        page.replaceChildren(el('h1', worldTitle(worldId)), el('p', focus ? 'This page could not be loaded.' : 'Nobody has read this world into the Atlas yet, so there is nothing to browse here.', 'page-lead'),
            button('Try again', () => thingsView(shared)));
        return;
    }
    const names = new Map(d.entities.map(e => [e.id, e]));
    for (const r of d.rules) if (r.kind === 'institution') {
        const census = names.get(r.id);
        if (!census || census.col === 'groups') names.set(r.id, {...census, id: r.id, label: census?.label || r.name,
            kind: 'institution', col: 'groups', seen: Math.max(census?.seen || 0, r.seen || 0), institution: r,
            locator: r.locator, coverage: r.coverage || census?.coverage});
    }
    const institutions = [...names.values()].filter(e => e.col === 'groups');
    const powers = d.rules.filter(isPower), order = d.rules.filter(r => r.col === 'order' && r.kind !== 'institution');
    const counts = {abilities: powers.length, groups: institutions.length, order: order.length};
    const count = key => counts[key] ?? d.counts[key]?.distinct ?? 0;
    const available = THING_GROUPS.flatMap(([, keys]) => keys).filter(key => count(key) || (key === 'places' && (data.placeActivities?.[worldId] || []).length));
    if (!available.length) {page.replaceChildren(el('h1', worldTitle(worldId)), ...(parts.limit ? [parts.limit] : []), el('p', world.limit ? 'The notes place nothing this early. Read a little further.' : 'Nothing has been collected for this world yet.', 'page-lead')); return;}
    const life = (d.life || []).filter(publicLifeRow), notes = d.notes || [], fills = d.fills || [];
    // Old links used a position in the list. New ones use a key that survives a new reading.
    const indexRef = /^(life|note):(\d+)$/.exec(focus || ''), indexed = indexRef && (indexRef[1] === 'note' ? notes : d.life || [])[Number(indexRef[2])];
    const keyed = (row, kind, i) => row.focusKey || `${kind}:${i}`;
    const focusedRule = d.rules.find(r => r.id === focus && (isPower(r) || r.col === 'order'));
    const tab = shared.tab ?? names.get(focus)?.col ?? (focusedRule && isPower(focusedRule) ? 'abilities' : focusedRule?.col) ??
        (/^note:/.test(focus || '') ? 'notes' : /^life:/.test(focus || '') ? 'life' : fills.some(r => r.id === focus) ? 'fills' : available.includes(focus) ? focus : available.includes('items') ? 'items' : available[0]);
    const home = worldRoster(data, worldTitle).find(w => w.id === worldId), views = home?.views || [];
    const HOME = {people: 'people', groups: 'groups', abilities: 'powers', places: data.books?.[worldId] && shared.tab !== 'places' ? null : 'places'};
    const base = key => HOME[key] && views.includes(HOME[key]) ? `#world/${worldId}/${HOME[key]}` : `#world/${worldId}/things/${key}`;
    // The page keeps the address it was opened with, so the open tab above does not jump.
    const mine = shared.tab ? base(tab) : `#world/${worldId}/things/${tab}`, perRow = mine.replace(/\/things\/\w+$/, '/things');
    const href = row => row.id ? `${perRow}/${encodeURIComponent(row.id)}` : mine;
    const making = rulesFor(d, MAKING), uses = itemIndex(making, d.entities), label = id => names.get(id)?.label;
    const byName = rows => rows.slice().sort((a, b) => a.name.localeCompare(b.name)).map(r => ({...r, head: (/^[a-z]/i.exec(r.name.normalize('NFKD'))?.[0] || '#').toUpperCase()}));
    const entity = e => ({id: e.id, name: e.label, entity: e, search: () => [...(e.aliases || []), ...(e.names || []).map(n => n.zh)]});
    const first = e => e.facts?.[0]?.what;
    const amount = e => [...new Set([e.amount, ...(e.amountRecords || [])].filter(a => a?.value != null).map(a => [a.value, a.unit, a.per ? 'per ' + a.per : null].filter(v => v != null && v !== '').join(' ')))].slice(0, 3).join(' or ');
    const drawRest = (record, e) => {
        appendCensusDetails(record, e, {el, section: sourceRecordSection, entityLink: id => names.has(id) ? sourceLink(worldId, 'things', id, label(id)) : refName(id, names)});
        if (d.entities.some(row => row.id === e.id)) appendRecordHandoffs(record, {world: worldId, focus: e.id, type: 'entity'});
        if (e.institution) appendRecordHandoffs(record, {world: worldId, focus: e.id, type: 'rule'});
    };
    let rows = [], groups = [], open, note = null, castFocus;
    const kinds = (source, of, title, words = {}) => {
        const by = [...Map.groupBy(source, of)].filter(([k]) => k).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
        return by.length > 1 ? [{title, items: by.map(([k, found]) => ({id: 'kind:' + k, label: words[k] || k[0].toUpperCase() + k.slice(1), count: found.length, rows: () => found}))}] : [];
    };
    const usual = all => [{title: TAB_LABEL[tab], items: [{id: 'most', label: 'Most mentioned first'}, {id: 'az', label: 'A to Z', rows: () => byName(all)}]}];

    if (tab === 'people') {
        const seen = new Map(); for (const s of d.scenes || []) for (const id of s.people || []) seen.set(id, (seen.get(id) || 0) + 1);
        const scenesOf = e => (seen.get(e.id) || 0) + (e.cast && e.cast.id !== e.id ? seen.get(e.cast.id) || 0 : 0);
        rows = d.entities.filter(e => e.col === 'people').map(e => ({...entity(e), scenes: scenesOf(e),
            line: () => whoIs(e, d, names)[0]?.text || linkedTo(e, names) || (e.cast && !e.seen ? 'Known from the game’s cast list' : e.first ? 'First named in ' + (readLocator(e.first) || e.first) : '')}));
        const big = rows.filter(r => r.scenes).sort((a, b) => b.scenes - a.scenes), rest = rows.filter(r => !r.scenes);
        rows = [...big, ...rest];
        const member = /\b(?:member|captain|leader|head|student|pupil|teacher|professor|officer|priest|bishop|believer|elder|chief|commander|founder|follower|employee|worker|staff|recruit|crew|disciple|graduate|minister|general|agent|clerk)/i;
        const joined = new Map();
        for (const r of rows) for (const t of r.entity.relations || []) if (names.get(t.with)?.col === 'groups' && member.test(t.kind || '')) (joined.get(t.with) || joined.set(t.with, new Set()).get(t.with)).add(r);
        const top = [...joined].filter(([, set]) => set.size > 2).sort((a, b) => b[1].size - a[1].size).slice(0, 12);
        groups = [{title: 'People', items: [{id: 'most', label: 'Most seen first'}, {id: 'az', label: 'A to Z', rows: () => byName(rows)}, ...(rest.length && big.length ? [{id: 'named', label: 'Only mentioned', count: rest.length, rows: () => rest}] : [])]},
            ...(top.length ? [{title: 'Members of', items: top.map(([id, set]) => ({id: 'group:' + id, label: label(id), count: set.size, rows: () => [...set]}))}] : [])];
        open = (row, record) => {inspectReaderPerson(record, row.entity, d, worldId, data, names, world); drawRest(record, row.entity);};
    } else if (tab === 'places') {
        const source = placesWithCast(d.entities.filter(e => e.col === 'places'), data.books?.[worldId]), native = nativeActivityPlaces(worldId, data, source), known = new Set([...source.flatMap(e => [e.id, e.cast?.id, e.cast?.indexId]), ...native.map(e => e.id)]);
        // Places the game has that no note names. They have no chapter, so a reading limit leaves them out.
        const built = world.limit || !home?.group ? [] : (data.others || []).filter(p => p.group === home.group);
        const all = [...source, ...native, ...built.filter(p => !known.has(p.id)).map(p => ({id: p.id, label: p.label, col: 'places', kind: 'place', aliases: [], nativeBindingOnly: false, onlyGame: true}))];
        for (const e of all) if (!names.has(e.id)) names.set(e.id, e);
        castFocus = source.find(e => e.cast?.id === focus)?.id;
        const inside = Map.groupBy(all.filter(p => said(p.within) && p.within !== p.id), p => p.within);
        rows = all.map(e => ({...entity(e), search: () => [...(e.aliases || []), placeSearchText(e, worldId, data)],
            line: () => [said(e.within) && e.within !== e.id ? 'In ' + refName(e.within, names) : null, inside.has(e.id) ? (inside.get(e.id).length === 1 ? 'one place inside' : inside.get(e.id).length + ' places inside') : null].filter(Boolean).join(' · ') || e.affordances?.[0]?.what || first(e) || (e.nativeBindingOnly || e.onlyGame ? 'A place in the game, not from the books' : '')}));
        const byId = new Map(rows.map(r => [r.id, r]));
        const areas = [...inside].filter(([id, found]) => found.length > 2 && label(id)).sort((a, b) => b[1].length - a[1].length).slice(0, 14);
        groups = [...usual(rows), ...(areas.length ? [{title: 'Inside', items: areas.map(([id, found]) => ({id: 'in:' + id, label: label(id), count: found.length, rows: () => [byId.get(id), ...found.map(p => byId.get(p.id))].filter(Boolean)}))}] : [])];
        const walk = rows.filter(r => r.entity.cast?.district), sure = walk.filter(r => r.entity.cast.provenance === 'canon-derived');
        const inGame = built.length ? rows.filter(r => built.some(p => p.id === r.id || p.id === r.entity.cast?.id || p.id === r.entity.cast?.indexId)) : [];
        if (walk.length || inGame.length) groups.splice(1, 0, {title: 'In the game', items: [...(inGame.length ? [{id: 'built', label: 'Built as a location', count: inGame.length, rows: () => inGame}] : []), ...(walk.length ? [{id: 'walk', label: 'You can walk there', count: walk.length, rows: () => walk}] : []), ...(sure.length && sure.length < walk.length ? [{id: 'sure', label: 'Where the book puts it', count: sure.length, rows: () => sure}] : [])]});
        open = (row, record) => {inspectReaderPlace(record, row.entity, d, worldId, data, row.entity.cast, names); drawRest(record, row.entity);};
    } else if (tab === 'abilities' || tab === 'order') {
        const plainKind = k => k && /^[\x20-\x7e]+$/.test(k) ? k.toLocaleLowerCase() : null;
        rows = (tab === 'abilities' ? powers : order).map(r => ({id: r.id, name: r.name, rule: r, search: () => [r.worldKind, r.kind], line: () => r.results?.[0]?.what || r.procedure?.[0]?.what || r.conditions?.[0]}));
        groups = [{title: TAB_LABEL[tab], items: [{id: 'most', label: 'In reading order'}, {id: 'az', label: 'A to Z', rows: () => byName(rows)}]},
            ...kinds(rows, r => tab === 'order' ? r.rule.kind : plainKind(r.rule.worldKind), 'By kind', {other: 'Other rules'})];
        open = (row, record) => {
            if (tab === 'abilities') powerRecord(record, row.rule, d, worldId, data, names); else lawRecord(record, row.rule, worldId, data, names);
            appendRecordHandoffs(record, {world: worldId, focus: row.id, type: 'rule'});
        };
    } else if (tab === 'life') {
        const KIND = {services: 'Services', customs: 'Customs', news: 'News'};
        rows = life.map((row, i) => ({id: keyed(row, 'life', i), name: row.what[0].toUpperCase() + row.what.slice(1), sentence: true, life: row, search: () => [label(row.at), row.at, row.locator, row.price],
            line: () => [row.at && !['private', 'public'].includes(row.at) ? refName(row.at, names) : null, row.kind === 'services' && lifePrice(row) !== 'Price not recorded' ? lifePrice(row) : null].filter(Boolean).join(' · ')}));
        groups = [{title: TAB_LABEL.life, items: [{id: 'all', label: 'Everything'}, ...Object.entries(KIND).map(([k, l]) => {const found = rows.filter(r => r.life.kind === k); return {id: k, label: l, count: found.length, rows: () => found};}).filter(g => g.count)]}];
        open = (row, record) => lifeRecord(record, row.life, worldId, names);
    } else if (tab === 'notes' || tab === 'fills') {
        const source = tab === 'notes' ? notes : fills, total = tab === 'notes' ? d.notesTotal : d.fillsTotal;
        rows = source.map((row, i) => ({id: tab === 'notes' ? keyed(row, 'note', i) : row.id, name: row.what, sentence: true, row, search: () => [...(row.about || []).map(label), row.locator, row.kind],
            line: () => (row.about || []).map(label).filter(Boolean).slice(0, 3).join(', ') || (tab === 'fills' ? 'A guess that fills a gap' : '')}));
        groups = [{title: TAB_LABEL[tab], items: [{id: 'all', label: 'Everything'}]}, ...(tab === 'fills' ? kinds(rows, r => r.row.layer || r.row.kind, 'By kind') : [])];
        note = tab === 'notes' ? 'Small facts the readers kept that fit nowhere else.' + (total > source.length ? ` ${(total - source.length).toLocaleString()} more are not loaded here.` : '')
            : 'Guesses the readers wrote to bridge a gap. None of these are in the book.';
        open = (row, record) => {
            const source = readerEvidenceRecord(row.row, tab, d, worldId, names, true), node = el('section', null, 'reader-note');
            node.append(el('h2', capital(source.firstChild.textContent)), ...[...source.children].slice(1)); record.append(node);
        };
    } else {
        const source = tab === 'groups' ? institutions : d.entities.filter(e => e.col === tab);
        const more = {groups: e => e.institution?.results?.[0]?.what, money: amount, time: amount, items: e => uses.has(e.id) ? 'Used in making things' : null};
        rows = source.map(e => ({...entity(e), line: () => (['money', 'time'].includes(tab) ? amount(e) : null) || first(e) || more[tab]?.(e) || (e.first ? 'First named in ' + (readLocator(e.first) || e.first) : '')}));
        const kindWords = {org: 'Organizations', organization: 'Organizations', deity: 'Gods', institution: 'Institutions', price: 'Prices', measure: 'Measures', item: 'Things', creature: 'Creatures', document: 'Writing', clock: 'Clock times', calendar: 'Dates', event: 'Events', material: 'Materials', currency: 'Money'};
        const crafted = tab === 'items' ? rows.filter(r => uses.has(r.id)) : [];
        groups = [...usual(rows), ...kinds(rows, r => kindWords[r.entity.kind] || r.entity.kind, 'By kind'), ...(crafted.length ? [{title: 'For making', items: [{id: 'crafted', label: 'Used or made in a recipe', count: crafted.length, rows: () => crafted}]}] : [])];
        open = (row, record) => {
            const e = row.entity, u = uses.get(e.id);
            if (tab === 'items') {
                const slumber = data.gameMaking?.worlds?.[worldId]?.slumber;
                if (slumberItem(e, slumber)) slumberRecord({parent: record, slumber, digest: d, worldId, books: data.books, list});
                else itemRecord(record, e, {digest: d, rules: d.rules, worldId, data});
            } else if (tab === 'creatures') inspectReaderCreature(record, e, d, worldId, data.library, names);
            else if (tab === 'groups') groupRecord(record, e, d, worldId, data, names);
            else plainRecord(record, e, d, worldId, names, amount(e));
            if (u) {const p = el('p'); p.append(sourceLink(worldId, 'making', e.id, 'See how it is made and used')); (record.querySelector('section') || record).append(p);}
            drawRest(record, e);
        };
    }
    const also = keys => keys.filter(key => available.includes(key) && key !== tab).map(key => ({id: 'to:' + key, label: TAB_LABEL[key], href: base(key)}));
    page.remove();
    desk({main, limit: parts.limit, away: parts.away, key: worldId + '/' + tab, title: TAB_LABEL[tab], noun: TAB_NOUN[tab] || 'entries', rows, groups, focus: castFocus || (indexed ? keyed(indexed, indexRef[1], Number(indexRef[2])) : available.includes(focus) ? null : focus), href, open,
        placeholder: tab === 'places' ? 'Find a place or an activity' : 'Find ' + (TAB_FIND[tab] || 'by name'),
        note: [note, d.nativeOnly ? 'These come from the game itself. No book has been read for this world here.' : note && !world.limit ? null : parts.note].filter(Boolean).join(' '),
        extra: [...(tab === 'places' ? [{title: 'Drawn as boxes', items: [...(shared.tab === 'places' && data.books?.[worldId] ? [{label: 'Every place', href: `#world/${worldId}/places/map`}] : []), ...(views.includes('locations') ? [{label: 'Places in the game', href: `#world/${worldId}/locations`}] : []), ...(views.includes('districts') ? [{label: 'Tingen on foot', href: `#world/${worldId}/districts`}] : [])]}] : []), {title: 'More here', items: also(['people', 'places', 'creatures', 'groups', 'items', 'abilities', 'order', 'life', 'money', 'time', 'documents'])},
            {title: 'Readers’ notebook', folded: true, items: also(['notes', 'fills'])}].filter(g => g.items.length)});
}

function lifeRecord(side, row, worldId, names) {
    const record = el('section', null, 'reader-life-record'), named = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : refName(id, names);
    record.dataset.lifeKind = row.kind;
    record.append(el('h2', row.what[0].toUpperCase() + row.what.slice(1)), el('p', {services: 'Service', customs: 'Custom', news: 'News'}[row.kind] || row.kind, 'record-names'));
    const add = (title, ...content) => record.append(sourceRecordSection(title, [content]));
    if (row.at && !['private', 'public'].includes(row.at)) add('Where', named(row.at));
    if (row.kind === 'services') {
        if (lifePrice(row) !== 'Price not recorded' || row.priceId) add('Price', lifePrice(row), ...(row.priceId ? [' · ', named(row.priceId)] : []));
        if (row.hours) add('When', row.hours);
        if (row.serviceKind) add('Kind', row.serviceKind);
    }
    if (row.date) add('When', row.date);
    if (row.carriedBy) add('Told by', named(row.carriedBy));
    if (row.kind === 'news' && row.scope !== 'public' && row.at !== 'public') add('Who knows', 'The notes do not say who this news reached.');
    const sources = row.sources?.length ? row.sources : [{label: row.label, locator: row.locator}];
    record.append(sourceRecordSection('In the book', sources.map(s => [...(s.locator ? [sourceLink(worldId, 'reader-scenes', s.locator, 'Scenes around ' + (readLocator(s.locator) || s.locator))] : ['No chapter recorded']),
        el('small', [SOURCE_LABEL[s.label], s.locator, s.shard].filter(Boolean).join(' · '))])));
    side.append(record);
}

function plainRecord(side, e, digest, worldId, names, amount) {
    const record = el('section', null, 'reader-plain-record'), link = id => names.has(id) ? sourceLink(worldId, 'things', id, names.get(id).label) : refName(id, names);
    record.append(el('h2', e.label));
    if (amount) record.append(el('p', amount, 'record-line'));
    record.append(...otherNames(e));
    if (e.facts?.length) record.append(sourceRecordSection('What the books say', e.facts.map(f => [f.what, el('small', [SOURCE_LABEL[f.label], f.locator].filter(Boolean).join(' · '))])));
    const places = (e.places || []).filter(said);
    if (places.length) record.append(lineSection('Where', places.map(link)));
    const scenes = (digest.scenes || []).filter(s => s.refs?.includes(e.id));
    if (scenes.length) record.append(sceneSection('Scenes', scenes, worldId, names, {id: e.id}));
    const rules = digest.rules.filter(r => [...(r.inputs || []), ...(r.products || [])].some(x => x.id === e.id));
    if (rules.length) record.append(lineSection('Used in', rules.map(r => workingLink(r, worldId))));
    if (!e.facts?.length && !scenes.length && !places.length) record.append(el('p', 'Only the name was written down.', 'record-names'));
    const evidence = el('details'); evidence.append(el('summary', 'Source references'), el('p', [e.id, e.first, e.notes ? `${e.notes} loose notes name it` : null].filter(Boolean).join(' · ')));
    record.append(evidence); side.append(record);
}
