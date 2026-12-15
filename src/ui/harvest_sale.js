import {kitElement as el,kitVerb} from './kit.js';

export function showTradeSummary(summary,price,groups,{buy,sell,total,purchase,delivery,short}){
    price.textContent=short?'You pay · '+short+' short':total>0?'You receive':total<0?'You pay':'Purse change';
    summary.replaceChildren();
    summary.hidden=!buy&&!sell;
    if(summary.hidden)return;
    const picks=[...groups.values()].filter(g=>g.offered||g.individual).sort((a,b)=>a.label.localeCompare(b.label));
    const onlyHarvest=!buy&&picks.length<=2&&picks.reduce((n,g)=>n+g.offered+g.individual,0)===sell;
    const words=delivery?[
        [sell?'Offer '+sell:'',buy?'Buy '+buy:''].filter(Boolean).join(' · '),
        'Bonemeal '+delivery.have+' → '+delivery.after+'/'+delivery.need
    ]:onlyHarvest?['Offer',...picks.map(g=>g.label+' ×'+(g.offered+g.individual))]:
        purchase&&picks.length?['Offer '+sell,'Buy '+purchase+' ×'+buy]:
        ['Pending',sell?'Offer '+sell:'',buy?'Buy '+buy:''];
    for(const word of words.filter(Boolean))summary.append(el('span',null,word));
}

// One alternate view of the carried list. The normal rows are kept in their
// original container for inspecting and adjusting an individual lot.
export function showHarvestOffers(list,toggle,groups,change){
    const open=show=>{
        list.hidden=!show;
        toggle.textContent=show?'Show lots':'Harvests';
        toggle.title=show?'See individual goods and lots':'Offer carried harvests by kind or grade. Favorites and held goods stay back.';
        toggle.setAttribute('aria-expanded',String(show));
    };
    const wasOpen=!list.hidden;
    const focused=list.ownerDocument.activeElement?.dataset?.harvestPick;
    const opened=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.harvestKind));
    const scroll=wasOpen?list.scrollTop:0;
    list.replaceChildren();
    toggle.hidden=![...groups.values()].some(g=>g.lots.length>1||g.offered>0)&&!(wasOpen&&groups.size);
    toggle.onclick=()=>open(list.hidden);
    open(wasOpen&&!toggle.hidden);
    if(toggle.hidden)return;
    const action=(group,row,grade='')=>{
        const n=row.offered||row.available;
        const label=n?(row.offered?'Undo ':'Offer ')+n:'None free';
        const button=kitVerb({label,run:()=>change(group.label,grade,row)});
        button.disabled=!n;
        button.dataset.harvestPick=group.label+'|'+grade;
        button.setAttribute('aria-label',[label,group.label,grade||'all grades'].join(' · '));
        return button;
    };
    for(const group of [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label))){
        const section=el('div','harvest-offer'),details=el('details'),summary=el('summary',null,group.label);
        details.dataset.harvestKind=group.label;
        details.open=opened.has(group.label);
        const counts=[group.lots.length+(group.lots.length===1?' lot':' lots')];
        if(group.held)counts.push(group.held+' held back');
        if(group.individual)counts.push(group.individual+' picked individually');
        details.append(summary,el('p',null,counts.join(' · ')));
        for(const grade of [...group.grades.values()].sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true}))){
            const row=el('div','harvest-grade');
            row.append(el('span',null,grade.label),action(group,grade,grade.label));
            details.append(row);
        }
        section.append(details,action(group,group));
        list.append(section);
    }
    const held=[...groups.values()].reduce((n,g)=>n+g.held,0);
    list.append(el('p','harvest-hint','Open a name for grades.'+(held?' '+held+' protected.':'')));
    if(scroll&&!list.hidden)list.scrollTop=scroll;
    if(focused&&!list.hidden){
        const target=[...list.querySelectorAll('button')].find(b=>b.dataset.harvestPick===focused&&!b.disabled);
        (target||toggle).focus({preventScroll:true});
    }
}
