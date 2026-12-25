import {kitElement} from './ui/kit.js';
import {rowCategories} from './inventory_tabs.js';
import {materialStamp} from './game_time.js';

const kinds=['Worn','Food','Usable','Books','Materials','Components','Loot','Tools','Equipment','Other'];
const byType={USABLE:'Usable',BOOK:'Books',MATERIAL:'Materials',COMPONENT:'Components',LOOT:'Loot',EQUIPPABLE:'Equipment'};

// A lot is stored under its game minute. A sell list shows the day and hour instead.
export const datedLotName = (name, at) => materialStamp(at) ? name.replace(/ · batch \d+$/, ` · ${materialStamp(at)}`) : name;
// Only lineage varies. Keep every other key field, including condition, and
// the native action and price distinctions. Never derive a kind from a name.
export function describePackRow(item,original,worn,stamp){
    const kind=worn?'Worn':item.tags.food?'Food':item.tags.tool?'Tools':byType[item.item_type]||'Other';
    const name=stamp?original.replace(/ · batch \d+$/,''):original;
    const info={kind,original,name,stamp};
    if(name!==original&&!worn){
        const {lineage,...identity}=JSON.parse(item.getInventoryKey());
        info.at=item.materialLineage.history.at(-1).at;
        info.batch=JSON.stringify([identity,name,kind,item.quality,item.completeness,item.equip_slot,
            item.tags.unsellable,item.tags.manual_use,item.getBaseValue()]);
        info.label=name.replace(/ \([^()]*% quality\)$/,'');
        info.grade=[item.quality!=null?item.quality+'%':'',item.completeness].filter(Boolean).join(' ');
    }
    return info;
}

function collect(map,key,row){
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(row);
}

// Keep the native row, key, star and buttons for every cut. This is only a
// directory over the pack. Opening a row never spends or selects a whole group.
const foldAt=12;
const text=(node,s)=>{if(node.textContent!==s)node.textContent=s;};

// The closed row says one quality for the whole pile, counted in items: the only one, the one
// most of them share, else the range. Condition stays on the grade picker and the lots.
function usualQuality(counts,total){
    const by=new Map();
    for(const [grade,count] of counts){
        const quality=parseFloat(grade);
        by.set(quality,(by.get(quality)||0)+count);
    }
    const [[top,most]]=[...by].sort(([,a],[,b])=>b-a);
    if(by.size===1)return top+'%';
    if(most*2>total)return 'mostly '+top+'%';
    return Math.min(...by.keys())+' to '+Math.max(...by.keys())+'%';
}

