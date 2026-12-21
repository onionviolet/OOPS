import {element as el} from '/canvas.mjs';
import {worldTitle} from './library-views.mjs';
import {readerDigest} from './things-views.mjs';
import {assumptions, currentCandidate, readingChanges, housingSource, housingBalance, studySource, collectionRoute, generationOf, pinId, pinScene, readCollection,
    saveVariant, sceneReference, validReaderGeneration, writePin} from './scene-collection.mjs';

const BASIS = {S: 'Shown', T: 'Stated', I: 'Inferred', U: 'Unresolved'};
const RELATIONS = ['Different contexts', 'Potential conflict', 'Missing evidence', 'Sources agree'];
const sourceName = entry => [entry.title, entry.locator || entry.id].join(' · ');

function link(text, href) {
    const a = el('a', text);
    a.href = href;
    return a;
}

function statusLine() {
    const status = el('p', null, 'variant-status');
    status.setAttribute('role', 'status');
    return status;
}

function labeled(text, input) {
    const label = el('label');
    label.append(el('span', text), input);
    return label;
}

function evidenceList(title, rows, empty) {
    const section = el('section');
    section.append(el('h4', title));
    if (!rows.length) section.append(el('p', empty, 'variant-meta'));
    const list = el('ul');
    for (const [text, ...notes] of rows) {
        const li = el('li', text);
        for (const note of notes.filter(Boolean)) li.append(el('small', note, 'variant-meta'));
        list.append(li);
    }
    if (rows.length) section.append(list);
    return section;
}

function reviewSnapshot(entry, current) {
    const review = el('details'), result = el('div');
    review.append(el('summary', 'Compare current reading'), result);
    review.ontoggle = async () => {
        if (!review.open || result.children.length) return;
        result.textContent = 'Looking up the same scene ID…';
        const digest = await readerDigest(entry.world, current);
        const candidate = currentCandidate(entry, current, digest);
        if (!candidate) {
            result.textContent = digest ? 'No unique match for this ID. Your saved reading is unchanged.' :
                'Current reading unavailable. Reopen to retry.';
            return;
        }
        const pin = el('button', 'Collect current reading'), status = statusLine();
        pin.type = 'button';
        pin.onclick = () => {
            try {
                writePin(localStorage, candidate, true);
                status.textContent = 'Current reading collected separately. Reopen the collection to select it.';
                pin.disabled = true;
            } catch { status.textContent = 'Could not store this pin. Your earlier evidence is unchanged.'; }
        };
        const delta = readingChanges(entry, candidate);
        const changes = el('div', null, 'variant-diff');
        const describe = ([kind, row]) => kind === 'amount'
            ? [row.fact + ' · ' + row.text, row.scope, row.locator || 'Amount locator missing']
            : [row.text, BASIS[row.label] || 'Unknown', row.taken == null ? 'Decision unknown' : row.taken ? 'Taken' : 'Untaken',
                row.needs.join(', '), row.locator || 'Option locator missing'];
        for (const [name, rows] of [['Earlier only', delta.removed], ['Current only', delta.added]]) {
            changes.append(evidenceList(name, rows.map(describe), 'No different choices or amounts.'));
        }
        result.replaceChildren(el('p', 'Same scene ID. Check the place and references before using it.'),
            changes, pin, status, evidenceCard(candidate, current));
    };
    return review;
}

const basisName = row => row.label ? row.name + ' · ' + (BASIS[row.label] || 'Unknown') : row.name;

function evidenceCard(entry, current) {
    const card = el('article', null, 'variant-source');
    card.append(el('h3', entry.title), el('p', [entry.place, entry.locator || 'Scene locator missing'].filter(Boolean).join(' · '), 'variant-location'));
    if (entry.generation !== current) card.append(el('p', 'Earlier reader snapshot', 'variant-meta'));
    card.append(evidenceList('Options', entry.options.map(option => [
        option.text,
        [option.taken === true ? 'Taken' : option.taken === false ? 'Untaken' : 'Decision unknown',
            BASIS[option.label] || 'Evidence level unknown', option.locator || 'Option locator missing'].join(' · '),
        option.needs.length ? 'Needs: ' + option.needs.join(', ') : 'Requirements unrecorded',
    ]), 'No options recorded.'), evidenceList('Recorded amounts', entry.amounts.map(amount => [
        amount.fact + ' · ' + amount.text, [amount.scope, amount.locator || 'Amount locator missing'].filter(Boolean).join(' · '),
    ]), 'No amounts recorded.'));
    const trace = el('details', null, 'variant-trace');
    trace.append(el('summary', 'Source references'), el('p', entry.id),
        el('p', entry.shards.join(', ') || 'Reading range unknown'), el('p', entry.generation));
    card.append(link('Open exact reader record', sceneReference(entry.world, entry.generation, entry.id)), trace);
    if (entry.generation !== current) card.append(reviewSnapshot(entry, current));
    return card;
}

