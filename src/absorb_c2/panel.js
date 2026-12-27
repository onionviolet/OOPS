import {localLifeView} from './local_life.js';
import {centerModes} from '../center_modes.js';
const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
// Rows you cannot use now are one line of names. Each keeps its full wording, the reason, on hover.
function laterLine(rows) {
    const said=new Set(), waiting=rows.filter(row=>row.later&&!said.has(row.later)&&said.add(row.later));
    if(!waiting.length)return null;
    const line=node('p');line.className='local-life-later';
    for(const [head,group] of [['Later today: ',waiting.filter(row=>row.today)],['Not yet: ',waiting.filter(row=>!row.today)]]){
        if(!group.length)continue;
        line.append(node('span',(line.textContent?' ':'')+head));
        group.forEach((row,i)=>{const name=node('span',row.later);name.title=row.detail?`${row.label}. ${row.detail}`:row.label;
            name.dataset.localLifeAction=row.id;name.setAttribute('aria-disabled','true');line.append(name,node('span',i<group.length-1?', ':'.'));});
    }
    return line;
}
// No timer, inventory or save owner. Root binds its transactional dispatcher. `visitorHome` may name a node of the visitor's
// own card (neighbors_ui.js) to hold what they ask; without one, or while it is not on screen, it stays in this section.
export function createLocalLifePanel({container,read,act,visitorHome=()=>null,openVisitor=null,visitorSaid=null}) {
    const panel=node('details');panel.id='local_life_panel';panel.className='expedition_panel';
    const summary=node('summary'),title=node('span','Local life'),body=node('div'),status=node('p');
    summary.append(title);
    status.setAttribute('role','status');panel.append(summary,body,status);container.append(panel);
    // Session-only reminder, no reward queue, calendar mutation or save field.
    const reminder=node('aside'),reminderText=node('p'),remind=node('button','Remind me about recurring bread'),dismiss=node('button','Dismiss bread reminder');
    reminder.id='local_food_reminder';reminderText.setAttribute('role','status');reminder.append(reminderText,dismiss);container.append(remind,reminder);
    let reminding=false;reminder.hidden=true;dismiss.type=remind.type='button';
    remind.onclick=()=>{reminding=true;signature='';render();};dismiss.onclick=()=>{reminding=false;reminder.hidden=true;};
    let signature='',held=null;
    function render() {
        if(panel.parentElement!==container)container.append(panel);
        const {state,context}=read(),v=localLifeView(state,context);panel.hidden=!v.visible;
        remind.hidden=!v.visible||context.location!=='Village';
        reminder.hidden=!reminding||!v.visible||context.location!=='Village';
        const food=v.rows.filter(row=>['meal','market'].includes(row.id));
        const text=food.map(row=>row.label+(row.disabled?'':' · Available now; open Local life to claim.')).join(' ');
        if(reminderText.textContent!==text)reminderText.textContent=text;
        const home=v.visitor?visitorHome():null;if(!v.visitor||!home)held?.replaceChildren();held=home;
        const next=JSON.stringify([v,!!home]);if(next===signature&&!(home&&!home.childElementCount))return;signature=next;
        const first=v.rows.find(row=>!row.disabled);
        const preview=v.visitor&&!home?`${v.visitor.name} is waiting`:first?.label.split(' · ')[0];
        title.textContent=preview?'Local life · '+preview:'Local life';
        const focused=document.activeElement?.dataset.localLifeAction;
        // Exact odds and timings are on hover (UR151 default until a feat earns them on screen); empty lines are left out.
        const line=(text,detail)=>{const p=node('p',text);if(detail)p.title=detail;return p;};
        body.replaceChildren(...[line(v.summary,v.summaryDetail),v.readiness&&line(v.readiness),line(v.exposure,v.exposureDetail)].filter(Boolean));
        for(const commitment of v.commitments)body.append(line(commitment));
        // What a visitor says back is read where they were asked.
        const tellPlayer=text=>{if(home&&visitorSaid)visitorSaid(text);else status.textContent=text;};
        const press=row=>{const b=node('button',row.label);b.type='button';b.dataset.localLifeAction=row.id;b.disabled=!!row.disabled;if(row.detail)b.title=row.detail;
            b.addEventListener('click',()=>{if(b.disabled)return;try{const answer=act(row.id);tellPlayer(answer?.messages?.join(' ')||'');}catch(e){tellPlayer(e.message);}render();
                // The answers go when the visitor does, so what they said back takes the keyboard's place.
                if(v.visitor?.answers.includes(row)&&!b.isConnected&&!home){status.tabIndex=-1;status.focus?.({preventScroll:true});}});return b;};
        const asks=home?node('div'):body;
        if(v.encounter)asks.append(line(v.encounter,v.encounterDetail));
        // A question and its answers stay together.
        if(v.visitor){const answers=node('div');answers.className='local-life-answers';answers.dataset.visitor=v.visitor.id;answers.append(...v.visitor.answers.map(press));asks.append(answers);if(home){home.replaceChildren(...asks.childNodes);if(focused)home.querySelector(`[data-local-life-action="${focused}"]`)?.focus();}}
        for(const row of v.rows.filter(row=>!row.disabled))body.append(press(row));
        const later=laterLine(v.rows);if(later)body.append(later);
        if(focused)body.querySelector(`[data-local-life-action="${focused}"]`)?.focus();
    }
    /** "Talk with" a visitor: bring this section into view, open, with the keyboard on the first answer. */
    function answer(person) {
        render();
        if(held&&openVisitor){openVisitor(person,()=>held?.querySelector('button:not(:disabled)'));return;}
        const doc=document;
        // Crafting or another centre view may be covering the Village actions.
        try{centerModes().showHere();}catch{/* no centre frame in this layout */}
        const arrive=tries=>{
            const asks=body.querySelector(`[data-visitor="${person}"]`),reply=asks?.querySelector('button:not(:disabled)')||asks;if(!reply)return;
            if(reply===asks)asks.tabIndex=-1; // busy: neither answer can be pressed yet, but the question still comes into view
            const chip=[...doc.querySelectorAll('#here_chips .here-chip')].find(b=>b.textContent.startsWith('Local life'));
            if(chip&&panel.dataset.hereChipOpen!=='true')chip.click();
            panel.open=true;reply.focus({preventScroll:true});
            // The chips are rebuilt as a centre view closes, at no fixed moment.
            if(doc.activeElement!==reply){if(tries>0)setTimeout(()=>arrive(tries-1),100);return;}
            // Mid-screen, so the question shows above the answers and a phone's bottom bar covers neither.
            // The section is still opening on the first pass, so settle it once more, unless the player moved on.
            const middle=()=>reply.scrollIntoView?.({block:'center'});middle();
            setTimeout(()=>{if(doc.activeElement===reply)middle();},250);
        };
        arrive(20);
    }
    render();return {panel,render,answer,destroy:()=>{panel.remove();remind.remove();reminder.remove();}};
}
