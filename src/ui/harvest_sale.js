import {kitElement as el,kitVerb} from './kit.js';

// The normal Undo rows sort below the opposite inventory. Keep the same
// choice beside the quote, even when either inventory is filtered or folded.
export function showTradeReview(summary,{buy,sell,describe,undo}){
    const doc=summary.ownerDocument;
    const bar=doc.getElementById('trader_cost_mult'),catalog=doc.querySelector('#trade_div .trade-catalog');
    if(!bar||!catalog)return;
    let edit=doc.getElementById('trade_edit_pick'),list=doc.getElementById('trade_pick_list');
    if(!edit){
        edit=kitVerb({label:'Review'});
        edit.id='trade_edit_pick';
        list=el('section');
        list.id='trade_pick_list';
        list.setAttribute('aria-label','Pending trade');
        list.hidden=true;
        bar.append(edit);
        catalog.before(list);
        const keys=event=>{
            if(event.repeat&&['Enter',' '].includes(event.key))event.preventDefault();
            if(event.key==='Escape'&&!list.hidden){
                event.preventDefault();
                event.stopPropagation();
                edit.click();
            }
        };
        edit.addEventListener('keydown',keys);
        list.addEventListener('keydown',keys);
    }
    const pending=buy.length+sell.length;
    const update=review=>{
        const held=doc.activeElement===edit||list.contains(doc.activeElement);
        const open=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.group));
        const scroll=list.hidden?0:list.scrollTop;
        list.hidden=!review;
        list.replaceChildren();
        edit.hidden=!pending;
        const single=pending===1&&!review;
        const label=review?'Back':single?'Undo 1':'Review';
        edit.querySelector('.kit-verb__label').textContent=label;
        edit.removeAttribute('aria-label');
        if(single){
            edit.removeAttribute('aria-expanded');
            edit.removeAttribute('aria-controls');
            const buying=buy.length===1,row=buy[0]||sell[0],{count}=row,info=describe(row);
            edit.setAttribute('aria-label',['Undo 1',buying?'Buy':'Offer',info.name,info.grade,info.when].filter(Boolean).join(' · '));
            edit.onclick=()=>undo(buying,row,count);
        }else{
            edit.setAttribute('aria-expanded',String(review));
            edit.setAttribute('aria-controls',list.id);
            edit.setAttribute('aria-label',review?'Back to stock':'Review pending trade');
            edit.onclick=pending?()=>{update(!review);if(review)edit.focus({preventScroll:true});}:null;
        }
        if(review){
            writePicks(list,buy,true,open,describe,undo);
            writePicks(list,sell,false,open,describe,undo);
            if(scroll)list.scrollTop=scroll;
        }
        if(held){
            if(!pending){
                bar.tabIndex=-1;
                bar.focus({preventScroll:true});
            }else if(review&&doc.activeElement===edit){
                list.querySelector('button,summary')?.focus({preventScroll:true});
            }else edit.focus({preventScroll:true});
        }
    };
    update(!!pending&&!list.hidden);
}

function writePicks(list,items,buying,open,describe,undo){
    const side=buying?'Buy':'Offer',groups=new Map();
    for(const row of items){
        const info=describe(row),name=[side+' '+info.name,info.grade].filter(Boolean).join(' · ');
        if(!groups.has(name))groups.set(name,[]);
        groups.get(name).push({row,...info});
    }
    for(const [name,rows] of groups){
        const many=rows.length>1;
        const target=many?el('details'):list;
        if(many){
            target.dataset.group=name;
            target.open=open.has(name);
            const units=rows.reduce((sum,line)=>sum+line.row.count,0);
            const summary=el('summary',null,name+' ×'+units);
            summary.title=rows.length+' lots';
            summary.setAttribute('aria-label',summary.textContent+' · '+summary.title);
            target.append(summary);
            list.append(target);
        }
        for(const [index,{row,when,full}] of rows.entries()){
            const {count}=row;
            const line=el('div','trade-pick');
            const label=[many?'#'+(index+1):name,when].filter(Boolean).join(' · ')+' ×'+count;
            const button=kitVerb({label:'Undo 1',run:()=>undo(buying,row,count)});
            button.setAttribute('aria-label','Undo 1 · '+(many?name+' · ':'')+label);
            const description=el('span',null,label);
            description.title=full;
            line.append(description,button);
            target.append(line);
        }
    }
}

export function showTradeSummary(summary,price,groups,{buy,sell,total,purchase,offer,delivery,short}){
    price.textContent=short?'You pay · '+short+' short':total>0?'You receive':total<0?'You pay':'Purse change';
    summary.replaceChildren();
    summary.hidden=!buy&&!sell;
    if(summary.hidden)return;
    const picks=[...groups.values()].filter(g=>g.offered||g.individual).sort((a,b)=>a.label.localeCompare(b.label));
    const onlyHarvest=!buy&&picks.length<=2&&picks.reduce((n,g)=>n+g.offered+g.individual,0)===sell;
    const words=delivery?[
        [sell?'Offer '+sell:'',buy?'Buy '+buy:''].filter(Boolean).join(' · '),
        'Bonemeal '+delivery.have+' → '+delivery.after+'/'+delivery.need
    ]:purchase&&!sell?['Buy',purchase+' ×'+buy]:
        offer&&!buy?['Offer',offer+' ×'+sell]:
        onlyHarvest?['Offer',...picks.map(g=>g.label+' ×'+(g.offered+g.individual))]:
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