// Sort only comparable paragraph references. Preserve the editor's original
// assumption index even when grouping the same observation with its neighbours.
function passageTrail(entries, adapt) {
    const lanes = el('div', null, 'passage-lanes');
    let index = 0;
    for (const entry of entries) {
        const lane = el('article', null, 'passage-lane');
        lane.append(el('h3', entry.place || entry.title), el('small', entry.title));
        const groups = new Map();
        for (const detail of assumptions(entry)) {
            const locator = detail.locator || 'Location unknown';
            if (!groups.has(locator)) groups.set(locator, []);
            groups.get(locator).push({detail, index:index++});
        }
        const located = [...groups.keys()].filter(k => k !== 'Location unknown');
        const comparable = located.every(k => / p[0-9]+$/.test(k)) &&
            new Set(located.map(k => k.replace(/ p[0-9]+$/, ''))).size === 1;
        if (comparable) located.sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
        if (groups.has('Location unknown')) located.push('Location unknown');
        lane.append(el('p', comparable ? 'Paragraph order' : 'Grouped by reference', 'variant-meta'));
        for (const locator of located) {
            const group = el('section');
            group.append(el('h4',locator));
            for (const {detail,index} of groups.get(locator)) {
                const item = el('button');
                item.type='button';
                item.append(el('span',basisName(detail)), el('strong',detail.text));
                item.onclick=()=>adapt(index);
                group.append(item);
            }
            lane.append(group);
        }
        lane.append(link('Open exact reader record',sceneReference(entry.world,entry.generation,entry.id)));
        lanes.append(lane);
    }
    return lanes;
}

function comparison(entries, current, adapt) {
    const grid = el('div', null, 'variant-compare');
    grid.append(...entries.map(entry => evidenceCard(entry, current)));
    if (!document.body.classList.contains('studio-bench')) return grid;
    const panel=el('div',null,'bench-evidence'), tabs=el('div',null,'bench-tabs');
    const amounts=Array.from(grid.children,card=>card.querySelectorAll('section')[1]);
    const options=Array.from(grid.children,card=>card.querySelector('section'));
    const find=el('input');
    find.type='search';
    find.placeholder='Filter amounts';
    find.setAttribute('aria-label','Filter amounts');
    find.oninput=()=>{
        for(const section of amounts){
            const query=find.value.trim().toLowerCase();
            const rows=Array.from(section.querySelectorAll('li'));
            for(const row of rows)row.hidden=!row.textContent.toLowerCase().includes(query);
            section.querySelector('.no-amount')?.remove();
            if(rows.length && rows.every(row=>row.hidden))
                section.append(el('p','No matching amounts','no-amount'));
        }
    };
    const trail = adapt && entries.length >= 2 ? passageTrail(entries, adapt) : null;
    const hint = el('p','Select a detail to start a variant from that passage. Each column follows its own source.', 'variant-meta');
    const show = mode => {
        for (const section of amounts) section.hidden = mode !== 'Amounts';
        for (const section of options) section.hidden = mode !== 'Choices & requirements';
        find.hidden = mode !== 'Amounts';
        grid.hidden = mode === 'Passages';
        if (trail) trail.hidden = hint.hidden = !grid.hidden;
        for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.textContent === mode));
    };
    for (const mode of ['Amounts','Choices & requirements',...(trail ? ['Passages'] : [])]) {
        const tab = el('button',mode);
        tab.type = 'button';
        tab.onclick = () => show(mode);
        tabs.append(tab);
    }
    tabs.append(find);
    panel.append(tabs,grid);
    if (trail) panel.append(hint,trail);
    show(entries.some(entry=>entry.amounts.length) ? 'Amounts' : 'Choices & requirements');
    return panel;
}

