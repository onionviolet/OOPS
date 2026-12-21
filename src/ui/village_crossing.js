import {expandWorkspaceModule} from '../workspace_layout.js';

// Navigation only. Enter opens the summary, never the paid control beneath it.
export function showVillageCrossing() {
    const panel=document.getElementById('expedition_panel');
    const here=document.getElementById('notebook_tab_here');
    if(!panel || panel.hidden || !here || here.disabled || !expandWorkspaceModule('notebook'))return false;
    if(here.getAttribute('aria-selected')!=='true')here.click();
    panel.open=true;
    panel.dispatchEvent(new CustomEvent('review-village-crossing',{bubbles:true}));
    const heading=panel.querySelector('summary');
    heading.focus({preventScroll:true});
    const align=()=>heading.scrollIntoView({block:'start',behavior:'instant'});
    align();
    // Expanding the workspace can also reveal earlier Notebook sections.
    requestAnimationFrame(()=>{if(document.activeElement===heading)align();});
    return true;
}

// This changes the reading order of the existing offers. The engine still
// decides which are visible, what they cost and whether they can run.
export function crossingChoices({anchor,surveyed,kits,departure}) {
    if(surveyed)return departure?['frontier.depart']:[];
    const supplies=kits?['frontier.secure']:anchor?['frontier.pack','frontier.kit']:['frontier.kit'];
    return anchor?supplies:['frontier.inspect',...supplies];
}

export function crossingOdds(outcome) {
    const coins=outcome.effects?.find(e=>e.type==='resource' && e.scope==='external' && e.key==='money' && e.amount>0);
    const guide=outcome.effects?.find(e=>e.type==='fact' && e.scope==='world' && e.key==='guide.condition');
    if(guide && coins)return 'Guide '+guide.value+' +'+coins.amount+'W ('+Math.round(outcome.chance*100)+'%)';
    return outcome.label+(coins?' (+'+coins.amount+'W)':'')+': '+Math.round(outcome.chance*100)+'%';
}
