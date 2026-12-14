import {kitElement as el,kitControl} from './kit.js';
import {setText} from '../dom_sync.js';
import {harborChoices} from '../read_models/tidemark.js';
import {TIDEMARK_IDS,TIDEMARK_LOCATIONS} from '../feature_expansion_destination.js';

// These are directions to the existing Notebook. They cannot read the chart,
// accept work, pay the fare, return a loan or move a person by themselves.
export function harborWays(frame,open) {
    if(!frame || frame.dialogue)return [];
    if(frame.inVillage){
        const chart=!!frame.history?.simulation?.knowledge?.player?.['tidemark.chart'];
        if(!chart&&!frame.people?.some(p=>p.id==='villageElder'&&p.met))return [];
        return [{id:'tidemark-visit',name:chart?'Tidemark':'Harbor chart',role:'Visit · same life',
            act:chart?'Review Tidemark passage':'Open the harbor chart',run:open}];
    }
    if(frame.worldId!==TIDEMARK_IDS.world)return [];
    const dock=frame.place===TIDEMARK_LOCATIONS.dock;
    return [{id:'tidemark-home',name:dock?'Village':'Landing',role:dock?'Return · same life':'Passage to Village',
        act:dock?'Review return to Village':'Review the way back to the landing',run:open}];
}

const line=(node,value)=>{
    setText(node,value||'');
    node.hidden=!value;
};

// Keep controls stable as the tide changes. A move that disappears hands
// focus to the local heading, never to a purchase or a newly payable action.
export function createHarborDesk(heading,invoke) {
    const element=el('section','harbor-desk'),tide=el('p'),cargo=el('p','harbor-cargo');
    const route=el('div','harbor-routes'),result=el('p','harbor-result'),work=el('div'),trade=el('details');
    const shop=el('div'),notes=el('details'),details=el('div'),more=el('summary','','What travels');
    const history=el('details'),records=el('ul','expedition_history');
    const reply=el('div','harbor-routes');
    const rows=new Map(),groups={route,reply,work,shop};
    element.dataset.harborDesk='';
    trade.append(el('summary','','Venn’s shop and supplies'),shop);
    history.append(el('summary','','Travel records'),records);
    notes.append(more,details,history);
    result.setAttribute('role','status');
    element.append(tide,route,cargo,result,reply,work,trade,notes);
    let previous,summary,log;
    function update(d,actions,enabled,entries){
        const view=harborChoices(d,actions);
        line(tide,view.lead);
        line(result,view.result);
        line(cargo,view.cargo);
        const list=view.notes.join('\n');
        notes.hidden=!list;
        setText(more,d.inside?'What travels and what I learned':'What travels');
        if(summary!==list){
            summary=list;
            details.replaceChildren(...view.notes.map(n=>el('p','',n)));
        }
        const next=JSON.stringify(entries);
        if(log!==next){
            log=next;
            history.hidden=!entries.length;
            records.replaceChildren(...entries.map(e=>el('li','',e.text)));
        }
        const ids=new Set(view.rows.map(r=>r.id));
        for(const [id,row] of rows)if(!ids.has(id)){
            if(row.card.contains(document.activeElement))heading.focus({preventScroll:true});
            row.card.remove();
            rows.delete(id);
        }
        const seen={route:0,reply:0,work:0,shop:0};
        for(const item of view.rows){
            const {id,where}=item;
            let row=rows.get(id);
            if(!row){
                const card=el('div','harbor-row'),button=kitControl(el('button'),id);
                const terms=el('small'),reason=el('small','harbor-blocker');
                button.type='button';
                button.dataset.harborAction=id;
                button.onclick=()=>invoke('tidemark.'+id);
                terms.id='harbor-terms-'+id;
                reason.id='harbor-reason-'+id;
                card.append(button,terms,reason);
                row={card,button,terms,reason};
                rows.set(id,row);
            }
            const parent=groups[where],i=seen[where]++;
            if(parent.children[i]!==row.card)parent.insertBefore(row.card,parent.children[i]||null);
            setText(row.button,item.label);
            line(row.terms,item.terms);
            line(row.reason,item.reason);
            row.button.disabled=!enabled||!item.eligible;
            const described=[item.terms&&row.terms.id,item.reason&&row.reason.id].filter(Boolean).join(' ');
            if(row.button.getAttribute('aria-describedby')!==described)row.button.setAttribute('aria-describedby',described);
        }
        trade.hidden=!seen.shop;
        if(trade.hidden)trade.open=false;
        if(previous!==d.inside)notes.open=false;
        previous=d.inside;
    }
    return {element,update};
}