function housingPanel(source, initial) {
    const panel=el('section',null,'variant-study'), purse=el('input'), result=statusLine();
    const rows=el('div',null,'variant-diff'), retry=el('button','Retry rent calculation');
    purse.type='number';
    purse.required=true;
    purse.min=0;
    purse.max=99999;
    purse.value=initial;
    const comparePrice=el('button');
    comparePrice.type='button';
    comparePrice.hidden=true;
    let restore=null;
    const updatePriceButton=()=>{
        comparePrice.hidden=!purse.validity.valid;
        comparePrice.textContent=restore!==null?'Restore £'+restore:
            purse.valueAsNumber===source.price?'Try £'+(source.price-1):'Try exactly £'+source.price;
    };
    comparePrice.onclick=()=>{
        const current=purse.valueAsNumber;
        const amount=restore??(current===source.price?source.price-1:source.price);
        restore=restore===null?current:null;
        purse.value=amount;
        purse.dispatchEvent(new Event('input',{bubbles:true}));
    };
    retry.type='button';
    retry.hidden=true;
    panel.append(
        el('p','The household rented (zh 第30章 p38). They could have bought the house for £850 (p29).'),
        el('p','Compare today’s cash outlay. Renting includes the deposit and first week. Ownership and debt are outside this trial.'),
        labeled('Starting cash (£)',purse),rows,result,retry);
    const controls=el('div',null,'variant-budget');
    purse.parentElement.before(controls);
    controls.append(purse.parentElement,comparePrice);
    async function load() {
        retry.hidden=true;
        result.textContent='Checking the weekly rent…';
        try {
            const response=await fetch('/housing-rules',{cache:'no-store'});
            if (!response.ok) throw Error();
            const rules=await response.json();
            const money=n=>{
                const pounds=Math.floor(n/rules.pound), soli=Math.floor(n%rules.pound/rules.soli), pennies=n%rules.soli;
                return [pounds && pounds+(pounds===1?' pound':' pounds'),soli && soli+' soli',
                    pennies && pennies+(pennies===1?' penny':' pence')].filter(Boolean).join(' ') || '£0';
            };
            function render() {
                rows.replaceChildren();
                if (!purse.validity.valid) {
                    result.textContent='Enter a whole amount between 0 and 99999.';
                    return;
                }
                const {purchase,rental}=housingBalance(source,purse.valueAsNumber,rules);
                for (const [title,cost,left] of [['Rent · Recorded','£2 deposit + 12 soli 3 pence',rental],
                    ['Buy · Private alternative','£850 once',purchase]]) {
                    const card=el('div');
                    card.append(el('h3',title),el('p',cost),el('strong',money(Math.abs(left))+(left<0?' short':' left')));
                    rows.append(card);
                }
                result.textContent=purchase>=0?'Both fit the budget.':rental>=0?'Only rent fits the budget.':'Neither fits the budget.';
            }
            render();
            updatePriceButton();
            purse.oninput=event=>{
                if(event.isTrusted) restore=null;
                updatePriceButton();
                render();
            };
        } catch {
            result.textContent='Could not verify the rent against this reading.';
            retry.hidden=false;
        }
    }
    retry.onclick=load;
    load();
    return {panel,purse};
}

