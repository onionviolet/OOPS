// Read-only view of an earned method. The workshop still commits its live
// quote. Neither a matching grade nor a display time identifies inventory.
import {materialStamp as stamp} from '../game_time.js';
import {bindingGradeKey} from '../binding_order.js';
import {bindingGrade,bindingMinutesSaved,folds} from '../hide_binding.js';
import {lotFacts} from '../lot_material.js';
import {readItemKey} from '../inventory_key.js';
import {kitElement} from './kit.js';

export {stamp};

export function bindingLabels(stock,methods,prior=new Map()) {
    const carried=new Map(stock.map(row=>[row.key,row]));
    const keys=new Set([...carried.keys(),...methods.flatMap(m=>m.saved?[m.saved.key]:[])]);
    const groups=new Map(),labels=new Map();
    for(const key of keys) {
        const item=readItemKey(key), facts=lotFacts(key);
        const at=item?.lineage?.history?.at(-1)?.at;
        const when=stamp(at),quality=facts?.quality!=null?facts.quality+'%':'';
        const grade=[facts?.completeness,quality].filter(Boolean).join(', ');
        const kind=item?.id,condition=[grade,facts?.treatment].filter(Boolean).join(' · ');
        const name=[kind,condition].filter(Boolean).join(' · ');
        const row=carried.get(key);
        const lot={at,kind,condition,name,count:row?.count??0,number:prior.get(key)?.number};
        labels.set(key,lot);
        if(!groups.has(when))groups.set(when,[]);
        groups.get(when).push(key);
    }
    // Two processes can share a minute, including two different lots of the
    // same grade. Include the spent original and break ties independently of
    // picker order. Legacy items without a date never get an invented time.
    for(const [when,group] of groups) {
        let next=Math.max(0,...group.map(key=>labels.get(key).number||0));
        group.sort().forEach(key=>{
            const lot=labels.get(key);
            if(group.length>1&&!lot.number)lot.number=++next;
            const ref=lot.number?(when?when+' ':'')+'#'+lot.number:when;
            lot.ref=ref;
            // Keep native type-ahead by item name, then distinguish siblings.
            const label=[lot.kind,ref,lot.condition].filter(Boolean).join(' · ');
            lot.short=label+(lot.count>1?' ×'+lot.count:'');
            lot.full=label+(when?' · batch '+lot.at:'');
        });
    }
    return labels;
}

// Only group when there is one unambiguous reference. Grouping never
// selects a lot, grants knowledge or checks the player's supplies.
export function bindingOptions(stock,methods,labels) {
    const named=methods.filter(m=>m.saved);
    const saved=named.length===1&&named[0].saved;
    const target=saved?.allowChange&&bindingGradeKey(saved.key);
    const match=[],other=[];
    for(const {key} of stock) {
        const group=target&&bindingGradeKey(key)===target?match:other;
        group.push([key,labels.get(key).short+(key===saved?.key?' · original':'')]);
    }
    return {match,other};
}

export function fillBindingPicker(raw,groups) {
    const selected=raw.value;
    const add=(parent,rows)=>{
        for(const [key,name] of rows) {
            const option=el('option',name);option.value=key;parent.append(option);
        }
    };
    raw.replaceChildren();
    add(raw,[['','Choose a hide']]);
    for(const [title,rows] of [['Matches saved hide',groups.match],['Other hides',groups.other]]) {
        if(!rows.length)continue;
        const parent=groups.match.length?el('optgroup'):raw;
        if(parent!==raw){parent.label=title+' · '+rows.length;raw.append(parent);}
        add(parent,rows);
    }
    raw.value=selected;
    if(raw.selectedIndex<0)raw.value='';
}

const SAME_QUALITY='Same kit quality as with the saved hide.';
function changeFromOriginal(method,offer) {
    if(!offer.substitute)return '';
    const original=bindingGrade(method.saved.key,method.method);
    if(original?.quality==null)return '';
    const delta=offer.quality-original.quality;
    if(delta===0)return SAME_QUALITY;
    const a=original.facts,b=lotFacts(offer.spend[0].key);
    const gradeOnly=a.id===b.id&&a.completeness===b.completeness&&a.treatment===b.treatment&&a.graded&&b.graded;
    const why=gradeOnly?' from the '+(b.quality>a.quality?'higher':'lower')+' hide grade.':' vs the saved hide.';
    return (delta>0?'+':'')+delta+' kit quality'+why;
}

