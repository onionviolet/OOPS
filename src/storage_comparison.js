import {mountStorageBatch,storageRows} from './storage_batch_ui.js';

// CUI3: one exact native key, two real holders. Stock and sequence validation
// belong to the same native command as the inventory's quantity buttons.
export function mountStorageComparison({host, carried, chest, transfer, active=()=>true}) {
    const doc=host.ownerDocument,make=(tag,line)=>{const n=doc.createElement(tag);if(line)n.textContent=line;return n;};
    const identity=make('details');
    identity.append(make('summary','Personal chest · Goods at home?'),
        make('p',"This chest is separate from each home's residence storage. Open Homes, select that residence, then Residence storage → Take. Return there to collect the goods."));
    const label=make('label','Compare '),picker=make('select'),summary=make('p');
    picker.setAttribute('aria-label','Compare carried and chest item');label.append(picker);
    const find=make('label','Find '),query=make('input');
    query.setAttribute('type','search');query.setAttribute('aria-label','Find a stack to compare');
    query.placeholder='Name, quality or batch';find.append(query);
    const choices=make('div');choices.className='chest-choices';choices.append(find,label);
    const deposit=make('button','Store 1'),withdraw=make('button','Take 1');
    deposit.setAttribute('aria-label','Store 1 in chest');withdraw.setAttribute('aria-label','Take 1 from chest');
    deposit.type=withdraw.type='button';
    deposit.dataset.storageCompare='deposit';withdraw.dataset.storageCompare='withdraw';
    summary.dataset.storageComparison='';summary.setAttribute('role','status');
    host.append(identity,choices,summary,deposit,withdraw);

    let batch,selected=null,signature='',failure='';
    const rows=(list,attr)=>new Map(storageRows(list,attr).map(row=>[row.getAttribute(attr),row]));
    const count=row=>Number(row?.dataset.item_count)||0;
    function name(row){
        const label=row.querySelector('.item_name')?.textContent?.trim()||'Known item';
        const quality=row.querySelector('.item_quality')?.textContent?.trim();
        return quality&&!label.includes(quality)?label+' '+quality:label;
    }
    function render(){
        if(!active())return;
        if(batch)batch.render();
        else if(transfer)batch=mountStorageBatch({host,carried,chest,transfer});
        const held=rows(carried,'data-character_item'),stored=rows(chest,'data-storage_item'),all=new Map([...held,...stored]);
        const filter=query.value.trim().toLowerCase(),terms=filter.split(/\s+/);
        const matches=[];
        for(const [key,row] of all){
            const title=name(row),lower=title.toLowerCase();
            if(!filter||terms.every(term=>lower.includes(term)))matches.push([key,title]);
        }
        const hideFind=all.size<12&&!filter;
        if(find.hidden!==hideFind)find.hidden=hideFind;
        const next=JSON.stringify(matches);
        if(next!==signature){
            signature=next;
            picker.replaceChildren();
            const blank=make('option',!matches.length?'No matching stacks':filter?'Choose a stack · '+matches.length+' found':'Choose an item to compare');
            blank.value='';picker.append(blank);
            for(const [key,title] of matches){
                const option=make('option',title);option.value=key;picker.append(option);
            }
        }
        // A different lookalike must never inherit the previous command.
        if(!matches.some(([key])=>key===selected))selected=null;
        if(picker.value!==(selected||''))picker.value=selected||'';
        const a=held.get(selected),b=stored.get(selected);
        const title=selected?name(a||b):'';
        if(picker.title!==title)picker.title=title;
        const line=selected?'Carried: '+count(a)+' · In this chest: '+count(b)
            :!all.size?'No loose items in your pack or chest. Unequip worn gear before storing it.'
            :matches.length?'Choose an exact stack. Worn gear stays equipped.':'No matches. Try the name or batch number.';
        if(summary.textContent!==line+failure)summary.textContent=line+failure;
        if(deposit.disabled!==!a)deposit.disabled=!a;
        if(withdraw.disabled!==!b)withdraw.disabled=!b;
    }
    function open(key){
        query.value='';selected=key||null;failure='';render();
    }
    query.addEventListener('input',()=>{failure='';render();});
    picker.addEventListener('change',()=>{failure='';selected=picker.value||null;render();});
    for(const [button,list,attribute] of [[deposit,carried,'data-character_item'],[withdraw,chest,'data-storage_item']]){
        button.addEventListener('click',event=>{
            event.stopPropagation();
            if(!active())return;
            const row=rows(list,attribute).get(selected);
            if(!row){render();return;}
            failure='';
            if(transfer){
                const ok=transfer({direction:button.dataset.storageCompare,item_key:selected,count:1,
                    expectedCount:count(row),sequence:Number(row.dataset.storageSequence)});
                if(!ok)failure=' Transfer refused. Stock unchanged by this request.';
            }else row.click();
            render();
        });
    }
    render();return {render,open,destroy(){host.replaceChildren();}};
}
