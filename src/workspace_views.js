import {decorateActionComponents} from './ui_components.js';
import {definePanel} from './panel_kit.js';
import {createReferenceDisclosure} from './workspace_disclosure.js';
import {registerWorkspaceModule, updateWorkspace, openWorkspaceModule, hostWorkspaceModule} from './workspace_layout.js';
import {publishChange} from './ui_change_signal.js';
import {applyWorldLook} from './world_look.js';
import {sayReason} from './locked_control.js';
import {livesOwnLife} from './seat_profiles.js';
import {registerWorkTarget,setStatusText} from './ui/status_line.js';
import {readWorkAttention} from './work_attention.js';
import {neighborWork} from './neighbors_ui.js';

// Only host-supplied, already visible labels enter this presentation. No new
// definition lookup, command dispatcher or gameplay timer belongs here.
export function createWorkspaceViews({read,combatKnown=()=>false}) {
    const components=decorateActionComponents(document.getElementById('location_related_div'));
    // Native bestiary/anthology lists contain earned records, including restored
    // history. Empty future magic navigation has no useful destination yet.
    const references = createReferenceDisclosure({read: () => ({
        bestiary: !!document.querySelector('#bestiary_list .bestiary_entry_div'),
        books: !!document.querySelector('#books_list .anthology_entry_div'),
        magic: !!document.querySelector('#magic_list > *'),
    })});
    const panel=document.createElement('section');panel.id='workspace_current_work';
    const heading=document.createElement('strong');heading.textContent='Current work';
    const work=document.createElement('p'),ownership=document.createElement('p');
    const jump=document.createElement('button');jump.type='button';jump.textContent='Open local controls';
    const openAttention=()=>{const attention=readWorkAttention(read());return attention?.open()===true;};
    const releaseWorkTarget=registerWorkTarget(()=>readWorkAttention(read())?.open);
    jump.onclick=()=>{if(read().waiting){openWorkspaceModule('notebook');sayReason(jump,'Opened your waiting response in the notebook.');return;}if(openAttention())return;openWorkspaceModule('local-actions');const target=document.getElementById('location_related_div');target?.scrollIntoView({block:'nearest'});const first=target?.querySelector('button:not(:disabled),[role="button"],summary');first?.focus();sayReason(jump,first?'Opened local controls. The first action there has focus.':'Opened local controls. Nothing here is ready to act on yet.');};
    panel.append(heading,work,ownership,jump);
    document.getElementById('location_related_div')?.prepend(panel);
    registerWorkspaceModule({id:'current-work',title:'Current work & saving',node:panel,home:'center',critical:true});
    // Native combat and stance views join the board while shown; retreat stays in Local actions just below.
    // The native combat owner explicitly hides this node when a fight ends.
    // That common case needs no computed style (and no forced style flush).
    const shown=node=>!!node&&node.style.display!=='none'&&getComputedStyle(node).display!=='none';
    const combat=document.getElementById('combat_div'),stance=document.getElementById('character_combat_management');
    // index.html's native inventory/combat switch owns this variable; its
    // stylesheet default is none. Read that owner before asking for style.
    const stanceShown=()=>!!stance&&(stance.style.display||document.documentElement.style.getPropertyValue('--character_combat_div_display')||'none')!=='none'&&shown(stance);
    // Discovery: the first real fight (save facts: last combat location or a landed hit), or being shown in one now.
    if(combat)definePanel({id:'combat',role:'actions',unavailableReason:()=> 'No fight right now',title:'Combat',node:combat,home:'center',after:'current-work',eligible:()=>shown(combat),discovered:()=>combatKnown()||shown(combat)});
    if(stance)definePanel({id:'stance',role:'character',unavailableReason:()=> 'Only during a fight',title:'Stance & combatants',node:stance,home:'left',after:'combat-controls',eligible:stanceShown,discovered:()=>combatKnown()||stanceShown()});
    // The composed desktop parks the native stance module. Give that same module
    // the Combat side of the left switch for a tempo fight, then return it home.
    const switcher = document.getElementById('inventory_combat_switch_selection');
    const fightBoard = document.getElementById('main_content');
    const combatTab = document.getElementById('switch_to_combat'), inventoryTab = document.getElementById('switch_to_inventory');
    const stancePage = document.createElement('div');
    stancePage.className = 'fight-page-stance-seat';
    const combatSelected = () => document.documentElement.style.getPropertyValue('--character_combat_div_display') === 'block';
    let releaseStance = null, previousTab = null;
    const showSelection = () => {
        if (!previousTab) return;
        const selected = combatSelected() ? 'combat' : 'inventory';
        if (fightBoard.dataset.tempoStance !== selected) fightBoard.dataset.tempoStance = selected;
    };
    switcher?.addEventListener('click', showSelection);
    const syncTempoStance = active => {
        if (!switcher || !stance) return;
        if (active) {
            if (!previousTab) {
                previousTab = combatSelected() ? combatTab : inventoryTab;
                switcher.append(stancePage);
                if (!document.getElementById('options_dont_autoswitch_to_combat')?.checked) combatTab.click();
            }
            releaseStance ??= hostWorkspaceModule('stance', stancePage, () => combatTab.click());
            showSelection();
        } else if (previousTab) {
            if (!shown(combat) && (previousTab === combatTab) !== combatSelected()) previousTab.click();
            previousTab = null;
            delete fightBoard.dataset.tempoStance;
            releaseStance?.();
            releaseStance = null;
            stancePage.remove();
        }
    };
    const syncFightTab = () => syncTempoStance(fightBoard?.dataset.activeFight === 'tempo' && !document.getElementById('fight_situation')?.hasAttribute('data-fight-settled'));
    const fightObserver = new MutationObserver(syncFightTab);
    if (fightBoard) fightObserver.observe(fightBoard, {attributes: true, attributeFilter: ['data-active-fight']});
    // Place prose keeps its first lines readable; the rest opens in place.
    const prose=document.getElementById('location_description_div'),more=document.createElement('button');
    more.type='button';more.className='workspace-prose-toggle';more.hidden=true;
    more.onclick=()=>{const open=prose.dataset.proseOpen!=='true';prose.dataset.proseOpen=String(open);syncProse();};
    prose?.after(more);
    // Open crafting, trade or storage views get the place block's height.
    const tasks=['crafting_window','trade_div','storage_div'].map(id=>document.getElementById(id)).filter(Boolean);
    const syncTask=()=>{const open=tasks.find(t=>t.style.display&&t.style.display!=='none'&&getComputedStyle(t).display!=='none');
        const root=document.getElementById('main_content');if(!root)return;const next=open?open.id:'';if((root.dataset.localTask||'')===next)return;
        if(next)root.dataset.localTask=next;else delete root.dataset.localTask;
        // Entering trade shows your own stock from its first row.
        if(next==='trade_div'){const shell=root.querySelector('.workspace-module[data-module="belongings"]');const dock=shell?.parentElement;if(dock?.classList.contains('workspace-dock')&&!shell.classList.contains('workspace-floating'))requestAnimationFrame(()=>{dock.scrollTop=0;});}};
    const taskObserver=new MutationObserver(syncTask);tasks.forEach(t=>taskObserver.observe(t,{attributes:true,attributeFilter:['style','class']}));syncTask();
    let proseText='';
    const syncProse=()=>{if(!prose)return;if(prose.textContent!==proseText){proseText=prose.textContent;prose.dataset.proseOpen='false';}
        // Each 250 ms tick writes only what changed, so an idle board keeps style and layout clean.
        const open=prose.dataset.proseOpen==='true',hidden=!open&&prose.scrollHeight<=prose.clientHeight+1,label=open?'Less':'More about this place';
        if(more.hidden!==hidden)more.hidden=hidden;if(more.textContent!==label)more.textContent=label;if(more.getAttribute('aria-expanded')!==String(open))more.setAttribute('aria-expanded',String(open));};
    let signature='';
    const render=()=>{
        references.render();
        syncProse();
        const view=read(),root=document.getElementById('main_content'),attention=readWorkAttention(view),helping=neighborWork();
        const activeFight=root?.dataset.activeFight || '', next=JSON.stringify([view,activeFight,attention?.text,attention?.label,helping]);
        syncFightTab();
        if(next!==signature){signature=next;
            // A life that opens on its own panel has nothing under Here to point at (G10).
            const idleText=view.inVillage||document.documentElement.dataset.ownHoldings==='on'||livesOwnLife(view.world)?'No work running.':'No work running. Pick something under Here to start.';
            work.textContent=view.work.length?view.work.join(' · '):helping||attention?.text||idleText;
            jump.textContent=view.waiting?'Open waiting response':attention?.label||'Open local controls';
            ownership.textContent=view.canWrite?'Saving available.':view.error||'Read only. Restore saving before starting work.';ownership.hidden=view.canWrite; // UIC146: the top bar reads this line and shows it; a warning also shows here
            ownership.className=view.canWrite?'':'workspace-warning';jump.hidden=!!activeFight||!view.waiting&&!view.work.length&&!attention&&view.canWrite;
            // UIX2: this panel owns the current-work presentation; readers (the bar chip) re-read it.
            panel.dataset.workCount=String(view.work.length);publishChange('work','current-work');}
        // Direction B (PS53): the status line shows the work line in every view; this panel keeps the controls (the
        // jump button, a read-only warning) and drops its own copy of the words while the line is up.
        const working=view.work.length>0||!!helping,inLine=setStatusText('work',view.work.length?view.work.join(' · '):helping||attention?.text||'No work running',{idle:!working&&!attention,title:working?'Something is under way. Select to see how it is going.':attention?.label||'Nothing is running. Pick something under Here to start.'});
        if(work.hidden!==inLine)work.hidden=inLine;
        // Generic world palettes stay deliberately independent of sealed IDs.
        const world=!view.world || view.world === 'base.frontier' ? 'native' : view.world,theme=view.away?'cool':'warm';
        if(document.documentElement.dataset.world!==world)document.documentElement.dataset.world=world;
        applyWorldLook(document.documentElement,view.world||'base.frontier'); // DSG12 family and flourish hooks
        if(root.dataset.worldTheme!==theme)root.dataset.worldTheme=theme;
        updateWorkspace();
    };
    const nativeHost=document.getElementById('location_related_div');
    const decorate=()=>{for(const control of nativeHost?.querySelectorAll('div[onclick],.location_choice_dropdown')||[]){
        control.setAttribute('role','button');control.tabIndex=0;control.dataset.nativeKeyboard='true';
        control.setAttribute('aria-disabled',String(control.classList.contains('activity_unavailable')));
        if(control.classList.contains('location_choice_dropdown'))control.setAttribute('aria-expanded',String(control.classList.contains('location_choice_dropdown_expanded')));
        for(const icon of control.querySelectorAll('.material-icons'))icon.setAttribute('aria-hidden','true');
    }};
    const onKey=event=>{const control=event.target.closest('[data-native-keyboard]');
        if(control===event.target&&['Enter',' '].includes(event.key)){event.preventDefault();if(control.getAttribute('aria-disabled')!=='true')control.click();}
    };
    nativeHost?.addEventListener('keydown',onKey);
    const observer=new MutationObserver(decorate);if(nativeHost)observer.observe(nativeHost,{childList:true,subtree:true,attributes:true,attributeFilter:['onclick','class']});decorate();
    render();const timer=setInterval(render,250);return {render,destroy(){releaseWorkTarget();clearInterval(timer);fightObserver.disconnect();syncTempoStance(false);switcher?.removeEventListener('click',showSelection);components.destroy();references.destroy();observer.disconnect();nativeHost?.removeEventListener('keydown',onKey);panel.remove();more.remove();taskObserver.disconnect();}};
}

