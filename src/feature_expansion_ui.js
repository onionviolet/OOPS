// Read-only projection. The sole host builds quotes and commits through the
// existing durable publisher; this panel owns only focus and transient notices.
import {isFeatureBattleSchema} from './feature_expansion_battle.js';
import {observerView} from './observer_view.js';
import {createActionLegibilityList} from './action_legibility_ui.js';
import {rendered,shownOrDeferred} from './panel_reveal.js';
import {renderMethodEditor} from './method_editor.js';
import {bindMethod} from './method_program.js';
import {registerWayOut} from './nearby_context_view.js';
import {createHarborDesk,harborWays} from './ui/tidemark.js';
import {createDryingShelf} from './ui/drying_shelf.js';
import {registerWorkTarget} from './ui/status_line.js';
const node = (tag, text = '', className = '') => {
    const n = document.createElement(tag); n.textContent = text; n.className = className; return n;
};
const textOf = v => typeof v === 'string' ? v : v?.known === false ? '' : v?.text || v?.reason || '';
const reasonsOf = values => (values || []).map(textOf).filter(Boolean).join(' ');

import {createBookCraftControls} from './ui/book_craft_controls.js';

export function createFeatureExpansionPanel({read, command, present, openNotebook}) {
    const element = node('details', '', 'expedition_panel'); element.id = 'feature_expansion_panel';
    const summary = node('summary', 'Tools, practice & local lives'); summary.tabIndex = 0;
    const status = node('p', '', 'expedition_notice'); status.setAttribute('role', 'status');
    const sections = node('div'), rows = new Map();
    const battle=node('section'),attackers=node('div'),defenders=node('div');
    attackers.id='feature_battle_attackers';defenders.id='feature_battle_defenders';
    battle.append(attackers,defenders);element.append(summary, status, sections,battle);
    let notice = '';
    const focus = () => {element.open = true; summary.focus();};
    const safeRemove = n => {if(n.contains(document.activeElement)) focus(); n.remove();};
    const run = (action,local) => {
        try {
            const request=typeof action === 'function' ? action() : action;
            command(request);
            notice=local?'':'Progress saved.';
        }
        catch(error) {notice = error?.message || String(error);}
        render();
        if(notice&&local)status.scrollIntoView({block:'nearest'});
    };
    function choose(entry,id){
        const current=entry.currentActions.get(id);
        if(!current?.eligible)return;
        run(current.command,true);
        if(document.activeElement===entry.heading)entry.heading.scrollIntoView({block:'start'});
    }
    function rowFor(section, action) {
        const row = node('section', '', 'expedition_card'), button = node('button'), description = node('p');
        const terms = node('p', '', 'expedition_preview'), reasons = node('p', '', 'expedition_requirements');
        button.type = 'button';
        const entry = {row, button, description, terms, reasons, action};
        button.addEventListener('click', () => run(() => ({...entry.action.command, sequence: entry.action.command.sequence ?? read().state.sequence})));
        row.append(button, description, terms, reasons); section.actions.append(row); return entry;
    }
    function render(requested=false) {
        // In an unrendered container nothing shows; compute when it is revealed.
        if(requested!==true&&!shownOrDeferred(render, () => rendered(element.parentElement))) return;
        const snapshot = read(), view = present(snapshot), enabled = snapshot.canWrite && !snapshot.error;
        const {actorId}=observerView(snapshot.state);
        const schema=snapshot.state.simulation?.sessions?.[actorId]?.nativeBattle?.schema;
        battle.hidden=schema===6||!isFeatureBattleSchema(schema);
        if(!view.visible && !element.hidden && element.contains(document.activeElement)) focus();
        element.hidden = !view.visible;
        status.textContent = snapshot.error || snapshot.notice || notice; status.hidden = !status.textContent;
        const shown = new Set();
        for(const section of view.sections || []) {
            shown.add(section.id);
            let entry = rows.get(section.id);
            if(!entry) {
                const card = node('details', '', 'notebook_preparation'), heading = node('summary'), intro = node('p');
                const work = node('p', '', 'expedition_preview'), actions = node('div'), records = node('ul', '', 'expedition_history');
                const method = node('section');
                card.append(heading, intro, work, method, actions, records); sections.append(card);
                entry = {card, heading, intro, work, method, steps: [], actions, records, actionRows: new Map(), recordRows: new Map()}; rows.set(section.id, entry);
                entry.currentActions = new Map();
                entry.legibility = createActionLegibilityList({parent:actions,idPrefix:`feature-${section.id}`,focusFallback:summary,
                    onAction:row=>{
                        const action=entry.currentActions.get(row.id);if(!action)throw new Error('This offer changed. Review it again.');
                        // Re-render after a failed command too, so a paused save shows its
                        // reload instruction instead of a generic "try again".
                        try {command({...action.command,sequence:action.command.sequence ?? read().state.sequence});} finally {render();}
                    }});
            }
            entry.currentActions=new Map((section.actions||[]).map(a=>[a.id,{...a,command:{...a.command,sequence:a.command.sequence??snapshot.state.sequence}}]));
            if(section.trip){
                if(!entry.harbor){
                    entry.tripTitle=node('span');
                    entry.tripTitle.dataset.groupOwnStatus='';
                    entry.heading.append(entry.tripTitle);
                    entry.harbor=createHarborDesk(entry.heading,id=>choose(entry,id),visitShelf);
                    entry.card.dataset.tidemark='';
                    entry.card.append(entry.harbor.element);
                    entry.intro.hidden=entry.work.hidden=entry.method.hidden=entry.actions.hidden=entry.records.hidden=true;
                }
                const title=section.trip.inside?'Tidemark':section.trip.chart?'Tidemark passage':'The terraced harbor chart';
                if(entry.tripTitle.textContent!==title)entry.tripTitle.textContent=title;
                entry.harbor.update(section.trip,section.actions,enabled,section.records);
                continue;
            }
            if(section.shelf&&!entry.shelf){
                const title=node('span','Eda’s drying shelf');
                title.dataset.groupOwnStatus='';
                entry.heading.replaceChildren(title);
                entry.shelf=createDryingShelf(entry.heading,id=>choose(entry,id));
                entry.card.dataset.fitting='';
                entry.full=node('details');
                entry.full.dataset.fittingList='';
                entry.full.append(node('summary','All fitting tools, materials & records'),entry.intro,entry.work,entry.method,entry.actions,entry.records);
                entry.full.ontoggle=()=>{if(entry.full.open)render();};
                entry.card.append(entry.shelf.element,entry.full);
            }
            if(section.shelf){
                entry.shelf.update(section.shelf,section.actions,enabled);
                if(!entry.full.open)continue;
            }else{
                if(entry.shelf){
                    entry.card.append(entry.intro,entry.work,entry.method,entry.actions,entry.records);
                    entry.full.ontoggle=null;
                    safeRemove(entry.shelf.element);
                    safeRemove(entry.full);
                    entry.shelf=entry.full=null;
                    delete entry.card.dataset.fitting;
                }
                entry.heading.textContent=section.label;
            }
            entry.intro.textContent = section.description || ''; entry.intro.hidden = !entry.intro.textContent;
            entry.work.textContent = section.work || ''; entry.work.hidden = !entry.work.textContent;
            if(section.craft&&!entry.craft) {
                entry.craft=createBookCraftControls(request=>{
                    command({...request,type:'book_mol_craft'});
                    render();
                    return {pending:true};
                });
                entry.card.insertBefore(entry.craft.element,entry.actions);
            }
            entry.craft?.render(section.craft,enabled);
            const editor = section.methodEditor;
            entry.method.hidden = !editor;
            const editorKey = editor && JSON.stringify([editor, entry.steps, enabled]);
            if(editor && entry.editorKey !== editorKey) {
                entry.editorKey = editorKey;
                const controls = renderMethodEditor({element: node, operations: editor.operations, steps: entry.steps, limit: editor.limit,
                    change: steps => {entry.steps = steps; render();}});
                const apply = node('button', 'Set your composed formula');
                apply.type = 'button';
                const feedback = node('p');
                try {bindMethod(entry.steps, editor.operations, editor);}
                catch(error) {feedback.textContent = error.message;}
                apply.disabled = !enabled || !!feedback.textContent;
                apply.onclick = () => run({...editor.command, steps: entry.steps, sequence: read().state.sequence});
                entry.method.replaceChildren(node('h3', 'Compose a light formula'), controls, feedback, apply);
            }
            const actionsShown = new Set();
            entry.legibility.render({actions:(section.actions||[]).map(a=>a.legibility).filter(Boolean),enabled,notice:snapshot.error||''});
            for(const action of section.actions || []) {
                if(action.legibility) continue;
                actionsShown.add(action.id);
                let row = entry.actionRows.get(action.id);
                if(!row) {row = rowFor(entry, action); entry.actionRows.set(action.id, row);}
                row.action = entry.currentActions.get(action.id); row.button.textContent = action.label;
                row.button.disabled = !enabled || !action.eligible;
                row.description.textContent = action.description || ''; row.description.hidden = !row.description.textContent;
                row.terms.textContent = action.terms || ''; row.terms.hidden = !row.terms.textContent;
                row.reasons.textContent = snapshot.error || reasonsOf(action.reasons) || (!enabled ? 'Saving is currently unavailable.' : '');
                row.reasons.hidden = !row.reasons.textContent;
            }
            for(const [id, row] of entry.actionRows) if(!actionsShown.has(id)) {safeRemove(row.row); entry.actionRows.delete(id);}
            const recordsShown = new Set();
            for(const record of section.records || []) {
                recordsShown.add(record.id);
                let row = entry.recordRows.get(record.id);
                if(!row) {row = node('li'); entry.records.append(row); entry.recordRows.set(record.id, row);}
                row.textContent = record.text; 
            }
            for(const [id, row] of entry.recordRows) if(!recordsShown.has(id)) {safeRemove(row); entry.recordRows.delete(id);}
            entry.records.hidden = !recordsShown.size;
        }
        for(const [id, entry] of rows) if(!shown.has(id)) {entry.legibility.destroy();safeRemove(entry.card); rows.delete(id);}
    }
    document.getElementById('location_actions_div')?.append(element);
    function showPage(id){
        // On the first greeting the Here tab can still be waiting for its
        // first visible frame. Build this requested page before selecting it.
        render(true);
        const entry=rows.get(id);
        if(!entry?.harbor&&!entry?.shelf)return false;
        if(!openNotebook?.())return false;
        const tab=document.getElementById('notebook_tab_here');
        if(tab && tab.getAttribute('aria-selected')!=='true')tab.click();
        element.open=true;
        const other=rows.get(id==='destination'?'objects':'destination');
        if(other)other.card.open=false;
        entry.card.open=true;
        entry.heading.focus({preventScroll:true});
        entry.card.scrollIntoView({block:'start'});
        return true;
    }
    function visitTidemark(){return showPage('destination');}
    function visitShelf(){return showPage('objects');}
    registerWayOut({id:'tidemark',rows:frame=>harborWays(frame,visitTidemark)});
    registerWorkTarget(()=>{
        const {state}=read(), {actorId}=observerView(state);
        const job=state.simulation?.jobs?.find(j=>j.actorId===actorId);
        if(job?.commandId.startsWith('tidemark.'))return visitTidemark;
        if(job?.commandId.startsWith('feature_objects.'))return visitShelf;
        return null;
    });
    render(); return {element, panel:element, render, focus, visitTidemark};
}
