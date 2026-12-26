import {keyFor} from './keybinds.js';
import {openKeybindPanel} from './ui/keybind_panel.js';
import {definePanel} from './panel_kit.js';
import {openMixtureCounter} from './mixture_ui.js';
import {knownWorkspaceModules,expandWorkspaceModule} from './workspace_layout.js';
import {listable,movedNotices} from './panel_folds.js';
import {PANEL_GROUPS} from './panel_directory.js';
// A disabled row keeps the module's own reason, cut to a short clause so the list stays one line each.
const shortReason=reason=>{const text=String(reason||'').replace(/\.$/,'');return !text||/^(Return to the relevant place|This panel has no content here|Not available at this place|Unavailable)/.test(text)?'not here':text.length>44?text.slice(0,41).trimEnd()+'…':text;};
import {centerModes} from './center_modes.js';
import {decorateInventoryList,summarizeGroups} from './ui_components.js';
import {mountGameBar} from './game_bar.js';
import {mountReadyHub} from './ui/ready_hub.js';
import {mountInspector} from './ui/inspector.js';
import {mountNextSteps} from './ui/next_steps.js';
import {mountPinnedBand} from './ui/pinned_band.js';import {mountVerbMarks} from './ui/verb_marks.js';import {mountBoxTabs} from './ui/box_tabs.js';import {mountVariant} from './ui/variant.js';
import {installReadySources} from './ready_sources.js';
import {routeTable,LAYOUT_SPEC} from './layout_spec.js';
import {changeSignal,subscribeChange,publishChange} from './ui_change_signal.js';
import {registerChangeProbes} from './ui_change_probes.js';
import {shortcutGroups} from './shortcut_registry.js';
import {mountUiExtras} from './ui_extras.js';
import {configureUiPorts} from './ui_ports.js';
import {pollBadges,badgeCount,markSeen,paintBadge} from './change_badges.js';
import {controlForRoute,livesOwnLife} from './seat_profiles.js';
import {observerView} from './observer_view.js';
import {readPort} from './ui_ports.js';
import {setLocked,lockReason,sayReason,craftingLockWords} from './locked_control.js';
import {global_flags} from './runtime_state.js';