function studyPanel(source, initial) {
    const panel=el('section',null,'variant-study');
    const notes=el('input'), result=statusLine(), rows=el('div',null,'variant-diff');
    notes.type='checkbox';
    notes.checked=initial;
    const check=el('label');
    check.append(notes,document.createTextNode(' Have Astronomy reference notes'));
    panel.append(
        el('p','Untaken · Shown · '+source.option.locator+' · Practice lasts about two hours ('+source.practice.locator+').'),
        el('p','Private setup · One Astronomy assignment and 150 minutes before lunch. The game marks the assignment. Practice is a time estimate.'),
        check,rows,result);
    const played=link('Separate game record · Arrive at Astronomy on time or late ↗','#workbench/play-evidence/harry-tower');
    played.target='_blank';
    played.rel='noopener';
    panel.append(played);
    const retry=el('button','Retry replay');
    retry.type='button';
    retry.hidden=true;
    panel.append(retry);
    async function load() {
        retry.hidden=true;
        result.textContent='Running both school commands in isolation…';
        try {
            const response=await fetch('/study-replay',{cache:'no-store'});
            if(!response.ok)throw Error();
            const {ordinary,prepared}=await response.json();
            function render() {
                rows.replaceChildren();
                for(const [title,run] of [['Without notes',ordinary],['With notes',prepared]]) {
                    const card=el('div'), left=150-run.minutes, missed=source.practiceMinutes-left;
                    card.setAttribute('aria-current',String(run===(notes.checked?prepared:ordinary)));
                    card.append(el('h3',title),el('p',run.minutes+' min · '+run.marked+' marked assignment'),
                        el('strong',missed>0?left+' min for practice · miss '+missed+' min':'Full practice fits'));
                    rows.append(card);
                }
                const shortfall=(notes.checked?prepared:ordinary).minutes+source.practiceMinutes-150;
                result.textContent=shortfall>0?'Finish '+shortfall+' min after lunch or cut practice short.':'Both fit before lunch.';
            }
            notes.onchange=render;
            render();
        } catch {
            result.textContent='School commands unavailable. Your private setup and source are still here.';
            retry.hidden=false;
        }
    }
    retry.onclick=load;
    load();
    return {panel,notes};
}