export function createEquipmentComparison({read}) {
    const panel=document.createElement('details');panel.id='workspace_equipment_comparison';const title=document.createElement('summary');title.textContent='Equipment comparison';panel.append(title);
    const note=document.createElement('p');const noteText=note.textContent='Compare equipment you hold or wear. Values describe each item, before your body, skills and situational effects. No equipment changes here.';
    const choices=document.createElement('div'),table=document.createElement('table');table.setAttribute('aria-label','Held equipment comparison');
    const selects=[0,1].map(i=>{const label=document.createElement('label');label.textContent=i?'Compare with ':'Compare item ';const select=document.createElement('select');select.setAttribute('aria-label',i?'Second equipment item':'First equipment item');label.append(select);choices.append(label);select.onchange=()=>render(true);return select;});
    panel.append(note,choices,table);document.getElementById('character_div')?.append(panel);
    // UR82: hidden until the life holds or wears equipment; with one piece it says how to get the second.
    registerWorkspaceModule({id:'equipment-comparison',title:'Equipment comparison',node:panel,home:'left',discovered:()=>{try{return read().length>0;}catch{return false;}},unavailableReason:()=>'Hold or wear a piece of equipment to compare it.'});
    let last='';
    function render(force=false){
        const rows=read(),signature=JSON.stringify(rows);if(!force&&last===signature)return;
        if(last!==signature){const previous=selects.map(s=>s.value);for(const [i,select]of selects.entries()){
            select.replaceChildren(...rows.map(row=>{const o=document.createElement('option');o.value=row.id;o.textContent=row.label;return o;}));
            select.value=rows.some(r=>r.id===previous[i])?previous[i]:rows[Math.min(i,rows.length-1)]?.id||'';
        }last=signature;}
        note.textContent=rows.length>1?noteText:'Hold or wear a second piece of equipment, then pick two here to compare them.';
        const chosen=selects.map(s=>rows.find(r=>r.id===s.value));
        const makeRow=(label,values,header=false)=>{const tr=document.createElement('tr');for(const text of [label,...values]){const c=document.createElement(header?'th':'td');c.textContent=String(text??'None');tr.append(c);}return tr;};
        const keys=[...new Set(chosen.flatMap(r=>Object.keys(r?.stats||{})))];
        table.replaceChildren(makeRow('Item',chosen.map(r=>r?.label),true),makeRow('Slot',chosen.map(r=>r?.slot)),...keys.map(k=>makeRow(k,chosen.map(r=>r?.stats[k]??'No bonus'))));
    }
    render();const timer=setInterval(render,1000);return {render,destroy(){clearInterval(timer);panel.remove();}};
}
