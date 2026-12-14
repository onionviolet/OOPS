import {kitElement as el,kitControl} from './kit.js';
import {setText} from '../dom_sync.js';

export function optionalLine(node,value){
    setText(node,value||'');
    node.hidden=!value;
}

// The tide and the workshop clock tick with focus still on a control.
// Keep existing buttons, and put focus on a harmless heading when an offer
// disappears. The next button may buy stock or commit a different material.
export function localWorkRows(heading,scope,groups,invoke){
    const rows=new Map();
    return (items,enabled)=>{
        const ids=new Set(items.map(r=>r.id));
        for(const [id,row] of rows)if(!ids.has(id)){
            if(row.card.contains(document.activeElement))heading.focus({preventScroll:true});
            row.card.remove();
            rows.delete(id);
        }
        const seen=Object.fromEntries(Object.keys(groups).map(id=>[id,0]));
        for(const item of items){
            const {id,where}=item;
            let row=rows.get(id);
            if(!row){
                const card=el('div','harbor-row'),button=kitControl(el('button'),id);
                const terms=el('small'),reason=el('small','harbor-blocker');
                button.type='button';
                button.dataset[scope+'Action']=id;
                button.onclick=()=>invoke(row.command);
                terms.id=scope+'-terms-'+id;
                reason.id=scope+'-reason-'+id;
                card.append(button,terms,reason);
                row={card,button,terms,reason};
                rows.set(id,row);
            }
            row.command=item.command??id;
            const parent=groups[where],i=seen[where]++;
            if(parent.children[i]!==row.card)parent.insertBefore(row.card,parent.children[i]||null);
            setText(row.button,item.label);
            optionalLine(row.terms,item.terms);
            optionalLine(row.reason,item.reason);
            if(row.button===document.activeElement&&(!enabled||!item.eligible))heading.focus({preventScroll:true});
            row.button.disabled=!enabled||!item.eligible;
            const described=[item.descriptionId,item.terms&&row.terms.id,item.reason&&row.reason.id].filter(Boolean).join(' ');
            if(row.button.getAttribute('aria-describedby')!==described)row.button.setAttribute('aria-describedby',described);
        }
        return seen;
    };
}
