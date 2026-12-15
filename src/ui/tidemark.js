import {kitElement as el,kitControl} from './kit.js';
import {localWorkRows,optionalLine as line} from './local_work_rows.js';
import {setText} from '../dom_sync.js';
import {harborChoices} from '../read_models/tidemark.js';
import {observerView} from '../observer_view.js';
import {TIDEMARK_IDS,TIDEMARK_LOCATIONS} from '../feature_expansion_destination.js';

// These are directions to the existing Notebook. They cannot read the chart,
// accept work, pay the fare, return a loan or move a person by themselves.
export function harborWays(frame,open) {
    if(!frame || frame.dialogue)return [];
    if(frame.inVillage){
        const chart=!!observerView(frame.history).knows('tidemark.chart');
        if(!chart&&!frame.people?.some(p=>p.id==='villageElder'&&p.met))return [];
        return [{id:'tidemark-visit',name:chart?'Tidemark':'Harbor chart',role:'Visit · same life',boardRole:'Same life',
            act:chart?'Review Tidemark passage':'Open the harbor chart',run:open}];
    }
    if(frame.worldId!==TIDEMARK_IDS.world)return [];
    const dock=frame.place===TIDEMARK_LOCATIONS.dock;
    return [{id:'tidemark-home',name:dock?'Village':'Landing',role:dock?'Return · same life':'Passage to Village',
        act:dock?'Review return to Village':'Review the way back to the landing',run:open}];
}

export function createHarborDesk(heading,invoke,visitShelf) {
    const element=el('section','harbor-desk'),tide=el('p'),cargo=el('p','harbor-cargo');
    const route=el('div','harbor-routes'),result=el('p','harbor-result'),work=el('div'),trade=el('details');
    const shop=el('div'),notes=el('details'),details=el('div'),more=el('summary','','What travels');
    const history=el('details'),records=el('ul','expedition_history');
    const reply=el('div','harbor-routes');
    const renderRows=localWorkRows(heading,'harbor',{route,reply,work,shop},id=>invoke('tidemark.'+id));
    const shelf=kitControl(el('button','','Eda’s shelf'),'visit-shelf');
    shelf.type='button';
    shelf.dataset.visitShelf='';
    shelf.onclick=visitShelf;
    element.dataset.harborDesk='';
    trade.append(el('summary','','Venn’s shop and supplies'),shop);
    history.append(el('summary','','Travel records'),records);
    notes.append(more,details,history);
    result.setAttribute('role','status');
    element.append(tide,route,cargo,result,shelf,reply,work,trade,notes);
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
        shelf.hidden=!view.shelf;
        const seen=renderRows(view.rows,enabled);
        trade.hidden=!seen.shop;
        if(trade.hidden)trade.open=false;
        if(previous!==d.inside)notes.open=false;
        previous=d.inside;
    }
    return {element,update};
}