export function createHarvestPack(list,narrowed) {
    const doc=list.ownerDocument, headings=new Map();
    const root=doc.getElementById('main_content');
    const sections=new Map(), membership=new WeakMap();
    let lastFocus, previous=[], nativeOrder=[];
    doc.addEventListener('focusin',event=>{lastFocus=list.contains(event.target)?event.target:null;});
    list.addEventListener('pointerover',event=>{
        const name=event.target.closest?.('.item_name');
        if(name&&!name.closest('[data-character_item]')?.packInfo?.batch)name.title=name.textContent;
    });
    function heading(key,part){
        const bar=doc.createElement('div'),button=doc.createElement('button'),grades=doc.createElement('select');
        bar.dataset.harvestGroup=part;
        button.type='button';
        grades.setAttribute('aria-label','Show '+part+' lots by quality and condition');
        bar.append(button,grades);
        const group={bar,button,grades,open:false};
        button.addEventListener('click',()=>{
            group.open=!group.open;
            grades.value='';
            refresh();
        });
        grades.addEventListener('change',()=>refresh());
        headings.set(key,group);
        return group;
    }

    function update(part,rows,group,exact,focus) {
        const {bar,button,grades}=group;
        const counts=new Map();
        let total=0;
        for(const row of rows){
            const grade=row.dataset.harvestGrade,count=Number(row.dataset.item_count);
            counts.set(grade,(counts.get(grade)||0)+count);
            total+=count;
        }
        if(!counts.has(grades.value))grades.value='';
        if(rows.some(r=>r.contains(focus))){
            group.open=true;
            if(grades.value&&!rows.some(r=>r.contains(focus)&&r.dataset.harvestGrade===grades.value))grades.value='';
        }
        const {open}=group;
        const info=rows[0].packInfo;
        const grade=exact?info.grade:'';
        const title=exact?info.label:part;
        // Worn gear is one line until asked for; Gear above already names each piece.
        const count=part==='Worn'?' '+rows.length+(rows.length===1?' piece':' pieces'):' ×'+total+(exact?'':', '+usualQuality(counts,total));
        const price=exact?rows[0].querySelector('.item_value')?.textContent||'':'';
        const caption=title+(grade?' '+grade:'')+count+(price?' '+price:'');
        const title_text=caption+(part==='Worn'?'':' · '+rows.length+' lots');
        if(button.textContent!==caption||button.title!==title_text){
            button.title=title_text;
            button.replaceChildren(kitElement('span','pack-name',title,doc),
                kitElement('span','pack-grade',grade?' '+grade:'',doc),
                kitElement('span','pack-total',caption.slice(title.length+(grade?grade.length+1:0)),doc));
        }
        if(button.getAttribute('aria-expanded')!==String(open))button.setAttribute('aria-expanded',String(open));
        const showGrades=open&&counts.size>1;
        if(grades.hidden===showGrades)grades.hidden=!showGrades;
        if(showGrades){
            const sorted=[...counts].sort(([a],[b])=>parseFloat(b)-parseFloat(a)||a.localeCompare(b));
            const signature=JSON.stringify(sorted);
            if(group.signature!==signature){
                const selected=grades.value;
                grades.replaceChildren();
                for(const [grade,count] of [['',total],...sorted]){
                    const option=doc.createElement('option');
                    option.value=grade;option.textContent=grade?grade+' ×'+count:'All grades';
                    grades.append(option);
                }
                grades.value=selected;group.signature=signature;
            }
        }
        group.rows=rows;group.exact=exact;
        for(const row of rows){
            row.toggleAttribute('data-harvest-folded',!open||!!grades.value&&grades.value!==row.dataset.harvestGrade);
        }
    }

    // Number lots by production time, independently of the player's price or name
    // sort. Inside a fold the name is already said, so the date comes first.
    function nameLots(lots){
        for(const rows of lots.values()){
            rows.sort((a,b)=>a.packInfo.at-b.packInfo.at||a.dataset.character_item.localeCompare(b.dataset.character_item));
            const sameMinute=new Map();
            rows.forEach((row,i)=>{
                const {name,label,stamp}=row.packInfo;
                const again=(sameMinute.get(stamp)||0)+1;
                sameMinute.set(stamp,again);
                const node=row.querySelector('.item_name');
                const shown=membership.get(row)?.exact?stamp+(again>1?' ('+again+')':'')+' · '+label:
                    (rows.length>1?'Lot '+(i+1)+' · ':'')+name;
                text(node,shown);
                const title=name+' · made '+stamp;
                if(node.title!==title)node.title=title;
            });
        }
    }

    function refresh(sorted){
        const compact=root?.dataset.parity==='r3'&&!['trade','storage','crafting','mixing'].includes(root.dataset.centerTask);
        const category=list.dataset.inventoryCategory||'all';
        const show=compact&&category!=='favorites'&&!narrowed();
        const active=doc.activeElement;
        const lost=lastFocus&&!list.contains(lastFocus)&&(!active||active===doc.body||active===lastFocus);
        let focus=lost?lastFocus:active;
        const oldIndex=previous.findIndex(node=>node.contains(focus));
        const current=sorted||[...list.children].filter(r=>!r.hasAttribute('data-harvest-group')&&!r.hasAttribute('data-pack-heading'));
        if(sorted)nativeOrder=sorted;
        else {
            const added=new Set(current);
            // A targeted native refresh (including a star) replaces the node.
            // Keep its place and focus by the exact key, never by the label.
            const gone=[];
            for(const row of nativeOrder)if(!added.delete(row))gone.push(row);
            if(gone.length||added.size){
                const replacements=new Map([...added].map(row=>[row.dataset.character_item,row]));
                nativeOrder=nativeOrder.map(row=>{
                    if(row.parentNode===list)return row;
                    const next=replacements.get(row.dataset.character_item);
                    if(!next||next.packInfo?.kind!==row.packInfo?.kind||!added.delete(next))return null;
                    if(row.contains(focus))focus=next;
                    return next;
                }).filter(Boolean).concat([...added]);
            }
        }
        const buckets=new Map(),parts=new Map(),batches=new Map(),lots=new Map(),worn=[];
        for(const row of nativeOrder){
            const info=row.packInfo;
            const kind=compact?info?.kind:'';
            collect(buckets,kind,row);
            membership.delete(row);
            if(info&&info.original!==info.name){
                if(compact)collect(lots,info.name,row);
                else {
                    const node=row.querySelector('.item_name');
                    text(node,info.name+' · '+info.stamp);
                    node.removeAttribute('title');
                }
            }
            if(!show||(!row.dataset.harvestPart&&!info?.batch&&info?.kind!=='Worn'))continue;
            if(info&& !rowCategories([...row.classList])[category])continue;
            if(info?.kind==='Worn'){worn.push(row);continue;}
            if(row.matches('.character_item_faved,.equipped_item_control,.book_active,.item_to_trade')||
                row.querySelector('.item_auto_use_button_active')||list.canFoldLot?.(row.dataset.character_item)===false)continue;
            if(row.dataset.harvestPart)collect(parts,row.dataset.harvestPart,row);
            if(info?.batch)collect(batches,info.batch,row);
        }

        const used=new Set(),seen=new Set();
        function fold(key,rows,part,exact){
            const group=headings.get(key)||heading(key,part);
            update(part,rows,group,exact,focus);
            used.add(key);
            for(const row of rows)membership.set(row,group);
        }
        for(const [part,rows] of parts){
            if(rows.length>=foldAt&&(!rows[0].packInfo||new Set(rows.map(r=>r.dataset.harvestGrade)).size>1))fold(part,rows,part,false);
        }
        for(const [key,rows] of batches){
            if(rows.length>=2&&!membership.has(rows[0]))fold(key,rows,rows[0].packInfo.label,true);
        }
        if(worn.length)fold('worn',worn,'Worn',false);
        nameLots(lots);
        const layout=[];
        for(const [kind,rows] of [...buckets].sort(([a],[b])=>kinds.indexOf(a)-kinds.indexOf(b))){
            if(kind&&!(kind==='Worn'&&used.has('worn'))&&rows.some(r=>!r.classList.contains('ui-list-filtered')&&rowCategories([...r.classList])[category])){
                if(!sections.has(kind)){
                    const label=kitElement('div','pack-kind',kind,doc);
                    label.dataset.packHeading=kind;
                    label.setAttribute('role','heading');
                    label.setAttribute('aria-level','3');
                    sections.set(kind,label);
                }
                seen.add(kind);
                layout.push(sections.get(kind));
            }
            for(const row of rows){
                const group=membership.get(row);
                if(!group){row.removeAttribute('data-harvest-folded');layout.push(row);}
                else if(group.rows[0]===row)layout.push(group.bar,...group.rows);
            }
        }
        let fallback;
        for(const [key,group] of headings)if(!used.has(key)){
            if(group.bar.contains(focus)||group.rows.some(r=>r.contains(focus)))
                fallback=group.rows.find(r=>r.parentNode===list&&!r.hasAttribute('data-harvest-folded'));
            group.bar.remove();headings.delete(key);
        }
        for(const [kind,label] of sections)if(!seen.has(kind)){label.remove();sections.delete(kind);}
        let next=list.firstElementChild;
        for(const node of layout){
            if(node===next)next=next.nextElementSibling;
            else if(list.moveBefore&&node.parentNode===list)list.moveBefore(node,next);
            else list.insertBefore(node,next);
        }
        previous=layout;
        if(oldIndex<0&&!lost)return;
        if(list.contains(focus)&&!focus.hidden){
            if(doc.activeElement!==focus)focus.focus({preventScroll:true});
            return;
        }
        const candidates=[...layout.slice(oldIndex),...layout.slice(0,oldIndex).reverse()];
        const neighbor=candidates.find(n=>!n.hasAttribute('data-pack-heading')&&!n.hasAttribute('data-harvest-folded')&&
            !n.classList.contains('ui-list-filtered')&&(!n.packInfo||rowCategories([...n.classList])[category]));
        const target=fallback||neighbor?.querySelector('button')||neighbor||list;
        if(target===list)list.tabIndex=-1;
        lastFocus=null;
        target.focus({preventScroll:true});
    }

    // The command palette and links from another panel can land inside a fold.
    function reveal(row){
        const group=membership.get(row);
        if(!group||!row.hasAttribute('data-harvest-folded'))return;
        group.open=true;group.grades.value='';
        refresh();
    }
    return {refresh,reveal};
}