function editor({root, button, entries, current, id, saved, onCancel, initialBasis}) {
    root.replaceChildren();
    const form = el('form', null, 'variant-editor'), title = el('input'), basis = el('select'),
        proposed = el('textarea'), reason = el('textarea'), relation = el('select'), status = statusLine();
    const study = saved?.study && entries.length === 1 && studySource(entries[0]);
    const housing = saved?.housing && entries.length === 1 && housingSource(entries[0]);
    const trial = housing ? housingPanel(housing,saved.housing.pounds) : study && studyPanel(study, saved.study.notes);
    const choices = entries.flatMap((entry, index) => assumptions(entry).map(row => ({...row, entry: index})));
    basis.append(new Option('Choose a recorded action, amount or requirement', ''));
    for (const [index, entry] of entries.entries()) {
        const group = el('optgroup');
        group.label = sourceName(entry);
        choices.forEach((choice, i) => {
            if (choice.entry === index) group.append(new Option(basisName(choice) + ' · ' + choice.text, String(i)));
        });
        if (group.children.length) basis.append(group);
    }
    relation.append(new Option('Choose how the sources relate', ''), ...RELATIONS.map(value => new Option(value)));
    for (const input of [title, basis, proposed, relation, reason]) input.required = true;
    title.maxLength = 120;
    proposed.maxLength = 1000;
    reason.maxLength = 2000;
    proposed.rows = reason.rows = 2;
    title.value = saved?.title || '';
    basis.value = String(saved?.basis ?? initialBasis ?? '');
    proposed.value = saved?.proposed || '';
    reason.value = saved?.reason || '';
    relation.value = saved?.relation || '';
    const before = el('p'), after = el('p'), source = el('small', null, 'variant-meta');
    const diff = el('div', null, 'variant-diff');
    const beforeBox = el('div'), afterBox = el('div');
    beforeBox.append(el('h3', 'Source assumption'), before, source);
    afterBox.append(el('h3', 'Private variant'), after);
    diff.append(beforeBox, afterBox);
    function updateDiff() {
        const original = basis.value === '' ? null : choices[Number(basis.value)];
        if (trial) {
            trial.panel.hidden = basis.value === '' || Number(basis.value) !== (housing || study).basis;
            if (housing) trial.purse.disabled = trial.panel.hidden;
            diff.hidden = !trial.panel.hidden;
        }
        before.textContent = original ? basisName(original) + ' · ' + original.text : 'Choose a source assumption.';
        source.textContent = original ? sourceName(entries[original.entry]) + ' · ' + (original.locator || 'No locator for this detail') : '';
        after.textContent = proposed.value.trim() || 'Enter your change.';
        proposed.setCustomValidity(original?.text === proposed.value.trim() ? 'Enter a different assumption to create a variant.' : '');
    }
    updateDiff();
    basis.onchange = proposed.oninput = updateDiff;
    const heading = el('h2', saved?.title || 'New private variant');
    const save = el('button', 'Save private variant');
    const cancel = onCancel ? button('Cancel', onCancel) : null;
    save.type = 'submit';
    const copy = el('button', 'Save my edits as a copy');
    copy.type = 'submit';
    copy.hidden = true;
    let expected = saved;
    form.addEventListener('input', () => {
        if (!copy.hidden) return; // Keep the unresolved conflict visible.
        if (status.textContent !== 'Unsaved changes.') status.textContent = 'Unsaved changes.';
    });
    form.onsubmit = event => {
        event.preventDefault();
        const value = {entries, title: title.value.trim(), basis: Number(basis.value), proposed: proposed.value.trim(),
            relation: relation.value, reason: reason.value.trim()};
        if (trial && !trial.panel.hidden) {
            if (housing) value.housing = {pounds:trial.purse.valueAsNumber};
            else value.study = {notes:trial.notes.checked};
        }
        if (!value.title || !value.proposed || !value.reason) {
            const empty = !value.title ? title : !value.proposed ? proposed : reason;
            if (trial) fields.open = true;
            empty.focus();
            status.textContent = !value.title ? 'Enter a name for the variant.' :
                !value.proposed ? 'Describe your change.' : 'Add a comparison note.';
            return;
        }
        try {
            const fork = event.submitter === copy;
            const target = fork ? crypto.randomUUID() : id;
            if (fork) value.title = value.title.slice(0, 113) + ' (copy)';
            if (!saveVariant(localStorage, target, value, fork ? null : expected)) {
                copy.hidden = false;
                status.textContent = 'Another tab changed or removed this variant. Save both versions by making a copy.';
                return;
            }
            id = target;
            copy.hidden = true;
            title.value = value.title;
        } catch {
            status.textContent = 'Could not save this variant. Your edits are still here.';
            return;
        }
        expected = value;
        heading.textContent = value.title;
        cancel?.remove();
        history.replaceState(null, '', collectionRoute + '/' + id);
        status.textContent = 'Private variant saved in this browser.';
    };
    const back = link('Back to collection', collectionRoute);
    if (onCancel) back.onclick = event => {
        if (!expected) { event.preventDefault(); onCancel(); }
    };
    root.append(back, heading,
        el('p', 'Private draft in this browser. Your game save stays unchanged.', 'variant-meta'));
    const tools = el('div', null, 'variant-form-actions');
    tools.append(save, copy, status);
    if (cancel) tools.append(cancel);
    if (trial) form.append(trial.panel);
    // The live comparison already shows both sides. Keep the editable
    // assumptions and their source together without a second preview.
    const fields = trial ? el('details', null, 'variant-settings') : form;
    if (trial) {
        fields.append(el('summary', 'Edit name, assumptions and notes'));
        form.append(fields);
    }
    fields.append(labeled('Variant name', title), labeled('Assumption to adapt', basis), labeled('Change one assumption', proposed),
        diff, labeled('How the sources relate', relation), labeled('Comparison note', reason));
    if (trial) {
        fields.addEventListener('invalid', () => { fields.open = true; }, true);
        const alternate = el('p', 'Choose the original assumption to return to the replay.', 'variant-meta');
        alternate.hidden = !trial.panel.hidden;
        trial.panel.after(alternate);
        basis.addEventListener('change', () => { alternate.hidden = !trial.panel.hidden; });
    }
    form.append(tools);
    root.append(form, el('h3', 'Collected evidence'), comparison(entries, current));
    if (!saved) title.focus();
}

function legacyCollection({legacy, pins, data, button, reload}) {
    const unresolved = legacy.filter(entry => !pins.some(pin => pinId(pin) === pinId(entry)));
    if (!unresolved.length) return null;
    const previous = el('details');
    const list = el('ul');
    previous.append(el('summary', 'Earlier collections (' + unresolved.length + ')'),
        el('p', 'Earlier collections saved scene IDs. Recover a pin if its exact reader snapshot is still available.'), list);
    for (const entry of unresolved) {
        const {world, generation, id} = entry;
        const row = el('li', worldTitle(world) + ' · ' + id + ' · ' + (generation || 'Snapshot unknown'));
        if (!validReaderGeneration(generation)) {
            row.append(el('small', 'Exact snapshot unavailable. The scene ID is retained.', 'variant-meta'));
        } else {
            const status = statusLine();
            const recover = button('Recover pin', async () => {
                recover.disabled = true;
                const digest = await readerDigest(world, generation);
                const scene = digest?.scenes.find(row => row.id === id);
                if (!scene) {
                    status.textContent = 'Saved source unavailable. The scene ID is retained.';
                    recover.disabled = false;
                    return;
                }
                try {
                    const place = digest.entities.find(entity => entity.id === scene.place)?.label || scene.place;
                    writePin(localStorage, pinScene({world, generation, scene, title: worldTitle(world), place}), true);
                } catch {
                    status.textContent = 'Could not recover this pin in browser storage.';
                    recover.disabled = false;
                    return;
                }
                reload();
            });
            row.append(recover, status);
        }
        list.append(row);
    }
    return previous;
}

