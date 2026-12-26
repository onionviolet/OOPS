import {settleReveals} from './panel_reveal.js';
// The active structured life supplies its observer-safe place label. Native
// location_name_span remains the fallback for ordinary lives and Village.
export function createCenterReturnLabel(write, nativePlace) {
    let place = '', mode = 'local', namedDestination = '';
    const sync = () => {
        const label = namedDestination || place || nativePlace() || 'Local actions';
        write(`← Back to ${label}${mode === 'reading' ? ' · Stop reading' : mode === 'sleep' ? ' · Wake up' : ''}`);
    };
    return {
        refresh:sync,
        draw(nextMode, destinationLabel) {
            mode = nextMode;
            namedDestination = destinationLabel || '';
            sync();
        },
        setPlace(nextPlace) {
            const next = typeof nextPlace === 'string' ? nextPlace.trim() : '';
            if (next === place) return;
            place = next;
            sync();
        }
    };
}
const returnLabel = createCenterReturnLabel(label => {
    if (typeof document === 'undefined') return;
    const back = document.getElementById('center_mode_back');
    if (!back) return;
    back.textContent = label;
    back.setAttribute('aria-label', label);
}, () => typeof document === 'undefined' ? '' : document.getElementById('location_name_span')?.textContent.trim());
export const setStructuredCenterPlace = place => returnLabel.setPlace(place);
export const refreshCenterReturnLabel = returnLabel.refresh;

// Ephemeral navigation only. Native commands still own stopping work and trade.
export function createCenterModes(paint) {
    const stack = [];
    const draw = (direction='open') => paint(stack.at(-1)?.mode || 'local', stack.length, stack.at(-2)?.mode || 'local', direction, stack.at(-1)?.backName);
    return {
        // backName: what Back returns to when that is inside this same view, such as a talk from one of its topics.
        open(mode, stop, backName) {
            if (stack.at(-1)?.mode === mode) { Object.assign(stack.at(-1), {stop, backName}); draw(); return; }
            stack.push({mode, stop, backName}); draw();
        },
        close(mode) {
            const at = stack.findLastIndex(entry => entry.mode === mode);
            if (at >= 0) stack.splice(at,1); draw('back');
        },
        local() {
            // A native return/completion retires native screens, including those
            // underneath an inspection, without erasing borrowed reference views.
            // Recipes opened over work stay open when that work ends: the reader did not ask to leave.
            const reading=stack.filter((entry,i)=>entry.mode==='crafting'&&['activity','action'].includes(stack[i-1]?.mode));
            for(let i=stack.length-1;i>=0;i--)if(stack[i].mode!=='mixing'&&!stack[i].mode.startsWith('workspace:')&&!reading.includes(stack[i]))stack.splice(i,1);
            draw('back');
        },
        back() {
            const entry = stack.pop();
            if (!entry) return false;
            try { if(!stack.some(earlier=>earlier.mode===entry.mode))entry.stop?.(); } catch (error) { stack.push(entry); draw(); throw error; }
            draw('back'); return true;
        },
        get mode() { return stack.at(-1)?.mode || 'local'; },
        refresh() { draw('refresh'); },
    };
}

