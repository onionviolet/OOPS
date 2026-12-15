// Keep the native row, key, star and buttons for every cut. This is only a
// directory over the pack. Opening a row never spends or selects a whole group.
const foldAt=12;
const text=(node,s)=>{if(node.textContent!==s)node.textContent=s;};

export function createHarvestPack(list,narrowed) {
    const doc=list.ownerDocument, headings=new Map();
    const root=doc.getElementById('main_content');
    function heading(part){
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
        headings.set(part,group);
        return group;
    }

    function update(part,rows,group) {
        const {bar,button,grades}=group;
        const counts=new Map();
        let total=0;
        for(const row of rows){
            const grade=row.dataset.harvestGrade,count=Number(row.dataset.item_count);
            counts.set(grade,(counts.get(grade)||0)+count);
            total+=count;
        }
        if(!counts.has(grades.value))grades.value='';
        if(rows.some(r=>r.contains(doc.activeElement))){
            group.open=true;
            if(grades.value&&!rows.some(r=>r.contains(doc.activeElement)&&r.dataset.harvestGrade===grades.value))grades.value='';
        }
        const {open}=group;
        text(button,part+' ×'+total+' · '+rows.length+' lots');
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
        if(bar.nextElementSibling!==rows[0])list.insertBefore(bar,rows[0]);
        for(const row of rows){
            row.toggleAttribute('data-harvest-folded',!open||!!grades.value&&grades.value!==row.dataset.harvestGrade);
        }
    }

    function refresh(){
        const show=root?.dataset.parity==='r3'&&['all','other'].includes(list.dataset.inventoryCategory)&&
            !['trade','storage'].includes(root.dataset.centerTask)&&!narrowed();
        if(!show&&!headings.size)return;
        const parts=new Map();
        for(const row of list.querySelectorAll(':scope > [data-harvest-part]')){
            const key=row.dataset.harvestPart;
            if(!parts.has(key))parts.set(key,[]);
            parts.get(key).push(row);
        }
        for(const [part,group] of headings){
            if(show&&parts.get(part)?.length>=foldAt)continue;
            group.bar.remove();headings.delete(part);
            for(const row of parts.get(part)||[])row.removeAttribute('data-harvest-folded');
        }
        if(show)for(const [part,rows] of parts){
            if(rows.length>=foldAt)update(part,rows,headings.get(part)||heading(part));
        }
    }

    // The command palette and links from another panel can land inside a fold.
    function reveal(row){
        const group=headings.get(row.dataset.harvestPart);
        if(!group||!row.hasAttribute('data-harvest-folded'))return;
        group.open=true;group.grades.value='';
        refresh();
    }
    return {refresh,reveal};
}