// UIL1 (UIM2): the routes come from the layout spec's route table; this module owns how each opens.
const routes=routeTable();
const routeShortcut = route => 'Alt+' + keyFor(route.id).toUpperCase();
// Routes that are center views rather than workspace panels show whether or not a panel is known.
const views=new Set(routes.filter(r=>r.open&&r.open!=='in-place').map(r=>r.target));
export function mountWorkspaceNavigation({notice,ports}={}) {
    configureUiPorts(ports);
    const nav=document.createElement('nav');nav.id='workspace_navigation';nav.setAttribute('aria-label','Game panels');
    const buttons=new Map(),arrivals=new Set();
    function go(route) {
        const {target:id,tab}=route;
        // UIV1: a locked route answers in words instead of staying silent (native disabled cannot be clicked or focused).
        const own=buttons.get(route),why=lockReason(own);if(why){sayReason(own,why);return;}
        arrivals.delete(id);markSeen(route.id);
        for(const[known,b]of buttons)if(known.target===id)delete b.dataset.newHome;
        if(route.open==='here'){centerModes().showHere();return;}
        if(route.open==='crafting'){window.openCraftingWindow();return;}
        if(route.open==='mixing'){openMixtureCounter();return;}
        if(route.open==='control'){document.getElementById(route.select)?.click();return;}
        // R13: Inventory already has a visible home in the parity layout. Go there instead of
        // pulling the list into the center and leaving its own panel blank; Expand still opens it large.
        if(route.open==='in-place'&&document.getElementById('main_content')?.dataset.parity==='r3'){
            const inventoryList=document.querySelector('#inventory_content_div');
            if(inventoryList?.checkVisibility()&&!inventoryList.closest('#center_mode_content')){
                const region=inventoryList.closest('.parity-region');// R21: the search may live in the Inventory control box; then the box takes focus.
                (region?.querySelector('.ui-list-tools input, [data-control-box="inventory"] > .control-box-button')||inventoryList).focus({preventScroll:true});region?.scrollIntoView({block:'nearest'});return;}
        }
        if(expandWorkspaceModule(id,{title:tab?'Journal':route.label})){if(tab)document.getElementById(tab)?.click();else if(route.select)document.getElementById(route.select)?.click();}
    }
    for(const route of routes){const {label,target:id}=route,b=document.createElement('button');b.type='button';b.textContent=label;
        b.dataset.panelPath=id;if(route.tab)b.dataset.panelTab=route.tab;b.dataset.routeId=route.id;b.title=`${label} · ${routeShortcut(route)}`;b.setAttribute('aria-keyshortcuts',routeShortcut(route));b.onclick=()=>{delete b.dataset.newHome;go(route);};nav.append(b);buttons.set(route,b);}
    const more=document.createElement('select');more.setAttribute('aria-label','Other known panels');
    // G7: a row in a life's own holdings opens the panel that holds what the life can do with it.
    document.addEventListener('own-holdings-open',()=>expandWorkspaceModule('beginning'));
    // G7: a life that holds its own things and has nothing to do under Here opens on its own panel (LAYOUT_SPEC.lifeHome),
    // once per arrival at a place, so Back still returns to Here and stays there. A default; set lifeHome to '' to turn it off.
    let lifeHomeShownFor='';
    const hereIsEmpty=()=>{const host=document.getElementById('location_actions_div');return !host||![...host.children].some(el=>!el.hidden&&el.style?.display!=='none'&&!el.classList?.contains('none_display')&&(el.getClientRects?el.getClientRects().length>0:true)&&(el.textContent||'').trim());};
    const lifeHomeTimer=setInterval(()=>{if(!nav.isConnected){clearInterval(lifeHomeTimer);return;}
        const target=LAYOUT_SPEC.lifeHome;if(!target||document.documentElement.dataset.startScreen!=='closed')return;
        const world=readPort('expansion')?.actors?.player?.worldId,key=`${world}:${document.getElementById('location_name_span')?.textContent||''}`;
        if(!livesOwnLife(world)){lifeHomeShownFor='';return;}
        if(key===lifeHomeShownFor||centerModes().mode!=='local')return;
        lifeHomeShownFor=key;if(hereIsEmpty()&&knownWorkspaceModules().some(m=>m.id===target&&m.eligible))expandWorkspaceModule(target);},800);
    // UIC164: an entry whose panel is only a launcher or a tab chooser opens what its top-bar route opens.
    const routeFor=id=>routes.find(route=>route.target===id&&(route.select||route.tab));
    more.onchange=()=>{const id=more.value;if(id){arrivals.delete(id);const route=routeFor(id),button=route&&buttons.get(route);if(button&&(!button.hidden||button.dataset.quiet)&&button.getAttribute('aria-disabled')!=='true'&&!button.disabled)button.click();else expandWorkspaceModule(id);}more.value='';};nav.append(more);
    const help=document.createElement('button');help.type='button';help.textContent='?';help.title='Keyboard shortcuts · ?';nav.append(help);const extras=mountUiExtras({nav,openPanel:expandWorkspaceModule});
    const sheet=document.createElement('dialog');sheet.id='workspace_shortcuts';const title=document.createElement('h2');title.textContent='Panel shortcuts';
    const list=document.createElement('div'),close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>sheet.close();const edit=document.createElement('button');edit.type='button';edit.textContent='Change keybinds';
    edit.onclick=()=>{sheet.close();openKeybindPanel();};sheet.append(title,edit,list,close);nav.append(sheet);
    const showHelp=()=>{list.replaceChildren();for(const [route,b]of buttons)if(!b.hidden){const p=document.createElement('p');p.textContent=route.label+' · '+routeShortcut(route);list.append(p);}const p=document.createElement('p');p.textContent='Esc: return to the named previous view. F6 / Shift+F6: cycle visible panels.';list.append(p);for(const {scope,items}of shortcutGroups()){const h=document.createElement('h3');h.textContent=scope;list.append(h);for(const item of items){const line=document.createElement('p');line.textContent=`${item.label} · ${item.keys}`;list.append(line);}}
        // UIC179: a side sheet, not a box over the centre, so a key can be tried while its line is on screen.
        if(sheet.open){sheet.close();return;}sheet.show();sheet.scrollTop=0;};
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheet.open){sheet.close();e.stopPropagation();e.preventDefault();}},true);help.onclick=showHelp;
    const paneNav=document.createElement('nav');paneNav.id='workspace_pane_navigation';paneNav.setAttribute('aria-label','Center views');
    const paneButtons=new Map();for(const route of routes.filter(r=>r.pane).sort((x,y)=>x.pane-y.pane)){const b=document.createElement('button');b.type='button';b.textContent=route.label;b.dataset.panelPath=route.target;b.onclick=()=>go(route);paneNav.append(b);paneButtons.set(route,b);}
    const paneHelp=document.createElement('button');paneHelp.type='button';paneHelp.textContent='Keys';paneHelp.title='Keyboard shortcuts, the command palette and the row menu';paneHelp.onclick=showHelp;paneNav.append(paneHelp);
    const root=document.getElementById('main_content');definePanel({id:'pane-navigation',title:'Center views',role:'actions',node:paneNav,home:root,defaultDock:'center',after:'local-actions',eligible:()=>root.dataset.parity==='r3',discovered:()=>root.dataset.parity==='r3'});
    document.getElementById('main_content').before(nav);
    // R21 (MB2): in the parity shell the navigation joins the one bar with save and menu.
    const gameBar=mountGameBar({nav});gameBar?.bar?.querySelector('.game-bar-right')?.prepend(extras.findButton);installReadySources();mountReadyHub();mountInspector();mountNextSteps();mountPinnedBand();mountVerbMarks();mountBoxTabs();mountVariant(); // direction D (PS57): Here's ready-now hub, fed by each feature's ready rows
    const resize=new ResizeObserver(()=>document.documentElement.style.setProperty('--workspace-nav-height',nav.offsetHeight+'px'));resize.observe(nav);
    let last='',notified=false,lastRefresh=0,held=false;
    // UIX4 / UR52: a route appearing or leaving moves the buttons after it and refolds the bar, so
    // that waits while the pointer or focus is on the bar or its More list. Counts, dots, titles and
    // disabled state still update at once; none of them moves a button.
    const interacting=()=>[nav.closest('#game_bar')||nav,document.getElementById('control_box_game-bar-more')].some(n=>n&&(n.matches(':hover')||!!n.querySelector(':focus-visible')));
    const lists=[decorateInventoryList(),
        decorateInventoryList({id:'skill_list',label:'skill',rowSelector:'.skill_div',nameSelector:'.skill_bar_name',emptyText:'Practice an activity to discover its skills.'}),
        decorateInventoryList({id:'bestiary_list',label:'bestiary entry',rowSelector:':scope > *',nameSelector:'.bestiary_entry_name',emptyText:'Meet enemies to record what you learn.'}),
        decorateInventoryList({id:'books_list',label:'read book',rowSelector:':scope > *',nameSelector:'.book_name',emptyText:'Finish reading a book to record it here.'})];
    const refresh=()=>{
        lastRefresh=performance.now();const hold=interacting();held=false;
        for(const list of lists)list.refresh();for(const id of ['location_actions_div','projects_drawer'])summarizeGroups(document.getElementById(id));for(const panel of document.querySelectorAll('#main_content .workspace-module:not([hidden]) .workspace-module-body'))summarizeGroups(panel,{actions:false,skip:'#location_actions_div, #projects_drawer'});
        if(!notified&&document.getElementById('main_content').dataset.workspaceComposition==='proto23'){notified=true;if(document.getElementById('main_content').dataset.parity!=='r3')notice?.('Workspace now groups You above Inventory. Character details and known records remain in the named navigation.','preparation');const stats=[...buttons].find(([route])=>route.target==='preparation')?.[1];if(stats)stats.dataset.newHome='true';}
        const known=knownWorkspaceModules(),ids=new Set(known.map(m=>m.id));
        const observer=observerView(readPort('expansion'));
        for(const [route,b]of buttons){const {target:id,tab}=route;
            let hidden=!views.has(id)&&!ids.has(id);
            if(tab){const control=document.getElementById(tab);hidden=!control||control.hidden||control.dataset.referenceKnown==='false';
                // A Journal tab whose panel is not eligible yet opened an empty 0x0 view; it appears once the panel is reachable.
                if(!ids.has(id)||known.some(m=>m.id===id&&!m.eligible))hidden=true;}
            // A panel stays off the bar until it first matters, unless it is the one open.
            const controlId=controlForRoute(route.id);
            if(controlId&&!observer.sees({control:controlId}))hidden=true;
            // Off the bar is not shut: All panels and the panel's key still open a quiet one.
            const quiet=!hidden&&!tab&&known.find(m=>m.id===id)?.matters===false&&centerModes().mode!==`workspace:${id}`;
            if(quiet){hidden=true;b.dataset.quiet='true';}else delete b.dataset.quiet;
            if(b.hidden!==hidden){if(hold)held=true;else b.hidden=hidden;}
            // Compute disabled and title once, then write only a change: writing the module's value and
            // then the crafting or mixing override flip-flopped them every refresh (2026-10-29 freeze).
            const module=known.find(m=>m.id===id);let disabled=!!module&&!module.eligible,why=disabled?module.reason||`${route.label} is not available here yet.`:'',title=`${route.label} · ${routeShortcut(route)}${disabled?' · '+module.reason:''}`;
            if(arrivals.has(id))b.dataset.newHome='true';
            if(route.open==='crafting'){disabled=!document.querySelector('.choice_craft')&&!readPort('recipesReadable');why=disabled?craftingLockWords(global_flags.is_crafting_unlocked||(document.documentElement.dataset.world||'native')!=='native',!!document.getElementById('action_end_div')&&!readPort('working')):'';title=`Crafting · ${routeShortcut(route)}${why?' · '+why:''}`;}
            if(route.open==='mixing'){const launch=document.getElementById('village_mixing_open');disabled=!launch||launch.hidden;
                why=disabled?((document.documentElement.dataset.world||'native')==='native'?'Return to Village and finish your conversation.':'No mixing bench here.'):'';
                title=`Mixing · ${routeShortcut(route)}${why?' · '+why:''}`;}
            if(b.getAttribute('aria-keyshortcuts')!==routeShortcut(route))b.setAttribute('aria-keyshortcuts',routeShortcut(route));
            setLocked(b,disabled?why:'');if(b.title!==title)b.title=title;
            b.setAttribute('aria-current',centerModes().mode===(route.open==='control'?id:`workspace:${id}`)?'page':'false');
        }
        pollBadges();for(const [route,b]of buttons)paintBadge(b,badgeCount(route.id),route.label);
        // PS61, PS65: a life that keeps its own world does not run the Village's benches; while one is locked there its tab
        // would only open onto "No crafting station", so it steps aside. The life's own making sits in its life panel and Ready now.
        const ownWorld=livesOwnLife(document.documentElement.dataset.world||'');
        for(const [route,b]of paneButtons){const original=buttons.get(route);b.hidden=original.hidden||!observer.sees({control:'menu.pane-selector'})||(ownWorld&&['crafting','mixing'].includes(route.open)&&!!lockReason(original));setLocked(b,lockReason(original));b.title=original.title;const mode=centerModes().mode;b.setAttribute('aria-current',route.open==='here'&&mode==='local'||route.open==='crafting'&&mode==='crafting'?'page':original.getAttribute('aria-current'));if(arrivals.has(route.target))b.dataset.newHome='true';else delete b.dataset.newHome;}
        const next=JSON.stringify([known,[...arrivals],known.map(m=>badgeCount(m.id))]);if(next!==last){last=next;more.replaceChildren();const first=document.createElement('option');first.value='';first.textContent=arrivals.size?'All panels… •':'All panels…';more.append(first);
            // COV6: five groups in player words; a greyed row says why (UIV1) instead of sitting there silent.
            const groups=new Map(PANEL_GROUPS.map(g=>[g,document.createElement('optgroup')]));groups.forEach((g,name)=>{g.label=name;});
            for(const m of known){if(['pane-navigation','shell-log-tools'].includes(m.id)||LAYOUT_SPEC.listing.never.includes(m.id)||(LAYOUT_SPEC.listing.whenFound.includes(m.id)&&!m.found)||(controlForRoute(m.id)&&!observer.sees({control:controlForRoute(m.id)})))continue;const option=document.createElement('option');option.value=m.id;const why=m.eligible?'':shortReason(m.reason);option.textContent=m.title+(arrivals.has(m.id)?' •':'')+(badgeCount(m.id)?` (${badgeCount(m.id)} new)`:'')+(why?` · ${why}`:'');option.title=m.eligible?'':m.reason;option.disabled=!m.eligible;(groups.get(m.group)||groups.get('World')).append(option);}
            groups.forEach(g=>{if(g.children.length)more.append(g);});}
            // COV5/COV12: a folded panel is listed once, under its owner (src/panel_folds.js).
            for(const option of [...more.querySelectorAll('option')])if(!listable(option.value))option.remove();for(const group of [...more.querySelectorAll('optgroup')])if(!group.children.length)group.remove();
    };
    // COV5/COV12, UR13: the first load that finds an old panel id in a saved layout says where it went and dots the owner.
    const announce=setInterval(()=>{if(!nav.isConnected){clearInterval(announce);return;}if(document.documentElement.dataset.startScreen!=='closed')return;clearInterval(announce);
        const known=knownWorkspaceModules();for(const move of movedNotices({titleOf:id=>known.find(m=>m.id===id)?.title||id})){arrivals.add(move.into);notice?.(move.text,move.into);}refresh();},700);
    // A panel that turns up gets a dot on its tab. A line in Reports for each one told the player nothing.
    document.addEventListener('workspace-panel-arrival',event=>{
        const {id}=event.detail||{};
        if(id==='pane-navigation')return;
        const known=knownWorkspaceModules().find(m=>m.id===id);
        if(!known)return;
        arrivals.add(id);
        publishChange('knowledge','panel-arrival');
    });
    // A held route change lands once the pointer leaves the bar or focus moves off it.
    const release=()=>{if(held)queueMicrotask(()=>{if(held&&!interacting())refresh();});};
    document.addEventListener('pointerout',release);document.addEventListener('focusout',release);
    document.addEventListener('keydown',event=>{
        if(event.defaultPrevented)return;
        const editing=event.target.closest('input,textarea,select,[contenteditable="true"]');
        if(event.key==='?'&&!editing){event.preventDefault();showHelp();return;}
        if(editing||!event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.repeat)return;
        const key=/^[a-z]$/i.test(event.key)?event.key.toLowerCase():/^Key[A-Z]$/.test(event.code)?event.code[3].toLowerCase():'';
        const entry=[...buttons].find(([route,b])=>keyFor(route.id)===key&&(!b.hidden||b.dataset.quiet)&&!lockReason(b));
        if(entry){event.preventDefault();go(entry[0]);}
    });
    // UIL2 (UIX2): route state is a change reader. The spec gives the navigation no `reads` yet, so
    // its topics are pending. Inputs with no publisher yet (discovery of panels and Journal tabs,
    // the center mode after Esc, list decoration) keep the 500 ms poll as a fallback, skipped when
    // a change already refreshed it since the last poll, so it stays at the old 2/s while changes arrive at most that often.
    registerChangeProbes();
    const stop=subscribeChange({id:'workspace-navigation',surface:'pane-navigation',pending:['place','work','combat','knowledge','inventory'],refresh});
    let lastPoll=0;refresh();const timer=setInterval(()=>{const skip=lastRefresh>lastPoll;lastPoll=performance.now();if(skip)return;changeSignal.countPoll('workspace-navigation');refresh();},500);
    return {destroy:()=>{clearInterval(timer);stop();extras.destroy();document.removeEventListener('pointerout',release);document.removeEventListener('focusout',release);}};
}