let owner;
export function centerModes() {
    if (owner) return owner;
    const actions = document.getElementById('location_actions_div');
    const nav = document.createElement('div'); nav.id = 'center_mode_navigation';
    const back = document.createElement('button'); back.id = 'center_mode_back'; back.type = 'button';
    back.textContent = '← Back to Village'; back.addEventListener('click', () => owner.back());
    nav.append(back);
    const host = actions.parentElement;
    const content = document.createElement('div'); content.id = 'center_mode_content';
    actions.before(content);
    for (const id of ['making_in_actions','location_actions_div','trade_div','storage_div','crafting_window']) {
        const node = document.getElementById(id); if (node) content.append(node);
    }
    host.append(nav);
    const views=new Map(),positions=new Map(),returnFocus=new Map();let activeMode='local',releasedMode=null;
    // A section opened at the sticky heading can move hundreds of pixels when
    // text is resized in another panel. Only follow a section that was aligned
    // there. Scrolling into the body of the work keeps the ordinary position.
    const startLine=()=>content.getBoundingClientRect().top+parseFloat(getComputedStyle(content).scrollPaddingTop);
    const remember=mode=>{
        const root=views.get(mode)?.node||content;
        const groups=[...root.querySelectorAll('details')].map(n=>[n,n.open]);
        let anchor;
        if(root!==content&&content.scrollTop>0){
            const start=startLine();
            const pinned=groups.find(([n,open])=>open&&Math.abs(n.getBoundingClientRect().top-start)<=1);
            if(pinned)anchor={node:pinned[0],width:content.clientWidth,font:getComputedStyle(content).fontSize};
        }
        positions.set(mode,{groups,anchor,
            scroll:[content,root,...root.querySelectorAll('*')].filter(n=>n.scrollHeight>n.clientHeight).map(n=>[n,n.scrollTop,n.scrollLeft]),
            // UR148: keyed menus keep their own open state in display.js.
            dropdowns:[...root.querySelectorAll('.location_choice_dropdown:not([data-choice-key])')].map(n=>[n.className.split(' ').find(c=>c.startsWith('choice_')),n.classList.contains('location_choice_dropdown_expanded')])
        });
    };
    const surfaces = {crafting: 'crafting_window', trade: 'trade_div', storage: 'storage_div', mixing: 'village_mixing_panel'};
    const titles={crafting:'Crafting',trade:'Trade',storage:'Storage',mixing:'Village mixing counter'};
    const nativeHeadings=new Map();
    // The borrowed header shares the scrollport. Its actual wrapped height,
    // rather than a font-specific offset, clears native scroll/focus targets.
    let insetHeading=null;
    const syncHeadingInset=()=>{
        const value=`${Math.ceil(insetHeading?.getBoundingClientRect().height||0)}px`;
        if(content.style.getPropertyValue('--ui-expanded-heading-clearance')!==value)content.style.setProperty('--ui-expanded-heading-clearance',value);
    };
    const headingResize=new ResizeObserver(syncHeadingInset);
    const bindHeadingInset=mode=>{
        const next=modeHeading(mode)||null;
        if(next!==insetHeading){headingResize.disconnect();insetHeading=next;if(next)headingResize.observe(next);}
        syncHeadingInset();
    };
    function modeHeading(mode) {
        if(!surfaces[mode])return views.get(mode)?.node.querySelector('.expanded-panel-heading');
        let heading=nativeHeadings.get(mode);
        if(!heading){heading=document.createElement('h2');heading.className='expanded-panel-heading';heading.tabIndex=-1;heading.textContent=titles[mode];content.insertBefore(heading,content.firstChild);nativeHeadings.set(mode,heading);}
        for(const[key,node]of nativeHeadings)node.hidden=key!==mode;
        return heading;
    }
    owner = createCenterModes((mode, depth, destination,direction,backName) => {
        const previousMode=activeMode;
        const changed=activeMode!==mode;
        if(changed&&direction!=='back')returnFocus.set(mode,document.activeElement);
        if(changed&&releasedMode!==activeMode)remember(activeMode);releasedMode=null;
        activeMode=mode;
        for(const[key,node]of nativeHeadings)node.hidden=key!==mode;
        const mixing = document.getElementById('village_mixing_panel');
        if (mixing && mixing.parentElement !== content) content.append(mixing);
        nav.hidden = !depth;
        host.classList.toggle('center-mode-open', !!depth);
        // R13: one published fact for layout: which center task or reference is open, if any.
        const root = document.getElementById('main_content'); if (root) { if (depth) root.dataset.centerTask = mode; else delete root.dataset.centerTask; }
        // UR144: the rows the home view had stay while any centre view is open, whatever mode rules the view
        // sets (workspace mode, stats open), so the columns beside it hold still; closing hands them back.
        const board = root?.querySelector('.workspace-board');
        if (board && depth && !board.dataset.heldRows) { board.dataset.heldRows = board.style.getPropertyValue('grid-template-rows') || ' '; board.style.setProperty('grid-template-rows', getComputedStyle(board).gridTemplateRows, 'important'); }
        else if (board && !depth && board.dataset.heldRows) { const was = board.dataset.heldRows.trim(); delete board.dataset.heldRows; if (was) board.style.setProperty('grid-template-rows', was, 'important'); else board.style.removeProperty('grid-template-rows'); }
        const label = backName || views.get(destination)?.label || {mixing:'Village mixing counter',dialogue:'Conversation',reading:'Reading',sleep:'Resting',activity:'Current work',action:'Current work',crafting:'Crafting',trade:'Trade',storage:'Storage'}[destination];
        returnLabel.draw(mode, label);
        nav.dataset.centerMode = mode;
        for (const [key, id] of Object.entries(surfaces)) {
            const node = document.getElementById(id); if (!node) continue;
            node.classList.toggle('center-mode-hidden', mode !== key);
            node.style.display = mode === key ? 'block' : 'none';
        }
        for(const [key,view] of views)view.node.classList.toggle('center-mode-hidden',key!==mode);
        const native = !Object.hasOwn(surfaces, mode)&&!views.has(mode);
        actions.classList.toggle('center-mode-hidden', !native); actions.style.display = native ? 'block' : 'none';
        bindHeadingInset(mode);
        if (changed) {
            // UR152: the new view eases in (opacity and a few pixels) so the swap reads as a step, not a cut.
            if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches&&content.classList?.remove&&content.classList?.add){content.classList.remove('center-mode-enter');void content.offsetWidth;content.classList.add('center-mode-enter');}
            const saved=positions.get(mode);
            if(saved) {for(const [n,open]of saved.groups)if(n.isConnected)n.open=open;for(const [cls,open]of saved.dropdowns){const n=cls&&content.querySelector('.'+cls+':not([data-choice-key])');n?.classList.toggle('location_choice_dropdown_expanded',open);}settleReveals();for(const [n,top,left]of saved.scroll)if(n.isConnected){n.scrollTop=top;n.scrollLeft=left;}}
            else {settleReveals();content.scrollTop=0;}
            const anchor=saved?.anchor;
            if(anchor?.node.open&&content.contains(anchor.node)&&anchor.node.getClientRects().length&&
                (content.clientWidth!==anchor.width||getComputedStyle(content).fontSize!==anchor.font)){
                content.scrollTop+=anchor.node.getBoundingClientRect().top-startLine();
            }
            if(depth)host.closest('.workspace-module')?.scrollIntoView({block:'nearest'});
            if(direction==='back'){
                const origin=returnFocus.get(previousMode);
                if(origin?.isConnected&&origin.getClientRects().length&&!origin.disabled)origin.focus({preventScroll:true});
                else {const heading=modeHeading(mode)||actions;heading.tabIndex=-1;heading.focus({preventScroll:true});}
                returnFocus.delete(previousMode);
            }else if(depth)modeHeading(mode)?.focus({preventScroll:true});
        }
    });
    owner.registerView=(mode,node,label)=>{views.set(mode,{node,label});content.append(node);};
    owner.releaseView=mode=>{const view=views.get(mode);if(view){remember(mode);releasedMode=mode;view.node.classList.remove('center-mode-hidden');views.delete(mode);}};
    owner.showHere=()=>{for(let i=0;i<30&&owner.mode.startsWith('workspace:');i++)owner.back();if(['mixing','crafting'].includes(owner.mode))owner.back();host.closest('.workspace-module')?.scrollIntoView({block:'nearest'});};
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
        if (owner.back()) { event.preventDefault(); event.stopPropagation(); }
    });
    return owner;
}
