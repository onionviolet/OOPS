// Trade view over the harvest owner's actual output. Neither stock nor prices
// live here. Each request is still a list of native keys and exact counts.
import {HARVEST_PARTS} from './harvest.js';

function bucket(label) {
    return {label,available:0,offered:0,individual:0,held:0,lots:[]};
}

export function harvestGroups(inventory, selling, grouped, canOffer) {
    const orders=new Map(selling.map(row=>[row.item_key,row.count]));
    const groups=new Map();
    for(const [key,{item,count}] of Object.entries(inventory)){
        const event=item.materialLineage?.history.at(-1);
        if(!event?.process_id.startsWith('harvest.'))continue;
        const part=event.process_id.slice('harvest.'.length);
        if(HARVEST_PARTS[part]?.id!==item.id||!Number.isFinite(item.quality)||count<=0)continue;
        const label=item.quality+'%'+(item.completeness?' '+item.completeness:'');
        const group=groups.get(item.id)??{...bucket(item.id),grades:new Map()};
        const grade=group.grades.get(label)??bucket(label);
        const picked=orders.get(key)??0;
        const offered=Math.min(picked,grouped.get(key)??0);
        const remaining=Math.max(0,count-picked);
        const tags=item.tags??{};
        const allowed=!tags.unsellable&&!tags.equippable&&!tags.unique&&!tags.quest&&canOffer(key);
        const lot={key,available:allowed?remaining:0,offered};
        for(const b of [group,grade]){
            b.available+=lot.available;
            b.held+=allowed?0:remaining;
            b.offered+=offered;
            b.individual+=picked-offered;
            b.lots.push(lot);
        }
        group.grades.set(label,grade);
        groups.set(item.id,group);
    }
    return groups;
}

// A later click must refer to the very same lots. Two cuts of equal
// quantity, grade and time can still come from different specimens.
export function harvestChange(shown,live) {
    if(!live)return null;
    const undo=shown.offered>0;
    const field=undo?'offered':'available';
    const rows=b=>b.lots.filter(lot=>lot[field]>0);
    const expected=new Map(rows(shown).map(lot=>[lot.key,lot[field]]));
    const current=rows(live);
    if(!expected.size||expected.size!==current.length||current.some(lot=>expected.get(lot.key)!==lot[field]))return null;
    return {undo,items:current.map(lot=>({item_key:lot.key,count:lot[field]}))};
}