// Only called after the command returns. Keep a receipt for this visit
// without guessing which of several equal hides an older save consumed.
export function repeatReceipt(result,labels) {
    if(!result.repeat)return null;
    const previous=result.effects.find(e=>e.key==='mender.lastBinding')?.value;
    const key=result.spend[0].key,lot=labels?.get(key);
    if(!previous||!lot)return null;
    const title=lot.ref?'Hide from '+lot.ref:lot.name;
    const detail='Last repeat · '+lot.full+' · '+previous;
    if(result.outcome==='fail') {
        const {fiber,need}=bindingGrade(key,result.repeat);
        return {previous,detail,line:title+' tore after '+result.minutes+' min. No kit. No log spent. Fiber '+fiber+' of '+need.partialFiber+' needed.'};
    }
    const kit=result.outcome==='partial'?'weak kit':'kit';
    const strip=result.repeat==='brace'?' + saved strip':'';
    const trim=result.repeat==='thin'?' '+result.waste:'';
    const count=result.effects.find(e=>e.key==='mender.practice.'+result.repeat)?.value;
    const gain=count>0 && bindingMinutesSaved(count)>bindingMinutesSaved(count-1);
    const milestone=gain?' Your next successful kit with this fold takes '+(folds[result.repeat].minutes-bindingMinutesSaved(count))+' min, down from '+result.minutes+'.':'';
    return {previous,detail,line:title+' + 1 log'+strip+' → '+kit+' · quality '+result.quality+' · '+result.minutes+' min'+(trim||milestone?'.':'')+trim+milestone};
}

export function repeatChoice(method,selected,labels) {
    const {saved,repeat:offer}=method;
    // In exact-only mode the picker still controls manual cuts. The spend
    // key on an eligible quote is authoritative even if the picker differs.
    const key=offer.eligible?offer.spend[0].key:saved.allowChange&&selected||saved.key;
    const lot=labels.get(key),original=labels.get(saved.key);
    const substitute=key!==saved.key,locked=!saved.allowChange&&!!selected&&selected!==key;
    const policy=substitute?'Substitute':'Saved hide';
    const identity=key===selected&&lot.ref?lot.kind+' · '+lot.ref:lot.short;
    const choice={key,lot,original,policy,identity,locked,manual:locked?labels.get(selected):null};
    if(!offer.eligible) {
        let reason=offer.reason;
        if(offer.shortfall) {
            const {fiber,needed}=offer.shortfall;
            const next=method.method==='thin'?'Try folding whole.':'Choose a stronger hide.';
            reason='Too little fiber ('+fiber+' of '+needed+'). '+next;
        }
        if(offer.needsHide&&!original.count&&!substitute) {
            if(!saved.allowChange)reason='The saved hide is gone. Allow a substitute in Edit method.';
            else if([...labels.values()].some(row=>row.count))reason='Choose a substitute above. The original hide is gone.';
            else reason='The saved hide is gone. Bring another hide to the workshop.';
        }
        return {...choice,reason};
    }
    // Even a failed untested quote has a spend list and an internal result.
    // Describe both possibilities identically until the character tries it.
    if(offer.untested) {
        const strip=method.method==='brace'?' and the saved strip':'';
        return {...choice,risk:true,result:'Untested fold',
            cost:'1 hide. Add 1 rough wood log'+strip+' if it holds.',
            note:'A tear costs the hide and time. No kit, no log spent.'};
    }
    const result=(offer.outcome==='partial'?'Weak kit':'Kit')+' · quality '+offer.quality;
    const cost='1 hide + 1 rough wood log'+(method.method==='brace'?' + saved strip':'');
    const note=[changeFromOriginal(method,offer),method.method==='thin'&&offer.waste].filter(Boolean).join(' ');
    return {...choice,result,cost,note};
}

const el=(tag,text)=>kitElement(tag,'',text);
export function showRepeatChoice(method,choice,use,practice,previous,orderLot) {
    const {repeat:offer}=method;
    const view=el('div');view.className='binding-choice';
    view.id='binding-choice-'+method.method;
    const line=(label,text)=>{
        const row=el('div');row.append(el('span',label),el('span',text));view.append(row);
        return row;
    };
    line(choice.policy,choice.identity);
    if(choice.locked)view.append(el('small','Repeat uses the original hide. Your pick affects manual cuts.'));
    if(offer.eligible) {
        line('Spend',choice.cost);
        const same=choice.note===SAME_QUALITY;
        line('Result',choice.result+(same?' · unchanged':'')).className='binding-result';
        if(choice.note&&!same)view.append(el('small',choice.note));
        if(choice.risk)view.dataset.risk='';
    } else view.append(el('small',choice.reason));
    const action=orderLot?'Repeat once':'Repeat';
    use.textContent=offer.eligible?action+' · '+offer.minutes+' min':action;
    use.setAttribute('aria-label',use.textContent+' · '+method.saved.name+' · '+choice.lot.name);
    use.setAttribute('aria-describedby',view.id);
    const detail=el('details');detail.dataset.workshopSection='batch-'+method.method;
    detail.append(el('summary','Batch details'),el('p','Saved · '+choice.original.full+(choice.original.count?'':' · gone')));
    if(choice.key!==method.saved.key)detail.append(el('p','Substitute · '+choice.lot.full));
    if(orderLot?.count&&orderLot!==choice.lot&&orderLot!==choice.original)detail.append(el('p','Order · '+orderLot.full));
    if(choice.manual)detail.append(el('p','Manual cuts · '+choice.manual.full));
    if(offer.eligible&&!offer.untested)detail.append(el('p',offer.fit));
    if(offer.shortfall)detail.append(el('p',offer.reason));
    detail.append(el('p',practice));
    if(previous)detail.append(el('p',previous));
    return {view,detail};
}