export function sceneVariantsView({main, data, button, variantId}) {
    const root = el('section', null, 'sheet scene-variants');
    main.replaceChildren(root);
    const studio = document.body.classList.contains('studio-bench');
    const current = generationOf(data);
    function render() {
        let collection;
        try {
            collection = readCollection(localStorage, data);
        } catch {
            root.replaceChildren(el('h2', 'Scene collection'), el('p', 'Could not read local Atlas records. Check browser storage and reload.'));
            return;
        }
        const {pins, variants, legacy} = collection;
        const variant = variants.find(row => row.id === variantId);
        if (variant) {
            const {id, ...saved} = variant;
            editor({root, button, entries: saved.entries, current, id, saved});
            return;
        }
        const picked = new Set(), compare = el('div'), status = statusLine();
        const adapt = initialBasis => editor({root, button, entries: selection(), current,
            id:crypto.randomUUID(), onCancel:render, initialBasis});
        const create = button('Create from selection', () => adapt());
        if(studio && pins.length===2) for(const entry of pins) picked.add(pinId(entry));
        const selection = () => pins.filter(entry => picked.has(pinId(entry)));
        function refreshComparison() {
            const entries = selection();
            create.disabled = entries.length < 2;
            compare.replaceChildren();
            if (entries.length) compare.append(comparison(entries, current, adapt));
            else if (studio) compare.append(el('p','Choose scenes on the left to see the original records here.'));
        }
        root.replaceChildren(link('Workbench drafts', '#workbench/drafts'), el('h2', 'Scene collection'),
            el('p', 'Select two or more scenes to compare their options, requirements and recorded amounts.'));
        if (variantId) root.append(el('p', 'This private variant is unavailable in this browser.', 'variant-status'));
        if (pins.length) {
            const picker = el('fieldset', null, 'variant-picks');
            picker.append(el('legend', 'Collected scenes'));
            for (const entry of pins) {
                const check = el('input');
                check.type = 'checkbox';
                check.checked = picked.has(pinId(entry));
                check.onchange = () => {
                    if (check.checked) picked.add(pinId(entry));
                    else picked.delete(pinId(entry));
                    refreshComparison();
                };
                const label = el('label');
                label.append(check, el('span', sourceName(entry) + (entry.generation === current ? '' : ' · Earlier snapshot')));
                if (studio) label.lastChild.prepend(el('strong',entry.place || entry.title));
                const remove = button('Remove pin', () => {
                    try { writePin(localStorage, entry, false); }
                    catch { status.textContent = 'Could not remove this pin.'; return; }
                    render();
                    root.querySelector('h2').focus();
                });
                remove.setAttribute('aria-label', 'Remove pin ' + sourceName(entry));
                const row = el('div');
                row.append(label, remove);
                picker.append(row);
            }
            if (studio) {
                compare.className = 'bench-results';
                const rail=el('section',null,'bench-picker');
                rail.append(picker,create,status,link('Find more scenes','#start'));
                root.append(rail,compare);
            } else root.append(picker, create, status, compare);
            refreshComparison();
        } else {
            root.append(el('p', 'Collect a scene from a reader choices page to begin.'),
                link('Find scenes on the desk', '/studio#start'));
        }
        if (variants.length) {
            const list = el('ul', null, 'variant-saved');
            for (const row of variants) {
                const item = el('li');
                item.append(link(row.title, collectionRoute + '/' + row.id));
                list.append(item);
            }
            root.append(el('h3', 'Private variants'), list);
        }
        const previous = legacyCollection({legacy, pins, data, button, reload: render});
        if (previous) root.append(previous);
        root.querySelector('h2').tabIndex = -1;
    }
    render();
}
